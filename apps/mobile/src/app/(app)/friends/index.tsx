import type { Friend } from '@oevpets/core';
import { useFriendPets, useFriends } from '@oevpets/data';
import { Screen, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { AskForm } from '@/friends/AskForm';
import { FriendRow } from '@/friends/FriendRow';
import { Requests } from '@/friends/Requests';
import { ShownPets } from '@/friends/ShownPets';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';

export default function FriendsScreen() {
  const { data, error, isLoadingError, refetch } = useFriends();
  const { data: pets = [] } = useFriendPets();
  if (isLoadingError) return <Screen><Problem error={error} onRetry={refetch} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;
  const having = (state: Friend['state']) => data.filter((person) => person.state === state);
  const [friends, sent, blocked] = [having('friend'), having('sent'), having('blocked')];
  const petsOf = (person: Friend) => pets.filter(({ friendId }) => friendId === person.userId).map(({ name }) => name).join(', ');
  return (
    <Screen scroll style={styles.screen}>
      <Requests people={having('received')} />
      <SettingsCard title="Your friends" icon="person.2.fill">
        {friends.length
          ? friends.map((person) => <FriendRow key={person.userId} person={person} note={petsOf(person) || 'Shows no pets'} />)
          : <Text color="textMuted">Nobody yet. Ask somebody below.</Text>}
      </SettingsCard>
      <AskForm />
      {sent.length ? (
        <SettingsCard title="Waiting for an answer" icon="hourglass">
          {sent.map((person) => <FriendRow key={person.userId} person={person} />)}
        </SettingsCard>
      ) : null}
      <ShownPets />
      {blocked.length ? (
        <SettingsCard title="Blocked" icon="hand.raised.fill">
          {blocked.map((person) => <FriendRow key={person.userId} person={person} />)}
        </SettingsCard>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
