'use client';

import { useRouter } from 'next/navigation';
import { EmptyState } from 'oev-design-system/web';

export function NoPets() {
  const router = useRouter();
  return <EmptyState title="No pets yet" body="Add your first pet to start." action={{ label: 'Add a pet', onPress: () => router.push('/pets/new') }} />;
}
