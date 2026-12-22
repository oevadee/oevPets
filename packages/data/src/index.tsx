'use client';

import {
  createHouseholds, createPets,
  type Client, type Household, type Households, type Measurement, type Pet, type PetDraft, type Pets, type Profile,
} from '@oevpets/core';
import { focusManager, QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useState, type ReactNode } from 'react';

/** React hooks for the data of both apps: what is loaded, and what to load again after a change. */

type Data = { households: Households; pets: Pets; profile: Profile; newId: () => string };

const DataContext = createContext<Data | null>(null);

export type DataProviderProps = {
  children: ReactNode;
  client: Client;
  /** Who is signed in. Somebody else gets a cache of their own. */
  profile: Profile;
  /** A random uuid. Each platform makes its own. */
  newId: () => string;
};

export function DataProvider(props: DataProviderProps) {
  return <Provider key={props.profile.userId} {...props} />;
}

function Provider({ children, client, profile, newId }: DataProviderProps) {
  const [queries] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } }));
  const [api] = useState(() => ({ households: createHouseholds(client), pets: createPets(client) }));
  return (
    <QueryClientProvider client={queries}>
      <DataContext value={{ ...api, profile, newId }}>{children}</DataContext>
    </QueryClientProvider>
  );
}

/** For the iPhone app to say when it is on screen again, so that old data is loaded anew. Browsers do this by themselves. */
export const setAppActive = (active: boolean): void => focusManager.setFocused(active);

export function useData(): Data {
  const data = useContext(DataContext);
  if (!data) throw new Error('useData must be used inside DataProvider');
  return data;
}

const keys = {
  households: ['households'],
  pets: ['pets'],
  photo: (path: string | null) => ['photo', path],
  measurements: (petId: string) => ['measurements', petId],
};

export function useHouseholds() {
  const { households } = useData();
  return useQuery<Household[]>({ queryKey: keys.households, queryFn: households.list });
}

export function usePets() {
  const { pets } = useData();
  return useQuery<Pet[]>({ queryKey: keys.pets, queryFn: pets.list });
}

/** `data` is null when there is no such pet, or it is in a household of others. */
export function usePet(id: string) {
  const { pets } = useData();
  return useQuery({
    queryKey: keys.pets,
    queryFn: pets.list,
    select: (all: Pet[]) => all.find((pet) => pet.id === id) ?? null,
  });
}

export function usePhotoUrl(path: string | null): string | null {
  const { pets } = useData();
  const { data } = useQuery({
    queryKey: keys.photo(path),
    queryFn: () => pets.photoUrl(path!),
    enabled: path !== null,
    // The link works for 60 minutes.
    staleTime: 50 * 60_000,
    refetchInterval: 50 * 60_000,
  });
  return data ?? null;
}

export function useMeasurements(petId: string) {
  const { pets } = useData();
  return useQuery<Measurement[]>({ queryKey: keys.measurements(petId), queryFn: () => pets.measurements(petId) });
}

/** Runs a change, then loads what it touched. `isPending` lasts until the screen is up to date. */
function useChange<Input, Output>(change: (input: Input) => Promise<Output>, touched: (input: Input) => readonly unknown[][]) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: async (_, input) => {
      await Promise.all(touched(input).map((queryKey) => queries.invalidateQueries({ queryKey })));
    },
  });
}

const everything = () => [keys.households, keys.pets];

export function useCreateHousehold() {
  const { households } = useData();
  return useChange(
    ({ id, name }: { id: string; name: string }) =>
      households.create(id, name, Intl.DateTimeFormat().resolvedOptions().timeZone),
    everything,
  );
}

export function useJoinHousehold() {
  const { households } = useData();
  return useChange((code: string) => households.join(code), everything);
}

export function useRemovePerson() {
  const { households } = useData();
  return useChange(
    ({ householdId, userId }: { householdId: string; userId: string }) => households.remove(householdId, userId),
    everything,
  );
}

export function useInvite() {
  const { households } = useData();
  return useMutation({ mutationFn: (householdId: string) => households.invite(householdId) });
}

export function useSavePet(isNew: boolean) {
  const { pets } = useData();
  return useChange((pet: PetDraft) => (isNew ? pets.add(pet) : pets.change(pet)), () => [keys.pets]);
}

export function useArchivePet() {
  const { pets } = useData();
  return useChange((id: string) => pets.archive(id), () => [keys.pets]);
}

export function useSetPhoto() {
  const { pets, newId } = useData();
  return useChange(({ pet, jpeg }: { pet: Pet; jpeg: Blob | ArrayBuffer }) => pets.setPhoto(pet, newId(), jpeg), () => [keys.pets]);
}

export function useMeasure(pet: Pet) {
  const { pets } = useData();
  return useChange((measurement: Measurement) => pets.measure(pet.householdId, measurement), () => [keys.measurements(pet.id)]);
}

export function useDeleteMeasurement(petId: string) {
  const { pets } = useData();
  return useChange((id: string) => pets.deleteMeasurement(id), () => [keys.measurements(petId)]);
}
