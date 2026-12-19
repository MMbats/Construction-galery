# Site Progress

Construction progress app: the site team posts daily reports with photos; each client sees only
their own house (stage, progress, photo timeline, snag list, handover, messages); a public feed
shows chosen updates on the company website. React + Vite (JavaScript) on Supabase.

## Run it locally

```bash
npm install
cp .env.example .env.local     # then fill in your Supabase URL and publishable (anon) key
npm run dev                    # http://localhost:5173
```

Only the **publishable/anon** key belongs in `.env.local`. Never put the secret/service key in this
project: anything prefixed `VITE_` is shipped to the browser.

## Set up Supabase (once)

1. Create a project. Authentication -> Sign In / Providers -> Email: turn **Confirm email** off for the demo.
2. In the SQL Editor, run the files in `supabase/migrations/` **in order** (0001 ... 0010), then `supabase/seed.sql`.
   Each migration is run once; `seed.sql` and `0005` are safe to re-run.
3. Create your admin: Authentication -> Users -> Add user (tick *Auto Confirm User*), then run:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'YOU@EXAMPLE.COM');
   ```

## Roles

| Role | How you get it | Can do |
|---|---|---|
| `client` | Signs up at `/signup`, then enters a **house code** | See only their own house(s); raise snags; confirm fixes; accept handover items; message |
| `site_team` | Admin sets `profiles.role` in the Table Editor | Post reports, set stage/progress, work snags, reply to messages |
| `admin` | SQL above | Everything, plus prepares the handover checklist; sees each house's client code on the report form |

All access rules are enforced by Postgres row-level security, not by the UI.

## Pages

- `/login`, `/signup`
- `/admin` - staff home (admin and site team): every house at a glance (stage, progress, last update, issues to fix, new messages, client code), with shortcuts to a new report or the house view
- `/report` - mobile report form: house, build stage, how far through that stage, activities, areas, note, photos (compressed in the browser to 1280px JPEG), "show on website" flag. The whole-house % is computed by the database from stage weights (migration 0010)
- `/dashboard` - client page (and, for staff, all houses): hero with 3D model, stages, Updates / Photos / Issues / Messages
- `/feed` - **public**, no login. Embed it: `<iframe src="https://YOUR-APP/feed?embed=1&limit=6" style="width:100%;border:0;height:900px"></iframe>`
  Raw JSON for other stacks: `POST <supabase-url>/rest/v1/rpc/public_feed` with the publishable key in the `apikey` header and body `{"max_rows": 10}`.
  (Photo paths in that JSON still need signing: use the iframe, or add an Edge Function.)

Only reports flagged "show on website" appear in the feed, and only house name, date, stage, activities,
areas, note and photos. Client names and messages are never exposed.

## Deploy (Vercel)

Import the GitHub repo in Vercel (framework: Vite). Add the two environment variables from `.env.local`
(`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). `vercel.json` makes page refreshes work for `/login` etc.

## Notes and known limits

- The default house view is a clean 2D drawing driven by stage and stage progress. A 3D view (`src/components/House3D.jsx`) exists but its button is hidden until a real `.glb` model is registered in `src/lib/models.js`.
- Messages refresh every 20 seconds; there is no push/SMS notification yet.
- House codes are 6 characters (about 1 billion combinations) and `claim_house` has no rate limiting: fine for a demo, add throttling before production.
- `demo-photos/` is gitignored on purpose: it holds real client-site photos.
