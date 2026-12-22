import Storage from 'expo-sqlite/kv-store';
import type { ThemeStorage } from 'oev-design-system/native';

const KEY = 'theme';

export const themeStorage: ThemeStorage = {
  read: () => {
    try {
      return JSON.parse(Storage.getItemSync(KEY) ?? 'null');
    } catch {
      return null; // Unreadable: the default theme.
    }
  },
  write: (change) => Storage.setItemSync(KEY, JSON.stringify({ ...themeStorage.read(), ...change })),
};
