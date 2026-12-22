'use client';

import { createThemeStore, ThemeProvider } from 'oev-design-system/web';
import type { ReactNode } from 'react';

import { THEME_KEY } from './themeKey';

const theme = createThemeStore({ storageKey: THEME_KEY });
theme.apply();

export function Theme({ children }: { children: ReactNode }) {
  return <ThemeProvider store={theme}>{children}</ThemeProvider>;
}
