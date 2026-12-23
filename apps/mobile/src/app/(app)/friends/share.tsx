import { checkWords, describeSharedWalk, SHARE_PHOTO_NOTE, SHARE_WALK_NOTE, walkDay, walkMinutes, type Walk } from '@oevpets/core';
import { useData, usePets, useSharePost, useWalks, useZoneOf } from '@oevpets/data';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, EmptyState, radius, Screen, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { shortDay } from '@/dates';
import type { ChosenPhoto } from '@/photo/choosePhoto';
import { PhotoButton } from '@/photo/PhotoButton';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';

/** A photo, or a walk that can have a photo too. */
export default function ShareScreen() {
  const { walk } = useLocalSearchParams<{ walk?: string }>();
  return <Screen scroll style={styles.screen}>{walk ? <WithWalk id={walk} /> : <Form walk={null} />}</Screen>;
}

function WithWalk({ id }: { id: string }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useWalks();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const walk = data.find((one) => one.id === id);
  if (!walk) return <EmptyState title="This walk is not here" body="It may have been deleted." action={{ label: 'Close', onPress: () => router.back() }} />;
  return <Form walk={walk} />;
}

function Form({ walk }: { walk: Walk | null }) {
  const router = useRouter();
  const { newId } = useData();
  const share = useSharePost(() => router.back());
  // Another photo makes it another post, so that trying again sends what is on the screen.
  const [{ id, photo }, setPhoto] = useState<{ id: string; photo: ChosenPhoto | null }>(() => ({ id: newId(), photo: null }));
  const [body, setBody] = useState('');
  const [missing, setMissing] = useState(false);
  const wrong = checkWords(body);

  function submit() {
    setMissing(!walk && !photo);
    if ((walk || photo) && !wrong) share.mutate({ id, jpeg: photo?.jpeg ?? null, body, walkId: walk?.id ?? null });
  }

  return (
    <>
      {walk ? <WalkLine walk={walk} /> : null}
      {photo ? <Image source={photo.preview} style={styles.photo} contentFit="cover" accessibilityLabel="The photo that you chose" /> : null}
      <PhotoButton has={photo !== null} saving={false} problem={missing && !photo ? 'Choose a photo.' : undefined} onChoose={(chosen) => setPhoto({ id: newId(), photo: chosen })} />
      <Field label="Say something" autoCapitalize="sentences" autoCorrect spellCheck multiline value={body} onChangeText={setBody} error={wrong} />
      <Text variant="caption" color="textMuted">{walk ? SHARE_WALK_NOTE : SHARE_PHOTO_NOTE}</Text>
      <ErrorText>{share.error?.message}</ErrorText>
      <Button label="Share" loading={share.isPending} onPress={submit} />
      <Button variant="quiet" label="Cancel" onPress={() => router.back()} />
    </>
  );
}

function WalkLine({ walk }: { walk: Walk }) {
  const zoneOf = useZoneOf();
  const { data: pets = [] } = usePets();
  const day = walkDay(walk, zoneOf);
  const petNames = walk.pets.flatMap(({ petId }) => pets.find((pet) => pet.id === petId)?.name ?? []).sort();
  return <Text variant="heading">{shortDay(day)} · {describeSharedWalk({ day, minutes: walkMinutes(walk), distance: walk.distance, petNames })}</Text>;
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  photo: { width: '100%', aspectRatio: 1, borderRadius: radius.md },
});
