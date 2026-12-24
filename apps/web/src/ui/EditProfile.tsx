'use client';

import { useRouter } from 'next/navigation';
import { ProfileForm } from 'oev-design-system/web';

import { account } from '@/lib/browser';

/** The name and username of the account. The server then sends the page again: the welcome page lets people in. */
export function EditProfile(props: { name: string | null; username: string | null; submitLabel?: string }) {
  const router = useRouter();
  return (
    <ProfileForm
      {...props}
      onSave={async ({ name, username }) => {
        const result = await account.saveProfile(username, name);
        if (result === 'ok') router.refresh();
        return result;
      }}
    />
  );
}
