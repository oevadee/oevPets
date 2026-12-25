import {
  addDays, CloudError, newPet, OFFLINE_DOSE, today, VET_ADVICE, withDoses,
  type Dose, type DoseWrite, type Household, type Medicine, type Pet, type Schedule,
} from '@oevpets/core';
import { DataProvider } from '@oevpets/data';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';
import { ThemeProvider } from 'oev-design-system/native';
import type { ReactElement } from 'react';
import { Alert } from 'react-native';

import TodayScreen from '@/app/(app)/(tabs)/(today)';
import EditDoseScreen from '@/app/(app)/doses/[id]';
import NewDoseScreen from '@/app/(app)/doses/new';
import MedicineScreen from '@/app/(app)/meds/[id]/index';
import ScheduleScreen from '@/app/(app)/meds/[id]/schedule';
import NewMedicineScreen from '@/app/(app)/meds/new';
import { Reminders } from '@/reminders/Reminders';

const { phone } = jest.requireMock('expo-notifications');
const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
let mockParams: Record<string, string> = {};
const mockMeds = {
  medicines: jest.fn(), schedules: jest.fn(), doses: jest.fn(), record: jest.fn(), send: jest.fn(), add: jest.fn(),
  changeSchedule: jest.fn(), endSchedule: jest.fn(),
};
const mockPets = { list: jest.fn() };
const mockHouseholds = { list: jest.fn() };

// Named here, so that the test and the app share one.
jest.mock('expo-notifications');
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
  createMeds: () => mockMeds,
  createItems: () => ({ list: async () => [], washes: async () => [], fitChecks: async () => [] }),
}));

const ana = { userId: 'u1', username: 'ana', displayName: 'Ana', pictureUrl: null, role: 'owner' } as const;
const sam = { userId: 'u2', username: 'sam', displayName: 'Sam', pictureUrl: null, role: 'member' } as const;
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const home: Household = { id: 'h1', name: 'Home', timeZone: zone, people: [ana, sam] };
const rex: Pet = { ...newPet('rex', 'h1'), name: 'Rex', photoPath: null };
const apoquel: Medicine = { id: 'm1', householdId: 'h1', petId: 'rex', name: 'Apoquel', note: '', archived: false };

/** Half past nine in the morning, so 08:00 is late and 09:00 is due. */
const now = new Date(2026, 11, 22, 9, 30);
const day = today(now);
const schedule = (times: string[], change: Partial<Schedule> = {}): Schedule => ({
  id: 's1', householdId: 'h1', medicineId: 'm1', dose: '1 tablet', repeat: 'days', every: 1, times, startsOn: day, endsOn: null,
  createdAt: new Date(2026, 11, 21).toISOString(), ...change,
});
const dose = (id: string, change: Partial<Dose> = {}): Dose => ({
  id, householdId: 'h1', medicineId: 'm1', slot: { scheduleId: 's1', day, time: '09:00' }, dose: '1 tablet', status: 'given',
  at: new Date(2026, 11, 22, 9, 2).toISOString(), givenBy: 'u2', ...change,
});
const offline = () => Promise.reject(new CloudError('save the dose', { message: 'Network request failed', code: '' }));

/** What has arrived. Like the database, it takes a planned dose only once, except from a phone that was offline. */
let server: Dose[];
const record = async (one: Dose) => {
  const taken = server.find(({ slot }) => slot && one.slot && JSON.stringify(slot) === JSON.stringify(one.slot));
  if (!taken) server = withDoses(server, [{ type: 'add', dose: one }]);
  return taken ?? null;
};
const arrive = async (write: DoseWrite) => void (server = withDoses(server, [write]));

const caches = new Set<QueryClient>();
function Cache() {
  caches.add(useQueryClient());
  return null;
}
let ids = 0;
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
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
/** Presses a button of the alert that shows. */
const answer = (text: string) => act(async () => alert.mock.lastCall![2]!.find((button) => button.text === text)!.onPress?.());

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now });
  void Storage.clear();
  phone.reset();
  mockParams = {};
  server = [];
  mockHouseholds.list.mockResolvedValue([home]);
  mockPets.list.mockResolvedValue([rex]);
  mockMeds.medicines.mockResolvedValue([apoquel]);
  mockMeds.schedules.mockResolvedValue([schedule(['09:00', '20:00'])]);
  mockMeds.doses.mockImplementation(async () => server);
  mockMeds.record.mockImplementation(record);
  mockMeds.send.mockImplementation(arrive);
});
afterEach(() => {
  jest.useRealTimers();
  for (const cache of caches) cache.clear();
});

test('one tap gives the dose that is due, and a later one has no button yet', async () => {
  await open(<TodayScreen />);
  await press('Give Rex 1 tablet of Apoquel, 09:00');
  expect(await screen.findByRole('button', { name: /^Given at .* by Ana$/ })).toBeTruthy();
  expect(server).toMatchObject([{ slot: { scheduleId: 's1', day, time: '09:00' }, dose: '1 tablet', status: 'given', givenBy: 'u1' }]);
  expect(screen.queryByRole('button', { name: /^Give / })).toBeNull();
  expect(screen.queryByText(VET_ADVICE)).toBeNull();
  await press(/20:00 · Apoquel/);
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/doses/new', params: { medicineId: 'm1', scheduleId: 's1', day, time: '20:00' } });
});

test('a late dose is marked and sends people to their vet', async () => {
  mockMeds.schedules.mockResolvedValue([schedule(['08:00'])]);
  await open(<TodayScreen />);
  expect(await screen.findByText('Late')).toBeTruthy();
  expect(screen.getByText(VET_ADVICE)).toBeTruthy();
});

