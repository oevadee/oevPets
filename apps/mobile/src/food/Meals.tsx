import { formatGrams, parseGrams, type Food, type Pet, type Plan } from '@oevpets/core';
import { useAddPlan, useArchivePlan, useData, useFoods, usePlans } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, SettingsCard } from 'oev-design-system/native';
import { useState } from 'react';
import { Alert } from 'react-native';

import { clockOf, fromClock } from '@/dates';
import { ChipGroup } from '@/ui/ChipGroup';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { Loading } from '@/ui/Loading';
import { MomentField } from '@/ui/MomentField';
import { Problem } from '@/ui/Problem';
import { Row, Rows } from '@/ui/Rows';

/** What this pet gets every day. */
export function Meals({ pet }: { pet: Pet }) {
  const router = useRouter();
  const foods = useFoods();
  const plans = usePlans();
  const remove = useArchivePlan();
  const failed = foods.isLoadingError ? foods : plans.isLoadingError ? plans : null;
  if (failed) return <Problem soft error={failed.error!} onRetry={failed.refetch} />;
  if (!foods.data || !plans.data) return <Loading />;
  const nameOf = ({ foodId }: Plan) => foods.data!.find(({ id }) => id === foodId)?.name ?? 'Removed food';

  const ask = (plan: Plan) =>
    Alert.alert(`Remove ${nameOf(plan)} at ${plan.at}?`, `${pet.name} no longer gets it every day. What was fed stays in the history.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove.mutate(plan.id) },
    ]);

  const choices = foods.data.filter(({ householdId }) => householdId === pet.householdId);
  return (
    <SettingsCard title="Meals every day" icon="fork.knife">
      <Rows>
        {plans.data.filter(({ petId }) => petId === pet.id).map((plan) => {
          const name = nameOf(plan);
          const details = `${plan.at} · ${formatGrams(plan.grams)}`;
          return (
            <Row key={plan.id} title={name} lines={[details]}>
              <Button variant="danger" label="Remove" accessibilityLabel={`Remove ${name}, ${details}`} disabled={remove.isPending} onPress={() => ask(plan)} />
            </Row>
          );
        })}
      </Rows>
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
  const [at, setAt] = useState(() => fromClock('08:00'));
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  function submit() {
    const grams = parseGrams(text);
    if (!foodId) return setProblem('Choose a food.');
    if (grams === null) return setProblem('Enter whole grams, up to 10000.');
    setProblem(null);
    add.mutate(
      { id: newId(), householdId: pet.householdId, petId: pet.id, foodId, at: clockOf(at), grams },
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
