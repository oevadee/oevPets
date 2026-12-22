export type Profile = { userId: string; username: string; displayName: string };

export type SaveProfileResult = 'ok' | 'taken' | 'bad-username' | 'bad-name' | 'offline';

/** As the database keeps it: without spaces around it, in lowercase. */
export const cleanUsername = (username: string): string => username.trim().toLowerCase();

const BAD_USERNAME = 'Use 3 to 20 letters, numbers, dots or underscores.';
const BAD_NAME = 'Enter a name of up to 40 characters.';

/** What is wrong with it, or null. The same rule as the check on `profiles.username`. */
export function checkUsername(username: string): string | null {
  return /^[a-z0-9_.]{3,20}$/.test(cleanUsername(username)) ? null : BAD_USERNAME;
}

export function checkDisplayName(name: string): string | null {
  // Counts characters as Postgres does, so an emoji is one.
  const { length } = [...name.trim()];
  return length >= 1 && length <= 40 ? null : BAD_NAME;
}

export const profileMessages: Record<Exclude<SaveProfileResult, 'ok'>, string> = {
  taken: 'Somebody already has this username.',
  'bad-username': BAD_USERNAME,
  'bad-name': BAD_NAME,
  offline: 'Could not save. Check your connection and try again.',
};
