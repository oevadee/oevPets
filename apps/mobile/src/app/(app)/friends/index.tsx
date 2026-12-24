import type { Friend } from '@oevpets/core';
import { useFriendPets, useFriends } from '@oevpets/data';
import { Screen, Segmented, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AskForm } from '@/friends/AskForm';
import { Feed } from '@/friends/Feed';
import { FriendRow } from '@/friends/FriendRow';
import { Requests } from '@/friends/Requests';
import { ShownPets } from '@/friends/ShownPets';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';
import { Rows } from '@/ui/Rows';

const VIEWS = [{ value: 'posts', label: 'Posts' }, { value: 'people', label: 'People' }] as const;

export default function FriendsScreen() {
  const { data, error, isLoadingError, refetch } = useFriends();
  const [chosen, setView] = useState<'posts' | 'people' | null>(null);
  if (isLoadingError) return <Screen><Problem error={error} onRetry={refetch} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;
  const having = (state: Friend['state']) => data.filter((person) => person.state === state);
  // Without friends, the first thing to do is to ask somebody.
  const view = chosen ?? (having('friend').length ? 'posts' : 'people');
  return (
    <Screen scroll style={styles.screen}>
      <Requests people={having('received')} />
      <Segmented label="Show" options={VIEWS} value={view} onChange={setView} />
      {view === 'posts' ? <Feed soft={having('received').length > 0} /> : <Everybody friends={having('friend')} sent={having('sent')} blocked={having('blocked')} />}
    </Screen>
  );
}

function Everybody({ friends, sent, blocked }: Record<'friends' | 'sent' | 'blocked', Friend[]>) {
  const { data: pets, error, isLoadingError, refetch } = useFriendPets();
  const petsOf = (person: Friend) =>
    pets && (pets.filter(({ friendId }) => friendId === person.userId).map(({ name }) => name).join(', ') || 'Shows no pets');
  return (
    <>
      <SettingsCard title="Your friends" icon="person.2.fill">
        {friends.length
          ? <Rows>{friends.map((person) => <FriendRow key={person.userId} person={person} note={petsOf(person)} />)}</Rows>
          : <Text color="textMuted">Nobody yet. Ask somebody below.</Text>}
        {friends.length && isLoadingError ? <Problem soft error={error} onRetry={refetch} /> : null}
      </SettingsCard>
      <AskForm />
      {sent.length ? (
        <SettingsCard title="Waiting for an answer" icon="hourglass">
          <Rows>{sent.map((person) => <FriendRow key={person.userId} person={person} />)}</Rows>
        </SettingsCard>
      ) : null}
      <ShownPets />
      {blocked.length ? (
        <SettingsCard title="Blocked" icon="hand.raised.fill">
          <Rows>{blocked.map((person) => <FriendRow key={person.userId} person={person} />)}</Rows>
        </SettingsCard>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
