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

## Live demo

- **Frontend:** https://eneba-website-alpha.vercel.app
- **API:** https://keybay-api.onrender.com ([health](https://keybay-api.onrender.com/api/health))

The API runs on Render's free tier and sleeps when idle: the first request after a pause can take 30–60 s.
The frontend shows "API unavailable — retry in a minute" with a Retry button meanwhile.

### Try it (2 minutes)

1. Type **`wicher`** in the header search: the autocomplete still finds *The Witcher 3* (typo tolerance).
2. Open a product, **Add to cart**, open the cart, **Continue to checkout** → you are sent to log in;
   **create an account** (any email, 8+ character password) and you come back to checkout.
3. **Reserve keys and pay**: the keys are held for 15 minutes (countdown).
4. Pay with **`4000 0000 0000 0002`** → declined, keys released (the product's stock goes back up).
   "Put items back in the cart", check out again and pay with **`4242 4242 4242 4242`** → the keys appear.
5. **My orders** shows the history; paid orders show their keys with a copy button.

## What is implemented

| Area | Highlights | Details |
|------|-----------|---------|
| Store | Filters (platform, region, type, price), sort, pagination, all state in the URL | `/api/products`, [API](#api) |
| Search | `pg_trgm` typo tolerance, partial names, relevance tiers, debounced ARIA autocomplete | [Search](#search) |
| Product | All sellers' offers, cheapest in-stock first, live stock counts | `/api/products/{slug}` |
| Homepage | Server-driven blocks rendered via a type → component map, error boundary per block | [Homepage](#homepage-server-driven) |
| Auth | Register/login with JWT, password hashing, login throttling (429), backend-enforced 401/403 | [Authentication](#authentication) |
| Checkout | Server-side prices, `FOR UPDATE SKIP LOCKED` reservation, lazy 15-min expiry, idempotent payment | [Checkout](#checkout) |
| Quality | 55 PHPUnit tests (real Postgres), 12 Vitest tests, strict TypeScript, EN/LT UI, JSON errors everywhere | [Tests](#tests) |

## Design

Layout and visual language follow eneba.com (reference screenshots kept outside the repo; they are Eneba's
artwork): bright violet page with darker violet bands, square corners, an outlined header search box, portrait
product cards with a dark body, teal region label, lime discount and big price, lighter-violet collapsible
filter panels, active-filter chips with a yellow "Clear all", and white outlined secondary buttons.
Name, logo and cover art are our own (generated placeholders); tokens live in `frontend/src/index.css`.

## Repository layout

```
backend/
  src/Controller/      thin HTTP layer: Auth, Product, Search, Home, Order, Health, Root
  src/Repository/      ProductSearchRepository (catalog + search SQL), UserRepository
  src/Service/         OrderService (reservation, payment, delivery)
  src/Dto/             validated request bodies / query strings
  src/Security/        JWT + login response shaping
  src/EventListener/   ApiExceptionListener: every /api error as JSON
  src/Env/             PemEnvVarProcessor (JWT keys from env vars)
  src/Entity, migrations/   schema (Doctrine) + hand-written pg_trgm index and CHECK constraints
  src/Command/SeedCommand   deterministic demo data (app:seed)
  tests/               Smoke, Catalog, Search, Home, Auth, Checkout, Env
frontend/src/
  pages/               one file per route
  components/          header pieces, cards, SearchBox, RequireAuth, home blocks
  lib/                 api client, queries, i18n, auth helpers
  stores/              Zustand: auth, cart, language
docs/ai-chat/          exported AI chat logs
render.yaml            Render Blueprint (backend); frontend/vercel.json for Vercel
neon.ts, .neon         Neon CLI project link (created by `neon init`)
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

# JWT keys (gitignored, config/jwt/*.pem). On Windows PHP needs to find openssl.cnf first:
#   $env:OPENSSL_CONF = "<php dir>\extras\ssl\openssl.cnf"
php bin/console lexik:jwt:generate-keypair

php bin/console doctrine:migrations:migrate -n   # schema (Neon dev branch)
php bin/console app:seed                         # demo catalog; wipes catalog + orders, keeps users

php -S 127.0.0.1:8000 -t public
curl http://127.0.0.1:8000/api/health   # {"status":"ok","db":"ok","jwt":"ok"}
```

### Tests

PHPUnit runs against the Neon `test` branch (`backend/.env.test.local`), migrated and seeded once:

```bash
php bin/console doctrine:migrations:migrate -n --env=test
php bin/console app:seed --env=test
php bin/phpunit          # 55 tests
```

| Suite | What it proves |
|-------|----------------|
| `Smoke` | health, seed counts, trigram index, CHECK constraints |
| `Catalog` | filters, sorts, pagination, 422s, stock rules incl. expired reservations |
| `Search` | typos, partial names, ranking, autocomplete limits, LIKE wildcards are literal |
| `Home` | block order from the DB, every source works, in-stock only, paid orders drive bestsellers |
| `Auth` | hashing, duplicates, validation, no account enumeration, tampered token, throttling → 429 |
| `Checkout` | server prices, 409 rollback, idempotent pay, decline releases keys, 401/403, expiry, `SKIP LOCKED` with two connections |
| `Env` | JWT keys survive mangled pasting |
| Vitest | homepage block isolation, route guard + safe redirects, cart limits |

Tests clean up after themselves (fresh users per test, keys restored), so the shared `test` branch stays seeded.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local   # VITE_API_URL=http://127.0.0.1:8000
npm run dev                  # http://localhost:5173
npm run build && npm run lint
npm test                     # Vitest + Testing Library (jsdom)
```

## Data model

```
users ──< orders ──< order_items >── offers >── products
                          │             │
                          └──< product_keys (status: available | reserved | sold,
                                             reserved_until, order_item_id)
sellers ──< offers                     banners, home_blocks (homepage content)
```

- Money is integer **EUR cents** everywhere (`price_cents`, `msrp_cents`, `total_cents`, `unit_price_cents`).
- Stock is not a counter: it is the number of an offer's keys that are `available`, or `reserved` with
  `reserved_until < now()` (expired reservations are released lazily, no cron).
- Timestamps are `timestamptz`, so `reserved_until < now()` is unambiguous.
- `products_title_trgm`: `GIN (title gin_trgm_ops)` from `pg_trgm`, used by search (similarity, `<%`, `ILIKE`).
  Written by hand in the first migration; `Product` declares it by name so later schema diffs keep it.
- `CHECK` constraints enforce statuses, positive prices/quantities and rating 0–5 in the database itself.
- `app:seed` is deterministic (`mt_srand(42)`): 8 sellers, 72 products (games on several platforms,
  gift cards, subscriptions, DLC), ~190 offers, ~950 keys (17 offers deliberately out of stock),
  3 banners, 3 homepage blocks.

## Secrets

- Never committed. Locally in `.env.local` files (gitignored); in production as Render / Vercel environment variables.
- `backend/.env` contains **placeholders only**.
- `VITE_*` variables are compiled into public JavaScript — they must never hold secrets.
- `frontend/.env.production` **is committed on purpose**: it only holds `VITE_API_URL`, the public API address
  that anyone can read in the shipped bundle anyway. Keeping it in the repo makes Vercel builds reproducible
  without dashboard configuration. Vite uses it for `npm run build`; `npm run dev` uses `.env.local`.
- `backend/.env.test` holds `JWT_TEST_SECRET`, an HMAC key that **only** the test environment uses to sign JWTs
  (`when@test` in `lexik_jwt_authentication.yaml`). No deployed environment accepts it, so it is not a secret,
  and tests need neither the local RSA key files nor their passphrase.

## Deployment

```
Browser ──► Vercel (static SPA, frontend/) ──fetch──► Render (Docker: Apache + PHP 8.3, backend/) ──► Neon Postgres (production branch)
```

**Backend — Render** (Blueprint `render.yaml`, image `backend/Dockerfile`)
- Two-stage build: Composer installs `vendor/` without dev packages; runtime is `php:8.3-apache` with `pdo_pgsql`, `intl`, `opcache`.
- Apache listens on Render's `$PORT`, serves `public/`, falls back to `index.php`, and forwards the `Authorization` header (needed for JWT).
- `docker/entrypoint.sh` runs `doctrine:migrations:migrate` on every start, then starts Apache.
- Health check: `GET /api/health` → `{status, db, jwt}`. 503 if the DB is unreachable (a broken deploy is not
  promoted); `jwt: "error"` if the key pair / passphrase from the environment cannot sign a token.
- JWT keys may be pasted as multi-line PEM, as PEM whose newlines the dashboard turned into spaces or `\n`, or
  base64-encoded on one line — `App\Env\PemEnvVarProcessor` (`%env(pem:…)%`) rebuilds a valid PEM.
- Behind Cloudflare + Render's load balancer: `trusted_proxies` lists exactly those hops, so the client IP
  (used by login throttling) is the address Cloudflare saw and cannot be spoofed with `X-Forwarded-For`.

| Render env var      | Value                                                                    |
|---------------------|--------------------------------------------------------------------------|
| `APP_ENV`           | `prod` (set by the Blueprint)                                            |
| `APP_SECRET`        | generated by Render                                                      |
| `DATABASE_URL`      | Neon `production` branch, pooled, with `&serverVersion=18&charset=utf8` |
| `CORS_ALLOW_ORIGIN` | regex of the Vercel origin, e.g. `^https://keybay\.vercel\.app$`        |
| `JWT_SECRET_KEY`    | the private key: PEM contents, or the PEM base64-encoded on one line (a separate pair from local dev) |
| `JWT_PUBLIC_KEY`    | the public key, same formats                                             |
| `JWT_PASSPHRASE`    | passphrase of that private key                                           |

**Frontend — Vercel** (root directory `frontend/`, framework preset Vite)
- `vercel.json` rewrites every path to `index.html` so deep links like `/product/x` work on refresh.
- `VITE_API_URL` (the Render URL) comes from the committed `frontend/.env.production`; no Vercel env vars needed.

## API

| Method | Path          | Auth | Description                              |
|--------|---------------|------|------------------------------------------|
| GET    | `/`           | —    | `{name, health}` index of the API         |
| GET    | `/api/health` | —    | `{status, db}`; 503 if the DB is down     |
| POST   | `/api/auth/register` | — | `{email, password}` (8–128 chars) → 201 `{token, user}`; 409 email taken; 422 `violations` |
| POST   | `/api/auth/login` | — | `{email, password}` → 200 `{token, user}`; 401 invalid credentials; 429 after 5 failures/min |
| GET    | `/api/auth/me` | JWT | `{id, email, created_at}`; 401 without a valid token |
| POST   | `/api/orders` | JWT | `{items: [{offer_id, quantity}]}` (1–10 lines, qty 1–10) → 201 pending order, keys reserved 15 min; 409 `out_of_stock` `{offer_id, available}`; 422 invalid / `unknown_offer` |
| POST   | `/api/orders/{id}/pay` | JWT | `{card_number}` → 200 paid order with keys (again → same keys); 402 `payment_declined`; 409 `reservation_expired` / `order_closed`; 422 `card_not_supported`; 403 not yours |
| GET    | `/api/orders` | JWT | Own orders, newest first: `[{id, status, total_cents, created_at, paid_at, key_count, line_count, first_title}]` |
| GET    | `/api/orders/{id}` | JWT | Order with items; `keys` only when paid; `expires_in_seconds` while pending; 403 / 404 |
| GET    | `/api/products` | — | Catalog page: `{items, total, page, pages, page_size}` (24 per page) |
| GET    | `/api/products/filters` | — | `{platforms, regions, types, price: {min, max}}` for the filter sidebar |
| GET    | `/api/products/{slug}` | — | Product + all offers (cheapest in-stock first) with seller and `in_stock`; 404 if unknown |
| GET    | `/api/search/suggest?q=` | — | `{query, items}`: top 6 matches for autocomplete; `[]` under 2 characters; `Cache-Control: public, max-age=30` |
| GET    | `/api/home` | — | Active homepage blocks in order: `[{id, type, title, source_url}]` |
| GET    | `/api/blocks/banners` | — | `{items: [{id, title, subtitle, image_url, cta_url}], more_url: null}` |
| GET    | `/api/blocks/bestsellers` | — | `{items, more_url}`: 12 in-stock products by units sold in paid orders (fallback: seller sales) |
| GET    | `/api/blocks/deals` | — | `{items, more_url}`: 12 in-stock products with the biggest discount vs MSRP |

`/api/products` query parameters (all optional, invalid values → 422 with `violations`):

| Param | Example | Meaning |
|-------|---------|---------|
| `q` | `q=wicher` | text search (max 100 chars), typo-tolerant, see **Search** below |
| `platform`, `region`, `type` | `platform=Steam,Xbox` | comma-separated list, OR within a param, AND across params |
| `min_price`, `max_price` | `min_price=1000` | EUR **cents**, applied to the cheapest in-stock offer |
| `sort` | `price_asc` | `relevance` (default; most in-stock offers), `price_asc`, `price_desc`, `discount`, `newest` |
| `page` | `2` | 1–1000 |

Price and stock in listings come from one SQL statement (`ProductSearchRepository`): the cheapest offer that has
at least one sellable key. Out-of-stock products are still listed, always after in-stock ones.

All errors are JSON: `{"error": "not_found", "message": "..."}` (see `ApiExceptionListener`).

## Search

Implemented in PostgreSQL with `pg_trgm` (`ProductSearchRepository`), used by both the search page and autocomplete.

**Matching** — a product matches when either holds:
- `title ILIKE '%q%'`: partial names ("cyber" → Cyberpunk 2077). LIKE wildcards in `q` are escaped, so `%` matches literally.
- `q <% title` (only for queries of 3+ characters): trigram **word similarity** ≥ 0.45 — typo tolerance
  ("wicher" → The Witcher 3, "eldn ring" → Elden Ring, "hollow night" → Hollow Knight). Uses the GIN trigram index.
  The threshold is set with `SET LOCAL` inside the query's transaction, so it never leaks to other requests
  on Neon's pooled connections. 0.45 was tuned on the catalog: real typos score ≥ 0.55, false hits
  ("witcher" → "Switch Online", "hades" → "Halo") ≤ 0.375.

**Ranking** (`sort=relevance` with a query), best first:
1. match tier: title starts with `q` › a word starts with `q` › `q` anywhere › fuzzy only
2. in stock before out of stock
3. `word_similarity(q, title)` — how well `q` matches the best part of the title
4. `similarity(q, title)` — whole-title closeness, so base games rank above their longer-named DLC
5. number of in-stock offers

**Autocomplete** (`SearchBox.tsx`): input → 250 ms debounce → `GET /api/search/suggest` through TanStack Query.
Every query string is its own cache entry, so a slow response for an earlier keystroke cannot overwrite newer
results. ARIA combobox: ↑/↓ to move, Enter opens the highlighted product (or `/search?q=` when none is
highlighted), Esc or a click outside closes. The matched part of each title is highlighted.
`/search?q=` reuses the store page (filters, sort, pagination) with "Best match" as the default sort.

## Homepage (server-driven)

The frontend has **no homepage content**. `GET /api/home` returns which blocks to show, in which order, and
where each block's data lives (`source_url`); the rows come from the `home_blocks` and `banners` tables, so
reordering, hiding or renaming a section is a database change, not a deploy.

`HomePage.tsx` maps `type → component` (`banner → BannerCarousel`, `bestsellers`/`deals → ProductRail`) and
renders the list with `HomeBlocks.tsx`:
- every block fetches its own `source_url` and has its own loading skeleton and error/retry state, so a slow or
  failing endpoint affects only that section;
- every block is wrapped in `BlockErrorBoundary` (a small class component), so a render crash shows a
  fallback with Retry for that block while the rest of the page keeps working;
- unknown types are skipped, so an older frontend survives a new block type added in the database.

Covered by `HomeBlocks.test.tsx` (order, unknown types, crash isolation + retry) and `tests/Home/HomeApiTest.php`
(order/active from the DB, every `source_url` works, in-stock only, deals sorted, paid orders drive bestsellers).

## Authentication

- **Register** (`AuthController`): DTO validation (422), password hashed with Symfony's password hasher (`auto`:
  bcrypt/argon2id), emails stored lowercased. A duplicate email is rejected by the **unique index** (409), so two
  simultaneous sign-ups cannot both succeed. Returns a token right away.
- **Login**: Symfony's `json_login` firewall + lexik JWT (RS256, 1 h). Failures return one generic 401 message,
  so login does not reveal which emails are registered. `login_throttling` allows 5 failed attempts per minute
  per email+IP (and 25 per IP), then **429** with `Retry-After`. In production, Render's proxy is trusted
  (`trusted_proxies`) so the limit applies to the real client IP, not to the load balancer.
- **Protected endpoints** are enforced in `security.yaml` `access_control` (`/api/auth/me`, `/api/orders`):
  no/invalid/expired token → **401** `{error: "unauthorized"}` (`JwtResponseListener`). React's `RequireAuth`
  only redirects to `/login?next=…` for a better UX; `next` must be a same-site path (no open redirect).
- **Frontend**: `authStore` (Zustand, persisted) keeps token + user and the token's expiry; any 401 from the API
  logs out and drops cached private data.

Tests: `tests/Auth/AuthTest.php` (register, hashing, duplicate/case, validation, login, no enumeration, tampered
token, throttling → 429) and `RequireAuth.test.tsx` (redirect with `next`, expired token, safe redirects).

## Checkout

```
cart (localStorage: offer_id + quantity) ─► POST /api/orders ─► order "pending", keys "reserved" for 15 min
                                                     │
                       POST /api/orders/{id}/pay ◄───┘   4242 4242 4242 4242 → "paid", keys "sold", codes shown
                                                         4000 0000 0000 0002 → 402, "failed", keys "available" again
```

All in `OrderService` (DBAL, one transaction per call):

- **Prices are server-side only.** The client sends `offer_id` + `quantity`; unit prices and the total are read
  from `offers` inside the transaction and stored on the order. Extra fields like `price_cents` are ignored.
- **Reservation** — per line: `SELECT … FROM product_keys WHERE offer_id = ? AND <sellable> ORDER BY id LIMIT qty
  FOR UPDATE SKIP LOCKED`, then `status = 'reserved', reserved_until = now() + 15 min, order_item_id = ?`.
  `SKIP LOCKED` means two buyers checking out the same offer at the same moment never wait for each other and never
  get the same key; if fewer than `qty` keys come back, the whole transaction rolls back with
  **409** `{offer_id, available}` (all-or-nothing, nothing half-reserved).
- **Lazy expiry, no cron** — a key is sellable when `available`, or `reserved` with `reserved_until < now()`. So an
  abandoned checkout's keys simply become sellable again after 15 minutes; a pending order older than 15 minutes is
  reported as `expired` by the read queries.
- **Payment** locks the order row (`SELECT … FOR UPDATE`), so two concurrent pays for one order run one after the
  other. Already `paid` → returns the same order and keys (**a double click or retry never delivers keys twice**).
  Otherwise it locks the keys the order still validly holds; if any were lost to expiry → order `expired`, its
  remaining keys released, 409. Declined card → `failed`, keys released, 402. Success → keys `sold`, order `paid`.
- **Key codes** are returned only for paid orders, and only to their owner (403 otherwise; 401 without a token).
- **Card numbers** are never stored or logged; the response echoes the last 4 digits.

Frontend: `/cart` (quantities, display-only subtotal) → `/checkout` (reserve; handles 409 with "only N left" and a
one-click fix) → `/orders/:id` (countdown from the server's `expires_in_seconds`, card form with the test cards,
then the delivered keys with copy buttons; failed/expired orders can put their items back in the cart) and `/orders`.
These routes are behind `RequireAuth`; the cart survives the login redirect.

Tests: `tests/Checkout/OrderFlowTest.php` — server prices (tampered price ignored), 409 without side effects,
validation, pay + pay-again returns the same keys with no extra keys sold, decline releases keys and cannot be paid
later, unknown card keeps the reservation, 401/403/404, an expired reservation taken by another buyer and the late
payment refused, and `SKIP LOCKED` with a second DB connection holding row locks (no waiting, no shared key).

## Scope & shortcuts

What was simplified, why, and how it would be done in production.

| Shortcut | Why | Production approach |
|----------|-----|---------------------|
| Local dev server is `php -S`, not the Symfony CLI or Docker | Fewer installs on the dev machine | Same Docker image locally as in prod (docker compose) |
| Migrations run in the container entrypoint on every start | One instance, no release pipeline on the free tier | A separate release/pre-deploy step (Render pre-deploy command, CI job) so N instances don't race and a failed migration blocks the release |
| Apache + mod_php in one container | Simplest Dockerfile to explain | nginx/Caddy + php-fpm or FrankenPHP worker mode, tuned process counts |
| Homepage blocks are edited in the database (no admin UI); block responses are cached 60 s (`Cache-Control`) | Content is seeded; caching keeps the cold Render instance from doing the same aggregate work per visitor | Admin/CMS screen for blocks and banners with preview and scheduling; CDN or Redis cache invalidated on edit; bestsellers from a nightly/materialised sales aggregate |
| Render free tier sleeps after ~15 min idle (first request ~30–60 s) | Free hosting | Paid always-on instance, or keep-warm pings |
| Demo data: fake key codes, fictional sellers, placeholder cover images from placehold.co | No real inventory or licensed artwork | Keys imported from suppliers (encrypted at rest), seller onboarding, images in object storage + CDN |
| `app:seed` wipes catalog and orders (`--force` required in prod) | Reproducible demo data, same in every environment | Catalog managed through an admin/import pipeline; never truncate production data |
| Key codes stored in plain text | Demo keys have no value | Encrypt codes at rest (e.g. libsodium with a KMS-held key), decrypt only for the buyer of a paid order |
| UI translated (English / Lithuanian) with a typed dictionary (`lib/i18n.ts`); product titles, descriptions and API error messages stay English | ~100 UI strings; no i18n library needed, TypeScript checks both languages have every key | i18next/FormatJS with ICU plurals, translated catalog fields (`product_translations`), `Accept-Language` on the API, localized URLs |
| Search in PostgreSQL (`pg_trgm`) with a hand-tuned similarity threshold; no synonyms/abbreviations ("gta" does not find Grand Theft Auto), no accent folding, English titles only | One database, no extra service; tuned and tested on the seed catalog | Dedicated engine (Meilisearch/OpenSearch/Typesense) with synonyms, `unaccent`, per-language analyzers, popularity signals and ranking tuned on real query logs |
| Offset pagination (`LIMIT/OFFSET`) with the total from `count(*) OVER ()` | Simple, page numbers in the URL, fine for ~100 products | Keyset (cursor) pagination on the sort key for large catalogs; cached or estimated totals |
| Listing computes min price and stock per request (aggregate over offers and keys) | Always correct with lazy reservation expiry, cheap at this size | Denormalised `min_price_cents` / `stock` columns updated on key changes, or a search index (OpenSearch/Meilisearch) |
| Simulated payment: only a card number, two magic numbers decide the outcome, synchronous | No payment provider in scope | PSP (Stripe/Adyen) with hosted card fields (card data never touches our server), PaymentIntent + webhook confirming payment, idempotency keys, refunds |
| Expired orders are only *reported* as expired (status column stays `pending` until someone pays or reads it closed) | Lazy expiry was required; reads compute it with `created_at + 15 min` | Same lazy rule, plus a periodic cleanup job for analytics/reporting and emails ("your reservation expired") |
| Order history without pagination; cart only in `localStorage` | Demo accounts have few orders; no server cart needed | Paginated history; server-side cart synced across devices |
| JWT kept in `localStorage`, 1 h lifetime, no refresh token; logout only forgets the token | Simple to explain; the API has no cookies, so no CSRF handling is needed | Short-lived access token in memory + refresh token in an `httpOnly`, `Secure`, `SameSite` cookie with rotation; server-side revocation (token blocklist) on logout and password change |
| No email verification, password reset or account deletion | Out of scope for a demo shop | Verification and reset links via a mail service (signed, expiring tokens), GDPR deletion/export |
| Login throttling counters in the filesystem cache | One Render instance | Shared store (Redis) so the limit holds across instances; CAPTCHA after repeated failures |
| No CI pipeline; tests are run locally before each commit (Vercel and Render only build) | One developer, short project | GitHub Actions: lint, Vitest and PHPUnit against a throwaway Neon branch per run, required before merge and deploy |
| Tests share one seeded Neon `test` branch (no per-test isolation) | No local Postgres; tests are few | Per-run DB (Neon branch per CI run or Testcontainers) and transaction rollback per test |
