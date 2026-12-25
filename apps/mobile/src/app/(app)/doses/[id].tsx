import type { Dose } from '@oevpets/core';
import { useDoses, useWriteLog } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, EmptyState, Loading } from 'oev-design-system/native';
import { Alert } from 'react-native';

import { DoseForm } from '@/meds/DoseForm';
import { WithMedicine } from '@/meds/WithMedicine';
import { ModalScreen, useLeave } from '@/ui/ModalScreen';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';

export default function EditDoseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isLoadingError, refetch } = useDoses();
  const dose = data?.find((one) => one.id === id);
  return (
    <ModalScreen>
      {isLoadingError ? <Problem error={error} onRetry={refetch} />
        : !data ? <Loading />
        : !dose ? <EmptyState title="This is not here" body="It may have been deleted." />
        : <Edit dose={dose} />}
    </ModalScreen>
  );
}

function Edit({ dose }: { dose: Dose }) {
  const router = useRouter();
  const leave = useLeave();
  const write = useWriteLog(() => leave(router.back));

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
