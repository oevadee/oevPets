'use client';

import { checkWords, describeSharedWalk, SHARE_PHOTO_NOTE, SHARE_WALK_NOTE, walkDay, walkMinutes, type Walk } from '@oevpets/core';
import { useData, usePets, useSharePost, useWalks, useZoneOf } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, Card, EmptyState, Loading, TextField } from 'oev-design-system/web';
import { useEffect, useState, type FormEvent } from 'react';

import { shortDay } from '@/lib/dates';
import { CancelButton } from '@/ui/CancelButton';
import { PhotoButton } from '@/ui/PhotoButton';
import { Problem } from '@/ui/Problem';

/** A photo, or a walk that can have a photo too. */
export function SharePost({ walkId }: { walkId: string | null }) {
  return (
    <>
      <h1 className="oev-title">{walkId ? 'Share a walk' : 'Share a photo'}</h1>
      {walkId ? <WithWalk id={walkId} /> : <Form walk={null} />}
    </>
  );
}

function WithWalk({ id }: { id: string }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useWalks();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const walk = data.find((one) => one.id === id);
  if (!walk) return <EmptyState title="This walk is not here" body="It may have been deleted." action={{ label: 'All walks', onPress: () => router.replace('/walks') }} />;
  return <Form walk={walk} />;
}

function Form({ walk }: { walk: Walk | null }) {
  const router = useRouter();
  const { newId } = useData();
  const share = useSharePost(() => router.replace('/friends'));
  // Another photo makes it another post, so that trying again sends what is on the screen.
  const [{ id, jpeg }, setPhoto] = useState<{ id: string; jpeg: Blob | null }>(() => ({ id: newId(), jpeg: null }));
  const [body, setBody] = useState('');
  const [missing, setMissing] = useState(false);
  const wrong = checkWords(body);

  function submit(event: FormEvent) {
    event.preventDefault();
    setMissing(!walk && !jpeg);
    if ((walk || jpeg) && !wrong) share.mutate({ id, jpeg, body, walkId: walk?.id ?? null });
  }

  return (
    <Card>
      <form className="stack" onSubmit={submit} noValidate>
        {walk ? <WalkLine walk={walk} /> : null}
        {jpeg ? <Preview jpeg={jpeg} /> : null}
        <PhotoButton has={jpeg !== null} saving={false} problem={missing && !jpeg ? 'Choose a photo.' : undefined} onChoose={(chosen) => setPhoto({ id: newId(), jpeg: chosen })} />
        <TextField label="Say something" autoCapitalize="sentences" autoComplete="off" spellCheck value={body} onChangeText={setBody} error={wrong} />
        <p className="oev-muted">{walk ? SHARE_WALK_NOTE : SHARE_PHOTO_NOTE}</p>
        {share.error ? <p role="alert" className="oev-error">{share.error.message}</p> : null}
        <div className="row">
          <Button type="submit" label="Share" loading={share.isPending} />
          <CancelButton form={[body, jpeg !== null]} />
        </div>
      </form>
    </Card>
  );
}

function WalkLine({ walk }: { walk: Walk }) {
  const zoneOf = useZoneOf();
  const { data: pets = [] } = usePets();
  const day = walkDay(walk, zoneOf);
  const petNames = walk.pets.flatMap(({ petId }) => pets.find((pet) => pet.id === petId)?.name ?? []).sort();
  return <p>{shortDay(day)} · {describeSharedWalk({ day, minutes: walkMinutes(walk), distance: walk.distance, petNames })}</p>;
}

function Preview({ jpeg }: { jpeg: Blob }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const made = URL.createObjectURL(jpeg);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [jpeg]);
  return <img src={url} alt="The photo that you chose" className="post-photo" />;
}
