import type { MeasurementKind } from './measurements';

/** Parts of the app that not every pet needs. Food and meds are for all of them. */
export type Module = 'walks';

/** `optional` is off until somebody turns it on for one pet. */
export type Availability = 'on' | 'optional' | 'hidden';

export type GearType = 'collar' | 'breakaway-collar' | 'leash' | 'harness' | 'coat' | 'muzzle' | 'carrier';

export type Species = {
  id: string;
  name: string;
  modules: Record<Module, Availability>;
  measurements: readonly MeasurementKind[];
  gear: readonly GearType[];
  /** How many fingers should fit under a collar, for a species that wears one. */
  collarFingers: 'one finger' | 'two fingers' | null;
};

/**
 * What each species can do. Screens ask this list and never look at a species by name, so a new one
 * is one more entry here.
 */
export const speciesList: readonly Species[] = [
  {
    id: 'dog',
    name: 'Dog',
    modules: { walks: 'on' },
    measurements: ['weight', 'neck', 'chest', 'back'],
    gear: ['collar', 'leash', 'harness', 'coat', 'muzzle', 'carrier'],
    // Both from animalhumanesociety.org.
    collarFingers: 'two fingers',
  },
  {
    id: 'cat',
    name: 'Cat',
    modules: { walks: 'optional' },
    measurements: ['weight', 'neck', 'chest'],
    // A collar that opens when it gets caught.
    gear: ['breakaway-collar', 'harness', 'leash', 'carrier'],
    collarFingers: 'one finger',
  },
];

/** For a species that this version of the app does not know yet. Only what suits every animal. */
const unknown: Species = { id: 'unknown', name: 'Pet', modules: { walks: 'hidden' }, measurements: ['weight'], gear: ['carrier'], collarFingers: null };

export function speciesOf(pet: { species: string }): Species {
  return speciesList.find(({ id }) => id === pet.species) ?? unknown;
}

export type ModuleChoices = Partial<Record<Module, boolean>>;

export function hasModule(pet: { species: string; modules: ModuleChoices }, module: Module): boolean {
  const available = speciesOf(pet).modules[module];
  if (available === 'hidden') return false;
  return pet.modules[module] ?? available === 'on';
}

export const gearNames: Record<GearType, string> = {
  collar: 'Collar', 'breakaway-collar': 'Breakaway collar', leash: 'Leash', harness: 'Harness', coat: 'Coat', muzzle: 'Muzzle',
  carrier: 'Carrier',
};

/** The gear that suits these pets, in the order of the list above. */
export const gearFor = (pets: readonly { species: string }[]): GearType[] =>
  (Object.keys(gearNames) as GearType[]).filter((type) => pets.some((pet) => speciesOf(pet).gear.includes(type)));

/** Whether a pet wears it, so that it has to fit. */
export const isWorn = (type: GearType | null): boolean => type !== null && type !== 'leash' && type !== 'carrier';

export const isCollar = (type: GearType | null): boolean => type === 'collar' || type === 'breakaway-collar';

/** How a collar should sit on a pet. Null for other gear, and where we know no rule. */
export function collarHint(pet: { species: string }, type: GearType | null): string | null {
  const fingers = isCollar(type) && speciesOf(pet).collarFingers;
  return fingers ? `You should get ${fingers} under the collar, and it should not slip over the head.` : null;
}
