'use client';

import {
  CloudError, createAccountData, createFoods, createFriends, createHouseholds, createItems, createMeds, createOutbox, createPets, createPosts, createWalks, dayIn, DOSE_DAYS, PAGE, STATS_WEEKS, withDoses,
  withFed, withFeedings, withWashes, withWrites,
  type AccountData, type Client, type Comment, type Dose, type DoseWrite, type Feeding, type FeedingWrite, type FitCheck, type Food, type FoodDraft, type Foods, type Friend, type FriendPet, type Friends, type Household, type Households, type Item, type Items, type KeyValue, type Measurement, type Medicine, type Meds, type Outbox, type Pet, type PetDraft,
  type Pets, type Plan, type Post, type PostDraft, type Posts, type Profile, type ReportReason, type Schedule, type StockKind, type Waiting, type Walk, type Walks, type WalkWrite, type Wash, type WashWrite,
} from '@oevpets/core';
import {
  focusManager, QueryClient, QueryClientProvider, useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData,
} from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

import { keepCache, savedCache } from './keepCache';

/** React hooks for the data of both apps: what is loaded, and what to load again after a change. */

/** Something that was logged. On the iPhone it can wait for a connection. */
export type LogWrite = WalkWrite | FeedingWrite | DoseWrite | WashWrite;

type Data = {
  accountData: AccountData;
  foods: Foods;
  friends: Friends;
  households: Households;
  items: Items;
  meds: Meds;
  pets: Pets;
  posts: Posts;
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

  // The lists of people have a copy of the own name and picture.
  const shown = [profile.displayName, profile.username, profile.pictureUrl].join('\n');
  const listed = useRef(shown);
  useEffect(() => {
    if (listed.current === shown) return;
    listed.current = shown;
    for (const queryKey of [keys.households, keys.feed, ['comments']]) void queries.invalidateQueries({ queryKey });
  }, [queries, shown]);

  return (
    <QueryClientProvider client={queries}>
      <DataContext value={{ ...api, outbox, profile, newId }}>{children}</DataContext>
    </QueryClientProvider>
  );
}

function create(client: Client, userId: string, storage: KeyValue | undefined) {
  const queries = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // By default a component only hears of the fields it has read. One that reads `data` in a function it
        // hands to WithHome reads it too late, misses that it arrived, and shows "Loading…" for good.
        notifyOnChangeProps: 'all',
        // What is kept on the phone is not thrown away while no screen shows it.
        ...(storage && { gcTime: Infinity }),
      },
    },
  });
  const api = {
    accountData: createAccountData(client),
    households: createHouseholds(client),
    pets: createPets(client),
    posts: createPosts(client),
    walks: createWalks(client),
    foods: createFoods(client),
    friends: createFriends(client),
    meds: createMeds(client),
    items: createItems(client),
  };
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

function send({ walks, foods, meds, items }: Pick<Data, 'walks' | 'foods' | 'meds' | 'items'>, write: LogWrite): Promise<void> {
  if (isWalk(write)) return walks.send(write);
  if (isWash(write)) return items.send(write);
  return isDose(write) ? meds.send(write) : foods.send(write);
}

/** What to load again after a log. */
const touchedBy = (write: LogWrite) =>
  (isWalk(write) ? [keys.walks, keys.walkCount] : isDose(write) ? [keys.doses] : isWash(write) ? [keys.washes] : [keys.feedings, keys.foods]);

