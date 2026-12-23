import Storage from 'expo-sqlite/kv-store';

/** Removes what this phone keeps about somebody. Every key about a person ends with their id. */
export function forget(userId: string): void {
  for (const key of Storage.getAllKeysSync()) if (key.endsWith(`.${userId}`)) Storage.removeItemSync(key);
}
