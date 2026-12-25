import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { NewPet } from './NewPet';

export const metadata: Metadata = { title: 'Add a pet' };

export default function NewPetPage() {
  return <Page title="Add a pet" width="form"><NewPet /></Page>;
}
