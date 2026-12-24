'use client';

import { EmptyState } from 'oev-design-system/web';
import { useEffect } from 'react';

/** What Next.js gives to an `error.tsx`. `retry` asks the server for the page again. */
export type PageFailedProps = { error: unknown; retry: () => void };

/** In place of a page that broke. */
export function PageFailed({ error, retry }: PageFailedProps) {
  useEffect(() => console.error(error), [error]);
  return <EmptyState title="Could not open this page" body="Check your connection and try again." action={{ label: 'Try again', onPress: retry }} />;
}
