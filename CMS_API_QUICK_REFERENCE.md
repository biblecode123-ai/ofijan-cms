# CMS API Quick Reference with Details & Parameters

**Production Base URL:** `https://ofijan.barakaagroplc.com/api`
et
---

## AUTHENTICATION

### Login
```
POST /login
Purpose: Authenticate user and get token
```
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| email | string | Yes | User email |
| password | string | Yes | User password |

**Response:** `{ user: {id, name, email, role}, token: "..." }`

### Register
```
POST /register
Purpose: Create new user account
```
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| name | string | Yes | Full name |
| email | string | Yes | Email address |
| password | string | Yes | Password (min 8 chars) |
| password_confirmation | string | Yes | Confirm password |
| role | string | No | student, encoder, admin |

### Logout
```
POST /logout
Headers: Authorization: Bearer <token>
```
**Response:** `{ message: "Logged out" }`

---

# ADMIN API ENDPOINTS

## Users
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/users` | List all users | `?page=1&per_page=15` |
| POST | `/users` | Create user | name, email, password, role |
| GET | `/users/{id}` | Get user | - |
| PUT | `/users/{id}` | Update user | name?, email?, role? |
| DELETE | `/users/{id}` | Delete user | - |

**User Response:** `{ id, name, email, role, created_at }`

## Exam Categories
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/exam-categories` | List categories | `?page=1` |
| POST | `/exam-categories` | Create | category_name, description? |
| GET | `/exam-categories/{id}` | Get by ID | - |
| PUT | `/exam-categories/{id}` | Update | category_name?, description? |
| DELETE | `/exam-categories/{id}` | Delete | - |

**Body Example:**
```json
{ "category_name": "Mathematics", "description": "Math exams" }
```

## Topics
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/topics` | List topics | `?page=1` |
| POST | `/topics` | Create | topic_name, difficulty?, is_active? |
| GET | `/topics/{id}` | Get | - |
| PUT | `/topics/{id}` | Update | topic_name?, difficulty?, is_active? |
| DELETE | `/topics/{id}` | Delete | - |
| POST | `/topics/{id}/activate` | Activate | - |
| POST | `/topics/{id}/deactivate` | Deactivate | - |
| GET | `/topics/active` | Active topics | - |

**Body Example:**
```json
{ "topic_name": "Algebra", "difficulty": "beginner", "is_active": true }
```

## Questions
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/questions` | List questions | `?page=1&topic_id=1` |
| POST | `/questions` | Create | question_text, question_type, topic_id, explanation?, answer?, points? |
| GET | `/questions/{id}` | Get with options | - |
| PUT | `/questions/{id}` | Update | question_text?, question_type?, topic_id?, explanation?, answer?, points?, approved? |
| DELETE | `/questions/{id}` | Delete | - |
| POST | `/questions/{id}/approve` | Approve | - |
| POST | `/questions/{id}/reject` | Reject | - |
| GET | `/questions/approved` | Approved list | - |
| GET | `/questions/pending` | Pending list | - |
| GET | `/questions/topic/{id}` | By topic | - |

**Question Types:** multiple_choice, essay, blank, matching

**Body Example:**
```json
{
  "question_text": "What is 2 + 2?",
  "question_type": "multiple_choice",
  "topic_id": 1,
  "explanation": "Basic addition",
  "answer": "4",
  "points": 1
}
```

**Response:**
```json
{
  "id": 1,
  "question_text": "What is 2 + 2?",
  "question_type": "multiple_choice",
  "topic_id": 1,
  "approved": false,
  "created_by": 1,
  "options": [{ "id": 1, "option_text": "3", "is_correct": false }]
}
```

## Question Options
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/question-options` | List all | - |
| POST | `/question-options` | Create | question_id, option_text, is_correct?, order? |
| GET | `/question-options/{id}` | Get | - |
| PUT | `/question-options/{id}` | Update | option_text?, is_correct?, order? |
| DELETE | `/question-options/{id}` | Delete | - |
| GET | `/question-options/question/{id}` | By question | - |
| POST | `/question-options/set-correct` | Set correct | question_id, option_id |

**Body Example:**
```json
{ "question_id": 1, "option_text": "4", "is_correct": true, "order": 1 }
```

**Response:**
```json
{ "id": 1, "question_id": 1, "option_text": "4", "is_correct": true }
```

## Exams
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/exams` | List exams | `?page=1&category_id=1` |
| POST | `/exams` | Create | exam_title, exam_type, category_id, total_time?, points_per_question? |
| GET | `/exams/{id}` | Get with questions | - |
| PUT | `/exams/{id}` | Update | exam_title?, exam_type?, category_id?, total_time?, is_active? |
| DELETE | `/exams/{id}` | Delete | - |
| GET | `/exams/{id}/questions` | Exam questions | - |
| GET | `/exams/{id}/statistics` | Stats | - |

