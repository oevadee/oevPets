import { AccentThemePicker, Button, Screen, Segmented, SettingsCard, spacing, useTheme, type ThemePreference } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { clearReminders } from '@/reminders/notifications';
import { ReminderSettings } from '@/reminders/ReminderSettings';
import { account } from '@/session/client';
import { useProfile } from '@/session/SessionProvider';
import { DataSettings } from '@/ui/DataSettings';
import { HouseholdSettings } from '@/ui/HouseholdSettings';
import { ProfileForm } from '@/ui/ProfileForm';

const APPEARANCES: { value: ThemePreference; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];

export default function SettingsScreen() {
  const profile = useProfile();
  const { preference, setPreference } = useTheme();
  return (
    <Screen scroll style={styles.screen}>
      <SettingsCard title="Profile" icon="person.fill">
        {profile ? <ProfileForm profile={profile} submitLabel="Save" /> : null}
      </SettingsCard>
      <HouseholdSettings />
      {profile ? <ReminderSettings userId={profile.userId} /> : null}
      <SettingsCard title="Look" icon="paintpalette.fill">
        <AccentThemePicker />
        <Segmented label="Appearance" options={APPEARANCES} value={preference} onChange={setPreference} />
      </SettingsCard>
      <DataSettings />
      <Button label="Sign out" variant="secondary" onPress={() => void clearReminders().finally(() => account.signOut())} />
    </Screen>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
