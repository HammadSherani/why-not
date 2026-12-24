# WhyNot? — End-to-End QA Report

**Date:** 24 December 2026
**Build tested:** `main` at commit `064fa77` plus the uncommitted work in the working tree
**Stack:** Next.js 16.5.3, Prisma 6.19.3, MongoDB Atlas, custom JWT auth, Cloudinary, Firebase push

## Verdict: ready to launch after 4 fixes

The app works end to end. All the main user and admin flows passed. No security hole was found, and nothing broke on mobile or in either theme.

It is **not ready to launch today**, because of 4 setup items. None of them is a code bug, and each takes a few minutes:

| # | Must fix before launch | Why |
|---|---|---|
| 1 | **Change `ADMIN_PASSWORD`** in `.env` and the real admin account's password | It is 9 characters long and follows a common weak pattern. Whoever guesses it controls the whole platform. |
| 2 | **Commit the new files** (see the list below) | `src/app/api/plans/received/route.ts` was missing once already, and the Requests → Received tab broke because of it. A deploy without these files breaks Received, the match popup and the visitor theme button. |
| 3 | **Run `npm run prisma:push`** against the live database | The `plan_views` collection and its unique index do not exist yet. Until they do, a person can be counted as more than one view. |
| 4 | **Set every env var on the hosting service**, then check push on the live domain | The app needs `DATABASE_URL`, `JWT_SECRET`, Cloudinary, SMTP and `FIREBASE_*`. Without the Firebase values on the host, live push notifications stay silent. |

Files to commit (they are new and git does not track them yet):

- `src/app/api/plans/received/route.ts`
- `src/components/plans/MatchCelebration.tsx`
- `src/components/theme/ThemeToggleButton.tsx`

## What was tested

All tests ran on a separate copy of the app with its own empty test database, on a production build (`next build` + `next start`). The real database was only read, never changed. The browser ran headless.

| Area | Result |
|---|---|
| Typecheck (`tsc`) | 0 errors |
| Lint (`eslint src`) | 0 errors, 2 warnings (unused imports in `src/app/page.tsx`) |
| Production build | Passes |
| End-to-end flows (13 suites) | **286 passed, 2 failed.** Both failures are out-of-date test labels: the menu item was renamed "Requested" → "Requests" on purpose. |
| Theme and layout check | 25 pages × light/dark × desktop 1360px / mobile 375px = 100 page views. No sideways overflow, no page errors. |
| Security checks | 16 / 16 passed |
| Dependency audit (`npm audit --omit=dev`) | 4 "high" alerts, all inside the Prisma CLI. See Known limits. |

### Flows covered

| Flow | Checks | Result |
|---|---|---|
| Sign-up, OTP email, phone and email rules, login, forgot password | 24 + 19 | Pass |
| Profile setup, photos, image rules (type, size, dimensions, signed upload) | in the 24 above | Pass |
| Face check (KYC): live steps, blocked camera, no face, single upload fallback, admin review pill | 17 + 3 mobile | Pass |
| Discover: like (heart), skip, request to join, details modal, views counted once per person | in the 24 above | Pass |
| Requests: Sent and Received tabs, accept, decline, cancel, open chat | 38 / 40 + 35 | Pass (2 out-of-date labels) |
| Match popup for both people, shown once, on any page, mobile | 17 | Pass |
| Chat: plan banner, sidebar, messages | in the 35 above | Pass |
| Block: no report to admin, chat history kept, sending stopped, both people told, plans hidden | 28 | Pass |
| Loading skeletons on 9 pages, no "Loading..." text | 39 | Pass |
| Admin: redirect, menu, live bell counts, Trash in the menu, plans table on 3 screen sizes | 16 + 15 | Pass |
| Landing page light/dark, visitor theme button, choice remembered | 19 | Pass |

### Security checks (16 / 16)

- All 13 user APIs refuse a signed-out caller (401/403).
- All 12 admin APIs refuse a normal user, and `/admin` sends them away.
- A bad id returns 404, never a 500. An object sent where text is expected returns 400.
- A NoSQL-style login payload (`{"$ne": null}`) is refused with 400.
- `/api/me` never returns the password hash, token version or OTP. Another user's profile never shows their email, phone or selfie.
- The session cookie is `Secure`, `HttpOnly` and `SameSite`.
- The site sends these headers: Content-Security-Policy, `X-Frame-Options: DENY`, `nosniff`, HSTS (2 years), Referrer-Policy and Permissions-Policy. It does not send `X-Powered-By`.
- Login is rate limited: 429 after 9 wrong tries. The counter is stored in MongoDB, so it holds across server instances.
- `/api/health` responds.

