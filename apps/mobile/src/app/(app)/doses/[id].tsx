import type { Dose } from '@oevpets/core';
import { useDoses, useWriteLog } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, EmptyState, Screen, spacing } from 'oev-design-system/native';
import { Alert, StyleSheet } from 'react-native';

import { DoseForm } from '@/meds/DoseForm';
import { WithMedicine } from '@/meds/WithMedicine';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';

export default function EditDoseScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isLoadingError, refetch } = useDoses();
  const dose = data?.find((one) => one.id === id);
  return (
    <Screen scroll style={styles.screen}>
      {isLoadingError ? <Problem error={error} onRetry={refetch} />
        : !data ? <Loading />
        : !dose ? <EmptyState title="This is not here" body="It may have been deleted." action={{ label: 'Close', onPress: () => router.back() }} />
        : <Edit dose={dose} />}
    </Screen>
  );
}

function Edit({ dose }: { dose: Dose }) {
  const router = useRouter();
  const write = useWriteLog(() => router.back());

  const ask = () =>
    Alert.alert('Delete this entry?', dose.slot ? 'The dose is then open again, as if nobody had given it.' : 'It then counts as not given.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => write.mutate({ type: 'delete', dose }) },
    ]);

  return (
    <>
      <WithMedicine id={dose.medicineId}>
        {(medicine) => <WithHome>{(home) => <DoseForm start={dose} medicine={medicine} home={home} />}</WithHome>}
      </WithMedicine>
      <Button variant="danger" label="Delete" onPress={ask} />
    </>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
