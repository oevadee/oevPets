import type { ReminderChoice } from '@oevpets/core';
import Storage from 'expo-sqlite/kv-store';
import { useMemo, useSyncExternalStore } from 'react';

const keyOf = (userId: string) => `reminders.${userId}`;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** What this phone reminds of. Off until somebody turns it on, as each phone in a household is asked itself. */
export function useReminderChoice(userId: string) {
  const saved = useSyncExternalStore(subscribe, () => Storage.getItemSync(keyOf(userId)));
  const choice = useMemo<ReminderChoice>(() => ({ meds: false, meals: false, things: false, ...JSON.parse(saved ?? '{}') }), [saved]);
  return {
    choice,
    choose: (change: Partial<ReminderChoice>) => {
      Storage.setItemSync(keyOf(userId), JSON.stringify({ ...choice, ...change }));
      for (const listener of listeners) listener();
    },
  };
}
