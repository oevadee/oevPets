'use client';

import { requestMessages, SHOWN_NOTE, type Friend } from '@oevpets/core';
import { useChangeFriend, useData, useFeed, useFriendPets, useFriends, usePets, useRequestFriend, useShownPets, useShowPet } from '@oevpets/data';
import Link from 'next/link';
import { Button, buttonClass, Card, Loading, Segmented, Switch, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { PageHead } from '@/ui/PageHead';
import { PersonAvatar } from '@/ui/PersonAvatar';
import { Problem } from '@/ui/Problem';

import { Feed } from './Feed';

export function FriendList() {
  const { data, error, isLoadingError, refetch } = useFriends();
  if (isLoadingError) return <><PageHead title="Friends" /><Problem error={error} onRetry={refetch} /></>;
  if (!data) return <><PageHead title="Friends" /><Loading /></>;
  return <Friends all={data} />;
}

const VIEWS = [{ value: 'posts', label: 'Posts' }, { value: 'people', label: 'People' }] as const;

function Friends({ all }: { all: Friend[] }) {
  const having = (state: Friend['state']) => all.filter((person) => person.state === state);
  // Without friends, the first thing to do is to ask somebody.
  const [chosen, setView] = useState<'posts' | 'people' | null>(null);
  const view = chosen ?? (having('friend').length ? 'posts' : 'people');
  return (
    <>
      <PageHead title="Friends">
        {view === 'posts' ? <SharePhoto /> : null}
      </PageHead>
      <Requests people={having('received')} />
      <Segmented label="Show" options={VIEWS} value={view} onChange={setView} />
      {view === 'posts' ? <Feed /> : <Everybody friends={having('friend')} sent={having('sent')} blocked={having('blocked')} />}
    </>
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
    <ul className="people">
      {people.map((person) => (
        <li key={person.userId}>
          <Link href={`/friends/${person.userId}`} className="thing">
            <PersonAvatar of={person} />
            <span className="grow">
              {person.displayName}
              <span className="oev-note block">@{person.username}{note ? ` · ${note(person)}` : ''}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Requests({ people }: { people: Friend[] }) {
  const change = useChangeFriend();
  if (people.length === 0) return null;
  return (
    <Card title={people.length === 1 ? '1 request' : `${people.length} requests`}>
      {people.map((person) => (
        <div key={person.userId} className="row">
          <div className="grow"><People people={[person]} /></div>
          <Button small variant="soft" label="Accept" aria-label={`Accept ${person.displayName}`} disabled={change.isPending} onPress={() => change.mutate({ change: 'accept', userId: person.userId })} />
          <Button small variant="secondary" label="Decline" aria-label={`Decline ${person.displayName}`} disabled={change.isPending} onPress={() => change.mutate({ change: 'remove', userId: person.userId })} />
        </div>
      ))}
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
