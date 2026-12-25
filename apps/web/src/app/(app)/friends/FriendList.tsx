'use client';

import { requestMessages, SHOWN_NOTE, type Friend } from '@oevpets/core';
import { useChangeFriend, useData, useFeed, useFriendPets, useFriends, usePets, useRequestFriend, useShownPets, useShowPet } from '@oevpets/data';
import Link from 'next/link';
import { Button, buttonClass, Card, Loading, Page, Row, Rows, Segmented, Switch, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { PersonAvatar } from '@/ui/PersonAvatar';
import { Problem } from '@/ui/Problem';

import { Feed } from './Feed';

export function FriendList() {
  const { data, error, isLoadingError, refetch } = useFriends();
  if (isLoadingError) return <Page title="Friends"><Problem error={error} onRetry={refetch} /></Page>;
  if (!data) return <Page title="Friends"><Loading /></Page>;
  return <Friends all={data} />;
}

const VIEWS = [{ value: 'posts', label: 'Posts' }, { value: 'people', label: 'People' }] as const;

function Friends({ all }: { all: Friend[] }) {
  const having = (state: Friend['state']) => all.filter((person) => person.state === state);
  // Without friends, the first thing to do is to ask somebody.
  const [chosen, setView] = useState<'posts' | 'people' | null>(null);
  const view = chosen ?? (having('friend').length ? 'posts' : 'people');
  return (
    <Page title="Friends" actions={view === 'posts' ? <SharePhoto /> : null}>
      <Requests people={having('received')} />
      <Segmented label="Show" options={VIEWS} value={view} onChange={setView} />
      {view === 'posts' ? <Feed /> : <Everybody friends={having('friend')} sent={having('sent')} blocked={having('blocked')} />}
    </Page>
  );
}

/** Not beside an empty feed, which has it itself. */
function SharePhoto() {
  const { data } = useFeed();
  return data?.length === 0 ? null : <Link href="/friends/share" className={buttonClass({ variant: 'primary' })}>Share a photo</Link>;
}

function Everybody({ friends, sent, blocked }: Record<'friends' | 'sent' | 'blocked', Friend[]>) {
  const { data: pets, error, isLoadingError, refetch } = useFriendPets();
  return (
    <>
      <Card title="Your friends">
        {friends.length ? (
          <>
            <People
              people={friends}
              note={pets && (({ userId }) => pets.filter(({ friendId }) => friendId === userId).map(({ name }) => name).join(', ') || 'Shows no pets')}
            />
            {isLoadingError ? <Problem error={error} onRetry={refetch} /> : !pets ? <Loading /> : null}
          </>
        ) : <p className="oev-muted">Nobody yet. Ask somebody below.</p>}
      </Card>
      <AskForm />
      {sent.length ? <Card title="Waiting for an answer"><People people={sent} /></Card> : null}
      <ShownPets />
      {blocked.length ? <Card title="Blocked"><People people={blocked} /></Card> : null}
    </>
  );
}

function People({ people, note }: { people: Friend[]; note?: (person: Friend) => string }) {
  return (
    <Rows>{people.map((person) => <PersonRow key={person.userId} person={person} note={note?.(person)} />)}</Rows>
  );
}

function PersonRow({ person, note }: { person: Friend; note?: string }) {
  return (
    <Row
      title={person.displayName}
      lines={[[`@${person.username}`, note].filter(Boolean).join(' · ')]}
      picture={<PersonAvatar of={person} />}
      href={`/friends/${person.userId}`}
    />
  );
}

function Requests({ people }: { people: Friend[] }) {
  const change = useChangeFriend();
  if (people.length === 0) return null;
  return (
    <Card title={people.length === 1 ? '1 request' : `${people.length} requests`}>
      <Rows>{people.map((person) => (
        <div key={person.userId} className="row">
          <PersonRow person={person} />
          <Button small variant="soft" label="Accept" aria-label={`Accept ${person.displayName}`} disabled={change.isPending} onPress={() => change.mutate({ change: 'accept', userId: person.userId })} />
          <Button small variant="secondary" label="Decline" aria-label={`Decline ${person.displayName}`} disabled={change.isPending} onPress={() => change.mutate({ change: 'remove', userId: person.userId })} />
        </div>
      ))}</Rows>
      {change.error ? <p role="alert" className="oev-error">{change.error.message}</p> : null}
    </Card>
  );
}

function AskForm() {
  const { profile } = useData();
  const ask = useRequestFriend();
  const [username, setUsername] = useState('');
  const asked = ask.data === 'sent' || ask.data === 'friend';

  function submit(event: FormEvent) {
    event.preventDefault();
    if (username.trim()) ask.mutate(username, { onSuccess: (result) => (result === 'sent' || result === 'friend') && setUsername('') });
  }

  return (
    <Card title="Add a friend">
      <form className="stack" onSubmit={submit} noValidate>
        <TextField
          label="Their username"
          autoComplete="off"
          value={username}
          onChangeText={(text) => {
            setUsername(text);
            ask.reset();
          }}
          note={`Yours is ${profile.username}.`}
          error={ask.data && !asked ? requestMessages[ask.data] : ask.error?.message}
        />
        <Button type="submit" variant="secondary" label="Send request" loading={ask.isPending} />
        <p role="status" className="oev-muted">{asked ? requestMessages[ask.data!] : ''}</p>
      </form>
    </Card>
  );
}

function ShownPets() {
  const pets = usePets();
  const shown = useShownPets();
  const show = useShowPet();
  const failed = pets.isLoadingError ? pets : shown.isLoadingError ? shown : null;
  if (pets.data?.length === 0) return null;
  return (
    <Card title="What your friends see">
      {failed ? <Problem error={failed.error!} onRetry={failed.refetch} /> : !pets.data || !shown.data ? <Loading /> : (
        <div className="stack">
          <p className="oev-muted">{SHOWN_NOTE}</p>
          {pets.data.map((pet) => (
            <Switch key={pet.id} label={pet.name} value={shown.data!.includes(pet.id)} disabled={show.isPending} onChange={(on) => show.mutate({ pet, shown: on })} />
          ))}
          {show.error ? <p role="alert" className="oev-error">{show.error.message}</p> : null}
        </div>
      )}
    </Card>
  );
}
