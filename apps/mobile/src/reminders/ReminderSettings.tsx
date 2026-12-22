import type { ReminderChoice } from '@oevpets/core';
import { useData } from '@oevpets/data';
import { Button, SettingsCard, Text } from 'oev-design-system/native';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { SwitchRow } from '@/ui/SwitchRow';

import { useReminderChoice } from './choice';
import { mayRemind } from './notifications';

/** Null until iOS has answered. */
function useAllowed() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const check = useCallback(async (ask = false) => {
    const now = await mayRemind(ask);
    setAllowed(now);
    return now;
  }, []);
  useEffect(() => {
    void check();
    // Somebody may come back from the iPhone's settings.
    const appState = AppState.addEventListener('change', (next) => void (next === 'active' && check()));
    return () => appState.remove();
  }, [check]);
  return { allowed, check };
}

export function ReminderSettings({ userId }: { userId: string }) {
  const { choice, choose } = useReminderChoice(userId);
  const { allowed, check } = useAllowed();
  // Asks iOS first, so that the reminders are planned as soon as they are chosen.
  const change = (next: Partial<ReminderChoice>) =>
    void (Object.values(next).some(Boolean) ? check(true).then(() => choose(next)) : choose(next));
  return (
    <SettingsCard title="Reminders on this iPhone" icon="bell.fill">
      <SwitchRow label="Meds" value={choice.meds} onChange={(meds) => change({ meds })} />
      <SwitchRow label="Meals" value={choice.meals} onChange={(meals) => change({ meals })} />
      <SwitchRow label="Washing and fit checks" value={choice.things} onChange={(things) => change({ things })} />
      {allowed === false && Object.values(choice).some(Boolean) ? <NotAllowed /> : (
        <Text variant="caption" color="textMuted">
          They are planned for two weeks each time you open the app. Do not rely on them alone for a dose that matters.
        </Text>
      )}
    </SettingsCard>
  );
}

/** Next to a medicine, for as long as this phone does not remind of it. */
export function ReminderHint() {
  const { profile } = useData();
  const { choice, choose } = useReminderChoice(profile.userId);
  const { allowed, check } = useAllowed();
  if (allowed === null || (allowed && choice.meds)) return null;
  return (
    <SettingsCard title="Reminders" icon="bell.fill">
      {choice.meds ? <NotAllowed /> : (
        <>
          <Text>This iPhone does not remind you of meds yet.</Text>
          <Button
            variant="soft"
            label="Turn on reminders"
            onPress={() => void check(true).then(() => choose({ meds: true }))}
          />
        </>
      )}
    </SettingsCard>
  );
}

function NotAllowed() {
  return (
    <>
      <Text variant="caption" color="danger">iOS does not let oevPets send notifications.</Text>
      <Button variant="soft" label="Open iPhone settings" onPress={() => void Linking.openSettings()} />
    </>
  );
}
