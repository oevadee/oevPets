'use client';

import { fitNote, gearNames, isWorn, washNote, type ItemFields, type ItemKind } from '@oevpets/core';
import { useItemForm, type Home } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, Card, Chip, Segmented, Switch, TextField } from 'oev-design-system/web';
import type { FormEvent } from 'react';

import { CancelButton } from './CancelButton';

const KINDS: { value: ItemKind; label: string }[] = [
  { value: 'toy', label: 'Toy' },
  { value: 'gear', label: 'Gear' },
  { value: 'bedding', label: 'Bedding' },
];

export function ItemForm({ start, isNew = false, home }: { start: ItemFields; isNew?: boolean; home: Home }) {
  const router = useRouter();
  const { item, errors, edit, ...form } = useItemForm({ start, isNew, home, onSaved: ({ id }) => router.replace(`/things/${id}`) });

  function submit(event: FormEvent) {
    event.preventDefault();
    form.submit();
  }

  return (
    <Card>
      <form className="stack" onSubmit={submit} noValidate>
        {isNew && home.households.length > 1 ? (
          <Segmented
            label="Household"
            value={item.householdId}
            onChange={form.moveTo}
            options={home.households.map(({ id, name }) => ({ value: id, label: name }))}
          />
        ) : null}
        <Segmented label="Kind" value={item.kind} onChange={form.setKind} options={KINDS} />
        <fieldset className="choices">
          <legend className="oev-field-label">Who uses it</legend>
          <div className="row">
            {form.pets.map(({ id, name }) => <Chip key={id} label={name} selected={item.petIds.includes(id)} onPress={() => form.togglePet(id)} />)}
          </div>
          {errors.pets ? <p role="alert" className="oev-error">{errors.pets}</p> : null}
        </fieldset>
        {item.kind === 'gear' ? (
          <fieldset className="choices">
            <legend className="oev-field-label">What it is</legend>
            <div className="row">
              {form.gear.map((type) => <Chip key={type} label={gearNames[type] ?? 'Other'} selected={item.gearType === type} onPress={() => form.setGearType(type)} />)}
            </div>
            {errors.gearType ? <p role="alert" className="oev-error">{errors.gearType}</p> : null}
          </fieldset>
        ) : null}
        <TextField label="Name" autoCapitalize="sentences" autoComplete="off" value={item.name} onChangeText={(name) => edit({ name })} error={errors.name} />
        <div className="fields">
          <TextField label="Material" autoComplete="off" value={item.material} onChangeText={(material) => edit({ material })} error={errors.material} />
          <TextField label="Size" autoComplete="off" value={item.size} onChangeText={(size) => edit({ size })} error={errors.size} />
        </div>
        <Switch label="Can be washed" value={item.washable} onChange={(washable) => edit({ washable })} />
        {item.washable ? (
          <TextField
            label="Wash every so many days"
            inputMode="numeric"
            autoComplete="off"
            value={item.washDays}
            onChangeText={(washDays) => edit({ washDays })}
            note={washNote(item.kind)}
            error={errors.washDays}
          />
        ) : null}
        {isWorn(item.gearType) ? (
          <TextField
            label="Check the fit every so many days"
            inputMode="numeric"
            autoComplete="off"
            value={item.fitDays}
            onChangeText={(fitDays) => edit({ fitDays })}
            note={fitNote(item.gearType)}
            error={errors.fitDays}
          />
        ) : null}
        {form.problem ? <p role="alert" className="oev-error">{form.problem}</p> : null}
        <div className="row">
          <Button type="submit" label={isNew ? 'Add thing' : 'Save'} loading={form.saving} />
          <CancelButton form={item} />
        </div>
      </form>
    </Card>
  );
}
