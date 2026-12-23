import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Settings, SettingsCard } from 'oev-design-system/native';
import { useState } from 'react';

import { clearReminders } from '@/reminders/notifications';
import { ReminderSettings } from '@/reminders/ReminderSettings';
import { account } from '@/session/client';
import { useProfile, useSession } from '@/session/SessionProvider';
import { DataSettings } from '@/ui/DataSettings';
import { HouseholdSettings } from '@/ui/HouseholdSettings';
import { ProfileForm } from '@/ui/ProfileForm';

/** In the order that every oev app has. */
export default function SettingsScreen() {
  const router = useRouter();
  const profile = useProfile();
  const { email } = useSession();
  const [leaving, setLeaving] = useState(false);
  const signOut = () => {
    setLeaving(true);
    void clearReminders()
      .catch(() => {}) // They say nothing private, and go with the next plan.
      .then(() => account.signOut())
      .finally(() => setLeaving(false));
  };
  return (
    <Settings
      profile={
        <SettingsCard title="Profile" icon="person.fill">
          {profile ? <ProfileForm profile={profile} submitLabel="Save" /> : null}
        </SettingsCard>
      }
      data={<DataSettings />}
      account={{
        email,
        busy: leaving ? 'signing-out' : null,
        onSignOut: signOut,
        onDelete: () => router.push('/delete-account'), // Says what happens to each household, and asks there.
      }}
      version={`oevPets ${Constants.expoConfig?.version ?? ''}`.trim()}
    >
      <HouseholdSettings />
      {profile ? <ReminderSettings userId={profile.userId} /> : null}
    </Settings>
  );
}
