import type { Client } from './account';
import type { Database } from './database';

type Functions = Database['pets']['Functions'];
type Name = 'my_settings' | 'save_settings';

/**
 * How the design system reads and saves the theme of the account, which every oev app shares. It decides what to send;
 * this only passes it on. Throws when there is no answer, and the design system tries again later.
 */
export function createSettingsCall(client: Client) {
  return async (name: Name, args: Record<string, unknown>): Promise<unknown> => {
    const { data, error } = await client.rpc(name, args as Functions[Name]['Args']);
    if (error) throw new Error(`Could not reach the settings (${error.code})`);
    return data;
  };
}
