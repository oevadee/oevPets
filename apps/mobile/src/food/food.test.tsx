import { CloudError, newPet, withFed, withFeedings, type Feeding, type FeedingWrite, type Food, type Household, type Pet, type Plan } from '@oevpets/core';
import { DataProvider } from '@oevpets/data';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';
import { ThemeProvider } from 'oev-design-system/native';
import type { ReactElement } from 'react';
import { Alert } from 'react-native';

import FoodScreen from '@/app/(app)/(tabs)/food';
import TodayScreen from '@/app/(app)/(tabs)/(today)';
import EditFeedingScreen from '@/app/(app)/feedings/[id]';
import NewFeedingScreen from '@/app/(app)/feedings/new';
import FoodDetailsScreen from '@/app/(app)/food/[id]';

import { Meals } from './Meals';

const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
let mockParams: Record<string, string> = {};
const mockFoods = { list: jest.fn(), plans: jest.fn(), feedings: jest.fn(), send: jest.fn(), addStock: jest.fn(), addPlan: jest.fn(), archivePlan: jest.fn() };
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
  createFoods: () => mockFoods,
  createMeds: () => ({ medicines: async () => [], schedules: async () => [], doses: async () => [] }),
  createItems: () => ({ list: async () => [], washes: async () => [], fitChecks: async () => [] }),
}));

const ana = { userId: 'u1', username: 'ana', displayName: 'Ana', pictureUrl: null, role: 'owner' } as const;
const home: Household = { id: 'h1', name: 'Home', timeZone: 'Europe/Warsaw', people: [ana] };
const pet = (id: string, name: string): Pet => ({ ...newPet(id, 'h1'), name, photoPath: null });
const kibble: Food = { id: 'f1', householdId: 'h1', name: 'Kibble', isTreat: false, left: 2000 };
const plan = (petId: string, grams: number): Plan => ({ id: `plan-${petId}`, householdId: 'h1', petId, foodId: 'f1', at: '08:00', grams });

const offline = () => Promise.reject(new CloudError('save the feeding', { message: 'Network request failed', code: '' }));

/** What has arrived. Like the database, it takes the same feeding only once and counts the stock. */
let server: { feedings: Feeding[]; foods: Food[] };
const arrive = async (write: FeedingWrite) => {
  server = { feedings: withFeedings(server.feedings, [write]), foods: withFed(server.foods, server.feedings, [write]) };
};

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
  server = { feedings: [], foods: [kibble] };
  mockHouseholds.list.mockResolvedValue([home]);
  mockPets.list.mockResolvedValue([pet('luna', 'Luna'), pet('rex', 'Rex')]);
  mockFoods.plans.mockResolvedValue([plan('rex', 120), plan('luna', 80)]);
  mockFoods.list.mockImplementation(async () => server.foods);
  mockFoods.feedings.mockImplementation(async () => server.feedings);
  mockFoods.send.mockImplementation(arrive);
});
afterEach(() => {
  jest.useRealTimers();
  for (const cache of caches) cache.clear();
});

test('one tap feeds a meal as planned', async () => {
  await open(<TodayScreen />);
  await press('Feed Rex 120 g of Kibble, 08:00');
  expect(await screen.findByRole('button', { name: /^Fed 120 g at/ })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Feed Rex/ })).toBeNull();
  expect(screen.getByRole('button', { name: /^Feed Luna/ })).toBeTruthy();
  await waitFor(() => expect(server.feedings).toHaveLength(1));
  expect(server.feedings[0]).toMatchObject({ petId: 'rex', foodId: 'f1', grams: 120, fedBy: 'u1', plan: { id: 'plan-rex' } });
});

test('feeding without a connection lowers the stock at once, and only once', async () => {
  jest.useFakeTimers();
  await open(<TodayScreen />);
  await screen.findByRole('button', { name: /^Feed Rex/ });
  await act(async () => jest.advanceTimersByTime(1500)); // Now it is all on the phone.
  await screen.unmount();

  for (const load of [mockFoods.list, mockFoods.plans, mockFoods.feedings, mockPets.list, mockHouseholds.list]) load.mockImplementation(offline);
  mockFoods.send.mockImplementation(offline);
  await open(<TodayScreen />);
  await press(/^Feed Rex/);
  await press(/^Feed Luna/);
  expect(await screen.findAllByRole('button', { name: /not sent yet$/ })).toHaveLength(2);
  await screen.unmount();

  await open(<FoodScreen />);
  expect(await screen.findByText(/^1\.8 kg left, until about/)).toBeTruthy();
  expect(screen.getAllByText('On this phone, waiting to be sent')).toHaveLength(2);

  mockFoods.list.mockImplementation(async () => server.foods);
  mockFoods.feedings.mockImplementation(async () => server.feedings);
  mockFoods.send.mockImplementation(arrive);
  await act(async () => jest.advanceTimersByTime(30_000));
  await waitFor(() => expect(screen.queryByText('On this phone, waiting to be sent')).toBeNull());
  expect(server.foods[0]!.left).toBe(1800);
  expect(screen.getByText(/^1\.8 kg left/)).toBeTruthy();
});

