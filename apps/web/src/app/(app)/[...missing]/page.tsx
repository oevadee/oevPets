import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

export const metadata: Metadata = { title: 'Not here' };

/** Every address without a page of its own. Without this, Next.js shows the root `not-found.tsx`, which has no bar. */
export default function MissingPage() {
  notFound();
}
