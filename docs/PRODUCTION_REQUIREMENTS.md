# WhyNot? — Production Requirements

What the app must do before launch: every user flow, every admin power, and the
non-functional rules (security, performance, reliability).

Status key: ✅ built · 🟡 partly built · ❌ not built yet

---

## 1. The product in one paragraph

WhyNot? is a plan-first dating app. Instead of swiping on profiles, a user posts a real
plan ("Coffee at X, Saturday 5pm, 50/50 split"). Other users browse plans, ask to join,
and the organizer picks one person. That creates a **match**, which opens a private chat.
Safety comes from email verification, selfie (identity) verification, blocking, reporting
and an admin team that reviews reports and verifications.

**Roles:** Guest (logged out) · User · Admin (exactly one).

---

## 2. Authentication, KYC & access (target flow)

> This section is the agreed target. It is **not implemented yet** — today KYC (selfie) is
> submitted but does not block access, and there is no stored notification system.

### 2.1 The journey

```
Sign up ─► Email OTP ─► Profile setup ─► KYC submit ─► PENDING ─┬─► Admin approves ─► VERIFIED ─► full app
                                                                └─► Admin rejects (reason) ─► REJECTED
                                                                         │
                                                                         └─► user fixes & resubmits ─► PENDING
```

1. **Sign up:** first name, last name, email, password, confirm password.
   The account is created with `emailVerified = false`.
2. **Email OTP:** a 6-digit code is sent. Until the code is verified the user can only reach the
   OTP page (resend cooldown, attempt limit and rate limit apply).
3. **Profile setup:** username, gender, birth date (18+), location, photos, interests.
4. **KYC submission:** the user uploads a live selfie (and an ID document if decided — see
   Open decisions). Submitting sets the KYC status to **PENDING**.
5. **Admin review:** the admin approves or rejects. A rejection **must** have a reason.
6. **Approved → VERIFIED:** the user gets a notification and full access to the app.
7. **Rejected → REJECTED:** the user gets a notification **with the reason**, sees it on the
   status page, fixes the problem and **resubmits**, which puts the status back to PENDING.
   There is no limit on resubmissions, but each submission is rate limited.

### 2.2 Access rules per state

| State | Where the user can go | What they see |
|---|---|---|
| Logged out | Landing, login, sign up, forgot password, legal pages | Normal landing page |
| Email not verified | OTP page only (+ log out) | "Verify your email" |
| Profile incomplete | Profile setup steps only (+ log out) | Setup wizard, resumes where they left off |
| KYC not submitted | KYC step only (+ log out) | "Verify your identity to continue" |
| **KYC PENDING** | **Landing page**, KYC status page, notifications, legal pages, log out | Banner: "Your verification is under review. You'll get full access once it's approved." |
| **KYC REJECTED** | Landing page, KYC status page (with **reason** + **Resubmit** button), notifications, log out | Banner: "Your verification was rejected — see why and resubmit." |
| **VERIFIED** | Everything (discover, plans, chat, profile, settings) | Normal app |
| Suspended | Nothing — logged out with a message | "Your account is suspended" (+ reason) |

**How access is enforced:**
- **Pages:** the app layout loads the current user and redirects to the right step
  (OTP → setup → KYC → status page). Clicking any app link while PENDING/REJECTED lands on the
  landing page with the banner.
- **APIs:** every user-feature API (plans, discover, requests, matches, messages, blocks, reports,
  uploads other than KYC) uses one guard, `requireVerifiedUser()`, and returns
  `403 { code: "KYC_REQUIRED", status }` otherwise. The UI never decides access on its own.
- `proxy.ts` stays an optimistic cookie check only; KYC status is read from the database, not the
  JWT, so an approval or rejection takes effect immediately.

### 2.3 KYC data

- Keep a **history of submissions** (new `KycSubmission` record): user, selfie (and ID document),
  status, rejection reason, reviewed by, reviewed at, submitted at.
  The user's current status is the latest submission's status.
