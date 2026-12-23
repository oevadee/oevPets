import { newPet, type Friend, type FriendPet, type Pet } from '@oevpets/core';
import { DataProvider } from '@oevpets/data';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from 'oev-design-system/native';
import type { ReactElement } from 'react';
import { Alert } from 'react-native';

import FriendsScreen from '@/app/(app)/friends';
import FriendScreen from '@/app/(app)/friends/[id]';

const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
const mockFriends = {
  list: jest.fn(), pets: jest.fn(), shown: jest.fn(), show: jest.fn(), request: jest.fn(), accept: jest.fn(), remove: jest.fn(),
  block: jest.fn(), unblock: jest.fn(),
};
const mockPets = { list: jest.fn() };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({ id: 'ben' }) }));
jest.mock('@oevpets/core', () => ({
  ...jest.requireActual('@oevpets/core'),
  createFriends: () => mockFriends,
  createPets: () => mockPets,
}));

const ana = { userId: 'ana', username: 'ana', displayName: 'Ana' };
const ben: Friend = { userId: 'ben', username: 'ben', displayName: 'Ben', state: 'friend' };
const rex: Pet = { ...newPet('rex', 'h1'), name: 'Rex', photoPath: null };
const tom: FriendPet = { friendId: 'ben', id: 'tom', name: 'Tom', species: 'cat', breed: '', photoPath: null };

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
  mockFriends.list.mockResolvedValue([ben]);
  mockFriends.pets.mockResolvedValue([tom]);
  mockFriends.shown.mockResolvedValue([]);
  mockPets.list.mockResolvedValue([rex]);
});

test('asks somebody by username, and says when there is nobody', async () => {
  mockFriends.request.mockResolvedValueOnce('unknown').mockResolvedValueOnce('sent');
  await show(<FriendsScreen />);
  await fireEvent.changeText(await screen.findByLabelText('Their username'), 'cleo');
  await press('Send request');
  expect(await screen.findByText('There is nobody with this username.')).toBeTruthy();
  await press('Send request');
  expect(await screen.findByText('Your request is sent.')).toBeTruthy();
  expect(screen.getByLabelText('Their username').props.value).toBe('');
});

test('a request is accepted from the list', async () => {
  mockFriends.list.mockResolvedValueOnce([{ ...ben, state: 'received' }]);
  await show(<FriendsScreen />);
  await press('Accept Ben');
  expect(await screen.findByRole('button', { name: 'Ben, @ben · Tom' })).toBeTruthy();
  expect(mockFriends.accept).toHaveBeenCalledWith('ben');
});

test('no pet is shown until somebody turns it on', async () => {
  await show(<FriendsScreen />);
  const rexSwitch = await screen.findByRole('switch', { name: 'Rex' });
  expect(rexSwitch.props.value).toBe(false);
  await fireEvent(rexSwitch, 'valueChange', true);
  await waitFor(() => expect(mockFriends.show).toHaveBeenCalledWith(rex, true));
});

test('shows the pets of a friend, and asks before blocking them', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await show(<FriendScreen />);
  expect(await screen.findByText('Tom')).toBeTruthy();
  await press('Block');
  expect(mockFriends.block).not.toHaveBeenCalled();
  await act(async () => alert.mock.lastCall![2]!.at(-1)!.onPress!());
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  expect(mockFriends.block).toHaveBeenCalledWith('ben');
});
