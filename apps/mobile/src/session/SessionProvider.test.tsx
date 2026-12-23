import { act, render, screen, waitFor } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';
import { Text } from 'react-native';

import { themeSync } from '@/theme/storage';

import { account, client } from './client';
import { SessionProvider, useSession } from './SessionProvider';

jest.mock('expo-sqlite/kv-store', () => {
  const saved = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItemSync: (key: string) => saved.get(key) ?? null,
      setItemSync: (key: string, value: string) => void saved.set(key, value),
      clear: () => saved.clear(),
    },
  };
});
jest.mock('./client', () => ({
  account: { profile: jest.fn() },
  client: {
    rpc: jest.fn(async () => ({ data: null, error: { code: '' } })),
    auth: { onAuthStateChange: jest.fn(), startAutoRefresh: jest.fn(), stopAutoRefresh: jest.fn() },
  },
}));

const profile = { userId: 'u1', username: 'ana', displayName: 'Ana' };
const load = jest.mocked(account.profile);
let change: (event: string, session: { user: { id: string } } | null) => void;

function Status() {
  const session = useSession();
  return <Text>{session.status === 'ready' ? session.profile.displayName : session.status}</Text>;
}

async function start(userId: string | null) {
  await render(<SessionProvider><Status /></SessionProvider>);
  await act(async () => change('INITIAL_SESSION', userId ? { user: { id: userId } } : null));
}

beforeEach(() => {
  void Storage.clear();
  load.mockReset();
  jest.mocked(client.auth.onAuthStateChange).mockImplementation((listener) => {
    change = listener as typeof change;
    return { data: { subscription: { unsubscribe: jest.fn() } } } as never;
  });
});

test('nobody is signed in', async () => {
  await start(null);
  expect(screen.getByText('signed-out')).toBeTruthy();
});

test('a new account has no profile yet', async () => {
  load.mockResolvedValue(null);
  await start('u1');
  await waitFor(() => expect(screen.getByText('needs-profile')).toBeTruthy());
});

test('without a connection it opens with the saved profile, never on the welcome screen', async () => {
  load.mockResolvedValueOnce(profile);
  await start('u1');
  await waitFor(() => expect(screen.getByText('Ana')).toBeTruthy());

  load.mockRejectedValue(new Error('offline'));
  await screen.unmount();
  await start('u1');
  expect(screen.getByText('Ana')).toBeTruthy();
});

test('without a connection or a saved profile it says so', async () => {
  load.mockRejectedValue(new Error('offline'));
  await start('u1');
  await waitFor(() => expect(screen.getByText('unknown')).toBeTruthy());
});

test('the theme of the account comes along', async () => {
  load.mockResolvedValue(profile);
  jest.mocked(client.rpc).mockResolvedValueOnce({ data: { accentTheme: 'cobalt', preference: 'light' }, error: null } as never);
  await start('u2');
  await waitFor(() => expect(themeSync.read()).toEqual({ accentTheme: 'cobalt', preference: 'light' }));
});

test('signing out hides the profile', async () => {
  load.mockResolvedValue(profile);
  await start('u1');
  await act(async () => change('SIGNED_OUT', null));
  expect(screen.getByText('signed-out')).toBeTruthy();
});
