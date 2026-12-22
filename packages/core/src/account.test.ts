import { createClient } from '@supabase/supabase-js';
import { expect, test } from 'vitest';

import { createAccount } from './account';
import type { Database } from './database';

/** An account whose server always gives this answer. No answer at all when it is null. */
function answering(status: number | null, body: unknown = {}) {
  const fetch = async () => {
    if (status === null) throw new TypeError('Network request failed');
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  };
  const auth = { persistSession: false, autoRefreshToken: false };
  return createAccount(createClient<Database>('http://localhost', 'key', { auth, db: { retry: false }, global: { fetch } }));
}

const user = { id: 'u1', aud: 'authenticated', email: 'ana@example.com', app_metadata: {}, user_metadata: {}, created_at: '' };
const session = { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user };

test.each([
  [200, session, 'ok'],
  [400, { error_code: 'invalid_credentials' }, 'wrong-password'],
  [400, { error_code: 'email_not_confirmed' }, 'unconfirmed'],
  [429, { error_code: 'over_request_rate_limit' }, 'busy'],
  [500, {}, 'offline'],
  [null, {}, 'offline'],
])('sign in, answered with %s %j, is %s', async (status, body, expected) => {
  expect(await answering(status, body).signIn('ana@example.com', 'password')).toBe(expected);
});

test.each([
  [200, session, 'ok'],
  [200, user, 'confirm'],
  [422, { error_code: 'user_already_exists' }, 'exists'],
  [422, { error_code: 'weak_password', weak_password: { reasons: ['length'] } }, 'weak-password'],
  [400, { error_code: 'email_address_invalid' }, 'bad-email'],
  [429, { error_code: 'over_email_send_rate_limit' }, 'busy'],
  [503, {}, 'offline'],
  [null, {}, 'offline'],
])('sign up, answered with %s %j, is %s', async (status, body, expected) => {
  expect(await answering(status, body).signUp('ana@example.com', 'password')).toBe(expected);
});

test('a profile that cannot be loaded is not a missing one', async () => {
  expect(await answering(200, []).profile('u1')).toBeNull();
  await expect(answering(500, { code: 'XX000' }).profile('u1')).rejects.toThrow();
  await expect(answering(null).profile('u1')).rejects.toThrow();
});

test('saving a profile passes on what the database says', async () => {
  expect(await answering(200, 'taken').saveProfile('ana', 'Ana')).toBe('taken');
  expect(await answering(null).saveProfile('ana', 'Ana')).toBe('offline');
});
