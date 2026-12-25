import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { NewFeeding } from './NewFeeding';

export const metadata: Metadata = { title: 'Log food' };

export default function NewFeedingPage() {
  return <Page title="Log food" width="form"><NewFeeding /></Page>;
}
