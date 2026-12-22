import type { Client } from './account';
import { addDays, dayIn, type Day } from './dates';
import { CloudError } from './errors';
import { sendPhoto } from './photos';
import { isCollar, isWorn, type GearType } from './species';

export type ItemKind = 'toy' | 'gear' | 'bedding';

export type Item = {
  id: string;
  householdId: string;
  kind: ItemKind;
  /** Only gear has one. */
  gearType: GearType | null;
  name: string;
  material: string;
  size: string;
  washable: boolean;
  /** Every how many days to wash it, and to check that it fits. Null when nobody wants to be told. */
  washDays: number | null;
  fitDays: number | null;
  petIds: string[];
  photoPath: string | null;
  addedAt: string;
  /** Worn out or lost. */
  retired: boolean;
};

/** One load of laundry, with everything that was in it. */
export type Wash = {
  id: string;
  householdId: string;
  washedOn: Day;
  /** Null when that person deleted their account. */
  washedBy: string | null;
  itemIds: string[];
};

export type Fit = 'good' | 'tight' | 'loose';
export type FitCheck = { id: string; householdId: string; itemId: string; petId: string; checkedOn: Day; result: Fit };

export const fitNames: Record<Fit, string> = { good: 'Fits', tight: 'Too tight', loose: 'Too loose' };

/** The newest wash that it was in. */
export const lastWash = (item: Item, washes: readonly Wash[]): Day | null =>
  washes.reduce<Day | null>(
    (last, { itemIds, washedOn }) => (itemIds.includes(item.id) && (!last || washedOn > last) ? washedOn : last), null);

/** The day to wash it. Counts from the day it was added when it was never washed. */
export function washDue(item: Item, washes: readonly Wash[], zone: string): Day | null {
  if (item.retired || item.washDays === null) return null;
  return addDays(lastWash(item, washes) ?? dayIn(zone, item.addedAt), item.washDays);
}

/** The checks have to be newest first, as they are loaded. */
export const lastFit = (item: Item, petId: string, checks: readonly FitCheck[]): FitCheck | null =>
  checks.find((check) => check.itemId === item.id && check.petId === petId) ?? null;

/** The day to check how it sits on a pet. One that did not fit stays due until it does. */
export function fitDue(item: Item, petId: string, checks: readonly FitCheck[], zone: string): Day | null {
  if (item.retired || !isWorn(item.gearType)) return null;
  const last = lastFit(item, petId, checks);
  if (last && last.result !== 'good') return last.checkedOn;
  return item.fitDays === null ? null : addDays(last?.checkedOn ?? dayIn(zone, item.addedAt), item.fitDays);
}

export type Upkeep = {
  washes: { item: Item; due: Day }[];
  /** `last` is what was found the last time, or null when nobody has looked yet. */
  fits: { item: Item; petId: string; due: Day; last: Fit | null }[];
};

/** Everything that has a day, whether that has come or not. The oldest first. Only for the pets that are still here. */
export function upkeepOf(
  items: readonly Item[], washes: readonly Wash[], checks: readonly FitCheck[], pets: readonly { id: string }[],
  zoneOf: (householdId: string) => string,
): Upkeep {
  const here = new Set(pets.map(({ id }) => id));
  const oldest = (a: { due: Day; item: Item }, b: { due: Day; item: Item }) =>
    a.due.localeCompare(b.due) || a.item.name.localeCompare(b.item.name);
  const used = items.filter(({ petIds }) => petIds.some((id) => here.has(id)));
  return {
    washes: used.flatMap((item) => {
      const due = washDue(item, washes, zoneOf(item.householdId));
      return due ? [{ item, due }] : [];
    }).sort(oldest),
    fits: used.flatMap((item) => item.petIds.filter((id) => here.has(id)).flatMap((petId) => {
      const due = fitDue(item, petId, checks, zoneOf(item.householdId));
      return due ? [{ item, petId, due, last: lastFit(item, petId, checks)?.result ?? null }] : [];
    })).sort(oldest),
  };
}

