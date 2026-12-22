import { DataProvider, setAppActive } from '@oevpets/data';
import { randomUUID } from 'expo-crypto';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { client } from '@/session/client';
import { useProfile } from '@/session/SessionProvider';

/** Everything for somebody who is signed in. */
export default function AppLayout() {
  const profile = useProfile();

  useEffect(() => {
    const appState = AppState.addEventListener('change', (next) => setAppActive(next === 'active'));
    return () => appState.remove();
  }, []);

  if (!profile) return null; // Signing out right now.
  return (
    <DataProvider client={client} profile={profile} newId={randomUUID}>
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Pets' }} />
        <Stack.Screen name="pets/[id]/index" options={{ title: '' }} />
        {/* No swipe to close: it would lose what was typed. The forms have a Cancel button. */}
        <Stack.Screen name="pets/new" options={{ title: 'Add a pet', presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="pets/[id]/edit" options={{ title: 'Edit pet', presentation: 'modal', gestureEnabled: false }} />
      </Stack>
    </DataProvider>
  );
}
