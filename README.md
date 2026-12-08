# Veilora

Veilora is a pnpm monorepo for a hosiery inspiration gallery. It contains a public Next.js site, a private-network React/Vite admin, and a NestJS API backed by PostgreSQL, pgvector, and Drizzle ORM.

## Requirements

- Node.js 24 or newer
- pnpm 11.17 or newer
- Docker Compose (for local PostgreSQL 17 + pgvector)

## Local setup

```sh
pnpm install
cp .env.example .env
docker compose up -d postgres
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open the public site at `http://localhost:3000`, the admin at `http://localhost:5173`, and the API at `http://127.0.0.1:3001`. Before `pnpm db:seed` on a fresh database, set `INITIAL_ADMIN_PASSWORD` to a unique password of at least 12 characters. For an isolated local development database, you can instead uncomment `ALLOW_DEFAULT_ADMIN_PASSWORD=true` in `.env` to seed `admin` / `admin`. This option requires a loopback database and is disabled when `NODE_ENV=production`. Use a unique initial password for shared and deployed environments. The initializer refuses to add the built-in admin to a non-empty database.

The API listens on loopback by default. The public site proxies only `/api/public/*`. The admin Vite dev server proxies `/api/admin/*` and `/api/public/tags` to the API. In deployment, expose the public site and its public API proxy to the internet. Keep the admin and admin API routes on the private network. The private admin origin also needs access to `/api/public/tags` for the preset vocabulary.

Set `SITE_ORIGIN` to the public site's canonical origin and `ADMIN_ORIGIN` to the private HTTPS origin. Set `API_INTERNAL_ORIGIN` for both the Next.js build and runtime because Next.js resolves the public rewrite during the build. Configure the NestJS listener with `API_HOST` and `PORT`. Store `MEDIA_DIR` on persistent private storage and back it up together with PostgreSQL.

## Database and checks

```sh
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
```

Docker Compose enables pgvector on first database initialization. The initial vocabulary and administrator are seeded idempotently. Uploaded originals and derivatives are stored in a private media directory and served only through eligibility-checked API routes.

The integration suite needs a local PostgreSQL role that can create databases. It creates and removes a separate test database and media directory. Restart `pnpm dev` after changing API source files.

Start with the [Veilora first-release spec](doc/veilora-spec.md) for the agreed scope, decisions, and acceptance criteria. Read the root and per-app `AGENTS.md` before extending the implementation.
