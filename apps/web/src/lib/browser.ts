'use client';

import { createAccount, DB, type Database } from '@oevpets/core';
import { createBrowserClient } from '@supabase/ssr';

import { SUPABASE_KEY, SUPABASE_URL } from './env';

/** For Client Components. One client for the whole tab. */
export const client = createBrowserClient<Database, 'pets'>(SUPABASE_URL, SUPABASE_KEY, { db: DB });
export const account = createAccount(client);
