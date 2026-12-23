import { SHOWN_NOTE } from '@oevpets/core';
import { usePets, useShownPets, useShowPet } from '@oevpets/data';
import { SettingsCard, Text } from 'oev-design-system/native';

import { ErrorText } from '@/ui/ErrorText';
import { SwitchRow } from '@/ui/SwitchRow';

/** Which pets the friends of this person see. */
export function ShownPets() {
  const { data: pets = [] } = usePets();
  const { data: shown } = useShownPets();
  const show = useShowPet();
  if (!shown || pets.length === 0) return null;
  return (
    <SettingsCard title="What your friends see" icon="eye.fill">
      <Text variant="caption" color="textMuted">{SHOWN_NOTE}</Text>
      {pets.map((pet) => (
        <SwitchRow key={pet.id} label={pet.name} value={shown.includes(pet.id)} onChange={(on) => show.mutate({ pet, shown: on })} />
      ))}
      <ErrorText>{show.error?.message}</ErrorText>
    </SettingsCard>
  );
}
