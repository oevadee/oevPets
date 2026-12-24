import { client } from '@/session/client';

import { themeSync } from './storage';

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {} } }));
jest.mock('@/session/client', () => ({ client: { rpc: jest.fn() } }));

test('a theme that cannot be exchanged is logged, without who it is of', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.mocked(client.rpc).mockResolvedValue({ data: null, error: { code: 'XX000', message: 'ana@example.com' } } as never);
  themeSync.setUser('user-of-ana');
  await themeSync.refresh();
  expect(warn).toHaveBeenCalled();
  const logged = JSON.stringify(warn.mock.calls);
  expect(logged).toContain('XX000');
  expect(logged).not.toMatch(/ana/);
});
