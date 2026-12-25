import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { NewFood } from './NewFood';

export const metadata: Metadata = { title: 'Add a food' };

export default function NewFoodPage() {
  return <Page title="Add a food" width="form"><NewFood /></Page>;
}
