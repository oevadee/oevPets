type Request = { identifier: string; content: { title: string; body: string; data: { key: string } }; trigger: { date: Date } };

/** What iOS holds, soonest first. */
let scheduled = new Map<string, Request>();
let granted = false;
export const phone = {
  reset: () => {
    scheduled = new Map();
    granted = false;
  },
  reminders: () => [...scheduled.values()].sort((a, b) => a.trigger.date.getTime() - b.trigger.date.getTime()),
};

export const SchedulableTriggerInputTypes = { DATE: 'date' };
export const setNotificationHandler = () => {};
export const getPermissionsAsync = async () => ({ granted, canAskAgain: true });
export const requestPermissionsAsync = async () => ({ granted: (granted = true) });
export const getAllScheduledNotificationsAsync = async () => phone.reminders();
export const cancelScheduledNotificationAsync = async (id: string) => void scheduled.delete(id);
export const scheduleNotificationAsync = async (request: Request) => void scheduled.set(request.identifier, request);
export const useLastNotificationResponse = () => null;
export const clearLastNotificationResponse = () => {};
