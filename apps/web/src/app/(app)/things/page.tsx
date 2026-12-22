import type { Metadata } from 'next';

import { Things } from './Things';

export const metadata: Metadata = { title: 'Things' };

export default function ThingsPage() {
  return <Things />;
}
