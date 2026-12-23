import { expect, test, vi } from 'vitest';

import type { Client } from './account';
import { createFriends } from './friends';

const client = (answer: { data?: unknown; error?: { message: string; code: string } | null }) => {
  const rpc = vi.fn(async () => ({ data: null, error: null, ...answer }));
  const from = () => ({ insert: async () => ({ error: null, ...answer }) });
  return { rpc, client: { rpc, from } as unknown as Client };
};

test('a username may be typed with its @', async () => {
  const { rpc, client: fake } = client({ data: 'sent' });
  expect(await createFriends(fake).request(' @ben.test ')).toBe('sent');
  expect(rpc).toHaveBeenCalledWith('request_friend', { p_username: 'ben.test' });
});

test('showing a pet that is shown already is fine', async () => {
  const twice = client({ error: { message: 'duplicate', code: '23505' } }).client;
  await expect(createFriends(twice).show({ id: 'p1', householdId: 'h1' }, true)).resolves.toBeUndefined();
  const refused = client({ error: { message: 'no', code: '42501' } }).client;
  await expect(createFriends(refused).show({ id: 'p1', householdId: 'h1' }, true)).rejects.toThrow('Could not show the pet.');
});
