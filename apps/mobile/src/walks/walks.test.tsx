import { CloudError, newPet, weekly, type Household, type Pet, type Walk, type WalkWrite } from '@oevpets/core';
import { DataProvider } from '@oevpets/data';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';
import { ThemeProvider } from 'oev-design-system/native';
import { accentThemes } from 'oev-design-system/tokens';
import type { ReactElement } from 'react';

import TodayScreen from '@/app/(app)/(tabs)/(today)';
import WalksScreen from '@/app/(app)/(tabs)/walks';
import EditWalkScreen from '@/app/(app)/walks/[id]';
import NewWalkScreen from '@/app/(app)/walks/new';

import { WeekChart } from './WeekChart';

const mockRouter = { push: jest.fn(), back: jest.fn() };
let mockParams: Record<string, string> = {};
const mockWalks = { list: jest.fn(), send: jest.fn() };
const mockPets = { list: jest.fn() };
const mockHouseholds = { list: jest.fn() };
const mockFoods = { list: async () => [], plans: async () => [], feedings: async () => [] };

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
  createWalks: () => mockWalks,
  createFoods: () => mockFoods,
  createMeds: () => ({ medicines: async () => [], schedules: async () => [], doses: async () => [] }),
  createItems: () => ({ list: async () => [], washes: async () => [], fitChecks: async () => [] }),
}));

const ana = { userId: 'u1', username: 'ana', displayName: 'Ana', pictureUrl: null, role: 'owner' } as const;
const home: Household = { id: 'h1', name: 'Home', timeZone: 'Europe/Warsaw', people: [ana] };
const rex: Pet = { ...newPet('p1', 'h1'), name: 'Rex', photoPath: null };
const luna: Pet = { ...newPet('p2', 'h1'), name: 'Luna', photoPath: null };

const offline = () => Promise.reject(new CloudError('save the walk', { message: 'Network request failed', code: '' }));
const refuse = () => Promise.reject(new CloudError('save the walk', { message: 'no', code: 'P0001' }));

/** What has arrived. Like the database, it takes the same walk only once. */
let server: Walk[];
const arrive = async ({ type, walk }: WalkWrite) => {
  if (type === 'delete' || type === 'change') server = server.filter(({ id }) => id !== walk.id);
  if (type !== 'delete' && !server.some(({ id }) => id === walk.id)) server = [walk, ...server];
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
      <DataProvider client={null as never} profile={ana} newId={() => `w${++ids}`} storage={Storage}>
        <Cache />
        {what}
      </DataProvider>
    </ThemeProvider>,
  );
const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  void Storage.clear();
  mockParams = {};
  server = [];
  mockHouseholds.list.mockResolvedValue([home]);
  mockPets.list.mockResolvedValue([rex]);
  mockWalks.list.mockImplementation(async () => server);
  mockWalks.send.mockImplementation(arrive);
});
afterEach(() => {
  jest.useRealTimers();
  for (const cache of caches) cache.clear();
});

test('the timer goes on while the app is closed, and fills in the walk', async () => {
  const start = Date.parse('2026-12-22T08:00:00Z');
  jest.useFakeTimers({ now: start });
  await open(<TodayScreen />);
  await press('Start walk');
  expect(await screen.findByText('Walking with Rex')).toBeTruthy();
  await screen.unmount();

  jest.setSystemTime(start + 65 * 60_000);
  await open(<TodayScreen />);
  expect(await screen.findByText(/^1:0[45]:\d\d$/)).toBeTruthy();
  await press('Finish walk');
  expect(mockRouter.push).toHaveBeenCalledWith('/walks/new?timer=1');
  await screen.unmount();

  mockParams = { timer: '1' };
  await open(<NewWalkScreen />);
  expect((await screen.findByLabelText('Minutes')).props.value).toBe('65');
  await press('Rex pee');
  await press('Add walk');
  await waitFor(() => expect(server).toHaveLength(1));
  expect(server[0]).toMatchObject({ startedAt: expect.stringMatching(/^2026-12-22T08:00:0/), walkerId: 'u1', pets: [{ petId: 'p1', pee: true, poop: false }] });
  await screen.unmount();

  await open(<TodayScreen />);
  expect(await screen.findByRole('button', { name: 'Start walk' })).toBeTruthy();
});

