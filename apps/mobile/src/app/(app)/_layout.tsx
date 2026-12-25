import { DataProvider, setAppActive } from '@oevpets/data';
import { randomUUID } from 'expo-crypto';
import { Stack } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import { useHeaderOptions, useModalOptions } from 'oev-design-system/navigation';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { Reminders } from '@/reminders/Reminders';
import { client } from '@/session/client';
import { useProfile } from '@/session/SessionProvider';

/** Everything for somebody who is signed in. */
export default function AppLayout() {
  const profile = useProfile();
  const headerOptions = useHeaderOptions();
  const modal = useModalOptions();

  useEffect(() => {
    const appState = AppState.addEventListener('change', (next) => setAppActive(next === 'active'));
    return () => appState.remove();
  }, []);

  if (!profile) return null; // Signing out right now.
  return (
    <DataProvider client={client} profile={profile} newId={randomUUID} storage={Storage}>
      <Stack screenOptions={headerOptions}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'oevPets' }} />
        <Stack.Screen name="profile" options={{ title: 'Profile' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="delete-account" options={{ title: 'Delete account' }} />
        <Stack.Screen name="friends/index" options={{ title: 'Friends' }} />
        <Stack.Screen name="friends/[id]" options={{ title: '' }} />
        <Stack.Screen name="friends/share" options={modal('Share with friends')} />
        <Stack.Screen name="pets/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="pets/new" options={modal('Add a pet')} />
        <Stack.Screen name="pets/[id]/edit" options={modal('Edit pet')} />
        <Stack.Screen name="walks/new" options={modal('Log a walk')} />
        <Stack.Screen name="walks/[id]" options={modal('Edit walk')} />
        <Stack.Screen name="food/[id]" options={{ title: '' }} />
        <Stack.Screen name="food/new" options={modal('Add a food')} />
        <Stack.Screen name="feedings/new" options={modal('Log food')} />
        <Stack.Screen name="feedings/[id]" options={modal('Edit feeding')} />
        <Stack.Screen name="meds/new" options={modal('Add a medicine')} />
        <Stack.Screen name="meds/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="meds/[id]/schedule" options={modal('Schedule')} />
        <Stack.Screen name="doses/new" options={modal('Log a dose')} />
        <Stack.Screen name="doses/[id]" options={modal('Edit dose')} />
        <Stack.Screen name="things/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="things/new" options={modal('Add a thing')} />
        <Stack.Screen name="things/[id]/edit" options={modal('Edit')} />
        <Stack.Screen name="things/wash" options={modal('Log a wash')} />
      </Stack>
      <Reminders />
    </DataProvider>
  );
}
