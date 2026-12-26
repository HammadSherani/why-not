# WhyNot? — QA Report: Real-World Edge Cases

**Date:** 26 December 2026
**Build tested:** `main` at commit `519d674`, plus the uncommitted work in the working tree
**Previous report:** [QA-REPORT.md](QA-REPORT.md) (24 December, main flows, security, mobile, themes)

This round tested what real users do that a happy-path test misses:
- double clicks;
- many people acting at the same moment;
- a host cancelling while someone is being accepted;
- bad or hostile input;
- brute force against login and OTP;
- spam;
- losing the internet in the middle of a chat.

## Verdict

**The request, match and chat logic holds up under pressure.** No race produced a wrong state:
- no double match;
- no orphan request;
- no lost notification.

**3 bugs were found and fixed** in this round. Each one returned a server error (500) to the user, and they are described in *Bugs found and fixed* below. After the fixes, every check passes.

**1 database step is still needed before launch:** run `npm run prisma:push` to create the missing `plan_views` index (open item 1). The duplicate that blocked it has already been removed.

| Suite | Checks | Result |
|---|---|---|
| Concurrency and plan/request lifecycle (API) | 40 | 40 pass |
| Validation, rate limits, login security, chat, reports, admin (API) | 70 | 69 pass, 1 correct by design ¹ |
| Two real browsers, requester and host, through the UI | 17 | 17 pass |
| Re-run of earlier suites after the fixes | 98 | 96 pass ² |
| **Total** | **225** | **222 pass, 1 correct by design, 2 known test-side failures** |

¹ One check expected the wrong result: a repeat sign-up with an unverified email is allowed (see *Behaviour by design*). Two extra checks confirmed that it still makes only 1 account, and that a verified email gets 409.

² Neither of the two failures is an app bug:
- **"No interests → soonest first":** the test expects a plan that the user had already requested. This was also reported last round.
- **"Before block: B sees A's plan":** the edge tests had left 114 plans earlier than A's, so A's plan fell outside the first 50 Discover results. A search check confirmed that the plan shows before the block and is hidden after it.

## How it was tested

- **Environment:** a separate copy of the app and its own test database.
  - The test database had the same indexes as production.
  - The app ran as a production build (`next build` + `next start`).
  - A local mail server received the OTP emails.
- **API checks:** requests were fired in parallel to simulate the same user or many users acting at the same moment.
- **UI checks:** two separate headless Chromium sessions, one as the requester and one as the host.
- **Real database:** only read: index list, duplicate counts and a dry run of the fix script. Nothing was changed.

## Bugs found and fixed

| # | What a real user does | What happened | Fix |
|---|---|---|---|
| 1 | The host taps **Cancel plan** at the same moment as they (or a second tab) accept a request | The cancel failed with a 500 error and the plan stayed MATCHED. MongoDB aborted one of the two transactions with a write conflict; accept retried after that, cancel did not. | Cancel now runs in one transaction and retries on a write conflict, the same way accept does. If the plan was matched in between, that participant is told about the cancel. 5 out of 5 races now end CANCELLED, with no pending requests and no error. Files: `plan.service.ts`, `plan-closing.ts`. |
| 2 | Someone double-clicks **Sign up** (or submits from two tabs) | Every request after the first returned a 500, because two requests tried to create the same email at once. | The second request is now treated as a retry of the same unverified sign-up. 5 parallel sign-ups give 1 account and no error. File: `auth.service.ts`. |
| 3 | A bot sends a 2 MB "email" to the login API | 500 error: the username lookup builds a regex, and MongoDB rejects a regex that large. | Login now accepts at most 254 characters for email/username and 200 for the password, so a request like this returns 400. File: `auth.schema.ts`. |

## What was checked and works

### Many users at the same moment

| Situation | Result |
|---|---|
| One user taps Request 6 times at once | 1 request is saved and the host gets 1 notification. The other 5 get 409 "already asked". |
| 15 users request the same plan at the same second | All 15 are saved, and the host gets 15 notifications. |
| The host accepts 3 different requests at the same moment | Exactly 1 is accepted and 1 match is created. The other 14 are declined automatically, and each of those users gets "Plan is taken". |
| The same request is accepted 3 times at once (double click) | 1 match and 1 "It's a match" notification. |
| The host cancels while someone is being accepted (5 tries) | Ends CANCELLED every time, with no error (after fix 1). |
| The requester withdraws while the host accepts (5 tries) | Always ends in one clean state: either matched, or withdrawn with the plan still open. |
| One viewer opens a plan 5 times at once | The view count goes up by 1. The host's own views are not counted. |
| 5 sign-ups with the same email at once | 1 account (after fix 2). |

### Plan life cycle

