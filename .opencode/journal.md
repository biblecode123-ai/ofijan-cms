## Goal
- Fix admin exams page showing "No exams found matching your filters" — backend `/api/exams` returned 500, proxy was silently converting it to empty `{ data: [] }`

## Progress
### Done (This Session)
- **Root cause identified**: `ExamController::index()` had return type `: AnonymousResourceCollection` but the catch block returned `JsonResponse` — PHP threw a `TypeError` (extends `\Error`, not `\Exception`), which the `catch (\Exception $e)` missed. The `TypeError` propagated to the global handler, which returned the generic "An unexpected error occurred" (since `APP_DEBUG=false`). The real error (e.g., missing `department_id` column, null `category` FK, or duplicate `getByType()` method) was completely hidden.
- **Fixed `index()`**: Removed the return type hint, wrapped the body in try-catch with proper error logging, removed `department.college` from the default eager load (public endpoint doesn't need it, and it causes SQL errors on production if `department_id` column is missing)
- **Fixed `show()`**: Added try-catch with error logging (previously had none)
- **Fixed `ExamResource::toArray()`**: Added `if (!$this->category) return null;` / `if (!$this->department) return null;` / `if (!$this->creator) return null;` inside `whenLoaded()` callbacks — protects against null FK relationships
- **Cleaned up duplicates**: Removed duplicate `getByType()`, `getAvailableExams()` methods, and orphaned code blocks that were causing PHP parse errors
- **Pushed**: ofijan-backend `6fc15c2`

## Key Findings
- `/api/exams/public` worked because `PublicExamController` manually constructs arrays (doesn't use `ExamResource`), while `/api/exams` and `/api/exams/{id}` both use `ExamResource::toArray()` which crashed
- The proxy at `src/app/api/[...path]/route.ts:611-628` catches 500s for `/exams` and returns `{ data: [] }` — this is a safety net; can be removed once the backend is stable
- The production backend still needs all migrations run (`student_activity_logs` table missing, maybe other columns too). Deploying the fixed code + `php artisan migrate` should resolve the underlying schema issues
- `/api/debug/sanitize-db` also fails with a table-not-found error — unrelated to the exams issue, but indicates the production DB hasn't fully migrated

## Next Steps
1. **Deploy the updated backend** to the production server (`https://ofijan.barakaagroplc.com`)
2. **Run `php artisan migrate`** on production to ensure all columns exist (`department_id`, `is_active`, `countdown_type`, etc.)
3. **Test `/api/exams`** on production after deploy — should return real exam data, not 500
4. **Remove the proxy's 500→empty fallback** once the backend is stable (lines 621-628 in `route.ts`)
5. Consider running `php artisan db:seed --class=ExamCategorySeeder` or whatever ensures all `category_id` FKs point to valid rows
