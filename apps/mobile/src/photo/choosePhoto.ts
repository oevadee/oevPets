import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

/** Small enough to load quickly, and sharp on every screen we show it on. */
const SIZE = 800;

/** `preview` shows it before it is sent. */
export type ChosenPhoto = { jpeg: ArrayBuffer; preview: string };

/**
 * Lets somebody pick a picture and crop it to a square. Null when they cancel. Drawing it again as
 * a JPEG also drops where it was taken.
 */
export async function choosePhoto(): Promise<ChosenPhoto | null> {
  const { canceled, assets } = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1] });
  const picture = assets?.[0];
  if (canceled || !picture) return null;

  // The crop on the iPhone can be a pixel off a square.
  const side = Math.min(picture.width, picture.height);
  const image = await ImageManipulator.manipulate(picture.uri)
    .crop({ originX: Math.floor((picture.width - side) / 2), originY: Math.floor((picture.height - side) / 2), width: side, height: side })
    .resize({ width: Math.min(side, SIZE) })
    .renderAsync();
  const { uri, base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  const file = new File(uri);
  try {
    return { jpeg: await file.arrayBuffer(), preview: `data:image/jpeg;base64,${base64}` };
  } finally {
    file.delete();
  }
}
