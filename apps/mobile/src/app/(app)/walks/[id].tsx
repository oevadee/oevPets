import { walkFields, type Walk } from '@oevpets/core';
import { loggedId, useFriends, useSharedWalks, useUnsent, useWalks, useWriteLog } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, EmptyState, Loading, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ModalScreen, useLeave } from '@/ui/ModalScreen';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';
import { WalkForm } from '@/walks/WalkForm';

export default function EditWalkScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isLoadingError, refetch } = useWalks();
  const walk = data?.find((one) => one.id === id);
  return (
    <ModalScreen>
      {isLoadingError ? <Problem error={error} onRetry={refetch} />
        : !data ? <Loading />
        : !walk ? <EmptyState title="This walk is not here" body="It may have been deleted." />
        : <Edit walk={walk} />}
    </ModalScreen>
  );
}

function Edit({ walk }: { walk: Walk }) {
  const router = useRouter();
  const leave = useLeave();
  const write = useWriteLog(() => leave(router.back));
  const [start] = useState(() => walkFields(walk));

  const ask = () =>
    Alert.alert('Delete this walk?', 'It will no longer count in the stats.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => write.mutate({ type: 'delete', walk }) },
    ]);

  return (
    <>
      <WithHome>{(home) => <WalkForm start={start} isNew={false} home={home} onSaved={() => leave(router.back)} />}</WithHome>
      <Share walk={walk} />
      <Button variant="danger" label="Delete walk" onPress={ask} />
    </>
  );
}

/** Nothing for somebody without friends, or while the walk is on this phone only. */
function Share({ walk }: { walk: Walk }) {
  const router = useRouter();
  const { data: friends = [] } = useFriends();
  const { data: shared } = useSharedWalks();
  const unsent = useUnsent().some(({ write }) => loggedId(write) === walk.id);
  if (!shared || unsent || !friends.some(({ state }) => state === 'friend')) return null;
  if (shared.includes(walk.id)) return <Text color="textMuted">You shared this walk with your friends.</Text>;
  return <Button variant="soft" icon="square.and.arrow.up" label="Share with friends" onPress={() => router.push({ pathname: '/friends/share', params: { walk: walk.id } })} />;
}
