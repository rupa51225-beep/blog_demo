# Tasks

## [Feature: Database Auto Backup (2x/Day) & Custom Backup] — 2026-11-29

**Type:** Feature  
**Status:** Done (QA Verified)  
**Goal:** Add automatic 2x/day PostgreSQL backups via Prisma + `zlib`, custom on-demand table-group backups, and an Admin UI at `/admin/backups`.

### Checklist
- [x] **1. Schema**: Add `DatabaseBackup` and `BackupScheduleConfig` models in `prisma/schema.prisma` and sync via `npx prisma db push`.
- [x] **2. Backup Service & Scheduler**: Implement `services/backupService.js` (`createDatabaseBackup`, `runScheduledAutoBackupIfDue`, `pruneOldAutoBackups`, `deleteDatabaseBackup`, `resolveBackupFilePath`) and wire into `lib/scheduler.js` & `app.js`.
- [x] **3. Admin Routes, Controller & UI**: Add `/admin/backups*` routes in `routes/adminRoute.js`, handlers in `controller/adminController.js`, sidebar link in `views/admin/layout-top.ejs`, and `views/admin/backups.ejs`.
- [x] **4. Verify**: Run `node --check`, `npx prisma validate`, EJS compilation, and backup/idempotency tests.

---

## [Bug Fix & Feature: Login Same-Origin Fix & Dedicated `/admin/login`] — 2026-11-29

**Type:** Bug Fix & Feature  
**Status:** Done (QA Verified)  
**Goal:** Fix `Forbidden: Cross-origin request blocked.` on local/proxied `POST /auth/login` and add a dedicated `/admin/login` route, controller, and view.

### Checklist
- [x] **1. Investigate**: Reproduced `403 Forbidden: Cross-origin request blocked.` caused by strict `host` comparison in `app.js`.
- [x] **2. Fix Same-Origin Middleware**: Update `app.js` to support `x-forwarded-host`, `localhost` / `127.0.0.1` / `[::1]` equivalence in non-production, and `Origin: null` handling.
- [x] **3. Dedicated Admin Login**: Add `routes/adminAuthRoute.js` (`GET/POST /admin/login`), `showAdminLogin` & `adminLogin` in `controller/adminController.js`, `views/admin/login.ejs`, and update `middleware/adminMiddleware.js` redirects.
- [x] **4. QA Verification**: Run automated HTTP, security, EJS template, and regression tests via `/qa-expert`.

---

## [Feature: Add .sql & .sql.gz Backup Formats] — 2026-11-29

**Type:** Feature  
**Status:** Done (Verified)  
**Goal:** Add PostgreSQL `.sql` and `.sql.gz` export formats to Custom Backups in `services/backupService.js`, `controller/adminController.js`, and `views/admin/backups.ejs`.

### Checklist
- [x] **1. Backup Service**: Add PostgreSQL `INSERT` SQL serializer and `.sql` / `.sql.gz` support in `services/backupService.js` + `resolveBackupFilePath`.
- [x] **2. Controller & UI**: Update `createCustomBackupAction` in `controller/adminController.js` and Format `<select>` in `views/admin/backups.ejs`.
- [x] **3. Verify**: Run syntax check, EJS compilation, and `.sql` backup generation test.

---

## [Change: Remove Terms & Policy Checkbox from Login Form] — 2026-12-05

**Type:** Feature / UX Adjustment  
**Status:** Done (Verified)  
**Goal:** Remove the Terms & Content Policy / Privacy Policy checkbox requirement from the login form (`views/auth/login.ejs` and `loginSchema` in `controller/authcontroller.js`), keeping it on the registration form only.

### Checklist
- [x] **1. Backend Validation**: Remove `terms` from `loginSchema` and `formData` in `controller/authcontroller.js`.
- [x] **2. Login View**: Remove `#loginTermsGroup`, `terms-policy-modal` include, and `loginTermsCheckbox` draft logic from `views/auth/login.ejs`.
- [x] **3. Verify**: Run `node --check` on `controller/authcontroller.js` and compile `views/auth/login.ejs`.

---

## [Feature: Remember Me on User & Admin Login] — 2026-12-05

