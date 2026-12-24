import type { KnownProfile } from '@oevpets/core';
import { ProfileForm, Screen, spacing, Text } from 'oev-design-system/native';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { account } from '@/session/client';
import { useSession } from '@/session/SessionProvider';

/** Between creating an account and the app: everybody has a username, so that friends can find them later. */
export default function WelcomeScreen() {
  const { reload } = useSession();
  const [known, setKnown] = useState<KnownProfile | null>(null);
  useEffect(() => {
    // Without an answer the form starts empty.
    void account.knownProfile().then(setKnown, () => {});
  }, []);

  const save = async ({ name, username }: { name: string; username: string }) => {
    const result = await account.saveProfile(username, name);
    // The app opens once the profile is loaded. Without it, trying again saves the same once more.
    return result === 'ok' && !(await reload()) ? 'offline' : result;
  };
  return (
    <Screen scroll style={styles.screen}>
      <Text variant="title">Welcome</Text>
      <Text color="textMuted">Pick a name and a username. They are the same in every oev app.</Text>
      <ProfileForm name={known?.name} username={known?.username} onSave={save} submitLabel="Continue" />
    </Screen>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
