import { createSettingsCall } from '@oevpets/core';
import Storage from 'expo-sqlite/kv-store';
import { createThemeSync, type ThemeStorage } from 'oev-design-system/native';

import { client } from '@/session/client';

const KEY = 'theme';
const PENDING_KEY = 'theme-pending';

/** What this phone keeps. Only what somebody chose: the account must not take a default for a choice. */
const local: ThemeStorage = {
  read: () => {
    try {
      return JSON.parse(Storage.getItemSync(KEY) ?? 'null');
    } catch {
      return null; // Unreadable: the default theme.
    }
  },
  write: (change) => Storage.setItemSync(KEY, JSON.stringify({ ...local.read(), ...change })),
};

/** The theme of the account, the same in every oev app. `SessionProvider` says who is signed in. */
export const themeSync = createThemeSync({
  local,
  pending: { read: () => Storage.getItemSync(PENDING_KEY), write: (text) => Storage.setItemSync(PENDING_KEY, text) },
  call: createSettingsCall(client),
  // Only the message, which names nobody. The design system tries again by itself.
  onError: (error) => console.warn('The theme did not reach the account.', error instanceof Error ? error.message : ''),
});
