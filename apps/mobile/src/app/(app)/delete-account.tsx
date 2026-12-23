import { describeLeaving, describeLogin } from '@oevpets/core';
import { useData, useDeleteAccount, useHouseholds, useOtherApps } from '@oevpets/data';
import { Button, Screen, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { Alert, StyleSheet } from 'react-native';

import { clearReminders } from '@/reminders/notifications';
import { account } from '@/session/client';
import { forget } from '@/session/forget';
import { ErrorText } from '@/ui/ErrorText';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';

export default function DeleteAccountScreen() {
  const { profile } = useData();
  const { data: households, error, isLoadingError, refetch } = useHouseholds();
  const { data: others = [], isLoading } = useOtherApps(); // Without an answer the login stays where another app uses it.
  const remove = useDeleteAccount();
  const names = others.join(' and ');

  const leave = async (everywhere: boolean) => {
    await remove.mutateAsync(everywhere);
    await clearReminders().catch(() => {});
    await account.signOut();
    forget(profile.userId);
  };
  const ask = (everywhere: boolean) =>
    Alert.alert('Delete your account?', `${everywhere ? `Everything in oevPets and ${names} goes, and your login. ` : ''}This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete account', style: 'destructive', onPress: () => void leave(everywhere).catch(() => {}) }, // What went wrong shows below.
    ]);

  if (isLoadingError) return <Screen><Problem error={error} onRetry={refetch} /></Screen>;
  if (!households || isLoading) return <Screen><Loading /></Screen>;
  return (
    <Screen scroll style={styles.screen}>
      <SettingsCard title="What happens" icon="trash.fill">
        <Text>{describeLogin(others)}</Text>
        {households.map((household) => <Text key={household.id}>{describeLeaving(household, profile.userId)}</Text>)}
        <Text color="textMuted">To keep a copy, export your data in Settings first.</Text>
      </SettingsCard>
      <ErrorText>{remove.error?.message}</ErrorText>
      <Button variant="danger" label="Delete account" loading={remove.isPending} onPress={() => ask(false)} />
      {others.length ? <Button variant="danger" label={`Delete ${names} too`} disabled={remove.isPending} onPress={() => ask(true)} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
