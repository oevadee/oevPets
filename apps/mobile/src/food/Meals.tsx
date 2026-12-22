import { formatGrams, parseGrams, type Food, type Pet } from '@oevpets/core';
import { useAddPlan, useArchivePlan, useData, useFoods, usePlans } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChipGroup } from '@/ui/ChipGroup';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { Loading } from '@/ui/Loading';
import { MomentField } from '@/ui/MomentField';
import { Problem } from '@/ui/Problem';

/** What this pet gets every day. */
export function Meals({ pet }: { pet: Pet }) {
  const router = useRouter();
  const foods = useFoods();
  const plans = usePlans();
  const remove = useArchivePlan();
  const failed = foods.isLoadingError ? foods : plans.isLoadingError ? plans : null;
  if (failed) return <Problem error={failed.error!} onRetry={failed.refetch} />;
  if (!foods.data || !plans.data) return <Loading />;
  const choices = foods.data.filter(({ householdId }) => householdId === pet.householdId);
  return (
    <SettingsCard title="Meals every day" icon="fork.knife">
      {plans.data.filter(({ petId }) => petId === pet.id).map((plan) => {
        const name = `${plan.at} · ${foods.data!.find(({ id }) => id === plan.foodId)?.name ?? 'Removed food'} · ${formatGrams(plan.grams)}`;
        return (
          <View key={plan.id} style={styles.row}>
            <Text style={styles.grow}>{name}</Text>
            <Button variant="danger" label="Remove" accessibilityLabel={`Remove ${name}`} disabled={remove.isPending} onPress={() => remove.mutate(plan.id)} />
          </View>
        );
      })}
      <ErrorText>{remove.error?.message}</ErrorText>
      {choices.length ? <MealForm pet={pet} foods={choices} /> : (
        <Button variant="soft" label="Add a food first" onPress={() => router.push('/food/new')} />
      )}
    </SettingsCard>
  );
}

function MealForm({ pet, foods }: { pet: Pet; foods: Food[] }) {
  const { newId } = useData();
  const add = useAddPlan();
  const [foodId, setFoodId] = useState(foods.length === 1 ? foods[0]!.id : null);
  const [at, setAt] = useState(() => new Date(2000, 0, 1, 8));
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  function submit() {
    const grams = parseGrams(text);
    if (!foodId) return setProblem('Choose a food.');
    if (grams === null) return setProblem('Enter whole grams, up to 10000.');
    setProblem(null);
    const two = (value: number) => String(value).padStart(2, '0');
    add.mutate(
      { id: newId(), householdId: pet.householdId, petId: pet.id, foodId, at: `${two(at.getHours())}:${two(at.getMinutes())}`, grams },
      { onSuccess: () => setText('') },
    );
  }

  return (
    <>
      <ChipGroup label="Food" options={foods} value={foodId} onChange={setFoodId} />
      <MomentField label="Time" mode="time" value={at} onChange={setAt} />
      <Field label="Grams" keyboardType="number-pad" value={text} onChangeText={setText} error={problem ?? add.error?.message} />
      <Button variant="soft" label="Add meal" loading={add.isPending} onPress={submit} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
});