test('the grams can be corrected', async () => {
  await arrive({ type: 'add', feeding: { id: 'fed1', householdId: 'h1', petId: 'rex', foodId: 'f1', grams: 120, fedAt: new Date().toISOString(), fedBy: 'u1', plan: null } });
  mockParams = { id: 'fed1' };
  await open(<EditFeedingScreen />);
  await type('Grams', '90');
  await press('Save');
  await waitFor(() => expect(server.foods[0]!.left).toBe(1910));
  expect(mockRouter.back).toHaveBeenCalled();
});

test('a treat needs a pet, a food and grams', async () => {
  await open(<NewFeedingScreen />);
  await press('Add');
  for (const problem of ['Choose who ate.', 'Choose what it was.', 'Enter whole grams, up to 10000.']) expect(screen.getByText(problem)).toBeTruthy();
  expect(mockFoods.send).not.toHaveBeenCalled();
  await press('Luna');
  await press('Kibble');
  await type('Grams', '5');
  await press('Add');
  await waitFor(() => expect(server.feedings[0]).toMatchObject({ petId: 'luna', grams: 5, plan: null }));
});

test('a pack and a meal are entered', async () => {
  mockParams = { id: 'f1' };
  await open(<FoodDetailsScreen />);
  await type('Grams in the pack', '3000');
  await press('Add pack');
  await waitFor(() => expect(mockFoods.addStock).toHaveBeenCalledWith(kibble, expect.objectContaining({ kind: 'pack', grams: 3000 })));
  await screen.unmount();

  await open(<Meals pet={pet('rex', 'Rex')} />);
  await type('Grams', '60');
  await press('Add meal');
  await waitFor(() => expect(mockFoods.addPlan).toHaveBeenCalledWith(expect.objectContaining({ petId: 'rex', foodId: 'f1', at: '08:00', grams: 60 })));
});

test('says so when only the history cannot be loaded', async () => {
  mockFoods.feedings.mockRejectedValue(new Error('No connection.'));
  await open(<FoodScreen />);
  expect(await screen.findByText('No connection.')).toBeTruthy();
  expect(screen.getByText('Kibble')).toBeTruthy();
  mockFoods.feedings.mockImplementation(async () => server.feedings);
  await arrive({ type: 'add', feeding: { id: 'fed1', householdId: 'h1', petId: 'rex', foodId: 'f1', grams: 120, fedAt: new Date().toISOString(), fedBy: 'u1', plan: null } });
  await press('Try again');
  expect(await screen.findByText('Last two weeks')).toBeTruthy();
});

test('a food starts with what is left of it', async () => {
  mockFoods.list.mockResolvedValue([{ ...kibble, isTreat: true }]);
  mockFoods.plans.mockResolvedValue([]);
  mockParams = { id: 'f1' };
  await open(<FoodDetailsScreen />);
  expect(await screen.findByRole('header', { name: 'Kibble' })).toBeTruthy();
  expect(screen.getByText('Treat · 2 kg left')).toBeTruthy();
});

test('a meal is removed only after a question', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await open(<Meals pet={pet('rex', 'Rex')} />);
  await press('Remove Kibble, 08:00 · 120 g');
  expect(alert.mock.lastCall![0]).toBe('Remove Kibble at 08:00?');
  expect(mockFoods.archivePlan).not.toHaveBeenCalled();
  await act(async () => alert.mock.lastCall![2]!.at(-1)!.onPress!());
  expect(mockFoods.archivePlan).toHaveBeenCalledWith('plan-rex');
});

test('a feeding that the server refuses comes first, also when the food cannot be loaded', async () => {
  mockFoods.send.mockRejectedValue(new CloudError('save the feeding', { message: 'no', code: '23503' }));
  await open(<TodayScreen />);
  await press(/^Feed Rex/);
  await waitFor(() => expect(mockFoods.send).toHaveBeenCalled());
  await screen.unmount();
  for (const cache of caches) cache.clear();
  mockFoods.list.mockRejectedValue(new Error('No connection.'));
  await open(<FoodScreen />);
  await screen.findByText('No connection.');
  // The title of the tab is in its header, see Tab.test.tsx.
  expect(screen.getAllByRole('header').map(({ props }) => props.children)).toEqual(['Not saved', 'Could not load this']);
});
