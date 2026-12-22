'use client';

import { createAccount, type Database } from '@oevpets/core';
import { createBrowserClient } from '@supabase/ssr';

import { SUPABASE_KEY, SUPABASE_URL } from './env';

/** For Client Components. One client for the whole tab. */
export const client = createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY);
export const account = createAccount(client);
