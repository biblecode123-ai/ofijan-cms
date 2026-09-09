# Ofijan Exam Builder — Quiz / League / Streak Audit Report

Scope: `ofijan-backend` (Laravel 9) + `ofijan-cms` (Next.js). Mandate: audit first,
reuse existing Quiz/League/XP/streak/leaderboard/attempt/availability systems, fix
defects at the source, never duplicate a subsystem, never hardcode IDs, never destroy
historical data.

---

## A. Current architecture (as found)

| Layer | Implementation |
|---|---|
| Quiz attempt pipeline | `QuizService` (`app/Services/Quiz/`) + `Api/V1/Quiz/QuizController` + `ExamSubmissionService` |
| Quiz admin config | `Api/V1/Quiz/AdminQuizController` (streak milestones, leagues CRUD) |
| Availability | `exams.active_from` / `exams.active_until` — a single authoritative window, reused for quizzes (spec §9 satisfied) |
| League | `leagues` + `exams.league_id` (single authoritative relationship, no pivot conflict) + `LeagueMembership` + `LeagueLeaderboard` |
| Leaderboard | `league_leaderboards` table w/ period windows (`PERIOD_ALL_TIME` etc.), recomputed on finalize; exposed via `/leagues/{id}/leaderboard` |
| XP | `xp_awards` ledger with `idempotency_key` (`quiz:{attempt}:question:%`) — duplicate submits cannot double-award |
| Streak | `streaks` + `streak_milestones` (admin-configurable days → XP); cross-league participation continues one streak |
| Category rules | `exam_categories.slug` (`ExamCategory::QUIZ_SLUG = 'quiz'`), `exam_allowed_modes` catalog (`study/test/gaming/real_state`) |

CMS: `ExamEditor` already reacts to Quiz category (availability window + league
selector appear only for quiz; hydration via `initialData`), bulk-edit bar on the
exams list (department/category/status/audience/total-time/description/password).

## B. Problems found

### Critical
1. **`exam_attempts.attempt_status` never existed in any migration** yet is written
   by 7 attempt-creation call sites (`ExamAttemptController`,
   `PublicExamController`, `PublicExamService`, `ExamAttemptService`, `QuizService`)
   and declared in `ExamAttempt::$fillable`. On a freshly migrated database every
   attempt start fails with `Unknown column 'attempt_status'`. Fixed with guarded
   migration `2026_09_09_000001_add_attempt_status_to_exam_attempts_table.php`
   (hasColumn-guarded, default `'active'`, non-destructive).
2. **`QuizService::availabilityStatus()` was called by `QuizController@index` but
   never defined** — `GET /api/v1/quizzes` returned 500 for every student. Fixed:
   method implemented on `QuizService` (`upcoming | active | expired` from server
   time), matching the API contract the frontend already renders.

### High
3. **Quiz mode rules were not enforced server-side on create/update.** CMS
   validation alone is advisory (spec §27). Fixed: new
   `app/Support/ExamCategoryRules.php` — quiz categories accept **only**
   `gaming`; real-exam categories only `real_state`; wired into
   `ExamController::store()` and `update()`.
4. **Category conversion could silently rewrite attempt history** (spec §24).
   Fixed: `ExamCategoryRules::conversionBlocked()` — quiz↔non-quiz conversion is
   rejected with `CATEGORY_CONVERSION_BLOCKED` + attempt count in the message
   while the exam has recorded attempts.

### Medium
5. **Single-attempt guarantee was race-prone** (`if (!existing) create`) —
   double-click / two tabs could create two attempts. Fixed in
   `QuizService::start()`: transaction + MySQL advisory lock
   (`get_lock('quiz-start:{user}:{exam}')`, SQLite-guarded for tests) + resumable /
   completed checks inside the lock (spec §4/§34).
6. **`UserFactory` hardcoded role-id fallback (1/2/3/4)** that violates
   `users_role_id_foreign` on MySQL whenever the `roles` table is empty (SQLite
   ignores the FK, hiding this). Fixed: `Role::firstOrCreate()` on demand.
7. **CMS Short Note form had no sub-topic loader** — the Sub Topic dropdown
   contained only "None", so sub_topic-level notes were impossible. Fixed using
   the **existing** backend route `GET /curriculum/subtopics/topic/{id}`; child
   selections now reset when a parent changes; courses now use the
   department-filtered route `GET /curriculum/department/{id}/courses` instead of
   a guessed query-param + client-side filter.
8. **phpunit.xml shipped a broken SQLite config** (13 migrations call
   `dropForeign` in `up()`). Suite now runs against MySQL via
   `tests/bootstrap-fast.php` (skips `migrate:fresh` on the pre-migrated test DB).

### Low
9. `QuizScoringSecurityTest` asserted JSON `100.0`; Laravel 9 serializes decimal
   scores as `100` (no `JSON_PRESERVE_ZERO_FRACTION`). Test now compares
   numerically.
10. `QuizStreakLeagueXpTest` expected `user_id` in leaderboard rows; the API
    contract is nested `{user: {id, name}}`. Test aligned.
11. `Question` creates in tests omitted NOT NULL `questions.created_by`.
12. Missing `storage/logs` dir crashed test bootstrap via Monolog.

## C. Test evidence (MySQL, `ofijan_audit_test`, 352 migrations green)

```
tests/Feature/Quiz/  →  OK (29 tests, 139 assertions)
```

Covers: quiz/gaming enforcement (create + update), real-exam mode rejection,
conversion block with attempts, idempotent quiz start, availability
(before/during/after), finalize idempotency + auto-submit on expiry, XP
per-question awarding with no duplicates on resubmit, streak milestone awarding
(no double reward), per-league leaderboard isolation, general XP leaderboard/rank,
answer-key not leaked pre-submission.