test('when somebody else gave it, nothing is logged and it says who', async () => {
  await open(<TodayScreen />);
  await screen.findByRole('button', { name: /^Give Rex/ });
  server = [dose('sams')];
  await press(/^Give Rex/);
  await waitFor(() => expect(alert).toHaveBeenCalledWith(expect.stringMatching(/^Already given by Sam at /), expect.any(String), expect.any(Array)));
  expect(server).toHaveLength(1);
  expect(await screen.findByRole('button', { name: /^Given at .* by Sam$/ })).toBeTruthy();
});

test('without a connection it asks first, then keeps the dose, and a double one is marked', async () => {
  mockMeds.record.mockImplementation(offline);
  mockMeds.send.mockImplementation(offline);
  await open(<TodayScreen />);
  await press(/^Give Rex/);
  await waitFor(() => expect(alert).toHaveBeenCalledWith('No connection', expect.stringContaining(OFFLINE_DOSE), expect.any(Array)));
  expect(screen.getByRole('button', { name: /^Give Rex/ })).toBeTruthy();
  await answer('Log it');
  expect(await screen.findByRole('button', { name: /^Given at .* by Ana, not sent yet$/ })).toBeTruthy();

  server = [dose('sams')];
  mockMeds.send.mockImplementation(arrive);
  await act(async () => jest.advanceTimersByTime(30_000));
  expect(await screen.findAllByRole('button', { name: /Possibly given twice/ })).toHaveLength(2);
  expect(server).toHaveLength(2);
});

test('a dose that the server refuses stays until somebody removes it', async () => {
  mockMeds.record.mockImplementation(offline);
  mockMeds.send.mockRejectedValue(new CloudError('save the dose', { message: 'not in this household', code: 'P0001' }));
  await open(<TodayScreen />);
  await press(/^Give Rex/);
  await waitFor(() => expect(alert).toHaveBeenCalled());
  await answer('Log it');
  expect(await screen.findByText('Dose not saved')).toBeTruthy();
  await press('Remove from this phone');
  expect(await screen.findByRole('button', { name: /^Give Rex/ })).toBeTruthy();
});

test('no answer from the server counts as no connection', async () => {
  mockMeds.record.mockReturnValue(new Promise(() => {}));
  await open(<TodayScreen />);
  await press(/^Give Rex/);
  await act(async () => jest.advanceTimersByTime(8000));
  expect(alert).toHaveBeenCalledWith('No connection', expect.any(String), expect.any(Array));
});

test('a dose is logged as skipped, and corrected', async () => {
  mockParams = { medicineId: 'm1', scheduleId: 's1', day, time: '09:00' };
  await open(<NewDoseScreen />);
  await fireEvent.press(await screen.findByText('Skipped'));
  await press('Log');
  await waitFor(() => expect(server).toMatchObject([{ status: 'skipped', slot: { time: '09:00' } }]));
  expect(mockRouter.back).toHaveBeenCalled();
  await screen.unmount();

  mockParams = { id: server[0]!.id };
  await open(<EditDoseScreen />);
  await fireEvent.press(await screen.findByText('Given'));
  await press('Save');
  await waitFor(() => expect(server).toMatchObject([{ status: 'given' }]));
});

test('a medicine is added with its first schedule', async () => {
  mockParams = { petId: 'rex' };
  await open(<NewMedicineScreen />);
  await press('Add medicine');
  expect(screen.getByText('Enter a name of up to 60 characters.')).toBeTruthy();
  expect(screen.getByText('Enter the dose, in up to 100 characters.')).toBeTruthy();
  await type('Name', 'Bravecto');
  await type('Dose', '1 chew');
  await fireEvent.press(screen.getByText('Weeks'));
  await type('Every how many weeks', '12');
  await press('Add medicine');
  await waitFor(() => expect(mockMeds.add).toHaveBeenCalledWith(
    expect.objectContaining({ petId: 'rex', name: 'Bravecto' }),
    expect.objectContaining({ dose: '1 chew', repeat: 'weeks', every: 12, times: ['08:00'], startsOn: day, endsOn: null }),
  ));
});

test('a changed schedule begins after the doses of today', async () => {
  server = [dose('sams')];
  mockParams = { id: 'm1', old: 's1' };
  await open(<ScheduleScreen />);
  await type('Dose', '2 tablets');
  await press('Change schedule');
  await waitFor(() => expect(mockMeds.changeSchedule).toHaveBeenCalledWith('s1', expect.objectContaining({
    medicineId: 'm1', dose: '2 tablets', times: ['09:00', '20:00'], startsOn: addDays(day, 1),
  })));
});

test('reminders are asked for next to a medicine, and end when the dose is given', async () => {
  mockParams = { id: 'm1' };
  await open(<><Reminders /><MedicineScreen /><TodayScreen /></>);
  expect(phone.reminders()).toHaveLength(0);
  await press('Turn on reminders');
  await waitFor(() => expect(phone.reminders()[0]).toMatchObject({
    content: { title: 'Time for meds', body: expect.stringContaining('Rex: Apoquel, 1 tablet') }, trigger: { date: new Date(2026, 11, 22, 20) },
  }));
  expect(screen.queryByText('Turn on reminders')).toBeNull();

  await act(async () => jest.setSystemTime(new Date(2026, 11, 22, 19, 30)));
  await act(async () => jest.advanceTimersByTime(30_000));
  await press('Give Rex 1 tablet of Apoquel, 20:00');
  await waitFor(() => expect(phone.reminders()[0]).toMatchObject({ trigger: { date: new Date(2026, 11, 23, 9) } }));
});

test('a stopped medicine says whose it was', async () => {
  mockMeds.medicines.mockResolvedValue([{ ...apoquel, archived: true }]);
  mockParams = { id: 'm1' };
  await open(<MedicineScreen />);
  expect(await screen.findByText('For Rex · No longer given')).toBeTruthy();
});
