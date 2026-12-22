import { expect, test } from 'vitest';

import { describeWashing, itemFields, newItem, readItem, upkeepOf, withWashes, type FitCheck, type Item, type ItemFields, type Wash } from './items';
import { collarHint, gearFor } from './species';

const zone = () => 'Europe/Warsaw';
const pets = [{ id: 'rex' }, { id: 'luna' }];
const fields = (change: Partial<ItemFields>): ItemFields =>
  ({ ...newItem({ id: 'i1', householdId: 'h1', kind: 'toy', petIds: ['rex'] }, new Date('2026-12-01T12:00:00Z')), name: 'Ball', ...change });
function item(change: Partial<ItemFields> = {}): Item {
  const read = readItem(fields(change));
  if ('errors' in read) throw new Error(JSON.stringify(read.errors));
  return read.item;
}
const errorsOf = (change: Partial<ItemFields>) => {
  const read = readItem(fields(change));
  return 'errors' in read ? Object.keys(read.errors) : [];
};
const wash = (id: string, washedOn: string, ...itemIds: string[]): Wash => ({ id, householdId: 'h1', washedOn, washedBy: null, itemIds });
const check = (petId: string, checkedOn: string, result: FitCheck['result']): FitCheck =>
  ({ id: checkedOn, householdId: 'h1', itemId: 'i1', petId, checkedOn, result });

test('a wash is due so many days after the last one, or after it was added', () => {
  const due = (washes: Wash[], change: Partial<ItemFields> = {}) => upkeepOf([item(change)], washes, [], pets, zone).washes.map((one) => one.due);
  expect(due([])).toEqual(['2026-12-31']);
  expect(due([wash('w1', '2026-12-10', 'i1'), wash('w2', '2026-12-20', 'i1', 'i2'), wash('w3', '2026-12-21', 'i2')])).toEqual(['2027-01-19']);
  expect(due([], { retired: true })).toEqual([]);
  expect(due([], { washable: false })).toEqual([]);
  expect(due([], { washDays: '' })).toEqual([]);
  // Its only pet was removed.
  expect(due([], { petIds: ['gone'] })).toEqual([]);
});

test('washing in words', () => {
  const words = (one: Item, washes: Wash[], today: string) => describeWashing(one, washes, zone(), today, (day) => day.slice(5));
  expect(words(item(), [], '2026-12-30')).toBe('No wash logged, next 12-31');
  expect(words(item(), [], '2026-12-31')).toBe('No wash logged, due today');
  expect(words(item({ washDays: '1' }), [wash('w', '2026-12-10', 'i1')], '2026-12-31')).toBe('Washed 12-10, due since 12-11');
  expect(words(item({ washable: false }), [], '2026-12-31')).toBe('Not washable');
});

test('a fit is checked for each pet, and what did not fit stays due', () => {
  const harness = item({ kind: 'gear', gearType: 'harness', washDays: '', fitDays: '14', petIds: ['rex', 'luna'] });
  const fits = (checks: FitCheck[], one = harness) =>
    upkeepOf([one], [], checks, pets, zone).fits.map(({ petId, due, last }) => [petId, due, last]);
  expect(fits([check('rex', '2026-12-20', 'good')])).toEqual([['luna', '2026-12-15', null], ['rex', '2027-01-03', 'good']]);
  expect(fits([check('rex', '2026-12-20', 'tight'), check('rex', '2026-12-10', 'good')], { ...harness, fitDays: null }))
    .toEqual([['rex', '2026-12-20', 'tight']]);
  expect(fits([], { ...harness, gearType: 'leash' })).toEqual([]);
});

test('the form is checked, and what it does not show is left out', () => {
  expect(errorsOf({ name: ' ', petIds: [], washDays: '0' }).sort()).toEqual(['name', 'pets', 'washDays']);
  expect(errorsOf({ kind: 'gear', washDays: '1.5' }).sort()).toEqual(['gearType', 'washDays']);
  expect(item({ washable: false, washDays: 'x', fitDays: 'x', gearType: 'collar' })).toMatchObject({ washDays: null, fitDays: null, gearType: null });
  expect(item({ name: ' Ball ', washDays: ' 9 ' })).toMatchObject({ name: 'Ball', washDays: 9 });
  expect(readItem(itemFields(item()))).toEqual({ item: item() });
});

test('washes that wait on the phone count', () => {
  const [a, b] = [wash('a', '2026-12-10', 'i1'), wash('b', '2026-12-20', 'i1')];
  expect(withWashes([a], [{ type: 'add', wash: b }])).toEqual([b, a]);
  expect(withWashes([b, a], [{ type: 'add', wash: b }, { type: 'delete', wash: a }])).toEqual([b]);
});

test('gear is offered for the pets that use it', () => {
  expect(gearFor([{ species: 'cat' }])).toEqual(['breakaway-collar', 'leash', 'harness', 'carrier']);
  expect(gearFor([{ species: 'cat' }, { species: 'dog' }])).toContain('collar');
  expect(gearFor([])).toEqual([]);
  expect(collarHint({ species: 'cat' }, 'breakaway-collar')).toContain('one finger');
  expect(collarHint({ species: 'dog' }, 'harness')).toBeNull();
});
