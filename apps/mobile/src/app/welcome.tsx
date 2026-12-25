import type { KnownProfile } from '@oevpets/core';
import { ProfileForm, Screen, spacing, Text } from 'oev-design-system/native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { account } from '@/session/client';
import { useSession } from '@/session/SessionProvider';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';

/** Before the app opens for somebody new, filled in with what another oev app knows. Saving lets friends find them. */
export default function WelcomeScreen() {
  const { reload } = useSession();
  const [known, setKnown] = useState<KnownProfile | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const load = useCallback(() => {
    setError(null);
    void account.knownProfile().then(setKnown, setError);
  }, []);
  useEffect(load, [load]);

  const save = async ({ name, username }: { name: string; username: string }) => {
    const result = await account.saveProfile(username, name);
    // The app opens once the profile is loaded. Without it, trying again saves the same once more.
    return result === 'ok' && !(await reload()) ? 'offline' : result;
  };
  return (
    <Screen scroll style={styles.screen}>
      <Text variant="title">Welcome</Text>
      <Text color="textMuted">Pick a name and a username. They are the same in every oev app, and friends find you by the username.</Text>
      {known ? <ProfileForm {...known} onSave={save} submitLabel="Continue" />
        : error ? <Problem error={error} onRetry={load} /> : <Loading />}
    </Screen>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
