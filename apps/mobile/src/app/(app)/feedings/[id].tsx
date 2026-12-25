import type { Feeding } from '@oevpets/core';
import { useFeedings, useWriteLog } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, EmptyState, Loading } from 'oev-design-system/native';
import { Alert } from 'react-native';

import { FeedingForm } from '@/food/FeedingForm';
import { ModalScreen, useLeave } from '@/ui/ModalScreen';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';

export default function EditFeedingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isLoadingError, refetch } = useFeedings();
  const feeding = data?.find((one) => one.id === id);
  return (
    <ModalScreen>
      {isLoadingError ? <Problem error={error} onRetry={refetch} />
        : !data ? <Loading />
        : !feeding ? <EmptyState title="This is not here" body="It may have been deleted, or is older than two weeks." />
        : <Edit feeding={feeding} />}
    </ModalScreen>
  );
}

function Edit({ feeding }: { feeding: Feeding }) {
  const router = useRouter();
  const leave = useLeave();
  const write = useWriteLog(() => leave(router.back));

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
