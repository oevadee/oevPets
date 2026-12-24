import type { Household } from '@oevpets/core';
import { DataProvider } from '@oevpets/data';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from 'oev-design-system/native';
import type { ComponentType } from 'react';

import FoodScreen from '@/app/(app)/(tabs)/food';
import TodayScreen from '@/app/(app)/(tabs)/index';
import PetsScreen from '@/app/(app)/(tabs)/pets';
import ThingsScreen from '@/app/(app)/(tabs)/things';
import WalksScreen from '@/app/(app)/(tabs)/walks';

const mockRouter = { push: jest.fn() };
const mockHouseholds = { list: jest.fn() };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('@oevpets/core', () => ({
  ...jest.requireActual('@oevpets/core'),
  createPets: () => ({ list: async () => [] }),
  createHouseholds: () => mockHouseholds,
}));

const ana = { userId: 'u1', username: 'ana', displayName: 'Ana' };

let cache: QueryClient;
function Cache() {
  cache = useQueryClient();
  return null;
}
const show = (Tab: ComponentType) =>
  render(
    <ThemeProvider>
      <DataProvider client={null as never} profile={ana} newId={() => 'new-id'}>
        <Cache />
        <Tab />
      </DataProvider>
    </ThemeProvider>,
  );

// It keeps data for minutes, and Jest would wait for that.
afterEach(() => cache.clear());
beforeEach(() => jest.clearAllMocks());

const tabs: [string, ComponentType][] = [
  ['Today', TodayScreen], ['Walks', WalksScreen], ['Food', FoodScreen], ['Pets', PetsScreen], ['Things', ThingsScreen],
];
const states: [string, () => Promise<Household[]>, () => Promise<unknown>][] = [
  ['while loading', () => new Promise(() => {}), () => screen.findByLabelText('Loading')],
  ['after a failure', () => Promise.reject(new Error('No connection.')), () => screen.findByText('No connection.')],
  ['without a household', async () => [], () => screen.findByRole('button', { name: 'Create household' })],
];

describe.each(tabs)('%s', (title, Tab) => {
  test.each(states)('has its title and Settings %s', async (_, load, shown) => {
    mockHouseholds.list.mockImplementation(load);
    await show(Tab);
    await shown();
    expect(screen.getByRole('header', { name: title })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/settings');
    expect(screen.queryAllByRole('button', { name: 'Friends' })).toHaveLength(title === 'Today' ? 1 : 0);
  });
});
