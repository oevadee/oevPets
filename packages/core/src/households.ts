import type { Client } from './account';
import { avatarUrl } from './avatars';
import { CloudError } from './errors';

export type Role = 'owner' | 'member';
export type Person = { userId: string; username: string; displayName: string; pictureUrl: string | null; role: Role };
export type Household = { id: string; name: string; timeZone: string; people: Person[] };
export type Invite = { code: string; expiresAt: string };
export type JoinResult = 'ok' | 'already' | 'bad-code';
export type LeaveResult = 'ok' | 'last-owner';

export const joinMessages: Record<Exclude<JoinResult, 'ok'>, string> = {
  already: 'You are in this household already.',
  'bad-code': 'This code does not work. It may be used or older than a week. Ask for a new one.',
};

export const LAST_OWNER = 'You are the only owner, so you cannot leave.';

export function checkHouseholdName(name: string): string | null {
  const { length } = [...name.trim()];
  return length >= 1 && length <= 40 ? null : 'Enter a name of up to 40 characters.';
}

/** `ABCD2345` as `ABCD-2345`, which is easier to read out. The dash may be typed or left out. */
export const formatCode = (code: string): string => `${code.slice(0, 4)}-${code.slice(4)}`;

export const isOwner = (household: Household, userId: string): boolean =>
  household.people.some((person) => person.userId === userId && person.role === 'owner');

export type Households = ReturnType<typeof createHouseholds>;

export function createHouseholds(client: Client) {
  return {
    async list(): Promise<Household[]> {
      const { data, error } = await client
        .from('households')
        .select('id, name, time_zone, household_members (role, joined_at, profiles (user_id, username, display_name, avatar_path))')
        .order('created_at');
      if (error) throw new CloudError('load your household', error);
      return data.map(({ id, name, time_zone, household_members }) => ({
        id,
        name,
        timeZone: time_zone,
        people: [...household_members]
          .sort((a, b) => a.joined_at.localeCompare(b.joined_at))
          .map(({ role, profiles }) => ({
            userId: profiles.user_id,
            username: profiles.username,
            displayName: profiles.display_name,
            pictureUrl: avatarUrl(client, profiles.avatar_path),
            role: role as Role,
          })),
      }));
    },

    /** The id comes from the app, so that trying again after a lost answer makes no second household. */
    async create(id: string, name: string, timeZone: string): Promise<void> {
      const { error } = await client.rpc('create_household', { p_id: id, p_name: name.trim(), p_time_zone: timeZone });
      if (error) throw new CloudError('make the household', error);
    },

    async invite(householdId: string): Promise<Invite> {
      const { data, error } = await client.rpc('create_invite', { p_household: householdId }).single();
      if (error) throw new CloudError('make a code', error);
      return { code: data.code, expiresAt: data.expires_at };
    },

    async join(code: string): Promise<JoinResult> {
      const { data, error } = await client.rpc('join_household', { p_code: code });
      if (error) throw new CloudError('join the household', error);
      return data as JoinResult;
    },

    /** The person themselves, or somebody else when an owner asks. */
    async remove(householdId: string, userId: string): Promise<LeaveResult> {
      const { data, error } = await client.rpc('remove_from_household', { p_household: householdId, p_user: userId });
      if (error) throw new CloudError('change the household', error);
      return data as LeaveResult;
    },
  };
}
