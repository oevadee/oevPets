import type { Pet } from '@oevpets/core';
import { usePet } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { EmptyState } from 'oev-design-system/native';
import type { ReactNode } from 'react';

import { Loading } from './Loading';
import { Problem } from './Problem';

/** Loads a pet, and says so when there is none or it belongs to others. */
export function WithPet({ id, children }: { id: string; children: (pet: Pet) => ReactNode }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = usePet(id);
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (data === undefined) return <Loading />;
  if (data === null) {
    return <EmptyState title="This pet is not here" body="It may have been removed." action={{ label: 'All pets', onPress: () => router.dismissTo('/pets') }} />;
  }
  return children(data);
}
