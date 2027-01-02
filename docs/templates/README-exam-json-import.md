# Ofijan Exam JSON Import Template

Use the companion file `ofijan-exam-import-template.json` as the starting point for files uploaded at **CMS → Admin → Exams → Create from JSON**.

## Supported file shape

The importer accepts a single exam object, an `exam` object, an `exams` array, or a top-level array. This template uses the recommended single-exam envelope:

- `schema_version`: currently `1.0`.
- `exam`: exam metadata and its `questions` array.
- `questions`: nested inside `exam` in this template. The backend importer also understands a root-level `questions` array.

## Required exam fields

| Field | Requirement |
|---|---|
| `exam.exam_title` | Required, non-empty, maximum 255 characters |
| `exam.category_id` | Required in the file unless you select a category on the CMS Configure step (single-exam files): replace `null` with an existing exam category ID |
| `exam.total_time` | Required integer, at least 1 minute |
| `exam.department_id` | Optional, but use a real department ID when assigning an Exit Exam department |
| `exam.course_id` | Optional; if supplied, it must belong to the selected department |
| `exam.passing_percentage` | Integer from 0 to 100; defaults to 50 |
| `exam.is_active` | Boolean; template defaults to `false` (draft) |
| `exam.is_premium` / `exam.audience` | Set consistently: `public` or `premium` |
| `exam.password` | Required by the backend for categories marked as real exams |

The CMS configuration step can override the exam title, category, department, course, duration, passing percentage, access, publication status, academic year, password, and instructions. Review the final configured values before importing.

## Question fields

Each question supports:

- `question_text` (required)
- `question_type` (defaults to `multiple_choice`; supported choice types include `multiple_choice`, `single_choice`, `mcq`, `true_false`, and `multiple_select`)
- `points` (or legacy alias `marks`; defaults to 1)
- `difficulty` (recommended values: `easy`, `medium`, `hard`)
- `bloom_level` (recommended values: `remember`, `understand`, `apply`, `analyze`, `evaluate`, `create`)
- `knowledge_domain` (recommended values: `cognitive`, `affective`, `psychomotor`)
- `explanation`
- curriculum IDs: `course_id`, `chapter_id`, `topic_id`, `sub_topic_id`
- `options`: array of answer options with `option_text` and boolean `is_correct`

For Ofijan's standard MCQ content, provide **exactly four non-empty options and exactly one option with `is_correct: true`**. The importer supports other choice types, but this four-option rule is the recommended content standard. A `multiple_select` question may have more than one correct option.

## Curriculum mapping

Use numeric database IDs, not department/course/chapter/topic names, for curriculum fields. IDs must exist and the hierarchy must be valid:

`department → course → chapter → topic → sub_topic`

If the exam is assigned to a course, questions without their own course ID can inherit the exam course during the CMS import. If you provide a topic or sub-topic, ensure its parent IDs match the actual curriculum. The importer checks these relationships before saving.

## Important before uploading

1. Set a real `category_id`, or select a category on the CMS Configure step for a single-exam file. A multi-exam file must give every exam its own valid `category_id`. A missing or `0` category is rejected.
2. Replace the example title and question text.
3. Use actual database IDs; never guess IDs.
4. Keep the JSON syntactically valid: double quotes, commas between properties, no comments, no trailing commas.
5. Add as many question objects as needed inside `exam.questions`.
6. Upload the file, inspect it, configure the exam, review the curriculum audit, and only then confirm import.
7. If the CMS returns HTTP 422, read the detailed message shown in the importer. It identifies the validation or backend rule that rejected the file. A 422 is not a generic network failure.

## Minimal option object

```json
{
  "option_label": "A",
  "option_text": "Answer text",
  "is_correct": true
}
```

Do not include old database IDs (`id` or `database_id`) when creating a brand-new exam. Those identifiers belong to update/export workflows.
