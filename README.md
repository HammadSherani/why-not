# why-not

WhyNot? — meet people over real plans. Next.js 16 + TypeScript + Prisma (MongoDB), custom JWT auth, Cloudinary uploads, email OTP, KYC selfie review and Firebase web push.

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
- `npm run seed` / `npm run seed:demo` — admin + seed user / demo members and plans (see below)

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
| `AdminAction` | What the admin did, to whom, when and why (Audit Logs → Admin actions) |
| `RateLimit` | Request counters for rate limiting |

Images are stored on Cloudinary; the DB keeps `{ url, publicId }` (`Photo` type).

**Layering convention:** route handlers (`app/api/**/route.ts`) stay thin — they parse
input, call a `server/services/*` function, and shape the response. Validation schemas
live in `server/validations/*` and are reused by both API routes and services.

## Admin

There is exactly **one admin**. It reviews KYC selfies and reports, manages users, plan
categories and interests at `/admin`. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (optionally
`ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME`) in `.env`, then:

```bash
npm run seed:admin
```

Running it again updates the password. It refuses to create a second admin, and the app has
no way to promote a user.

To start from a fresh, filled database (admin, categories, interests, one verified demo user
`SEED_USER_EMAIL` with 10 upcoming plans), set `SEED_USER_PASSWORD` in `.env`, then:

```bash
npm run seed              # only on an empty database
npm run seed -- --reset   # DELETES ALL DATA first, then seeds
```

Photos are uploaded to the demo user's Cloudinary folder before anything is deleted. `--reset`
does not remove old images from Cloudinary.

## Push notifications (Firebase)

In-app notifications are stored and polled (no sockets on Vercel). Web push is added on top with Firebase Cloud Messaging and stays off until these `.env` values are set:

- **Server** (from the service-account JSON: `project_id`, `client_email`, `private_key`): `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (keep the `\n` escapes, in quotes).
- **Browser**: nothing to set. The web app config is public by design and lives in `src/config/firebase-web.ts`.

Users turn push on from the bell menu (the browser asks for permission). The service worker is `public/push-sw.js`; devices are stored in `PushDevice` and removed on log out or when Firebase reports them gone. Never commit the service-account JSON (`*firebase-adminsdk*.json` is git-ignored).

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