- Rejection reasons: a preset list (blurry photo, face not visible, doesn't match profile photos,
  ID unreadable, other) **plus** an optional free-text note. The user sees both.
- KYC photos are private: only the owner and the admin can view them, never other users.
- Admin sees the selfie next to the profile photos, plus previous rejected attempts.

### 2.4 Notification system (no WebSockets)

The app is hosted on Vercel, so there are **no sockets**. Notifications are **stored in the
database** and the client **polls** for them.

- New `Notification` record: user, type, title, body, link, read at, created at.
- Types: `KYC_APPROVED`, `KYC_REJECTED` (includes the reason), `REQUEST_RECEIVED`,
  `REQUEST_ACCEPTED`, `REQUEST_DECLINED`, `NEW_MATCH`, `NEW_MESSAGE`, `ADMIN_ANNOUNCEMENT`,
  `ACCOUNT_SUSPENDED`.
- Created on the server in the same service call as the action (e.g. `decideKyc()` creates the
  KYC notification).
- **Delivery:** the bell polls an unread-count endpoint every 30 s **only while the tab is
  visible**, and refetches immediately when the tab regains focus. The list loads when the bell
  opens. Chat keeps its own faster polling.
- Actions: mark one as read, mark all as read, a full notifications page with pagination.
- **Email** is also sent for KYC approved / rejected (the user may not have the app open).

### 2.5 Admin account (exactly one)

- There is **one admin only**. No other roles, no way to promote a user from the app.
- Created by a **seed script**: `ADMIN_EMAIL` and `ADMIN_PASSWORD` (and `ADMIN_FIRST_NAME`,
  `ADMIN_LAST_NAME`) live in `.env`; running the seed creates the admin with email verified,
  profile complete and KYC not required.
- The seed is **idempotent**: running it again updates the admin's password and signs out old
  admin sessions. If a *different* admin already exists, it stops with an error instead of
  creating a second one.
- Signup can never create an admin, and the admin email cannot be used for a normal signup.
- The existing `make-admin` script (promote/demote any user) is removed.
- The admin logs in on the normal login page and goes straight to `/admin`; the admin does not
  appear in discover, search or user lists shown to users.

---

## 3. User side

### 3.1 Account & sign-in

| # | Feature | Rules | Status |
|---|---|---|---|
| U1 | Sign up | First/last name (letters + spaces), email, password + confirm. Email must be unique. | ✅ |
| U2 | Email OTP | 6-digit code by email; resend with cooldown timer; limited attempts; rate limited. | ✅ |
| U3 | Log in | Email or username + password; "remember me"; rate limited per IP and per account. | ✅ |
| U4 | Forgot / reset password | OTP to email, then new password. All old sessions are signed out. | ✅ |
| U5 | Two-factor login | Optional OTP on every login. | ✅ (switch in Account Safety) |
| U6 | Change password | Needs current password; signs out other devices. | ✅ |
| U7 | Log out | Clears session cookie. | ✅ |
| U8 | Delete account | Soft delete; user disappears from discover, chat and search. | ✅ |
| U9 | Google / Apple login | Buttons removed for launch; can be built later. | ❌ after launch |

### 3.2 Profile setup (first login)

| # | Feature | Rules | Status |
|---|---|---|---|
| P1 | Basic info | Username (live availability check), gender, birth date (18+ only), location. | ✅ (18+ checked in the form and on the server; locked after verification) |
| P2 | Photos | 1+ photos uploaded to Cloudinary; first one is the avatar. | ✅ |
| P3 | Interests | At least 1. | ✅ |
| P4 | Identity verification (KYC) | Selfie upload → PENDING → admin approves / rejects with reason → resubmit. See §2. | ✅ |
| P5 | Gate | No app access until email verified, profile complete **and KYC approved**. See §2.2. | ✅ |

### 3.3 Profile & settings