/** Puts a log that was sent into what is loaded, so that it does not vanish until that is loaded again. */
function arrived(queries: QueryClient, write: LogWrite) {
  // An answer that is on its way may be from before this write.
  for (const queryKey of touchedBy(write)) void queries.cancelQueries({ queryKey });
  if (isWalk(write)) {
    queries.setQueryData<Walk[]>(keys.walks, (loaded) => loaded && withWrites(loaded, [write]));
  } else if (isDose(write)) {
    queries.setQueryData<Dose[]>(keys.doses, (loaded) => loaded && withDoses(loaded, [write]));
  } else if (isWash(write)) {
    queries.setQueryData<Wash[]>(keys.washes, (loaded) => loaded && withWashes(loaded, [write]));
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
  walkCount: ['walkCount'],
  foods: ['foods'],
  friends: ['friends'],
  friendPets: ['friendPets'],
  shownPets: ['shownPets'],
  feed: ['feed'],
  comments: (postId: string) => ['comments', postId],
  sharedWalks: ['sharedWalks'],
  plans: ['plans'],
  feedings: ['feedings'],
  medicines: ['medicines'],
  schedules: ['schedules'],
  doses: ['doses'],
  items: ['items'],
  washes: ['washes'],
  fitChecks: ['fitChecks'],
  measurements: (petId: string) => ['measurements', petId],
  otherApps: ['otherApps'],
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

/** `of` says who has the photo: pets and things, or posts. */
export function usePhotoUrl(path: string | null, of: 'pets' | 'posts' = 'pets'): string | null {
  const data = useData();
  const { data: url } = useQuery({
    queryKey: keys.photo(path),
    queryFn: () => data[of].photoUrl(path!),
    enabled: path !== null,
    // The link works for 60 minutes.
    staleTime: 50 * 60_000,
    refetchInterval: 50 * 60_000,
  });
  return url ?? null;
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

const everything = () => [
  keys.households, keys.pets, keys.walks, keys.foods, keys.plans, keys.feedings, keys.medicines, keys.schedules, keys.doses,
  keys.items, keys.washes, keys.fitChecks, keys.shownPets,
];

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
const isDose = (write: LogWrite): write is DoseWrite => 'dose' in write;
const isWash = (write: LogWrite): write is WashWrite => 'wash' in write;

/** The id of the walk, feeding, dose or wash that a write is about. */
export const loggedId = (write: LogWrite): string =>
  (isWalk(write) ? write.walk : isDose(write) ? write.dose : isWash(write) ? write.wash : write.feeding).id;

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

/** Of every pet, also those that are no longer given. */
export function useMedicines() {
  const { meds } = useData();
  return useQuery<Medicine[]>({ queryKey: keys.medicines, queryFn: meds.medicines });
}

/** Of every medicine, also those that ended. */
export function useSchedules() {
  const { meds } = useData();
  return useQuery<Schedule[]>({ queryKey: keys.schedules, queryFn: meds.schedules });
}

/** Newest first. With what is still waiting on this phone. */
export function useDoses() {
  const { meds } = useData();
  const unsent = useUnsent();
  const query = useQuery({ queryKey: keys.doses, queryFn: () => meds.doses(new Date(Date.now() - DOSE_DAYS * 86_400_000)) });
  const data = useMemo(
    () => query.data && withDoses(query.data, unsent.map(({ write }) => write).filter(isDose)),
    [query.data, unsent],
  );
  return { ...query, data };
}

/** Longer than this, and somebody who holds a pill should not have to wait. */
const PATIENCE = 8000;

/** `logged` is done. `taken` was logged before, by the person with the name `by`, so nothing was. `offline` was not logged either. */
export type Recorded = 'logged' | 'offline' | { taken: Dose; by: string | undefined };

/**
 * Logs a dose after asking the server whether somebody else already did. Only the iPhone gets `offline`. Once
 * the person confirms it, the same dose goes through `useWriteLog`.
 */
export function useRecordDose() {
  const { meds, outbox } = useData();
  const queries = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: async (dose: Dose): Promise<Recorded> => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const slow = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new CloudError('save the dose', { message: 'No answer in time' })), PATIENCE);
        });
        const taken = await Promise.race([meds.record(dose), slow]);
        if (taken) {
          arrived(queries, { type: 'add', dose: taken });
          // Whoever it was may have joined a moment ago.
          await queries.invalidateQueries({ queryKey: keys.households });
          const people = queries.getQueryData<Household[]>(keys.households)?.flatMap((household) => household.people);
          return { taken, by: people?.find(({ userId }) => userId === taken.givenBy)?.displayName };
        }
      } catch (error) {
        if (!outbox || !(error instanceof CloudError) || error.refused) throw error;
        return 'offline';
      } finally {
        clearTimeout(timer);
      }
      arrived(queries, { type: 'add', dose });
      return 'logged';
    },
  });
}

export function useAddMedicine() {
  const { meds } = useData();
  return useChange(
    ({ medicine, schedule }: { medicine: Medicine; schedule: Omit<Schedule, 'createdAt'> }) => meds.add(medicine, schedule),
    () => [keys.medicines, keys.schedules],
  );
}

export function useChangeMedicine() {
  const { meds } = useData();
  return useChange((medicine: Medicine) => meds.change(medicine), () => [keys.medicines]);
}

/** `onDone` leaves the screen of the medicine. */
export function useArchiveMedicine(onDone: () => void) {
  const { meds } = useData();
  return useChange((id: string) => meds.archive(id), () => [keys.medicines], onDone);
}

