import { describeLeaving } from '@oevpets/core';
import { useData, useDeleteAccount, useHouseholds } from '@oevpets/data';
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
  const remove = useDeleteAccount();

  const leave = async () => {
    await remove.mutateAsync();
    await clearReminders().catch(() => {});
    await account.signOut();
    forget(profile.userId);
  };
  const ask = () =>
    Alert.alert('Delete your account?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete account', style: 'destructive', onPress: () => void leave().catch(() => {}) }, // What went wrong shows below.
    ]);

  if (isLoadingError) return <Screen><Problem error={error} onRetry={refetch} /></Screen>;
  if (!households) return <Screen><Loading /></Screen>;
  return (
    <Screen scroll style={styles.screen}>
      <SettingsCard title="What happens" icon="trash.fill">
        <Text>Your login, your name and your username are deleted at once, for good.</Text>
        {households.map((household) => <Text key={household.id}>{describeLeaving(household, profile.userId)}</Text>)}
        <Text color="textMuted">To keep a copy, export your data in Settings first.</Text>
      </SettingsCard>
      <ErrorText>{remove.error?.message}</ErrorText>
      <Button variant="danger" label="Delete account" loading={remove.isPending} onPress={ask} />
    </Screen>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
