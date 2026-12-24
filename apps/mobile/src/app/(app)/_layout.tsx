import { DataProvider, setAppActive } from '@oevpets/data';
import { randomUUID } from 'expo-crypto';
import { Stack } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import { useHeaderOptions } from 'oev-design-system/navigation';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { Reminders } from '@/reminders/Reminders';
import { client } from '@/session/client';
import { useProfile } from '@/session/SessionProvider';

/** Everything for somebody who is signed in. */
export default function AppLayout() {
  const profile = useProfile();
  const headerOptions = useHeaderOptions();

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
        <Stack.Screen name="friends/share" options={{ title: 'Share with friends', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="pets/[id]/index" options={{ title: '' }} />
        {/* No swipe to close: it would lose what was typed. The forms have a Cancel button. */}
        <Stack.Screen name="pets/new" options={{ title: 'Add a pet', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="pets/[id]/edit" options={{ title: 'Edit pet', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="walks/new" options={{ title: 'Log a walk', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="walks/[id]" options={{ title: 'Edit walk', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="food/[id]" options={{ title: '' }} />
        <Stack.Screen name="food/new" options={{ title: 'Add a food', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="feedings/new" options={{ title: 'Log food', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="feedings/[id]" options={{ title: 'Edit feeding', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="meds/new" options={{ title: 'Add a medicine', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="meds/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="meds/[id]/schedule" options={{ title: 'Schedule', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="doses/new" options={{ title: 'Log a dose', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="doses/[id]" options={{ title: 'Edit dose', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="things/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="things/new" options={{ title: 'Add a thing', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="things/[id]/edit" options={{ title: 'Edit', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="things/wash" options={{ title: 'Log a wash', presentation: 'modal', gestureEnabled: false }} />
      </Stack>
      <Reminders />
    </DataProvider>
  );
}
