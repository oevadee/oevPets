import { expect, test, vi } from 'vitest';

import type { Client } from './account';
import { checkWords, createPosts, describeSharedWalk } from './posts';

test('describes a walk', () => {
  const walk = { day: '2026-12-02', minutes: 45, distance: 2500, petNames: ['Ada', 'Rex'] };
  expect(describeSharedWalk(walk)).toBe('Ada and Rex · 45 min · 2.5 km');
  expect(describeSharedWalk({ ...walk, petNames: ['Ada', 'Rex', 'Tom'], distance: null })).toBe('Ada, Rex and Tom · 45 min');
  expect(describeSharedWalk({ ...walk, petNames: [] })).toBe('45 min · 2.5 km');
});

test('words have a limit, counted as people count', () => {
  expect(checkWords('🐶'.repeat(500))).toBeNull();
  expect(checkWords('x'.repeat(501))).toBe('Use up to 500 characters.');
});

function fakeClient(uploadError: { message: string; statusCode: string } | null) {
  const rpc = vi.fn(async () => ({ data: null, error: null }));
  const upload = vi.fn(async () => ({ error: uploadError }));
  return { rpc, upload, client: { rpc, storage: { from: () => ({ upload }) } } as unknown as Client };
}
const draft = { id: 'p1', body: ' Hi ', jpeg: new ArrayBuffer(3), walkId: null };

test('a photo that an earlier try sent is fine', async () => {
  const { rpc, upload, client } = fakeClient({ message: 'The resource already exists', statusCode: '409' });
  await createPosts(client).share('ana', draft);
  expect(upload).toHaveBeenCalledWith('ana/p1.jpg', draft.jpeg, { contentType: 'image/jpeg' });
  expect(rpc).toHaveBeenCalledWith('share_post', { p_id: 'p1', p_body: 'Hi', p_photo: true });
});

test('nothing is shared when the photo did not arrive', async () => {
  const { rpc, client } = fakeClient({ message: 'offline', statusCode: '500' });
  await expect(createPosts(client).share('ana', draft)).rejects.toThrow('Could not send the photo.');
  expect(rpc).not.toHaveBeenCalled();
});
