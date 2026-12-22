import type { Feeding } from '@oevpets/core';
import { useFeedings, useWriteLog } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, EmptyState, Screen, spacing } from 'oev-design-system/native';
import { Alert, StyleSheet } from 'react-native';

import { FeedingForm } from '@/food/FeedingForm';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';

export default function EditFeedingScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isLoadingError, refetch } = useFeedings();
  const feeding = data?.find((one) => one.id === id);
  return (
    <Screen scroll style={styles.screen}>
      {isLoadingError ? <Problem error={error} onRetry={refetch} />
        : !data ? <Loading />
        : !feeding ? <EmptyState title="This is not here" body="It may have been deleted, or is older than two weeks." action={{ label: 'Close', onPress: () => router.back() }} />
        : <Edit feeding={feeding} />}
    </Screen>
  );
}

function Edit({ feeding }: { feeding: Feeding }) {
  const router = useRouter();
  const write = useWriteLog(() => router.back());

  const ask = () =>
    Alert.alert('Delete this feeding?', 'The food counts as not eaten.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => write.mutate({ type: 'delete', feeding }) },
    ]);

  return (
    <>
      <WithHome>{(home) => <FeedingForm start={{ ...feeding, grams: String(feeding.grams) }} home={home} />}</WithHome>
      <Button variant="danger" label="Delete feeding" onPress={ask} />
    </>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
