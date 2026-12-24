import { expect, test, vi } from 'vitest';

import type { Client } from './account';
import { createAccountData, describeLeaving, describeLogin } from './accountData';
import type { Household, Person } from './households';

const ana: Person = { userId: 'a', username: 'ana', displayName: 'Ana', pictureUrl: null, role: 'owner' };
const ben: Person = { userId: 'b', username: 'ben', displayName: 'Ben', pictureUrl: null, role: 'member' };
const cleo: Person = { userId: 'c', username: 'cleo', displayName: 'Cleo', pictureUrl: null, role: 'member' };
const home = (...people: Person[]): Household => ({ id: 'h1', name: 'Home', timeZone: 'Europe/Warsaw', people });

test('says what happens to each household', () => {
  expect(describeLeaving(home(ana), 'a')).toMatch(/^Home is deleted/);
  expect(describeLeaving(home(ana, ben, cleo), 'a')).toMatch(/^Home stays .* Ben becomes the owner\.$/);
  expect(describeLeaving(home(ana, { ...ben, role: 'owner' }), 'a')).toMatch(/without your name\.$/);
  expect(describeLeaving(home(ana, ben), 'b')).toMatch(/without your name\.$/);
});

test('says whether the login goes', () => {
  expect(describeLogin([])).toMatch(/^Your login, your name/);
  expect(describeLogin(['oevBody', 'oevFits'])).toMatch(/stay for oevBody and oevFits\.$/);
});

/** Remembers in which order things were deleted. */
function fakeClient(people: Person[], removeError: { message: string } | null = null, others: string[] = []) {
  const done: string[] = [];
  const row = {
    id: 'h1', name: 'Home', time_zone: 'Europe/Warsaw',
    household_members: people.map((person, index) => ({
      role: person.role, joined_at: `${index}`, profiles: { user_id: person.userId, username: person.username, display_name: person.displayName, avatar_path: null },
    })),
  };
  const files: Record<string, string[]> = { h1: ['p1', 'i1'], 'h1/p1': ['old.jpg', 'new.jpg'], 'h1/i1': ['a.jpg'], a: ['mine.jpg'] };
  const client = {
    from: () => ({ select: () => ({ order: async () => ({ data: [row], error: null }) }) }),
    rpc: vi.fn(async (name: string) => (done.push(name), { data: name === 'my_other_apps' ? others : null, error: null })),
    functions: { invoke: vi.fn(async (name: string, { body }: { body: unknown }) => (done.push(`${name} ${JSON.stringify(body)}`), { error: removeError })) },
    storage: {
      from: (bucket: string) => ({
        list: async (folder: string) => ({ data: files[folder]!.map((name) => ({ name })), error: null }),
        remove: async (paths: string[]) => (done.push(...paths.map((path) => `${bucket}:${path}`)), { error: removeError }),
      }),
    },
  };
  return { client: client as unknown as Client, done };
}

test('the photos go first, as nobody can reach them afterwards', async () => {
  const { client, done } = fakeClient([ana]);
  await createAccountData(client).deleteAccount('a');
  expect(done).toEqual([
    'pet-photos:h1/p1/old.jpg', 'pet-photos:h1/p1/new.jpg', 'pet-photos:h1/i1/a.jpg', 'pets-posts:a/mine.jpg',
    'my_other_apps', 'avatars:a/mine.jpg', 'delete_account',
  ]);
});

test('the photos of a shared household stay, but not those that somebody shared', async () => {
  const { client, done } = fakeClient([ana, ben]);
  await createAccountData(client).deleteAccount('a');
  expect(done).toEqual(['pets-posts:a/mine.jpg', 'my_other_apps', 'avatars:a/mine.jpg', 'delete_account']);
});

test('the profile picture stays for the other apps', async () => {
  const { client, done } = fakeClient([ana, ben], null, ['oevFits']);
  await createAccountData(client).deleteAccount('a');
  expect(done).toEqual(['pets-posts:a/mine.jpg', 'my_other_apps', 'delete_account']);
});

test('the account stays when the photos could not be deleted', async () => {
  const { client, done } = fakeClient([ana], { message: 'offline' });
  await expect(createAccountData(client).deleteAccount('a')).rejects.toThrow('Could not delete the photos.');
  expect(done).not.toContain('delete_account');
});

test('leaving every app is up to the server, which reaches the photos of all of them', async () => {
  const { client, done } = fakeClient([ana]);
  await createAccountData(client).deleteAccount('a', true);
  expect(done).toEqual(['delete-account {"app":"pets","everywhere":true}']);
  const failing = fakeClient([ana], { message: 'offline' });
  await expect(createAccountData(failing.client).deleteAccount('a', true)).rejects.toThrow('Could not delete your account.');
});