| # | Feature | Rules | Status |
|---|---|---|---|
| S1 | View own profile | Photos, bio, interests, verified badge, stats. | ✅ |
| S2 | Edit profile | Bio ≤ 160, ≥ 1 photo, ≥ 1 interest; Save only when something changed. | ✅ |
| S3 | Notification preferences | New matches, chat messages, marketing, push. | ✅ |
| S4 | Privacy: blocked users | List and unblock. | ✅ |
| S5 | Legal pages | Terms, Privacy Policy, Community Guidelines. | 🟡 pages exist, **real legal text needed** |
| S6 | View another user's profile | Only users you're allowed to see (not blocked, not deleted or suspended). | ✅ |

### 3.4 Plans

| # | Feature | Rules | Status |
|---|---|---|---|
| PL1 | Create a plan | Category, title, description, date/time (future), venue, city, organizer age, payment split, dress code, 1–3 photos. Same validation on client and server. | ✅ |
| PL2 | My plans | List own plans with requests count and status. | ✅ |
| PL3 | Plan requests | Organizer sees who asked; accepts one (→ match) or declines. | ✅ |
| PL4 | Cancel / delete own plan | Requesters are informed (the request is closed). | ✅ (also when the admin cancels, or the host's account is deactivated or deleted) |
| PL5 | Edit a plan | Change details before anyone is matched. | ❌ decide |
| PL6 | Plan expiry | Past plans stop showing in discover and show as "Ended". | ✅ |

### 3.5 Discover

| # | Feature | Rules | Status |
|---|---|---|---|
| D1 | Swipe deck | Shows live plans except your own, plans you already requested, plans from blocked users. | ✅ |
| D2 | Skip + undo | Skip hides a plan; undo toast brings it back. | ✅ |
| D3 | Infinite loop | When fresh plans run out, skipped ones come back. | ✅ |
| D4 | Filters | Category, date, city, payment split, etc. | ✅ |
| D5 | Ask to join | Optional message; one request per plan; rate limited. | ✅ |

### 3.6 Matches & chat

| # | Feature | Rules | Status |
|---|---|---|---|
| C1 | Match list | All matches with last message and unread count. | ✅ |
| C2 | Chat | Text messages and plan sharing; only the two matched people can read or write. | ✅ (polling every 4s) |
| C3 | Read status | Unread counts per conversation. | ✅ |
| C4 | Real-time | Instant delivery and a typing indicator. | ❌ optional — polling works for launch |
| C5 | Report / block from chat | Opens the report form with the match attached. | ✅ |

### 3.7 Notifications

| # | Feature | Rules | Status |
|---|---|---|---|
| N1 | In-app bell | Stored notifications, polling (no sockets), read / unread, full list page. See §2.4. | ✅ |
| N2 | Email notifications | KYC approved / rejected (required). Others like "You got a match" respect preferences. | 🟡 KYC and account emails sent; "You got a match" email not built |
| N3 | Push notifications | Browser or mobile push. | ✅ (browser push) |

### 3.8 Safety

| # | Feature | Rules | Status |
|---|---|---|---|
| SF1 | Block | Blocked users can't see each other's plans or profiles, can't join, and can't chat. A matched plan's venue is hidden after a block too. | ✅ |
| SF2 | Report | From a chat or a profile. Reason (harassment, fake profile, spam, …) + details; blocks the person and goes to the admin queue. One open report per person, rate limited. | ✅ |
| SF3 | Suspended user | Can't log in; existing sessions stop working. | ✅ |

---

## 4. Admin side

There is exactly **one admin**, created by the seed script (§2.5). The admin logs in on the normal
login page; `/admin` is only reachable with role ADMIN (everyone else gets 404). Admin pages are a
separate panel with their own sidebar.

| # | Section | What the admin can do | Status |
|---|---|---|---|
| A1 | **Dashboard** | Total users, live plans, pending requests, verification queue (with trends); registrations chart (7/30/90 days); plans overview donut; recent activity. | ✅ |
| A2 | **Users** | Search users; see status (verified, suspended, admin); suspend with a reason / unsuspend. | ✅ |
| A2a | User detail | One page per user: profile, photos, plans, matches, reports made and received, actions. | ✅ |
| A3 | **Plans** | List and filter (Live / Matched / Ended / Cancelled), search by title or city. | ✅ |
| A3a | Plan moderation | Open a plan, see its requests, **cancel/remove** an inappropriate plan with a reason. | ✅ (reason is sent to the organizer) |
| A4 | **Reports & Safety** | Report queue by status with the chat attached; dismiss / mark reviewed / warn / suspend, with a note. Warned and suspended users are told why, in-app and/or by email. | ✅ |
| A5 | **Verifications (KYC)** | Selfie vs. profile photos side by side, previous attempts → approve, or reject with a preset reason + note. User is notified in-app and by email. | ✅ |
| A6 | **Chats** | Read-only, and **only** chats attached to a report. All other chats stay private. | ✅ (access is not logged yet, see A9) |
| A7 | **Category** | Editable list of plan categories (name, icon, order, shown or hidden). | ✅ (editable: name, icon, order, show/hide) |
| A8 | **Notifications** | Send an announcement to all users or a segment (in-app; email optional). | ✅ (in-app + push) |
| A9 | **Audit Logs** | Member activity plus an **admin action log**: who suspended, approved or cancelled what, when and why. | ✅ (Audit Logs → Admin actions) |
| A10 | Admin settings | Own profile and password, 2FA strongly recommended for admins. | 🟡 uses the normal profile pages |

---

## 5. Production (non-functional) requirements

### Security
- All permission checks on the server (proxy is only a first gate).
- Rate limits on auth, OTP, join requests, new plans, messages, reports and uploads ✅.
- Passwords hashed with bcrypt ✅; sessions are signed JWTs that can be revoked with `tokenVersion` ✅.
- No private fields (password hash, OTPs, selfies, emails) in responses to other users.
- Upload checks: type and size checked on the server; only signed Cloudinary uploads ✅.
- Security headers (CSP, HSTS, X-Frame-Options, set in `next.config.ts`) ✅.
- The single admin account: created only by the seed script, strong password + 2FA required ❌.

### Data
- Soft delete for users ✅; deleted or orphaned records must never crash a page (fixed for admin lists).
- Database indexes on the fields used in hot queries (plans by status/startsAt, requests, messages by match).
- Daily database backup (MongoDB Atlas) ❌ to configure.
- Remove test and orphan data before launch.

### Performance
- Images through `next/image` + Cloudinary.
- Paginate every list ✅ (admin tables: 20 per page).
- Polling pauses when the tab is hidden.

### Reliability & operations
- `npm run build` passes; deploy on Vercel with production env vars.
- Error monitoring (e.g. Sentry) ❌.
- Health check endpoint ✅ (`/api/health`, 503 when the database is unreachable).
- Email deliverability: a proper sender domain instead of personal Gmail SMTP ❌.

### Legal
- Real Terms, Privacy Policy, Community Guidelines (18+ only, data deletion on request) ❌.
- Cookie / consent notice if targeting the EU ❌.

---

## 6. Open decisions (owner needs to answer)

1. Google/Apple login: hidden for launch (decided).
2. Can organizers **edit** a plan after posting?
3. Should matches get **email** notifications?
4. Admin **chat access**: only for reported conversations (recommended), never, or always?
5. **Categories**: keep the fixed list, or make them editable from the admin panel?
6. Admin **announcements**: in-app only, or email too?
7. KYC: selfie only, or selfie **plus an ID document** (CNIC / passport)?
8. While KYC is pending, may the user still **edit their profile**, or only see the landing page?

---

## 7. Suggested build order for launch

1. **Auth + KYC flow** (§2): access gate, KYC history with reasons and resubmit, stored notifications with polling, KYC emails, single-admin seed.
2. Admin **Users** (new design) + **User detail** + real **Audit log** of admin actions.
3. Admin **Plan moderation** (cancel/remove with a reason).
4. Answer the open decisions → build Chats (report-linked), Categories, Announcements.
5. Production hardening: security headers, admin 2FA, pagination, indexes, monitoring, backups.
6. Legal text, real email sender, remove test data, `npm run build`, deploy.
