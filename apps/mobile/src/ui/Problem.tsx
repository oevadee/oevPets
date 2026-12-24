import { Button, EmptyState } from 'oev-design-system/native';

export type ProblemProps = {
  error: Error;
  onRetry: () => unknown;
  /** For a part of a screen whose main button is elsewhere. */
  soft?: boolean;
};

/** When a part of a screen could not be loaded. */
export function Problem({ error, onRetry, soft = false }: ProblemProps) {
  const retry = { label: 'Try again', onPress: () => void onRetry() };
  return (
    <>
      <EmptyState title="Something went wrong" body={error.message} action={soft ? undefined : retry} />
      {soft ? <Button variant="soft" {...retry} /> : null}
    </>
  );
}