/** Adds a schedule, or puts it in the place of `old`. */
export function useSaveSchedule(old: Schedule | null) {
  const { meds } = useData();
  return useChange(
    (schedule: Omit<Schedule, 'createdAt'>) => (old ? meds.changeSchedule(old.id, schedule) : meds.addSchedule(schedule)),
    () => [keys.schedules],
  );
}

export function useEndSchedule() {
  const { meds } = useData();
  const zoneOf = useZoneOf();
  return useChange(
    (schedule: Schedule) => meds.endSchedule(schedule, dayIn(zoneOf(schedule.householdId), new Date())),
    () => [keys.schedules],
  );
}

/** Toys, gear and bedding, by name. Also the retired ones. */
export function useItems() {
  const { items } = useData();
  return useQuery<Item[]>({ queryKey: keys.items, queryFn: items.list });
}

/** Newest first. With what is still waiting on this phone. */
export function useWashes() {
  const { items } = useData();
  const unsent = useUnsent();
  const query = useQuery({ queryKey: keys.washes, queryFn: items.washes });
  const data = useMemo(
    () => query.data && withWashes(query.data, unsent.map(({ write }) => write).filter(isWash)),
    [query.data, unsent],
  );
  return { ...query, data };
}

/** Of every item, newest first. */
export function useFitChecks() {
  const { items } = useData();
  return useQuery<FitCheck[]>({ queryKey: keys.fitChecks, queryFn: items.fitChecks });
}

/** Logs a wash for everything in it, once for each household. */
export function useWash() {
  const { profile, newId } = useData();
  const write = useWriteLog();
  return {
    ...write,
    wash: async (items: readonly Item[], washedOn: (householdId: string) => string) => {
      for (const householdId of new Set(items.map((item) => item.householdId))) {
        await write.mutateAsync({
          type: 'add',
          wash: {
            id: newId(), householdId, washedOn: washedOn(householdId), washedBy: profile.userId,
            itemIds: items.filter((item) => item.householdId === householdId).map(({ id }) => id),
          },
        });
      }
    },
  };
}

export function useSaveItem(isNew: boolean) {
  const { items } = useData();
  return useChange((item: Item) => items.save(item, isNew), () => [keys.items]);
}

export function useRetireItem() {
  const { items } = useData();
  return useChange(({ id, retired }: Pick<Item, 'id' | 'retired'>) => items.retire(id, retired), () => [keys.items]);
}

export function useSetItemPhoto() {
  const { items, newId } = useData();
  return useChange(({ item, jpeg }: { item: Item; jpeg: Blob | ArrayBuffer }) => items.setPhoto(item, newId(), jpeg), () => [keys.items]);
}

export function useCheckFit() {
  const { items } = useData();
  return useChange((check: FitCheck) => items.checkFit(check), () => [keys.fitChecks]);
}

export function useDeleteFitCheck() {
  const { items } = useData();
  return useChange((id: string) => items.deleteFitCheck(id), () => [keys.fitChecks]);
}

/** Three numbers for the profile. Null while one loads. */
export function useProfileStats(): { label: string; value: number | null }[] {
  const { walks, profile } = useData();
  const { data: pets } = usePets();
  const { data: friends } = useFriends();
  const { data: walkCount } = useQuery({ queryKey: keys.walkCount, queryFn: () => walks.countOf(profile.userId) });
  return [
    { label: 'Pets', value: pets?.length ?? null },
    { label: 'Walks', value: walkCount ?? null },
    { label: 'Friends', value: friends?.filter(({ state }) => state === 'friend').length ?? null },
  ];
}

/** Friends, open requests and blocked people, by name. */
export function useFriends() {
  const { friends } = useData();
  return useQuery<Friend[]>({ queryKey: keys.friends, queryFn: friends.list });
}

/** The pets that friends show. */
export function useFriendPets() {
  const { friends } = useData();
  return useQuery<FriendPet[]>({ queryKey: keys.friendPets, queryFn: friends.pets });
}

/** The ids of the pets that this person shows to their friends. */
export function useShownPets() {
  const { friends } = useData();
  return useQuery<string[]>({ queryKey: keys.shownPets, queryFn: friends.shown });
}

const aboutFriends = () => [keys.friends, keys.friendPets, keys.feed, ['comments']];

export function useRequestFriend() {
  const { friends } = useData();
  return useChange((username: string) => friends.request(username), aboutFriends);
}

