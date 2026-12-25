import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { NewWalk } from './NewWalk';

export const metadata: Metadata = { title: 'Log a walk' };

export default function NewWalkPage() {
  return <Page title="Log a walk" width="form"><NewWalk /></Page>;
}
