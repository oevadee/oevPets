import { EmptyState } from 'oev-design-system/native';

export type ProblemProps = {
  error: Error;
  onRetry: () => unknown;
  /** For a part of a screen whose main button is elsewhere. */
  soft?: boolean;
};

/** When a part of a screen could not be loaded. */
export function Problem({ error, onRetry, soft = false }: ProblemProps) {
  const action = { label: 'Try again', onPress: () => void onRetry(), variant: soft ? 'soft' as const : undefined };
  return <EmptyState title="Could not load this" body={error.message} action={action} />;
}
