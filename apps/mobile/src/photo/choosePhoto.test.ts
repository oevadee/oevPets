import { ImageManipulator } from 'expo-image-manipulator';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import { Alert } from 'react-native';

import { choosePhoto } from './choosePhoto';

const mockDelete = jest.fn();
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(), launchCameraAsync: jest.fn(), requestCameraPermissionsAsync: jest.fn(),
}));
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: { manipulate: jest.fn() }, SaveFormat: { JPEG: 'jpeg' } }));
jest.mock('expo-file-system', () => ({
  File: class {
    arrayBuffer = async () => new ArrayBuffer(3);
    delete = mockDelete;
  },
}));

const image = {
  crop: jest.fn().mockReturnThis(),
  resize: jest.fn().mockReturnThis(),
  renderAsync: jest.fn(async () => ({ saveAsync: async () => ({ uri: 'file:///small.jpg', base64: 'AAA' }) })),
};
const pick = (width: number, height: number) =>
  jest.mocked(launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///big.heic', width, height }] });

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(ImageManipulator.manipulate).mockReturnValue(image as never);
});

test('cancelling gives nothing', async () => {
  jest.mocked(launchImageLibraryAsync).mockResolvedValue({ canceled: true, assets: null });
  expect(await choosePhoto()).toBeNull();
});

test('a large picture becomes a small square, and the copy on the phone goes', async () => {
  pick(4000, 3000);
  const photo = await choosePhoto();
  expect(photo?.jpeg.byteLength).toBe(3);
  expect(photo?.preview).toBe('data:image/jpeg;base64,AAA');
  expect(image.crop).toHaveBeenCalledWith({ originX: 500, originY: 0, width: 3000, height: 3000 });
  expect(image.resize).toHaveBeenCalledWith({ width: 800 });
  expect(mockDelete).toHaveBeenCalled();
});

test('a small picture is not made larger', async () => {
  pick(300, 300);
  await choosePhoto();
  expect(image.resize).toHaveBeenCalledWith({ width: 300 });
});

test('the camera makes a picture of the size that was asked for', async () => {
  jest.mocked(requestCameraPermissionsAsync).mockResolvedValue({ granted: true } as never);
  jest.mocked(launchCameraAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///big.heic', width: 3000, height: 3000 }] });
  expect(await choosePhoto({ from: 'camera', size: 512 })).not.toBeNull();
  expect(image.resize).toHaveBeenCalledWith({ width: 512 });
  expect(launchImageLibraryAsync).not.toHaveBeenCalled();
});

test('without permission for the camera it says where to allow it, and gives nothing', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.mocked(requestCameraPermissionsAsync).mockResolvedValue({ granted: false } as never);
  expect(await choosePhoto({ from: 'camera' })).toBeNull();
  expect(alert).toHaveBeenCalledWith('No access to the camera', expect.stringContaining('Settings'));
  expect(launchCameraAsync).not.toHaveBeenCalled();
});
