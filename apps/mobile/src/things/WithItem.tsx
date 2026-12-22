import type { Item } from '@oevpets/core';
import { useItems } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { EmptyState } from 'oev-design-system/native';
import type { ReactNode } from 'react';

import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';

export function WithItem({ id, children }: { id: string; children: (item: Item) => ReactNode }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useItems();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const item = data.find((one) => one.id === id);
  if (!item) return <EmptyState title="This is not here" body="It may have been removed." action={{ label: 'All things', onPress: () => router.dismissTo('/things') }} />;
  return children(item);
}