## D. CMS changes

- `/admin/exams/[id]/edit` route created (hydrates `ExamEditor` with
  `initialData`/`isEditing`) — quiz exams show locked gaming-mode context,
  availability window and league selector on edit as well as create.
- "Full Edit" action added to the exams list row menu (quick dialog edit remains).
- Short Note create: dynamic 5-level cascade from backend data only
  (Department → Course → Chapter → Topic → Sub Topic), stale children reset,
  no hardcoded curriculum names/IDs anywhere.
- `tsc --noEmit` clean.

## D2. Short Note / Curriculum audit (second pass)

**Storage model (spec §20 decision):** Short Notes already live in
`study_materials` (`type = short_note`) with a `level` discriminator
(`department | course | chapter | topic | sub_topic`) and nullable FKs
`department_id / course_id / chapter_id / topic_id / sub_topic_id`. No new
tables or `target_type/target_id` polymorphism were introduced — the existing
schema is the correct Ofijan model and is reused as-is (spec §21: names are
never denormalized into the note; they resolve through relations).

**Curriculum relationships as found (audit §19):**

| Model | Table | Parent FK | Note |
|---|---|---|---|
| Department | `departments` | `colleges.college_id` (NOT NULL) | — |
| Course | `courses` | **many-to-many** via `course_department` pivot | `Course::departments()` is BelongsToMany — department filtering must use `whereHas` |
| Chapter | `chapters` | `course_id` → courses | `name` |
| Topic | `topics` | `chapter_id` → chapters | `topic_name` |
| SubTopic | `sub_topics` | `topic_id` → topics | `name` |

Existing APIs reused (no duplicates created): `GET /departments`,
`GET /curriculum/department/{id}/courses`, `/curriculum/chapters/course/{id}`,
`/curriculum/topics/chapter/{id}`, `/curriculum/subtopics/topic/{id}`.

**Backend gaps fixed:**
1. **Hierarchy consistency was not validated** — controller checked only that
   each id exists, so a topic from another chapter (or a course from another
   department via the pivot) was accepted. New `App\Support\CurriculumHierarchy`
   validates the full chain (topic∈chapter, sub-topic∈topic, chapter∈course,
   course∈department-pivot) in both `store()` and `update()` (update uses
   effective submitted+persisted values). Spec §9 now enforced server-side.
2. `StudyMaterial::department()` relation did not exist; `index()`/`store()`/
   `update()` responses now load and return `department` alongside
   course/chapter/topic/subTopic (spec §17/§18).
3. `file` was hard-required even though the schema has `material_url` and the
   legacy uploader accepted URL materials. `store()` now accepts **file OR
   material_url OR inline content**, with a `file_path` placeholder for
   URL-only rows (column is NOT NULL).

**CMS gaps fixed:**
4. **Create page never sent `type=short_note`** — every submit failed backend
   validation. Now sent explicitly.
5. The multi-asset UI posted a fabricated `assets[i][...]` contract the backend
   never implemented (no such table/endpoint exists). Submit now creates one
   `short_note` study_material per asset (backend's canonical one-file-per-
   material model), sharing the curriculum target, with per-asset titles.
6. Level-based requiredness (§12): topic required for topic-level,
   sub-topic required for sub-topic-level notes; chapter/topic/sub-topic
   selectors and loaders fetch from the backend routes above; changing any
   parent clears stale children (§13) and loads only that parent's children.
7. List page now renders Chapter / Topic / Subtopic columns from backend
   relationship data (spec §17) — no duplicated names stored in the CMS.

**Tests:** new `tests/Feature/Quiz/ShortNoteHierarchyTest.php` (8 tests):
valid chain accepted; topic-from-other-chapter, sub-topic-from-other-topic,
chapter-from-other-course, course-from-other-department each rejected 422;
course-level note without subtopic accepted; uploaded-file material accepted;
`department` relation present in index payload. Full Quiz suite: **OK (37
tests, 163 assertions)** on MySQL.

## E. Rejected approaches (mandate compliance)

- No second quiz engine, leaderboard, XP table, streak system, league pivot or
  availability system was created.
- No numeric IDs hardcoded — category identity resolves via
  `ExamCategory::QUIZ_SLUG` slug and the `exam_modes` catalog names.
- The only new migration fills a schema gap the code already depended on
  (guarded, reversible, data-preserving).

## F. Remaining recommendations (not implemented, out of audit scope)

- Migrate the SQLite phpunit config away (CI already uses MySQL) or make
  `dropForeign` migrations SQLite-aware.
- `QuestionObserver` logs every question create at INFO; consider debug level.

## G. Defense-in-depth: single-quiz-attempt unique constraint

A DB-level backstop now enforces the one-attempt quiz policy in addition to the
service's advisory lock. Because normal exams legitimately allow retakes, a
plain UNIQUE on `(user_id, exam_id, source)` would be wrong; instead migration
`2026_09_09_000002_add_single_quiz_attempt_unique_to_exam_attempts` adds:

- stored generated column `quiz_attempt_guard` =
  `IF(source='quiz' AND deleted_at IS NULL, exam_id, NULL)`
- unique index `exam_attempts_single_quiz_attempt_unique (user_id,
  quiz_attempt_guard)` — MySQL/MariaDB ignore NULLs, so the constraint bites
  ONLY live quiz attempts; non-quiz retakes and soft-deleted history are
  unaffected (spec §22: history is never destroyed).

`QuizService::start()` treats the resulting duplicate-key error as a lost race:
the request resolves to resume the winner's attempt (or already-completed
semantics) instead of 500-ing. Skipped on SQLite (no generated-column ALTER;
tests keep the application-level guard). Tests: DB rejects second live quiz
attempt; non-quiz attempt for the same user+exam allowed.
