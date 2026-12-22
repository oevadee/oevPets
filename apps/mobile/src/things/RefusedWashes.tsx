import { useDiscardUnsent, useItems, useUnsent } from '@oevpets/data';
import { Button, SettingsCard, Text } from 'oev-design-system/native';

import { shortDay } from '@/dates';
import { ErrorText } from '@/ui/ErrorText';

/** Washes on this phone that the server did not accept. */
export function RefusedWashes() {
  const unsent = useUnsent();
  const discard = useDiscardUnsent();
  const { data: items = [] } = useItems();
  return unsent.map(({ id, write, refused }) => refused && 'wash' in write ? (
    <SettingsCard key={id} title="Wash not saved" icon="exclamationmark.triangle.fill">
      <Text>{[shortDay(write.wash.washedOn), ...items.filter((item) => write.wash.itemIds.includes(item.id)).map(({ name }) => name)].join(' · ')}</Text>
      <ErrorText>{refused}</ErrorText>
      <Button label="Remove from this phone" variant="danger" onPress={() => discard(id)} />
    </SettingsCard>
  ) : null);
}
