import { planReminders } from '@oevpets/core';
import { useData, useDoses, useFeedings, useFoods, useHouseholds, useMedicines, usePets, usePlans, useSchedules } from '@oevpets/data';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useReminderChoice } from './choice';
import { mayRemind, setReminders } from './notifications';

/** Keeps the reminders on this phone in step with what is loaded. Draws nothing. */
export function Reminders() {
  const { profile } = useData();
  const { choice } = useReminderChoice(profile.userId);
  const { data: households } = useHouseholds();
  const { data: pets } = usePets();
  const { data: medicines } = useMedicines();
  const { data: schedules } = useSchedules();
  const { data: doses } = useDoses();
  const { data: foods } = useFoods();
  const { data: plans } = usePlans();
  const { data: feedings } = useFeedings();
  const [opened, setOpened] = useState(0);

  useEffect(() => {
    const appState = AppState.addEventListener('change', (next) => void (next === 'active' && setOpened((count) => count + 1)));
    return () => appState.remove();
  }, []);

  useEffect(() => {
    // Until everything is there, what was planned the last time stays.
    if (!households || !pets || !medicines || !schedules || !doses || !foods || !plans || !feedings) return;
    const reminders = planReminders({ households, pets, medicines, schedules, doses, foods, plans, feedings }, choice, new Date());
    // At once, as the phone may be put away right after a dose is logged.
    void mayRemind().then((allowed) => (allowed ? setReminders(reminders) : undefined)).catch(() => {});
  }, [households, pets, medicines, schedules, doses, foods, plans, feedings, choice, opened]);

  const router = useRouter();
  const tapped = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!tapped) return;
    Notifications.clearLastNotificationResponse();
    router.dismissTo('/');
  }, [tapped, router]);

  return null;
}
