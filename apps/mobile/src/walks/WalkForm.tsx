import type { WalkFields } from '@oevpets/core';
import { useWalkForm, type Home } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, Chip, Segmented, spacing, Text } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { ChipGroup } from '@/ui/ChipGroup';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { MomentField } from '@/ui/MomentField';

export function WalkForm({ start, isNew, home, onSaved }: { start: WalkFields; isNew: boolean; home: Home; onSaved: () => void }) {
  const router = useRouter();
  const { walk, errors, edit, ...form } = useWalkForm({ start, isNew, home, onSaved });
  return (
    <>
      {isNew && home.households.length > 1 ? (
        <Segmented
          label="Household"
          value={walk.householdId}
          onChange={form.moveTo}
          options={home.households.map(({ id, name }) => ({ value: id, label: name }))}
        />
      ) : null}
      <View style={styles.group}>
        <Text variant="caption" color="textMuted">Who went</Text>
        {form.pets.map((pet) => {
          const chosen = walk.pets.find(({ petId }) => petId === pet.id);
          return (
            <View key={pet.id} style={styles.chips}>
              <Chip label={pet.name} selected={!!chosen} onPress={() => form.togglePet(pet.id)} />
              {chosen ? (
                <>
                  <Chip label="Pee" accessibilityLabel={`${pet.name} pee`} selected={chosen.pee} onPress={() => form.editPet(pet.id, { pee: !chosen.pee })} />
                  <Chip label="Poop" accessibilityLabel={`${pet.name} poop`} selected={chosen.poop} onPress={() => form.editPet(pet.id, { poop: !chosen.poop })} />
                </>
              ) : null}
            </View>
          );
        })}
        {form.pets.length === 0 ? <Text color="textMuted">No pet in this household goes for walks.</Text> : null}
        <ErrorText>{errors.pets}</ErrorText>
      </View>
      <MomentField
        label="Started"
        value={new Date(walk.startedAt)}
        onChange={(date) => edit({ startedAt: date.toISOString() })}
        error={errors.startedAt}
      />
      <Field label="Minutes" keyboardType="number-pad" value={walk.minutes} onChangeText={(minutes) => edit({ minutes })} error={errors.minutes} />
      <Field label="Distance (km)" keyboardType="decimal-pad" value={walk.distance} onChangeText={(distance) => edit({ distance })} note="Leave empty when you do not know." error={errors.distance} />
      {form.people.length > 1 ? (
        <ChipGroup
          label="Walked by"
          options={form.people.map(({ userId, displayName }) => ({ id: userId, name: displayName }))}
          value={walk.walkerId}
          onChange={(walkerId) => edit({ walkerId })}
        />
      ) : null}
      <Field label="Note" autoCapitalize="sentences" autoCorrect spellCheck multiline value={walk.note} onChangeText={(note) => edit({ note })} error={errors.note} />
      <ErrorText>{form.problem}</ErrorText>
      <Button label={isNew ? 'Add walk' : 'Save'} loading={form.saving} onPress={form.submit} />
      <Button variant="quiet" label="Cancel" onPress={() => router.back()} />
    </>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