**Exam Types:** test, practice, gaming

**Body Example:**
```json
{
  "exam_title": "Grade 10 Math Final",
  "exam_type": "test",
  "category_id": 1,
  "total_time": 60,
  "points_per_question": 1
}
```

**Response:**
```json
{
  "id": 1,
  "exam_title": "Grade 10 Math Final",
  "exam_type": "test",
  "category_id": 1,
  "total_time": 60,
  "is_active": true,
  "questions_count": 50,
  "category": { "id": 1, "category_name": "Mathematics" }
}
```

## Exam Questions
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/exam-questions` | List all | - |
| POST | `/exam-questions` | Add to exam | exam_id, question_id, order?, points? |
| GET | `/exam-questions/{id}` | Get | - |
| PUT | `/exam-questions/{id}` | Update | order?, points? |
| DELETE | `/exam-questions/{id}` | Remove | - |

**Body Example:**
```json
{ "exam_id": 1, "question_id": 5, "order": 1, "points": 1 }
```

## Exam Attempts
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/exam-attempts` | List attempts | `?page=1` |
| POST | `/exam-attempts/start` | Start exam | exam_id, mode? |
| POST | `/exam-attempts/{id}/submit` | Submit | answers[], time_taken? |
| POST | `/exam-attempts/{id}/abandon` | Abandon | - |
| GET | `/exam-attempts/{id}/result` | Get result | - |
| GET | `/exam-attempts/student/{id}` | By student | - |
| GET | `/exam-attempts/exam/{id}` | By exam | - |
| GET | `/exam-attempts/ongoing` | Active | - |

**Start Body:** `{ "exam_id": 1, "mode": "test" }`

**Submit Body:**
```json
{
  "answers": [
    { "question_id": 1, "selected_option_id": 2 },
    { "question_id": 2, "answer_text": "essay answer" }
  ],
  "time_taken": 1800
}
```

**Result Response:**
```json
{
  "id": 1,
  "score": 45,
  "total_points": 50,
  "percentage": 90,
  "status": "completed",
  "answers": [...]
}
```

## Daily Quizzes
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/daily-quizzes` | List quizzes | - |
| POST | `/daily-quizzes` | Create | title, quiz_date, category_id?, topic_id?, total_time? |
| GET | `/daily-quizzes/{id}` | Get | - |
| PUT | `/daily-quizzes/{id}` | Update | title?, quiz_date?, status? |
| DELETE | `/daily-quizzes/{id}` | Delete | - |
| GET | `/daily-quizzes/today` | Today's | - |
| POST | `/daily-quizzes/{id}/publish` | Publish | - |
| POST | `/daily-quizzes/{id}/send-telegram` | Send to Telegram | - |
| GET | `/daily-quizzes/{id}/leaderboard` | Scores | - |

**Body Example:**
```json
{ "title": "Daily Math Quiz", "quiz_date": "2026-03-13", "category_id": 1, "total_time": 10 }
```

## Daily Quiz Questions
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/daily-quiz-questions` | List all | - |
| POST | `/daily-quiz-questions` | Add | daily_quiz_id, question_id, order? |
| GET | `/daily-quiz-questions/{id}` | Get | - |
| PUT | `/daily-quiz-questions/{id}` | Update | order? |
| DELETE | `/daily-quiz-questions/{id}` | Delete | - |

