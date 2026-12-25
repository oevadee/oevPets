import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { DeleteAccount } from './DeleteAccount';

export const metadata: Metadata = { title: 'Delete account' };

export default function DeleteAccountPage() {
  return <Page title="Delete account" width="form" back={{ href: '/settings', label: 'Profile and settings' }}><DeleteAccount /></Page>;
}
