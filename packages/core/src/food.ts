import type { Client } from './account';
import { addDays, type Day } from './dates';
import { CloudError } from './errors';

export type Food = {
  id: string;
  householdId: string;
  name: string;
  isTreat: boolean;
  /** Grams. Null when nobody has entered a pack. Below zero when more was fed than was entered. */
  left: number | null;
};
export type FoodDraft = Omit<Food, 'left'>;

/** A meal that a pet gets every day. `at` is the time at home, such as `08:00`. */
export type Plan = { id: string; householdId: string; petId: string; foodId: string; at: string; grams: number };

/** Something a pet ate. `plan` is the meal it was and the day at home, or null for something extra. */
export type Feeding = {
  id: string;
  householdId: string;
  petId: string;
  foodId: string;
  grams: number;
  fedAt: string;
  /** Null when that person deleted their account. */
  fedBy: string | null;
  plan: { id: string; day: Day } | null;
};

/** `pack` adds to what is left. `count` replaces it. */
export type StockKind = 'pack' | 'count';

export function checkFoodName(name: string): string | null {
  const { length } = [...name.trim()];
  return length >= 1 && length <= 60 ? null : 'Enter a name of up to 60 characters.';
}

/** Whole grams that were typed. Null when it is no sensible number. */
export function parseGrams(text: string, { min = 1, max = 10_000 } = {}): number | null {
  const typed = text.trim();
  if (!/^\d{1,6}$/.test(typed)) return null;
  return Number(typed) >= min && Number(typed) <= max ? Number(typed) : null;
}

/** `850 g` or `1.9 kg`. */
export const formatGrams = (grams: number): string =>
  Math.abs(grams) < 1000 ? `${grams} g` : `${Number((grams / 1000).toFixed(1))} kg`;

/** The last day that is covered when every pet eats as planned. Null when that cannot be known. */
export function lastsUntil(food: Food, plans: readonly Plan[], today: Day): Day | null {
  const daily = plans.filter(({ foodId }) => foodId === food.id).reduce((sum, { grams }) => sum + grams, 0);
  if (food.left === null || daily === 0) return null;
  return addDays(today, Math.max(0, Math.floor(food.left / daily)));
}

export type Meal = { plan: Plan; fed: Feeding[] };

/** The meals of a pet on a day in their order, and what it ate besides. */
export function mealsOf(petId: string, plans: readonly Plan[], feedings: readonly Feeding[], day: Day, dayOf: (feeding: Feeding) => Day) {
  const mine = feedings.filter((feeding) => feeding.petId === petId);
  const meals: Meal[] = plans
    .filter((plan) => plan.petId === petId)
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((plan) => ({ plan, fed: mine.filter((feeding) => feeding.plan?.id === plan.id && feeding.plan.day === day) }));
  const shown = new Set(meals.flatMap(({ fed }) => fed));
  return { meals, extras: mine.filter((feeding) => !shown.has(feeding) && (feeding.plan?.day ?? dayOf(feeding)) === day) };
}

/** One tap: a meal exactly as it is planned. */
export const feedAsPlanned = (plan: Plan, feeding: Pick<Feeding, 'id' | 'fedAt' | 'fedBy'>, day: Day): Feeding => ({
  ...feeding, householdId: plan.householdId, petId: plan.petId, foodId: plan.foodId, grams: plan.grams, plan: { id: plan.id, day },
});

/** What the form holds: a feeding with the grams as they were typed. */
export type FeedingFields = Omit<Feeding, 'grams'> & { grams: string };
export type FeedingErrors = { petId?: string; foodId?: string; grams?: string; fedAt?: string };

export function readFeeding(fields: FeedingFields, now: Date): { feeding: Feeding } | { errors: FeedingErrors } {
  const errors: FeedingErrors = {};
  const grams = parseGrams(fields.grams);
  const at = Date.parse(fields.fedAt);
  if (!fields.petId) errors.petId = 'Choose who ate.';
  if (!fields.foodId) errors.foodId = 'Choose what it was.';
  if (grams === null) errors.grams = 'Enter whole grams, up to 10000.';
  if (Number.isNaN(at)) errors.fedAt = 'Enter when it was.';
  else if (at > now.getTime()) errors.fedAt = 'This cannot be in the future.';
  return grams === null || Object.keys(errors).length ? { errors } : { feeding: { ...fields, grams } };
}

export type FeedingWrite = { type: 'add' | 'change' | 'delete'; feeding: Feeding };

/** The feedings as they are once the writes have arrived. Safe to do again when they already have. */
export function withFeedings(feedings: readonly Feeding[], writes: readonly FeedingWrite[]): Feeding[] {
  const all = new Map(feedings.map((feeding) => [feeding.id, feeding]));
  for (const { type, feeding } of writes) {
    if (type === 'delete') all.delete(feeding.id);
    else all.set(feeding.id, feeding);
  }
  return [...all.values()].sort((a, b) => Date.parse(b.fedAt) - Date.parse(a.fedAt));
}

