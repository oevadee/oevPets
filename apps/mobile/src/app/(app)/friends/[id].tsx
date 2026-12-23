import { BLOCK_NOTE, describePet, REMOVE_NOTE, today, type Friend } from '@oevpets/core';
import { useChangeFriend, useFriendPets, useFriends } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, EmptyState, radius, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { Alert, StyleSheet, View } from 'react-native';

import { Avatar, Photo } from '@/ui/Avatar';
import { ErrorText } from '@/ui/ErrorText';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';

export default function FriendScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useFriends();
  const person = data?.find(({ userId }) => userId === id);
  return (
    <Screen scroll style={styles.screen}>
      {isLoadingError ? <Problem error={error} onRetry={refetch} />
        : !data ? <Loading />
        : person ? <Details person={person} />
        : <EmptyState title="This person is not here" body="You are not friends, and nobody has asked." action={{ label: 'All friends', onPress: () => router.dismissTo('/friends') }} />}
    </Screen>
  );
}

const STATES = { friend: 'Your friend', sent: 'Has not answered yet', received: 'Wants to be friends', blocked: 'Blocked' } as const;

function Details({ person }: { person: Friend }) {
  const router = useRouter();
  const stay = useChangeFriend();
  const leave = useChangeFriend(() => router.back());
  const { userId, displayName, state } = person;

  const ask = (change: 'remove' | 'block') =>
    Alert.alert(change === 'block' ? `Block ${displayName}?` : `Remove ${displayName}?`, change === 'block' ? BLOCK_NOTE : REMOVE_NOTE, [
      { text: 'Cancel', style: 'cancel' },
      { text: change === 'block' ? 'Block' : 'Remove', style: 'destructive', onPress: () => leave.mutate({ change, userId }) },
    ]);
  const busy = stay.isPending || leave.isPending;
  return (
    <>
      <View style={styles.head}>
        <Avatar name={displayName} seed={userId} size={96} />
        <Text variant="title" style={styles.centered}>{displayName}</Text>
        <Text color="textMuted" style={styles.centered}>@{person.username} · {STATES[state]}</Text>
      </View>
      {state === 'friend' ? <Pets person={person} /> : null}
      <ErrorText>{(stay.error ?? leave.error)?.message}</ErrorText>
      {state === 'received' ? (
        <>
          <Button label="Accept" disabled={busy} onPress={() => stay.mutate({ change: 'accept', userId })} />
          <Button variant="soft" label="Decline" disabled={busy} onPress={() => leave.mutate({ change: 'remove', userId })} />
        </>
      ) : null}
      {state === 'sent' ? <Button variant="soft" label="Take back the request" disabled={busy} onPress={() => leave.mutate({ change: 'remove', userId })} /> : null}
      {state === 'friend' ? <Button variant="danger" label="Remove friend" disabled={busy} onPress={() => ask('remove')} /> : null}
      {state === 'blocked'
        ? <Button variant="soft" label="Unblock" disabled={busy} onPress={() => leave.mutate({ change: 'unblock', userId })} />
        : <Button variant="danger" label="Block" disabled={busy} onPress={() => ask('block')} />}
    </>
  );
}

function Pets({ person }: { person: Friend }) {
  const { colors } = useTheme();
  const { data, error, isLoadingError, refetch } = useFriendPets();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const pets = data.filter(({ friendId }) => friendId === person.userId);
  if (pets.length === 0) return <Text color="textMuted" style={styles.centered}>{person.displayName} shows no pets.</Text>;
  return pets.map((pet) => (
    <View key={pet.id} accessible style={[styles.pet, { backgroundColor: colors.surface }]}>
      <Photo of={pet} size={64} />
      <View style={styles.words}>
        <Text variant="heading">{pet.name}</Text>
        <Text variant="caption" color="textMuted">{describePet(pet, today())}</Text>
      </View>
    </View>
  ));
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  head: { alignItems: 'center', gap: spacing.sm },
  centered: { textAlign: 'center' },
  pet: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg },
  words: { flex: 1, gap: spacing.xs },
});
