import { useDiscardUnsent, useMedicines, useUnsent } from '@oevpets/data';
import { Button, SettingsCard } from 'oev-design-system/native';

import { ErrorText } from '@/ui/ErrorText';

import { DoseLine } from './DoseLine';

/** Doses on this phone that the server did not accept. */
export function RefusedDoses() {
  const unsent = useUnsent();
  const discard = useDiscardUnsent();
  const { data: medicines = [] } = useMedicines();
  return unsent.map(({ id, write, refused }) => refused && 'dose' in write ? (
    <SettingsCard key={id} title="Dose not saved" icon="exclamationmark.triangle.fill">
      <DoseLine dose={write.dose} name={medicines.find((medicine) => medicine.id === write.dose.medicineId)?.name ?? 'Removed medicine'} withDay />
      <ErrorText>{refused}</ErrorText>
      <Button label="Remove from this phone" variant="danger" onPress={() => discard(id)} />
    </SettingsCard>
  ) : null);
}
