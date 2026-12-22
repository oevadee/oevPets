import { walkFields, type Walk } from '@oevpets/core';
import { useWalks, useWriteWalk } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, EmptyState, Screen, spacing } from 'oev-design-system/native';
import { useState } from 'react';
import { Alert, StyleSheet } from 'react-native';

import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';
import { WalkForm } from '@/walks/WalkForm';

export default function EditWalkScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isLoadingError, refetch } = useWalks();
  const walk = data?.find((one) => one.id === id);
  return (
    <Screen scroll style={styles.screen}>
      {isLoadingError ? <Problem error={error} onRetry={refetch} />
        : !data ? <Loading />
        : !walk ? <EmptyState title="This walk is not here" body="It may have been deleted." action={{ label: 'Close', onPress: () => router.back() }} />
        : <Edit walk={walk} />}
    </Screen>
  );
}

function Edit({ walk }: { walk: Walk }) {
  const router = useRouter();
  const write = useWriteWalk();
  const [start] = useState(() => walkFields(walk));

  const ask = () =>
    Alert.alert('Delete this walk?', 'It will no longer count in the stats.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => write.mutate({ type: 'delete', walk }, { onSuccess: () => router.back() }) },
    ]);

  return (
    <>
      <WithHome>{(home) => <WalkForm start={start} isNew={false} home={home} onSaved={() => router.back()} />}</WithHome>
      <Button variant="danger" label="Delete walk" onPress={ask} />
    </>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
