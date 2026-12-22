/** Something that Supabase did not do. `message` can be shown to people. */
export class CloudError extends Error {
  constructor(what: string, readonly cause: { message: string; code?: string }) {
    super(`Could not ${what}. Check your connection and try again.`);
    this.name = 'CloudError';
  }
}
