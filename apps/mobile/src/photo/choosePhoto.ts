import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync, type ImagePickerOptions } from 'expo-image-picker';
import { Alert } from 'react-native';

/** `preview` shows it before it is sent. */
export type ChosenPhoto = { jpeg: ArrayBuffer; preview: string };

export type PhotoOptions = {
  from?: 'camera' | 'library';
  /** Its sides, unless the picture is smaller. 800 loads quickly, and is sharp on every screen of a pet or a thing. */
  size?: number;
};

const OPTIONS: ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1] };

async function open(from: 'camera' | 'library') {
  if (from === 'library') return launchImageLibraryAsync(OPTIONS);
  const { granted } = await requestCameraPermissionsAsync();
  if (granted) return launchCameraAsync(OPTIONS);
  Alert.alert('No access to the camera', 'Allow oevPets to use the camera in the Settings app.');
  return { canceled: true, assets: null };
}

/**
 * Lets somebody pick or take a picture and crop it to a square. Null when they cancel, or do not allow the
 * camera. Drawing it again as a JPEG also drops where it was taken.
 */
export async function choosePhoto({ from = 'library', size = 800 }: PhotoOptions = {}): Promise<ChosenPhoto | null> {
  const { canceled, assets } = await open(from);
  const picture = assets?.[0];
  if (canceled || !picture) return null;

  // The crop on the iPhone can be a pixel off a square.
  const side = Math.min(picture.width, picture.height);
  const image = await ImageManipulator.manipulate(picture.uri)
    .crop({ originX: Math.floor((picture.width - side) / 2), originY: Math.floor((picture.height - side) / 2), width: side, height: side })
    .resize({ width: Math.min(side, size) })
    .renderAsync();
  const { uri, base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  const file = new File(uri);
  try {
    return { jpeg: await file.arrayBuffer(), preview: `data:image/jpeg;base64,${base64}` };
  } finally {
    file.delete();
  }
}
