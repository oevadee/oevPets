'use client';

import { checkFoodName, type FoodDraft, type Household } from '@oevpets/core';
import { useSaveFood } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, Card, Segmented, Switch, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { CancelButton } from './CancelButton';

export function FoodForm({ start, isNew = false, households = [] }: { start: FoodDraft; isNew?: boolean; households?: Household[] }) {
  const router = useRouter();
  const save = useSaveFood(isNew);
  const [food, setFood] = useState(start);
  const [problem, setProblem] = useState<string | null>(null);
  const edit = (change: Partial<FoodDraft>) => {
    save.reset();
    setFood((now) => ({ ...now, ...change }));
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = checkFoodName(food.name);
    setProblem(found);
    if (!found) save.mutate(food, { onSuccess: () => isNew && router.replace(`/food/${food.id}`) });
  }

  return (
    <Card>
      <form className="stack" onSubmit={submit} noValidate>
        {households.length > 1 ? (
          <Segmented
            label="Household"
            value={food.householdId}
            onChange={(householdId) => edit({ householdId })}
            options={households.map(({ id, name }) => ({ value: id, label: name }))}
          />
        ) : null}
        <TextField label="Name" autoCapitalize="sentences" autoComplete="off" value={food.name} onChangeText={(name) => edit({ name })} error={problem ?? save.error?.message} />
        <Switch label="This is a treat" value={food.isTreat} onChange={(isTreat) => edit({ isTreat })} />
        <div className="row">
          <Button type="submit" label={isNew ? 'Add food' : save.isSuccess ? 'Saved' : 'Save'} loading={save.isPending} />
          {isNew ? <CancelButton form={food} /> : null}
        </div>
      </form>
    </Card>
  );
}
