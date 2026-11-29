# 🛡️ OWASP Top 10 (2021) Checklist — Express / Prisma / EJS

Systematic security checks tailored to `app3`.

---

## A01:2021 — Broken Access Control
- [ ] Every admin route uses `isAdmin` middleware (`routes/adminRoute.js`)
- [ ] Every author-only route uses `isAuthorOrAdmin` middleware (`routes/postRoute.js`)
- [ ] Ownership verified on **all** resource mutations (`post.authorId === req.session.userId`, `comment.authorId === req.session.userId`, `notification.userId === req.session.userId`)
- [ ] `promoteToAuthor` / `approveAuthorRequest` enforces `authorRequestStatus === 'PENDING'` and blocks self-promotion
- [ ] Open Redirects prevented on `returnTo` / `Referrer` (`startsWith('/') && !startsWith('//')` and no `\@` or protocol tricks)
- [ ] `req.session` role synced against DB on privileged actions (not trusting stale cookie/session alone)

## A02:2021 — Cryptographic Failures
- [ ] Passwords hashed with `bcrypt` (cost factor ≥ 10)
- [ ] Password reset tokens generated with `crypto.randomBytes(32)` (not `Math.random()`)
- [ ] `SESSION_SECRET` required from environment (no weak hardcoded fallback in production)
- [ ] Session cookie flags: `httpOnly: true`, `sameSite: 'lax'` (or `'strict'`), `secure: true` in production
- [ ] Sensitive fields (`password`, reset tokens) excluded from `res.locals` and JSON API responses

## A03:2021 — Injection (SQLi, XSS, Command Injection)
- [ ] Prisma ORM parameterized queries used everywhere (audit any `$queryRaw` / `$executeRaw`)
- [ ] EJS templates use `<%=` (HTML-escaped) for all user-supplied data; audit every `<%-` (unescaped) occurrence
- [ ] Rich text / HTML content sanitized with `sanitize-html` before rendering with `<%-`
- [ ] Dynamic `href` / `src` attributes reject `javascript:` and `data:text/html` URIs
- [ ] No `eval()`, `new Function()`, or unsanitized `child_process` calls with user input

## A04:2021 — Insecure Design
- [ ] Rate limiting applied to login, registration, password reset, and sensitive POST endpoints
- [ ] Account suspension (`isBanned`, `bannedUntil`) enforced on login, posting, commenting, and admin access
- [ ] Business logic guards (e.g., cannot approve writer access without `PENDING` request, cannot tip negative coffee amounts)

## A05:2021 — Security Misconfiguration
- [ ] `helmet` enabled with intentional Content Security Policy (minimize `'unsafe-inline'` where feasible)
- [ ] `app.disable('x-powered-by')` or handled by Helmet
- [ ] Detailed error stacks (`err.stack`) never sent to the client in production
- [ ] Directory listing disabled on `public/`

## A06:2021 — Vulnerable & Outdated Components
- [ ] Run `npm audit` to check for known CVEs in `node_modules`
- [ ] Keep `express`, `prisma`, `passport`, `helmet`, `sanitize-html`, `multer` patched

## A07:2021 — Identification & Authentication Failures
- [ ] `req.session.regenerate()` called on login to prevent Session Fixation
- [ ] `logout` calls `req.session.destroy(cb)` and `res.clearCookie('connect.sid')` before redirecting
- [ ] Password reset tokens are single-use, short-lived (≤ 15 min), and never leaked in public responses
- [ ] Generic error messages on password reset to mitigate user enumeration

## A08:2021 — Software & Data Integrity Failures
- [ ] File uploads / base64 images validate magic bytes or strict allowlist (`jpg`, `png`, `webp`, `gif` — never `svg` or `html`)
- [ ] Upload size limits enforced (`10mb` body limit / multer limits)
- [ ] `package-lock.json` committed for deterministic installs

## A09:2021 — Security Logging & Monitoring Failures
- [ ] Failed logins, banned access attempts, unauthorized admin access (403), and password changes logged via `logSecurityEvent`
- [ ] Security logs protected behind `isAdmin` and never expose raw passwords or session secrets

## A10:2021 — Server-Side Request Forgery (SSRF)
- [ ] Server does not fetch arbitrary user-supplied URLs (`fetch(req.body.url)`)
- [ ] Any external webhook/callback URLs strictly allowlisted