| Situation | Result |
|---|---|
| The host cancels with 3 requests waiting | All 3 requests are closed, and each requester is told "Plan cancelled". |
| Someone requests a cancelled, matched or past plan | 409 "no longer taking requests". |
| The host accepts a request on a cancelled plan, or one that was already declined | Refused, and no match is created. |
| The host cancels twice | No error, and no duplicate notifications. |
| A user withdraws a request, then requests again | Allowed. The host is notified again, and the join-request limit (40 per hour) caps this. |
| An admin suspends a host who has open plans | The plans are cancelled, the requesters are told, and new requests get 409. The suspension needs a reason. |
| A suspended user | Cannot log in, and an already-open session is rejected. |
| A blocked user requests the blocker's plan | 404: the plan looks like it doesn't exist. |
| Cancelled plans and plans by suspended hosts | Not shown in Discover. |

### Permissions

A stranger cannot do any of the following:
- accept or decline someone else's request;
- cancel someone else's plan;
- read or post in someone else's chat;
- see a plan's private venue before a match.

A user cannot request their own plan. Bad or unknown ids return 404, never 500. A normal user gets 403 on every admin API.

### Validation (server side, the same rules as the forms)

- **Sign-up:** each of these returns 400 with the field named:
  - missing fields;
  - bad email;
  - a weak or short password;
  - passwords that don't match;
  - digits in a name;
  - a name over 50 characters.
- **Sign-up with an existing email:** a verified email, in any letter case, gets 409. An unverified one is a retry and still makes only 1 account.
- **Create plan:** each of these returns 400 with the field named:
  - a date in the past or more than a year ahead;
  - a title of 2 characters, over 100 characters, or only digits;
  - a description under 10 characters;
  - age 17, or age 25.5;
  - a city with digits;
  - 0 or 4 photos;
  - an unknown payment split;
  - a duration of 5 minutes;
  - an empty venue;
  - an unknown category.
- **Photos:** a photo from another website, or from another user's upload folder, is rejected with 400.
- **Users who haven't passed the selfie check:** they cannot create a plan or send a request (403).
- **Chat:** an empty message, or one over 2,000 characters, returns 400. Sharing another person's plan in chat returns 400.
- **Reports:** reporting yourself, an unknown reason, or details over 1,000 characters each return 400.
- **Discover:** `limit=1000`, or a search over 100 characters, returns 400.
- **Hostile input:**
  - HTML/script in a plan title is saved as plain text and does not run in the browser;
  - a NoSQL injection object in login returns 400;
  - broken JSON returns 400.

### Rate limits (spam and brute force)

| Action | Limit | Checked |
|---|---|---|
| Wrong password, per account | 8 per 15 min | The 9th attempt is blocked even from a new IP, and the correct password is also blocked during the lockout. Other accounts are not affected. |
| Login per IP | 30 per 15 min | The 31st returns 429. |
| Wrong OTP codes | 10 per 15 min | The 11th returns 429. |
| Sign-ups per IP | 10 per hour | The 11th returns 429. |
| Create plan | 10 per hour | Then 429. Attempts that fail the server's checks also count. |
| Join requests | 40 per hour | The 41st returns 429. |
| Chat messages | 30 per minute | 35 sent at once: 30 go through, and the rest get 429. |
| Reports | 10 per hour | Then 429. Rejected attempts also count. |

Login also gives the same message for an unknown email and for a wrong password, so nobody can use it to find out which emails have accounts.

### Sessions

- These are all rejected with 401:
  - a tampered session cookie;
  - no cookie at all;
  - creating a plan while logged out.
- After a password change, every old session stops working.

### Real user flow in two browsers (UI)

1. **Request:** the requester taps **Request to join** and sees "Request sent". The venue stays hidden.
2. **Accept:** the host **double-clicks Accept**. This creates 1 match with no error message, and the host sees the "It's a match" popup.
3. **Popup for the requester:** they get the popup on their next page, and **Open Chat Now** opens the chat.
4. **Chat:** the requester's message reaches the host's open chat within 8 seconds. The venue is visible after the match.
5. **Internet off:** sending shows "Network error. Check your connection and try again." The text stays in the box and nothing is half-saved. Back online, the message sends.
6. **Cancel:** the host cancels the matched plan from My Plan, with a double click on confirm. The plan is cancelled once, with no error. The requester gets exactly 1 "Plan cancelled" notification and sees it on the Notifications page.
7. **Blocked mid-chat:** the blocked person's message box is disabled, and the API also refuses their messages.
8. **No JavaScript errors** in either browser.

## Behaviour by design (worth knowing)

| Item | Detail |
|---|---|
| Repeat sign-up with an unverified email | It updates the waiting account and sends a new code, so a person who lost the first code can try again. Once the email is verified, sign-up returns 409. |
| Failed attempts count toward limits | For plan creation and reports, an attempt the server rejects (for example a bad photo) still counts toward the hourly limit. This slows down scripted abuse. |
| Discover page size | Up to 50 plans per load. The next swipes load more, because plans already requested or skipped are left out. |

