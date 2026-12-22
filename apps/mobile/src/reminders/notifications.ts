import type { Reminder } from '@oevpets/core';
import * as Notifications from 'expo-notifications';

// Also while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Whether iOS lets the app remind. With `ask` it asks, which iOS does only once. */
export async function mayRemind(ask = false): Promise<boolean> {
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  if (granted || !ask || !canAskAgain) return granted;
  return (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted;
}

let wanted: readonly Reminder[] | null = null;
let working = false;

/** Makes these the reminders on this phone. While it is at work, only the newest call counts. */
export async function setReminders(reminders: readonly Reminder[]): Promise<void> {
  wanted = reminders;
  if (working) return;
  working = true;
  try {
    while (wanted) {
      const next: readonly Reminder[] = wanted;
      wanted = null;
      await replace(next);
    }
  } finally {
    working = false;
  }
}

/** Changes only what is different, so that being stopped halfway does not leave the phone without any. */
async function replace(reminders: readonly Reminder[]) {
  const planned = new Map((await Notifications.getAllScheduledNotificationsAsync()).map((request) => [request.identifier, request.content.data?.key]));
  const ids = new Set(reminders.map(({ id }) => id));
  // First, as iOS holds only 64.
  for (const id of planned.keys()) if (!ids.has(id)) await Notifications.cancelScheduledNotificationAsync(id);
  for (const { id, at, title, body } of reminders) {
    const key = `${at.getTime()} ${body}`;
    if (planned.get(id) === key || at.getTime() <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, sound: 'default', data: { key } },
      // A moment and not a time of the day, so that it stays right when the phone travels.
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
    });
  }
}

export const clearReminders = (): Promise<void> => setReminders([]);
