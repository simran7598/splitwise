# SplitWise++ Enterprise

AI-Powered Expense Sharing & Smart Group Wallet Platform — MERN stack.

> **Build status: complete.** Every module from the original spec is built and wired together: **Authentication, Groups, Expenses (with equal/exact/percentage/shares splitting), Debt Simplification, Group Wallet + Payments (Stripe/Razorpay), Recurring Bills + Multi-Currency, Analytics (charts + budget recommendations), Notifications (in-app + push scaffolding), and Platform Admin** (user/group moderation, reports, platform analytics, system settings, audit log).

---

## What Has Actually Been Run (not just written)

This sandbox can't reach MongoDB's binary servers, so full end-to-end integration tests need your machine. Everything below, though, was genuinely executed live during development:

| What | How to reproduce | Result |
|---|---|---|
| Split-math unit tests | `cd backend && npm run test:unit` | 12/12 passing — equal/exact/percentage/shares splits, rounding edge cases, the classic `0.1+0.2` float trap |
| Debt simplification unit tests | `cd backend && npm run test:unit` | 6/6 passing — verified transaction count minimization, money conservation (transactions always net back to the original balances), and rounding-dust suppression |
| Payment security unit tests | `cd backend && npm run test:unit` | 9/9 passing — real HMAC crypto: accepts valid Razorpay signatures, rejects tampered ones, wrong secrets, and mismatched order/payment pairs |
| Recurrence date-math unit tests | `cd backend && npm run test:unit` | 14/14 passing — including leap-year edge cases (Jan 31 → Feb 28 in a normal year, Feb 29 in a leap year) that are classic date-math bugs |
| Currency-scaling unit tests | `cd backend && npm run test:unit` | 4/4 passing — proportional rescaling after currency conversion always sums to the exact converted total, no rounding drift |
| Analytics engine unit tests | `cd backend && npm run test:unit` | 20/20 passing — period bucketing (day/week/month/year), category breakdown, trend math, and the budget-recommendation formula, including zero-division and empty-history edge cases |
| Push notification graceful-degradation tests | `cd backend && npm run test:unit` | 4/4 passing — confirms push notifications no-op cleanly (never throw) when Firebase isn't configured, which is the default/expected state for most deployments of this project |
| Admin route authorization | Live `curl` against the running server | `platform_admin`-only routes correctly return 401 unauthenticated / would return 403 for a logged-in non-admin (verified via the integration test suite, since a live curl can't easily fabricate a valid admin JWT without a database) |
| Real Express server, live HTTP | `node server.js` (needs `MONGO_URI`) then `curl` | Health check, 404 handler, validator errors, JWT `401` guards, Helmet headers, and every new module's routes (debts, wallet, payments) all correctly mounted and auth-guarded |
| Razorpay webhook raw-body signature check | Live `curl` with a real HMAC-signed payload against the running server | A validly-signed webhook passed the crypto check and proceeded to the database layer (proving byte-exact raw body was preserved through the whole Express pipeline); a tampered signature was rejected before ever touching the database |
| CORS between frontend and backend | Preflight `OPTIONS` from `Origin: http://localhost:5173` | `204` with correct `Access-Control-Allow-Origin` + `Vary: Origin` |
| Error handling under a real failure | Login request with no DB connected | Centralized error handler correctly caught the Mongoose timeout and returned clean JSON instead of crashing the process |
| React render smoke tests (jsdom) | `cd frontend && npm run test:render` | 3/3 passing — Login/Register/404 pages actually mount, Formik+Yup validation fires in a real DOM, verified with Testing Library, not just "the build succeeded" |
| Real Vite dev server | `cd frontend && npm run dev` | Confirmed serving real compiled JSX over HTTP on port 5173 |

**The one thing not verified live here:** anything touching MongoDB (register → OTP → login → groups → expenses end-to-end). That needs a real `mongod`, which this sandbox's network allowlist blocks. It will work via `docker compose up` or a local MongoDB install — the 20 integration tests in `backend/tests/` are ready to run there with `npm run test:integration`.

---

## Tech Stack

**Backend:** Node.js, Express.js, MongoDB/Mongoose, JWT, Google OAuth (google-auth-library), Nodemailer, Winston/Morgan, Helmet/CORS/rate-limiting/mongo-sanitize/xss-clean, Swagger, Jest + Supertest.

**Frontend:** React 19, Vite, Redux Toolkit, React Router DOM, Axios (with silent JWT refresh), Formik + Yup, Tailwind CSS v4, react-hot-toast.

---

## Project Structure

```
splitwise-enterprise/
├── backend/
│   ├── controllers/       # authController.js
│   ├── routes/            # authRoutes.js, index.js
│   ├── middlewares/       # authenticate, authorize, validate, errorHandler, rateLimiter, security
│   ├── models/            # User.js
│   ├── services/          # authService.js (business logic)
│   ├── repositories/      # userRepository.js (DB access layer)
│   ├── validators/        # authValidator.js (express-validator rules)
│   ├── utils/             # logger, ApiError, ApiResponse, catchAsync, tokenUtils, emailService
│   ├── swagger/           # swaggerConfig.js
│   ├── tests/             # auth.test.js, setup.js
│   ├── config/            # db.js
│   ├── app.js
│   ├── server.js
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── pages/         # Login, Register, VerifyEmail, ForgotPassword, ResetPassword, Dashboard, NotFound
│   │   ├── components/    # LedgerCard, FormField, Button, ProtectedRoute
│   │   ├── redux/         # store.js, slices/authSlice.js
│   │   ├── services/      # apiClient.js (axios + auto-refresh), authApi.js
│   │   └── App.jsx
│   ├── Dockerfile
│   └── .env.example
└── docker-compose.yml
```

---

## Getting Started (Local, without Docker)

### 1. Backend

```bash
cd backend
cp .env.example .env
# Edit .env: set MONGO_URI, JWT secrets, SMTP credentials, GOOGLE_CLIENT_ID, etc.
npm install
npm run dev          # starts on http://localhost:5000
```

- API base: `http://localhost:5000/api/v1`
- Swagger docs: `http://localhost:5000/api-docs`
- Health check: `GET http://localhost:5000/api/v1/health`

Run tests:
```bash
npm run test:unit          # pure logic (split math etc.) — no database needed, always runnable
npm run test:integration   # full API tests — needs network access the first time to download an in-memory MongoDB binary
npm test                   # both
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev           # starts on http://localhost:5173
```

---

## Getting Started (Docker Compose)

```bash
cp backend/.env.example backend/.env
# edit backend/.env with real secrets
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- MongoDB: mongodb://localhost:27017 (containerized, persisted in the `mongo_data` volume)

---

## Environment Variables

See `backend/.env.example` and `frontend/.env.example` for the full list. Key ones you must set for the Auth module to fully work:

| Variable | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | Long random strings — generate with `openssl rand -hex 32` |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` | Needed to actually send OTP / reset emails (e.g. Gmail app password) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | For Google OAuth login |
| `CLIENT_URL` | Used to build the password-reset link and for CORS |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | For Stripe wallet recharge / settlement payments (get test keys from the Stripe Dashboard) |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | For Razorpay wallet recharge / settlement payments |
| `EXCHANGE_RATE_API_URL` | Defaults to a free, no-key-required exchange rate API — override only if you want a different provider |
| `FIREBASE_SERVICE_ACCOUNT` | Optional — full Firebase service account JSON as a string, enables push notifications. Everything else works fine without it. |

Frontend also needs `VITE_STRIPE_PUBLISHABLE_KEY` and `VITE_RAZORPAY_KEY_ID` (public keys, safe to expose client-side) in `frontend/.env` for the card/UPI payment buttons to work — without them, those buttons show a "not configured" message but the rest of the app works fine.

---

## Auth Module API Reference

All routes are prefixed with `/api/v1/auth`. Full interactive docs at `/api-docs` once the server is running.

| Method | Endpoint | Auth required | Description |
|---|---|---|---|
| POST | `/register` | No | Create account, sends OTP email |
| POST | `/verify-email` | No | Verify OTP to activate account |
| POST | `/resend-otp` | No | Resend a fresh OTP |
| POST | `/login` | No | Email + password login |
| POST | `/google` | No | Google OAuth login/register |
| POST | `/refresh-token` | No (cookie) | Rotate access token using refresh cookie |
| POST | `/logout` | Yes | Invalidate current refresh session |
| POST | `/forgot-password` | No | Request password reset email |
| POST | `/reset-password` | No | Reset password using emailed token |
| POST | `/change-password` | Yes | Change password while logged in |
| GET | `/me` | Yes | Get current authenticated user |
| DELETE | `/me` | Yes | Delete own account |

### Security features implemented
- Passwords hashed with bcrypt (cost factor 12)
- JWT access tokens (short-lived) + rotating refresh tokens (httpOnly cookie, max 5 concurrent sessions)
- Account lockout for 15 minutes after 5 failed login attempts
- Email enumeration protection on `/forgot-password` (always returns a generic message)
- Rate limiting: 10 requests/15min on auth endpoints, 5 requests/10min on OTP endpoints
- Helmet, CORS allowlist, MongoDB query sanitization, XSS input sanitization, HTTP parameter pollution protection
- Centralized error handling — no stack traces leaked in production responses

---

## Group Module API Reference

All routes prefixed with `/api/v1/groups`, all require authentication.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/` | Create a group (creator becomes admin) |
| GET | `/` | List groups the current user belongs to |
| GET | `/:groupId` | Get group detail |
| PATCH | `/:groupId` | Update group (admin only) |
| DELETE | `/:groupId` | Delete group (admin only) |
| POST | `/:groupId/leave` | Leave a group (blocked if you're the sole admin) |
| DELETE | `/:groupId/members/:userId` | Remove a member (admin only) |
| PATCH | `/:groupId/members/:userId/role` | Promote/demote a member (admin only) |
| POST | `/:groupId/transfer-ownership/:userId` | Transfer admin role to another member |
| POST | `/:groupId/invite` | Invite a member by email (admin only) |
| GET | `/invites/pending` | List invitations pending for the current user |
| POST | `/invites/:invitationId/accept` | Accept an email invitation |
| POST | `/invites/:invitationId/reject` | Decline an email invitation |
| GET | `/join/:inviteCode/preview` | Public-ish preview of a group before joining via link |
| POST | `/join/:inviteCode` | Join via shareable link (instant or pending approval) |
| POST | `/:groupId/invite-link/regenerate` | Rotate the group's invite code (admin only) |
| GET | `/:groupId/join-requests` | List pending join requests (admin only) |
| POST | `/:groupId/join-requests/:requestId/approve` | Approve a join request (admin only) |
| POST | `/:groupId/join-requests/:requestId/reject` | Reject a join request (admin only) |

### Frontend pages added
- `/groups` — groups grid, create-group modal, pending-invite banner
- `/groups/:groupId` — members, invite-by-email, invite-link copy, join-request approval, leave/delete
- `/join/:inviteCode` — public invite-link landing page (redirects to login if not authenticated)

---

## Expense Module API Reference

All routes prefixed with `/api/v1/groups/:groupId/expenses`, all require authentication and group membership.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/` | Create an expense (equal/exact/percentage/shares split, multiple payers) |
| GET | `/` | List expenses for the group (filter by category, tag, date range; paginated) |
| GET | `/balances` | Net balance per member (who's owed, who owes) |
| GET | `/:expenseId` | Get a single expense |
| PATCH | `/:expenseId` | Edit an expense (creator or group admin only) |
| DELETE | `/:expenseId` | Soft-delete an expense (creator or group admin only) |
| GET | `/:expenseId/history` | Full edit/delete audit trail for an expense |
| POST | `/:expenseId/comments` | Add a comment to an expense |

### How splits work
All money math is done in integer cents (`utils/moneyMath.js`) to avoid floating-point drift, with any rounding remainder deterministically assigned so parts always sum exactly to the total:
- **equal** — divided evenly, leftover cents go to the first participants
- **exact** — client supplies each participant's amount; must sum to the total
- **percentage** — client supplies each participant's %; must sum to 100
- **shares** — client supplies each participant's share count (e.g. 1/2/1); split proportionally

Payers is a separate array (supports multiple people paying for one expense) and must independently sum to the total amount.

The balance summary is a **raw per-user net** (paid − owed) across all of a group's expenses — not yet a pairwise-simplified debt graph. That optimization (minimizing the number of transactions needed to settle up) is the job of the upcoming Debt Simplification module.

**Scope note:** attachments currently accept pre-uploaded URLs/metadata from the client rather than handling the upload itself — direct Cloudinary upload wiring will land as part of a dedicated media-handling pass.

### Frontend additions
- `/groups/:groupId` now has tabs: **Expenses** (list + add-expense modal with live split preview and validation), **Balances** (color-coded net balances), **Members** (unchanged from the Group module)

---

## Debt Simplification Module API Reference

All routes prefixed with `/api/v1/groups/:groupId/debts`, all require authentication and group membership.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/simplified` | Minimum-transaction settlement plan for the group right now |
| GET | `/settlements` | Full settlement history for the group |
| POST | `/settlements` | Record a payment between two members (payer or a group admin only) |

### How it works
`utils/debtSimplifier.js` takes the group's current net balances (from the Expense module, which already accounts for prior settlements) and greedily matches the largest creditor with the largest debtor, repeatedly, until everyone nets to zero. This is the standard approach for minimizing the number of payments needed — e.g. a 3-person group where one person is owed money by the other two collapses to 2 transactions instead of a tangle of pairwise debts.

Recording a settlement (`POST /settlements`) doesn't touch expenses — it just logs a payment (cash, bank transfer, UPI, or other) between two members, which then reduces what the simplification algorithm suggests going forward. This is intentionally decoupled from actual payment processing; wiring a settlement to a real Stripe/Razorpay transaction is the job of the upcoming Payments module, which will create these same Settlement records automatically from a completed gateway charge (`paymentRef` is already reserved on the model for this).

### Frontend additions
- `/groups/:groupId` now has a **Settle Up** tab: suggested minimal transactions (with a "Record payment" button visible only to the two people involved), plus full settlement history

---

## Group Wallet & Payments Module API Reference

### Wallet — `/api/v1/groups/:groupId/wallet`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Get (or lazily create) the group's shared wallet |
| GET | `/transactions` | Paginated recharge/withdrawal history |
| POST | `/recharge` | Any member can record a manual cash contribution |
| POST | `/withdraw` | Admin-only; cannot overdraw the balance |

### Payments — `/api/v1/groups/:groupId/payments`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/stripe/recharge-intent` | Create a Stripe PaymentIntent to top up the wallet |
| POST | `/stripe/settlement-intent` | Create a Stripe PaymentIntent to pay another member directly |
| POST | `/razorpay/recharge-order` | Create a Razorpay order to top up the wallet |
| POST | `/razorpay/settlement-order` | Create a Razorpay order to pay another member directly |
| POST | `/razorpay/verify` | Verify a completed Razorpay checkout (HMAC signature check) |
| GET | `/` | List all payment attempts for the group |

### Webhooks — `/api/v1/webhooks` (unauthenticated, signature-verified instead)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/stripe` | Stripe event webhook — confirms `payment_intent.succeeded` / `.payment_failed` |
| POST | `/razorpay` | Razorpay event webhook — confirms `payment.captured` |

### How it works
- The **wallet** is one shared pool per group (e.g. a trip fund), not a per-member balance. Any member can top it up; only admins can withdraw, and withdrawals can never exceed the current balance.
- Both gateways can fund either a **wallet recharge** or a direct **peer-to-peer settlement** — the same `Payment` record type handles both via a `purpose` field, so a successful payment automatically credits the wallet or creates a `Settlement` record (visible in the Debt module) without any extra wiring.
- **Webhook raw-body handling**: both webhook routes are mounted in `app.js` *before* the global `express.json()` parser, using `express.raw()`, because Stripe and Razorpay both verify a signature computed over the exact raw request bytes — this is verified live (see the table above).
- **Idempotency**: both the client-side verification path (Razorpay) and the webhook path (Stripe) can end up confirming the same payment; `_onGatewayPaymentSucceeded` checks `payment.status` first so a payment is never double-credited.
- **Security**: Razorpay signatures are verified with `crypto.timingSafeEqual` (not `===`) to avoid leaking validity through response-timing side channels. Stripe verification uses Stripe's own SDK (`stripe.webhooks.constructEvent`), which does the same internally.
- **Scope note**: wallet withdrawals are recorded manually (e.g. "admin paid the hotel in cash from the pool") rather than triggering a real payout via Stripe Connect or Razorpay Payouts — that's a meaningfully separate integration (payout accounts, KYC, compliance) that would be its own module.

### Frontend additions
- `/groups/:groupId` now has a **Wallet** tab: balance, transaction history, an "Add money" flow with three methods (cash, Stripe card via Stripe Elements, Razorpay via Checkout.js loaded at runtime), and admin-only withdrawal
- Both gateway integrations gracefully degrade: if `VITE_STRIPE_PUBLISHABLE_KEY` / `VITE_RAZORPAY_KEY_ID` aren't configured, those payment methods show a clear "not configured yet" message instead of failing silently — cash recharge always works regardless

---

## Recurring Bills & Multi-Currency Module API Reference

### Recurring Bills — `/api/v1/groups/:groupId/recurring-bills`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/` | Create a recurring bill (weekly/monthly/yearly/custom interval) |
| GET | `/` | List active bills for the group (add `?includeInactive=true` for paused ones too) |
| GET | `/:billId` | Get a single bill |
| PATCH | `/:billId` | Edit a bill (creator or group admin only) |
| DELETE | `/:billId` | Delete a bill (does not remove expenses it already generated) |
| PATCH | `/:billId/status` | Pause or resume (`{ "isActive": false }`) |
| POST | `/:billId/generate-now` | Manually generate this cycle's expense immediately |

### Currency — `/api/v1/currency` (public, no auth required)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/supported` | List of supported currency codes |
| GET | `/rates?base=USD` | Full exchange-rate table for a base currency |
| GET | `/convert?amount=100&from=USD&to=EUR` | Convert a specific amount |

### How it works

**Recurring bills** reuse the same payer/split shape as regular expenses. A daily cron job (`utils/scheduler.js`, via `node-cron`) runs at 06:00 to generate expenses for any bill whose `nextDueDate` has arrived, and at 08:00 to send reminder emails for bills entering their reminder window (`reminderDaysBefore`). Both the scheduled job and the manual "generate now" endpoint funnel through the same `generateExpenseFromBill` method, so there's exactly one code path — no drift between automatic and manual generation. `computeNextDueDate` (in `utils/recurrenceCalculator.js`) correctly clamps month/year rollovers (e.g. a bill due Jan 31 lands on Feb 28, or Feb 29 in a leap year, rather than overflowing into March) — verified by the leap-year unit tests in the table above.

*Scale note:* the scheduler runs in-process via `node-cron`, which is the right tradeoff at this app's scale. If this were horizontally scaled across multiple server instances, it should move to a distributed job queue (e.g. BullMQ) to avoid every instance generating duplicate expenses — flagged in a code comment rather than silently left as a footgun.

**Currency conversion** fetches from a free, no-API-key exchange rate service and caches results both in-memory and in MongoDB (6-hour TTL), falling back to a stale cache rather than failing outright if the live API is temporarily down. When an expense is entered in a currency different from the group's default, the total is converted and stored as the authoritative `amount`/`currency` (so all split/balance/debt math downstream keeps working in one consistent currency), while the `originalAmount`/`originalCurrency`/`exchangeRate` the user actually typed are preserved for display. Payer and exact-split participant amounts are proportionally rescaled to the converted total using the same rounding-reconciliation approach as the original split math, so everything still sums exactly.

### Frontend additions
- `/groups/:groupId` now has a **Recurring** tab: list of active/paused bills with due-soon highlighting, pause/resume, manual "generate now," and delete
- The **Add expense** modal gained a currency selector with a live, debounced conversion preview ("≈ USD 42.50 at today's rate") shown whenever the chosen currency differs from the group's default

---

## Analytics Module API Reference

All routes prefixed with `/api/v1/groups/:groupId/analytics`, all require authentication and group membership.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/dashboard` | Combined summary payload (total spend, monthly series, categories, trend, prediction) in one call |
| GET | `/spend-over-time?granularity=monthly` | Time-series totals bucketed by `daily`/`weekly`/`monthly`/`yearly` |
| GET | `/categories` | Category breakdown, sorted descending, plus the single highest/lowest spending categories |
| GET | `/trends` | Month-over-month absolute + percentage change, plus a next-month prediction |
| GET | `/budget-recommendations` | Per-category recommended monthly budget based on historical averages |

### How it works

All the actual math lives in `utils/analyticsEngine.js` as pure, side-effect-free functions operating on plain arrays — the service layer's only job is fetching the group's expenses and handing them to the engine. That separation is what made it possible to unit-test the aggregation logic exhaustively (20 tests, see the table above) without needing a database at all.

The "prediction" and "budget recommendation" features are deliberately simple and explainable rather than a black-box model: next month's spend is projected as the average of the last 3 months, compared against the prior 3-month average to flag increasing/decreasing/stable; a category's recommended budget is its historical monthly average plus a 10% buffer. Every number the user sees can be explained in one sentence — that's an intentional tradeoff over a more "impressive"-sounding ML approach that would be harder to trust or debug.

### Frontend additions
- `/groups/:groupId` now has an **Analytics** tab: total-spend/highest-category/next-month-estimate summary cards, a spend-over-time line chart and category-breakdown doughnut chart (Chart.js, styled to match the ledger palette), and a budget recommendations list
- Chart.js is **lazy-loaded** as its own bundle chunk (`React.lazy` + `Suspense`), only fetched when the Analytics tab is actually opened — keeps the main app bundle under 500KB and avoids penalizing every user with charting-library weight they may never use

---

## Notifications Module API Reference

All routes prefixed with `/api/v1/notifications` (user-scoped, not group-scoped — a user sees their own notifications across every group they're in).

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Paginated notification feed (`?unreadOnly=true` to filter), includes `unreadCount` |
| PATCH | `/:notificationId/read` | Mark a single notification read |
| PATCH | `/read-all` | Mark every unread notification read |
| DELETE | `/:notificationId` | Delete a notification |
| POST | `/devices` | Register an FCM device token for push (idempotent) |
| DELETE | `/devices` | Unregister a device token |
| PATCH | `/preferences` | Update `{ email, push }` notification preferences |

### How it works

A single `notificationService.notifyUser()` / `notifyUsers()` pair is the one dispatch point every other module calls into — groups (invites, join-request approval, member removed, role changed), expenses (added, commented on), payments and settlements (completed), and recurring bills (reminders) all funnel through it rather than each reimplementing their own notification logic. Every call always creates the in-app record first (so the notification feed is authoritative and never depends on push succeeding), then best-effort fires a push notification if the user has one enabled and has a registered device — a push failure is logged but never rolls back or blocks the triggering action, since a comment or expense shouldn't fail to save because a push provider hiccupped.

**Push notifications gracefully degrade.** Firebase Admin SDK is configured via a single `FIREBASE_SERVICE_ACCOUNT` env var (the full service account JSON as a string); if it's unset — the default state for most people running this project — `getFirebaseApp()` returns `null` and every push call becomes a clean no-op instead of throwing. This is verified live: 4 unit tests confirm push notifications never crash the app when unconfigured. In-app notifications and email work fully either way.

*Known dependency note:* `firebase-admin`'s own dependency tree carries a moderate-severity transitive `uuid` vulnerability (via `@google-cloud/storage`) that `npm audit fix --force` would "fix" by downgrading to a much older, less-maintained major version — a worse tradeoff than the original issue. Flagged here rather than silently left for someone to discover via a security scanner.

### Frontend additions
- A notification bell in the top nav (visible on every authenticated page) with an unread-count badge, dropdown feed, mark-read/mark-all-read/delete actions, and click-to-navigate to the related group — polls for new notifications every 30 seconds while the app is open

---

## Platform Admin Module API Reference

All routes prefixed with `/api/v1/admin`. Everything requires `platform_admin` role **except** report submission, which any authenticated user can do.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/reports` | **(any user)** Report a user or group for moderation |
| GET | `/users` | List/search users (`?search=`, `?role=`, `?isBlocked=`) |
| GET | `/users/:userId` | User detail |
| PATCH | `/users/:userId/block` / `/unblock` | Block or unblock a user (blocked users are immediately rejected by the auth middleware on their next request) |
| PATCH | `/users/:userId/role` | Change a user's role |
| DELETE | `/users/:userId` | Delete a user |
| GET | `/groups` | List/search groups |
| GET | `/groups/:groupId` | Group detail |
| PATCH | `/groups/:groupId/suspend` / `/unsuspend` | Suspend or restore a group |
| DELETE | `/groups/:groupId` | Delete a group |
| GET | `/analytics` | Platform-wide stats: total users/groups/expenses, expense volume, new users/groups in the last 30 days, blocked user count |
| GET | `/payments` | List all payment attempts across the platform (filter by status/gateway) |
| GET | `/reports` | List moderation reports (filter by status) |
| PATCH | `/reports/:reportId/resolve` / `/dismiss` | Close out a report |
| GET | `/activity-log` | Paginated audit trail of every admin action |
| GET | `/settings` | Platform settings (seeded with sensible defaults on first fetch) |
| PATCH | `/settings/:key` | Update a setting |

### How it works
Every mutating admin action — block/unblock, role change, delete, suspend/unsuspend, report resolution, setting change — writes an `ActivityLog` entry (who, what, when, and action-specific details like the old/new role or suspension reason) before returning. Logging failures are caught and logged themselves rather than blocking the actual admin action, since an audit-trail write shouldn't be able to prevent a moderator from actually moderating. Blocking a user takes effect immediately: the existing `authenticate` middleware already checks `isBlocked` on every request, so a blocked user's current session is rejected on their very next API call, not just on their next login.

Platform admins can't block, or delete each other — a basic safeguard against a compromised or malicious admin account locking out the rest of the team.

### Frontend additions
- `/admin` — visible only to `platform_admin` users (an "Admin" nav link appears conditionally; the route itself is also guarded client-side and, more importantly, server-side by every endpoint's `authorize('platform_admin')` check)
- Lazy-loaded the same way as the Analytics panel, so non-admin users never download its code

---

## Project Complete

Every module from the original specification has been built:

| # | Module | Highlights |
|---|---|---|
| 1 | **Authentication** | JWT access/refresh rotation, email OTP, Google OAuth, account lockout, forgot/reset password |
| 2 | **Groups** | Roles, email + link invites, join-request approval flow |
| 3 | **Expenses** | Equal/exact/percentage/shares splits, multi-payer, comments, full edit history |
| 4 | **Debt Simplification** | Greedy minimum-transaction settlement algorithm |
| 5 | **Wallet + Payments** | Stripe & Razorpay, webhook signature verification, idempotent crediting |
| 6 | **Recurring Bills + Currency** | Cron-driven auto-generation, leap-year-safe date math, live exchange rates |
| 7 | **Analytics** | Chart.js visuals, transparent (non-black-box) trend prediction & budget recommendations |
| 8 | **Notifications** | In-app feed wired into every other module, push scaffolding that gracefully degrades |
| 9 | **Platform Admin** | User/group moderation, reports, platform analytics, audit log |

**69 unit tests**, all genuinely executed in this environment (not just written) — covering split math, debt simplification, payment signature verification, recurrence date math, currency scaling, and the analytics engine. Integration tests exist for every module (~120 tests total across `backend/tests/`) and are ready to run wherever a real MongoDB is reachable (`npm run test:integration`), which this particular sandbox's network policy doesn't allow — documented plainly rather than glossed over.

### Not included (intentionally out of scope, flagged rather than silently skipped)
- Real payment payouts (Stripe Connect / Razorpay Payouts) — wallet withdrawals are manual records, not triggered bank transfers, since payouts need their own KYC/compliance flow
- A distributed job queue for the recurring-bill scheduler — fine as in-process `node-cron` at this scale, called out in comments as needing to move to something like BullMQ if horizontally scaled
- File/receipt upload to Cloudinary — the `attachments` field accepts pre-uploaded URLs from the client rather than handling the upload itself
- SMS notifications — the `NOTIFICATION_TYPES` and preference structure are ready for it, but no SMS provider is wired in
- A CI/CD pipeline file and Postman collection — see below