/** What is left once the writes have arrived. `feedings` are those that `left` already counts. */
export function withFed(foods: readonly Food[], feedings: readonly Feeding[], writes: readonly FeedingWrite[]): Food[] {
  const after = new Map(withFeedings(feedings, writes).map((feeding) => [feeding.id, feeding]));
  const before = new Map(feedings.map((feeding) => [feeding.id, feeding]));
  const touched = new Set(writes.map(({ feeding }) => feeding.id));
  return foods.map((food) => {
    if (food.left === null) return food;
    const eaten = (feeding: Feeding | undefined) => (feeding?.foodId === food.id ? feeding.grams : 0);
    const more = [...touched].reduce((sum, id) => sum + eaten(after.get(id)) - eaten(before.get(id)), 0);
    return more ? { ...food, left: food.left - more } : food;
  });
}

export type Foods = ReturnType<typeof createFoods>;

export function createFoods(client: Client) {
  return {
    /** Of every household the person is in, by name. */
    async list(): Promise<Food[]> {
      const { data, error } = await client.from('food_list').select('id, household_id, name, is_treat, left_grams').order('name');
      if (error) throw new CloudError('load the foods', error);
      // The generated types of a view say that anything can be null.
      return data.map((row) => ({
        id: row.id!, householdId: row.household_id!, name: row.name!, isTreat: row.is_treat!, left: row.left_grams,
      }));
    },

    async add(food: FoodDraft): Promise<void> {
      const { error } = await client
        .from('foods')
        .insert({ id: food.id, household_id: food.householdId, name: food.name.trim(), is_treat: food.isTreat });
      if (error && error.code !== '23505') throw new CloudError('add the food', error);
    },

    async change(food: FoodDraft): Promise<void> {
      const { error } = await client.from('foods').update({ name: food.name.trim(), is_treat: food.isTreat }).eq('id', food.id);
      if (error) throw new CloudError('save the food', error);
    },

    /** Hides the food, and ends the meals with it first. What was fed stays. */
    async archive(id: string): Promise<void> {
      const archived_at = new Date().toISOString();
      const meals = await client.from('feeding_plans').update({ archived_at }).eq('food_id', id).is('archived_at', null);
      if (meals.error) throw new CloudError('remove the food', meals.error);
      const { error } = await client.from('foods').update({ archived_at }).eq('id', id);
      if (error) throw new CloudError('remove the food', error);
    },

    async addStock(food: FoodDraft, stock: { id: string; kind: StockKind; grams: number }): Promise<void> {
      const { error } = await client.from('food_stock').insert({ ...stock, household_id: food.householdId, food_id: food.id });
      if (error && error.code !== '23505') throw new CloudError('save the stock', error);
    },

    async plans(): Promise<Plan[]> {
      const { data, error } = await client
        .from('feeding_plans')
        .select('id, household_id, pet_id, food_id, at, grams')
        .is('archived_at', null)
        .order('at');
      if (error) throw new CloudError('load the meals', error);
      return data.map((row) => ({
        id: row.id, householdId: row.household_id, petId: row.pet_id, foodId: row.food_id, at: row.at.slice(0, 5), grams: row.grams,
      }));
    },

    async addPlan({ id, householdId, petId, foodId, at, grams }: Plan): Promise<void> {
      const { error } = await client
        .from('feeding_plans')
        .insert({ id, household_id: householdId, pet_id: petId, food_id: foodId, at, grams });
      if (error && error.code !== '23505') throw new CloudError('add the meal', error);
    },

    async archivePlan(id: string): Promise<void> {
      const { error } = await client.from('feeding_plans').update({ archived_at: new Date().toISOString() }).eq('id', id);
      if (error) throw new CloudError('remove the meal', error);
    },

    /** Newest first. */
    async feedings(since: Date): Promise<Feeding[]> {
      const { data, error } = await client
        .from('feedings')
        .select('id, household_id, pet_id, food_id, grams, fed_at, fed_by, plan_id, plan_day')
        .is('deleted_at', null)
        .gte('fed_at', since.toISOString())
        .order('fed_at', { ascending: false });
      if (error) throw new CloudError('load the feedings', error);
      return data.map((row) => ({
        id: row.id,
        householdId: row.household_id,
        petId: row.pet_id,
        foodId: row.food_id,
        grams: row.grams,
        fedAt: row.fed_at,
        fedBy: row.fed_by,
        plan: row.plan_id && row.plan_day ? { id: row.plan_id, day: row.plan_day } : null,
      }));
    },

    /** Sending the same write twice is harmless. */
    async send({ type, feeding }: FeedingWrite): Promise<void> {
      if (type === 'delete') {
        const { error } = await client.rpc('delete_feeding', { p_id: feeding.id });
        if (error) throw new CloudError('delete the feeding', error);
        return;
      }
      const { error } = await client.rpc('save_feeding', {
        p_id: feeding.id,
        p_household: feeding.householdId,
        p_new: type === 'add',
        p_pet: feeding.petId,
        p_food: feeding.foodId,
        p_grams: feeding.grams,
        p_fed_at: feeding.fedAt,
        // These may be null. The generated types do not say so.
        p_fed_by: feeding.fedBy as string,
        p_plan: (feeding.plan?.id ?? null) as string,
        p_plan_day: (feeding.plan?.day ?? null) as string,
      });
      if (error) throw new CloudError('save the feeding', error);
    },
  };
}
