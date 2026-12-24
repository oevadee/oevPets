import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const script = join(__dirname, 'checkRelease.mjs');
const KEY = 'sb_publishable_test';
const ONLINE = 'https://abc.supabase.co';
const values = (url: string, key = KEY) => `EXPO_PUBLIC_SUPABASE_URL=${url}\nEXPO_PUBLIC_SUPABASE_KEY=${key}\n`;

let folder: string;
beforeEach(() => void (folder = mkdtempSync(join(tmpdir(), 'release-'))));
afterEach(() => rmSync(folder, { recursive: true }));

function check(files: Record<string, string> = {}, env: Record<string, string> = {}) {
  for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text);
  const { status, stdout, stderr } = spawnSync(process.execPath, [script], {
    cwd: folder, encoding: 'utf8', env: { PATH: process.env.PATH, ...env } as unknown as NodeJS.ProcessEnv,
  });
  const said = stdout + stderr;
  expect(said).not.toContain(KEY);
  return { passes: status === 0, said };
}

test('passes with the online project, and says which one', () => {
  const { passes, said } = check({ '.env.local': values(ONLINE) });
  expect(passes).toBe(true);
  expect(said).toContain('abc.supabase.co');
});

test('stops without the file, or without one of the values', () => {
  expect(check()).toEqual({ passes: false, said: expect.stringContaining('there is no apps/mobile/.env.local') });
  const noKey = check({ '.env.local': `EXPO_PUBLIC_SUPABASE_URL=${ONLINE}` });
  expect(noKey).toEqual({ passes: false, said: expect.stringContaining('EXPO_PUBLIC_SUPABASE_KEY') });
  const noUrl = check({ '.env.local': `EXPO_PUBLIC_SUPABASE_KEY=${KEY}\nEXPO_PUBLIC_SUPABASE_URL=` });
  expect(noUrl).toEqual({ passes: false, said: expect.stringContaining('EXPO_PUBLIC_SUPABASE_URL') });
  expect(check({ '.env.local': values('abc') }).passes).toBe(false);
});

test.each([
  'http://127.0.0.1:54321', 'http://localhost:54321', 'http://my-mac.local:54321', 'http://My-Mac.local.:54321', 'http://my-mac:54321',
  'http://10.0.0.5', 'http://172.16.0.1', 'http://172.31.255.1', 'http://192.168.1.20:54321', 'http://169.254.3.4', 'http://0.0.0.0',
  'http://[::1]:54321', 'http://[fd12::1]', 'http://[fe80::1]',
])('stops at %s, unless that is what somebody wants', (url) => {
  const files = { '.env.local': values(url) };
  expect(check(files)).toEqual({ passes: false, said: expect.stringContaining('OEVPETS_LOCAL_RELEASE=1') });
  expect(check(files, { OEVPETS_LOCAL_RELEASE: '1' }).passes).toBe(true);
});

test.each(['http://172.15.0.1', 'http://172.32.0.1', 'https://11.1.1.1', 'https://local.example.com', 'https://10.example.com'])(
  '%s is not local', (url) => expect(check({ '.env.local': values(url) }).passes).toBe(true),
);

test('takes the values from where Expo does, in the same order', () => {
  const local = values('http://localhost:54321');
  expect(check({}, { EXPO_PUBLIC_SUPABASE_URL: ONLINE, EXPO_PUBLIC_SUPABASE_KEY: KEY }).passes).toBe(true);
  expect(check({ '.env.local': values(ONLINE), '.env': local }).passes).toBe(true);
  expect(check({ '.env.local': values(ONLINE) }, { EXPO_PUBLIC_SUPABASE_URL: 'http://localhost' }).passes).toBe(false);
  expect(check({ '.env.local': values(ONLINE), '.env.production.local': local }).passes).toBe(false);
});
