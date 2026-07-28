# Transform with Aditya — Coach OS

A coaching CRM (leads, discovery calls, clients, weekly check-ins) built with TanStack Start,
React, and Supabase, exported from [Lovable](https://lovable.dev). It also exposes an MCP
server at `/mcp` so tools like n8n (or Claude, or any MCP client) can read and update CRM data
on behalf of a signed-in coach.

This copy has been de-Lovable-ified for portability: the Lovable-hosted build wrapper
(`@lovable.dev/vite-tanstack-config`, which defaults to a Cloudflare build target) has been
replaced with a plain Vite config plus the official
[`@netlify/vite-plugin-tanstack-start`](https://www.npmjs.com/package/@netlify/vite-plugin-tanstack-start)
adapter, so it runs the same way locally and on Netlify. See **What changed from the Lovable
export** below for the full list.

## Stack

- [TanStack Start](https://tanstack.com/start) (React 19, file-based routing, SSR, server functions)
- [Supabase](https://supabase.com) (Postgres, Auth, Row-Level Security) — already provisioned;
  this project talks to a live Supabase project
- Tailwind CSS v4 + shadcn/ui
- [`@lovable.dev/mcp-js`](https://www.npmjs.com/package/@lovable.dev/mcp-js) for the MCP server
  (a standalone library — no calls back to Lovable at runtime)

## 1. Prerequisites

- Node.js **22.12+** (required by the Netlify TanStack Start plugin)
- npm (or pnpm/yarn — just adjust commands below)
- The Supabase project's **service role key** (Supabase Dashboard → your project →
  Project Settings → API → `service_role` secret key). This wasn't included in the Lovable
  export because it's a secret.

## 2. Local setup

```sh
npm install
```

Fill in the missing secrets. Either edit `.env` directly, or (recommended) create a
`.env.local` — it's git-ignored and overrides `.env`:

```sh
cp .env.example .env.local
```

Then set, at minimum:

| Variable | Where to get it | Required for |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Dashboard → API → `service_role` key | The `/api/public/*` n8n intake endpoints (they bypass RLS) |
| `N8N_INTAKE_SECRET` | Any string you choose | Auth for the `/api/public/*` intake endpoints |

The public/publishable Supabase values (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
`VITE_SUPABASE_*`, etc.) are already filled in `.env` — they're safe to keep as-is since
they're meant to be public and point at the same live Supabase project this app was built
against. If you'd rather point at your own Supabase project, see **Bringing your own
Supabase project** below.

Run it:

```sh
npm run dev
```

Open http://localhost:3000. Sign in with an existing coach account (email/password via
Supabase Auth — see **Creating your first admin user** if you don't have one), or use the
"Continue with Google" button (see caveat below).

## 3. Deploying to Netlify

1. Push this repo to GitHub/GitLab/Bitbucket.
2. In Netlify: **Add new site → Import an existing project**, and pick the repo.
   `netlify.toml` already sets the build command (`npm run build`) and publish directory
   (`dist/client`), so you shouldn't need to touch the build settings.
3. In **Site configuration → Environment variables**, add the same variables as your local
   `.env`/`.env.local`:
   - `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PROJECT_ID`
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`
   - `SUPABASE_SERVICE_ROLE_KEY` (secret)
   - `N8N_INTAKE_SECRET` (secret), and `N8N_INTAKE_SECRET1` if you want a second/rotating key
4. Deploy. Netlify Functions handle SSR, server routes, and the MCP server automatically —
   there's nothing else to configure.

Local dev (`npm run dev`) already emulates the Netlify platform (env vars, functions, etc.)
via the same plugin, so what works locally should match what you get on Netlify.

## 4. Connecting n8n

Two ways n8n talks to this app:

**A. Push data in** — `POST` to the public intake endpoints (see `src/routes/api/public/`),
e.g. `/api/public/leads/intake`, with header `x-api-key: <your N8N_INTAKE_SECRET>`.

**B. Read/act via MCP** — point an MCP-compatible node/client at `https://<your-site>/mcp`.
It's OAuth-protected (issuer = your Supabase project), so the connecting client needs to
complete an OAuth flow as a signed-in coach the first time. Available tools: list/get leads,
update lead status, list discovery calls, list clients, list/reply to check-ins, dashboard
stats — see `.lovable` history or `src/lib/mcp/tools/` for the full list and schemas.

## 5. Creating your first admin user

Access is admin-only (checked against a `user_roles` table). To create one:

1. In Supabase Dashboard → Authentication → Users, add a user (or have them sign up once
   you enable sign-ups).
2. In Supabase Dashboard → Table Editor → `user_roles`, insert a row with that user's `id`
   and `role = 'admin'`.

## 6. Bringing your own Supabase project (optional)

This app currently points at the Supabase project it was built against
(`bjjucpkqujqcgethzfbx`). To use your own:

1. Create a Supabase project.
2. Run the SQL files in `supabase/migrations/` against it, in order (via the Supabase SQL
   editor, or the Supabase CLI: `supabase db push`).
3. Update `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_PROJECT_ID` and their
   `VITE_` counterparts, plus `SUPABASE_SERVICE_ROLE_KEY`, everywhere (`.env`/`.env.local`
   locally, Netlify env vars in production).
4. Repeat the "first admin user" step above on the new project.

## Known caveat: "Continue with Google"

The email/password sign-in is fully self-contained (direct Supabase Auth) and will work
anywhere. The "Continue with Google" button on `/auth` uses `@lovable.dev/cloud-auth-js`,
which brokers the OAuth flow through a Lovable-hosted service. It's a public, actively
maintained package, so it may well keep working from a non-Lovable domain — but I can't
guarantee that from here. Since the app is admin-only anyway ("Contact Aditya if you need
an account"), this is a nice-to-have, not the primary path. If it misbehaves once deployed,
either remove the button from `src/routes/auth.tsx`, or swap it for native Supabase Google
OAuth (`supabase.auth.signInWithOAuth({ provider: "google", ... })`, which requires
configuring a Google OAuth client in your Supabase project's Auth settings).

## What changed from the Lovable export

- `vite.config.ts`: replaced `@lovable.dev/vite-tanstack-config` with an explicit Vite config
  using `@netlify/vite-plugin-tanstack-start` (Netlify's official adapter) instead of a
  Cloudflare-targeted Nitro build.
- `package.json`: removed `nitro` and `@lovable.dev/vite-tanstack-config`; added
  `@netlify/vite-plugin-tanstack-start`; added `engines.node`.
- Added `netlify.toml`, `.env.example`.
- `.env`: added placeholders/comments for the secrets Lovable doesn't export
  (`SUPABASE_SERVICE_ROLE_KEY`, `N8N_INTAKE_SECRET*`).
- `.gitignore`: ignore `.env.local` and `.netlify/`.
- Removed `.lovable/` (editor-only metadata), `AGENTS.md` (Lovable git-sync notice),
  `bunfig.toml` (Lovable supply-chain config), and the stale `package-lock.json`/`bun.lock`
  (regenerate with `npm install`).
- Everything else — all routes, components, MCP tools, Supabase integration, migrations — is
  unchanged.

I wasn't able to run `npm install`/`npm run build` in the environment that produced this
zip (no network access there), so please run it locally first. If anything errors, paste the
error back and I'll fix it.
# N8nConnector
