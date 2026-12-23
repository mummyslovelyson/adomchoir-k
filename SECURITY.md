# Security & CIA Triad Controls

This document maps the protections applied in the Adom Choir application to the
**CIA triad**: Confidentiality, Integrity and Availability.

## Confidentiality

| Control | Where |
| --- | --- |
| Strict security headers (CSP, HSTS in production, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`) | `Backend/src/middleware/security-headers.js` |
| Framework fingerprint removed (`X-Powered-By`) | `Backend/src/app.js` |
| Access tokens delivered as `HttpOnly` cookies; CSRF cookie is intentionally readable for double-submit | `Backend/src/modules/auth/auth.controller.js`, `Backend/src/middleware/csrf-protection.js` |
| JWT algorithm allowlist (`HS256`), issuer/audience binding, token-type checks | `Backend/src/shared/security/jwt.js` |
| JWT secrets must be 32+ chars, non-placeholder, and different from each other (startup is blocked in production if not) | `Backend/src/config/environment.js` |
| Passwords hashed with bcrypt (cost 12) | `Backend/src/shared/security/hash.js` |
| Role/permission based access control on every mutating route | `Backend/src/middleware/authorize.js`, `Backend/src/modules/*/*.routes.js` |
| Notification inboxes are audience-scoped (own alerts, choir-wide, voice section, or staff roles) and read receipts are tracked per user | `Backend/src/modules/notifications/notification.routes.js`, `Backend/src/modules/system-admin/stateMapper.js` |
| Members cannot publish broadcasts to `All Members`/`Administrators`; officer-targeted alerts stay hidden from the wider membership | `Backend/src/modules/notifications/notification.routes.js` |
| Query strings are no longer logged; errors return a request id but no internal/DB details in production | `Backend/src/middleware/request-logger.js`, `Backend/src/middleware/error-handler.js` |
| Raw request bodies are only retained for payment webhooks | `Backend/src/app.js` |
| CORS restricted to configured client origin(s) with credentials allowed only for those origins | `Backend/src/config/cors.js` |
| `.env` excluded from source control, placeholders documented in `.env.example` | `Backend/.gitignore`, `Backend/.env.example` |

## Integrity

| Control | Where |
| --- | --- |
| Double-submit CSRF protection enforced for cookie-authenticated unsafe requests (Bearer clients and signed webhooks exempt) | `Backend/src/middleware/csrf-protection.js`, `src/lib/api.js` (sends `X-CSRF-Token`) |
| Prototype-pollution keys (`__proto__`, `prototype`, `constructor`) stripped from request bodies/params | `Backend/src/middleware/sanitize-input.js` |
| Request payloads validated with Zod before controllers run | `Backend/src/middleware/validate.js` |
| Uploaded files verified by magic bytes, not just the client-declared MIME type | `Backend/src/middleware/upload.js` |
| Paystack webhook signatures verified before any state change | `Backend/src/modules/payments/payment.service.js` |
| Parameterized SQL everywhere; multi-step writes wrapped in transactions | `Backend/src/database/*`, `Backend/src/modules/*` |
| Changing MFA state requires the account's current password | `Backend/src/modules/auth/auth.controller.js` |
| Committee and meeting-minute records round-trip through `/state` and `/bootstrap` instead of being dropped | `Backend/sql/033_admin_collections.sql`, `Backend/src/modules/system-admin/stateMapper.js` |
| Audit logging for authentication, approvals and administrative actions | `Backend/src/modules/audit-logs`, `Backend/src/modules/notifications/adminActivity.js` |

## Availability

| Control | Where |
| --- | --- |
| Global API rate limit (300/15 min) and stricter auth limit (25/15 min) | `Backend/src/middleware/rate-limiter.js` |
| Database query concurrency cap so bursts cannot exhaust the Neon pool | `Backend/src/database/connection.js` |
| Transaction-scoped `statement_timeout`/`lock_timeout` (Neon pooled endpoint disallows startup `options`) and client `query_timeout` | `Backend/src/database/transaction.js`, `Backend/src/config/database.js` |
| Transient database errors retried with backoff | `Backend/src/database/connection.js` |
| HTTP `headersTimeout`, `requestTimeout`, `keepAliveTimeout` set to resist slowloris/hung clients | `Backend/src/server.js` |
| Graceful shutdown with a hard 10s ceiling; unhandled rejections/uncaught exceptions logged | `Backend/src/server.js` |
| Request body and upload size limits | `Backend/src/app.js`, `Backend/src/middleware/upload.js` |
| Maintenance-mode gate for the public API | `Backend/src/middleware/maintenance-mode.js` |
| Health endpoint at `/health` | `Backend/src/app.js` |
| Bootstrap runs on one reused connection (cold Neon pool no longer opens 15–37 TLS connections per load) | `Backend/src/modules/system-admin/stateMapper.js` |
| Failed bootstrap queries are logged instead of silently returning empty data | `Backend/src/modules/system-admin/stateMapper.js` |
| Refresh-cookie session restore on load, so a valid 7-day session survives the memory-only access token | `src/lib/api.js`, `src/lib/db.js` |
| Dashboard shows a "Could not load live data" banner with retry instead of empty statistics | `src/layouts/AdminLayout.jsx`, `src/lib/db.js` |

## Production checklist

1. Set `NODE_ENV=production` so HSTS and `Secure`/`SameSite=None` cookies activate.
2. Rotate every value in `Backend/.env` that was ever shared or committed — especially
   `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `RESEND_API_KEY` and
   `SMSONLINEGH_API_KEY`.
3. Serve the API over HTTPS and set `CLIENT_URL` to the exact frontend origin.
4. Keep `TRUST_PROXY=true` only when running behind a trusted reverse proxy (Render,
   Railway, Nginx, etc.), otherwise rate limiting can be bypassed.
5. Run `npm run db:check` and the test suite before deploying.
6. Apply the SQL migrations in `Backend/sql/` (including `033_admin_collections.sql` and
   `034_notification_reads.sql`) before starting the new API build.
