import type { Client } from './account';
import { avatarUrl } from './avatars';
import { CloudError } from './errors';
import type { Pet } from './pets';

/** `sent` and `received` are requests that nobody has answered yet. */
export type FriendState = 'friend' | 'sent' | 'received' | 'blocked';
export type Friend = { userId: string; username: string; displayName: string; pictureUrl: string | null; state: FriendState };
export type RequestResult = 'sent' | 'friend' | 'unknown' | 'blocked' | 'too-many';

/** All that friends see of a pet. */
export type FriendPet = Pick<Pet, 'id' | 'name' | 'species' | 'breed' | 'photoPath'> & { friendId: string };

export const requestMessages: Record<RequestResult, string> = {
  sent: 'Your request is sent.',
  friend: 'You are friends now.',
  unknown: 'There is nobody with this username.',
  blocked: 'You blocked this person. Unblock them first.',
  'too-many': 'You have many open requests. Wait for some answers, or take some back.',
};

export const SHOWN_NOTE = 'Your friends see the name, type, breed and photo of the pets you turn on here. Beyond that, they see only what you share.';
export const REMOVE_NOTE = 'You will no longer see each other\u2019s pets and posts. They are not told.';
export const BLOCK_NOTE = 'You will no longer be friends or see each other\u2019s posts, and they cannot find you or ask again. They are not told.';

export type Friends = ReturnType<typeof createFriends>;

export function createFriends(client: Client) {
  return {
    /** By name. Also open requests, and people this person blocked. */
    async list(): Promise<Friend[]> {
      const { data, error } = await client.rpc('my_friends');
      if (error) throw new CloudError('load your friends', error);
      return data.map(({ user_id, username, display_name, avatar_path, state }) => ({
        userId: user_id, username, displayName: display_name, pictureUrl: avatarUrl(client, avatar_path), state: state as FriendState,
      }));
    },

    /** Accepts at once when the other side asked already. */
    async request(username: string): Promise<RequestResult> {
      // People write it as they see it.
      const { data, error } = await client.rpc('request_friend', { p_username: username.trim().replace(/^@/, '') });
      if (error) throw new CloudError('send the request', error);
      return data as RequestResult;
    },

    /** Harmless when the request was taken back. */
    async accept(userId: string): Promise<void> {
      const { error } = await client.rpc('accept_friend', { p_user: userId });
      if (error) throw new CloudError('accept the request', error);
    },

    /** Ends a friendship, declines a request or takes one back. */
    async remove(userId: string): Promise<void> {
      const { error } = await client.rpc('remove_friend', { p_user: userId });
      if (error) throw new CloudError('do that', error);
    },

    async block(userId: string): Promise<void> {
      const { error } = await client.rpc('block_person', { p_user: userId });
      if (error) throw new CloudError('block them', error);
    },

    async unblock(userId: string): Promise<void> {
      const { error } = await client.rpc('unblock_person', { p_user: userId });
      if (error) throw new CloudError('unblock them', error);
    },

    /** What friends show, by name. */
    async pets(): Promise<FriendPet[]> {
      const { data, error } = await client.rpc('friend_pets');
      if (error) throw new CloudError('load the pets of your friends', error);
      return data.map(({ friend_id, id, name, species, breed, photo_path }) => ({
        friendId: friend_id, id, name, species, breed, photoPath: photo_path,
      }));
    },

    /** The ids of the pets that this person shows to their friends. */
    async shown(): Promise<string[]> {
      const { data, error } = await client.from('shown_pets').select('pet_id');
      if (error) throw new CloudError('load what your friends see', error);
      return data.map(({ pet_id }) => pet_id);
    },

    async show({ id, householdId }: Pick<Pet, 'id' | 'householdId'>, shown: boolean): Promise<void> {
      const { error } = shown
        ? await client.from('shown_pets').insert({ household_id: householdId, pet_id: id })
        : await client.from('shown_pets').delete().eq('pet_id', id);
      if (error && error.code !== '23505') throw new CloudError(shown ? 'show the pet' : 'hide the pet', error);
    },
  };
}
