# Deploy Backend Fix — Make `department_id` nullable on exam create/update

## Problem

The frontend now sends `department_id: null` when creating an exam without a
department (department is optional for every exam category). The Laravel backend
still validates `department_id` with the `required` rule, so the API returns:

```
Validation failed: department_id: The department id field is required.
```

The fix is one line in the exam controller's validation rules: change
`required` to `nullable` so an exam can be created without a department while
still validating that a chosen department actually exists.

## Files to change (on your Laravel backend)

| File (on Laravel backend) | Change |
|---------------------------|--------|
| `app/Http/Controllers/Api/ExamController.php` (or wherever the exam `store` / `update` validation lives) | Validation rule below |

## Step 1 — Update the validation rule

Find the `store` (and `update`) validation in the exam controller, e.g.:

```php
$validated = $request->validate([
    'exam_title' => 'required|string|max:255',
    'category_id' => 'required|integer|exists:exam_categories,id',
    'department_id' => 'required|integer|exists:departments,id', // <-- this line
    // ...
]);
```

Change the `department_id` rule from `required` to `nullable`:

```php
'department_id' => 'nullable|integer|exists:departments,id',
```

If the controller uses a separate `rules()` method or a FormRequest
(e.g. `StoreExamRequest`), apply the same change there.

> `nullable` tells Laravel: the field may be absent OR `null`, and only when it
> IS provided must it be a valid `departments.id`. This is exactly the contract
> the frontend expects — department optional, validated when chosen.

## Step 2 — Clear the cache

```bash
php artisan cache:clear
```

## Step 3 — Verify

Create an exam **without** a department from `/admin/exams/create` (leave the
Department dropdown on "None (no department)"). It should succeed. Creating one
**with** a department must still validate that the id exists (an invalid id
still returns a validation error).

## Related frontend behavior

All exam create flows already send `department_id` explicitly:

- `/admin/exams/create` (ExamEditor) → `department_id: null` when "None" chosen
- `/admin/exams` inline Create dialog → `department_id: null`
- `/admin/encoder/exams` Create dialog → `department_id: null`

So once this backend rule is deployed, no other changes are needed.
