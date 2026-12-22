import { expect, test, vi } from 'vitest';

import type { Client } from './account';
import {
  createMeds, dosesToday, earliestChange, mayBeDouble, readSchedule, withDoses,
  type Dose, type Medicine, type ScheduleFields,
} from './meds';
import type { Schedule } from './medSchedule';

const WARSAW = 'Europe/Warsaw';
const apoquel: Medicine = { id: 'm', householdId: 'h1', petId: 'rex', name: 'Apoquel', note: '', archived: false };
const twice: Schedule = {
  id: 's', householdId: 'h1', medicineId: 'm', dose: '1 tablet', repeat: 'days', every: 1, times: ['08:00', '20:00'],
  startsOn: '2026-12-01', endsOn: null, createdAt: '2026-11-30T12:00:00Z',
};
const given = (id: string, day: string, time: string, change: Partial<Dose> = {}): Dose => ({
  id, householdId: 'h1', medicineId: 'm', slot: { scheduleId: 's', day, time }, dose: '1 tablet', status: 'given',
  at: `${day}T${time}:00+01:00`, givenBy: 'ana', ...change,
});
const today = (now: string, doses: Dose[], schedules = [twice], zone = WARSAW, medicines = [apoquel]) => {
  const { due, extras } = dosesToday('rex', medicines, schedules, doses, new Date(now), zone);
  return { due: due.map(({ slot, state }) => `${slot.day.slice(8)} ${slot.time} ${state}`), extras: extras.map(({ dose }) => dose.id) };
};

test('a dose is later, due, late and then missed', () => {
  const before = [given('a', '2026-12-21', '08:00'), given('b', '2026-12-21', '20:00')];
  expect(today('2026-12-22T07:59:00+01:00', before).due).toEqual(['22 08:00 later', '22 20:00 later']);
  expect(today('2026-12-22T08:00:00+01:00', before).due).toEqual(['22 08:00 due', '22 20:00 later']);
  expect(today('2026-12-22T09:01:00+01:00', before).due).toEqual(['22 08:00 late', '22 20:00 later']);
  expect(today('2026-12-22T20:00:00+01:00', before).due).toEqual(['22 08:00 missed', '22 20:00 due']);
  expect(today('2026-12-22T20:00:00+01:00', [...before, given('c', '2026-12-22', '08:00')]).due).toEqual(['22 08:00 logged', '22 20:00 due']);
  // Skipping it on purpose settles it too.
  expect(today('2026-12-22T09:30:00+01:00', [...before, given('c', '2026-12-22', '08:00', { status: 'skipped' })]).due[0]).toBe('22 08:00 logged');
});

test('what was missed yesterday still shows, and nothing older', () => {
  expect(today('2026-12-22T07:00:00+01:00', []).due).toEqual(['21 08:00 missed', '21 20:00 late', '22 08:00 later', '22 20:00 later']);
});

test('a monthly dose waits until it is given, however long', () => {
  const chew: Schedule = { ...twice, repeat: 'months', times: ['09:00'], startsOn: '2026-11-30', createdAt: '2026-11-29T12:00:00Z' };
  const first = given('a', '2026-11-30', '09:00');
  expect(today('2026-12-22T10:00:00+01:00', [first], [chew]).due).toEqual([]);
  expect(today('2026-12-22T10:00:00+01:00', [], [chew]).due).toEqual(['30 09:00 late']);
  expect(today('2026-12-30T09:00:00+01:00', [], [chew]).due).toEqual(['30 09:00 due']);
});

test('the last dose of a course is missed after a day', () => {
  const course = { ...twice, endsOn: '2026-12-21' };
  const all = [given('a', '2026-12-21', '08:00')];
  expect(today('2026-12-22T19:00:00+01:00', all, [course]).due).toEqual(['21 20:00 late']);
  expect(today('2026-12-22T21:00:00+01:00', all, [course]).due).toEqual(['21 20:00 missed']);
  expect(today('2026-12-23T01:00:00+01:00', all, [course]).due).toEqual([]);
});

test('a logged dose stays logged when the household moves to another time zone', () => {
  const doses = [given('a', '2026-12-21', '08:00'), given('b', '2026-12-21', '20:00'), given('c', '2026-12-22', '08:00')];
  // 08:00 in New York has not come yet, but the dose of that morning was given in Warsaw.
  expect(today('2026-12-22T12:00:00Z', doses, [twice], 'America/New_York').due).toEqual(['22 08:00 logged', '22 20:00 later']);
});

