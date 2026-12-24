import type { AuthError, SupabaseClient } from '@supabase/supabase-js';

import { avatarUrl, saveAvatar } from './avatars';
import type { Database } from './database';
import type { KnownProfile, Profile, SaveProfileResult } from './profile';

/** The tables of oevPets have their own schema, as other apps share the database. Every client passes this. */
export const DB = { schema: 'pets' } as const;

export type Client = SupabaseClient<Database, 'pets'>;

/** Nothing that was typed is wrong: too many tries, no connection, or no good answer. */
type NoAnswer = 'busy' | 'offline' | 'unavailable';
export type SignInResult = 'ok' | 'wrong-password' | 'unconfirmed' | NoAnswer;
/** `confirm`: the account exists, and waits for the link in the email. */
export type SignUpResult = 'ok' | 'confirm' | 'exists' | 'weak-password' | 'bad-email' | 'closed' | NoAnswer;
export type ForgotResult = 'sent' | 'bad-email' | NoAnswer;

/** The links in emails go here. It asks for the new password, which is the same for every app. */
const PASSWORD_PAGE = 'https://oev-fits.vercel.app';

export type Account = ReturnType<typeof createAccount>;

/** Signing in and the own profile, the same on the iPhone and the web. Each app passes its own client. */
export function createAccount(client: Client) {
  return {
    async signIn(email: string, password: string): Promise<SignInResult> {
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (!error) return 'ok';
      if (error.code === 'email_not_confirmed') return 'unconfirmed';
      return isRefusal(error) ? 'wrong-password' : noAnswer(error);
    },

    async signUp(email: string, password: string): Promise<SignUpResult> {
      const { data, error } = await client.auth.signUp({ email: email.trim(), password });
      if (!error) return data.session ? 'ok' : 'confirm';
      if (error.code === 'user_already_exists' || error.code === 'email_exists') return 'exists';
      if (error.code === 'weak_password') return 'weak-password';
      if (error.code === 'signup_disabled' || error.code === 'email_provider_disabled') return 'closed';
      return isRefusal(error) ? 'bad-email' : noAnswer(error);
    },

    /** Sends a link for a new password. The answer is the same when there is no such account. */
    async forgot(email: string): Promise<ForgotResult> {
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: PASSWORD_PAGE });
      if (!error) return 'sent';
      return isRefusal(error) ? 'bad-email' : noAnswer(error);
    },

    /** Only on this device. Works without a connection too. */
    async signOut(): Promise<void> {
      await client.auth.signOut({ scope: 'local' });
    },

    /**
     * Null before a username was chosen. Somebody who chose one in another app gets their profile here.
     * Throws when there is no answer.
     */
    async profile(userId: string): Promise<Profile | null> {
      const own = async () => {
        const { data, error } = await client
          .from('profiles')
          .select('user_id, username, display_name, avatar_path')
          .eq('user_id', userId) // People of the same household can be read too.
          .maybeSingle();
        if (error) throw new Error(`Could not load the profile (${error.code})`);
        return data && {
          userId: data.user_id, username: data.username, displayName: data.display_name, pictureUrl: avatarUrl(client, data.avatar_path),
        };
      };
      const profile = await own();
      if (profile) return profile;
      const { data: started, error } = await client.rpc('start_profile');
      if (error) throw new Error(`Could not start the profile (${error.code})`);
      return started ? own() : null;
    },

    /** For somebody without a username here, who may have a name from another app. Knows nothing when there is no answer. */
    async knownProfile(): Promise<KnownProfile> {
      const { data } = await client.rpc('my_profile');
      const known = data as { displayName: string | null; username: string | null } | null;
      return { name: known?.displayName ?? null, username: known?.username ?? null };
    },

    async saveProfile(username: string, displayName: string): Promise<SaveProfileResult> {
      const { data, error, status } = await client.rpc('save_profile', { p_username: username, p_display_name: displayName });
      if (error) return status ? 'unavailable' : 'offline';
      return data as SaveProfileResult;
    },

    /** The picture of this person in every app. `photoId` is a new random id. Null takes the picture away. */
    savePicture: (userId: string, photoId: string, jpeg: Blob | ArrayBuffer | null): Promise<void> =>
      saveAvatar(client, userId, photoId, jpeg),
  };
}

const isRefusal = ({ status = 0 }: AuthError): boolean => status >= 400 && status < 500 && status !== 429;

const noAnswer = ({ status }: AuthError): NoAnswer => (status === 429 ? 'busy' : status ? 'unavailable' : 'offline');
