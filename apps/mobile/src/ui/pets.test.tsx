import { newPet, type Household, type Pet } from '@oevpets/core';
import { DataProvider } from '@oevpets/data';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from 'oev-design-system/native';
import type { ReactElement } from 'react';
import { Alert } from 'react-native';

import PetsScreen from '@/app/(app)/(tabs)/pets';
import PetScreen from '@/app/(app)/pets/[id]/index';
import NewPetScreen from '@/app/(app)/pets/new';
import { choosePhoto } from '@/photo/choosePhoto';

import { HouseholdSettings } from './HouseholdSettings';

const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
const mockPets = {
  list: jest.fn(), add: jest.fn(), change: jest.fn(), archive: jest.fn(), setPhoto: jest.fn(), photoUrl: jest.fn(),
  measurements: jest.fn(), measure: jest.fn(), deleteMeasurement: jest.fn(),
};
const mockFoods = { list: async () => [], plans: async () => [], feedings: async () => [] };
const mockHouseholds = { list: jest.fn(), create: jest.fn(), invite: jest.fn(), join: jest.fn(), remove: jest.fn() };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({ id: 'p1' }) }));
jest.mock('@/photo/choosePhoto', () => ({ choosePhoto: jest.fn() }));
jest.mock('@oevpets/core', () => ({
  ...jest.requireActual('@oevpets/core'),
  createPets: () => mockPets,
  createHouseholds: () => mockHouseholds,
  createFoods: () => mockFoods,
  createMeds: () => ({ medicines: async () => [], schedules: async () => [], doses: async () => [] }),
  createItems: () => ({ list: async () => [], washes: async () => [], fitChecks: async () => [] }),
}));

const ana = { userId: 'u1', username: 'ana', displayName: 'Ana', pictureUrl: null, role: 'owner' } as const;
const ben = { userId: 'u2', username: 'ben', displayName: 'Ben', pictureUrl: null, role: 'member' } as const;
const home: Household = { id: 'h1', name: 'Home', timeZone: 'Europe/Warsaw', people: [ana, ben] };
const rex: Pet = { ...newPet('p1', 'h1'), name: 'Rex', breed: 'Beagle', photoPath: null };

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
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

// It keeps data for minutes, and Jest would wait for that.
afterEach(() => cache.clear());

beforeEach(() => {
  jest.clearAllMocks();
  mockHouseholds.list.mockResolvedValue([home]);
  mockPets.list.mockResolvedValue([rex]);
  mockPets.measurements.mockResolvedValue([]);
});

test('somebody new starts a household first', async () => {
  mockHouseholds.list.mockResolvedValue([]);
  mockPets.list.mockResolvedValue([]);
  await show(<PetsScreen />);
  await press('Create household');
  await waitFor(() => expect(mockHouseholds.create).toHaveBeenCalledWith('new-id', "Ana's home", expect.any(String)));
});

test('a code that does not work says so', async () => {
  mockHouseholds.list.mockResolvedValue([]);
  mockHouseholds.join.mockResolvedValue('bad-code');
  await show(<PetsScreen />);
  await screen.findByLabelText('Code');
  await type('Code', 'AAAA-AAAA');
  await press('Join household');
  expect(await screen.findByText(/This code does not work/)).toBeTruthy();
});

test('the list opens a pet', async () => {
  await show(<PetsScreen />);
  await press('Rex, Dog · Beagle');
  expect(mockRouter.push).toHaveBeenCalledWith('/pets/p1');
});

test('a new cat does not walk until somebody says so', async () => {
  await show(<NewPetScreen />);
  await press('Add pet');
  expect(screen.getByText('Enter a name of up to 40 characters.')).toBeTruthy();
  expect(mockPets.add).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole('radio', { name: 'Cat' }));
  await type('Name', 'Tom');
  expect(screen.getByLabelText('Goes for walks').props.value).toBe(false);
  await fireEvent(screen.getByLabelText('Goes for walks'), 'valueChange', true);
  await press('Add pet');
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  expect(mockPets.add).toHaveBeenCalledWith(expect.objectContaining({ id: 'new-id', species: 'cat', name: 'Tom', modules: { walks: true } }));
});

