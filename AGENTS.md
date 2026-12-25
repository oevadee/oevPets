# oevPets

Pet care app: an iPhone app (Expo SDK 58, iOS 27+) and a web app (Next.js App Router) on one Supabase database. See [README.md](README.md) for the commands.

- Use pnpm, never npm or yarn. Add Expo packages with `pnpm expo install` in `apps/mobile`. Expo pins React for both apps: change it only with an SDK upgrade.
- The design comes from oevDesignSystem. Read `node_modules/oev-design-system/GUIDE.md` before any UI work. Colors come from its roles, never from a hex value in a screen.
- `packages/core` holds rules, messages and every call to Supabase, so that both apps behave the same. It never imports React, React Native or a browser API.
- `packages/data` holds the React hooks that load and change data, for both apps. A new kind of data gets its calls in `core` and its hooks here, never a query in a screen.
- The iPhone app logs without a connection. A log goes through the outbox in `packages/data`, so its database function must be harmless to repeat, and refuses for good only with a code that starts with `22`, `23` or `P0`. After anything else the phone tries again.
- When the shape of loaded data changes, raise the number in `packages/data/src/keepCache.ts`.
- Ask the species registry what a pet can do. Never check for a species by name in a screen.
- `apps/mobile/ios/` is generated. Never edit or commit it.
- Next.js changes often: check `node_modules/next/dist/docs/` before using an API from memory.

## Database

- The database belongs to [oevDB](https://github.com/oevadee/oevDB), as Adi's other apps use it too. Write migrations and their tests there, in the schema `pets`. Never change `supabase/migrations` here: it is a copy.
- After a change there: `pnpm db:copy && pnpm db:reset && pnpm db:types`, and commit all of it.
- A client passes `db: DB` from `packages/core`, or it looks in the schema of another app.
- Never commit a key other than the local publishable one in an example.

## Health

The app never suggests, calculates or corrects a dose, never calls a food safe, and sends people to their vet when a dose was missed.

## Commits and branches

The same in every oev repository, apart from the scopes and the last line. Change it in all of them.

- Conventional Commits: `type(scope): summary`. The scope is the part that changed: `mobile`, `web`, `core`, `data`, `db`, `deps` or `release`. Leave it out when a change touches all of them. commitlint checks them on every commit and pull request.
- One commit is one idea, with its test. Say why in the body when the subject does not make it obvious.
- The default branch is `master`.
- Name a branch after what it delivers: `feat/<name>`, `fix/<name>`, `refactor/<name>`, `docs/<name>`, `chore/<name>`. Never `claude/…`.
- One branch and pull request per topic, always from the latest `master`.
- Before finishing: `pnpm check` (typecheck, lint, tests). The Husky hook runs it on every push.
