# AGENTS.md: how to work on this repository

This file is for AI coding assistants (and people) changing this app. Read it before you edit
anything. The app runs on **Arianet BaaS** (Postgres database with row level security, Auth,
Storage, Realtime, Edge Functions and static Sites) and is deployed by **git push**: the person you
work for may not know git or the platform, so follow these rules exactly instead of guessing.

Full platform reference, written for language models:

- BaaS only, index: https://docs.ariaservice.net/en/baas/llms.txt
- BaaS only, every page in one file: https://docs.ariaservice.net/en/baas/llms-full.txt
- Whole site: https://docs.ariaservice.net/en/llms.txt (Persian: https://docs.ariaservice.net/llms.txt)
- Any page as Markdown: add `.md` to its address, e.g. https://docs.ariaservice.net/en/baas/git.md

When this file and the docs disagree, the docs win; tell the user.

## This repository is the public demo

This is **arianet-notes-demo**, the live public demo at https://arianet-notes-demo.site.arianet.app,
deployed from `main` to its own project. It differs from the template
([arianet-baas-starter](https://github.com/ariaservice/arianet-baas-starter)) on purpose; keep these
differences unless the maintainers ask otherwise:

- **Guests only.** `[auth]` has `anonymous_enabled = true` and `email_enabled = false`,
  `phone_enabled = false`: anyone on the internet can use the demo, so it must never send an email
  or SMS. Do not add email, phone or provider sign-in here.
- **Nothing is kept.** `0004_demo_cleanup.sql` defines `public.demo_delete_old_notes()` (run every
  minute by `[cron.demo-notes-cleanup]`, notes older than 10 minutes) and two service-role-only
  lists, `demo_expired_files()` and `demo_expired_guests()`. Their `execute` is revoked from
  `anon` and `authenticated`; keep it that way for any new demo function.
- **`demo-cleanup` function** (`verify_jwt = false`, called every minute by
  `[cron.demo-files-cleanup]` over HTTP): deletes images older than 10 minutes through the Storage
  API and guest users older than an hour through `DELETE /auth/v1/admin/users/<id>`. It takes no
  input and only deletes what is already past its time, which is why it can run without a JWT. It
  reads `ARIANET_BAAS_SERVICE_ROLE_KEY`, so "Expose the Service Key" is on for this project. Never
  give it a parameter that widens what it deletes.
- The cron job's URL contains this project's public address; it is not a secret.
- New features belong in the starter first; mirror them here only when they fit a guest-only,
  self-cleaning demo.

## What the app is

A Persian (RTL) notes app: Vite + TypeScript, no UI framework. `src/lib/arianet/` is a small
dependency-free client with one file per API (auth, rest, storage, functions, realtime). Keep using
it, or replace it with a compatible client library if the user asks; do not mix both in one feature.

## Repository layout (the deploy reads exactly these paths)

```text
package.json                    site build: `npm run build` -> dist/
src/                            browser code (public: everything here ships to visitors)
arianet/config.toml             declarative project settings (auth, buckets, cron, functions)
arianet/migrations/NNNN_*.sql   database changes, applied in name order, each file once
arianet/functions/<name>/index.ts   one Edge Function per folder
arianet/functions/_shared/      code shared by functions, imported as ../_shared/x.ts
types/deno.d.ts                 Deno types so `tsc` can check the functions
```

## Deploy = git push

- A push to the production branch (`main` unless the user changed it in the panel) deploys
  production, in this order: read the repo, check everything, build the site, run new migrations,
  apply `config.toml` differences, deploy changed functions, publish the site last. The first step
  that fails stops the deploy and the project keeps what it had (functions this deploy changed are
  rolled back; migrations run in one transaction, all or none).
- A push to any other branch, and every pull request, builds a **preview** at
  `https://<branch>--<site>.site.arianet.app`. A preview applies **no** migrations, config or
  functions, but it talks to the same production database and auth. So backend changes are only
  tested for real once merged; keep them backwards compatible with the code already live.
- The deploy result is the `arianet/baas` commit status on GitHub, and the live log is in the
  panel: project -> «Git و Deploy». If the user connected the Arianet MCP server
  (https://mcp.ariaservice.net/mcp), use `deploy_status` and `get_logs` to read them yourself.
- Pull requests from forks are never built.

## Migrations: `arianet/migrations/`

- Plain `.sql` files directly in this folder (no subfolders), applied in **name order**. Name the
  next file after the highest existing number: `0004_tags.sql`, `0005_...`. Never reuse a number.
- **Never edit or rename a migration that is already on `main`.** The deploy compares the text and
  refuses with `migration_changed`. Write the change as a new file (`alter table ...`).
  Exception: after `migration_failed` none of the pending files was applied, so fix the failing
  file itself.
- All pending files run together in one transaction: do not write `BEGIN`/`COMMIT`. Statements
  that cannot run in a transaction (e.g. `create index concurrently`) are not allowed.
- Limits: 200 files, 2 MB of SQL. Migrations cannot be rolled back; a fix is another migration.
- Every new table in `public`:
  1. `alter table public.<t> enable row level security;` in the same file.
  2. Policies per action, `to authenticated`, using `(select auth.uid())`; writes need
     `with check (...)` too. See `0001_notes.sql`.
  3. Owner column `user_id uuid not null default auth.uid() references auth.users (id) on delete cascade`.
  4. `revoke all on table public.<t> from anon;` when visitors who are not signed in must see nothing.
- Functions in SQL: `set search_path = ''` and schema-qualified names. `security definer` bypasses
  RLS: check the caller with `auth.uid()` inside it, and `revoke execute ... from anon, authenticated`
  when only the service role may call it.
- Never trust `raw_user_meta_data` / `user_metadata` in a policy (the user can change it); use
  `app_metadata` or a table for roles.
- Realtime for a table: `alter publication baas_realtime add table public.<t>;` (create the
  publication if it does not exist, as `0003_notes_realtime.sql` does). Subscribers only receive
  rows their select policy allows.

## Edge Functions: `arianet/functions/<name>/`

- Folder name = function name = URL `https://<ref>.baas.arianet.app/functions/v1/<name>`. Name:
  `^[a-z0-9][a-z0-9_-]{0,62}$`, not `secrets` or `config`. `_shared` is not a function.
- Entry file: `index.ts` (or `index.js`, `index.mjs`, `index.tsx`, `index.jsx`, `main.ts`,
  `main.js`), or `entrypoint` in `[functions.<name>]`.
- Runtime is Deno: `Deno.serve(async (req) => Response.json(...))`. Import packages with `npm:`,
  `jsr:` or `https:`. `req.url` path is `/<name>/<sub/path>`. No disk writes, no subprocesses, no
  private/internal network addresses. CORS (including `OPTIONS`) is answered by the platform.
- Environment (`Deno.env.get`): `ARIANET_BAAS_URL`, `ARIANET_BAAS_ANON_KEY`, `ARIANET_BAAS_DB_URL`,
  `ARIANET_BAAS_SERVICE_ROLE_KEY` (only when "Expose the Service Key" is on in the functions settings),
  plus the project's secrets. Names starting with `ARIANET_` are reserved.
- `verify_jwt` defaults to **true**: only requests with a valid JWT of this project reach the code
  (anon key, service key or a user's access token). Turn it off (`verify_jwt = false`) only for
  webhooks and cron calls, and then verify the caller yourself (signature, shared secret).
- Secrets (API keys of other services) are set by the user in the panel or with
  `arianet baas functions secrets set`; never in the repository. Tell the user which secret names
  to create.
- An unchanged function is not redeployed; a function removed from the repo is **not** deleted.

## Settings: `arianet/config.toml`

Only these keys exist. Any other key fails the deploy with `invalid_config` (with the line):

| Table | Keys |
|---|---|
| top level | `project_id` (CLI only) |
| `[auth]` | `site_url` (string), `redirect_urls` (array of strings), `email_enabled`, `phone_enabled`, `anonymous_enabled`, `disable_signup` (booleans) |
| `[auth.providers.<name>]` | `enabled` (boolean), `client_id` (string). `secret` / `client_secret` are refused: the user sets them in the panel |
| `[storage.buckets.<name>]` | `public` (boolean), `file_size_limit` (bytes, integer), `allowed_mime_types` (array). Name: 1-63 of `a-z 0-9 . _ -`, not starting with `_` or `.` |
| `[cron.<name>]` | `schedule` (cron, required), `enabled` (boolean), and exactly one of `sql = "..."` or `http = { url, method, headers = {..}, body, timeout_ms }` (or a `[cron.<name>.http]` table) |
| `[functions.<name>]` | `verify_jwt` (boolean), `entrypoint` (string) |

Each deploy applies only the differences. Removing something from the file does **not** delete it
from the project (the user deletes buckets, cron jobs and providers in the panel).

## Site build

- Node.js 22; npm (or pnpm 9 / yarn 1, chosen from the lock file). With `package-lock.json` the
  deploy runs `npm ci`, so **commit `package-lock.json` whenever you change dependencies**.
- `npm run build` must pass: it type-checks the app **and the functions** (`tsconfig.functions.json`)
  and writes `dist/`. Static output only: no server-side rendering, no Node server.
- The deploy injects `ARIANET_BAAS_URL` and `ARIANET_BAAS_ANON_KEY` (and `CI=1`).
  `vite.config.ts` exposes exactly those to the browser through `envPrefix`; read them via
  `src/config.ts`, never hard-code a project URL or key. Build variables set in the panel are not
  secret and end up in the bundle.
- The site is served at `https://<site>.site.arianet.app`; a site the deploy creates has SPA
  fallback on, so client-side routes work.

## Auth, data and files in the browser

- Two public values only: project URL and **anon key**. They are safe in the browser because RLS
  decides what they can do. Every REST call sends `apikey: <anon key>` and, when signed in,
  `Authorization: Bearer <access token>` (the role becomes `authenticated`, `auth.uid()` is the user).
- Sign-in methods follow `[auth]` in `config.toml`; the app reads `GET /auth/v1/settings` and shows
  only what is on. This demo signs in guests only (see above); email and SMS stay off.
- After the first production deploy set `site_url` and `redirect_urls` to the real site address so
  email links return to it.
- Storage: buckets are declared in `config.toml`; file access is decided by policies on
  `storage.objects` in a migration (see `0002_note_images_policies.sql`: each user only inside the
  folder named after their id, `(storage.foldername(name))[1] = (select auth.uid())::text`). Private
  buckets are read through signed URLs. Personal data never goes in a public bucket. Deleting a
  `storage.objects` row with SQL leaves the file behind: delete files through the Storage API.
- Admin work (deleting users, bypassing RLS) happens only in a function with the service key,
  never in `src/`.

## Never

- Never commit secrets: the **service role key** / secret key, database password or connection
  string, provider client secrets, third-party API keys, `.env`. Not in `src/`, not in
  `config.toml`, not in a build variable with a public prefix (`VITE_`, `NEXT_PUBLIC_` ...).
  If one was committed, tell the user to rotate it in the panel («API Keys و اتصال»).
- Never disable RLS or add `using (true)` write policies to "make it work".
- Never edit an applied migration, force-push `main` or rewrite its history.
- Never turn on paid features (SMS sign-in, bigger plans) without the user's explicit OK.

## Test locally before you push

```bash
npm i
cp .env.example .env          # project URL + anon key from the panel: «API Keys و اتصال»
npm run dev                   # http://localhost:5173
npm run build                 # must pass: types of app + functions, then dist/
```

With the Arianet CLI (https://docs.ariaservice.net/en/cli; once: `arianet configure` with an API token
from the panel, then `arianet baas link <project-id>`):

```bash
arianet baas push --dry-run              # what migrations, config.toml and functions would change
arianet baas migration list              # applied / pending / changed migrations
arianet baas functions serve note-stats  # run a function locally with Deno (demo-cleanup needs the service key: do not run it against the live demo)
arianet baas gen types --lang typescript > src/database.types.ts
```

`arianet baas push` (without `--dry-run`) applies the backend directly, outside git; prefer a
git push so production and the repository never drift.

## Checklist before every push

1. `npm run build` passes.
2. New database change = new migration file with the next number; no applied file edited.
3. Every new table has RLS on and policies; every new bucket has `storage.objects` policies.
4. `config.toml` uses only the keys above; no secrets anywhere in the diff.
5. New secrets or panel settings the user must add are listed in your message to them.
6. After pushing, check the deploy (`arianet/baas` commit status, the panel, or `deploy_status`)
   and read the log on failure. Common codes: `migration_changed`, `migration_failed` (SQL error in
   the log, nothing applied), `invalid_config`, `invalid_function`, `build_failed`.
   All codes: https://docs.ariaservice.net/en/baas/git#errors
