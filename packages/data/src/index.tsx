'use client';

import {
  createFoods, createHouseholds, createOutbox, createPets, createWalks, STATS_WEEKS, withFed, withFeedings, withWrites,
  type Client, type Feeding, type FeedingWrite, type Food, type FoodDraft, type Foods, type Household, type Households, type KeyValue, type Measurement, type Outbox, type Pet, type PetDraft,
  type Pets, type Plan, type Profile, type StockKind, type Waiting, type Walk, type Walks, type WalkWrite,
} from '@oevpets/core';
import { focusManager, QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';

import { keepCache, savedCache } from './keepCache';

/** React hooks for the data of both apps: what is loaded, and what to load again after a change. */

/** Something that was logged. On the iPhone it can wait for a connection. */
export type LogWrite = WalkWrite | FeedingWrite;

type Data = {
  foods: Foods;
  households: Households;
  pets: Pets;
  walks: Walks;
  profile: Profile;
  newId: () => string;
  outbox: Outbox<LogWrite> | null;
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
  const api = { households: createHouseholds(client), pets: createPets(client), walks: createWalks(client), foods: createFoods(client) };
  if (storage) savedCache(queries, storage, userId);
  const outbox = storage
    ? createOutbox<LogWrite>({
        storage,
        key: `outbox.${userId}`,
        send: (write) => send(api, write),
        onSent: (write) => arrived(queries, write),
      })
    : null;
  return { queries, outbox, ...api };
}

const send = ({ walks, foods }: Pick<Data, 'walks' | 'foods'>, write: LogWrite): Promise<void> =>
  'walk' in write ? walks.send(write) : foods.send(write);

/** What to load again after a log. */
const touchedBy = (write: LogWrite) => ('walk' in write ? [keys.walks] : [keys.feedings, keys.foods]);

/** Puts a log that was sent into what is loaded, so that it does not vanish until that is loaded again. */
function arrived(queries: QueryClient, write: LogWrite) {
  // An answer that is on its way may be from before this write.
  for (const queryKey of touchedBy(write)) void queries.cancelQueries({ queryKey });
  if ('walk' in write) {
    queries.setQueryData<Walk[]>(keys.walks, (loaded) => loaded && withWrites(loaded, [write]));
  } else {
    const before = queries.getQueryData<Feeding[]>(keys.feedings);
    queries.setQueryData<Food[]>(keys.foods, (loaded) => loaded && withFed(loaded, before ?? [], [write]));
    queries.setQueryData<Feeding[]>(keys.feedings, (loaded) => loaded && withFeedings(loaded, [write]));
  }
  for (const queryKey of touchedBy(write)) void queries.invalidateQueries({ queryKey });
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
  foods: ['foods'],
  plans: ['plans'],
  feedings: ['feedings'],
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

/**
 * Runs a change, then loads what it touched. `isPending` lasts until the screen is up to date. A screen that
 * is about something removed goes away as soon as that is loaded, so `onDone` lets it leave before.
 */
function useChange<Input, Output>(
  change: (input: Input) => Promise<Output>, touched: (input: Input) => readonly unknown[][], onDone?: () => void,
) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: async (_, input) => {
      onDone?.();
      await Promise.all(touched(input).map((queryKey) => queries.invalidateQueries({ queryKey })));
    },
  });
}

const everything = () => [keys.households, keys.pets, keys.walks, keys.foods, keys.plans, keys.feedings];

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

