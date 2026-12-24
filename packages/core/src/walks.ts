import type { Client } from './account';
import { CloudError } from './errors';

export type WalkPet = { petId: string; pee: boolean; poop: boolean };

/** A finished walk. The moments are ISO text, the distance is in metres. */
export type Walk = {
  id: string;
  householdId: string;
  startedAt: string;
  endedAt: string;
  distance: number | null;
  note: string;
  /** Null when that person deleted their account. */
  walkerId: string | null;
  pets: WalkPet[];
};

/** At least 1, so that no walk counts as nothing. */
export const walkMinutes = ({ startedAt, endedAt }: Pick<Walk, 'startedAt' | 'endedAt'>): number =>
  Math.max(1, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 60_000));

/** `45 min`, `2 h` or `1 h 35 min`. */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours} h`, (minutes % 60 || !hours) && `${minutes % 60} min`].filter(Boolean).join(' ');
}

/** 1250 as `1.3 km`. */
export const formatDistance = (metres: number): string =>
  metres > 0 && metres < 100 ? `${metres} m` : `${Number((metres / 1000).toFixed(1))} km`;

/** What the form holds: a walk with the minutes and kilometres as they were typed. */
export type WalkFields = Omit<Walk, 'endedAt' | 'distance'> & { minutes: string; distance: string };

export type WalkErrors = { pets?: string; startedAt?: string; minutes?: string; distance?: string; note?: string };

export const walkFields = ({ endedAt, distance, ...walk }: Walk): WalkFields => ({
  ...walk,
  minutes: String(walkMinutes({ startedAt: walk.startedAt, endedAt })),
  distance: distance === null ? '' : String(distance / 1000),
});

/** The walk that was typed, or what is wrong with it. The same rules as the checks in the database. */
export function readWalk({ minutes, distance, ...rest }: WalkFields, now: Date): { walk: Walk } | { errors: WalkErrors } {
  const errors: WalkErrors = {};
  const start = Date.parse(rest.startedAt);
  const length = /^\d{1,4}$/.test(minutes.trim()) ? Number(minutes) : 0;
  const typed = distance.trim().replace(',', '.');
  const metres = /^\d+(\.\d+)?$/.test(typed) ? Math.round(Number(typed) * 1000) : 0;

  if (rest.pets.length === 0) errors.pets = 'Choose who went for a walk.';
  if (length < 1 || length > 24 * 60) errors.minutes = 'Enter how many minutes it took, up to 1440.';
  if (Number.isNaN(start)) errors.startedAt = 'Enter when it started.';
  else if (start > now.getTime()) errors.startedAt = 'The start cannot be in the future.';
  if (typed && (metres < 1 || metres > 200_000)) errors.distance = 'Enter kilometres, such as 2.5, or leave it empty.';
  if ([...rest.note.trim()].length > 500) errors.note = 'Use up to 500 characters.';
  if (Object.keys(errors).length) return { errors };
  return {
    walk: {
      ...rest,
      note: rest.note.trim(),
      endedAt: new Date(start + length * 60_000).toISOString(),
      distance: typed ? metres : null,
    },
  };
}

/** Something done to the walks. On the iPhone it can wait for a connection. */
export type WalkWrite = { type: 'add' | 'change'; walk: Walk } | { type: 'delete'; walk: Walk };

const newestFirst = (a: Walk, b: Walk) => Date.parse(b.startedAt) - Date.parse(a.startedAt);

/** The walks as they are once the writes have arrived. Safe to do again when they already have. */
export function withWrites(walks: readonly Walk[], writes: readonly WalkWrite[]): Walk[] {
  const all = new Map(walks.map((walk) => [walk.id, walk]));
  for (const { type, walk } of writes) {
    if (type === 'delete') all.delete(walk.id);
    else all.set(walk.id, walk);
  }
  return [...all.values()].sort(newestFirst);
}

export type Walks = ReturnType<typeof createWalks>;

export function createWalks(client: Client) {
  return {
    /** All walks that this person took, also from before those in the list. */
    async countOf(userId: string): Promise<number> {
      const { count, error } = await client.from('walks').select('id', { count: 'exact', head: true }).is('deleted_at', null).eq('walker_id', userId);
      if (error) throw new CloudError('count the walks', error);
      return count ?? 0;
    },

    /** Of every household the person is in, newest first. */
    async list(since: Date): Promise<Walk[]> {
      const { data, error } = await client
        .from('walks')
        .select('id, household_id, started_at, ended_at, distance_m, note, walker_id, walk_pets (pet_id, pee, poop)')
        .is('deleted_at', null)
        .gte('started_at', since.toISOString())
        .order('started_at', { ascending: false });
      if (error) throw new CloudError('load the walks', error);
      return data.map((row) => ({
        id: row.id,
        householdId: row.household_id,
        startedAt: row.started_at,
        endedAt: row.ended_at,
        distance: row.distance_m,
        note: row.note,
        walkerId: row.walker_id,
        pets: row.walk_pets.map(({ pet_id, pee, poop }) => ({ petId: pet_id, pee, poop })),
      }));
    },

    /** Sending the same write twice is harmless. */
    async send({ type, walk }: WalkWrite): Promise<void> {
      if (type === 'delete') {
        const { error } = await client.rpc('delete_walk', { p_id: walk.id });
        if (error) throw new CloudError('delete the walk', error);
        return;
      }
      const { error } = await client.rpc('save_walk', {
        p_id: walk.id,
        p_household: walk.householdId,
        p_new: type === 'add',
        p_started_at: walk.startedAt,
        p_ended_at: walk.endedAt,
        // These two may be null. The generated types do not say so.
        p_distance_m: walk.distance as number,
        p_walker: walk.walkerId as string,
        p_note: walk.note,
        p_pets: walk.pets.map(({ petId, pee, poop }) => ({ pet_id: petId, pee, poop })),
      });
      if (error) throw new CloudError('save the walk', error);
    },
  };
}

/** A walk that somebody is about to log. */
export const newWalk = (
  walk: Pick<Walk, 'id' | 'householdId' | 'startedAt' | 'endedAt' | 'walkerId'>, petIds: readonly string[],
): Walk => ({ ...walk, distance: null, note: '', pets: petIds.map((petId) => ({ petId, pee: false, poop: false })) });

/** Such as `Rex pee and poop, Luna pee`. Empty when nobody did anything. */
export function describeNeeds(walk: Walk, nameOf: (petId: string) => string): string {
  return walk.pets
    .filter(({ pee, poop }) => pee || poop)
    .map(({ petId, pee, poop }) => `${nameOf(petId)} ${[pee && 'pee', poop && 'poop'].filter(Boolean).join(' and ')}`)
    .join(', ');
}