test('what was typed stays when saving fails', async () => {
  mockPets.add.mockRejectedValue(new Error('Could not add the pet.'));
  await show(<NewPetScreen />);
  await screen.findByLabelText('Name');
  await type('Name', 'Tom');
  await press('Add pet');
  expect(await screen.findByText('Could not add the pet.')).toBeTruthy();
  expect(screen.getByLabelText('Name').props.value).toBe('Tom');
  expect(mockRouter.back).not.toHaveBeenCalled();
});

test('a weight with a comma is saved in grams', async () => {
  await show(<PetScreen />);
  await press('Add weight');
  expect(screen.getByText('Enter a number in kg, such as 12.5.')).toBeTruthy();
  await type('Weight (kg)', '12,5');
  await press('Add weight');
  await waitFor(() => expect(mockPets.measure).toHaveBeenCalledWith('h1', expect.objectContaining({ petId: 'p1', kind: 'weight', value: 12500 })));
});

test('a chosen photo is sent, and cancelling sends nothing', async () => {
  jest.mocked(choosePhoto).mockResolvedValueOnce(null);
  await show(<PetScreen />);
  await press('Add photo');
  expect(mockPets.setPhoto).not.toHaveBeenCalled();
  const jpeg = new ArrayBuffer(3);
  jest.mocked(choosePhoto).mockResolvedValueOnce({ jpeg, preview: '' });
  await press('Add photo');
  await waitFor(() => expect(mockPets.setPhoto).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }), 'new-id', jpeg));
});

test('the only owner cannot leave, and nobody is removed without a question', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockHouseholds.remove.mockResolvedValue('last-owner');
  await show(<HouseholdSettings />);
  await press('Leave Home');
  expect(mockHouseholds.remove).not.toHaveBeenCalled();
  await act(async () => alert.mock.calls[0]![2]!.find(({ text }) => text === 'Leave')!.onPress!());
  expect(mockHouseholds.remove).toHaveBeenCalledWith('h1', 'u1');
  expect(await screen.findByText('You are the only owner, so you cannot leave.')).toBeTruthy();
});

test('only an owner can invite and remove people', async () => {
  mockHouseholds.list.mockResolvedValue([{ ...home, people: [{ ...ana, role: 'member' }, { ...ben, role: 'owner' }] }]);
  await show(<HouseholdSettings />);
  await screen.findByRole('button', { name: 'Leave Home' });
  expect(screen.queryByRole('button', { name: 'Invite somebody' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Remove Ben' })).toBeNull();
});

test('a new pet is thrown away only after a question, and the screen closes while it cannot load', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await show(<NewPetScreen />);
  await screen.findByLabelText('Name');
  await type('Name', 'Tom');
  await press('Cancel');
  expect(alert).toHaveBeenCalledWith('Discard your changes?', expect.any(String), expect.any(Array));
  expect(mockRouter.back).not.toHaveBeenCalled();
  await act(async () => cache.clear());
  await screen.unmount();

  mockPets.list.mockRejectedValue(new Error('No connection.'));
  await show(<NewPetScreen />);
  await screen.findByText('No connection.');
  await press('Close');
  expect(mockRouter.back).toHaveBeenCalled();
});

test('a measurement is deleted only after a question', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockPets.measurements.mockResolvedValue([{ id: 'w1', petId: 'p1', kind: 'weight', value: 12500, measuredOn: '2026-12-22' }]);
  await show(<PetScreen />);
  await press('Delete 12.5 kg');
  expect(alert.mock.lastCall![0]).toBe('Delete 12.5 kg?');
  expect(mockPets.deleteMeasurement).not.toHaveBeenCalled();
  await act(async () => alert.mock.lastCall![2]!.at(-1)!.onPress!());
  expect(mockPets.deleteMeasurement).toHaveBeenCalledWith('w1');
});
