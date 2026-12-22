import { expect, test } from 'vitest';

import { age, isDay, today } from './dates';
import { formatCode } from './households';
import { formatMeasurement, parseMeasurement } from './measurements';
import { checkPet, describePet, newPet } from './pets';
import { hasModule, speciesList, speciesOf } from './species';

test('a dog walks, a cat only when somebody says so', () => {
  expect(hasModule({ species: 'dog', modules: {} }, 'walks')).toBe(true);
  expect(hasModule({ species: 'dog', modules: { walks: false } }, 'walks')).toBe(false);
  expect(hasModule({ species: 'cat', modules: {} }, 'walks')).toBe(false);
  expect(hasModule({ species: 'cat', modules: { walks: true } }, 'walks')).toBe(true);
});

test('a species from a newer version of the app gets the basics', () => {
  expect(speciesOf({ species: 'axolotl' })).toMatchObject({ name: 'Pet', measurements: ['weight'] });
  expect(hasModule({ species: 'axolotl', modules: { walks: true } }, 'walks')).toBe(false);
});

test('the database accepts every species', () => {
  for (const { id } of speciesList) expect(id).toMatch(/^[a-z-]{2,20}$/);
});

test.each([
  ['weight', '12.5', 12500, '12.5 kg'],
  ['weight', ' 4,25 ', 4250, '4.25 kg'],
  ['weight', '0.035', 35, '0.035 kg'],
  ['neck', '38', 380, '38 cm'],
] as const)('%s typed as %j', (kind, typed, value, shown) => {
  expect(parseMeasurement(kind, typed)).toBe(value);
  expect(formatMeasurement(kind, value)).toBe(shown);
});

test.each(['', '0', '-3', '12kg', '1e3', '201', '1.2.3', '0.0001'])('%j is no weight', (typed) => {
  expect(parseMeasurement('weight', typed)).toBeNull();
});

test.each([
  ['2026-12-22', '0 days'],
  ['2026-12-15', '1 week'],
  ['2026-11-01', '7 weeks'],
  ['2026-10-22', '2 months'],
  ['2026-10-23', '8 weeks'],
  ['2025-01-01', '23 months'],
  ['2024-12-22', '2 years'],
  ['2024-12-23', '23 months'],
])('born on %s it is %s old', (born, expected) => {
  expect(age(born, '2026-12-22')).toBe(expected);
});

test('days', () => {
  expect(today(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  expect(isDay('2024-02-29')).toBe(true);
  expect(isDay('2026-02-29')).toBe(false);
  expect(isDay('22.12.2026')).toBe(false);
});

const rex = { ...newPet('p1', 'h1'), name: 'Rex' };

test('the form says what is wrong', () => {
  expect(checkPet(rex, '2026-12-22')).toEqual({});
  expect(checkPet({ ...rex, name: ' ' }, '2026-12-22')).toHaveProperty('name');
  expect(checkPet({ ...rex, birthDate: '2026-12-23' }, '2026-12-22').birthDate).toMatch(/future/);
  expect(checkPet({ ...rex, birthDate: '' }, '2026-12-22')).toHaveProperty('birthDate');
  expect(checkPet({ ...rex, allergies: 'a'.repeat(501) }, '2026-12-22')).toHaveProperty('allergies');
});

test('a code is easy to read out', () => {
  expect(formatCode('ABCD2345')).toBe('ABCD-2345');
});

test('a pet in one line', () => {
  expect(describePet(rex, '2026-12-22')).toBe('Dog');
  const known = { ...rex, breed: 'Beagle', birthDate: '2022-03-01', birthDateEstimated: true };
  expect(describePet(known, '2026-12-22')).toBe('Dog · Beagle · about 4 years');
});
