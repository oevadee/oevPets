import type { Pet } from '@oevpets/core';
import { useItems } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, SettingsCard } from 'oev-design-system/native';

import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';
import { Rows } from '@/ui/Rows';

import { ItemRow } from './ItemRow';

/** The toys, gear and bedding that this pet uses. */
export function PetThings({ pet }: { pet: Pet }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useItems();
  if (isLoadingError) return <Problem soft error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  return (
    <SettingsCard title="Toys and gear" icon="teddybear.fill">
      <Rows>{data.filter(({ petIds, retired }) => petIds.includes(pet.id) && !retired).map((item) => <ItemRow key={item.id} item={item} />)}</Rows>
      <Button variant="soft" label="Add a thing" onPress={() => router.push({ pathname: '/things/new', params: { petId: pet.id } })} />
    </SettingsCard>
  );
}
