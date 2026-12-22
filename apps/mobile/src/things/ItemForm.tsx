import { fitNote, gearNames, isWorn, washNote, type GearType, type Item, type ItemFields, type ItemKind } from '@oevpets/core';
import { useItemForm, type Home } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, Chip, Segmented, spacing, Text } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { ChipGroup } from '@/ui/ChipGroup';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { SwitchRow } from '@/ui/SwitchRow';

const KINDS: { value: ItemKind; label: string }[] = [
  { value: 'toy', label: 'Toy' },
  { value: 'gear', label: 'Gear' },
  { value: 'bedding', label: 'Bedding' },
];

export function ItemForm({ start, isNew = false, home, onSaved }: {
  start: ItemFields;
  isNew?: boolean;
  home: Home;
  onSaved: (item: Item) => void;
}) {
  const router = useRouter();
  const { item, errors, edit, ...form } = useItemForm({ start, isNew, home, onSaved });
  return (
    <>
      {isNew && home.households.length > 1 ? (
        <Segmented
          label="Household"
          value={item.householdId}
          onChange={form.moveTo}
          options={home.households.map(({ id, name }) => ({ value: id, label: name }))}
        />
      ) : null}
      <Segmented label="Kind" value={item.kind} onChange={form.setKind} options={KINDS} />
      <View style={styles.group}>
        <Text variant="caption" color="textMuted">Who uses it</Text>
        <View style={styles.chips}>
          {form.pets.map(({ id, name }) => <Chip key={id} label={name} selected={item.petIds.includes(id)} onPress={() => form.togglePet(id)} />)}
        </View>
        <ErrorText>{errors.pets}</ErrorText>
      </View>
      {item.kind === 'gear' ? (
        <ChipGroup
          label="What it is"
          options={form.gear.map((type) => ({ id: type, name: gearNames[type] ?? 'Other' }))}
          value={item.gearType}
          onChange={(type) => form.setGearType(type as GearType)}
          error={errors.gearType}
        />
      ) : null}
      <Field label="Name" autoCapitalize="sentences" value={item.name} onChangeText={(name) => edit({ name })} error={errors.name} />
      <Field label="Material" autoCapitalize="sentences" value={item.material} onChangeText={(material) => edit({ material })} error={errors.material} />
      <Field label="Size" autoCapitalize="characters" value={item.size} onChangeText={(size) => edit({ size })} error={errors.size} />
      <SwitchRow label="Can be washed" value={item.washable} onChange={(washable) => edit({ washable })} />
      {item.washable ? (
        <Field
          label="Wash every so many days"
          keyboardType="number-pad"
          value={item.washDays}
          onChangeText={(washDays) => edit({ washDays })}
          note={washNote(item.kind)}
          error={errors.washDays}
        />
      ) : null}
      {isWorn(item.gearType) ? (
        <Field
          label="Check the fit every so many days"
          keyboardType="number-pad"
          value={item.fitDays}
          onChangeText={(fitDays) => edit({ fitDays })}
          note={fitNote(item.gearType)}
          error={errors.fitDays}
        />
      ) : null}
      <ErrorText>{form.problem}</ErrorText>
      <Button label={isNew ? 'Add' : 'Save'} loading={form.saving} onPress={form.submit} />
      <Button variant="quiet" label="Cancel" onPress={() => router.back()} />
    </>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