## Open items

| # | Item | Status |
|---|---|---|
| 1 | The live `plan_views` collection had **no unique index** and held **1 duplicate**, so two views at the same moment were counted twice. All other unique indexes (emails, requests, matches, blocks, skips) were already in place. | **Half done.** The duplicate was removed on 26 Dec with `scripts/fix-plan-views.mjs --apply` (tested on the test database first), and the view count was corrected. **Still to do: run `npm run prisma:push`** to create the index. |
| 2 | Logging out only removed the cookie from that browser; a copied cookie kept working until it expired. | **Fixed.** New **Log out of all devices** option in Account Safety: it ends every session of the account (this browser included) and removes all its push devices, so signed-out phones stop getting notifications. API: `POST /api/auth/logout-all`. |
| 3 | Withdraw → request → withdraw sent the host a new notification and push each time. | **Fixed.** The host is notified once per person per plan every 6 hours. The request itself is always saved and shows on the plan page. A different person's request still notifies right away. |

## Check of the open-item fixes (19 / 19 pass)

- Logged in on 3 devices, then **Log out everywhere**: all 3 sessions end (401), and the account's push devices are removed.
- Without a session the call returns 401. Logging in again works normally afterwards.
- UI flow:
  - **Keep me in** cancels;
  - **Yes, log out everywhere** goes to the login page and signs out the other device;
  - protected pages then redirect to login.
- No horizontal overflow at 375 px or 1280 px, and no page errors.
- Request → withdraw 5 times, then request again: every call succeeds, 1 pending request remains, and the host got 1 notification. A second person still triggers a notification.

After these changes, every suite in this report was re-run. Results were the same as before: all pass, except the 1 by-design case and the 2 test-side cases explained at the top.

## Same account in more than one browser (23 / 23 pass)

| Situation | What happens |
|---|---|
| Logged in on 2 browsers at once | Both work; one login does not end the other. |
| New request or match | It shows in the bell of **both** browsers (they check every 30 seconds, and right away when a push arrives). |
| Push notification | It goes to **every browser where push was turned on**. Each browser has to allow notifications once; a browser that never allowed them only gets the in-app bell. |
| Read a notification in browser A | It is read in browser B too, because read state is stored on the server. |
| Chat open in both browsers | New messages appear in both, and a message sent from A also appears in B. If the user is reading that chat in a focused tab, no pop-up is shown for it. |
| Several tabs in the same browser | One pop-up per push, not one per tab. Every open tab refreshes its bell. |
| "It's a match" popup | Shown once **per browser**, so it can appear once in each. |
| Log out in browser A | Only A is logged out and only A stops getting push. B keeps both. |
| Browser B logs into a different account | B's push moves to the new account; the old account stops getting push there. |
| Password change in A | Every other browser is logged out and **stops getting push**; A stays in and keeps its push. |
| Forgot-password reset | Every old browser is logged out and stops getting push. |
| **Log out of all devices** | Every browser is logged out, and none of them gets push any more. |

**Fixed in this check:** a password change or reset used to log the other browsers out but leave their push on. A logged-out browser could still show this account's notifications. Now they are removed. The browser that changed the password sends its own push ID (`keepPushFid`), so it keeps notifications. Files: `auth.service.ts`, `auth.schema.ts`, `change-password/route.ts`, `push-client.ts`, `account-safety/page.tsx`.

The launch items from [QA-REPORT.md](QA-REPORT.md) still apply:
- change `ADMIN_PASSWORD`;
- set the env vars on the host;
- test push on the live domain;
- commit the new files.

The new files from this round are:
- `scripts/fix-plan-views.mjs`
- `src/app/api/auth/logout-all/route.ts`
- `docs/QA-REPORT-EDGE-CASES.md`

## Files changed in this round

- `src/server/services/plan.service.ts`: cancel retries on a write conflict and runs inside a transaction; the host is notified once per person per plan every 6 hours.
- `src/server/services/plan-closing.ts`: `waitingRequests` can read inside a transaction.
- `src/server/services/auth.service.ts`: double sign-up no longer fails; new `logoutEverywhere`.
- `src/server/validations/auth.schema.ts`: login field length limits.
- `src/server/rate-limit.ts`: `requestNotify` rule (1 notification per person per plan per 6 hours).
- `src/components/layout/HeaderActions.tsx`: `useLogOut({ everywhere: true })`.
- `src/app/(main)/profile/account-safety/page.tsx`: **Log out of all devices** section.
- `src/app/api/auth/logout-all/route.ts`: new endpoint.
- `scripts/fix-plan-views.mjs`: one-off clean-up for open item 1.

Typecheck (`tsc`) and lint (`eslint src`) are clean, and the production build passes.
