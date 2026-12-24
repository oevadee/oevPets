import {
  collarHint, dayIn, describeWashing, fitDue, fitNames, gearNames, isWorn,
  type Fit, type FitCheck, type Item, type Pet, type Wash,
} from '@oevpets/core';
import {
  loggedId, useCheckFit, useData, useDeleteFitCheck, useFitChecks, useItems, useRetireItem, useSetItemPhoto, useUnsent, useWashes,
  useWriteLog, useZoneOf, type Home,
} from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Screen, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { Alert, StyleSheet, View } from 'react-native';

import { shortDay } from '@/dates';
import { PhotoButton } from '@/photo/PhotoButton';
import { WithItem } from '@/things/WithItem';
import { Photo } from '@/ui/Avatar';
import { ErrorText } from '@/ui/ErrorText';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';
import { Rows } from '@/ui/Rows';
import { WithHome } from '@/ui/WithHome';

export default function ThingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen scroll style={styles.screen}>
      <WithHome>{(home) => <WithItem id={id}>{(item) => <Details item={item} home={home} />}</WithItem>}</WithHome>
    </Screen>
  );
}

function Details({ item, home }: { item: Item; home: Home }) {
  const router = useRouter();
  const setPhoto = useSetItemPhoto();
  const retire = useRetireItem();
  const pets = home.pets.filter(({ id }) => item.petIds.includes(id));
  const worn = isWorn(item.gearType);
  const checks = useFitChecks();
  const washes = useWashes();
  const failed = worn && checks.isLoadingError ? checks : washes.isLoadingError ? washes : null;
  return (
    <>
      <View style={styles.head}>
        <Photo of={item} size={120} />
        <Text variant="title" style={styles.centered}>{item.name}</Text>
        <Text color="textMuted" style={styles.centered}>
          {[item.gearType && gearNames[item.gearType], item.material, item.size && `Size ${item.size}`, ...pets.map(({ name }) => name)].filter(Boolean).join(' · ')}
        </Text>
        <View style={styles.actions}>
          <PhotoButton has={!!item.photoPath} saving={setPhoto.isPending} problem={setPhoto.error?.message} onChoose={({ jpeg }) => setPhoto.mutate({ item, jpeg })} />
          <Button variant="secondary" label="Edit" onPress={() => router.push(`/things/${item.id}/edit`)} />
        </View>
      </View>
      {failed ? <Problem error={failed.error!} onRetry={failed.refetch} />
        : (worn && !checks.data) || !washes.data ? <Loading />
        : (
          <>
            {worn ? pets.map((pet) => <FitCard key={pet.id} item={item} pet={pet} checks={checks.data!} />) : null}
            <Washes item={item} home={home} washes={washes.data} />
          </>
        )}
      <Button
        variant="secondary"
        label={item.retired ? 'Use it again' : 'Put away'}
        accessibilityHint={item.retired ? undefined : 'For what is worn out or lost. Its history stays.'}
        loading={retire.isPending}
        onPress={() => retire.mutate({ id: item.id, retired: !item.retired })}
      />
      <ErrorText>{retire.error?.message}</ErrorText>
    </>
  );
}

const FITS: Fit[] = ['good', 'tight', 'loose'];
/** How many old washes and checks are shown. */
const SHOWN = 10;

function FitCard({ item, pet, checks }: { item: Item; pet: Pet; checks: FitCheck[] }) {
  const { newId } = useData();
  const zone = useZoneOf()(item.householdId);
  const check = useCheckFit();
  const remove = useDeleteFitCheck();
  const mine = checks.filter(({ itemId, petId }) => itemId === item.id && petId === pet.id);
  const today = dayIn(zone, new Date());
  const due = fitDue(item, pet.id, checks, zone);
  const hint = collarHint(pet, item.gearType);

  const ask = ({ id, checkedOn }: FitCheck) =>
    Alert.alert(`Delete the check of ${shortDay(checkedOn)}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(id) },
    ]);

  return (
    <SettingsCard title={`Fit on ${pet.name}`} icon="ruler.fill">
      {hint ? <Text variant="caption" color="textMuted">{hint}</Text> : null}
      {due ? <Text>{due <= today ? 'Check it today' : `Next check ${shortDay(due)}`}</Text> : null}
      <View style={styles.wrap}>
        {FITS.map((result) => (
          <Button
            key={result}
            variant="soft"
            label={fitNames[result]}
            accessibilityLabel={`${fitNames[result]} on ${pet.name}`}
            disabled={check.isPending}
            onPress={() => check.mutate({ id: newId(), householdId: item.householdId, itemId: item.id, petId: pet.id, checkedOn: today, result })}
          />
        ))}
      </View>
      <Rows>
        {mine.slice(0, SHOWN).map((one) => (
          <View key={one.id} style={styles.row}>
            <Text style={styles.grow}>{shortDay(one.checkedOn)} · {fitNames[one.result]}</Text>
            <Button variant="quiet" label="Delete" accessibilityLabel={`Delete the check of ${shortDay(one.checkedOn)}`} onPress={() => ask(one)} />
          </View>
        ))}
      </Rows>
      <ErrorText>{check.error?.message ?? remove.error?.message}</ErrorText>
    </SettingsCard>
  );
}

function Washes({ item, home, washes }: { item: Item; home: Home; washes: Wash[] }) {
  const router = useRouter();
  const zone = useZoneOf()(item.householdId);
  const { data: items = [] } = useItems();
  const unsent = useUnsent();
  const write = useWriteLog();
  const people = home.households.find(({ id }) => id === item.householdId)?.people ?? [];
  const mine = washes.filter(({ itemIds }) => itemIds.includes(item.id));
  if (!item.washable && mine.length === 0) return null;

  const about = ({ id, washedOn, washedBy }: Wash) => [
    shortDay(washedOn),
    people.length > 1 && people.find(({ userId }) => userId === washedBy)?.displayName,
    unsent.some((one) => loggedId(one.write) === id) && 'not sent yet',
  ].filter(Boolean).join(' · ');

  const ask = (wash: Wash) => {
    const others = items.filter(({ id }) => id !== item.id && wash.itemIds.includes(id)).map(({ name }) => name);
    Alert.alert(`Delete the wash of ${shortDay(wash.washedOn)}?`, others.length ? `It is also deleted for ${others.join(', ')}.` : undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => write.mutate({ type: 'delete', wash }) },
    ]);
  };

  return (
    <SettingsCard title="Washing" icon="washer.fill">
      <Text>{describeWashing(item, washes, zone, dayIn(zone, new Date()), shortDay)}</Text>
      {item.washable && !item.retired ? (
        <Button variant="soft" label="Log a wash" onPress={() => router.push({ pathname: '/things/wash', params: { itemId: item.id } })} />
      ) : null}
      <Rows>
        {mine.slice(0, SHOWN).map((wash) => (
          <View key={wash.id} style={styles.row}>
            <Text style={styles.grow}>{about(wash)}</Text>
            <Button variant="quiet" label="Delete" accessibilityLabel={`Delete the wash of ${shortDay(wash.washedOn)}`} onPress={() => ask(wash)} />
          </View>
        ))}
      </Rows>
      <ErrorText>{write.error?.message}</ErrorText>
    </SettingsCard>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  head: { alignItems: 'center', gap: spacing.sm },
  centered: { textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
});
