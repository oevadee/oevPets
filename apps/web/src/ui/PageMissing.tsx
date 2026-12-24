'use client';

import { useRouter } from 'next/navigation';
import { EmptyState } from 'oev-design-system/web';

/** For an address that leads nowhere. */
export function PageMissing() {
  const router = useRouter();
  return <EmptyState title="This page is not here" body="The link may be old, or have a typo." action={{ label: 'Go to Today', onPress: () => router.replace('/') }} />;
}
