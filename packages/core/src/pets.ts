import type { Client } from './account';
import { age, isDay, type Day } from './dates';
import { CloudError } from './errors';
import type { MeasurementKind } from './measurements';
import { speciesList, speciesOf, type ModuleChoices } from './species';

export type Pet = {
  id: string;
  householdId: string;
  species: string;
  name: string;
  breed: string;
  birthDate: Day | null;
  /** Nobody knows the real day. */
  birthDateEstimated: boolean;
  allergies: string;
  modules: ModuleChoices;
  photoPath: string | null;
};

/** What the form holds. Everything about a pet except where its photo is. */
export type PetDraft = Omit<Pet, 'photoPath'>;

/** An empty form. */
export const newPet = (id: string, householdId: string): PetDraft => ({
  id, householdId, species: speciesList[0]!.id, name: '', breed: '', birthDate: null,
  birthDateEstimated: false, allergies: '', modules: {},
});

/** Such as `Dog · Beagle · about 3 years`. */
export function describePet(pet: Pick<Pet, 'species' | 'breed' | 'birthDate' | 'birthDateEstimated'>, on: Day): string {
  const old = pet.birthDate && `${pet.birthDateEstimated ? 'about ' : ''}${age(pet.birthDate, on)}`;
  return [speciesOf(pet).name, pet.breed, old].filter(Boolean).join(' · ');
}

export type Measurement = { id: string; petId: string; kind: MeasurementKind; value: number; measuredOn: Day };

export type PetErrors = { name?: string; birthDate?: string; breed?: string; allergies?: string };

/** What is wrong with the form. Empty when nothing is. The same rules as the checks on `pets`. */
export function checkPet({ name, birthDate, breed, allergies }: PetDraft, on: Day): PetErrors {
  const errors: PetErrors = {};
  const length = (text: string) => [...text.trim()].length;
  if (length(name) < 1 || length(name) > 40) errors.name = 'Enter a name of up to 40 characters.';
  if (birthDate !== null) {
    if (!isDay(birthDate) || birthDate <= '1900-01-01') errors.birthDate = 'Enter a real date.';
    else if (birthDate > on) errors.birthDate = 'The birth date cannot be in the future.';
  }
  if (length(breed) > 60) errors.breed = 'Use up to 60 characters.';
  if (length(allergies) > 500) errors.allergies = 'Use up to 500 characters.';
  return errors;
}

const BUCKET = 'pet-photos';
const COLUMNS = 'id, household_id, species, name, breed, birth_date, birth_date_estimated, allergies, modules, photo_path';

export type Pets = ReturnType<typeof createPets>;

export function createPets(client: Client) {
  return {
    /** Of every household the person is in, by name. */
    async list(): Promise<Pet[]> {
      const { data, error } = await client.from('pets').select(COLUMNS).is('archived_at', null).order('name');
      if (error) throw new CloudError('load the pets', error);
      return data.map((row) => ({
        id: row.id,
        householdId: row.household_id,
        species: row.species,
        name: row.name,
        breed: row.breed,
        birthDate: row.birth_date,
        birthDateEstimated: row.birth_date_estimated,
        allergies: row.allergies,
        modules: row.modules as ModuleChoices,
        photoPath: row.photo_path,
      }));
    },

    async add(pet: PetDraft): Promise<void> {
      const { error } = await client.from('pets').insert({ id: pet.id, household_id: pet.householdId, ...changes(pet) });
      // The first try arrived, and only its answer got lost.
      if (error && error.code !== '23505') throw new CloudError('add the pet', error);
    },

    async change(pet: PetDraft): Promise<void> {
      const { error } = await client.from('pets').update(changes(pet)).eq('id', pet.id);
      if (error) throw new CloudError('save the pet', error);
    },

    /** Hides the pet. Its history stays. */
    async archive(id: string): Promise<void> {
      const { error } = await client.from('pets').update({ archived_at: new Date().toISOString() }).eq('id', id);
      if (error) throw new CloudError('remove the pet', error);
    },

    /** `photoId` makes each photo a new file, so that no cache shows the old one. */
    async setPhoto(pet: Pet, photoId: string, jpeg: Blob | ArrayBuffer): Promise<void> {
      const path = `${pet.householdId}/${pet.id}/${photoId}.jpg`;
      const upload = await client.storage.from(BUCKET).upload(path, jpeg, { contentType: 'image/jpeg' });
      if (upload.error) throw new CloudError('send the photo', upload.error);
      const { error } = await client.from('pets').update({ photo_path: path }).eq('id', pet.id);
      if (error) throw new CloudError('save the photo', error);
      // Only tidying up. A file that stays behind does no harm.
      if (pet.photoPath) await client.storage.from(BUCKET).remove([pet.photoPath]);
    },

    /** A link that works for an hour, for people who may see the pet. */
    async photoUrl(path: string): Promise<string> {
      const { data, error } = await client.storage.from(BUCKET).createSignedUrl(path, 3600);
      if (error) throw new CloudError('load the photo', error);
      return data.signedUrl;
    },

    /** Newest first. */
    async measurements(petId: string): Promise<Measurement[]> {
      const { data, error } = await client
        .from('pet_measurements')
        .select('id, pet_id, kind, value, measured_on')
        .eq('pet_id', petId)
        .is('deleted_at', null)
        .order('measured_on', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw new CloudError('load the measurements', error);
      return data.map(({ id, pet_id, kind, value, measured_on }) => ({
        id, petId: pet_id, kind: kind as MeasurementKind, value, measuredOn: measured_on,
      }));
    },

    async measure(householdId: string, { id, petId, kind, value, measuredOn }: Measurement): Promise<void> {
      const { error } = await client
        .from('pet_measurements')
        .insert({ id, household_id: householdId, pet_id: petId, kind, value, measured_on: measuredOn });
      if (error && error.code !== '23505') throw new CloudError('save the measurement', error);
    },

    async deleteMeasurement(id: string): Promise<void> {
      const { error } = await client.from('pet_measurements').update({ deleted_at: new Date().toISOString() }).eq('id', id);
      if (error) throw new CloudError('delete the measurement', error);
    },
  };
}

const changes = (pet: PetDraft) => ({
  species: pet.species,
  name: pet.name.trim(),
  breed: pet.breed.trim(),
  birth_date: pet.birthDate,
  birth_date_estimated: pet.birthDate !== null && pet.birthDateEstimated,
  allergies: pet.allergies.trim(),
  modules: pet.modules,
});
