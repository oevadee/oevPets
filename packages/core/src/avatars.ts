import type { Client } from './account';
import { CloudError } from './errors';

/** Of all apps together: a person has the same picture in each. */
export const AVATAR_BUCKET = 'avatars';

/** Pictures are square, and never shown larger than this. */
export const AVATAR_SIZE = 512;

/** Null for somebody without a picture. A new picture has a new link, so a cache never shows the old one. */
export const avatarUrl = (client: Client, path: string | null): string | null =>
  path && client.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;

/** Makes a picture the one of this person in every app, or with null takes it away. `photoId` is new each time. */
export async function saveAvatar(client: Client, userId: string, photoId: string, jpeg: Blob | ArrayBuffer | null): Promise<void> {
  const files = client.storage.from(AVATAR_BUCKET);
  const path = jpeg && `${userId}/${photoId}.jpg`;
  if (path) {
    const { error } = await files.upload(path, jpeg, { contentType: 'image/jpeg' });
    if (error) throw new CloudError('send the photo', error);
  }
  // The generated types do not know that both may be null.
  const { data: old, error } = await client.rpc('set_avatar', { p_path: path as string });
  if (error) {
    // Unless the answer got lost, nothing shows this file. The database keeps the picture that it had.
    if (path && error.code) await files.remove([path]);
    throw new CloudError(path ? 'save the photo' : 'remove the photo', error);
  }
  if (old) await files.remove([old]); // Only tidying up. A file that stays behind goes with the account.
}