/** `onDone` leaves the screen of the pet. */
export function useArchivePet(onDone: () => void) {
  const { pets } = useData();
  return useChange((id: string) => pets.archive(id), () => [keys.pets], onDone);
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

const NOTHING: readonly Waiting<LogWrite>[] = [];
const none = () => NOTHING;
const never = () => () => {};

/** Logs that are on this phone only: not sent yet, or refused. */
export function useUnsent(): readonly Waiting<LogWrite>[] {
  const { outbox } = useData();
  return useSyncExternalStore(outbox?.subscribe ?? never, outbox?.items ?? none, none);
}

const isWalk = (write: LogWrite): write is WalkWrite => 'walk' in write;
const isFeeding = (write: LogWrite): write is FeedingWrite => 'feeding' in write;

/** The id of the walk or feeding that a write is about. */
export const loggedId = (write: LogWrite): string => (isWalk(write) ? write.walk.id : write.feeding.id);

/** As far back as the stats go, newest first. With what is still waiting on this phone. */
export function useWalks() {
  const { walks } = useData();
  const unsent = useUnsent();
  const query = useQuery({
    queryKey: keys.walks,
    // A week more than the stats need, as this one has only begun.
    queryFn: () => walks.list(new Date(Date.now() - (STATS_WEEKS + 1) * 7 * 86_400_000)),
  });
  const data = useMemo(
    () => query.data && withWrites(query.data, unsent.map(({ write }) => write).filter(isWalk)),
    [query.data, unsent],
  );
  return { ...query, data };
}

/** Adds, changes or deletes a log. On the iPhone it is done at once, and sent when there is a connection. `onDone` leaves the screen of a deleted one. */
export function useWriteLog(onDone?: () => void) {
  const data = useData();
  const queries = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: async (write: LogWrite) => {
      if (data.outbox) keep(data.outbox, write);
      else await send(data, write);
      onDone?.();
      if (data.outbox) return;
      await Promise.all(touchedBy(write).map((queryKey) => queries.invalidateQueries({ queryKey })));
    },
  });
}

function keep(outbox: Outbox<LogWrite>, write: LogWrite) {
  // Takes the place of what the server refused before.
  const refused = outbox.items().filter((item) => item.refused && loggedId(item.write) === loggedId(write));
  for (const { id } of refused) outbox.discard(id);
  const neverArrived = refused.some((item) => item.write.type === 'add');
  if (!neverArrived) outbox.add(write);
  else if (write.type !== 'delete') outbox.add({ ...write, type: 'add' });
}

/** Gives up on a write that the server refused. */
export function useDiscardUnsent(): (id: number) => void {
  const { outbox } = useData();
  return (id) => outbox?.discard(id);
}

/** How far back the feedings go. */
const FEEDING_DAYS = 14;

function useLoadedFeedings() {
  const { foods } = useData();
  return useQuery({ queryKey: keys.feedings, queryFn: () => foods.feedings(new Date(Date.now() - FEEDING_DAYS * 86_400_000)) });
}

/** Of the last two weeks, newest first. With what is still waiting on this phone. */
export function useFeedings() {
  const unsent = useUnsent();
  const query = useLoadedFeedings();
  const data = useMemo(
    () => query.data && withFeedings(query.data, unsent.map(({ write }) => write).filter(isFeeding)),
    [query.data, unsent],
  );
  return { ...query, data };
}

/** With what is left of each, also after what is still waiting on this phone. */
export function useFoods() {
  const { foods } = useData();
  const unsent = useUnsent();
  const { data: feedings } = useLoadedFeedings();
  const query = useQuery({ queryKey: keys.foods, queryFn: foods.list });
  const data = useMemo(
    () => query.data && withFed(query.data, feedings ?? [], unsent.map(({ write }) => write).filter(isFeeding)),
    [query.data, feedings, unsent],
  );
  return { ...query, data };
}

/** The meals of every pet. */
export function usePlans() {
  const { foods } = useData();
  return useQuery<Plan[]>({ queryKey: keys.plans, queryFn: foods.plans });
}

export function useSaveFood(isNew: boolean) {
  const { foods } = useData();
  return useChange((food: FoodDraft) => (isNew ? foods.add(food) : foods.change(food)), () => [keys.foods]);
}

/** `onDone` leaves the screen of the food. */
export function useArchiveFood(onDone: () => void) {
  const { foods } = useData();
  return useChange((id: string) => foods.archive(id), () => [keys.plans, keys.foods], onDone);
}

export function useAddStock(food: FoodDraft) {
  const { foods, newId } = useData();
  return useChange((stock: { kind: StockKind; grams: number }) => foods.addStock(food, { id: newId(), ...stock }), () => [keys.foods]);
}

export function useAddPlan() {
  const { foods } = useData();
  return useChange((plan: Plan) => foods.addPlan(plan), () => [keys.plans]);
}

export function useArchivePlan() {
  const { foods } = useData();
  return useChange((id: string) => foods.archivePlan(id), () => [keys.plans]);
}

/** The time zone that days follow in a household. */
export function useZoneOf(): (householdId: string) => string {
  const { data } = useHouseholds();
  return (householdId) =>
    data?.find(({ id }) => id === householdId)?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}
export { useWalkForm, type Home } from './useWalkForm';
export { useFeedingForm } from './useFeedingForm';
