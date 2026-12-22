'use client';

import {
  createHouseholds, createOutbox, createPets, createWalks, STATS_WEEKS, withWrites,
  type Client, type Household, type Households, type KeyValue, type Measurement, type Outbox, type Pet, type PetDraft,
  type Pets, type Profile, type Waiting, type Walk, type Walks, type WalkWrite,
} from '@oevpets/core';
import { focusManager, QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';

import { keepCache, savedCache } from './keepCache';

/** React hooks for the data of both apps: what is loaded, and what to load again after a change. */

type Data = {
  households: Households;
  pets: Pets;
  walks: Walks;
  profile: Profile;
  newId: () => string;
  outbox: Outbox<WalkWrite> | null;
};

const DataContext = createContext<Data | null>(null);

export type DataProviderProps = {
  children: ReactNode;
  client: Client;
  /** Who is signed in. Somebody else gets a cache of their own. */
  profile: Profile;
  /** A random uuid. Each platform makes its own. */
  newId: () => string;
  /**
   * Keeps what was loaded, and logs that have not been sent, on this device. Without it, as on the web,
   * a log needs a connection. The same one each time.
   */
  storage?: KeyValue;
};

export function DataProvider(props: DataProviderProps) {
  return <Provider key={props.profile.userId} {...props} />;
}

function Provider({ children, client, profile, newId, storage }: DataProviderProps) {
  const [{ queries, outbox, ...api }] = useState(() => create(client, profile.userId, storage));

  useEffect(() => {
    if (!storage || !outbox) return;
    const stopKeeping = keepCache(queries, storage, profile.userId);
    const stopSending = outbox.start();
    const stopWatching = focusManager.subscribe((focused) => void (focused && outbox.flush()));
    return () => {
      stopKeeping();
      stopSending();
      stopWatching();
    };
  }, [queries, outbox, storage, profile.userId]);

  return (
    <QueryClientProvider client={queries}>
      <DataContext value={{ ...api, outbox, profile, newId }}>{children}</DataContext>
    </QueryClientProvider>
  );
}

function create(client: Client, userId: string, storage: KeyValue | undefined) {
  const queries = new QueryClient({
    // What is kept on the phone is not thrown away while no screen shows it.
    defaultOptions: { queries: { staleTime: 30_000, ...(storage && { gcTime: Infinity }) } },
  });
  const walks = createWalks(client);
  if (storage) savedCache(queries, storage, userId);
  const outbox = storage
    ? createOutbox<WalkWrite>({
        storage,
        key: `outbox.${userId}`,
        send: walks.send,
        onSent(write) {
          // An answer that is on its way may be from before this write.
          void queries.cancelQueries({ queryKey: keys.walks });
          queries.setQueryData<Walk[]>(keys.walks, (loaded) => loaded && withWrites(loaded, [write]));
          void queries.invalidateQueries({ queryKey: keys.walks });
        },
      })
    : null;
  return { queries, outbox, households: createHouseholds(client), pets: createPets(client), walks };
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
  walks: ['walks'],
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

const everything = () => [keys.households, keys.pets, keys.walks];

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

const NOTHING: readonly Waiting<WalkWrite>[] = [];
const none = () => NOTHING;
const never = () => () => {};

/** Walks that are on this phone only: not sent yet, or refused. */
export function useUnsentWalks(): readonly Waiting<WalkWrite>[] {
  const { outbox } = useData();
  return useSyncExternalStore(outbox?.subscribe ?? never, outbox?.items ?? none, none);
}

/** As far back as the stats go, newest first. With what is still waiting on this phone. */
export function useWalks() {
  const { walks } = useData();
  const unsent = useUnsentWalks();
  const query = useQuery({
    queryKey: keys.walks,
    // A week more than the stats need, as this one has only begun.
    queryFn: () => walks.list(new Date(Date.now() - (STATS_WEEKS + 1) * 7 * 86_400_000)),
  });
  const data = useMemo(
    () => query.data && withWrites(query.data, unsent.map(({ write }) => write)),
    [query.data, unsent],
  );
  return { ...query, data };
}

/** Adds, changes or deletes a walk. On the iPhone it is done at once, and sent when there is a connection. */
export function useWriteWalk() {
  const { walks, outbox } = useData();
  const queries = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: async (write: WalkWrite) => {
      if (outbox) return keep(outbox, write);
      await walks.send(write);
      await queries.invalidateQueries({ queryKey: keys.walks });
    },
  });
}

function keep(outbox: Outbox<WalkWrite>, write: WalkWrite) {
  // Takes the place of what the server refused before.
  const refused = outbox.items().filter((item) => item.refused && item.write.walk.id === write.walk.id);
  for (const { id } of refused) outbox.discard(id);
  const neverArrived = refused.some((item) => item.write.type === 'add');
  if (!neverArrived) outbox.add(write);
  else if (write.type !== 'delete') outbox.add({ type: 'add', walk: write.walk });
}

/** Gives up on a write that the server refused. */
export function useDiscardUnsent(): (id: number) => void {
  const { outbox } = useData();
  return (id) => outbox?.discard(id);
}

/** The time zone that days follow in a household. */
export function useZoneOf(): (householdId: string) => string {
  const { data } = useHouseholds();
  return (householdId) =>
    data?.find(({ id }) => id === householdId)?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}
export { useWalkForm, type Home } from './useWalkForm';
