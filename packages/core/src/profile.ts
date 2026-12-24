/** `pictureUrl` is null without a picture. The name, username and picture are the same in every oev app. */
export type Profile = { userId: string; username: string; displayName: string; pictureUrl: string | null };

/** `offline` and `unavailable` say nothing about what was typed: no connection, or no good answer. */
export type SaveProfileResult = 'ok' | 'taken' | 'bad-username' | 'bad-name' | 'offline' | 'unavailable';

/** What another app knows of somebody who is new here. */
export type KnownProfile = { name: string | null; username: string | null };
