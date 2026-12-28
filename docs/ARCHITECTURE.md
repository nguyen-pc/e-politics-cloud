# Architecture
Next.js App Router + TypeScript + Tailwind + shadcn/ui; Supabase SSR Auth/PostgreSQL; Vercel; Zod, React Hook Form, ExcelJS, Recharts, qrcode.react, Lucide. Use current compatible package versions and official Supabase SSR setup. Server Components for reads, Server Actions/Route Handlers for mutations. Node runtime for Excel. No global state library required.

## Schema (7 business tables)
- profiles: id UUID FK auth.users, display_name, role admin/student, status active/disabled, timestamps.
- categories: id UUID, name unique, description, timestamps.
- questions: id, category_id FK, content, options JSONB (stable option IDs + text), correct_option_id, explanation, practice_eligible boolean, archived_at, timestamps.
- exams: id, title, mode fixed/random, category_id nullable, question_count, duration_minutes, passing_score numeric, join_code unique, start_at/end_at timestamptz, status draft/published/closed, release_results boolean, timestamps.
- exam_questions: exam_id, question_id, composite PK; fixed exam membership or random pool. Require nonempty approved pool at publish.
- attempts: id, user_id, exam_id, started_at, expires_at, submitted_at, status in_progress/submitted/expired, score numeric, correct_count, unique(user_id, exam_id).
- attempt_questions: id, attempt_id, position, question_snapshot JSONB (content, shuffled options, correct option ID, explanation), selected_option_id nullable, flagged boolean, unique(attempt_id,position).
Use FK constraints, checks, indexes on joins/status/time, UTC timestamps, soft archive questions. Snapshot protected on server. Use transactions via restricted PostgreSQL functions for start, save and finalize; lock attempt row, enforce ownership and deadline, handle concurrent requests. Never accept client score/time/role. Published pool questions cannot be edited in place; clone/archive instead.

## Routes
Student: /login, /, /practice, /exams, /join, /exam/[id], /results/[id], /history. Admin: /admin, /admin/questions, /admin/categories, /admin/exams, /admin/users, /admin/results.
API: POST /api/exams/join {code}; POST /api/attempts/start {examId}; GET /api/attempts/[id] returns sanitized snapshot and server time; PUT /api/attempts/[id]/answers {questionId,optionId,flagged}; POST /api/attempts/[id]/submit; GET /api/reports/export; POST /api/questions/import (admin); practice endpoints return sanitized questions then feedback after answer. Use consistent 400/401/403/404/409 errors. QR contains /join?code=... only, no credentials.

## Environment
NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or supported anon key), SUPABASE_SERVICE_ROLE_KEY server-only, NEXT_PUBLIC_APP_URL. Provide .env.example without values, migrations, seed script, README. Keep service-role use narrowly scoped to admin account provisioning or trusted server functions after authorization. No direct client access to answer-bearing tables.