test('extras, removed medicines and other pets', () => {
  const extra = given('x', '2026-12-22', '10:00', { slot: null });
  const doses = [extra, given('a', '2026-12-21', '08:00'), given('b', '2026-12-21', '20:00')];
  expect(today('2026-12-22T07:00:00+01:00', doses).extras).toEqual(['x']);
  expect(today('2026-12-22T12:00:00+01:00', doses, [twice], WARSAW, [{ ...apoquel, archived: true }])).toEqual({ due: [], extras: ['x'] });
  expect(dosesToday('luna', [apoquel], [twice], doses, new Date('2026-12-22T12:00:00Z'), WARSAW)).toEqual({ due: [], extras: [] });
});

test('two phones without a connection may have given it twice', () => {
  const [a, b] = [given('a', '2026-12-22', '08:00'), given('b', '2026-12-22', '08:00', { givenBy: 'ben' })];
  expect(mayBeDouble(a, [a, b])).toBe(true);
  expect(mayBeDouble(a, [a, { ...b, status: 'skipped' }])).toBe(false);
  expect(mayBeDouble(a, [a, given('c', '2026-12-22', '20:00')])).toBe(false);
  const extra = { ...a, slot: null };
  expect(mayBeDouble(extra, [extra, { ...extra, id: 'd' }])).toBe(false);
});

test('writes that wait already show', () => {
  const [a, b] = [given('a', '2026-12-21', '08:00'), given('b', '2026-12-22', '08:00')];
  expect(withDoses([a], [{ type: 'add', dose: b }]).map(({ id }) => id)).toEqual(['b', 'a']);
  expect(withDoses([b, a], [{ type: 'delete', dose: a }, { type: 'change', dose: { ...b, status: 'skipped' } }])).toEqual([{ ...b, status: 'skipped' }]);
});

test('a new schedule begins after the logged doses of the old one', () => {
  expect(earliestChange(twice, [], '2026-12-22')).toBe('2026-12-22');
  expect(earliestChange(twice, [given('a', '2026-12-21', '20:00')], '2026-12-22')).toBe('2026-12-22');
  expect(earliestChange(twice, [given('b', '2026-12-22', '20:00'), given('a', '2026-12-22', '08:00')], '2026-12-22')).toBe('2026-12-23');
});

test('the form says what is wrong', () => {
  const { createdAt: _, ...rest } = twice;
  const fields: ScheduleFields = { ...rest, every: '1' };
  const read = (change: Partial<ScheduleFields>) => readSchedule({ ...fields, ...change }, '2026-12-01');
  expect(read({ dose: ' ½ tablet ', every: ' 2 ', times: ['20:00', '08:00', '08:00'] }))
    .toMatchObject({ schedule: { dose: '½ tablet', every: 2, times: ['08:00', '20:00'] } });
  expect(read({ repeat: 'as_needed', every: '' })).toMatchObject({ schedule: { every: 1, times: [] } });
  expect(read({ dose: ' ', every: '1.5', times: [], startsOn: '2026-11-30', endsOn: '2026-11-01' })).toEqual({
    errors: { dose: expect.any(String), every: expect.any(String), times: expect.any(String), startsOn: expect.any(String), endsOn: expect.any(String) },
  });
  for (const every of ['0', '100', 'two', '']) expect(read({ every })).toHaveProperty('errors.every');
  expect(read({ times: [''] })).toHaveProperty('errors.times');
});

test('recording checks for somebody else, and what was given offline does not', async () => {
  const row = {
    id: 'b', household_id: 'h1', medicine_id: 'm', schedule_id: 's', slot_day: '2026-12-22', slot_time: '08:00:00',
    dose: '1 tablet', status: 'given', at: '2026-12-22T08:00:00+01:00', given_by: 'ana',
  };
  const rpc = vi.fn().mockResolvedValue({ data: [row], error: null });
  const meds = createMeds({ rpc } as unknown as Client);
  const mine = given('mine', '2026-12-22', '08:00');
  expect(await meds.record(mine)).toEqual(given('b', '2026-12-22', '08:00'));
  expect(rpc).toHaveBeenLastCalledWith('save_dose', expect.objectContaining({ p_new: true, p_offline: false }));
  rpc.mockResolvedValue({ data: [], error: null });
  expect(await meds.record(mine)).toBeNull();
  await meds.send({ type: 'add', dose: mine });
  expect(rpc).toHaveBeenLastCalledWith('save_dose', expect.objectContaining({ p_new: true, p_offline: true, p_time: '08:00' }));
});
