---
name: security-redteam-owasp
description: >-
  Professional Security, Red Team, and OWASP Top 10 skill for this Express.js
  blog app. Activate this skill when the user asks for a security audit,
  penetration test / red-team review, vulnerability assessment, OWASP Top 10
  check, threat modeling, auth/session/RBAC hardening, XSS/CSRF/IDOR/injection
  checks, or security code review.
---

# 🛡️ Security Expert Skill — Red Team & OWASP Top 10

> Professional Offensive/Defensive Security & OWASP Top 10 (2021) for `app3`
> Stack: Node.js (ESM) · Express 5 · Express-Session · Passport OAuth · Prisma ORM · PostgreSQL · EJS · Helmet

---

## ⚖️ Rules of Engagement (Mandatory)

1. **Authorized AppSec Scope Only** — Perform white-box code audits, threat modeling, and defensive hardening on this workspace (`app3`).
2. **Evidence-Based Findings** — Never guess or invent vulnerabilities. Always read the actual route, middleware, controller, and EJS view before reporting a finding.
3. **Constructive Remediation** — Every finding must include exact file/line references, impact, an attack scenario, and a concrete secure code fix.

---

## 🗂️ References (Read When Needed)

- [OWASP Top 10 Checklist](./references/owasp-top10-checklist.md) — A01–A10 checks mapped to Express, Prisma, and EJS
- [Red Team Attack Vectors](./references/redteam-attack-vectors.md) — Offensive threat scenarios tailored to `app3`
- [Security Finding Template](./references/security-finding-template.md) — Structured vulnerability report format

---

## 🔄 Red Team & OWASP Audit Workflow

```
1. Attack Surface Mapping   → Enumerate routes, middleware, auth, uploads, and admin endpoints
2. Trust Boundary Analysis  → Identify untrusted inputs (body, query, params, headers, base64, OAuth)
3. OWASP Top 10 Sweep       → Check A01–A10 systematically across controllers, lib/, and views/
4. Red Team Chaining        → Test privilege escalation, IDOR, CSRF, XSS, open redirects, token leaks
5. Risk Scoring             → Classify Critical / High / Medium / Low / Info with CWE & OWASP ID
6. Hardening & Verification → Patch vulnerabilities, re-read code, and verify syntax/tests
```

---

## 🎯 Key Attack Surfaces in `app3`

| Surface | Files to Inspect | Primary Risks |
|---------|------------------|---------------|
| **Authentication & Sessions** | `controller/authcontroller.js`, `app.js`, `lib/passport.js` | Session fixation, weak secret fallback, open `returnTo` redirect, password reset token handling, OAuth state/account linking |
| **Access Control (RBAC / IDOR)** | `middleware/adminMiddleware.js`, `middleware/authorMiddleware.js`, `controller/adminController.js`, `controller/postController.js` | Horizontal IDOR (edit/delete others' posts, comments, notifications), vertical escalation (`USER` → `AUTHOR` / `ADMIN`) |
| **Input & File Uploads** | `controller/authcontroller.js` (`saveAvatarIfBase64`), `controller/postController.js`, `middleware/upload.js` | Stored XSS via SVG/HTML uploads, oversized payloads, path traversal, MIME spoofing |
| **Templates & XSS** | `views/**/*.ejs` | Unescaped `<%-` output on user-controlled fields (post content, comments, usernames, URLs) |
| **Security Headers & WAF** | `app.js` (Helmet CSP), `middleware/securityMiddleware.js` | `'unsafe-inline'` in CSP, `sameSite` cookie config, IP spoofing via `X-Forwarded-For`, rate-limit bypass |
| **Secrets & Dependencies** | `.env`, `package.json`, `package-lock.json` | Hardcoded fallbacks, exposed stack traces, vulnerable npm packages (`npm audit`) |

---

## 🚨 Severity Classification

| Severity | Criteria | Example |
|----------|----------|---------|
| 🔴 **Critical** | Remote code execution, auth bypass, admin takeover, mass data exposure | Unauthenticated access to `/admin/*` or SQLi |
| 🟠 **High** | Privilege escalation, Stored XSS, IDOR modifying/deleting others' data, CSRF on sensitive action | Reader editing another Author's post; SVG XSS |
| 🟡 **Medium** | Reflected XSS, weak rate limiting, missing CSRF token with `sameSite: lax`, info disclosure | Hardcoded `SESSION_SECRET` fallback; verbose error leaks |
| 🟢 **Low** | Defense-in-depth gaps, missing security headers, minor misconfigurations | Missing `X-Content-Type-Options` or overly permissive CSP |
| 🔵 **Info** | Best-practice recommendations with minimal direct exploitability | Dev-only token flow documentation |

---

## 🛠️ How I (the Agent) Will Perform Security Audits

When asked to run a security or red-team review, I will:

1. **Map** the target routes, middleware chain, controllers, and EJS views.
2. **Read** the exact implementation lines — no assumptions.
3. **Probe** for OWASP Top 10 & chained red-team attack paths (IDOR, RBAC bypass, XSS, CSRF, open redirect, upload abuse, secret fallbacks).
4. **Report** each confirmed vulnerability using the [Security Finding Template](./references/security-finding-template.md) with file paths, line numbers, OWASP/CWE tags, and remediation.
5. **Fix & Verify** if requested — apply minimal, clean security patches and verify with `node --check` / template compilation / tests.
