# 🎯 Red Team Attack Vectors Playbook (`app3`)

Offensive mindset checklist for testing trust boundaries and chained exploits in this codebase.

---

## 1. Authentication & Session Attacks
- **Session Fixation:** Check if `req.session.regenerate()` is called on both standard login AND OAuth (`oauthCallback`).
- **Zombie Sessions on Logout:** Verify `req.session.destroy(callback)` completes before `res.redirect()` and clears the cookie.
- **Password Reset Token Exposure:** Check if `forgetPassword` renders the reset token directly in HTML or logs it, and whether `changePassword` validates `token` + `email` binding.
- **Account Enumeration:** Compare responses on `/auth/login` ("Account not found" vs "Invalid password") and `/auth/forget-password`.

## 2. Privilege Escalation & IDOR
- **Vertical Escalation:**
  - Can a `USER` (Reader) hit `POST /posts`, `POST /posts/edit/:id`, or `POST /admin/*` directly?
  - Can an `AUTHOR` hit `/admin/users/:id/promote`?
- **Horizontal IDOR:**
  - Can User A edit/delete User B's post (`POST /posts/edit/:id`, `POST /posts/delete/:id`)?
  - Can User A edit/delete/like User B's comment (`POST /posts/comments/:commentId/delete`)?
  - Can User A mark/delete User B's notifications (`POST /notifications/:id/read`, `POST /notifications/:id/delete`)?
  - Can User A update User B's profile (`POST /profile/edit`)?
- **State Machine Bypass:**
  - Can Admin approve a user whose `authorRequestStatus` is `NONE` or `REJECTED`?
  - Can a banned user still perform API actions (`POST /notifications/read-all`, `POST /posts/:id/comments`, `POST /posts/:id/reactions`)?

## 3. Cross-Site Scripting (XSS) & Injection
- **EJS Unescaped Output (`<%-`):** Search all `views/**/*.ejs` for `<%-` and verify every single usage is either a trusted partial (`include(...)`), safe helper (`sortTh`), or sanitized HTML (`sanitize-html`).
- **Stored XSS via Base64 / File Uploads:**
  - Test if `data:image/svg+xml;base64,...` is blocked in **both** `authcontroller.js` (`saveAvatarIfBase64`) and `postController.js` (`saveImageIfBase64`) and `profileController.js`.
- **DOM XSS in Client Scripts:**
  - Check `innerHTML` usage (e.g., notification dropdown in `header.ejs`, comments, search results) for missing HTML escaping (`escapeHtml`).
- **Link Injection:**
  - Check user-controlled `link` or `avatarUrl` values rendered into `href="<%= ... %>"` or `src="<%= ... %>"` for `javascript:` payloads.

## 4. CSRF & Clickjacking
- **CSRF Coverage:** Check `sameSite` cookie attribute (`lax` vs `none`) and whether state-changing `GET` routes exist (e.g., `GET /auth/logout`, `GET /admin/...`).
- **Clickjacking:** Verify Helmet `X-Frame-Options` / `frame-ancestors` CSP directive.

## 5. WAF / Rate Limit Bypass
- **IP Spoofing:** Inspect `getClientIp(req)` in `middleware/securityMiddleware.js` — does it blindly trust `X-Forwarded-For` headers from untrusted clients to bypass IP bans or login rate limits?
- **Input Validation Gaps:** Check `parseInt(req.params.id)` for `NaN` handling, negative numbers on coffee tips (`amount`, `amountMmk`), and oversized JSON/base64 payloads.
