# KeyBay — game keys marketplace

A digital game-key marketplace inspired by the layout of eneba.com (own name and branding).
Built as an internship assignment: working, deployed, explainable code over many shallow features.
Depth focus: **Search** (typo tolerance, partial names, autocomplete, ranking) and **Checkout**
(key reservation, simulated payment, key delivery).

| Part     | Tech                                                                        | Hosting               |
|----------|-----------------------------------------------------------------------------|-----------------------|
| backend  | PHP 8.3, Symfony 7.4, Doctrine ORM/DBAL, REST + JSON only                   | Render (Docker, free) |
| frontend | Vite, React 19, TypeScript (strict), React Router, TanStack Query, Zustand, Tailwind v4 | Vercel |
| database | PostgreSQL 18 + `pg_trgm`                                                    | Neon (free)           |

## Repository layout

```
backend/    Symfony API (src/Controller, src/EventListener, ...)
frontend/   React SPA (src/pages, src/components, src/lib)
docs/ai-chat/  exported AI chat logs
neon.ts, .neon  Neon CLI project link / branch policy (created by `neon init`)
```

## Local setup

Requirements: PHP 8.3 with `pdo_pgsql`, `intl`, `sodium`; Composer 2; Node 22+; a Neon project.

### Backend

```bash
cd backend
composer install
# create backend/.env.local (gitignored) with:
#   APP_SECRET=<random hex>
#   JWT_PASSPHRASE=<random hex>
#   DATABASE_URL="postgresql://USER:PASSWORD@HOST/neondb?sslmode=require&serverVersion=18&charset=utf8"   (Neon branch: dev)
# and backend/.env.test.local (gitignored) with DATABASE_URL of the Neon "test" branch (used by PHPUnit)
php -S 127.0.0.1:8000 -t public
curl http://127.0.0.1:8000/api/health   # {"status":"ok","db":"ok"}
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local   # VITE_API_URL=http://127.0.0.1:8000
npm run dev                  # http://localhost:5173
npm run build && npm run lint
```

## Secrets

- Never committed. Locally in `.env.local` files (gitignored); in production as Render / Vercel environment variables.
- `backend/.env` contains **placeholders only**.
- `VITE_*` variables are compiled into public JavaScript — they must never hold secrets.

## API

| Method | Path          | Auth | Description                              |
|--------|---------------|------|------------------------------------------|
| GET    | `/api/health` | —    | `{status, db}`; 503 if the DB is down     |

All errors are JSON: `{"error": "not_found", "message": "..."}` (see `ApiExceptionListener`).

## Scope & shortcuts

What was simplified, why, and how it would be done in production.

| Shortcut | Why | Production approach |
|----------|-----|---------------------|
| Local dev server is `php -S`, not the Symfony CLI or Docker | Fewer installs on the dev machine | Same Docker image locally as in prod (docker compose) |
