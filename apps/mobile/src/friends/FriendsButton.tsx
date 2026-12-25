import { useRouter } from 'expo-router';
import { HeaderButton } from 'oev-design-system/native';

/** In the header of Today, left of the profile. */
export function FriendsButton() {
  const router = useRouter();
  return <HeaderButton icon="person.2" label="Friends" onPress={() => router.push('/friends')} />;
}
