# Backend Hardening Summary — Adom Choir Project

## Overview
The application's backend (API + database sync) has several areas where server-side security can be strengthened. All frontend fixes from the code review are in place. This document documents additional server-side hardening recommendations.

---

## 1. Authentication & Session Security

### Current State
- Access tokens live in JavaScript memory (`inMemoryAccessToken` in `api.js`)
- 7-day refresh cookie handles rotation
- CSRF double-submit pattern is implemented (cookie token echoed as `X-CSRF-Token`)
- Rate limiting not explicitly configured

### Hardening Recommendations
| # | Recommendation | Priority |
|---|----------------|----------|
| 1 | **Add rate limiting** to authentication endpoints (`/auth/login`, `/auth/refresh-token`) to prevent brute-force attacks. Recommended: 5 attempts per 15 minutes per IP. | High |
| 2 | **Implement token rotation** — each successful token refresh should invalidate the previous refresh token, preventing token reuse attacks. | High |
| 3 | **Add account lockout** — after N failed login attempts, lock the account for 30 minutes, with exponential backoff. | Medium |
| 4 | **Shorten access token TTL** — current implementation relies on 7-day refresh cookie; consider reducing access token duration to 1-2 hours with refresh via API. | Medium |

---

## 2. API Rate Limiting & DoS Protection

### Current State
- Axios timeout set to 120 seconds (`timeout: 120000`)
- No explicit rate limiting in the Node/Express backend (if applicable)

### Hardening Recommendations
| # | Recommendation | Priority |
|---|----------------|----------|
| 1 | **Add rate limiting middleware** (e.g., `express-rate-limit` or `limiter`) for all API routes, especially: `/api/v1/auth/*`, `/api/v1/payments/*`, `/api/v1/auditions/*` | High |
| 2 | **Add request size limits** — limit request body size to prevent payload exhaustion (e.g., 10MB max). | Medium |
| 3 | **Add response headers** — `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` for transparency. | Low |

---

## 3. Input Validation & Injection Prevention

### Current State
- Zod validation used for forms (login, register, contact)
- Manual phone/email validation in `memberFiles.js`
- SQL injections not a concern (using Axios + JSON only)
- No explicit XSS sanitization on the backend (frontend escapes in MemberImport)

### Hardening Recommendations
| # | Recommendation | Priority |
|---|----------------|----------|
| 1 | **Validate all inputs** on the server, not just the client. Every endpoint should use Zod or Joi schemas. | Critical |
| 2 | **Sanitize all string inputs** — trim whitespace, limit length, reject HTML/Script characters. | Critical |
| 3 | **Add payload size limits** — especially for file uploads (`memberApi.importMembers`) and large CSV imports. | High |

---

## 4. Payment & Financial Security

### Current State
- Paystack integration for payments
- Payment references generated via `uid()` (cryptographically secure)
- Idempotency keys supported for payment initialization
- Manual payments recorded without real-time gateway verification beyond init

### Hardening Recommendations
| # | Recommendation | Priority |
|---|----------------|----------|
| 1 | **Verify webhooks** — Paystack sends webhooks on payment status changes. Verify the webhook signature on your backend before updating database state. | Critical |
| 2 | **Idempotency enforcement** — ensure the same `idempotencyKey` cannot be used to create duplicate payments. Check server-side before creating a new payment. | High |
| 3 | **Payment amount validation** — on the server, verify that the requested amount matches the expected form amount (prevent amount tampering). | Critical |
| 4 | **CSRF on payment endpoints** — ensure all payment-related POST endpoints check CSRF tokens, even though the frontend already echoes them. | High |

---

## 5. Database & Sync Security

### Current State
- `setDB()` / `saveDB()` / `deleteFromDB()` update Zustand state + sync to server
- `userWrites` tracking added (from code review fix)
- Background sync debounced at 1.2s
- No server-side data validation beyond what `dataApi.*` functions do

### Hardening Recommendations
| # | Recommendation | Priority |
|---|----------------|----------|
| 1 | **Server-side data validation** — every `saveDB()`, `saveUsers()`, `syncDatabase()` call should be validated on the server before persisting. Don't trust client-side state entirely. | Critical |
| 2 | **Add optimistic concurrency control** — version numbers on database records to prevent lost updates when multiple users edit simultaneously. | High |
| 3 | **Add audit logging** at the API layer — every write should log: who, what, when, IP address. Already partially done via `logAudit()`, ensure it covers all API endpoints. | Medium |
| 4 | **Add data size limits** — limit the number of records in a single sync (e.g., max 500 members per import, max 100 payment records per batch). | Medium |

---

## 5. Role-Based Access Control (RBAC)

### Current State
- Client-side `hasPermission()` in `authStore.js` for UI gating
- Server-side roles exist in database but may not be enforced on all endpoints
- Admin blocked from `/users`, `/roles`, `/settings`, `/auditLogs` via `ADMIN_BLOCKED_MODULES`

### Hardening Recommendations
| # | Recommendation | Priority |
|---|----------------|----------|
| 1 | **Enforce RBAC on the server** — every API endpoint should check the user's role/permissions before performing the action. The client `hasPermission()` is UI-only. | Critical |
| 2 | **Add endpoint-level permissions** — create a middleware like `requirePermission('finance', 'create')` that checks both the user's role and their specific role permissions. | High |
| 3 | **Add superadmin-only endpoints** — ensure only superadmin can access `/users`, `/roles`, `/settings` management. | High |

---

## 6. Error Handling & Information Disclosure

### Current State
- `getApiError()` maps error codes to user-friendly messages
- Some errors include raw server data in messages (potential info disclosure)
- Stack traces not shown to users (good)

### Hardening Recommendations
| # | Recommendation | Priority |
|---|----------------|----------|
| 1 | **Sanitize error messages** — ensure no server internal IDs, paths, or stack traces are exposed to the client. `getApiError()` should strip sensitive data. | High |
| 2 | **Log errors server-side** — all errors should be logged with correlation IDs for debugging, but shown to users as generic messages. | High |
| 3 | **Add error boundaries** — frontend React error boundaries for unexpected crashes. | Medium |

---

## Implementation Priority Matrix

| Priority | Effort | Impact | Focus |
|----------|--------|--------|-------|
| **Critical** | Medium | Critical | Server-side validation, RBAC enforcement, payment webhook verification, rate limiting |
| **High** | Low-Medium | High | Rate limiting, token rotation, input sanitization, error sanitization |
| **Medium** | Low-Medium | Medium | Account lockout, concurrency control, audit logging, error details removal |
| **Low** | Low | Low | Response headers, TTL adjustments, minor UI polish |

---

## Next Steps

1. **Immediate (Critical):** 
   - Add server-side input validation on all API endpoints
   - Enforce RBAC on all routes (not just client-side)
   - Verify Paystack webhook signatures
   - Add rate limiting to auth endpoints

2. **Short-term (High):**
   - Implement token rotation on refresh
   - Add idempotency key dedup on payment creation
   - Add account lockout after N failed logins
   - Sanitize all error messages

3. **Medium-term (Medium):**
   - Add request size limits
   - Implement optimistic concurrency control
   - Add global reduced-motion context
   - Add global error boundary

---

*This hardening summary complements the code review fixes already applied. All frontend security fixes (XSS, predictable IDs/passwords, DB sync race condition) are in place. The recommendations above target the server/backend layer for defense-in-depth.*