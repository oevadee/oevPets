import { CloudError } from '@oevpets/core';
import { DataProvider } from '@oevpets/data';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from 'oev-design-system/native';
import type { ReactElement } from 'react';
import { ActionSheetIOS } from 'react-native';

import ProfileScreen from '@/app/(app)/profile';
import SettingsScreen from '@/app/(app)/settings';
import { choosePhoto } from '@/photo/choosePhoto';

import { account } from './client';

const mockRouter = { push: jest.fn() };
let mockProfile: { userId: string; username: string; displayName: string; pictureUrl: string | null };
const mockReload = jest.fn(async () => true);

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('@/photo/choosePhoto', () => ({ choosePhoto: jest.fn() }));
jest.mock('./client', () => ({ account: { savePicture: jest.fn(), saveProfile: jest.fn() } }));
jest.mock('./SessionProvider', () => ({
  useProfile: () => mockProfile,
  useSession: () => ({ email: 'ana@example.com', reload: mockReload }),
}));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {} } }));
jest.mock('@oevpets/core', () => ({
  ...jest.requireActual('@oevpets/core'),
  createPets: () => ({ list: async () => [{ id: 'p1' }, { id: 'p2' }] }),
  createWalks: () => ({ countOf: async () => 31 }),
  createFriends: () => ({ list: async () => [{ state: 'friend' }, { state: 'sent' }] }),
  createHouseholds: () => ({ list: async () => [] }),
}));

let cache: QueryClient;
function Cache() {
  cache = useQueryClient();
  return null;
}
const show = (what: ReactElement) =>
  render(
    <ThemeProvider>
      <DataProvider client={null as never} profile={mockProfile} newId={() => 'new-id'}>
        <Cache />
        {what}
      </DataProvider>
    </ThemeProvider>,
  );
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
/** Answers the question where the photo comes from. */
const choose = (index: number) => jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions').mockImplementation((_, answer) => answer(index));

const jpeg = new ArrayBuffer(3);

afterEach(() => cache.clear());
beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = { userId: 'u1', username: 'ana', displayName: 'Ana', pictureUrl: null };
  jest.mocked(account.savePicture).mockResolvedValue(undefined);
});

test('says who this is with three numbers, and opens Settings', async () => {
  await show(<ProfileScreen />);
  expect(screen.getByText('@ana')).toBeTruthy();
  for (const stat of ['Pets: 2', 'Walks: 31', 'Friends: 1']) expect(await screen.findByLabelText(stat)).toBeTruthy();
  await press('Settings');
  expect(mockRouter.push).toHaveBeenCalledWith('/settings');
});

test.each([[0, 'camera'], [1, 'library']] as const)('a new picture is saved for every app (%s: %s)', async (index, from) => {
  choose(index);
  jest.mocked(choosePhoto).mockResolvedValue({ jpeg, preview: '' });
  await show(<ProfileScreen />);
  await press('Add photo');
  await waitFor(() => expect(mockReload).toHaveBeenCalled());
  expect(choosePhoto).toHaveBeenCalledWith({ from, size: 512 });
  expect(account.savePicture).toHaveBeenCalledWith('u1', 'new-id', jpeg);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('cancelling changes nothing, and is not a problem', async () => {
  choose(1);
  jest.mocked(choosePhoto).mockResolvedValue(null);
  await show(<ProfileScreen />);
  await press('Add photo');
  await act(async () => {});
  expect(choosePhoto).toHaveBeenCalled();
  expect(account.savePicture).not.toHaveBeenCalled();
  expect(mockReload).not.toHaveBeenCalled();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('button', { name: 'Add photo' })).toBeEnabled();
});

test('says why a picture was not saved, and can be tried again', async () => {
  choose(1);
  const error = new CloudError('send the photo', { message: 'secret detail' } as never);
  jest.mocked(choosePhoto).mockResolvedValue({ jpeg, preview: '' });
  jest.mocked(account.savePicture).mockRejectedValueOnce(error);
  await show(<ProfileScreen />);
  await press('Add photo');
  expect(await screen.findByText(error.message)).toBeTruthy();
  expect(mockReload).not.toHaveBeenCalled();
  await press('Add photo');
  await waitFor(() => expect(mockReload).toHaveBeenCalled());
  expect(screen.queryByText(error.message)).toBeNull();
});

test('says when a picture cannot be opened', async () => {
  choose(1);
  jest.mocked(choosePhoto).mockRejectedValue(new Error('Could not decode'));
  await show(<ProfileScreen />);
  await press('Add photo');
  expect(await screen.findByText('This picture cannot be opened. Try another one.')).toBeTruthy();
});

test('the picture can be removed', async () => {
  mockProfile = { ...mockProfile, pictureUrl: 'https://example.com/p.jpg' };
  await show(<ProfileScreen />);
  await press('Remove photo');
  await waitFor(() => expect(mockReload).toHaveBeenCalled());
  expect(account.savePicture).toHaveBeenCalledWith('u1', 'new-id', null);
});

test('the name and username are changed in Settings', async () => {
  jest.mocked(account.saveProfile).mockResolvedValueOnce('taken').mockResolvedValueOnce('ok');
  await show(<SettingsScreen />);
  expect(screen.getByLabelText('Name').props.value).toBe('Ana');
  await fireEvent.changeText(screen.getByLabelText('Username'), 'anna');
  await press('Save');
  expect(await screen.findByText('Somebody already has this username.')).toBeTruthy();
  expect(mockReload).not.toHaveBeenCalled();
  await press('Save');
  expect(await screen.findByRole('button', { name: 'Saved' })).toBeTruthy();
  expect(account.saveProfile).toHaveBeenLastCalledWith('anna', 'Ana');
  expect(mockReload).toHaveBeenCalledTimes(1);
});
