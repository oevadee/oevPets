import { expect, test, vi } from 'vitest';

import type { Client } from './account';
import { createSettingsCall } from './settings';

const answering = (answer: object) => {
  const rpc = vi.fn(async () => answer);
  return { rpc, call: createSettingsCall({ rpc } as unknown as Client) };
};

test('passes on what the account has', async () => {
  const { rpc, call } = answering({ data: { accentTheme: 'cobalt', preference: null }, error: null });
  const args = { p_accent_theme: 'cobalt', p_preference: null, p_seconds_ago: 0 };
  expect(await call('save_settings', args)).toEqual({ accentTheme: 'cobalt', preference: null });
  expect(rpc).toHaveBeenCalledWith('save_settings', args);
});

test('throws without an answer, so that a change stays waiting', async () => {
  await expect(answering({ data: null, error: { code: '' } }).call('my_settings', {})).rejects.toThrow();
});
