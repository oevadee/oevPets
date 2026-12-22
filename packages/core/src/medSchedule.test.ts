import { expect, test } from 'vitest';

import { momentIn } from './dates';
import { describeRepeat, lastDose, nextDose, plannedDoses, type Schedule } from './medSchedule';

const WARSAW = 'Europe/Warsaw';
const daily: Schedule = {
  id: 's', householdId: 'h1', medicineId: 'm', dose: '1 tablet', repeat: 'days', every: 1, times: ['08:00'],
  startsOn: '2026-01-01', endsOn: null, createdAt: '2025-12-31T12:00:00Z',
};
const days = (schedule: Partial<Schedule>, from: string, to: string) =>
  plannedDoses({ ...daily, ...schedule }, from, to, WARSAW).map(({ slot }) => slot.day);

test('a time at home as a moment, also when the clocks change', () => {
  const at = (zone: string, day: string, time: string) => momentIn(zone, day, time).toISOString();
  expect(at(WARSAW, '2026-12-22', '08:00')).toBe('2026-12-22T07:00:00.000Z');
  expect(at(WARSAW, '2026-07-01', '08:00')).toBe('2026-07-01T06:00:00.000Z');
  // Spring: 02:00 becomes 03:00, so there is no 02:30.
  expect(at(WARSAW, '2026-03-29', '01:59')).toBe('2026-03-29T00:59:00.000Z');
  expect(at(WARSAW, '2026-03-29', '02:30')).toBe('2026-03-29T01:30:00.000Z');
  expect(at(WARSAW, '2026-03-29', '03:00')).toBe('2026-03-29T01:00:00.000Z');
  // Autumn: 03:00 becomes 02:00, so there are two times 02:30. The first one counts.
  expect(at(WARSAW, '2026-10-25', '01:59')).toBe('2026-10-24T23:59:00.000Z');
  expect(at(WARSAW, '2026-10-25', '02:30')).toBe('2026-10-25T00:30:00.000Z');
  expect(at(WARSAW, '2026-10-25', '03:00')).toBe('2026-10-25T02:00:00.000Z');
  // West of UTC, half an hour off, and a zone that is nearly a day ahead.
  expect(at('America/New_York', '2026-03-08', '02:30')).toBe('2026-03-08T07:30:00.000Z');
  expect(at('America/New_York', '2026-11-01', '01:30')).toBe('2026-11-01T05:30:00.000Z');
  expect(at('Asia/Kolkata', '2026-12-22', '08:00')).toBe('2026-12-22T02:30:00.000Z');
  expect(at('Pacific/Kiritimati', '2026-12-22', '08:00')).toBe('2026-12-21T18:00:00.000Z');
});

test('days and weeks count from the first day', () => {
  expect(days({ every: 3 }, '2026-01-02', '2026-01-10')).toEqual(['2026-01-04', '2026-01-07', '2026-01-10']);
  expect(days({ repeat: 'weeks', every: 12 }, '2026-01-01', '2026-07-01')).toEqual(['2026-01-01', '2026-03-26', '2026-06-18']);
  expect(days({ endsOn: '2026-01-03' }, '2025-12-01', '2026-02-01')).toEqual(['2026-01-01', '2026-01-02', '2026-01-03']);
  expect(days({ endsOn: '2025-12-31' }, '2025-12-01', '2026-02-01')).toEqual([]);
});

test('a month without that day uses its last one, and the day comes back', () => {
  expect(days({ repeat: 'months', startsOn: '2026-01-31' }, '2026-01-01', '2026-05-31'))
    .toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);
  expect(days({ repeat: 'months', startsOn: '2028-01-30' }, '2028-02-01', '2028-03-30')).toEqual(['2028-02-29', '2028-03-30']);
  expect(days({ repeat: 'months', every: 3, startsOn: '2026-11-30' }, '2026-12-01', '2027-06-01')).toEqual(['2027-02-28', '2027-05-30']);
  // From the middle of a month.
  expect(days({ repeat: 'months', startsOn: '2026-01-10' }, '2026-02-11', '2026-04-09')).toEqual(['2026-03-10']);
});

test('nothing is due before the schedule was made', () => {
  const made = { ...daily, times: ['08:00', '20:00'], startsOn: '2026-01-01', createdAt: '2026-01-01T11:00:00Z' };
  expect(plannedDoses(made, '2026-01-01', '2026-01-01', WARSAW).map(({ slot }) => slot.time)).toEqual(['20:00']);
  expect(lastDose(made, new Date('2026-01-01T12:00:00Z'), WARSAW)).toBeNull();
  const chew = { ...daily, repeat: 'months' as const, createdAt: '2026-01-01T11:00:00Z' };
  expect(nextDose(chew, new Date('2026-01-01T12:00:00Z'), WARSAW)?.slot.day).toBe('2026-02-01');
});

test('the next and the last dose', () => {
  const twice = { ...daily, times: ['08:00', '20:00'], endsOn: '2026-01-10' };
  const next = (at: string) => nextDose(twice, new Date(at), WARSAW)?.slot;
  const last = (at: string) => lastDose(twice, new Date(at), WARSAW)?.slot;
  expect(next('2026-01-05T07:00:00Z')).toMatchObject({ day: '2026-01-05', time: '20:00' });
  expect(next('2026-01-05T19:00:00Z')).toMatchObject({ day: '2026-01-06', time: '08:00' });
  expect(next('2026-01-10T19:00:00Z')).toBeUndefined();
  expect(last('2026-01-05T07:00:00Z')).toMatchObject({ day: '2026-01-05', time: '08:00' });
  expect(last('2026-01-05T06:59:00Z')).toMatchObject({ day: '2026-01-04', time: '20:00' });
  expect(last('2026-03-01T00:00:00Z')).toMatchObject({ day: '2026-01-10', time: '20:00' });
  expect(last('2025-12-31T23:00:00Z')).toBeUndefined();
  // It is already tomorrow there.
  expect(lastDose(daily, new Date('2026-01-04T19:00:00Z'), 'Pacific/Kiritimati')?.slot.day).toBe('2026-01-05');
  expect(nextDose({ ...daily, repeat: 'as_needed', times: [] }, new Date(), WARSAW)).toBeNull();
});

test('in words', () => {
  const words = (repeat: Schedule['repeat'], every: number, times: string[]) => describeRepeat({ repeat, every, times });
  expect(words('days', 1, ['08:00', '14:00', '20:00'])).toBe('Every day at 08:00, 14:00 and 20:00');
  expect(words('weeks', 12, ['08:00'])).toBe('Every 12 weeks at 08:00');
  expect(words('as_needed', 1, [])).toBe('As needed');
});
