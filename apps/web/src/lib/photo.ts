/** Small enough to load quickly, and sharp on every screen we show it on. */
const SIZE = 800;

export const UNREADABLE = 'This picture cannot be opened. Try a JPEG or PNG.';

/** A square JPEG from the middle of the picture, `largest` pixels wide at most. Drawing it again also drops where it was taken. */
export async function squarePhoto(file: File, largest = SIZE): Promise<Blob> {
  const picture = await createImageBitmap(file);
  const side = Math.min(picture.width, picture.height);
  const size = Math.min(side, largest);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas
    .getContext('2d')!
    .drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, size, size);
  picture.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/jpeg', 0.85),
  );
}