/** Accepts, removes, blocks or unblocks somebody. Removing also declines a request or takes it back. */
export function useChangeFriend(onDone?: () => void) {
  const { friends } = useData();
  return useChange(
    ({ change, userId }: { change: 'accept' | 'remove' | 'block' | 'unblock'; userId: string }) => friends[change](userId),
    aboutFriends,
    onDone,
  );
}

export function useShowPet() {
  const { friends } = useData();
  return useChange(({ pet, shown }: { pet: Pet; shown: boolean }) => friends.show(pet, shown), () => [keys.shownPets]);
}

type Pages = InfiniteData<Post[], string | null>;

/** What this person and their friends shared, newest first. `fetchNextPage` loads older ones. */
export function useFeed() {
  const { posts } = useData();
  return useInfiniteQuery({
    queryKey: keys.feed,
    queryFn: ({ pageParam }) => posts.feed(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.length < PAGE ? undefined : last.at(-1)!.createdAt),
    select: ({ pages }: Pages) => pages.flat(),
  });
}

/** The ids of the walks that this person shared. */
export function useSharedWalks() {
  const { posts } = useData();
  return useQuery<string[]>({ queryKey: keys.sharedWalks, queryFn: posts.sharedWalks });
}

export function useSharePost(onDone: () => void) {
  const { posts, profile } = useData();
  return useChange((draft: PostDraft) => posts.share(profile.userId, draft), () => [keys.feed, keys.sharedWalks], onDone);
}

export function useDeletePost() {
  const { posts } = useData();
  return useChange((post: Post) => posts.remove(post), () => [keys.feed, keys.sharedWalks]);
}

/** Gives a heart, or takes it back. It shows at once. */
export function useHeart() {
  const { posts } = useData();
  const queries = useQueryClient();
  return useMutation({
    mutationFn: ({ id, hearted }: Post) => posts.setHeart(id, !hearted),
    onMutate: async ({ id, hearted }) => {
      await queries.cancelQueries({ queryKey: keys.feed });
      queries.setQueryData<Pages>(keys.feed, (loaded) => loaded && {
        ...loaded,
        pages: loaded.pages.map((page) => page.map((post) => (
          post.id === id ? { ...post, hearted: !hearted, hearts: post.hearts + (hearted ? -1 : 1) } : post
        ))),
      });
    },
    onSettled: () => queries.invalidateQueries({ queryKey: keys.feed }),
  });
}

/** Oldest first. */
export function useComments(postId: string) {
  const { posts } = useData();
  return useQuery<Comment[]>({ queryKey: keys.comments(postId), queryFn: () => posts.comments(postId) });
}

export function useAddComment(postId: string) {
  const { posts, newId } = useData();
  return useChange((body: string) => posts.addComment(newId(), postId, body), () => [keys.comments(postId), keys.feed]);
}

export function useDeleteComment(postId: string) {
  const { posts } = useData();
  return useChange((id: string) => posts.deleteComment(id), () => [keys.comments(postId), keys.feed]);
}

/** Reports a post, or a comment on it. It then goes from the screen. */
export function useReport(postId: string) {
  const { posts } = useData();
  return useChange(
    ({ commentId, reason }: { commentId: string | null; reason: ReportReason }) => posts.report(postId, commentId, reason),
    () => [keys.comments(postId), keys.feed],
  );
}

/** The text of a JSON file with everything this person can see. */
export function useExportData() {
  const { accountData } = useData();
  return useMutation({ mutationFn: accountData.export });
}

/** For good. `onSuccess` signs out. */
export function useDeleteAccount() {
  const { accountData, profile } = useData();
  return useMutation({ mutationFn: (everywhere: boolean) => accountData.deleteAccount(profile.userId, everywhere) });
}

/** The other apps that this login is for, asked anew each time. */
export function useOtherApps() {
  const { accountData } = useData();
  return useQuery({ queryKey: keys.otherApps, queryFn: accountData.otherApps, staleTime: 0 });
}

/** The time, anew every half a minute, for screens on which a dose becomes due. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** The time zone that days follow in a household. */
export function useZoneOf(): (householdId: string) => string {
  const { data } = useHouseholds();
  return (householdId) =>
    data?.find(({ id }) => id === householdId)?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}
export { useWalkForm, type Home } from './useWalkForm';
export { useFeedingForm } from './useFeedingForm';
export { useDoseForm } from './useDoseForm';
export { useMedicineForm, useScheduleForm, type ScheduleForm } from './useMedicineForm';
export { useItemForm } from './useItemForm';
