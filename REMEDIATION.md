# Adom Choir Kumasi security remediation
22 December 2026 • Internal engineering report • Local code verification and live maintenance recovery

## Member recovery and dashboard update

On 22 December 2026, the two active member profiles archived together at 11:01:18.155 UTC were restored in one transaction. The update required a matching active member account for each profile, and checked both links before committing. A separate read confirmed two visible profiles, four active accounts (one admin, one treasurer, two members), one application, five payments and maintenance off. No new profiles were created. No audit entry identified the initiating action in the time window checked.

Rehearsals, events, attendance, leadership positions and songs each had zero records. This does not establish whether they previously contained records. If earlier records are expected, compare against an isolated restored backup before reconciling. Never overwrite the current database with an older copy.

All 53 extracted dashboard SELECT statements checked with EXPLAIN were accepted by the live schema. This does not establish that a specific browser session can authenticate or that all queries always complete. Admin data now subscribes to the shared store, failed reads surface an error, anonymous and incomplete refreshes cannot overwrite the active admin directory, and sign-out clears the workspace. User management waits for save confirmation. Snapshot omissions no longer trigger directory archival or bulk collection deletions. Member removal uses the existing permission-checked endpoint. Other supported removals use explicit item identifiers.

The local suite passed 28 backend tests and 4 frontend tests. The production build and lint on changed application modules passed. The updated code has not been deployed. Test backend first and frontend immediately afterwards in staging. Never pair the new frontend with the previous destructive snapshot handler in production. Confirm login, directory visibility, refresh, explicit removal and recovery from an expired session with test accounts before release.

Additional changes cover src/lib/authStore.js, src/lib/db.js, src/lib/api.js, src/layouts/AdminLayout.jsx, tests/state-sync.test.mjs and the following JSX files under src/pages/admin — Announcements, Applications, Attendance, AuditLogs, Bookings, Donations, Events, Expenses, Finance, Leadership, Media, Members, Merchandise, Messages, Music, Orders, PaymentForms, Rehearsals, Reports, Roles, Ticketing and Users. Backend changes cover src/modules/system-admin/stateMapper.js, src/modules/system-admin/systemAdmin.routes.js and tests/integration/hardeningDatabase.test.js.

## Maintenance recovery update

After the initial report, the owner confirmed the production database and authorized reopening. The maintenance flag was changed to false on one matching settings row. Both the Vercel and Render bootstrap endpoints returned HTTP 200, success true and maintenance false on two checks. No production write to /state was tested. The live flag change supersedes the initial maintenance status below. The application changes remain undeployed.

The local update uses the authorized admin settings endpoint, checks the server response before reporting success, excludes settings from bulk snapshots and prevents bulk updates from changing maintenance. Failed saves retain local edits and offer a manual retry. The backup display reads recorded status instead of claiming a new backup. The Paystack key is managed on the server. Additional files include src/pages/admin/Settings.jsx and tests/state-sync.test.mjs. The frontend workflow now runs all three tests. All three frontend and 26 backend tests passed, along with the production build and lint on the affected frontend modules.

## Release decision

Hold production rollout until staging passes. Both working trees are on security/hardening. Changes are local and uncommitted. No deployment, production records, credentials, live payment, live upload, or maintenance setting were changed. Two Git backups preserve tracked and staged pre-hardening work, including the preceding maintenance fix. They are not database backups. Untracked runtime logs and local environment files are excluded.

The public bootstrap previously returned MAINTENANCE_MODE while health succeeded. Maintenance remains intentional until an authorized administrator decides to reopen. After deployment use /admin/login, verify the sign-in code, then use Settings to disable maintenance and save if reopening is intended. Confirm a fresh public page loads. During maintenance public requests can still receive a single 503. Client retries for this specific response stop.

## Findings and evidence

The baseline below comes from the supplied report and pre-change configuration. The right column describes local evidence only. No live response is certified.

