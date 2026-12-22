'use client';

import { AccentThemePicker, Segmented, useTheme, type ThemePreference } from 'oev-design-system/web';

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];

export function ThemeSettings() {
  const { preference, setPreference } = useTheme();
  return (
    <div className="stack">
      <AccentThemePicker />
      <Segmented label="Appearance" options={OPTIONS} value={preference} onChange={setPreference} />
    </div>
  );
}
