import type { KeyValue } from '@oevpets/core';
import { dehydrate, hydrate, type QueryClient } from '@tanstack/react-query';

/** Change the number when the shape of something loaded changes. The old copy is then ignored. */
const keyOf = (userId: string) => `cache.2.${userId}`;

/** What was loaded the last time, so that the app opens with it also without a connection. */
export function savedCache(queries: QueryClient, storage: KeyValue, userId: string): void {
  try {
    hydrate(queries, JSON.parse(storage.getItemSync(keyOf(userId)) ?? 'null'));
  } catch {
    // Unreadable: it is loaded again.
  }
}

/** Saves what is loaded, at most once a second. Returns how to stop. */
export function keepCache(queries: QueryClient, storage: KeyValue, userId: string): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = () => {
    timer = null;
    storage.setItemSync(keyOf(userId), JSON.stringify(dehydrate(queries, { shouldDehydrateMutation: () => false })));
  };
  const stop = queries.getQueryCache().subscribe(({ type }) => {
    if (type === 'updated') timer ??= setTimeout(save, 1000);
  });
  return () => {
    stop();
    if (timer) clearTimeout(timer);
  };
}
