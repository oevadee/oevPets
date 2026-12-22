/** Something that Supabase did not do. `message` can be shown to people. */
export class CloudError extends Error {
  /**
   * The database looked at it and said no, so trying again cannot help. Not set when the connection,
   * the session or the server failed.
   */
  readonly refused: boolean;

  constructor(what: string, readonly cause: { message: string; code?: string }) {
    const refused = /^(22|23|P0)...$/.test(cause.code ?? '');
    super(`Could not ${what}. ${refused ? 'The server did not accept it.' : 'Check your connection and try again.'}`);
    this.name = 'CloudError';
    this.refused = refused;
  }
}