**Type:** Feature  
**Status:** Done (Verified)  
**Goal:** Add a real-world "Remember me" checkbox to `/auth/login` and `/admin/login` (30-day session cookie when checked, 1-day default when unchecked).

### Checklist
- [x] **1. User Login**: Add `rememberMe` handling in `controller/authcontroller.js` (`login`) and checkbox in `views/auth/login.ejs`.
- [x] **2. Admin Login**: Add `rememberMe` handling in `controller/adminController.js` (`adminLogin`) and checkbox in `views/admin/login.ejs`.
- [x] **3. Verify**: Run `node --check` on both controllers and compile both EJS views.

---

## [Change: Remove Terms & Policy Checkbox from Login Form] — 2026-12-05

**Type:** Feature / UX Adjustment  
**Status:** Done (Verified)  
**Goal:** Remove the Terms & Content Policy / Privacy Policy checkbox requirement from the login form (`views/auth/login.ejs` and `loginSchema` in `controller/authcontroller.js`), keeping it on the registration form only.

### Checklist
- [x] **1. Backend Validation**: Remove `terms` from `loginSchema` and `formData` in `controller/authcontroller.js`.
- [x] **2. Login View**: Remove `#loginTermsGroup`, `terms-policy-modal` include, and `loginTermsCheckbox` draft logic from `views/auth/login.ejs`.
- [x] **3. Verify**: Run `node --check` on `controller/authcontroller.js` and compile `views/auth/login.ejs`.

---

## [Feature: Remember Me on User & Admin Login] — 2026-12-05

**Type:** Feature  
**Status:** Done (Verified)  
**Goal:** Add a real-world "Remember me" checkbox to `/auth/login` and `/admin/login` (30-day session cookie when checked, 1-day default when unchecked).

### Checklist
- [x] **1. User Login**: Add `rememberMe` handling in `controller/authcontroller.js` (`login`) and checkbox in `views/auth/login.ejs`.
- [x] **2. Admin Login**: Add `rememberMe` handling in `controller/adminController.js` (`adminLogin`) and checkbox in `views/admin/login.ejs`.
- [x] **3. Verify**: Run `node --check` on both controllers and compile both EJS views.

---

## [Bug Fix: Only Preserve Login Input on Failed Submit (Remove localStorage Draft)] — 2026-12-05

**Type:** Bug Fix  
**Status:** Done (Verified)  
**Goal:** Stop auto-filling old emails from `localStorage` (`auth_login_draft`) on `/auth/login` so inputs stay blank on fresh visits and only preserve entered data (`formData`) when validation/login fails.

### Checklist
- [x] **1. Login View**: Remove `auth_login_draft` auto-fill/save from `views/auth/login.ejs` and clear any existing `auth_login_draft` key; preserve `rememberMe` from server `formData`.
- [x] **2. Controller**: Include `rememberMe` in `formData` in `controller/authcontroller.js`.
- [x] **3. Verify**: Run `node --check` on `controller/authcontroller.js` and compile `views/auth/login.ejs`.

---

## [UI Improvement: Clean & Neat Admin Login Page] — 2026-12-05

**Type:** UI / UX Improvement  
**Status:** Done (Verified)  
**Goal:** Redesign `views/admin/login.ejs` with a clean, crisp light palette matching the main app's design system (`#f8fafc` background, `#ffffff` card, `#1a8917` primary accent, `#18181b` ink, subtle borders, password visibility toggle, and clean spacing).

### Checklist
- [x] **1. Redesign `views/admin/login.ejs`**: Replace dark `#0d1117` theme with clean light card UI, password show/hide toggle, and WCAG-accessible contrast.
- [x] **2. Verify**: Compile `views/admin/login.ejs` with `ejs.compile()`.

---

## [Feature: Reply to Any Comment / Nested Replies] — 2026-12-05

**Type:** Feature  
**Status:** Done (Verified)  
**Goal:** Allow replying to every comment and nested reply (unlimited depth with capped visual indentation) in `controller/postController.js` and `views/posts/show.ejs`.

