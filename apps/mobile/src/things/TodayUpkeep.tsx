import { dayIn, fitNames, upkeepOf, type Pet } from '@oevpets/core';
import { useFitChecks, useItems, useWash, useWashes, useZoneOf } from '@oevpets/data';
import { Button, SettingsCard, spacing } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { ErrorText } from '@/ui/ErrorText';
import { Rows } from '@/ui/Rows';

import { ItemRow } from './ItemRow';

/** What is due for a wash or a fit check. Nothing when nothing is. */
export function TodayUpkeep({ pets }: { pets: Pet[] }) {
  const zoneOf = useZoneOf();
  const { data: items = [] } = useItems();
  const { data: washes = [] } = useWashes();
  const { data: checks = [] } = useFitChecks();
  const { wash, isPending, error } = useWash();
  const today = (householdId: string) => dayIn(zoneOf(householdId), new Date());
  const all = upkeepOf(items, washes, checks, pets, zoneOf);
  const dirty = all.washes.filter(({ item, due }) => due <= today(item.householdId)).map(({ item }) => item);
  const fits = all.fits.filter(({ item, due }) => due <= today(item.householdId));
  const petName = (id: string) => pets.find((pet) => pet.id === id)?.name;
  return (
    <>
      {dirty.length ? (
        <SettingsCard title="To wash" icon="washer.fill">
          <Rows>
            {dirty.map((item) => (
              <View key={item.id} style={styles.row}>
                <View style={styles.grow}><ItemRow item={item} /></View>
                <Button variant="soft" label="Washed" accessibilityLabel={`${item.name} was washed today`} disabled={isPending} onPress={() => void wash([item], today).catch(() => {})} />
              </View>
            ))}
          </Rows>
          {dirty.length > 1 ? (
            <Button variant="secondary" label={`All ${dirty.length} washed today`} disabled={isPending} onPress={() => void wash(dirty, today).catch(() => {})} />
          ) : null}
          <ErrorText>{error?.message}</ErrorText>
        </SettingsCard>
      ) : null}
      {fits.length ? (
        <SettingsCard title="Check the fit" icon="ruler.fill">
          <Rows>
            {fits.map(({ item, petId, last }) => (
              <ItemRow
                key={`${item.id} ${petId}`}
                item={item}
                note={[petName(petId), last && last !== 'good' ? fitNames[last] : null].filter(Boolean).join(' · ')}
              />
            ))}
          </Rows>
        </SettingsCard>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
});
