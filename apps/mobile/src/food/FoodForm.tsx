import { checkFoodName, type FoodDraft, type Household } from '@oevpets/core';
import { useSaveFood } from '@oevpets/data';
import { Button, Segmented } from 'oev-design-system/native';
import { useState } from 'react';

import { Field } from '@/ui/Field';
import { CancelButton } from '@/ui/ModalScreen';
import { SwitchRow } from '@/ui/SwitchRow';

export function FoodForm({ start, isNew = false, households = [], onSaved }: {
  start: FoodDraft;
  isNew?: boolean;
  households?: Household[];
  onSaved?: () => void;
}) {
  const save = useSaveFood(isNew);
  const [food, setFood] = useState(start);
  const [problem, setProblem] = useState<string | null>(null);
  const edit = (change: Partial<FoodDraft>) => {
    save.reset();
    setFood((now) => ({ ...now, ...change }));
  };

  function submit() {
    const found = checkFoodName(food.name);
    setProblem(found);
    if (!found) save.mutate(food, { onSuccess: onSaved });
  }

  return (
    <>
      {households.length > 1 ? (
        <Segmented
          label="Household"
          value={food.householdId}
          onChange={(householdId) => edit({ householdId })}
          options={households.map(({ id, name }) => ({ value: id, label: name }))}
        />
      ) : null}
      <Field label="Name" autoCapitalize="sentences" value={food.name} onChangeText={(name) => edit({ name })} error={problem ?? save.error?.message} />
      <SwitchRow label="This is a treat" value={food.isTreat} onChange={(isTreat) => edit({ isTreat })} />
      <Button label={isNew ? 'Add food' : save.isSuccess ? 'Saved' : 'Save'} loading={save.isPending} onPress={submit} />
      {isNew ? <CancelButton form={food} /> : null}
    </>
  );
}
