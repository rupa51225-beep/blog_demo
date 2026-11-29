# ✅ Feature QA Checklists

Detailed test checklists for every major feature of the Express Blog App.

---

## 1. Authentication — Register

| # | Test Case | Expected | Status |
|---|-----------|----------|--------|
| 1 | Register with valid new email + password | Redirects to home / login, user in DB | |
| 2 | Register with **duplicate email** | Inline error "Email already exists" inside card | |
| 3 | Register with **invalid email format** | Inline validation error | |
| 4 | Register with **short password** (< min length) | Inline validation error | |
| 5 | Register **without checking Terms** | Form does not submit, checkbox error | |
| 6 | Register with **photo upload** | Avatar saved, displayed in profile | |
| 7 | Register **without photo** | Default avatar shown | |
| 8 | Register with **phone number** | Phone saved in DB | |
| 9 | Submit form by pressing **Enter** | Same as clicking button | |
| 10 | Error shown → user **scrolls page** | Error stays fixed/inline, does NOT scroll away | |

---

## 2. Authentication — Login

| # | Test Case | Expected | Status |
|---|-----------|----------|--------|
| 1 | Login with correct credentials | Redirects to home, user session active | |
| 2 | Login with **wrong password** | Inline error "Invalid credentials" | |
| 3 | Login with **non-existent email** | Inline error shown | |
| 4 | Login with **empty fields** | HTML5 validation or inline error | |
| 5 | Logout | Session cleared, redirected to home/login | |
| 6 | Access `/posts/new` after logout | Redirect to `/login` | |

---

## 3. Reader → Author Request Flow

| # | Test Case | Expected | Status |
|---|-----------|----------|--------|
| 1 | Reader clicks "Write" → redirected to `/posts/not-author` | Shows "Become an Author" page with Request button | |
| 2 | Reader clicks **"Request Author Access"** | `authorRequestStatus` = PENDING, button disappears, pending state shown | |
| 3 | Pending state page | Shows pulsing hourglass, "Waiting for Admin Approval", no second Request button | |
| 4 | Reader tries to visit `/posts/new` directly | Redirected to `/posts/not-author` | |
| 5 | Polling (every 4s) while pending | Page auto-redirects when status becomes AUTHOR | |
| 6 | Admin sees **Writer Requests** tab count | Count = number of PENDING requests | |

---

## 4. Admin — Approve / Reject Writer

| # | Test Case | Expected | Status |
|---|-----------|----------|--------|
| 1 | Admin approves a **PENDING** user | User role → AUTHOR, notification sent, user redirected to `/posts/new?approved=1` | |
| 2 | Admin tries to approve a **NONE** (no request) user | Error: "no_request" shown, nothing changes | |
| 3 | Admin tries to approve a **REJECTED** user | No Approve button shown (UI prevents it) | |
| 4 | Admin rejects a **PENDING** user | `authorRequestStatus` = REJECTED, user notified | |
| 5 | After approval, user can **create posts** | `/posts/new` renders correctly | |
| 6 | After rejection, user can **re-apply** | Request button available again | |

---

## 5. Notifications

| # | Test Case | Expected | Status |
|---|-----------|----------|--------|
| 1 | New notification arrives | Bell badge shows red count (number only, no circle border) | |
| 2 | Click bell icon | Dropdown opens AND badge instantly goes to 0 | |
| 3 | Close and reopen bell | Badge stays 0 (not re-incremented) | |
| 4 | Bell opens → notifications in dropdown | Shows latest notifications in list | |
| 5 | Click a notification item | Navigates to relevant URL | |
| 6 | Visit `/notifications` page | Shows full list with All / Unread tabs | |
| 7 | Click "Mark all as read" on page | All items marked read, unread count = 0 | |
| 8 | Approval notification content | "Writer Access Approved! 🎉" with correct message | |

---

## 6. Create Post (Author)

| # | Test Case | Expected | Status |
|---|-----------|----------|--------|
| 1 | Visit `/posts/new` as Author | Form renders correctly | |
| 2 | Visit `/posts/new?approved=1` | Congrats modal shown with animation | |
| 3 | Close congrats modal | Modal gone, URL cleaned (no `?approved=1`) | |
| 4 | Submit post with valid data | Post created, redirects to post or list | |
| 5 | Submit with **empty title** | Validation error | |
| 6 | Submit with **empty content** | Validation error | |
| 7 | Attach cover image | Image saved, shown on post | |
| 8 | Visit `/posts/new` as Reader | Redirect to `/posts/not-author` | |
| 9 | Visit `/posts/new` as unauthenticated | Redirect to `/login` | |

---

## 7. Admin — User Management

| # | Test Case | Expected | Status |
|---|-----------|----------|--------|
| 1 | View All Users list | All users shown with avatar, email, status, writer access | |
| 2 | Writer Requests tab | Only PENDING users shown, count correct | |
| 3 | PENDING user row | Shows ⏳ badge + Approve + Reject buttons | |
| 4 | NONE (no request) user row | Shows "Reader" badge + "No request yet" text, NO Approve button | |
| 5 | REJECTED user row | Shows ❌ badge + "User must re-apply" text, NO Approve button | |
| 6 | AUTHOR user row | Shows Author badge, no approve needed | |
| 7 | Ban a user | User status = Banned, cannot login | |
| 8 | Search by username/email | Filtered results shown | |

---

## 8. Security Spot Checks

| # | Test Case | Expected | Status |
|---|-----------|----------|--------|
| 1 | Reader visits `/posts/new` directly | Redirect to not-author page | |
| 2 | Guest visits `/admin/users` | Redirect to login or 403 | |
| 3 | Reader visits `/admin/users` | 403 Forbidden | |
| 4 | XSS in post title `<script>alert(1)</script>` | Escaped in HTML output, no alert fires | |
| 5 | POST to `/admin/promote` with no PENDING request | Error response, no role change | |
| 6 | Tamper `authorRequestStatus` via URL params | Backend ignores URL param, uses DB value | |

---

## 9. UI / Responsive

| # | Test Case | Expected | Status |
|---|-----------|----------|--------|
| 1 | Homepage at 375px | No horizontal scroll, nav collapses | |
| 2 | Register form at 375px | Form readable, no overflow | |
| 3 | Notification dropdown at 375px | Fits screen | |
| 4 | Admin users table at 768px | Scrollable or responsive | |
| 5 | No broken images / icons | All Bootstrap Icons + uploaded images load | |
| 6 | No JS errors in DevTools console | Console is clean | |
