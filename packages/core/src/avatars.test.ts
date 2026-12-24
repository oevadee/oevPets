import { expect, test } from 'vitest';

import type { Client } from './account';
import { avatarUrl, saveAvatar } from './avatars';

type Failure = { message: string; code?: string } | null;

function fakeClient({ old = null, upload = null, set = null }: { old?: string | null; upload?: Failure; set?: Failure } = {}) {
  const done: string[] = [];
  const client = {
    rpc: async (name: string, args: { p_path: string | null }) => (done.push(`${name} ${args.p_path}`), { data: old, error: set }),
    storage: {
      from: () => ({
        upload: async (path: string) => (done.push(`upload ${path}`), { error: upload }),
        remove: async ([path]: string[]) => (done.push(`remove ${path}`), { error: null }),
        getPublicUrl: (path: string) => ({ data: { publicUrl: `https://files/${path}` } }),
      }),
    },
  };
  return { client: client as unknown as Client, done };
}
const jpeg = new ArrayBuffer(1);

test('a new picture takes the place of the old file', async () => {
  const { client, done } = fakeClient({ old: 'a/old.jpg' });
  await saveAvatar(client, 'a', 'new', jpeg);
  expect(done).toEqual(['upload a/new.jpg', 'set_avatar a/new.jpg', 'remove a/old.jpg']);
});

test('taking the picture away', async () => {
  const { client, done } = fakeClient({ old: 'a/old.jpg' });
  await saveAvatar(client, 'a', 'unused', null);
  expect(done).toEqual(['set_avatar null', 'remove a/old.jpg']);
});

test('a file that was refused goes, and one that may be in use stays', async () => {
  const refused = fakeClient({ set: { message: 'no', code: '22023' } });
  await expect(saveAvatar(refused.client, 'a', 'new', jpeg)).rejects.toThrow('Could not save the photo.');
  expect(refused.done.at(-1)).toBe('remove a/new.jpg');
  const lost = fakeClient({ set: { message: 'Network request failed', code: '' } });
  await expect(saveAvatar(lost.client, 'a', 'new', jpeg)).rejects.toThrow();
  expect(lost.done.at(-1)).toBe('set_avatar a/new.jpg');
});

test('nothing is set when the upload fails', async () => {
  const { client, done } = fakeClient({ upload: { message: 'offline' } });
  await expect(saveAvatar(client, 'a', 'new', jpeg)).rejects.toThrow('Could not send the photo.');
  expect(done).toEqual(['upload a/new.jpg']);
});

test('somebody without a picture has no link', () => {
  expect(avatarUrl(fakeClient().client, null)).toBeNull();
  expect(avatarUrl(fakeClient().client, 'a/p.jpg')).toBe('https://files/a/p.jpg');
});
