import { newPet, type Friend, type FriendPet, type Pet, type Post } from '@oevpets/core';
import { DataProvider } from '@oevpets/data';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from 'oev-design-system/native';
import { accentThemes } from 'oev-design-system/tokens';
import type { ReactElement } from 'react';
import { Alert } from 'react-native';

import FriendsScreen from '@/app/(app)/friends';
import FriendScreen from '@/app/(app)/friends/[id]';
import ShareScreen from '@/app/(app)/friends/share';
import { choosePhoto } from '@/photo/choosePhoto';

const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
const mockFriends = {
  list: jest.fn(), pets: jest.fn(), shown: jest.fn(), show: jest.fn(), request: jest.fn(), accept: jest.fn(), remove: jest.fn(),
  block: jest.fn(), unblock: jest.fn(),
};
const mockPets = { list: jest.fn() };
const mockPosts = {
  feed: jest.fn(), sharedWalks: async () => [], share: jest.fn(), remove: jest.fn(), setHeart: jest.fn(), comments: jest.fn(), addComment: jest.fn(),
  deleteComment: jest.fn(), report: jest.fn(), photoUrl: jest.fn(),
};
let mockParams: Record<string, string>;

jest.mock('@/photo/choosePhoto', () => ({ choosePhoto: jest.fn() }));
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, usePreventRemove: () => () => {}, useLocalSearchParams: () => mockParams }));
jest.mock('@oevpets/core', () => ({
  ...jest.requireActual('@oevpets/core'),
  createFriends: () => mockFriends,
  createPets: () => mockPets,
  createPosts: () => mockPosts,
}));

const ana = { userId: 'ana', username: 'ana', displayName: 'Ana', pictureUrl: null };
const ben: Friend = { userId: 'ben', username: 'ben', displayName: 'Ben', pictureUrl: null, state: 'friend' };
const rex: Pet = { ...newPet('rex', 'h1'), name: 'Rex', photoPath: null };
const tom: FriendPet = { friendId: 'ben', id: 'tom', name: 'Tom', species: 'cat', breed: '', photoPath: null };

const walk: Post = {
  id: 'post', userId: 'ben', username: 'ben', displayName: 'Ben', pictureUrl: null, createdAt: '2026-12-22T10:00:00Z', body: 'Snow!', photoPath: null,
  walk: { day: '2026-12-22', minutes: 45, distance: 2500, petNames: ['Tom'] }, hearts: 0, hearted: false, comments: 0,
};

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
  mockParams = { id: 'ben' };
  mockPosts.feed.mockResolvedValue([walk]);
  mockPosts.comments.mockResolvedValue([]);
  mockFriends.list.mockResolvedValue([ben]);
  mockFriends.pets.mockResolvedValue([tom]);
  mockFriends.shown.mockResolvedValue([]);
  mockPets.list.mockResolvedValue([rex]);
});

test('asks somebody by username, and says when there is nobody', async () => {
  mockFriends.list.mockResolvedValue([]);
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
  // With a first friend the screen turns to the posts. Until then, People is already chosen and a press does nothing.
  await screen.findByRole('radio', { name: 'Posts', checked: true });
  await fireEvent.press(await screen.findByRole('radio', { name: 'People' }));
  expect(await screen.findByRole('button', { name: 'Ben, @ben · Tom' })).toBeTruthy();
  expect(mockFriends.accept).toHaveBeenCalledWith('ben');
});