/** Such as `Washed 3 Dec, next 2 Jan`. `short` writes a day the way the app does. */
export function describeWashing(item: Item, washes: readonly Wash[], zone: string, today: Day, short: (day: Day) => string): string {
  if (!item.washable) return 'Not washable';
  const last = lastWash(item, washes);
  const due = washDue(item, washes, zone);
  return [
    last ? `Washed ${short(last)}` : 'No wash logged',
    due && (due < today ? `due since ${short(due)}` : due === today ? 'due today' : `next ${short(due)}`),
  ].filter(Boolean).join(', ');
}

/** What the form starts with. Gear has none, as we know of no advice for it. */
export const WASH_DAYS: Record<ItemKind, string> = { toy: '30', gear: '', bedding: '7' };
export const washNote = (kind: ItemKind): string =>
  kind === 'gear' ? 'Leave empty for no reminder.'
    : `The CDC suggests every ${kind === 'toy' ? 'month for toys' : 'week for beds and blankets'}. Leave empty for no reminder.`;

/** Like the days for washing, for something a pet wears. */
export const fitDaysFor = (type: GearType | null): string => (isCollar(type) ? '30' : '');
export const fitNote = (type: GearType | null): string =>
  isCollar(type)
    ? 'The Animal Humane Society suggests every month, and every week for puppies and kittens. Leave empty for no reminder.'
    : 'Leave empty for no reminder.';

/** What the form holds: an item with the days as they were typed. */
export type ItemFields = Omit<Item, 'washDays' | 'fitDays'> & { washDays: string; fitDays: string };
export type ItemErrors = {
  name?: string; gearType?: string; material?: string; size?: string; washDays?: string; fitDays?: string; pets?: string;
};

export const itemFields = ({ washDays, fitDays, ...item }: Item): ItemFields => ({
  ...item, washDays: String(washDays ?? ''), fitDays: String(fitDays ?? ''),
});

export const newItem = (item: Pick<Item, 'id' | 'householdId' | 'kind' | 'petIds'>, now: Date): ItemFields => ({
  ...item, gearType: null, name: '', material: '', size: '', washable: true, washDays: WASH_DAYS[item.kind], fitDays: '',
  photoPath: null, addedAt: now.toISOString(), retired: false,
});

/** The item that was typed, or what is wrong with it. The same rules as the checks in the database. */
export function readItem(fields: ItemFields): { item: Item } | { errors: ItemErrors } {
  const errors: ItemErrors = {};
  const length = (text: string) => [...text.trim()].length;
  const days = (text: string, field: 'washDays' | 'fitDays') => {
    if (!text.trim()) return null;
    const count = /^\d{1,3}$/.test(text.trim()) ? Number(text) : 0;
    if (count < 1 || count > 365) errors[field] = 'Enter whole days, up to 365, or leave it empty.';
    return count;
  };
  const gearType = fields.kind === 'gear' ? fields.gearType : null;
  // Boxes that are not shown count as empty.
  const washDays = fields.washable ? days(fields.washDays, 'washDays') : null;
  const fitDays = isWorn(gearType) ? days(fields.fitDays, 'fitDays') : null;
  if (length(fields.name) < 1 || length(fields.name) > 60) errors.name = 'Enter a name of up to 60 characters.';
  if (fields.kind === 'gear' && !gearType) errors.gearType = 'Choose what it is.';
  if (length(fields.material) > 60) errors.material = 'Use up to 60 characters.';
  if (length(fields.size) > 40) errors.size = 'Use up to 40 characters.';
  if (fields.petIds.length === 0) errors.pets = 'Choose who uses it.';
  if (Object.keys(errors).length) return { errors };
  return {
    item: {
      ...fields, gearType, washDays, fitDays, name: fields.name.trim(), material: fields.material.trim(), size: fields.size.trim(),
    },
  };
}

/** A wash is not changed: it is deleted and logged again. */
export type WashWrite = { type: 'add' | 'delete'; wash: Wash };

/** The washes as they are once the writes have arrived. Safe to do again when they already have. */
export function withWashes(washes: readonly Wash[], writes: readonly WashWrite[]): Wash[] {
  const all = new Map(washes.map((wash) => [wash.id, wash]));
  for (const { type, wash } of writes) {
    if (type === 'delete') all.delete(wash.id);
    else all.set(wash.id, wash);
  }
  return [...all.values()].sort((a, b) => b.washedOn.localeCompare(a.washedOn));
}

export type Items = ReturnType<typeof createItems>;

