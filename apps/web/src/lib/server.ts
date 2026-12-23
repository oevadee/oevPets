import 'server-only';

import { createAccount, DB, type Database } from '@oevpets/core';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { cache } from 'react';

import { SUPABASE_KEY, SUPABASE_URL } from './env';

/** Who is signed in, for Server Components. Null when nobody is. Once per request. */
export const getAccount = cache(async () => {
  const store = await cookies();
  const client = createServerClient<Database, 'pets'>(SUPABASE_URL, SUPABASE_KEY, {
    db: DB,
    // A Server Component cannot set cookies. src/proxy.ts renews the session before it gets here.
    cookies: { getAll: () => store.getAll(), setAll: () => {} },
  });
  // getClaims checks the token. getSession would believe whatever the cookie says.
  const { data } = await client.auth.getClaims();
  return data ? { ...createAccount(client), userId: data.claims.sub, email: data.claims.email ?? null } : null;
});

export const getProfile = cache(async () => {
  const account = await getAccount();
  return account && account.profile(account.userId);
});
