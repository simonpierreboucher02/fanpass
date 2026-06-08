<div align="center">

# 💸 FanPass.dev

### USDC-native creator subscriptions — no card processors, on-chain payment verification.

<!-- Stack badges -->
![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-C5F74F?logo=drizzle&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![viem](https://img.shields.io/badge/viem-2.31-FFC517)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)

<!-- Project metric badges -->
![Lines of code](https://img.shields.io/badge/lines_of_code-~4.2k-blue)
![API endpoints](https://img.shields.io/badge/API_endpoints-30-success)
![DB tables](https://img.shields.io/badge/DB_tables-8-orange)
![Chains supported](https://img.shields.io/badge/chains-5-9cf)
![Token](https://img.shields.io/badge/token-USDC-2775CA)
![License](https://img.shields.io/badge/license-UNLICENSED-lightgrey)

</div>

---

> **Author:** [Simon-Pierre Boucher](https://github.com/simonpierreboucher02) · spbou4@icloud.com

FanPass lets creators sell monthly memberships paid in **USDC**, verified directly
on-chain — no Stripe, no chargebacks, no card processors. Fans pay to a creator's
wallet on the chain of their choice; a background poller confirms the transfer and
activates the subscription automatically.

This is a TypeScript monorepo:

| App | Path | Stack |
|-----|------|-------|
| **Backend API** | `apps/api` | NestJS 11 · Drizzle ORM · PostgreSQL · viem · JWT/bcrypt |
| **Web frontend** | `apps/web` | Next.js 15 · React 19 · Tailwind CSS 4 |

- **Chains:** Base (primary), Polygon, Ethereum, Arbitrum, Optimism
- **Token:** USDC (6 decimals)

## 📊 At a glance

| Metric | Value |
|--------|-------|
| Backend source files | 46 TS files (~2.7k LOC) |
| Frontend source files | 7 pages (~1.5k LOC) |
| REST endpoints | 30 |
| Database tables | 8 (users, refresh/reset tokens, creators, tiers, posts, payments, subscriptions) |
| Supported chains | 5 |

## 🚀 Quick start

### Backend (`apps/api`)

```bash
# 1. Start Postgres (exposes 5432 → host 5434)
docker compose up -d

# 2. Install deps
cd apps/api
cp .env.example .env          # adjust secrets / RPC URLs
pnpm install                  # or npm install

# 3. Create schema
pnpm db:generate              # emit SQL migration from schema.ts
pnpm db:migrate               # apply it
pnpm db:seed                  # optional demo creator (@johncreator / password123)

# 4. Run
pnpm start:dev                # http://localhost:4000/api
```

Health check: `GET /health` · API base: `http://localhost:4000/api`

### Frontend (`apps/web`)

```bash
cd apps/web
cp .env.local.example .env.local   # point NEXT_PUBLIC_API_URL at the API
npm install
npm run dev                        # http://localhost:3001
```

## 🔐 How the payment flow works

1. **Fan selects a tier** → `POST /api/payments/request { tierId, chainId }`
   returns the creator's wallet, USDC token address, exact amount, and an
   expiry.
2. **Fan sends USDC** to that address on the chosen chain.
3. **Verification** happens two ways:
   - The background **poller** (`payments.verifier.ts`) scans recent USDC
     `Transfer` logs to creator wallets via viem `getLogs` and matches them to
     pending requests by amount.
   - Or the fan submits their tx hash: `POST /api/payments/:id/submit { txHash }`.

   Both validate network, token, destination, amount, and enforce **tx-hash
   uniqueness** (replay protection). After `PAYMENT_CONFIRMATIONS` blocks the
   payment is marked `confirmed`.
4. **Subscription activated** automatically for one month, extending any existing
   membership.

Payment status lifecycle: `pending → detected → confirmed` (or `expired`).

## 🧭 API surface

| Area          | Routes |
|---------------|--------|
| Auth          | `POST /api/auth/{register,login,refresh,logout}`, `POST /api/auth/password/{request-reset,reset}` |
| Users         | `GET/PATCH /api/users/me` |
| Creators      | `POST /api/creators/become`, `GET/PATCH /api/creators/me`, `GET /api/creators/me/analytics`, `GET /api/creators/@:username` |
| Tiers         | `POST/GET /api/tiers`, `GET /api/tiers/mine`, `PATCH/DELETE /api/tiers/:id` |
| Posts         | `POST/PATCH/DELETE /api/posts`, `GET /api/posts/feed/@:username`, `GET /api/posts/:id` |
| Subscriptions | `GET /api/subscriptions/mine` |
| Payments      | `GET /api/payments/chains`, `POST /api/payments/request`, `POST /api/payments/:id/submit`, `GET /api/payments/mine`, `GET /api/payments/:id` |

All routes require a Bearer access token except those marked `@Public()`
(register/login/refresh, password reset, health, chains, public creator pages).

## 🗂️ Repository layout

```
fanpass/
├── apps/
│   ├── api/          NestJS backend (auth, creators, tiers, posts, payments, subscriptions)
│   │   ├── src/
│   │   │   ├── blockchain/    chain config + viem clients
│   │   │   ├── payments/      request / verify / poller
│   │   │   ├── db/            Drizzle schema, migrate, seed
│   │   │   └── common/        guards, decorators
│   │   └── drizzle/           generated SQL migrations
│   └── web/          Next.js 15 frontend (login, register, studio, dashboard, subscribe)
└── docker-compose.yml   Postgres 17
```

## 📝 Notes

- **Content gating** is enforced server-side in `posts.service.ts`: locked posts
  return a preview without `content`/`mediaUrl`.
- USDC token addresses per chain live in `blockchain/chains.config.ts`.
- Set production RPC URLs in `.env` — the public defaults are rate-limited.
- Security middleware: `helmet`, CORS with credentials, global `ValidationPipe`
  (`whitelist` + `forbidNonWhitelisted`).

## 👤 Author

**Simon-Pierre Boucher**
GitHub: [@simonpierreboucher02](https://github.com/simonpierreboucher02) · Email: spbou4@icloud.com
