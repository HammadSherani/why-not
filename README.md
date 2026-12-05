# why-not

Next.js 16 + TypeScript + Prisma + MongoDB starter, production-grade folder structure.

## Stack

- Next.js (App Router, TypeScript, Tailwind CSS v4)
- Prisma 6 (MongoDB provider)
- Zod for validation

## Getting started

1. Copy `.env.example` to `.env` and set `DATABASE_URL` to your MongoDB connection string
   (Atlas, or a local replica set — Prisma's MongoDB connector requires a replica set).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Push the Prisma schema to your database:
   ```bash
   npm run prisma:push
   ```
4. Run the dev server:
   ```bash
   npm run dev
   ```
5. Visit `http://localhost:3000`, `/api/health`.

## Scripts

- `npm run dev` — start dev server
- `npm run build` / `npm run start` — production build/run
- `npm run lint` — lint
- `npm run prisma:generate` — regenerate Prisma client
- `npm run prisma:push` — sync schema to MongoDB (no migrations for MongoDB)
- `npm run prisma:studio` — open Prisma Studio

## Folder structure

```
src/
├── app/                     # Routes (App Router)
│   ├── api/
│   │   ├── health/route.ts
│   │   └── users/
│   │       ├── route.ts         # GET
│   │       └── [id]/route.ts    # GET, PATCH, DELETE (soft delete)
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
├── components/
│   └── ui/                  # Reusable presentational components
├── config/
│   ├── env.ts                # Validated environment variables (zod)
│   └── site.ts                # App-wide constants (name, url, ...)
├── constants/                 # Shared constant values
├── hooks/                     # Reusable React hooks
├── lib/
│   ├── prisma.ts              # Prisma client singleton
│   └── utils.ts                # Generic helpers (cn, ...)
├── server/
│   ├── services/               # Business logic / DB access, per domain
│   └── validations/             # Zod schemas for request input, per domain
└── types/                     # Shared TypeScript types
prisma/
└── schema.prisma
```

## Data model (`prisma/schema.prisma`)

| Model | Purpose |
|---|---|
| `User` | Account, profile, photos, identity verification, notification settings |
| `OtpCode` | Hashed email OTPs for signup, password reset, 2FA |
| `Plan` | A plan created by an organizer (venue is private until matched) |
| `PlanRequest` | A user's request to join a plan (Discover right-swipe) |
| `PlanSkip` | A plan the user skipped (Discover left-swipe) |
| `Match` | Created when a request is accepted; also the chat conversation |
| `Message` | Chat message: text, or a shared plan |
| `Block` | User blocks another user |
| `Report` | User reports another user |
| `RateLimit` | Request counters for rate limiting |

Images are stored on Cloudinary; the DB keeps `{ url, publicId }` (`Photo` type).

**Layering convention:** route handlers (`app/api/**/route.ts`) stay thin — they parse
input, call a `server/services/*` function, and shape the response. Validation schemas
live in `server/validations/*` and are reused by both API routes and services.

## Admin

Admins review reports and selfie verifications and can suspend accounts at `/admin`.
The role can only be granted from the command line, for an account that already exists:

```bash
npm run make-admin -- someone@example.com
npm run make-admin -- someone@example.com --remove
```

## Rate limiting

Limits live in `src/server/rate-limit.ts` (`rateRules`) and are counted in MongoDB, so they
hold across server instances. Over the limit, the API returns `429` with code `RATE_LIMITED`
and a `Retry-After` header.

| What | Limit |
|---|---|
| Login | 30 per IP per 15 min; 8 wrong passwords per account per 15 min |
| Signup | 10 per IP per hour |
| OTP codes emailed | 6 per email per hour (plus the 60s resend cooldown); 20 requests per IP per hour |
| OTP verify | 10 per email per 15 min; 30 per IP per 15 min |
| Reset / change password | 10 per IP per 15 min / 5 per user per 15 min |
| Chat messages | 30 per user per minute |

The IP comes from `x-forwarded-for`, which hosts such as Vercel set. Behind a host that
doesn't, the header can be spoofed, so the per-account limits are the ones to rely on.
