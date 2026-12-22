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
  },
  {
    id: 'cat',
    name: 'Cat',
    modules: { walks: 'optional' },
    measurements: ['weight', 'neck', 'chest'],
    // A collar that opens when it gets caught.
    gear: ['breakaway-collar', 'harness', 'leash', 'carrier'],
  },
];

/** For a species that this version of the app does not know yet. Only what suits every animal. */
const unknown: Species = { id: 'unknown', name: 'Pet', modules: { walks: 'hidden' }, measurements: ['weight'], gear: ['carrier'] };

export function speciesOf(pet: { species: string }): Species {
  return speciesList.find(({ id }) => id === pet.species) ?? unknown;
}

export type ModuleChoices = Partial<Record<Module, boolean>>;

export function hasModule(pet: { species: string; modules: ModuleChoices }, module: Module): boolean {
  const available = speciesOf(pet).modules[module];
  if (available === 'hidden') return false;
  return pet.modules[module] ?? available === 'on';
}
