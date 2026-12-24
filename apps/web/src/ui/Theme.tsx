'use client';

import { createSettingsCall } from '@oevpets/core';
import { createThemeStore, ThemeProvider } from 'oev-design-system/web';
import { useEffect, type ReactNode } from 'react';

import { client } from '@/lib/browser';

import { THEME_KEY } from './themeKey';

/** The theme of the account, the same in every oev app. This browser keeps a copy for the first paint. */
const theme = createThemeStore({
  storageKey: THEME_KEY,
  call: createSettingsCall(client),
  // Its message has a code at most, and nothing about the person.
  onError: (error) => console.warn('The theme waits for the account.', error instanceof Error ? error.message : ''),
});
theme.apply();

export function Theme({ children }: { children: ReactNode }) {
  useEffect(() => {
    // Also reports the saved session at the start.
    const { data } = client.auth.onAuthStateChange((_, session) => theme.setUser(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return <ThemeProvider store={theme}>{children}</ThemeProvider>;
}
