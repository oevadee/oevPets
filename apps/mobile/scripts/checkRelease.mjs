// Runs before a release build, which carries the address of the database for good. With the one of a Mac, the app
// works only next to that Mac, and never has the theme and the profile of the other oev apps.
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const OVERRIDE = 'OEVPETS_LOCAL_RELEASE';
const URL_NAME = 'EXPO_PUBLIC_SUPABASE_URL';
const KEY_NAME = 'EXPO_PUBLIC_SUPABASE_KEY';

/** Where Expo looks for a release, first come first served. What the terminal sets goes before all of them. */
const FILES = ['.env.production.local', '.env.local', '.env.production', '.env'];

function read(file) {
  try {
    return parseEnv(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function stop(problem) {
  console.error(`No release build: ${problem}`);
  process.exit(1);
}

/** An address that only works on this Mac or in this home. */
function isLocal(host) {
  if (host.startsWith('[')) return /^\[(::1?\]|::ffff:|f[cd]|fe[89ab])/.test(host);
  if (/^\d+(\.\d+){3}$/.test(host)) return /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host);
  const name = host.replace(/\.$/, '');
  return !name.includes('.') || /\.(local|localhost)$/.test(name);
}

const files = FILES.map(read);
const env = Object.assign({}, ...files.toReversed(), process.env);
const missing = [URL_NAME, KEY_NAME].filter((name) => !env[name]?.trim());
if (missing.length) {
  const where = files[1] ? 'apps/mobile/.env.local has no' : 'there is no apps/mobile/.env.local with';
  stop(`${where} ${missing.join(' and ')}. "Put it online" in the README says what goes in.`);
}
if (!URL.canParse(env[URL_NAME])) stop(`${URL_NAME} is not an address. It looks like https://<project>.supabase.co.`);

const { host, hostname } = new URL(env[URL_NAME]);
if (isLocal(hostname)) {
  if (process.env[OVERRIDE] !== '1') {
    stop(
      `${URL_NAME} is ${host}, which is on your Mac or your wifi. The app could not share the theme and profile with your ` +
        `other oev apps. Use the address of the online project, or run it with ${OVERRIDE}=1 if this is what you want.`,
    );
  }
  console.warn(`This build works only while the phone reaches ${host}.`);
}
console.log(`Release build with the database at ${host}`);
