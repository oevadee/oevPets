import type { WalkFields } from '@oevpets/core';
import { useWalkForm, type Home } from '@oevpets/data';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { Button, Chip, minTouch, Segmented, spacing, Text, useTheme } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';

export function WalkForm({ start, isNew, home, onSaved }: { start: WalkFields; isNew: boolean; home: Home; onSaved: () => void }) {
  const router = useRouter();
  const { colors, scheme } = useTheme();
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
      <View>
        <View style={styles.row}>
          <Text style={styles.grow}>Started</Text>
          <DateTimePicker
            accessibilityLabel="Started"
            mode="datetime"
            display="compact"
            value={new Date(walk.startedAt)}
            maximumDate={new Date()}
            onValueChange={(_, date) => edit({ startedAt: date.toISOString() })}
            accentColor={colors.accentText}
            themeVariant={scheme}
          />
        </View>
        <ErrorText>{errors.startedAt}</ErrorText>
      </View>
      <Field label="Minutes" keyboardType="number-pad" value={walk.minutes} onChangeText={(minutes) => edit({ minutes })} error={errors.minutes} />
      <Field label="Distance (km)" keyboardType="decimal-pad" value={walk.distance} onChangeText={(distance) => edit({ distance })} note="Leave empty when you do not know." error={errors.distance} />
      {form.people.length > 1 ? (
        <View style={styles.group}>
          <Text variant="caption" color="textMuted">Walked by</Text>
          <View style={styles.chips}>
            {form.people.map(({ userId, displayName }) => (
              <Chip key={userId} label={displayName} selected={walk.walkerId === userId} onPress={() => edit({ walkerId: userId })} />
            ))}
          </View>
        </View>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTouch },
  grow: { flex: 1 },
});
