import type { Client } from './account';
import { CloudError } from './errors';

const BUCKET = 'pet-photos';

/** A pet or an item. */
export type Pictured = { id: string; householdId: string; photoPath: string | null };

/** `photoId` makes each photo a new file, so that no cache shows the old one. `save` stores where it is. */
export async function sendPhoto(
  client: Client, owner: Pictured, photoId: string, jpeg: Blob | ArrayBuffer,
  save: (path: string) => PromiseLike<{ error: { message: string; code?: string } | null }>,
): Promise<void> {
  const path = `${owner.householdId}/${owner.id}/${photoId}.jpg`;
  const upload = await client.storage.from(BUCKET).upload(path, jpeg, { contentType: 'image/jpeg' });
  if (upload.error) throw new CloudError('send the photo', upload.error);
  const { error } = await save(path);
  if (error) throw new CloudError('save the photo', error);
  // Only tidying up. A file that stays behind does no harm.
  if (owner.photoPath) await client.storage.from(BUCKET).remove([owner.photoPath]);
}

/** A link that works for an hour, for people who may see the photo. */
export async function photoUrl(client: Client, path: string): Promise<string> {
  const { data, error } = await client.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) throw new CloudError('load the photo', error);
  return data.signedUrl;
}
