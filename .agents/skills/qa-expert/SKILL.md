---
name: qa-expert
description: >-
  Professional QA (Quality Assurance) skill for this Express.js blog app.
  Activate this skill when the user asks to test, verify, audit, find bugs,
  write test cases, do regression testing, check UI/UX quality, validate
  features, review code quality, or perform any QA-related activity. Covers
  manual testing, automated testing strategy, bug reporting, test plans,
  acceptance criteria, and defect lifecycle management.
---

# 🧪 QA Expert Skill — Express Blog App

> Professional-grade Quality Assurance for `app3` (Node.js / Express / Prisma / EJS / PostgreSQL / Bootstrap 5)

---

## 🎯 Scope of This Skill

This skill covers:
1. **Functional Testing** — does each feature work as specified?
2. **UI/UX Testing** — does it look and behave right in the browser?
3. **Regression Testing** — did a change break something that worked before?
4. **Security Testing** — basic auth, role, and input validation checks
5. **Bug Reporting** — structured defect format
6. **Test Plans & Checklists** — ready-to-use per-feature checklists
7. **Acceptance Criteria** — Definition of Done for each feature

Read the references for deep-dive checklists:
- [Feature Checklists](./references/feature-checklists.md)
- [Bug Report Template](./references/bug-report-template.md)
- [Test Plan Template](./references/test-plan-template.md)

---

## 🔄 QA Workflow (Always Follow This Order)

```
1. Understand the Feature / Change
2. Write Acceptance Criteria (what "done" looks like)
3. Create Test Cases (happy path → edge cases → error cases)
4. Execute Tests (manual or automated)
5. Log Bugs with structured report
6. Verify Fix / Regression Test
7. Sign Off (mark feature as QA PASSED)
```

---

## 🧩 App Features to Test (Inventory)

| Area | Feature | Priority |
|------|---------|----------|
| Auth | Register (email + photo + phone) | 🔴 High |
| Auth | Login / Logout | 🔴 High |
| Auth | Google OAuth | 🟡 Medium |
| Roles | Reader → Author request flow | 🔴 High |
| Roles | Admin approves / rejects writer | 🔴 High |
| Notifications | Bell badge count (red, clears on open) | 🟡 Medium |
| Notifications | Mark all as read on bell click | 🟡 Medium |
| Notifications | Notification page | 🟡 Medium |
| Posts | Create post (Author only) | 🔴 High |
| Posts | Edit / Delete post | 🔴 High |
| Posts | View posts list | 🟢 Low |
| Admin | User management (ban, role) | 🔴 High |
| Admin | Writer Requests tab | 🔴 High |
| Coffee Gift | Submit / approve gift | 🟡 Medium |
| Search | Post search by title / category | 🟢 Low |

---

## ✅ How to Write a Test Case

**Format:**

```
TC-[ID]: [Short title]
Pre-condition: [What must be true before this test]
Steps:
  1. ...
  2. ...
Expected Result: [Exact outcome]
Actual Result: [Fill in after running]
Status: PASS / FAIL / BLOCKED
```

**Example:**
```
TC-AUTH-001: Register with duplicate email
Pre-condition: User "test@mail.com" already exists in DB
Steps:
  1. Go to /register
  2. Fill email = "test@mail.com", valid password, check terms
  3. Click Register
Expected Result: Inline error "Email already exists" shown inside the form card. No toast appears above.
Actual Result:
Status:
```

---

## 🐛 Bug Severity Levels

| Level | Meaning | Example |
|-------|---------|---------|
| 🔴 **Critical** | App crashes or data lost | Server 500 on login |
| 🟠 **Major** | Feature broken, no workaround | Can't create post as Author |
| 🟡 **Minor** | Feature works but UX is bad | Error shows in wrong place |
| 🟢 **Cosmetic** | Visual only, no functional impact | Wrong font color |

---

## 🔐 Security Checks (Always Run These)

1. **Role enforcement** — Manually visit `/posts/new` as a Reader → must redirect to `/posts/not-author`
2. **Admin guard** — Visit `/admin/users` as a non-admin → must get 403 or redirect
3. **Author approval guard** — Admin cannot approve a user who has NOT sent a request (`authorRequestStatus !== 'PENDING'`)
4. **Input validation** — Try XSS in post title: `<script>alert(1)</script>` → must be escaped
5. **CSRF** — All POST forms must use proper session tokens (check for `_csrf` or equivalent)
6. **Unauthenticated access** — Visit protected routes without login → must redirect to `/login`

---

## 🖥️ UI/UX Standards for This App

- **Error messages**: Must appear as **inline `flash-msg flash-error` div** inside the form card. No floating toast for auth errors.
- **Notification badge**: Red (`#ef4444`), shows count only (no circle border). Clears to 0 immediately when bell is clicked.
- **Writer request flow**: "Request Author Access" button only visible when `authorRequestStatus === 'NONE'`. Approve button in admin only visible for `PENDING` users.
- **Congrats modal**: Shows on `/posts/new?approved=1` with confetti animation. Auto-cleans `?approved=1` from URL after close.
- **Responsive**: Test at 375px (mobile), 768px (tablet), 1280px (desktop).

---

## 🤖 Automated Testing Strategy

For this Express/Node app, recommended tools:

| Layer | Tool | Command |
|-------|------|---------|
| Unit (controllers) | **Jest** or **Vitest** | `npx vitest` |
| Integration (routes) | **Supertest** | `npx jest --testPathPattern=routes` |
| E2E (browser) | **Playwright** | `npx playwright test` |
| DB seeding for tests | **Prisma seed** | `npx prisma db seed` |

> **Note:** Before writing automated tests, check if `package.json` has a `test` script. If not, ask the user before installing test runners.

---

## 📋 QA Sign-Off Checklist (Per Feature)

Before marking a feature as done:

- [ ] Happy path tested and **PASS**
- [ ] Edge cases tested (empty inputs, boundary values)
- [ ] Error cases tested (wrong data, unauthorized access)
- [ ] Mobile layout checked (375px)
- [ ] No console errors in browser DevTools
- [ ] No server errors in terminal (nodemon log)
- [ ] Regression: related features still work
- [ ] Code reviewed for obvious issues (hardcoded values, missing null checks)

---

## 🛠️ How I (the Agent) Will Perform QA

When asked to QA a feature, I will:

1. **Read** the relevant controller, route, and EJS view files
2. **Trace** the data flow end-to-end (form → route → controller → DB → view)
3. **Identify** missing validations, edge cases, and UI inconsistencies
4. **Report** every finding as a structured bug with severity
5. **Fix** issues if asked, then verify the fix by re-reading the code
6. **Provide** a test case list the user can run manually in the browser

I will NOT guess — I will read actual file contents before reporting bugs.
