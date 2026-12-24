import type { Client } from './account';
import { AVATAR_BUCKET } from './avatars';
import { CloudError } from './errors';

const BUCKET = 'pet-photos';
/** Another app has the bucket `posts`. */
export const POST_BUCKET = 'pets-posts';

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
export async function photoUrl(client: Client, path: string, bucket = BUCKET): Promise<string> {
  const { data, error } = await client.storage.from(bucket).createSignedUrl(path, 3600);
  if (error) throw new CloudError('load the photo', error);
  return data.signedUrl;
}

async function filesIn(client: Client, bucket: string, folder: string): Promise<string[]> {
  const { data, error } = await client.storage.from(bucket).list(folder, { limit: 1000 });
  if (error) throw new CloudError('delete the photos', error);
  return data.map(({ name }) => `${folder}/${name}`);
}

/** Every photo in a folder. */
async function empty(client: Client, bucket: string, folder: string): Promise<void> {
  const files = await filesIn(client, bucket, folder);
  if (!files.length) return;
  const { error } = await client.storage.from(bucket).remove(files);
  if (error) throw new CloudError('delete the photos', error);
}

/** Every photo of a household, also those that a newer one took the place of. */
export async function deletePhotos(client: Client, householdId: string): Promise<void> {
  // A folder for each pet or item. A folder goes away with its last file.
  for (const folder of await filesIn(client, BUCKET, householdId)) await empty(client, BUCKET, folder);
}

/** Every profile picture of this person. */
export const deleteAvatars = (client: Client, userId: string): Promise<void> => empty(client, AVATAR_BUCKET, userId);

/** Every photo that this person shared with friends. */
export const deletePostPhotos = (client: Client, userId: string): Promise<void> => empty(client, POST_BUCKET, userId);
