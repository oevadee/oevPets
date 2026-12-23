import type { Metadata } from 'next';

import { DeleteAccount } from './DeleteAccount';

export const metadata: Metadata = { title: 'Delete account' };

export default function DeleteAccountPage() {
  return <DeleteAccount />;
}
