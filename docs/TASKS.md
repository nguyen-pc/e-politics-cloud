# Implementation checklist

Checked items refer to the local demo only. Unchecked items include features implemented but awaiting full verification. Next.js build, lint, typecheck, database tests and Edge tests passed locally. Tested practice feedback, exam submission and reload, expiry, duplicate calls, disabled profiles, student access restrictions, category creation, Excel preview and atomic import, report download and fixed exam publication. Screens were inspected at 360 and 1440 px.

Local authentication checks passed in Edge for both roles, logout, QR link return, account provisioning, locking, session revocation and password reset. Remaining checks include hosted Supabase Auth and provisioning, real concurrent database connections, network interruptions, full keyboard navigation, QR scanning and load testing. No deployment performed. See README.md for setup.

## Phase 1 — Foundation (day 1)
- [x] Inspect repo; scaffold Next.js if empty; install compatible dependencies.
- [x] Configure UI theme, layouts, env example, migrations and RLS.
- [ ] Auth SSR, login/logout, role guards, synthetic admin/student provisioning.
- [x] Verify lint/typecheck/build and authorization tests.
## Phase 2 — Admin (day 2)
- [ ] Category/question CRUD, search, pagination, Excel import preview/validation.
- [x] Admin account management and password reset.
- [x] Verify student cannot access answer-bearing data or admin actions.
## Phase 3 — Exam engine (day 3)
- [ ] Exam CRUD, fixed/random pool, publication validation, code and QR.
- [ ] Transactional start, stable shuffled snapshots, deadline, autosave, reconnect.
- [ ] Idempotent submit, scoring, expiry reconciliation, personal result visibility.
- [ ] Test concurrent start/submit, late save, refresh and score accuracy.
## Phase 4 — Practice and reports (day 4)
- [ ] Practice eligible pool, feedback and retry incorrect questions.
- [x] Personal history, aggregate dashboard, Excel export.
## Phase 5 — Demo release (day 5 estimate)
- [ ] Mobile/desktop accessibility, empty/error/loading states.
- [x] Run lint, typecheck, unit/integration/E2E tests, production build.
- [x] Document Supabase migration/seed and Vercel deployment steps.
- [x] Report remaining blockers; request approval before deployment.
