import type { Household } from '@oevpets/core';
import { DataProvider } from '@oevpets/data';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';
import { ThemeProvider } from 'oev-design-system/native';
import type { ReactElement } from 'react';
import { AccessibilityInfo, Alert, Share } from 'react-native';

import DeleteAccountScreen from '@/app/(app)/delete-account';
import { clearReminders } from '@/reminders/notifications';
import { account } from '@/session/client';

import { DataSettings } from './DataSettings';

const mockAccountData = { export: jest.fn(), deleteAccount: jest.fn(), otherApps: jest.fn(async (): Promise<string[]> => []) };
const mockHouseholds = { list: jest.fn() };
const mockWrite = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: class {
    uri: string;
    constructor(folder: string, name: string) {
      this.uri = `${folder}/${name}`;
    }
    write = mockWrite;
  },
}));
jest.mock('expo-sqlite/kv-store', () => {
  const saved = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItemSync: (key: string) => saved.get(key) ?? null,
      setItemSync: (key: string, value: string) => void saved.set(key, value),
      getAllKeysSync: () => [...saved.keys()],
      removeItemSync: (key: string) => saved.delete(key),
    },
  };
});
jest.mock('@/reminders/notifications', () => ({ clearReminders: jest.fn(async () => {}) }));
jest.mock('@/session/client', () => ({ account: { signOut: jest.fn(async () => {}) } }));
jest.mock('@oevpets/core', () => ({
  ...jest.requireActual('@oevpets/core'),
  createAccountData: () => mockAccountData,
  createHouseholds: () => mockHouseholds,
}));

const ana = { userId: 'u1', username: 'ana', displayName: 'Ana', pictureUrl: null, role: 'owner' } as const;
const home: Household = { id: 'h1', name: 'Home', timeZone: 'Europe/Warsaw', people: [ana] };

let cache: QueryClient;
function Cache() {
  cache = useQueryClient();
  return null;
}
const show = (what: ReactElement) =>
  render(
    <ThemeProvider>
      <DataProvider client={null as never} profile={ana} newId={() => 'new-id'}>
        <Cache />
        {what}
      </DataProvider>
    </ThemeProvider>,
  );
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

// It keeps data for minutes, and Jest would wait for that.
afterEach(() => cache.clear());

beforeEach(() => {
  jest.clearAllMocks();
  mockHouseholds.list.mockResolvedValue([home]);
});

test('the export goes to the share sheet as a file', async () => {
  mockAccountData.export.mockResolvedValue('{"pets": []}');
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  await show(<DataSettings />);
  await press('Export my data');
  await waitFor(() => expect(share).toHaveBeenCalledWith({ url: expect.stringMatching(/oevpets-\d{4}-\d\d-\d\d\.json$/) }));
  expect(mockWrite).toHaveBeenCalledWith('{"pets": []}');
});

test('says what is deleted, asks, and forgets the person on this phone', async () => {
  Storage.setItemSync('cache.1.u1', 'mine');
  Storage.setItemSync('walk.u2', 'of somebody else');
  mockAccountData.deleteAccount.mockResolvedValue(undefined);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await show(<DeleteAccountScreen />);
  expect(await screen.findByText(/^Home is deleted/)).toBeTruthy();
  await press('Delete account');
  expect(mockAccountData.deleteAccount).not.toHaveBeenCalled();

  await act(async () => alert.mock.lastCall![2]!.at(-1)!.onPress!());
  await waitFor(() => expect(Storage.getAllKeysSync()).toEqual(['walk.u2']));
  expect(mockAccountData.deleteAccount).toHaveBeenCalledWith('u1', false);
  expect(clearReminders).toHaveBeenCalled();
  expect(account.signOut).toHaveBeenCalled();
});

test('stays signed in when it did not work, and VoiceOver says so', async () => {
  mockAccountData.deleteAccount.mockRejectedValue(new Error('Could not delete your account.'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {});
  await show(<DeleteAccountScreen />);
  await press('Delete account');
  await act(async () => alert.mock.lastCall![2]!.at(-1)!.onPress!());
  expect(await screen.findByText('Could not delete your account.')).toBeTruthy();
  expect(announce).toHaveBeenCalledWith('Could not delete your account.', { queue: true });
  expect(account.signOut).not.toHaveBeenCalled();
});

test('a login that oevFits uses too can stay, or go everywhere', async () => {
  mockAccountData.otherApps.mockResolvedValue(['oevFits']);
  mockAccountData.deleteAccount.mockResolvedValue(undefined);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await show(<DeleteAccountScreen />);
  expect(await screen.findByText(/Your login, name and picture stay for oevFits/)).toBeTruthy();
  await press('Delete oevFits too');
  expect(alert.mock.lastCall![1]).toMatch(/oevPets and oevFits goes/);
  await act(async () => alert.mock.lastCall![2]!.at(-1)!.onPress!());
  expect(mockAccountData.deleteAccount).toHaveBeenCalledWith('u1', true);
});
