'use client';

import { BLOCK_NOTE, describePet, REMOVE_NOTE, today, type Friend } from '@oevpets/core';
import { useChangeFriend, useFriendPets, useFriends } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, Card, ConfirmDialog, EmptyState, Loading, Page } from 'oev-design-system/web';
import { useState } from 'react';

import { PersonAvatar } from '@/ui/PersonAvatar';
import { Photo } from '@/ui/Photo';
import { Problem } from '@/ui/Problem';

export function FriendDetails({ id }: { id: string }) {
  const { data } = useFriends();
  const person = data?.find(({ userId }) => userId === id);
  return (
    <Page
      title={person?.displayName ?? 'Friend'}
      subtitle={person ? `@${person.username} · ${STATES[person.state]}` : null}
      back={{ href: '/friends', label: 'All friends' }}
      picture={person ? <PersonAvatar of={person} size={72} /> : null}
    >
      <WithPerson id={id} />
    </Page>
  );
}

function WithPerson({ id }: { id: string }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useFriends();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const person = data.find(({ userId }) => userId === id);
  if (!person) {
    return <EmptyState title="This person is not here" body="You are not friends, and nobody has asked." action={{ label: 'All friends', onPress: () => router.replace('/friends') }} />;
  }
  return <Details person={person} />;
}

const STATES = { friend: 'Your friend', sent: 'Has not answered yet', received: 'Wants to be friends', blocked: 'Blocked' } as const;

function Details({ person }: { person: Friend }) {
  const router = useRouter();
  const [asking, setAsking] = useState<'remove' | 'block' | null>(null);
  const stay = useChangeFriend();
  const leave = useChangeFriend(() => router.push('/friends'));
  const { userId, displayName, state } = person;
  const failed = stay.error ?? (asking ? null : leave.error);
  return (
    <>
      {state === 'friend' ? <Pets person={person} /> : null}
      {failed ? <p role="alert" className="oev-error">{failed.message}</p> : null}
      <div className="row">
        {state === 'received' ? (
          <>
            <Button label="Accept" loading={stay.isPending} onPress={() => stay.mutate({ change: 'accept', userId })} />
            <Button variant="secondary" label="Decline" loading={leave.isPending} onPress={() => leave.mutate({ change: 'remove', userId })} />
          </>
        ) : null}
        {state === 'sent' ? <Button variant="secondary" label="Take back the request" loading={leave.isPending} onPress={() => leave.mutate({ change: 'remove', userId })} /> : null}
        {state === 'friend' ? <Button variant="danger" label="Remove friend" onPress={() => setAsking('remove')} /> : null}
        {state === 'blocked'
          ? <Button variant="secondary" label="Unblock" loading={leave.isPending} onPress={() => leave.mutate({ change: 'unblock', userId })} />
          : <Button variant="danger" label="Block" onPress={() => setAsking('block')} />}
      </div>
      <ConfirmDialog
        open={asking !== null}
        title={asking === 'block' ? `Block ${displayName}?` : `Remove ${displayName}?`}
        message={leave.error?.message ?? (asking === 'block' ? BLOCK_NOTE : REMOVE_NOTE)}
        confirmLabel={asking === 'block' ? 'Block' : 'Remove'}
        destructive
        loading={leave.isPending}
        onConfirm={() => leave.mutate({ change: asking!, userId })}
        onCancel={() => {
          setAsking(null);
          leave.reset();
        }}
      />
    </>
  );
}

function Pets({ person }: { person: Friend }) {
  const { data, error, isLoadingError, refetch } = useFriendPets();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const pets = data.filter(({ friendId }) => friendId === person.userId);
  if (pets.length === 0) return <p className="oev-muted">{person.displayName} shows no pets.</p>;
  return (
    <ul className="pet-grid">
      {pets.map((pet) => (
        <li key={pet.id}>
          <Card className="pet-card">
            <Photo of={pet} size={64} />
            <span className="pet-words">
              <span className="oev-heading">{pet.name}</span>
              <span className="oev-note">{describePet(pet, today())}</span>
            </span>
          </Card>
        </li>
      ))}
    </ul>
  );
}
