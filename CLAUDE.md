# Site Progress

Construction progress app for Nextage: staff post updates from site, buyers follow their own house.
React 19 + Vite, Supabase (auth, storage, row level security, edge functions), Vercel.

## Run it
- `npm install`, then copy the Supabase URL and publishable key into `.env.local`
- `npm run dev`, `npm run build`, `npm run lint`

## Rules
- `main` is the live site. Work on a branch and open a pull request.
- Local dev and the live site use the same database, so test data is real data.
- This repo is public. No secrets, buyer details or phone numbers in it.
- Add files by name, not `git add .`
- Ask before adding a dependency or running anything that deletes data.

## Database
- One new numbered file in `supabase/migrations` per change. Never edit one that has been run.
- Every table has row level security. The browser is never trusted: checks live in SQL.
- Paying never proves who owns a house. Link the house first, then take payment.

## Where things are
- `src/pages` screens, `src/components` parts, `src/lib/stages.js` build stages (weights must match migration 0010)
- `src/lib/layouts` the estate plan. `elimiAerial.json` matches `public/elimi/estate.webp`; replace both together.
