import { useProfileStats } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Profile } from 'oev-design-system/native';

import { personOf } from '@/session/personOf';
import { useProfile } from '@/session/SessionProvider';
import { useProfilePhoto } from '@/session/useProfilePhoto';

export default function ProfileScreen() {
  const router = useRouter();
  const profile = useProfile();
  const stats = useProfileStats();
  const photo = useProfilePhoto();
  if (!profile) return null; // Signing out right now.
  return <Profile person={personOf(profile)} stats={stats} photo={photo} onOpenSettings={() => router.push('/settings')} />;
}
