# oevPets

Food, walks, meds, toys and gear for your pets. An iPhone app for quick logging, and a web app for setup and history.

| Folder | What |
|---|---|
| `apps/mobile` | iPhone app: Expo SDK 58, iOS 27+ |
| `apps/web` | Web app: Next.js |
| `packages/core` | What both share: rules, messages and the calls to Supabase |
| `packages/data` | React hooks for the data, used by both apps |
| `supabase` | A copy of the database from [oevDB](https://github.com/oevadee/oevDB), to run it on your Mac |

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

With the database on your Mac, the phone needs the same wifi.

## Put it online

1. **Database:** the Supabase project that oevFits and oevBody use too, so that one account works in all of them. [oevDB](https://github.com/oevadee/oevDB) owns it and says how to put it online. New tables arrive there, before the app that needs them is merged.
2. **Accounts:** in that project, turn off "Confirm email" under Authentication > Sign In / Providers > Email. Supabase's own mail server is only for trying things out. Set the minimum password length to 8.
3. **Web:** import this repository in Vercel, with `apps/web` as the root directory. `apps/web/vercel.json` holds the rest. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_KEY`, the project's URL and publishable key. Every merge to `main` updates it.
4. **iPhone:** put the same two values in `apps/mobile/.env.local`, connect the phone and run `pnpm ios:release`. It then works anywhere, without your Mac. The build stops when they are missing or point at your Mac, as the app would then not share your theme and profile.

Never use the secret key in an app. The publishable one is meant to be seen, and the access rules in the database protect the data.

## Check it

| Command | What |
|---|---|
| `pnpm typecheck && pnpm test` | Types and unit tests |
| `pnpm --filter @oevpets/web build && pnpm test:web` | The web app in a browser. Once before: `pnpm --filter @oevpets/web exec playwright install chromium` |