export function createItems(client: Client) {
  return {
    /** Of every household the person is in, by name. Also the retired ones. */
    async list(): Promise<Item[]> {
      const { data, error } = await client
        .from('items')
        .select('id, household_id, kind, gear_type, name, material, size, washable, wash_days, fit_days, photo_path, created_at, retired_at, item_pets (pet_id)')
        .order('name');
      if (error) throw new CloudError('load the things', error);
      return data.map((row) => ({
        id: row.id,
        householdId: row.household_id,
        kind: row.kind as ItemKind,
        gearType: row.gear_type as GearType | null,
        name: row.name,
        material: row.material,
        size: row.size,
        washable: row.washable,
        washDays: row.wash_days,
        fitDays: row.fit_days,
        petIds: row.item_pets.map(({ pet_id }) => pet_id),
        photoPath: row.photo_path,
        addedAt: row.created_at,
        retired: row.retired_at !== null,
      }));
    },

    async save(item: Item, isNew: boolean): Promise<void> {
      const { error } = await client.rpc('save_item', {
        p_id: item.id,
        p_household: item.householdId,
        p_new: isNew,
        p_kind: item.kind,
        // These may be null. The generated types do not say so.
        p_gear_type: item.gearType as string,
        p_name: item.name,
        p_material: item.material,
        p_size: item.size,
        p_washable: item.washable,
        p_wash_days: item.washDays as number,
        p_fit_days: item.fitDays as number,
        p_pets: item.petIds,
      });
      if (error) throw new CloudError('save it', error);
    },

    setPhoto: (item: Item, photoId: string, jpeg: Blob | ArrayBuffer): Promise<void> =>
      sendPhoto(client, item, photoId, jpeg, (photo_path) => client.from('items').update({ photo_path }).eq('id', item.id)),

    /** Puts it away, or brings it back. Its history stays. */
    async retire(id: string, retired: boolean): Promise<void> {
      const { error } = await client.from('items').update({ retired_at: retired ? new Date().toISOString() : null }).eq('id', id);
      if (error) throw new CloudError('save it', error);
    },

    /** Newest first. */
    async washes(): Promise<Wash[]> {
      const { data, error } = await client
        .from('washes')
        .select('id, household_id, washed_on, washed_by, wash_items (item_id)')
        .is('deleted_at', null)
        .order('washed_on', { ascending: false });
      if (error) throw new CloudError('load the washes', error);
      return data.map((row) => ({
        id: row.id,
        householdId: row.household_id,
        washedOn: row.washed_on,
        washedBy: row.washed_by,
        itemIds: row.wash_items.map(({ item_id }) => item_id),
      }));
    },

    /** Sending the same write twice is harmless. */
    async send({ type, wash }: WashWrite): Promise<void> {
      const { error } = type === 'delete'
        ? await client.rpc('delete_wash', { p_id: wash.id })
        : await client.rpc('save_wash', {
          p_id: wash.id, p_household: wash.householdId, p_washed_on: wash.washedOn, p_washed_by: wash.washedBy as string,
          p_items: wash.itemIds,
        });
      if (error) throw new CloudError(type === 'delete' ? 'delete the wash' : 'save the wash', error);
    },

    /** Newest first. */
    async fitChecks(): Promise<FitCheck[]> {
      const { data, error } = await client
        .from('fit_checks')
        .select('id, household_id, item_id, pet_id, checked_on, result')
        .is('deleted_at', null)
        .order('checked_on', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw new CloudError('load the fit checks', error);
      return data.map((row) => ({
        id: row.id, householdId: row.household_id, itemId: row.item_id, petId: row.pet_id, checkedOn: row.checked_on,
        result: row.result as Fit,
      }));
    },

    async checkFit({ id, householdId, itemId, petId, checkedOn, result }: FitCheck): Promise<void> {
      const { error } = await client
        .from('fit_checks')
        .insert({ id, household_id: householdId, item_id: itemId, pet_id: petId, checked_on: checkedOn, result });
      if (error && error.code !== '23505') throw new CloudError('save the fit check', error);
    },

    async deleteFitCheck(id: string): Promise<void> {
      const { error } = await client.from('fit_checks').update({ deleted_at: new Date().toISOString() }).eq('id', id);
      if (error) throw new CloudError('delete the fit check', error);
    },
  };
}
