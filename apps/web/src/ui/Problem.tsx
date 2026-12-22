'use client';

import { EmptyState } from 'oev-design-system/web';

/** When a part of a page could not be loaded. */
export function Problem({ error, onRetry }: { error: Error; onRetry: () => unknown }) {
  return <EmptyState title="Something went wrong" body={error.message} action={{ label: 'Try again', onPress: () => void onRetry() }} />;
}
