'use client';

import { formatGrams, parseGrams, type Food, type Pet, type Plan } from '@oevpets/core';
import { useAddPlan, useArchivePlan, useData, useFoods, usePlans } from '@oevpets/data';
import Link from 'next/link';
import { Button, Card, Chip, ConfirmDialog, Loading, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { Problem } from '@/ui/Problem';

/** What this pet gets every day. */
export function Meals({ pet }: { pet: Pet }) {
  const foods = useFoods();
  const plans = usePlans();
  const remove = useArchivePlan();
  const [removing, setRemoving] = useState<Plan | null>(null);
  const failed = foods.isLoadingError ? foods : plans.isLoadingError ? plans : null;
  if (failed) return <Problem error={failed.error!} onRetry={failed.refetch} />;
  if (!foods.data || !plans.data) return <Loading />;
  const mine = plans.data.filter(({ petId }) => petId === pet.id);
  const choices = foods.data.filter(({ householdId }) => householdId === pet.householdId);
  const describe = (plan: Plan) =>
    `${plan.at} · ${foods.data!.find(({ id }) => id === plan.foodId)?.name ?? 'Removed food'} · ${formatGrams(plan.grams)}`;
  return (
    <Card title="Meals every day">
      {mine.length ? (
        <ul className="people">
          {mine.map((plan) => (
            <li key={plan.id} className="row">
              <span className="grow">{describe(plan)}</span>
              <Button small variant="danger" label="Remove" aria-label={`Remove ${describe(plan)}`} onPress={() => setRemoving(plan)} />
            </li>
          ))}
        </ul>
      ) : null}
      {choices.length ? <MealForm pet={pet} foods={choices} /> : (
        <p className="oev-muted">First <Link href="/food/new">add a food</Link>.</p>
      )}
      <ConfirmDialog
        open={removing !== null}
        title="Remove this meal?"
        message={remove.error?.message ?? (removing ? `${describe(removing)}. What was fed stays in the history.` : '')}
        confirmLabel="Remove"
        destructive
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
        onCancel={() => {
          setRemoving(null);
          remove.reset();
        }}
      />
    </Card>
  );
}

function MealForm({ pet, foods }: { pet: Pet; foods: Food[] }) {
  const { newId } = useData();
  const add = useAddPlan();
  const [foodId, setFoodId] = useState(foods.length === 1 ? foods[0]!.id : null);
  const [at, setAt] = useState('08:00');
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const grams = parseGrams(text);
    if (!foodId) return setProblem('Choose a food.');
    if (!at) return setProblem('Choose a time.');
    if (grams === null) return setProblem('Enter whole grams, up to 10000.');
    setProblem(null);
    add.mutate({ id: newId(), householdId: pet.householdId, petId: pet.id, foodId, at, grams }, { onSuccess: () => setText('') });
  }

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <div className="row" role="group" aria-label="Food">
        {foods.map(({ id, name }) => <Chip key={id} label={name} selected={foodId === id} onPress={() => setFoodId(id)} />)}
      </div>
      <div className="fields">
        <TextField label="Time" type="time" value={at} onChangeText={setAt} />
        <TextField label="Grams" inputMode="numeric" autoComplete="off" value={text} onChangeText={setText} />
      </div>
      {problem || add.error ? <p role="alert" className="oev-error">{problem ?? add.error?.message}</p> : null}
      <div><Button type="submit" variant="secondary" label="Add meal" loading={add.isPending} /></div>
    </form>
  );
}
