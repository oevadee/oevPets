import { expect, test } from 'vitest';

import { newItem, readItem, type Item } from './items';
import { newPet } from './pets';
import { MAX_REMINDERS, planReminders, type ReminderInput } from './reminders';

const ana = { userId: 'ana', username: 'ana', displayName: 'Ana', pictureUrl: null, role: 'owner' } as const;
const now = new Date('2026-12-22T12:00:00+01:00');
const schedule = {
  id: 's', householdId: 'h1', medicineId: 'm', dose: '1 tablet', repeat: 'days', every: 1, times: ['08:00'],
  startsOn: '2026-12-01', endsOn: null, createdAt: '2026-11-30T12:00:00Z',
} as const;
const input: ReminderInput = {
  households: [{ id: 'h1', name: 'Home', timeZone: 'Europe/Warsaw', people: [ana] }],
  pets: [{ ...newPet('rex', 'h1'), name: 'Rex', photoPath: null }, { ...newPet('luna', 'h1'), name: 'Luna', photoPath: null }],
  medicines: [{ id: 'm', householdId: 'h1', petId: 'rex', name: 'Apoquel', note: '', archived: false }],
  schedules: [{ ...schedule, times: ['08:00'] }],
  doses: [],
  foods: [{ id: 'f', householdId: 'h1', name: 'Kibble', isTreat: false, left: null }],
  plans: [
    { id: 'p1', householdId: 'h1', petId: 'rex', foodId: 'f', at: '18:00', grams: 120 },
    { id: 'p2', householdId: 'h1', petId: 'luna', foodId: 'f', at: '18:00', grams: 80 },
  ],
  feedings: [],
  items: [],
  washes: [],
  fitChecks: [],
};
const both = { meds: true, meals: true, things: false };
const plan = (change: Partial<ReminderInput> = {}, choice = both) => planReminders({ ...input, ...change }, choice, now);

test('two weeks of meds and meals, then to open the app', () => {
  const planned = plan();
  expect(planned.slice(0, 2)).toMatchObject([
    { at: new Date('2026-12-22T18:00:00+01:00'), title: 'Time to eat', body: 'Luna: Kibble, 80 g\nRex: Kibble, 120 g' },
    { at: new Date('2026-12-23T08:00:00+01:00'), title: 'Time for meds', body: 'Rex: Apoquel, 1 tablet' },
  ]);
  expect(planned.find(({ id }) => id === 'open')!.at).toEqual(new Date('2027-01-05T12:00:00+01:00'));
  expect(new Set(planned.map(({ id }) => id)).size).toBe(planned.length);
});

test('only what this phone wants', () => {
  expect(plan({}, { meds: true, meals: false, things: false }).some(({ title }) => title === 'Time to eat')).toBe(false);
  expect(plan({}, { meds: false, meals: false, things: false })).toEqual([]);
  expect(plan({ medicines: [], plans: [] })).toEqual([]);
});

test('what is done is not reminded of', () => {
  const dose = { id: 'd', householdId: 'h1', medicineId: 'm', dose: '1 tablet', status: 'given', at: now.toISOString(), givenBy: 'ana' } as const;
  const feeding = { id: 'e', householdId: 'h1', petId: 'rex', foodId: 'f', grams: 120, fedAt: now.toISOString(), fedBy: 'ana' };
  const planned = plan({
    doses: [{ ...dose, slot: { scheduleId: 's', day: '2026-12-23', time: '08:00' } }],
    feedings: [{ ...feeding, plan: { id: 'p1', day: '2026-12-22' } }],
  });
  expect(planned[0]!.body).toBe('Luna: Kibble, 80 g');
  expect(planned.find(({ title }) => title === 'Time for meds')!.at).toEqual(new Date('2026-12-24T08:00:00+01:00'));
  expect(plan({ medicines: [{ ...input.medicines[0]!, archived: true }] }, { meds: true, meals: false, things: false })).toEqual([]);
});

test('a dose months away has its reminder', () => {
  const planned = plan({ schedules: [{ ...schedule, times: ['08:00'], repeat: 'weeks', every: 12 }] }, { meds: true, meals: false, things: false });
  expect(planned.map(({ at }) => at)).toEqual([new Date('2027-01-05T12:00:00+01:00'), new Date('2027-02-23T08:00:00+01:00')]);
});

test('meds go before meals, and the app asks to be opened where the first one does not fit', () => {
  const times = ['06:00', '10:00', '14:00', '18:00', '22:00'];
  const planned = plan({ schedules: [{ ...schedule, times }] });
  expect(planned).toHaveLength(MAX_REMINDERS);
  // 3 doses today and 5 on each day after.
  expect(planned.filter(({ title }) => title === 'Time for meds')).toHaveLength(63);
  expect(planned.find(({ id }) => id === 'open')!.at).toEqual(new Date('2026-12-22T18:00:00+01:00'));
});

test('others in the household may have given it', () => {
  const people = [ana, { ...ana, userId: 'ben', displayName: 'Ben' }];
  const [first] = plan({ households: [{ ...input.households[0]!, people }] }, { meds: true, meals: false, things: false });
  expect(first!.body).toBe('Rex: Apoquel, 1 tablet\nCheck oevPets first, as somebody may have given it.');
});

test('times follow the home, wherever the phone is', () => {
  const [first] = plan({ households: [{ ...input.households[0]!, timeZone: 'America/New_York' }] }, { meds: true, meals: false, things: false });
  expect(first!.at).toEqual(new Date('2026-12-22T08:00:00-05:00'));
});

test('washing and fit checks on their day', () => {
  const toy = readItem({ ...newItem({ id: 'ball', householdId: 'h1', kind: 'toy', petIds: ['rex'] }, new Date('2026-11-25T12:00:00Z')), name: 'Ball' });
  if (!('item' in toy)) throw new Error('Not valid');
  const collar: Item = { ...toy.item, id: 'collar', name: 'Collar', kind: 'gear', gearType: 'collar', washDays: null, fitDays: 28 };
  // One that was due before today is only on Today.
  const late: Item = { ...toy.item, id: 'late', name: 'Old rope', washDays: 7 };
  const planned = plan({ items: [toy.item, collar, late] }, { meds: false, meals: false, things: true });
  expect(planned.map(({ at, body }) => [at, body])).toEqual([
    [new Date('2026-12-23T10:00:00+01:00'), 'Check the fit: Collar, Rex'],
    [new Date('2026-12-25T10:00:00+01:00'), 'Wash: Ball'],
    [new Date('2027-01-05T12:00:00+01:00'), expect.any(String)],
  ]);
});
