import { useRouter } from 'expo-router';
import { TabStack } from 'oev-design-system/navigation';
import type { ReactNode } from 'react';

import { useProfile } from '@/session/SessionProvider';
import { personOf } from '@/session/personOf';

/** The `_layout` of every tab. `action` is one more button, left of the profile. */
export function Tab({ title, action }: { title: string; action?: ReactNode }) {
  const router = useRouter();
  const profile = useProfile();
  return <TabStack title={title} profile={{ person: profile && personOf(profile), onPress: () => router.push('/profile') }} action={action} />;
}