## Scholarship Types
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/scholarship-types` | List types | - |
| POST | `/scholarship-types` | Create | type_name, description? |
| GET | `/scholarship-types/{id}` | Get | - |
| PUT | `/scholarship-types/{id}` | Update | type_name?, description? |
| DELETE | `/scholarship-types/{id}` | Delete | - |
| PUT | `/scholarship-types/{id}/activate` | Activate | - |
| PUT | `/scholarship-types/{id}/deactivate` | Deactivate | - |

## Scholarships
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/scholarships` | List | - |
| POST | `/scholarships` | Create | scholarship_name, scholarship_type_id, description?, amount?, deadline?, requirements?, education_level? |
| GET | `/scholarships/{id}` | Get | - |
| PUT | `/scholarships/{id}` | Update | scholarship_name?, description?, amount?, deadline?, is_active? |
| DELETE | `/scholarships/{id}` | Delete | - |
| PUT | `/scholarships/{id}/activate` | Activate | - |
| PUT | `/scholarships/{id}/deactivate` | Deactivate | - |

**Body Example:**
```json
{
  "scholarship_name": "Merit Scholarship 2024",
  "scholarship_type_id": 1,
  "description": "For excellent students",
  "amount": 50000,
  "deadline": "2024-12-31",
  "requirements": "GPA 3.5+",
  "education_level": "University"
}
```

## Telegram Campaigns
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/telegram-campaigns` | List | - |
| POST | `/telegram-campaigns` | Create | campaign_name, message, campaign_type?, target_audience? |
| GET | `/telegram-campaigns/{id}` | Get | - |
| PUT | `/telegram-campaigns/{id}` | Update | campaign_name?, message?, status? |
| DELETE | `/telegram-campaigns/{id}` | Delete | - |
| POST | `/telegram-campaigns/{id}/send` | Send now | - |
| POST | `/telegram-campaigns/{id}/schedule` | Schedule | scheduled_at |
| POST | `/telegram-campaigns/{id}/cancel` | Cancel | - |

**Campaign Types:** scholarship, quiz, exam, announcement
**Target Audience:** all, students, premium

**Body Example:**
```json
{
  "campaign_name": "New Scholarship Alert",
  "message": "Check out the new scholarship!",
  "campaign_type": "scholarship",
  "target_audience": "students"
}
```

## Ads
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/ads` | List | - |
| POST | `/ads` | Create | title, description?, image_url?, link_url?, is_active? |
| GET | `/ads/{id}` | Get | - |
| PUT | `/ads/{id}` | Update | title?, description?, image_url?, is_active? |
| DELETE | `/ads/{id}` | Delete | - |

## Leaderboard
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/leaderboard` | List | - |
| POST | `/leaderboard` | Create | student_id, score, exam_id?, date? |
| GET | `/leaderboard/daily` | Today's | - |
| GET | `/leaderboard/weekly` | This week | - |
| GET | `/leaderboard/monthly` | This month | - |
| GET | `/leaderboard/top` | Top 10 | - |

## Feedback
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/feedback` | List | - |
| GET | `/feedback/{id}` | Get | - |
| PUT | `/feedback/{id}` | Update | feedback_type?, message? |
| DELETE | `/feedback/{id}` | Delete | - |
| PUT | `/feedback/{id}/status` | Update status | status |

**Feedback Types:** bug, suggestion, complaint, compliment
**Status:** pending, reviewed, resolved

## Student Activity Logs
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/student-activity-logs` | List | - |
| POST | `/student-activity-logs` | Create | student_id, activity_type, description?, session_id? |
| GET | `/student-activity-logs/{id}` | Get | - |
| GET | `/student-activity-logs/student/{id}` | By student | - |
| GET | `/student-activity-logs/recent` | Recent | - |
| GET | `/student-activity-logs/statistics` | Stats | - |

## Blog Posts
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/posts` | List posts | `?status=draft&page=1` |
| POST | `/posts` | Create | title, content, excerpt?, featured_image?, status?, seo_title?, category_ids?, tag_ids? |
| GET | `/posts/{id}` | Get | - |
| PUT | `/posts/{id}` | Update | title?, content?, status?, published_at? |
| DELETE | `/posts/{id}` | Delete | - |

**Status:** draft, published

**Body Example:**
```json
{
  "title": "How to Prepare for Exams",
  "content": "<p>Here are tips...</p>",
  "excerpt": "Quick exam tips",
  "status": "published",
  "featured_image": "https://...",
  "category_ids": [1, 2],
  "tag_ids": [3, 4]
}
```

