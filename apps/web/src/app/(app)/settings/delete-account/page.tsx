import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { DeleteAccount } from './DeleteAccount';

export const metadata: Metadata = { title: 'Delete account' };

export default function DeleteAccountPage() {
  return <FormPage><DeleteAccount /></FormPage>;
}
