import { EmptyState } from 'oev-design-system/native';

/** When a part of a screen could not be loaded. */
export function Problem({ error, onRetry }: { error: Error; onRetry: () => unknown }) {
  return <EmptyState title="Something went wrong" body={error.message} action={{ label: 'Try again', onPress: () => void onRetry() }} />;
}