## Blog Categories
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/categories` | List | - |
| POST | `/categories` | Create | name, slug?, description? |
| PUT | `/categories/{id}` | Update | name?, description? |
| DELETE | `/categories/{id}` | Delete | - |

## Blog Tags
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/tags` | List | - |
| POST | `/tags` | Create | name, slug? |
| PUT | `/tags/{id}` | Update | name? |
| DELETE | `/tags/{id}` | Delete | - |

## Admin Dashboard
| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/admin/dashboard` | Overview with stats, charts |
| GET | `/admin/stats` | System statistics |

**Dashboard Response:**
```json
{
  "totalUsers": 150,
  "totalQuestions": 500,
  "totalExams": 20,
  "totalQuizzes": 100,
  "totalScholarships": 15,
  "userGrowth": [...],
  "recentActivity": [...]
}
```

## Feature Settings
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/admin/feature-settings` | List | - |
| POST | `/admin/feature-settings` | Create | feature_name, display_name, description?, is_active?, is_premium? |
| PUT | `/admin/feature-settings/{id}` | Update | display_name?, description?, is_active?, is_premium? |
| DELETE | `/admin/feature-settings/{id}` | Delete | - |
| POST | `/admin/feature-settings/{id}/toggle` | Toggle on/off | - |
| POST | `/admin/feature-settings/{id}/set-premium` | Make premium | - |
| POST | `/admin/feature-settings/{id}/set-free` | Make free | - |

## Payment Settings
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| GET | `/admin/payment-settings` | List | - |
| POST | `/admin/payment-settings` | Create | payment_type, display_name, amount, currency?, duration_days?, description? |
| PUT | `/admin/payment-settings/{id}` | Update | amount?, is_active? |
| DELETE | `/admin/payment-settings/{id}` | Delete | - |

**Body Example:**
```json
{
  "payment_type": "premium_monthly",
  "display_name": "Premium Monthly",
  "amount": 299,
  "currency": "ETB",
  "duration_days": 30,
  "description": "Monthly subscription"
}
```

---

# ENCODER API ENDPOINTS

## Dashboard
| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/encoder/dashboard` | Encoder stats |

## Content Viewing
| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/content/questions` | View all questions |
| GET | `/content/exams` | View all exams |
| GET | `/content/daily-quizzes` | View all quizzes |

## Questions (CRUD)
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| POST | `/questions` | Create | question_text, question_type, topic_id, explanation?, answer?, points? |
| PUT | `/questions/{id}` | Update | question_text?, question_type?, topic_id?, explanation? |
| DELETE | `/questions/{id}` | Delete | - |

## Question Options (CRUD)
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| POST | `/question-options` | Create | question_id, option_text, is_correct?, order? |
| PUT | `/question-options/{id}` | Update | option_text?, is_correct? |
| DELETE | `/question-options/{id}` | Delete | - |

## Exams (CRUD)
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| POST | `/exams` | Create | exam_title, exam_type, category_id, total_time? |
| PUT | `/exams/{id}` | Update | exam_title?, total_time?, is_active? |
| DELETE | `/exams/{id}` | Delete | - |

## Daily Quizzes (CRUD)
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| POST | `/daily-quizzes` | Create | title, quiz_date, category_id?, total_time? |
| PUT | `/daily-quizzes/{id}` | Update | title?, quiz_date?, status? |
| DELETE | `/daily-quizzes/{id}` | Delete | - |

## Exam Attempts (View)
| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/exam-attempts` | View all attempts |
| GET | `/exam-attempts/student/{id}` | By student |
| GET | `/exam-attempts/exam/{id}` | By exam |

## Blog (CRUD)
| Method | Endpoint | Purpose | Parameters/Body |
|--------|----------|---------|-----------------|
| POST | `/posts` | Create | title, content, status?, category_ids?, tag_ids? |
| PUT | `/posts/{id}` | Update | title?, content?, status? |
| DELETE | `/posts/{id}` | Delete | - |
| POST | `/categories` | Create | name, description? |
| POST | `/tags` | Create | name |

---

# RESPONSE CODES

| Code | Meaning |
|------|---------|
| 200 | OK - Success |
| 201 | Created - Resource created |
| 400 | Bad Request - Invalid input |
| 401 | Unauthorized - Invalid/missing token |
| 403 | Forbidden - No permission |
| 404 | Not Found - Resource doesn't exist |
| 422 | Validation Error - Check input |
| 500 | Server Error - Backend problem |

---

*Updated: 2026-03-13*
