# Product requirements — E-Politics Cloud MVP
Goal: demonstrate a complete public-knowledge quiz workflow using synthetic accounts. Two roles: admin and student. Admin creates accounts (no public registration), resets passwords, manages categories and questions (four options, exactly one correct), imports Excel with validation preview, creates fixed or randomized exams, publishes exams with time window and access code/QR, views authorized results and exports Excel. Student logs in, joins by code/link, starts one attempt, navigates questions, flags for review, saves answers, submits, sees permitted personal results and history. Practice mode selects category and question count, reveals explanation after answering and retries incorrect questions. Dashboard shows aggregate count, average, pass rate and score distribution; no political belief inference or individual ideological profiles.

## Acceptance criteria
- Admin can create a category, import valid questions and see row-specific errors for invalid rows; invalid imports do not silently partially commit.
- Exam publication validates sufficient questions, positive duration, start/end and passing threshold. Published configuration is immutable; clone to edit.
- Join requires authentication and valid code/window. One attempt per user/exam. Randomized questions/options remain stable on reload.
- Save answers on selection with visible saving/saved/error status; reconnect and retry pending answers before deadline. Server rejects late answers. Deadline is min(start + duration, exam close).
- Submit is idempotent; score is correct_count / question_count * 10, rounded to 2 decimals. Unanswered = incorrect. Expired attempts finalize on next server interaction or authorized report reconciliation, not solely a browser timer.
- Student sees only own results when released; admin can export authorized results. Practice never exposes active exam answer keys through shared client data; use separate practice-eligible questions.
- Responsive at 360px and desktop; keyboard accessible. Vietnamese labels, empty/error/loading states.

Out of scope: video LMS, AI, essay grading, webcam/tab surveillance, real-time sockets, mobile native apps, multi-level organization, real military records. Demo only until institutional approval and security/load testing.
