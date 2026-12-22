import { expect, test } from 'vitest';

import { checkEmail, checkPassword } from './credentials';
import { checkDisplayName, checkUsername } from './profile';

test.each(['ana', ' Ana ', 'ana_k.2', 'a'.repeat(20)])('%j is a good username', (name) => {
  expect(checkUsername(name)).toBeNull();
});

test.each(['', 'ab', 'a'.repeat(21), 'ana k', 'ana!', 'zoë'])('%j is not a good username', (name) => {
  expect(checkUsername(name)).toMatch(/3 to 20/);
});

test('a name has 1 to 40 characters, and an emoji is one', () => {
  expect(checkDisplayName('🐕'.repeat(40))).toBeNull();
  expect(checkDisplayName('🐕'.repeat(41))).not.toBeNull();
  expect(checkDisplayName('   ')).not.toBeNull();
});

test('typing mistakes in the email and short passwords', () => {
  expect(checkEmail(' ana@example.com ')).toBeNull();
  expect(checkEmail('ana@example')).not.toBeNull();
  expect(checkPassword('1234567')).not.toBeNull();
  expect(checkPassword('12345678')).toBeNull();
});
