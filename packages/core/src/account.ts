import type { AuthError, SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database';
import type { Profile, SaveProfileResult } from './profile';

/** The tables of oevPets have their own schema, as other apps share the database. Every client passes this. */
export const DB = { schema: 'pets' } as const;

export type Client = SupabaseClient<Database, 'pets'>;

/** `offline` is any answer that says nothing about what was typed. */
export type SignInResult = 'ok' | 'wrong-password' | 'unconfirmed' | 'busy' | 'offline';
/** `confirm`: the account exists, and waits for the link in the email. */
export type SignUpResult = 'ok' | 'confirm' | 'exists' | 'weak-password' | 'bad-email' | 'busy' | 'offline';

export type Account = ReturnType<typeof createAccount>;

/** Signing in and the own profile, the same on the iPhone and the web. Each app passes its own client. */
export function createAccount(client: Client) {
  return {
    async signIn(email: string, password: string): Promise<SignInResult> {
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (!error) return 'ok';
      if (error.code === 'email_not_confirmed') return 'unconfirmed';
      if (error.status === 429) return 'busy';
      return isRefusal(error) ? 'wrong-password' : 'offline';
    },

    async signUp(email: string, password: string): Promise<SignUpResult> {
      const { data, error } = await client.auth.signUp({ email: email.trim(), password });
      if (!error) return data.session ? 'ok' : 'confirm';
      if (error.code === 'user_already_exists' || error.code === 'email_exists') return 'exists';
      if (error.code === 'weak_password') return 'weak-password';
      if (error.status === 429) return 'busy';
      return isRefusal(error) ? 'bad-email' : 'offline';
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
          .select('user_id, username, display_name')
          .eq('user_id', userId) // People of the same household can be read too.
          .maybeSingle();
        if (error) throw new Error(`Could not load the profile (${error.code})`);
        return data && { userId: data.user_id, username: data.username, displayName: data.display_name };
      };
      const profile = await own();
      if (profile) return profile;
      const { data: started, error } = await client.rpc('start_profile');
      if (error) throw new Error(`Could not start the profile (${error.code})`);
      return started ? own() : null;
    },

    async saveProfile(username: string, displayName: string): Promise<SaveProfileResult> {
      const { data, error } = await client.rpc('save_profile', { p_username: username, p_display_name: displayName });
      return error ? 'offline' : (data as SaveProfileResult);
    },
  };
}

const isRefusal = ({ status = 0 }: AuthError): boolean => status >= 400 && status < 500;
