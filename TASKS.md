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
