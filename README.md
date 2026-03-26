# Voir Ensemble

Solidarity mobile app connecting visually impaired people with nearby sighted volunteers for support missions.

## Tech Stack

- **Runtime**: Expo SDK 55 (React Native 0.83, React 19.2)
- **Routing**: expo-router v6
- **Styling**: NativeWind v4 (Tailwind CSS)
- **Backend**: Supabase (Auth, Realtime, Edge Functions, Storage)
- **Database**: PostgreSQL 16 + PostGIS
- **Maps**: DU Maps (maps.v2.volcanly.me)
- **Monorepo**: Turborepo + bun workspaces
- **CI/CD**: GitLab CI + EAS Build/Update/Submit

## Prerequisites

| Tool         | Version  | Install                                |
|--------------|----------|----------------------------------------|
| bun          | >= 1.2.5 | `curl -fsSL https://bun.sh/install \| bash` |
| Supabase CLI | >= 2.22  | `bun add -g supabase`                  |
| EAS CLI      | latest   | `bun add -g eas-cli`                   |
| Podman       | >= 5.0   | `brew install podman`                  |

## Getting Started

```bash
git clone git@git.volcanly.me:voir-ensemble/monorepo.git
cd monorepo
bun install
cp .env.example .env
bun db:start
bun db:types
bun dev:mobile
```

## Project Structure

```
voir-ensemble/
  apps/
    mobile/          # Expo SDK 55 (iOS + Android)
    admin/           # Expo web admin dashboard
  packages/
    shared/          # Types, Zod schemas, Supabase client, constants
    ui/              # Accessible shared UI components (NativeWind v4)
    hooks/           # Shared React hooks (auth, mission, chat, map, a11y)
  supabase/
    migrations/      # PostgreSQL + PostGIS schema, RLS policies
    functions/       # Deno Edge Functions
    seed.sql         # Development seed data
  maestro/           # E2E test flows (YAML)
  scripts/           # CI/CD and setup scripts
```

## Scripts

| Command           | Description                             |
|-------------------|-----------------------------------------|
| `bun dev:mobile`  | Start mobile app (Expo dev server)      |
| `bun dev:admin`   | Start admin dashboard (Expo web)        |
| `bun build`       | Build all packages                      |
| `bun lint`        | Lint with oxlint                        |
| `bun typecheck`   | Type-check with tsgo                    |
| `bun test`        | Run tests                               |
| `bun format`      | Format with oxfmt                       |
| `bun db:start`    | Start local Supabase (Podman)           |
| `bun db:stop`     | Stop local Supabase                     |
| `bun db:reset`    | Reset database and re-run migrations    |
| `bun db:types`    | Generate TypeScript types from schema   |
| `bun db:push`     | Push migrations to remote               |

## Contributing

1. Branch from `dev`: `feat/`, `fix/`, `chore/`, `docs/`, `refactor/`, `test/`, `perf/`, `ci/`, `style/`, `revert/` + kebab-case description.
2. Write conventional commits (`feat:`, `fix:`, etc.).
3. Open a merge request targeting `dev`.
4. Ensure CI passes (lint, types, format, tests).
5. Merge uses fast-forward only (rebase your branch).
