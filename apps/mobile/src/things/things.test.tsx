import { CloudError, newItem, newPet, readItem, withWashes, type Household, type Item, type ItemFields, type Pet, type Wash, type WashWrite } from '@oevpets/core';
import { DataProvider } from '@oevpets/data';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';
import { ThemeProvider } from 'oev-design-system/native';
import type { ReactElement } from 'react';

import TodayScreen from '@/app/(app)/(tabs)/(today)';
import ThingsScreen from '@/app/(app)/(tabs)/things';
import ThingScreen from '@/app/(app)/things/[id]';
import NewThingScreen from '@/app/(app)/things/new';
import WashScreen from '@/app/(app)/things/wash';

const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
let mockParams: Record<string, string> = {};
const mockItems = { list: jest.fn(), save: jest.fn(), washes: jest.fn(), send: jest.fn(), fitChecks: jest.fn(), checkFit: jest.fn(), retire: jest.fn() };
const mockPets = { list: jest.fn() };
const mockHouseholds = { list: jest.fn() };

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter, usePreventRemove: () => () => {},
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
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
jest.mock('@oevpets/core', () => ({
  ...jest.requireActual('@oevpets/core'),
  createPets: () => mockPets,
  createHouseholds: () => mockHouseholds,
  createWalks: () => ({ list: async () => [] }),
  createFoods: () => ({ list: async () => [], plans: async () => [], feedings: async () => [] }),
  createMeds: () => ({ medicines: async () => [], schedules: async () => [], doses: async () => [] }),
  createItems: () => mockItems,
}));

const ana = { userId: 'u1', username: 'ana', displayName: 'Ana', pictureUrl: null, role: 'owner' } as const;
const home: Household = { id: 'h1', name: 'Home', timeZone: 'Europe/Warsaw', people: [ana] };
const pet = (id: string, name: string): Pet => ({ ...newPet(id, 'h1'), name, photoPath: null });
/** Added two months ago, so that it is due. */
function item(id: string, change: Partial<ItemFields>): Item {
  const added = new Date(Date.now() - 60 * 86_400_000);
  const read = readItem({ ...newItem({ id, householdId: 'h1', kind: 'toy', petIds: ['rex'] }, added), name: id, ...change });
  if ('errors' in read) throw new Error(JSON.stringify(read.errors));
  return read.item;
}

/** What has arrived. */
let server: Wash[];
const arrive = async (write: WashWrite) => void (server = withWashes(server, [write]));
const offline = () => Promise.reject(new CloudError('save the wash', { message: 'Network request failed', code: '' }));

/** They keep data for minutes, and Jest would wait for that. */
const caches = new Set<QueryClient>();
function Cache() {
  caches.add(useQueryClient());
  return null;
}
let ids = 0;

/** Opens the app on a screen. What is on the phone is still there from before. */
const open = (what: ReactElement) =>
  render(
    <ThemeProvider>
      <DataProvider client={null as never} profile={ana} newId={() => `new${++ids}`} storage={Storage}>
        <Cache />
        {what}
      </DataProvider>
    </ThemeProvider>,
  );
const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));
const type = async (label: string, text: string) => fireEvent.changeText(await screen.findByLabelText(label), text);

beforeEach(() => {
  jest.clearAllMocks();
  void Storage.clear();
  mockParams = {};
  server = [];
  mockHouseholds.list.mockResolvedValue([home]);
  mockPets.list.mockResolvedValue([pet('luna', 'Luna'), pet('rex', 'Rex')]);
  mockItems.list.mockResolvedValue([
    item('Ball', {}), item('Rope', {}), item('Blanket', { kind: 'bedding', washDays: '' }),
    item('Collar', { kind: 'gear', gearType: 'collar', washDays: '', fitDays: '30' }),
  ]);
  mockItems.washes.mockImplementation(async () => server);
  mockItems.send.mockImplementation(arrive);
  mockItems.fitChecks.mockResolvedValue([]);
  mockItems.save.mockResolvedValue(undefined);
  mockItems.checkFit.mockResolvedValue(undefined);
});
afterEach(() => {
  jest.useRealTimers();
  for (const cache of caches) cache.clear();
});

