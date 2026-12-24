import type { Metadata, Viewport } from 'next';
import { DEFAULT_ACCENT_THEME, paletteFor, themeScript } from 'oev-design-system/web';
import type { ReactNode } from 'react';

import 'oev-design-system/web.css';
import './app.css';

import { Theme } from '@/ui/Theme';
import { THEME_KEY } from '@/ui/themeKey';

export const metadata: Metadata = {
  title: { default: 'oevPets', template: '%s · oevPets' },
  description: 'Food, walks, meds, toys and gear for your pets.',
};

/** What the server paints. `themeScript` then sets that of the saved theme. */
export const viewport: Viewport = { themeColor: paletteFor(DEFAULT_ACCENT_THEME, 'dark').background };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript({ storageKey: THEME_KEY }) }} />
        <Theme>{children}</Theme>
      </body>
    </html>
  );
}
