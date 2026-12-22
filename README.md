# oevPets

Food, walks, meds, toys and gear for your pets. An iPhone app for quick logging, and a web app for setup and history.

| Folder | What |
|---|---|
| `apps/mobile` | iPhone app: Expo SDK 58, iOS 17+ |
| `apps/web` | Web app: Next.js |
| `packages/core` | What both share: rules, messages and the calls to Supabase |
| `packages/data` | React hooks for the data, used by both apps |
| `supabase` | Database, with tests of who may see what |

## Run it

You need Node 26, pnpm and Docker. For the iPhone app also Xcode.

```bash
pnpm install
pnpm db:start                                      # prints the publishable key
cp apps/web/.env.example apps/web/.env.local       # paste the key here
cp apps/mobile/.env.example apps/mobile/.env.local # and here
pnpm web                                           # http://localhost:3000
```

For the iPhone, put your Mac's name in `apps/mobile/.env.local`, connect the phone and run `pnpm ios`. `pnpm ios:release` makes a version that works without the Mac's dev server. With a free Apple ID it stops opening after 7 days: run it again.

Everything is stored on your Mac for now, so the phone needs the same wifi.

## Check it

| Command | What |
|---|---|
| `pnpm typecheck && pnpm test` | Types and unit tests |
| `pnpm db:test` | Who may read and write what, on a real database |
| `pnpm --filter @oevpets/web build && pnpm test:web` | The web app in a browser. Once before: `pnpm --filter @oevpets/web exec playwright install chromium` |