test('Today marks everything that is due as washed with one tap', async () => {
  await open(<TodayScreen />);
  expect(await screen.findByRole('button', { name: 'Ball was washed today' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Blanket was washed today' })).toBeNull();
  expect(screen.getByRole('button', { name: /^Collar, Rex, / })).toBeTruthy();
  await press('All 2 washed today');
  await waitFor(() => expect(screen.queryByText('To wash')).toBeNull());
  await waitFor(() => expect(server).toMatchObject([{ itemIds: ['Ball', 'Rope'], washedBy: 'u1' }]));
});

test('a wash starts with what is due, and waits for a connection', async () => {
  mockItems.send.mockImplementation(offline);
  await open(<WashScreen />);
  await press('Blanket');
  await press('Rope');
  await press('Log 2 as washed');
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  await screen.unmount();

  mockParams = { id: 'Ball' };
  await open(<ThingScreen />);
  expect(await screen.findByText(/ · not sent yet$/)).toBeTruthy();
  await screen.unmount();

  jest.useFakeTimers();
  mockItems.send.mockImplementation(arrive);
  await open(<ThingsScreen />);
  await act(async () => jest.advanceTimersByTime(30_000));
  await waitFor(() => expect(server[0]?.itemIds).toEqual(['Ball', 'Blanket']));
});

test('a wash that the server refuses is shown', async () => {
  mockItems.send.mockRejectedValue(new CloudError('save the wash', { message: 'no', code: '23503' }));
  await open(<TodayScreen />);
  await press('Ball was washed today');
  await screen.unmount();
  await open(<ThingsScreen />);
  expect(await screen.findByText('Wash not saved')).toBeTruthy();
  await press('Remove from this phone');
  await waitFor(() => expect(screen.queryByText('Wash not saved')).toBeNull());
});

test('a cat is offered a breakaway collar, with monthly checks', async () => {
  mockPets.list.mockResolvedValue([{ ...pet('tom', 'Tom'), species: 'cat' }]);
  await open(<NewThingScreen />);
  await press('Add');
  expect(screen.getByText('Enter a name of up to 60 characters.')).toBeTruthy();
  await fireEvent.press(await screen.findByLabelText('Gear'));
  expect(screen.queryByRole('button', { name: 'Collar' })).toBeNull();
  await press('Breakaway collar');
  await type('Name', 'Red one');
  await press('Add');
  await waitFor(() => expect(mockItems.save).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'Red one', gearType: 'breakaway-collar', washDays: null, fitDays: 30, petIds: ['tom'] }), true));
});

test('a collar is checked on the dog that wears it', async () => {
  mockParams = { id: 'Collar' };
  await open(<ThingScreen />);
  expect(await screen.findByText(/two fingers under the collar/)).toBeTruthy();
  expect(screen.getByText('Check it today')).toBeTruthy();
  await press('Too tight on Rex');
  await waitFor(() => expect(mockItems.checkFit).toHaveBeenCalledWith(expect.objectContaining({ itemId: 'Collar', petId: 'rex', result: 'tight' })));
});

test('washes that cannot be loaded are not taken for none', async () => {
  mockItems.washes.mockRejectedValue(new Error('No connection.'));
  mockParams = { id: 'Ball' };
  await open(<ThingScreen />);
  await screen.findByText('No connection.');
  expect(screen.queryByText(/No wash logged/)).toBeNull();
  mockItems.washes.mockResolvedValue([]);
  await press('Try again');
  expect(await screen.findByText(/No wash logged/)).toBeTruthy();
  await screen.unmount();

  mockParams = {};
  const items = await mockItems.list();
  mockItems.list.mockRejectedValue(new Error('No connection.'));
  for (const cache of caches) cache.clear();
  void Storage.clear();
  await open(<WashScreen />);
  await screen.findByText('No connection.');
  mockItems.list.mockResolvedValue(items);
  await press('Try again');
  expect(await screen.findByRole('button', { name: 'Log 2 as washed' })).toBeTruthy();
});