test('a walk logged without a connection survives a restart, and arrives once', async () => {
  // Opened once with a connection, so the pets are on the phone.
  jest.useFakeTimers();
  await open(<WalksScreen />);
  await screen.findByText('No walks yet.');
  await act(async () => jest.advanceTimersByTime(1500));
  await screen.unmount();

  for (const load of [mockWalks.list, mockPets.list, mockHouseholds.list]) load.mockImplementation(offline);
  mockWalks.send.mockImplementation(offline);
  await open(<NewWalkScreen />);
  await press('Add walk');
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  await screen.unmount();

  await open(<WalksScreen />);
  expect(await screen.findByText('On this phone, waiting to be sent')).toBeTruthy();
  expect(server).toHaveLength(0);

  // The connection is back, but the first answer gets lost.
  mockWalks.list.mockImplementation(async () => server);
  mockWalks.send.mockImplementationOnce(async (write: WalkWrite) => {
    await arrive(write);
    return offline();
  }).mockImplementation(arrive);
  await act(async () => jest.advanceTimersByTime(30_000));
  expect(screen.getByText('On this phone, waiting to be sent')).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(30_000));
  await waitFor(() => expect(screen.queryByText('On this phone, waiting to be sent')).toBeNull());
  expect(screen.getByText('Rex')).toBeTruthy();
  expect(server).toHaveLength(1);
});

test('a refused walk says so, and can be corrected', async () => {
  mockPets.list.mockResolvedValue([rex, luna]);
  mockWalks.send.mockImplementation(refuse);
  await open(<NewWalkScreen />);
  await press('Add walk');
  expect(screen.getByText('Choose who went for a walk.')).toBeTruthy();
  await press('Luna');
  await press('Add walk');
  await screen.unmount();

  await open(<WalksScreen />);
  expect(await screen.findByText(/The server did not accept it/)).toBeTruthy();
  await screen.unmount();

  mockWalks.send.mockImplementation(arrive);
  mockParams = { id: `w${ids}` };
  await open(<EditWalkScreen />);
  await press('Rex');
  await press('Save');
  await waitFor(() => expect(server).toHaveLength(1));
  expect(server[0]!.pets.map(({ petId }) => petId)).toEqual(['p2', 'p1']);
  expect(mockWalks.send).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'add' }));
  await screen.unmount();

  await open(<WalksScreen />);
  expect(await screen.findByText('Luna, Rex')).toBeTruthy();
  expect(screen.queryByText('Not saved')).toBeNull();
});

test('a walk can start while the rest of Today has failed, and stays the main thing to do', async () => {
  mockWalks.list.mockRejectedValue(new Error('No connection.'));
  await open(<TodayScreen />);
  await screen.findByText('No connection.');
  const isFilled = (name: string) =>
    JSON.stringify(screen.getByRole('button', { name }).props.style).includes(`"backgroundColor":"${accentThemes.ultraviolet.dark.accent}"`);
  expect(isFilled('Start walk')).toBe(true);
  expect(isFilled('Try again')).toBe(false);
});

test('the bars can be seen on a light card, where the accent itself is too pale', async () => {
  const { accent, accentText } = accentThemes.electricLime.light;
  const storage = { read: () => ({ preference: 'light', accentTheme: 'electricLime' }), write: () => {} };
  const weeks = weekly([], () => 'Europe/Warsaw', '2026-12-22').map((week) => ({ ...week, minutes: 30 }));
  await render(<ThemeProvider storage={storage}><WeekChart weeks={weeks} /></ThemeProvider>);
  const bars = screen.getAllByRole('button', { name: /^Week of/ }).map((week) => JSON.stringify(week.children.map((bar) => typeof bar !== 'string' && bar.props.style)));
  expect(bars).toHaveLength(weeks.length);
  for (const bar of bars) {
    expect(bar).toContain(`"backgroundColor":"${accentText}"`);
    expect(bar).not.toContain(`"backgroundColor":"${accent}"`);
  }
});
