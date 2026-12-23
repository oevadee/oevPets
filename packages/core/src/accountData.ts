import type { Client } from './account';
import { CloudError } from './errors';
import { createHouseholds, isOwner, type Household } from './households';
import { deletePhotos, deletePostPhotos } from './photos';

/** Nobody else is in it, so it goes when this person deletes their account. */
const isAlone = (household: Household, userId: string): boolean => household.people.every((person) => person.userId === userId);

/** What deleting the account does to a household. The rules themselves are in `delete_account` in the database. */
export function describeLeaving(household: Household, userId: string): string {
  if (isAlone(household, userId)) {
    return `${household.name} is deleted, with its pets, their history and their photos.`;
  }
  const stays = `${household.name} stays for the others. What you logged there stays too, without your name.`;
  const others = household.people.filter((person) => person.userId !== userId);
  if (!isOwner(household, userId) || others.some((person) => person.role === 'owner')) return stays;
  return `${stays} ${others[0]!.displayName} becomes the owner.`; // The first is the one who has been there longest.
}

export type AccountData = ReturnType<typeof createAccountData>;

export function createAccountData(client: Client) {
  return {
    /** Everything that this person can see, as the text of a JSON file. */
    async export(): Promise<string> {
      const { data, error } = await client.rpc('export_data');
      if (error) throw new CloudError('collect your data', error);
      return JSON.stringify(data, null, 2);
    },

    /** For good. Harmless to repeat. */
    async deleteAccount(userId: string): Promise<void> {
      // Asked anew, as somebody may have joined since the app loaded it.
      for (const household of await createHouseholds(client).list()) {
        if (isAlone(household, userId)) await deletePhotos(client, household.id);
      }
      await deletePostPhotos(client, userId);
      const { error } = await client.rpc('delete_account');
      if (error) throw new CloudError('delete your account', error);
    },
  };
}