| Finding | Before | Local result |
|---|---|---|
| SEC-001 | No frontend CSP | Enforcing frame-ancestors 'none', object-src 'none' and base-uri 'self'. The full script, network, frame, font, image, media and form policy is report-only. Still open. |
| SEC-002 | No framing controls | DENY and frame-ancestors 'none' asserted in config tests. |
| SEC-003 | Secure missing on observed CSRF cookie | Production-mode HTTP test observed Secure, SameSite=None, JS-readable host-only CSRF cookie. Access and refresh cookies use HttpOnly. Missing and matching CSRF proofs tested. Render environment detection also enables secure cookies. |
| SEC-004 | No MIME sniffing protection | nosniff asserted in config. Verify actual asset MIME types at edge. |
| SEC-005 | No referrer policy | strict-origin-when-cross-origin asserted. Application lookup now submits email in a POST body. |
| SEC-006 | No permissions policy | camera=(self) preserves profile photo capture. Microphone and geolocation blocked. |
| SEC-007 | Reported public caching on auth error | no-store asserted on local CSRF success and malformed login error. Express sets it before parsing and Vercel config covers API paths. |

The full candidate policy in vercel.json permits inline styles for existing UI rendering and HTTPS image/media hosts for user-managed content. Scripts are self-only. Review actual media hosts and narrow where practical. In staging, inspect browser CSP messages on public, admin, member, payment, video and photo flows. There is no remote violation collector. After review, move the validated full policy into Content-Security-Policy, remove the report-only entry, repeat the tests and inspect delivered headers. See [MDN on report-only CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy-Report-Only).

## Changes and compatibility

- Authentication checks session membership, revocation and expiry. Refresh rotation is a single SQL statement. Existing tokens without session IDs require fresh sign-in. System admins must complete MFA. Test email or SMS delivery before cutover. Public OTP endpoints no longer issue reset or MFA codes. Existing dedicated flows handle those purposes. OTP use is atomic with a five-failure cap. Password reset responses omit delivery-channel details.
- Applicant registration now requires an emailed code. Status and withdrawal use separate emailed confirmations. Clients must migrate from GET status to POST status/code and POST status. Withdrawal updates the database without deleting records. Member photo capture retains same-origin camera access.
- Payment verification checks provider reference, currency and amount. Manual verification remains permission-gated. Public verification returns only reference and status. Receipt PDFs now require the owner or finance authorization. Webhook storage omits raw customer payloads. Payment callbacks must match configured origins. Test custom integrations against these changes.
- Public media lists filter unpublished records before pagination. Multipart fields and sizes are bounded. Logging uses route templates and avoids raw error messages in the request error handler. PostgreSQL now verifies certificates. Configure trusted CAs as needed.
- Routes are lazy-loaded. Public indexing assumes the reported Vercel hostname is canonical. Hashed assets have immutable caching. Existing API rewrites and SPA fallback are preserved. Unknown routes still use the React not-found screen and may return HTTP 200.

## Reproducible checks

| Check | Result |
|---|---|
| Frontend node --test tests/headers.test.mjs | 2 passed, configuration only |
| Frontend npm run build | Passed in 2.45 seconds. Main JS fell from 1,605.75 kB to 510.82 kB, about 68% smaller. Estimated gzip 168.07 kB. Total JS 1,641,666 bytes across 104 files. This measures deferred loading, not total savings or browser timing. |
| ESLint on seven edited frontend JS and JSX files | Passed |
| Backend npm test | 26 passed, 0 failed |
| Both repositories, npm audit and npm audit --omit=dev | 0 known vulnerabilities reported. npm outdated identified available upgrades including React, ESLint, Express and Multer. Major upgrades deferred for separate compatibility testing. |
| CI | Added build or tests, dependency audit and redacted Gitleaks workflow. Hosted runs and history scan pending. |

Tests use local HTTP and isolated in-memory PostgreSQL with a representative schema. They cover 401 and 403 behavior, MFA session requirements, rotation, logout, single-use OTPs, application confirmation and withdrawal, settlement amount/currency and duplicate-credit protection, public media pagination and file signatures. Existing tests cover webhook signature handling. No provider transaction, real OTP delivery, full database migration, browser login or external storage was exercised.

## Staging, operations and remaining work

