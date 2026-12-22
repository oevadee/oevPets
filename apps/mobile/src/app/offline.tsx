import { EmptyState, Screen } from 'oev-design-system/native';

import { useSession } from '@/session/SessionProvider';

/** Only after signing in on a phone that then lost its connection before the profile was loaded. */
export default function OfflineScreen() {
  const { reload } = useSession();
  return (
    <Screen edges={['top', 'bottom']}>
      <EmptyState
        title="Could not reach oevPets"
        body="Check your connection and try again."
        action={{ label: 'Try again', onPress: () => void reload() }}
      />
    </Screen>
  );
}
