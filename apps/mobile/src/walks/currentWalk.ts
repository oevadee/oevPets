import Storage from 'expo-sqlite/kv-store';
import { useCallback, useState } from 'react';

/** A walk that is going on. Only when it started is kept, so the timer goes on while the app is closed. */
export type CurrentWalk = { startedAt: string; householdId: string; petIds: string[] };

const keyOf = (userId: string) => `walk.${userId}`;

export function readCurrentWalk(userId: string): CurrentWalk | null {
  return JSON.parse(Storage.getItemSync(keyOf(userId)) ?? 'null');
}

export function saveCurrentWalk(userId: string, walk: CurrentWalk | null): void {
  Storage.setItemSync(keyOf(userId), JSON.stringify(walk));
}

export function useCurrentWalk(userId: string) {
  const [walk, setWalk] = useState(() => readCurrentWalk(userId));
  return {
    walk,
    change: (next: CurrentWalk | null) => {
      saveCurrentWalk(userId, next);
      setWalk(next);
    },
    /** After another screen has ended the walk. */
    reload: useCallback(() => setWalk(readCurrentWalk(userId)), [userId]),
  };
}