1. Use separate preview projects, test accounts, sandbox payment credentials and a disposable database with the deployed schema. Set NODE_ENV=production, exact approved CLIENT_URL origins, HTTPS, distinct signing secrets, validated database TLS and correct proxy settings. Keep the Vercel same-origin API proxy. Configure staging rewrites and CSP to use staging services before preview. Never point a test deployment at production data.
2. Confirm database role privileges, network restrictions, encrypted backup access and timing. Take a protected snapshot before release. Restore a copy to an isolated database, verify schema and record counts, and record restore time. No restoration has been attempted.
3. Run npm ci in each repository, then the checks above. Exercise registration, status, withdrawal, password reset, administrator MFA, session expiry, logout, photo capture, dashboards, private member records, role separation, maintenance recovery, and receipts. Confirm cookie behavior in supported browsers. Verify private object delivery controls and malware scanning with the storage provider. Filtering metadata alone cannot secure previously public object URLs.
4. Use provider sandbox accounts only for payment initiation, callbacks, webhook reconciliation, partial payments, manual verification, receipts and refunds. Verify totals and ledger records. Independently review all remaining controller permissions, bulk state synchronization, upload and download authorization, logging, retention and data minimization. Arrange independent security testing before sign-off.
5. Compare the delivered frontend and API headers against the table on staging and production, including errors. Check compression, MIME types, cache behavior, missing assets and Lighthouse metrics. Run CI and review its results before release. No staging deployment or production rollout was available in this session.
6. Configure protected alerts for service outages, sustained API errors, failed authentication, role changes, financial adjustments and security settings. Confirm access and retention limits for logs, applications, backups, photos and private communications. Have the responsible data protection lead check registration, collection purposes, retention, processor agreements and rights procedures against [Ghana Data Protection Commission guidance](https://dataprotection.org.gh/wp-content/uploads/2025/07/GUIDELINES-TO-DEMONSTRATE-DATA-PROTECTION-COMPLIANCE-1.pdf). Legal compliance has not been established.

## Rollback

Record the last known good frontend and backend deployment IDs before rollout. If checks fail, restore the matching pair, confirm health and sign-in, and reconcile pending payments before reopening. No database schema migration is required. Do not overwrite newer financial or membership records with a backup. For local comparison, use git diff backup/pre-hardening in each repository and check untracked additions separately. To examine the saved sources without disturbing current work, use git worktree add --detach with a new directory and the backup/pre-hardening ref. Frontend snapshot f4da23e, backend ddbf499. Keep these snapshots local, especially the pre-existing staged archive.

## Modified files

Paths are relative to each repository. The earlier maintenance changes are included for release review. Pre-existing staged README.md, SECURITY.md and the frontend ZIP are untouched.

### Frontend

- vercel.json, public/robots.txt, public/sitemap.xml
- src/App.jsx, src/layouts/AdminLayout.jsx, src/layouts/PublicLayout.jsx
- src/lib/api.js, src/lib/db.js, src/pages/auth/Register.jsx, src/pages/public/Home.jsx
- tests/headers.test.mjs, .github/workflows/checks.yml, REMEDIATION.md

### Backend

- package.json, package-lock.json, .github/workflows/checks.yml
- src/app.js, src/config/app.config.js, src/config/cors.js, src/config/database.js
- src/middleware/authenticate.js, src/middleware/csrf-protection.js, src/middleware/error-handler.js, src/middleware/maintenance-mode.js, src/middleware/request-logger.js, src/middleware/upload.js
- src/modules/auth/auth.controller.js, src/modules/auth/auth.service.js, src/modules/auth/auth.validation.js, src/modules/auth/otp.service.js, src/modules/auth/session.service.js, src/modules/auth/token.service.js
- src/modules/media/media.routes.js, src/shared/helpers/repositoryHelpers.js, src/modules/system-admin/stateMapper.js
- src/modules/membership-applications/application.controller.js, application.repository.js, application.routes.js, application.service.js and application.validation.js in the same directory
- src/modules/payments/payment.controller.js, payment.repository.js, payment.routes.js and payment.service.js in the same directory
- tests/integration/hardeningDatabase.test.js, tests/security/hardening.test.js
