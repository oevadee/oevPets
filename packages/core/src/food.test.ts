import { expect, test } from 'vitest';

import {
  feedAsPlanned, formatGrams, lastsUntil, mealsOf, parseGrams, readFeeding, withFed, withFeedings,
  type Feeding, type Food, type Plan,
} from './food';

const kibble: Food = { id: 'kibble', householdId: 'h1', name: 'Kibble', isTreat: false, left: 2000 };
const plan = (id: string, petId: string, at: string, grams: number): Plan => ({ id, householdId: 'h1', petId, foodId: 'kibble', at, grams });
const plans = [plan('evening', 'rex', '18:00', 120), plan('morning', 'rex', '08:00', 100), plan('luna', 'luna', '08:00', 80)];
const fed = (id: string, from: Plan, day: string): Feeding => feedAsPlanned(from, { id, fedAt: `${day}T07:05:00Z`, fedBy: 'ana' }, day);
const dayOf = ({ fedAt }: Feeding) => fedAt.slice(0, 10);

test('grams', () => {
  expect(['120', ' 5 ', '0', '10001', '1.5', '', '-1'].map((text) => parseGrams(text))).toEqual([120, 5, null, null, null, null, null]);
  expect(parseGrams('0', { min: 0 })).toBe(0);
  expect([850, 1000, 1949, 0, -40].map(formatGrams)).toEqual(['850 g', '1 kg', '1.9 kg', '0 g', '-40 g']);
});

test('a pack lasts as long as every pet with it eats as planned', () => {
  expect(lastsUntil(kibble, plans, '2026-12-22')).toBe('2026-12-28'); // 300 g a day, so 6 whole days.
  expect(lastsUntil({ ...kibble, left: -20 }, plans, '2026-12-22')).toBe('2026-12-22');
  expect(lastsUntil({ ...kibble, left: null }, plans, '2026-12-22')).toBeNull();
  expect(lastsUntil(kibble, [], '2026-12-22')).toBeNull();
});

test('the meals of a day in their order, with what is fed and what was extra', () => {
  const morning = fed('1', plans[1]!, '2026-12-22');
  const treat: Feeding = { ...morning, id: '2', plan: null, grams: 5 };
  const removed = fed('3', plan('gone', 'rex', '12:00', 50), '2026-12-22');
  const { meals, extras } = mealsOf('rex', plans, [morning, treat, removed, fed('4', plans[0]!, '2026-12-21'), fed('5', plans[2]!, '2026-12-22')], '2026-12-22', dayOf);
  expect(meals.map(({ plan: { id }, fed: times }) => [id, times.length])).toEqual([['morning', 1], ['evening', 0]]);
  expect(extras.map(({ id }) => id)).toEqual(['2', '3']); // The meal that is no longer planned still shows.
});

test('feedings that wait already show and lower the stock', () => {
  const [a, b] = [fed('a', plans[0]!, '2026-12-21'), fed('b', plans[1]!, '2026-12-22')];
  const other = { ...kibble, id: 'other', left: null };
  const left = (writes: Parameters<typeof withFed>[2]) => withFed([kibble, other], [a], writes).map((food) => food.left);
  expect(left([{ type: 'add', feeding: b }])).toEqual([1900, null]);
  expect(left([{ type: 'change', feeding: { ...a, grams: 100 } }])).toEqual([2020, null]);
  expect(left([{ type: 'change', feeding: { ...a, foodId: 'other' } }])).toEqual([2120, null]);
  expect(left([{ type: 'delete', feeding: a }])).toEqual([2120, null]);
  expect(left([{ type: 'add', feeding: b }, { type: 'delete', feeding: b }])).toEqual([2000, null]);
  // It has arrived already, and only the answer got lost.
  expect(left([{ type: 'add', feeding: a }])).toEqual([2000, null]);
  expect(withFeedings([a], [{ type: 'add', feeding: b }]).map(({ id }) => id)).toEqual(['b', 'a']);
});

test('the form says what is wrong', () => {
  const now = new Date('2026-12-22T12:00:00Z');
  const fields = { ...fed('a', plans[0]!, '2026-12-22'), grams: '90' };
  expect(readFeeding(fields, now)).toMatchObject({ feeding: { grams: 90, plan: { id: 'evening', day: '2026-12-22' } } });
  const wrong = readFeeding({ ...fields, petId: '', foodId: '', grams: 'some', fedAt: '2026-12-22T12:01:00Z' }, now);
  expect(wrong).toEqual({ errors: { petId: expect.any(String), foodId: expect.any(String), grams: expect.any(String), fedAt: expect.stringContaining('future') } });
});