### Performance (local machine, production build)

| Page | First byte | Page loaded | JavaScript* |
|---|---|---|---|
| Landing `/` | 28 ms | 328 ms | 716 KB |
| Login | 7 ms | 116 ms | 586 KB |
| Discover | 20 ms | 257 ms | 885 KB |
| Chat | 23 ms | 221 ms | 884 KB |
| My Plan | 20 ms | 208 ms | 860 KB |
| Profile | 25 ms | 213 ms | 618 KB |

\*JavaScript sizes are before gzip; about a third of that goes over the network. The timings come from the same machine as the server, so they leave out network time. Re-measure on the live domain.

## Live database snapshot (read only)

4 users (1 admin), 10 plans (8 live), 2 matches, 0 open reports, 0 KYC waiting, 1 browser registered for push. No test-looking accounts were found. The `plan_skips` unique index exists; `plan_views` does not exist yet (fix #3).

## Fixed during this QA round

- The landing page ignored dark mode, and visitors had no theme button. Both are fixed.
- The Requests → Received tab failed because its API file had gone missing. The file is restored.
- When a photo failed to load, its alt text spilled across the layout. Now only the background shows.
- The match popup only opened for the organizer, on one page. It now opens for both people, on any page, once per match.
- Block: the person who was blocked lost the whole chat and never knew why. The chat now stays visible, sending stops, and both people see a clear message.
- Loading states that said "Loading..." or showed a blank page now show skeletons.

## Known limits (not launch blockers)

| Item | Risk | Suggestion |
|---|---|---|
| `npm audit`: 4 high alerts in the Prisma CLI (`effect`, `deepmerge-ts`) | Low. The code runs in CLI commands such as `prisma generate`, not while the app serves requests. | The fix needs Prisma 8, which does not support MongoDB. Keep Prisma 6 and check again when MongoDB support returns. |
| No automated tests or CI in the repo | Medium. The 288 checks above live outside the repo, so a future change can break a flow without anyone noticing. | Add Playwright tests for the main flows and run them on every push. |
| CSP allows `'unsafe-inline'` scripts | Low | Move to nonce-based CSP later. |
| White text on the brand pink (#ff6870) has a 2.8:1 contrast; the accessibility target for small text is 4.5:1 | Low (readability) | Use a slightly darker pink for buttons and pills that carry small text. |
| JavaScript per page is 580–885 KB before gzip | Low to medium on slow phones | Load the Firebase and face-check code only on the pages that need it. |
| Face check was not tried with a real person (automated tests cannot blink or turn) | Medium | Have 2–3 people try it on different phones before launch. |
| Push delivery: Firebase accepted a dry-run send to both registered browsers, but no real notification was sent | Medium | After fix #4, send one test notification on the live domain. Brave blocks push until "Use Google services for push messaging" is turned on. |
| Login and sign-up keep a dark photo card in light mode | None, this is the design | — |
| Ages show next to names in some places (My Plan cards, request lists) | Product choice | Hide them if they should not show, as was done on the profile page. |
| `NODE_ENV=production` is set inside `.env` | Low | Let the host set it instead, and remove the line from `.env`. |

## Launch-day checklist

**Before deploy**
- [ ] Fixes 1–4 above are done
- [ ] All new files are committed (`git status` shows nothing untracked under `src/`)
- [ ] `npm run build` passes on the hosting service
- [ ] A new, strong admin password is saved somewhere safe

**Right after deploy**
- [ ] Sign up with a new email and get the OTP
- [ ] Finish the profile and the face check on a real phone
- [ ] Create a plan with a second account, request it, accept it: both people see the match popup
- [ ] Send a chat message and confirm the other person gets a push notification
- [ ] Log into `/admin` with the new password and approve the KYC

**Roll back if**
- Sign-up or login fails for real users
- Pages return 500 errors
- Uploads to Cloudinary fail
