# How Site Progress works

## In one minute

Nextage builds houses. Buyers, often abroad, want to know how their house is going.
The site team posts a report with photos from a phone. The buyer signs in and sees only their own house.
Anyone can see the public project page and the updates an admin has approved.

## The three parts

| Part | What it is | Its job |
|---|---|---|
| Browser | React app in `src/` | Shows screens, collects input. Never trusted. |
| Supabase | Postgres database, sign-in, photo storage | Keeps the data and decides who may see or change it |
| Vercel | Web hosting | Serves the app. A merge to `main` updates the live site. |

There is no server of our own in between. The browser talks to Supabase directly, so the security rules live in the database.

## Follow one report from site to buyer

1. A site worker opens `/report`. `ProtectedRoute` checks they are signed in with the right role. (`src/auth/ProtectedRoute.jsx`)
2. They pick a house, a stage and photos. `compressImage` shrinks each photo in the browser. (`src/pages/Report.jsx`)
3. Send does four things in order: update the house stage, upload the photos, save the report, link the photos to it.
4. The database checks the worker belongs to that project (`works_on_house`), then a trigger works out the whole-house percentage. (migrations 0010 and 0014)
5. The buyer opens `/dashboard`. It asks for "all houses", and the database returns only theirs. (`src/pages/Dashboard.jsx`)
6. Photos are in a private bucket. The app asks for links that stop working after an hour. (`src/lib/photos.js`)

If you can explain these six steps, you can explain most of the app.

## Folders

| Folder | What is in it |
|---|---|
| `src/main.jsx`, `src/App.jsx` | Where the app starts, and which address opens which page |
| `src/auth/` | Who is signed in, their role, and the page guard |
| `src/pages/` | One file per screen |
| `src/components/` | Pieces used inside pages |
| `src/lib/` | Small helpers and fixed lists: stages, photos, the estate plan |
| `supabase/migrations/` | Every database change, in order |
| `supabase/functions/` | Code that runs on Supabase's servers: sending SMS |
| `public/` | Pictures and files served as they are |

## Main tables

- `projects` has many `houses`
- `houses` has many `daily_reports`, and each report has many `report_photos`
- `profiles` is one row per user, with their role
- `client_houses` says which buyer owns which house
- `project_members` says which staff work on which project
- `snags`, `handover_items`, `messages` belong to a house
- `plans`, `subscriptions`, `payments`, `sms_outbox` are for payments and SMS

## Safeguards, and the attack each one stops

| Safeguard | Attack it stops |
|---|---|
| Row level security on every table | A buyer changing an id in the request to read someone else's house |
| Roles only an admin can change | A user making themselves an admin |
| Confirmed email before an invite applies | Signing up with someone else's address to get their access |
| Five wrong codes an hour | Guessing house codes with a script |
| One owner per code | Reusing a leaked code |
| Private photos with links that expire | Finding photos by guessing addresses |
| Site team asks, admin approves | A mistake or a stolen staff login publishing to the website |
| Secret keys only on the server | Reading a key out of the browser code |
| `set search_path = ''` in database functions | Tricking a powerful function into running a fake table or function |

The two house code rules come with migration 0018, so they apply only once it has been run.

Hiding a button is not security. The page guard is for convenience; the database is what says no.

## Words worth knowing

- **Component**: a function that returns a piece of screen.
- **State** (`useState`): something the screen remembers. When it changes, React redraws.
- **Effect** (`useEffect`): code that runs after the screen draws, usually to load data.
- **Migration**: a numbered SQL file that changes the database. Never edit one that has been run; add a new one.
- **RLS**: a rule on a table that is checked for every row.
- **RPC**: calling a database function from the browser, for example `claim_house`.
- **SECURITY DEFINER**: a database function that runs with its owner's rights, so it must check the caller itself.
- **Trigger**: a database function that runs by itself when a row changes.

## Questions you may be asked

**Why Supabase and not your own server?** Sign-in, storage and the database come together, and the rules sit next to the data. Less code to secure.

**What if someone edits the app in their browser?** They can change what they see, not what the database returns.

**Isn't the key in the browser a leak?** No. The publishable key only identifies the project. What it can do is limited by RLS.

**Why is progress calculated in the database?** So every screen shows the same number. The form uses the same weights only for a preview.

**Why does paying not unlock a house by itself?** A payment shows someone has money, not that they own the house. The house is linked first.

## A reading order

1. `src/lib/stages.js` 2. `src/App.jsx` 3. `src/auth/ProtectedRoute.jsx` 4. `src/auth/AuthProvider.jsx`
5. `src/pages/Login.jsx` 6. `src/pages/Dashboard.jsx` 7. `src/pages/Report.jsx`
8. `supabase/migrations/0001_schema.sql` 9. `0002_rls.sql` 10. `0014_team_and_approval.sql`

For each file, answer: what does it show, what does it load, and what could go wrong?
