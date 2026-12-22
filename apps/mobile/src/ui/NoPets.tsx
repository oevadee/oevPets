import { useRouter } from 'expo-router';
import { EmptyState } from 'oev-design-system/native';

export function NoPets() {
  const router = useRouter();
  return <EmptyState title="No pets yet" body="Add your first pet to start." action={{ label: 'Add a pet', onPress: () => router.push('/pets/new') }} />;
}