test('no pet is shown until somebody turns it on', async () => {
  mockFriends.list.mockResolvedValue([]);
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

test('shows what a friend shared, with a heart at once', async () => {
  await show(<FriendsScreen />);
  expect(await screen.findByText(/Tom · 45 min · 2.5 km/)).toBeTruthy();
  mockPosts.setHeart.mockReturnValue(new Promise(() => {}));
  await press('Give a heart, 0');
  expect(await screen.findByRole('button', { name: 'Take back your heart, 1' })).toBeTruthy();
  expect(mockPosts.setHeart).toHaveBeenCalledWith('post', true);
});

test('a comment is sent, and a post is reported with a reason', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await show(<FriendsScreen />);
  await press('Show comments, 0');
  await fireEvent.changeText(await screen.findByLabelText('Your comment'), 'Good cat');
  await press('Send');
  await waitFor(() => expect(mockPosts.addComment).toHaveBeenCalledWith('new-id', 'post', 'Good cat'));
  mockPosts.feed.mockResolvedValue([]);
  await press('Report');
  await act(async () => alert.mock.lastCall![2]!.find(({ text }) => text === 'It is spam')!.onPress!());
  expect(await screen.findByText(/Nothing shared yet/)).toBeTruthy();
  expect(mockPosts.report).toHaveBeenCalledWith('post', null, 'spam');
});

test('a photo is shared only once there is one', async () => {
  mockParams = {};
  await show(<ShareScreen />);
  await press('Share');
  expect(await screen.findByText('Choose a photo.')).toBeTruthy();
  const jpeg = new ArrayBuffer(3);
  jest.mocked(choosePhoto).mockResolvedValueOnce({ jpeg, preview: 'data:image/jpeg;base64,AAA' });
  await press('Add photo');
  expect(await screen.findByLabelText('The photo that you chose')).toBeTruthy();
  await press('Share');
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  expect(mockPosts.share).toHaveBeenCalledWith('ana', { id: 'new-id', jpeg, body: '', walkId: null });
});

test('one button at most stands out', async () => {
  const filled = () => screen.getAllByRole('button')
    .filter(({ props }) => JSON.stringify(props.style).includes(`"backgroundColor":"${accentThemes.ultraviolet.dark.accent}"`))
    .map(({ props }) => props.accessibilityLabel);
  const asks = (id: string): Friend => ({ userId: id, username: id, displayName: id, pictureUrl: null, state: 'received' });

  await show(<FriendsScreen />);
  await screen.findByText(/Tom · 45 min/);
  expect(filled()).toEqual(['Share a photo']);

  mockFriends.list.mockResolvedValue([ben, asks('Cleo')]);
  await act(async () => cache.invalidateQueries());
  await screen.findByRole('button', { name: 'Accept Cleo' });
  expect(filled()).toEqual(['Accept Cleo']);

  mockFriends.list.mockResolvedValue([ben, asks('Cleo'), asks('Dan')]);
  await act(async () => cache.invalidateQueries());
  await screen.findByRole('button', { name: 'Accept Dan' });
  expect(filled()).toEqual([]);
});

test('says that a friend shows no pets only once that is known', async () => {
  mockFriends.pets.mockRejectedValue(new Error('No connection.'));
  await show(<FriendsScreen />);
  await fireEvent.press(await screen.findByRole('radio', { name: 'People' }));
  await screen.findByText('No connection.');
  expect(screen.getByRole('button', { name: 'Ben, @ben' })).toBeTruthy();
  mockFriends.pets.mockResolvedValue([]);
  await press('Try again');
  expect(await screen.findByRole('button', { name: 'Ben, @ben · Shows no pets' })).toBeTruthy();
});

test('a comment is deleted only after a question', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockPosts.comments.mockResolvedValue([{ id: 'c1', userId: 'ana', username: 'ana', displayName: 'Ana', pictureUrl: null, body: 'Hi', createdAt: '2026-12-22T11:00:00Z' }]);
  await show(<FriendsScreen />);
  await press('Show comments, 0');
  await press('Delete the comment from you');
  expect(alert.mock.lastCall![0]).toBe('Delete your comment?');
  expect(mockPosts.deleteComment).not.toHaveBeenCalled();
  await act(async () => alert.mock.lastCall![2]!.at(-1)!.onPress!());
  expect(mockPosts.deleteComment).toHaveBeenCalledWith('c1');
});

test('people show the picture that they have in every app', async () => {
  const pictureUrl = 'https://example.com/ben.jpg';
  mockFriends.list.mockResolvedValue([{ ...ben, pictureUrl }]);
  mockPosts.feed.mockResolvedValue([{ ...walk, pictureUrl, comments: 1 }]);
  mockPosts.comments.mockResolvedValue([{ ...walk, id: 'c1', body: 'Hi', pictureUrl }]);
  const pictures = () => JSON.stringify(screen.toJSON()).split(pictureUrl).length - 1;
  await show(<FriendsScreen />);
  await press('Show comments, 1');
  await screen.findByText('Hi');
  expect(pictures()).toBe(2);
  await fireEvent.press(screen.getByRole('radio', { name: 'People' }));
  await screen.findByRole('button', { name: 'Ben, @ben · Tom' });
  expect(pictures()).toBe(1);
});
