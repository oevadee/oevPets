import { expect, test } from 'vitest';

import { addDays, dayIn, mondayOf } from './dates';
import { describeNeeds, formatDistance, formatMinutes, readWalk, walkFields, walkMinutes, withWrites, type Walk } from './walks';
import { byWalker, describeTotals, ofPet, totals, weekly } from './walkStats';

const walk = (id: string, startedAt: string, minutes = 30, more: Partial<Walk> = {}): Walk => ({
  id, householdId: 'h1', startedAt, endedAt: new Date(Date.parse(startedAt) + minutes * 60_000).toISOString(),
  distance: null, note: '', walkerId: 'ana', pets: [{ petId: 'rex', pee: true, poop: false }], ...more,
});
const now = new Date('2026-12-22T12:00:00Z');
const warsaw = () => 'Europe/Warsaw';

test('a day depends on the time zone', () => {
  expect(dayIn('Europe/Warsaw', '2026-12-21T23:30:00Z')).toBe('2026-12-22');
  expect(dayIn('America/New_York', '2026-12-22T03:00:00Z')).toBe('2026-12-21');
});

test('weeks start on Monday, also across a new year', () => {
  expect(mondayOf('2026-12-21')).toBe('2026-12-21');
  expect(mondayOf('2026-12-27')).toBe('2026-12-21');
  expect(mondayOf('2027-01-01')).toBe('2026-12-28');
  expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
});

test('what people read', () => {
  expect([1, 59, 60, 95, 0].map(formatMinutes)).toEqual(['1 min', '59 min', '1 h', '1 h 35 min', '0 min']);
  expect([80, 1250, 12000, 0].map(formatDistance)).toEqual(['80 m', '1.3 km', '12 km', '0 km']);
  expect(walkMinutes(walk('1', '2026-12-22T08:00:00Z', 0.2))).toBe(1);
});

test('a walk goes into the form and back', () => {
  const morning = walk('1', '2026-12-22T08:00:00.000Z', 45, { distance: 2350 });
  expect(walkFields(morning)).toMatchObject({ minutes: '45', distance: '2.35' });
  expect(readWalk(walkFields(morning), now)).toEqual({ walk: morning });
  expect(readWalk({ ...walkFields(morning), distance: ' 1,2 ' }, now)).toMatchObject({ walk: { distance: 1200 } });
});

test.each([
  ['pets', { pets: [] }],
  ['minutes', { minutes: '0' }],
  ['minutes', { minutes: '1441' }],
  ['minutes', { minutes: '1.5' }],
  ['startedAt', { startedAt: '2026-12-22T12:01:00Z' }],
  ['startedAt', { startedAt: '' }],
  ['distance', { distance: '0' }],
  ['distance', { distance: 'far' }],
  ['note', { note: 'a'.repeat(501) }],
])('the form says what is wrong with the %s of %j', (field, change) => {
  const read = readWalk({ ...walkFields(walk('1', '2026-12-22T08:00:00Z')), ...change }, now);
  expect(read).toHaveProperty(['errors', field]);
});

test('writes that wait already show, and doing them twice changes nothing', () => {
  const [a, b, c] = [walk('a', '2026-12-20T08:00:00Z'), walk('b', '2026-12-21T08:00:00Z'), walk('c', '2026-12-22T08:00:00Z')];
  const longer = walk('a', '2026-12-20T08:00:00Z', 60);
  const writes = [{ type: 'add', walk: c }, { type: 'change', walk: longer }, { type: 'delete', walk: b }] as const;
  const after = withWrites([b, a], writes);
  expect(after).toEqual([c, longer]);
  expect(withWrites(after, writes)).toEqual(after);
});

test('twelve weeks, with the empty ones, by the day at home', () => {
  const weeks = weekly([
    walk('1', '2026-12-22T08:00:00Z', 30, { distance: 1500 }),
    walk('2', '2026-12-20T23:30:00Z', 20), // Already Monday in Warsaw.
    walk('3', '2026-12-20T12:00:00Z', 10),
    walk('4', '2026-01-01T12:00:00Z'),
  ], warsaw, '2026-12-22');
  expect(weeks).toHaveLength(12);
  expect(weeks[0]).toEqual({ monday: '2026-10-05', count: 0, minutes: 0, distance: 0 });
  expect(weeks.slice(-2)).toEqual([
    { monday: '2026-12-14', count: 1, minutes: 10, distance: 0 },
    { monday: '2026-12-21', count: 2, minutes: 50, distance: 1500 },
  ]);
});

test('by pet and by person', () => {
  const walks = [
    walk('1', '2026-12-22T08:00:00Z', 20),
    walk('2', '2026-12-22T09:00:00Z', 60, { walkerId: 'ben', pets: [{ petId: 'luna', pee: false, poop: false }] }),
    walk('3', '2026-12-22T10:00:00Z', 20, { walkerId: null }),
  ];
  expect(totals(ofPet(walks, 'rex'))).toEqual({ count: 2, minutes: 40, distance: 0 });
  expect(ofPet(walks, null)).toHaveLength(3);
  expect(byWalker(walks).map(({ walkerId, minutes }) => [walkerId, minutes])).toEqual([['ben', 60], ['ana', 20], [null, 20]]);
});

test('a walk and a day in words', () => {
  const both = walk('1', '2026-12-22T08:00:00Z', 30, {
    pets: [{ petId: 'rex', pee: true, poop: true }, { petId: 'luna', pee: false, poop: false }],
  });
  expect(describeNeeds(both, (id) => id.toUpperCase())).toBe('REX pee and poop');
  expect(describeTotals(totals([both]))).toBe('1 walk · 30 min');
  expect(describeTotals({ count: 2, minutes: 70, distance: 3400 })).toBe('2 walks · 1 h 10 min · 3.4 km');
  expect(describeTotals(totals([]))).toBe('No walks');
});
