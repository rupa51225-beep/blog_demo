# 📄 Test Plan Template

Use this when planning a full QA cycle for a sprint, feature set, or release.

---

## Test Plan: [Feature or Release Name]

**Version:** 1.0  
**Date:** YYYY-MM-DD  
**Prepared by:** QA Agent / [Your Name]  
**Reviewed by:** [Developer]  

---

### 1. Objective
> What is the goal of this test plan?
> Example: "Verify the complete Author Request flow — from user request to admin approval to notification — works end-to-end without bugs."

---

### 2. Scope

**In Scope:**
- [ ] Feature 1
- [ ] Feature 2

**Out of Scope:**
- Anything explicitly excluded and why

---

### 3. Test Environment

| Item | Value |
|------|-------|
| App URL | http://localhost:4500 |
| OS | Windows 11 |
| Browser | Chrome 120+ |
| Node.js | v18+ |
| Database | PostgreSQL (local) |
| ORM | Prisma |

---

### 4. Test Types

| Type | Included? | Tool/Method |
|------|-----------|-------------|
| Smoke Test | ✅ | Manual browser |
| Functional Test | ✅ | Manual + test cases |
| Regression Test | ✅ | Manual checklist |
| Security Test | ✅ | Manual + code review |
| Performance Test | ❌ | Out of scope |
| Automated E2E | ⬜ Optional | Playwright |

---

### 5. Test Cases Summary

| TC ID | Feature | Priority | Status |
|-------|---------|----------|--------|
| TC-AUTH-001 | Register duplicate email | High | |
| TC-AUTH-002 | Login wrong password | High | |
| TC-ROLE-001 | Request Author Access | High | |
| TC-ROLE-002 | Admin approves PENDING user | High | |
| TC-ROLE-003 | Admin cannot approve NONE user | High | |
| TC-NOTIF-001 | Bell badge clears on open | Medium | |
| TC-POST-001 | Create post as Author | High | |
| TC-SEC-001 | Reader direct access to /posts/new | High | |

> Add more rows as needed. Full checklists in `feature-checklists.md`.

---

### 6. Entry Criteria
> QA starts only when:
- [ ] Feature is deployed and running on localhost:4500
- [ ] Server starts without errors (`nodemon` clean)
- [ ] DB seeded with test users (at least 1 Reader, 1 Author, 1 Admin)

---

### 7. Exit Criteria
> QA is complete when:
- [ ] All High-priority test cases: **PASS**
- [ ] 0 Critical / 0 Major open bugs
- [ ] Minor/Cosmetic bugs documented and triaged
- [ ] Regression checklist complete

---

### 8. Defect Tracking

Bugs are logged using the template in `bug-report-template.md`.

| Bug ID | Title | Severity | Status |
|--------|-------|----------|--------|
| BUG-001 | | | |

---

### 9. Sign-Off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| QA | | | |
| Developer | | | |

---

## 🚀 Quick Smoke Test (Run First)

Before detailed testing, verify the app is basically alive:

```
1. Go to http://localhost:4500 — homepage loads ✅
2. Go to /login — login form renders ✅
3. Go to /register — register form renders ✅
4. Login as Admin → /admin/users loads ✅
5. Login as Reader → /posts/not-author loads when clicking Write ✅
6. Login as Author → /posts/new loads ✅
7. Bell icon shows and dropdown opens ✅
8. No 500 errors in nodemon console ✅
```

If any smoke test fails → **STOP** and fix before proceeding.
