import { createAccount, DB, type Database } from '@oevpets/core';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

import { keepSession } from './keepSession';

// Written out in full, because Expo replaces each name while it builds.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

if (!url || !key) throw new Error('Copy apps/mobile/.env.example to .env.local and fill it in.');

/**
 * The session lives in the keychain. Readable from the first unlock on, and never copied to another
 * phone: two phones with one refresh token would sign each other out.
 */
const options = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export const client = createClient<Database, 'pets'>(url, key, {
  db: DB,
  auth: {
    storage: {
      getItem: (name) => SecureStore.getItemAsync(name, options),
      setItem: (name, value) => SecureStore.setItemAsync(name, value, options),
      removeItem: (name) => SecureStore.deleteItemAsync(name, options),
    },
    storageKey: 'oevpets-session',
    detectSessionInUrl: false,
  },
  global: { fetch: keepSession(fetch) },
});

export const account = createAccount(client);
