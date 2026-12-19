---
name: production-ready
description: Production checklist for the WhyNot? app (Next.js 16 + Prisma/MongoDB + custom JWT). Use when building or changing any feature, API route, page or admin screen, and before a deploy or commit — covers Next 16 conventions, security, validation, UX states, performance and verification.
---

# WhyNot? — production-ready checklist

Apply this to every change. It encodes how this codebase already works; follow the existing
patterns instead of inventing new ones.

## 1. Next.js 16 (not the Next.js you know)

- Read the relevant guide in `node_modules/next/dist/docs/` before using an API you are unsure of.
- Route protection lives in `src/proxy.ts` (not `middleware.ts`). New protected sections must be
  added to both `protectedPrefixes` and `config.matcher`. The proxy is only an optimistic check —
  pages and route handlers must still call `getCurrentUser()` / `requireAdmin()`.
- Client components that call `useSearchParams` must sit inside a `<Suspense>` boundary.
- After moving or renaming routes, restart `next dev`; ignore stale errors under `.next/` when
  running `tsc` (`npx tsc --noEmit -p . | grep -v "^.next/"`).

## 2. API route shape (copy this)

```ts
export async function GET(req: Request) {
  const { user, response } = await requireAdmin(); // or getCurrentUser() + unauthorized()
  if (response) return response;
  const { data, response: invalid } = parseQuery(req, someQuerySchema); // parseBody for JSON
  if (invalid) return invalid;
  try {
    return ok(await someService.method(data));
  } catch (error) {
    return handleServiceError(error); // ServiceError -> friendly status + message
  }
}
```

- Business logic goes in `src/server/services/*.service.ts`, never in the route file.
- Responses are always `{ success, data | error, issues?, code? }` via `ok()` / `fail()`.
- Validate route params that are ids with `isObjectId()` before querying.
- Throw `ServiceError` with a user-friendly message; never leak Prisma errors or stack traces.

## 3. Security

- Every mutation checks ownership/role on the server, never only in the UI.
- Abuse-prone endpoints (auth, OTP, reports, requests, messages, uploads) use `limit()` /
  `checkLimit()` from `src/server/rate-limit.ts` with a rule in `rateRules`.
- Never select `passwordHash`, `tokenVersion`, OTP codes or selfies into responses that go to
  other users. Use explicit `select`, not whole rows.
- Respect `deletedAt` (`notDeleted`) and `suspendedAt` in user-facing queries.
- Uploads go through `src/server/cloudinary.ts`; check type/size server-side.
- Secrets only from `.env`; nothing secret in `NEXT_PUBLIC_*` or client components.
- Do not log personal data (emails, phones, message bodies) in production paths.

## 4. Validation (client and server agree)

- One source of truth: rules/limits live in `src/lib/*-validation.ts`; the Zod schema in
  `src/server/validations/` and the form both use them (see `plan-validation.ts`).
- Zod 4: use `{ error: "..." }` for messages; every required field gets a human message.
- Forms show inline errors per field, disable submit while saving, and keep entered data on error.

## 5. Data robustness (Prisma + MongoDB)

- MongoDB has no foreign keys: a required relation can point at a deleted row, and a Prisma
  `include`/`select` of it then throws for the whole query. For lists that span many records
  (admin, activity, feeds) select the id and resolve users/plans in a batch with a fallback
  ("Deleted user") — see `loadActors()` in `admin-dashboard.service.ts`.
- Paginate or `take:` every list; never return an unbounded `findMany`.
- Run independent queries with `Promise.all`.

## 6. UI / UX states

Every screen handles: loading (skeleton), empty (with a next action), error (retry), success
(toast or redirect), and long content (truncate / wrap, no overflow). Check mobile width
(~375px) and dark mode (`dark:` variants). Buttons that navigate must actually be clickable
(watch pointer-capture on swipe areas). Escape closes modals.

## 7. Performance

- Images: `next/image` with Cloudinary (`res.cloudinary.com` is allowed in `next.config.ts`).
- Keep pages server components by default; add `"use client"` only where interaction needs it.
- Polling (chat 4s, conversations 10s, notifications 30s) must pause when the tab is hidden and
  stop on unmount; don't add new tight polling loops.
- Avoid adding heavy dependencies (chart/UI libraries) for one widget — the admin charts are SVG.

## 8. Verify before saying "done"

1. `npx tsc --noEmit -p . 2>&1 | grep -v "^.next/"` — no errors.
2. `npx eslint <changed files>` — clean.
3. Exercise the flow on a test server (`npx next dev -p 3001`) with curl or the browser:
   happy path, invalid input (expect 400 with `issues`), logged out (expect 401 / redirect),
   wrong role (expect 403/404).
4. Clean up any test data you created; stop only servers you started (kill the whole process tree).
5. Report honestly what was and wasn't tested.

## 9. Before deploy

- `npm run build` passes locally.
- Production env vars set (DB URL, JWT secrets, Cloudinary, SMTP); `allowedDevOrigins` is dev-only.
- Admin account password is not a default/test one.
- Orphaned or test data removed from the production database.
