import type { Friend, Household } from '@oevpets/core';
import { DataProvider } from '@oevpets/data';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { Slot } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { ThemeProvider } from 'oev-design-system/native';

import TabsLayout from '@/app/(app)/(tabs)/_layout';
import TodayLayout from '@/app/(app)/(tabs)/(today)/_layout';
import TodayScreen from '@/app/(app)/(tabs)/(today)';
import FoodLayout from '@/app/(app)/(tabs)/food/_layout';
import FoodScreen from '@/app/(app)/(tabs)/food';
import PetsLayout from '@/app/(app)/(tabs)/pets/_layout';
import PetsScreen from '@/app/(app)/(tabs)/pets';
import ThingsLayout from '@/app/(app)/(tabs)/things/_layout';
import ThingsScreen from '@/app/(app)/(tabs)/things';
import WalksLayout from '@/app/(app)/(tabs)/walks/_layout';
import WalksScreen from '@/app/(app)/(tabs)/walks';

// The real tabs and headers. Only the data is a stand-in.

const mockHouseholds = { list: jest.fn() };
const mockFriends = { list: jest.fn(async (): Promise<Friend[]> => []) };
const ana = { userId: 'u1', username: 'ana', displayName: 'Ana', pictureUrl: null };
const mockProfile = ana;

jest.mock('@/session/SessionProvider', () => ({ useProfile: () => mockProfile }));
jest.mock('@oevpets/core', () => ({
  ...jest.requireActual('@oevpets/core'),
  createPets: () => ({ list: async () => [] }),
  createHouseholds: () => mockHouseholds,
  createFriends: () => mockFriends,
}));

let cache: QueryClient;
function Cache() {
  cache = useQueryClient();
  return null;
}
const Root = () => (
  <ThemeProvider>
    <DataProvider client={null as never} profile={ana} newId={() => 'new-id'}>
      <Cache />
      <Slot />
    </DataProvider>
  </ThemeProvider>
);
const routes = {
  _layout: Root, '(tabs)/_layout': TabsLayout,
  '(tabs)/(today)/_layout': TodayLayout, '(tabs)/(today)/index': TodayScreen,
  '(tabs)/walks/_layout': WalksLayout, '(tabs)/walks/index': WalksScreen,
  '(tabs)/food/_layout': FoodLayout, '(tabs)/food/index': FoodScreen,
  '(tabs)/pets/_layout': PetsLayout, '(tabs)/pets/index': PetsScreen,
  '(tabs)/things/_layout': ThingsLayout, '(tabs)/things/index': ThingsScreen,
  profile: () => null, 'friends/index': () => null,
};

// It keeps data for minutes, and Jest would wait for that.
afterEach(() => cache.clear());

const open = (path: string) => renderRouter(routes, { initialUrl: path });
/** All five are there at once. */
const tab = (title: string) => within(screen.container.queryAll(({ type, props }) => type === 'RNSTabsScreenIOS' && props.title === title)[0]!);

const tabs = [['Today', '/'], ['Walks', '/walks'], ['Food', '/food'], ['Pets', '/pets'], ['Things', '/things']] as const;
const states: [string, () => Promise<Household[]>, (title: string) => Promise<unknown>][] = [
  ['while loading', () => new Promise(() => {}), (title) => tab(title).findByLabelText('Loading…')],
  ['after a failure', () => Promise.reject(new Error('No connection.')), (title) => tab(title).findByText('No connection.')],
  ['without a household', async () => [], (title) => tab(title).findByRole('button', { name: 'Create household' })],
];

describe.each(tabs)('%s', (title, path) => {
  test.each(states)('has its title and the profile %s', async (_, load, shown) => {
    mockHouseholds.list.mockImplementation(load);
    await open(path);
    expect(screen).toHavePathname(path);
    await shown(title);
    const header = screen.container.queryAll(({ type, props }) => type === 'RNSScreenStackHeaderConfig' && props.title === title);
    expect(header).toHaveLength(1);
    // The header has the title, so the content does not say it again.
    expect(tab(title).queryByRole('header', { name: title })).toBeNull();
    expect(tab(title).queryByRole('button', { name: 'Settings' })).toBeNull();
    expect(tab(title).queryAllByRole('button', { name: 'Friends' })).toHaveLength(title === 'Today' ? 1 : 0);
    await fireEvent.press(tab(title).getByRole('button', { name: 'Profile' }));
    expect(screen).toHavePathname('/profile');
  });
});

test('Today opens the friends', async () => {
  mockHouseholds.list.mockResolvedValue([]);
  await open('/');
  await fireEvent.press(await screen.findByRole('button', { name: 'Friends' }));
  expect(screen).toHavePathname('/friends');
});