### Checklist
- [x] **1. Backend Tree**: Fetch all post comments in `showPost` (`controller/postController.js`) and build a recursive `replies` tree.
- [x] **2. Recursive Comment UI**: Create `views/partials/comment-item.ejs` (with Like + Reply button + Reply form + recursive `replies` rendering) and use it in `views/posts/show.ejs`.
- [x] **3. Verify**: Run `node --check` on `controller/postController.js` and compile `views/posts/show.ejs` + `views/partials/comment-item.ejs`.

---

## [Bug Fix: Fix formatDisplayName ReferenceError in comment-item.ejs] — 2026-12-05

**Type:** Bug Fix  
**Status:** Done (Verified)  
**Goal:** Fix `ReferenceError: formatDisplayName is not defined` in `views/partials/comment-item.ejs` when rendering comments/replies on `/posts/:id`.

### Checklist
- [x] **1. Fix Partial & Include**: Add a safe `fmtName` fallback in `views/partials/comment-item.ejs` and pass `formatDisplayName` from `views/posts/show.ejs`.
- [x] **2. Verify**: Render `views/partials/comment-item.ejs` with nested replies via `ejs.render()` to confirm zero runtime errors.

---

## [UI Improvement: Custom Confirmation Modal for Comment Delete] — 2026-12-05

**Type:** UI / UX Improvement  
**Status:** Done (Verified)  
**Goal:** Replace the native browser `confirm('Delete this comment?')` dialog in `views/partials/comment-item.ejs` and `views/posts/show.ejs` with a clean, accessible custom confirmation modal matching the blog's light UI.

### Checklist
- [x] **1. Custom Confirm Modal**: Add a clean confirmation modal (`#deleteConfirmModal`) and `openDeleteConfirm(form, message)` helper in `views/posts/show.ejs` (supports Escape key, backdrop click, and focus management).
- [x] **2. Wire Comment Delete**: Update `views/partials/comment-item.ejs` (and any `confirm(` in `views/posts/show.ejs`) to use `openDeleteConfirm(...)`.
- [x] **3. Verify**: Render-test `views/partials/comment-item.ejs` and compile `views/posts/show.ejs`.

---

## [Bug Fix: Persist "Remember Me" Sessions Across Server Restarts] — 2026-12-05

**Type:** Bug Fix  
**Status:** Done (Verified)  
**Goal:** Persist `express-session` data in PostgreSQL (`Session` model + `lib/prismaSessionStore.js`) and use a stable dev `sessionSecret` so "Remember me" sessions survive closing the browser AND restarting the Node.js server.

### Checklist
- [x] **1. Schema**: Add `Session` model to `prisma/schema.prisma` and push with `npx prisma db push`.
- [x] **2. Session Store**: Create `lib/prismaSessionStore.js` extending `express-session`'s `Store`.
- [x] **3. Wire `app.js`**: Configure `store: new PrismaSessionStore()` and stable dev secret fallback.
- [x] **4. Verify**: Test session persistence across store instances and `node --check app.js`.

---

## [Bug Fix: PrismaSessionStore Fallback When Client Not Reloaded] — 2026-12-05

**Type:** Bug Fix  
**Status:** Done (Verified)  
**Goal:** Prevent `TypeError: Cannot read properties of undefined (reading 'findUnique')` in `lib/prismaSessionStore.js` if `prisma.session` is not yet loaded in a running `nodemon` process, by falling back to parameterized `prisma.$queryRaw` / `prisma.$executeRaw` queries on `"Session"`.

### Checklist
- [x] **1. Update `lib/prismaSessionStore.js`**: Add parameterized `$queryRaw` / `$executeRaw` fallback when `!prisma.session`.
- [x] **2. Verify**: Test both `prisma.session` and the fallback path in Node.

---

## [Bug Fix: Admin Notification Bell Unable to Load] — 2026-12-05

**Type:** Bug Fix  
**Status:** Done (Verified)  
**Goal:** Fix `ReferenceError: escapeAdmNotifTime is not defined` in `views/admin/layout-top.ejs` so admin notifications render properly in the bell dropdown.

### Checklist
- [x] **1. Fix Function Name**: Replace `escapeAdmNotifTime(n.createdAt)` with `formatAdmNotifTime(n.createdAt)` in `views/admin/layout-top.ejs`.
- [x] **2. Verify**: Compile `views/admin/layout-top.ejs` with `ejs.compile()`.
