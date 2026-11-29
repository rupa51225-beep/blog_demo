# 🐛 Bug Report Template

Use this template whenever logging a defect. Copy and fill in each section.

---

## Bug Report: [Short Title]

| Field | Value |
|-------|-------|
| **Bug ID** | BUG-[NUMBER] |
| **Date Found** | YYYY-MM-DD |
| **Reporter** | [Your name or "QA Agent"] |
| **Severity** | 🔴 Critical / 🟠 Major / 🟡 Minor / 🟢 Cosmetic |
| **Priority** | High / Medium / Low |
| **Status** | Open / In Progress / Fixed / Verified / Closed |
| **Environment** | localhost:4500 / Node v[X] / Windows |
| **Browser** | Chrome / Firefox / Edge (version) |
| **Assigned To** | Developer name |

---

### 📋 Summary
> One sentence describing the bug.

### 🔁 Steps to Reproduce
1. Navigate to `[URL]`
2. Do `[action]`
3. Enter `[data]`
4. Click `[button]`

### ✅ Expected Result
> What should happen.

### ❌ Actual Result
> What actually happens. Include exact error messages, screenshots, or console logs.

### 📸 Evidence
- Screenshot: [attach]
- Console error: `[paste error here]`
- Server log: `[paste nodemon output]`

### 🔍 Root Cause (if known)
> Which file/function is responsible?
> e.g., `controller/adminController.js` line 142 — missing null check

### 🛠️ Fix Applied
> Describe what was changed to fix it.
> File: `[path]`, Change: `[what changed]`

### 🔄 Regression Risk
> Which other features could this fix affect?

---

## Example Filled Report

| Field | Value |
|-------|-------|
| **Bug ID** | BUG-001 |
| **Date Found** | 2026-11-28 |
| **Reporter** | QA Agent |
| **Severity** | 🟡 Minor |
| **Priority** | Medium |
| **Status** | Fixed |
| **Environment** | localhost:4500 / Node 18 / Windows 11 |
| **Browser** | Chrome 120 |

### Summary
Error message appears twice on the Register page when submitting a duplicate email.

### Steps to Reproduce
1. Register with `test@mail.com` (first time — succeeds)
2. Go to `/register` again
3. Enter `test@mail.com` with valid password
4. Click Register

### Expected Result
Only one error message: inline `flash-msg flash-error` div inside the card.

### Actual Result
Two error messages appear: one floating toast at the top AND one inline div inside the card.

### Root Cause
`views/auth/register.ejs` — both a sticky toast `<div>` and the original inline flash div were rendering simultaneously.

### Fix Applied
Removed the sticky toast `<div>` from `register.ejs`, keeping only the original inline flash-msg div.

### Regression Risk
Login page — verified it still shows only the inline error (no toast added there).
