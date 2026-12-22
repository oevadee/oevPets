/** Written out in full, because Next.js replaces each name while it builds. */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY;

if (!url || !key) throw new Error('Copy apps/web/.env.example to .env.local and fill it in.');

export const SUPABASE_URL: string = url;
export const SUPABASE_KEY: string = key;
