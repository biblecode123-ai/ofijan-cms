# API Endpoints Documentation

**Base URL:** `https://ofijan.barakaagroplc.com/api`
**Production API Domain:** `https://ofijan.barakaagroplc.com`

---

## Table of Contents
1. [Authentication](#1-authentication)
2. [Password Reset](#2-password-reset)
3. [Google OAuth](#3-google-oauth)
4. [Public Endpoints](#4-public-endpoints)
5. [User Profile](#5-user-profile)
6. [Student Dashboard](#6-student-dashboard)
7. [Encoder Dashboard](#7-encoder-dashboard)
8. [Tutor Marketplace](#8-tutor-marketplace)
9. [Exam Categories](#9-exam-categories)
10. [Exams](#10-exams)
11. [Questions](#11-questions)
12. [Question Options](#12-question-options)
13. [Topics](#13-topics)
14. [Daily Quizzes](#14-daily-quizzes)
15. [Daily Quiz Answers](#15-daily-quiz-answers)
16. [Student Answers](#16-student-answers)
17. [Exam Attempts](#17-exam-attempts)
18. [Leaderboard](#18-leaderboard)
19. [Scholarships](#19-scholarships)
20. [Student Preferences](#20-student-preferences)
21. [Student Activity Logs](#21-student-activity-logs)
22. [Feedback](#22-feedback)
23. [Blog Posts](#23-blog-posts)
24. [Blog Categories & Tags](#24-blog-categories--tags)
25. [Post Comments & Likes](#25-post-comments--likes)
26. [Post Media](#26-post-media)
27. [Payments](#27-payments)
28. [Features](#28-features)
29. [Telegram Campaigns](#29-telegram-campaigns)
30. [Telegram Scholarship Notifications](#30-telegram-scholarship-notifications)
31. [Ads](#31-ads)
32. [Admin Panel](#32-admin-panel)

---

## 1. Authentication

### POST /api/login
Login with email and password.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| token | string | JWT authentication token |
| token_type | string | Bearer |
| user | object | User object with id, name, email, role |

---

### POST /api/register
Register a new user account.

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "user@example.com",
  "password": "password123",
  "password_confirmation": "password123"
}
```

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| user | object | Created user object |
| token | string | JWT authentication token |

---

### GET /api/profile
Get current authenticated user profile.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | User ID |
| name | string | User name |
| email | string | User email |
| role | string | User role (admin, encoder, student) |
| telegram_username | string | Telegram username |
| telegram_chat_id | string | Telegram chat ID |
| created_at | timestamp | Account creation date |
| updated_at | timestamp | Last update date |

---

### PUT /api/profile
Update current user profile.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "name": "Updated Name",
  "telegram_username": "username"
}
```

**Response:** Updated user object.

---

### POST /api/change-password
Change the authenticated user's password.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "current_password": "oldpassword",
  "new_password": "newpassword",
  "new_password_confirmation": "newpassword"
}
```

**Response:** `{ "message": "Password changed successfully" }`

---

### POST /api/logout
Logout current user (requires authentication).

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Logged out successfully" }`

---

### POST /api/logout-all
Logout from all devices/sessions.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Logged out from all devices" }`

---

## 2. Password Reset

### POST /api/forgot-password
Request a password reset link.

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Response:** `{ "message": "Password reset link sent to your email" }`

**Note:** Rate limited to 5 requests per minute to prevent abuse.

---

### POST /api/reset-password
Reset password using reset token.

**Request Body:**
```json
{
  "email": "user@example.com",
  "token": "reset-token-from-email",
  "password": "newpassword",
  "password_confirmation": "newpassword"
}
```

**Response:** `{ "message": "Password reset successfully" }`

**Note:** Rate limited to 10 requests per minute.

---

## 3. Google OAuth

### GET /api/auth/google
Redirect to Google OAuth for authentication.

**Response:** Redirect to Google login page.

---

### GET /api/auth/google/callback
Handle Google OAuth callback.

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| user | object | User object |
| token | string | JWT authentication token |

---

### GET /api/auth/google/link
Link Google account to existing authenticated user.

**Headers:** `Authorization: Bearer {token}`

**Response:** Redirect to Google login page.

---

### GET /api/auth/google/link/callback
Handle Google account linking callback.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Google account linked successfully" }`

---

### POST /api/auth/google/unlink
Unlink Google account from user.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Google account unlinked" }`

---

### POST /api/auth/google/check
Check if user's Google account is linked.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| is_linked | boolean | Whether Google is linked |
| google_email | string | Linked Google email |

---

## 4. Public Endpoints

### GET /api/exams
List all exams (public - no authentication required).

**Response Columns:
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Exam ID |
| exam_title | string | Exam title |
| exam_type | string | normal or gaming |
| total_time | integer | Time limit in minutes |
| points_per_question | integer | Points per question |
| category_id | integer | Category ID |
| created_by | integer | Creator user ID |
| created_at | timestamp | Creation date |
| category | object | Category details {id, name, description} |
| exam_questions_count | integer | Number of questions |

---

### GET /api/exams/{id}
Get exam details (public - no authentication required).

**Response Columns:
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Exam ID |
| exam_title | string | Exam title |
| exam_type | string | normal or gaming |
| total_time | integer | Time limit |
| points_per_question | integer | Points per question |
| category_id | integer | Category ID |
| created_by | integer | Creator ID |
| category | object | Category details |
| creator | object | Creator details |
| exam_questions | array | Questions in exam |

---

### GET /api/exams/public
List public exams (no authentication required).

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Exam ID |
| exam_title | string | Exam title |
| exam_type | string | normal or gaming |
| total_time | integer | Time limit in minutes |
| points_per_question | integer | Points per question |
| category_id | integer | Category ID |
| created_by | integer | Creator user ID |
| created_at | timestamp | Creation date |
| category | object | Category details {id, name, description} |
| exam_questions_count | integer | Number of questions |

---

### GET /api/exams/public/categories
List exam categories for public view.

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Category ID |
| name | string | Category name |
| description | string | Category description |
| created_at | timestamp | Creation date |

---

### GET /api/exams/public/category/{categoryId}
Get public exams by category.

**Response:** Paginated list of exams in the category.

---

### GET /api/exams/public/{id}
Get public exam details.

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Exam ID |
| exam_title | string | Exam title |
| exam_type | string | normal or gaming |
| total_time | integer | Time limit |
| points_per_question | integer | Points per question |
| category | object | Category {id, name} |
| examQuestions | array | Array of exam questions |
| examQuestions[].id | integer | Exam question ID |
| examQuestions[].question_id | integer | Question ID |
| examQuestions[].question | object | Question details |

---

### GET /api/exams/public/{id}/questions
Get questions for a public exam.

**Response:** Array of exam questions with options.

---

### POST /api/exams/public/{id}/start
Start a public exam attempt.

**Request Body:**
```json
{
  "mode": "normal"
}
```

**Response:** Exam attempt object with start time.

---

### POST /api/exams/public/attempt/{id}/submit
Submit a public exam attempt.

**Request Body:**
```json
{
  "answers": [
    {"question_id": 1, "selected_option_id": 5},
    {"question_id": 2, "selected_option_id": 8}
  ]
}
```

**Response:** Exam result with score and statistics.

---

### GET /api/tutors/marketplace
Get tutor marketplace listings.

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Tutor ID |
| user_id | integer | User ID |
| grade | string | Tutor grade |
| bio | text | Biography |
| hourly_rate | decimal | Hourly rate |
| is_available | boolean | Availability |
| user | object | User details {id, name} |

---

### GET /api/tutors
List all tutors.

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Tutor ID |
| user_id | integer | User ID |
| grade | string | Tutor grade |
| bio | text | Biography |
| hourly_rate | decimal | Hourly rate |
| is_available | boolean | Availability |
| created_at | timestamp | Creation date |

---

### GET /api/payments/public-key
Get payment public key for Chapa integration.

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| public_key | string | Chapa public key |

---

### GET /api/payments/verify/{reference}
Verify a payment by reference.

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| status | string | Payment status |
| amount | decimal | Payment amount |
| reference | string | Payment reference |

---

### POST /api/payments/webhook
Handle payment webhook from Chapa.

**Request Body:** (from Chapa webhook)
```json
{
  "event": "payment.completed",
  "data": {...}
}
```

**Response:** `{ "message": "Webhook processed" }`

---

### GET /api/features/active
Get all active feature settings.

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Feature ID |
| feature_name | string | Feature identifier |
| display_name | string | Display name |
| description | string | Feature description |
| is_active | boolean | Active status |
| is_free | boolean | Free tier status |
| created_at | timestamp | Creation date |

---

### GET /api/features/{feature_name}
Get a specific feature setting.

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Feature ID |
| feature_name | string | Feature identifier |
| display_name | string | Display name |
| is_active | boolean | Active status |
| is_free | boolean | Free tier status |

---

## 5. User Profile

### GET /api/user
Get authenticated user info.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | User ID |
| name | string | User name |
| email | string | User email |
| role | string | admin, encoder, or student |
| telegram_username | string | Telegram username |
| telegram_chat_id | string | Telegram chat ID |
| created_at | timestamp | Account creation |
| questions | array | Questions created by user |
| exams | array | Exams created by user |
| exam_attempts | array | User's exam attempts |

---

### GET /api/user/payments
Get user payment history.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Payment ID |
| user_id | integer | User ID |
| amount | decimal | Payment amount |
| currency | string | Currency code |
| status | string | pending, completed, failed |
| reference | string | Payment reference |
| created_at | timestamp | Payment date |

---

## 6. Student Dashboard

### GET /api/student/dashboard
Get student dashboard data.

**Headers:** `Authorization: Bearer {token} (student role)`

**Response:** Dashboard overview with student statistics.

---

### GET /api/student/exam-attempts
Get current student's exam attempts.

**Headers:** `Authorization: Bearer {token} (student role)`

**Response:** List of student's exam attempts.

---

### GET /api/student/answers
Get current student's answers.

**Headers:** `Authorization: Bearer {token} (student role)`

**Response:** List of student's submitted answers.

---

### POST /api/student/answers/submit
Submit an answer during an exam.

**Headers:** `Authorization: Bearer {token} (student role)`

**Request Body:**
```json
{
  "exam_attempt_id": 1,
  "question_id": 5,
  "selected_option_id": 10
}
```

**Response:** Submitted answer object.

---

## 7. Encoder Dashboard

### GET /api/encoder/dashboard
Get encoder dashboard data.

**Headers:** `Authorization: Bearer {token} (encoder role)`

**Response:** Dashboard overview with content management statistics.

---

## 8. Tutor Marketplace

### POST /api/tutors/profile
Create a tutor profile.

**Headers:** `Authorization: Bearer {token} (student role)`

**Request Body:**
```json
{
  "grade": "Grade 10",
  "bio": "Experienced tutor",
  "hourly_rate": 500,
  "is_available": true
}
```

**Response:** Created tutor profile.

---

### GET /api/tutors/profile/{studentId}
Get tutor profile for a student.

**Headers:** `Authorization: Bearer {token}`

**Response:** Tutor profile object.

---

### GET /api/messages/{userId}
Get messages with a user.

**Headers:** `Authorization: Bearer {token} (student role)`

**Response:** List of messages between current user and specified user.

---

### POST /api/messages/send
Send a message to a tutor.

**Headers:** `Authorization: Bearer {token} (student role)`

**Request Body:**
```json
{
  "receiver_id": 5,
  "message": "Hello, I need help with math"
}
```

**Response:** Sent message object.

---

### PUT /api/messages/{id}/read
Mark a message as read.

**Headers:** `Authorization: Bearer {token} (student role)`

**Response:** `{ "message": "Message marked as read" }`

---

## 9. Exam Categories

> **Note:** The following endpoints are now PUBLIC (no authentication required):
> - GET /api/exam-categories
> - GET /api/exam-categories/{id}
> - GET /api/exam-categories/statistics

### GET /api/exam-categories
List all exam categories (public - no authentication required).

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Category ID |
| name | string | Category name |
| description | string | Category description |
| created_at | timestamp | Creation date |
| topics_count | integer | Number of topics |
| questions_count | integer | Number of questions |

---

### GET /api/exam-categories/{id}
Get exam category details (public - no authentication required).

**Response:** Category with related topics and exams.

---

### GET /api/exam-categories/statistics
Get exam category statistics (public - no authentication required).

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| total_categories | integer | Total categories |
| total_topics | integer | Total topics |
| total_questions | integer | Total questions |
| categories_with_exams | integer | Categories with exams |

---

### GET /api/exam-categories/search
Search exam categories.

**Headers:** `Authorization: Bearer {token}`

**Query Parameters:**
- `search` (optional): Search term

**Response:** Paginated search results.

---

### GET /api/exam-categories/name/{name}
Get exam category by name.

**Headers:** `Authorization: Bearer {token}`

**Response:** Category with exact name match.

---

### GET /api/exam-categories/topics-questions
Get categories with topics and questions count.

**Headers:** `Authorization: Bearer {token}`

**Response:** List of categories with topic and question statistics.

---

### GET /api/exam-categories/exams-questions
Get categories with exams and questions.

**Headers:** `Authorization: Bearer {token}`

**Response:** Categories with exam and question details.

---

### GET /api/exam-categories/available-exams
Get categories with available exams.

**Headers:** `Authorization: Bearer {token}`

**Response:** Categories that have exams available for students.

---

### GET /api/exam-categories/dashboard
Get exam categories dashboard overview.

**Headers:** `Authorization: Bearer {token}`

**Response:** Dashboard statistics for exam categories.

---

### GET /api/exam-categories/{id}/statistics
Get statistics for a specific category.

**Headers:** `Authorization: Bearer {token}`

**Response:** Detailed statistics for the category.

---

## 10. Exams

> **Note:** Basic exam endpoints are now PUBLIC (no authentication required):
> - GET /api/exams
> - GET /api/exams/{id}

### GET /api/exams
List all exams (public - no authentication required).

**Query Parameters:**
- `include` (optional): Comma-separated relationships (e.g., `include=category,creator,examQuestions`)

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Exam ID |
| exam_title | string | Exam title |
| exam_type | string | normal or gaming |
| total_time | integer | Time limit in minutes |
| points_per_question | integer | Points per question |
| category_id | integer | Category ID |
| created_by | integer | Creator user ID |
| created_at | timestamp | Creation date |
| updated_at | timestamp | Last update |
| category | object | Category {id, name, description} |
| creator | object | Creator {id, name, email} |

**Pagination Response:**
```json
{
  "data": [...],
  "current_page": 1,
  "last_page": 5,
  "per_page": 15,
  "total": 75
}
```

---

### POST /api/exams
Create a new exam.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "exam_title": "Math Exam 101",
  "exam_type": "normal",
  "total_time": 60,
  "points_per_question": 1,
  "category_id": 1
}
```

**Response:** Created exam object.

---

### GET /api/exams/{id}
Get exam details (public - no authentication required).

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Exam ID |
| exam_title | string | Exam title |
| exam_type | string | normal or gaming |
| total_time | integer | Time limit |
| points_per_question | integer | Points per question |
| category_id | integer | Category ID |
| created_by | integer | Creator ID |
| category | object | Category details |
| creator | object | Creator details |
| exam_questions | array | Questions in exam |

---

### GET /api/exams/available
Get available exams for students.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Exam ID |
| exam_title | string | Exam title |
| exam_type | string | normal or gaming |
| category | object | Category {id, name} |
| exam_questions_count | integer | Number of questions |

---

### GET /api/exams/category/{categoryId}
Get exams by category.

**Headers:** `Authorization: Bearer {token}`

**Response:** Paginated list of exams in the category.

---

### GET /api/exams/type/{type}
Get exams by type (normal, gaming).

**Headers:** `Authorization: Bearer {token}`

**Response:** Paginated list of exams of the specified type.

---

### GET /api/exams/search?query={term}
Search exams by title.

**Headers:** `Authorization: Bearer {token}`

**Response:** Paginated search results.

---

### GET /api/exams/{id}/questions
Get exam with questions (for taking exam).

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Exam ID |
| exam_title | string | Exam title |
| total_time | integer | Time limit |
| examQuestions | array | Questions array |
| examQuestions[].id | integer | Exam question ID |
| examQuestions[].question | object | Question details |
| examQuestions[].question.id | integer | Question ID |
| examQuestions[].question.question_text | string | Question text |
| examQuestions[].question.question_type | string | Question type |
| examQuestions[].question.questionOptions | array | Answer options |

---

### GET /api/exams/{id}/statistics
Get exam statistics.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| total_attempts | integer | Total attempts |
| completed_attempts | integer | Completed attempts |
| average_score | decimal | Average score |
| highest_score | integer | Highest score |
| pass_rate | decimal | Pass rate percentage |

---

### GET /api/exams/statistics
Get exams with statistics.

**Headers:** `Authorization: Bearer {token} (admin/encoder)`

**Response:** List of exams with performance statistics.

---

### GET /api/exams/topic/{topicId}/category/{categoryId}/questions
Get questions by topic and category for an exam.

**Headers:** `Authorization: Bearer {token} (admin/encoder)`

**Response:** Questions filtered by topic and category.

---

### GET /api/exams/questions/by-title/{title}
Get questions by exam title.

**Headers:** `Authorization: Bearer {token} (admin/encoder)`

**Response:** Questions from exams with matching title.

---

### GET /api/exams/{examId}/questions/by-topic
Get questions grouped by topic for an exam.

**Headers:** `Authorization: Bearer {token} (admin/encoder)`

**Response:** Questions organized by topic.

---

### GET /api/exams/category/{categoryId}/top-topics
Get top topics by question count for a category.

**Headers:** `Authorization: Bearer {token} (admin/encoder)`

**Response:** Topics with highest question counts.

---

### GET /api/exams/dashboard
Get exams dashboard overview.

**Headers:** `Authorization: Bearer {token} (admin/encoder)`

**Response:** Dashboard statistics for exams.

---

### GET /api/exams/creator/{userId}
Get exams created by a specific user.

**Headers:** `Authorization: Bearer {token} (admin/encoder)`

**Response:** List of exams by creator.

---

### GET /api/exams/by-questions
Get exams filtered by question count.

**Headers:** `Authorization: Bearer {token} (admin/encoder)`

**Query Parameters:**
- `min_questions` (optional): Minimum number of questions
- `max_questions` (optional): Maximum number of questions

**Response:** Exams within question count range.

---

### GET /api/exams/{id}/question-analytics
Get question-level analytics for an exam.

**Headers:** `Authorization: Bearer {token} (admin/encoder)`

**Response:** Analytics for each question in the exam.

---

### DELETE /api/exams/{id}
Delete an exam.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Exam deleted successfully" }`

---

## 11. Questions

### GET /api/questions
List all questions (paginated).

**Headers:** `Authorization: Bearer {token}`

**Query Parameters:**
- `include` (optional): Relationships to include
- `approved` (optional): Filter by approval status

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Question ID |
| question_text | string | Question content |
| question_image | string | Image URL (optional) |
| question_type | string | multiple_choice, true_false, essay, matching, blank |
| topic_id | integer | Topic ID |
| created_by | integer | Creator user ID |
| approved | boolean | Approval status |
| points | integer | Question points |
| created_at | timestamp | Creation date |
| topic | object | Topic {id, topic_name} |

---

### POST /api/questions
Create a new question.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "question_text": "What is 2+2?",
  "question_type": "multiple_choice",
  "topic_id": 1,
  "options": [
    {"option_text": "3", "is_correct": false},
    {"option_text": "4", "is_correct": true},
    {"option_text": "5", "is_correct": false}
  ]
}
```

---

### GET /api/questions/{id}
Get question details.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Question ID |
| question_text | string | Question text |
| question_image | string | Image URL |
| question_type | string | Question type |
| topic_id | integer | Topic ID |
| approved | boolean | Approval status |
| explanation | text | Answer explanation |
| options | array | Answer options |
| options[].id | integer | Option ID |
| options[].option_text | string | Option text |
| options[].is_correct | boolean | Correct answer (admin/encoder only) |

---

### PUT /api/questions/{id}/approve
Approve a question.

**Headers:** `Authorization: Bearer {token}` (admin only)

**Response:** `{ "message": "Question approved" }`

---

### PUT /api/questions/{id}/reject
Reject a question.

**Headers:** `Authorization: Bearer {token}` (admin only)

**Response:** `{ "message": "Question rejected" }`

---

### GET /api/questions/approved
Get approved questions only.

**Headers:** `Authorization: Bearer {token}`

**Response:** List of approved questions.

---

### GET /api/questions/pending
Get pending approval questions.

**Headers:** `Authorization: Bearer {token}` (admin/encoder only)

**Response:** List of questions awaiting approval.

---

### GET /api/questions/random
Get random questions for exam.

**Headers:** `Authorization: Bearer {token}`

**Query Parameters:**
- `topic_id` (optional): Filter by topic
- `count` (optional): Number of questions

**Response:** Array of random questions (without correct answers exposed).

---

### GET /api/questions/topic/{topicId}
Get questions by topic.

**Headers:** `Authorization: Bearer {token}`

**Response:** List of questions in the topic.

---

### GET /api/questions/type/{type}
Get questions by type.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Questions filtered by type (multiple_choice, true_false, essay, etc.)

---

### GET /api/questions/creator/{creatorId}
Get questions by creator.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Questions created by specific user.

---

### GET /api/questions/search
Search questions.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Query Parameters:**
- `search` (optional): Search term

**Response:** Search results.

---

### GET /api/questions/with-options
Get questions that have options.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Questions with answer options.

---

### GET /api/questions/without-options
Get questions without options.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Questions missing answer options.

---

### GET /api/questions/statistics
Get question statistics.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Statistics about questions.

---

### GET /api/questions/exam-prep
Get questions for exam preparation.

**Headers:** `Authorization: Bearer {token}`

**Response:** Questions optimized for exam prep.

---

### POST /api/questions/bulk-approve
Bulk approve multiple questions.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Request Body:**
```json
{
  "question_ids": [1, 2, 3, 4, 5]
}
```

**Response:** `{ "message": "Questions approved", "count": 5 }`

---

### POST /api/questions/bulk-reject
Bulk reject multiple questions.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Request Body:**
```json
{
  "question_ids": [1, 2, 3]
}
```

**Response:** `{ "message": "Questions rejected", "count": 3 }`

---

### DELETE /api/questions/{id}
Delete a question.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Question deleted" }`

---

## 12. Question Options

### GET /api/question-options
List all question options (paginated).

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Option ID |
| question_id | integer | Question ID |
| option_text | string | Option text |
| is_correct | boolean | Correct answer |
| option_image | string | Image URL (optional) |
| created_at | timestamp | Creation date |

---

### POST /api/question-options
Create a question option.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "question_id": 1,
  "option_text": "Option A",
  "is_correct": true
}
```

---

### GET /api/question-options/{id}
Get question option details.

**Headers:** `Authorization: Bearer {token}`

**Response:** Option details.

---

### GET /api/question-options/question/{questionId}
Get options for a specific question.

**Headers:** `Authorization: Bearer {token}`

**Response:** All options for the question.

---

### GET /api/question-options/correct/{questionId}
Get correct options for a question.

**Headers:** `Authorization: Bearer {token}`

**Response:** Correct options only.

---

### GET /api/question-options/incorrect/{questionId}
Get incorrect options for a question.

**Headers:** `Authorization: Bearer {token}`

**Response:** Incorrect options.

---

### GET /api/question-options/exam/{questionId}
Get options formatted for exam display.

**Headers:** `Authorization: Bearer {token}`

**Response:** Options optimized for exam interface.

---

### GET /api/question-options/search
Search question options.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Query Parameters:**
- `search` (optional): Search term

**Response:** Search results.

---

### GET /api/question-options/statistics
Get question option statistics.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Statistics about options.

---

### GET /api/question-options/validate/{questionId}
Validate question has proper options.

**Headers:** `Authorization: Bearer {token}`

**Response:** Validation result with details.

---

### GET /api/question-options/with-images
Get options that have images.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Options with image URLs.

---

### POST /api/question-options/bulk-create
Bulk create options for a question.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Request Body:**
```json
{
  "question_id": 1,
  "options": [
    {"option_text": "A", "is_correct": true},
    {"option_text": "B", "is_correct": false},
    {"option_text": "C", "is_correct": false},
    {"option_text": "D", "is_correct": false}
  ]
}
```

**Response:** Created options.

---

### POST /api/question-options/bulk-delete
Bulk delete options.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Request Body:**
```json
{
  "option_ids": [1, 2, 3]
}
```

**Response:** `{ "message": "Options deleted", "count": 3 }`

---

### POST /api/question-options/set-correct
Set correct option for a question.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Request Body:**
```json
{
  "question_id": 1,
  "option_id": 5
}
```

**Response:** `{ "message": "Correct option set" }`

---

### DELETE /api/question-options/{id}
Delete a question option.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Option deleted" }`

---

## 13. Topics

### GET /api/topics
List all topics (paginated).

**Headers:** `Authorization: Bearer {token}`

**Query Parameters:**
- `include` (optional): Relationships (questions, dailyQuizzes)

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Topic ID |
| topic_name | string | Topic name |
| description | text | Topic description |
| difficulty_level | string | beginner, intermediate, advanced |
| estimated_hours | integer | Estimated study hours |
| prerequisites | array | Prerequisites array |
| learning_objectives | array | Learning objectives |
| tags | array | Topic tags |
| is_active | boolean | Active status |
| created_at | timestamp | Creation date |
| updated_at | timestamp | Last update |

---

### POST /api/topics
Create a new topic.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "topic_name": "Algebra Basics",
  "description": "Introduction to algebraic concepts",
  "difficulty_level": "beginner",
  "estimated_hours": 10
}
```

---

### GET /api/topics/{id}
Get topic details.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Topic ID |
| topic_name | string | Topic name |
| description | text | Full description |
| difficulty_level | string | Difficulty level |
| difficulty_level_label | string | Human readable (Beginner) |
| estimated_hours | integer | Estimated hours |
| prerequisites | array | Prerequisites |
| learning_objectives | array | Learning objectives |
| tags | array | Topic tags |
| is_active | boolean | Active status |
| topic_completeness | float | Completeness percentage |
| questions_count | integer | Number of questions |
| daily_quizzes_count | integer | Number of quizzes |

---

### GET /api/topics/{id}/questions
Get questions for a specific topic.

**Headers:** `Authorization: Bearer {token}`

**Response:** List of questions in the topic.

---

### GET /api/topics/{id}/questions/approved
Get approved questions for a topic.

**Headers:** `Authorization: Bearer {token}`

**Response:** Approved questions only.

---

### GET /api/topics/{id}/questions/difficulty/{difficulty}
Get questions by difficulty for a topic.

**Headers:** `Authorization: Bearer {token}`

**Response:** Questions filtered by difficulty level.

---

### GET /api/topics/category/{categoryId}
Get topics by category.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Topics in the specified category.

---

### GET /api/topics/difficulty/{difficulty}
Get topics by difficulty level.

**Headers:** `Authorization: Bearer {token}`

**Response:** List of topics with specified difficulty.

---

### GET /api/topics/active
Get active topics.

**Headers:** `Authorization: Bearer {token}`

**Response:** Only active topics.

---

### GET /api/topics/search
Search topics.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Query Parameters:**
- `search` (optional): Search term

**Response:** Search results.

---

### GET /api/topics/statistics
Get topic statistics.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| total_topics | integer | Total topics |
| active_topics | integer | Active topics |
| topics_by_difficulty | object | Breakdown by difficulty |

---

### GET /api/topics/dashboard
Get topics dashboard overview.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Dashboard statistics.

---

### POST /api/topics/{id}/activate
Activate a topic.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Topic activated" }`

---

### POST /api/topics/{id}/deactivate
Deactivate a topic.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Topic deactivated" }`

---

### GET /api/topics/with-questions-count
Get topics with question counts.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Topics with question count.

---

### POST /api/topics/by-tags
Get topics by tags.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Request Body:**
```json
{
  "tags": ["algebra", "mathematics"]
}
```

**Response:** Topics matching the tags.

---

### GET /api/topics/{id}/analytics
Get topic with analytics.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Topic details with performance analytics.

---

### DELETE /api/topics/{id}
Delete a topic.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Topic deleted" }`

---

## 14. Daily Quizzes

### GET /api/daily-quizzes
List all daily quizzes.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Quiz ID |
| quiz_date | date | Quiz date |
| number_of_questions | integer | Question count |
| is_published | boolean | Published status |
| category_id | integer | Category ID |
| created_at | timestamp | Creation date |

---

### GET /api/daily-quizzes/today
Get today's quizzes.

**Headers:** `Authorization: Bearer {token}`

**Response:** List of quizzes scheduled for today.

---

### GET /api/daily-quizzes/{id}
Get daily quiz details.

**Headers:** `Authorization: Bearer {token}`

**Response:** Quiz with questions.

---

### GET /api/daily-quizzes/{id}/leaderboard
Get leaderboard for a daily quiz.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Leaderboard entry ID |
| user_id | integer | User ID |
| score | integer | Score achieved |
| time_taken | integer | Time in seconds |
| rank | integer | User rank |

---

### GET /api/daily-quizzes/by-date-range
Get quizzes by date range.

**Headers:** `Authorization: Bearer {token}` (admin)

**Query Parameters:**
- `start_date` (required): Start date (Y-m-d)
- `end_date` (required): End date (Y-m-d)

**Response:** Quizzes in date range.

---

### GET /api/daily-quizzes/category/{categoryId}
Get quizzes by category.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Quizzes in category.

---

### GET /api/daily-quizzes/topic/{topicId}
Get quizzes by topic.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Quizzes containing topic questions.

---

### GET /api/daily-quizzes/statistics
Get daily quiz statistics.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Statistics about quizzes.

---

### POST /api/daily-quizzes
Create a daily quiz.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "quiz_date": "2024-01-15",
  "number_of_questions": 10,
  "category_id": 1
}
```

---

### POST /api/daily-quizzes/from-exam
Create daily quiz from existing exam.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "exam_id": 1,
  "quiz_date": "2024-01-15"
}
```

**Response:** Created quiz from exam.

---

### POST /api/daily-quizzes/from-topic
Create daily quiz from topic questions.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "topic_id": 1,
  "quiz_date": "2024-01-15",
  "number_of_questions": 10
}
```

**Response:** Created quiz from topic.

---

### POST /api/daily-quizzes/{id}/publish
Publish a daily quiz.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Quiz published" }`

---

### POST /api/daily-quizzes/{id}/send-telegram
Send quiz via Telegram.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Quiz sent to Telegram" }`

---

### GET /api/daily-quizzes/available-questions
Get available questions for quiz creation.

**Headers:** `Authorization: Bearer {token}` (admin)

**Query Parameters:**
- `topic_id` (optional): Filter by topic
- `category_id` (optional): Filter by category

**Response:** Questions available for quiz.

---

### POST /api/daily-quizzes/create-questions
Create questions for a quiz.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "quiz_id": 1,
  "question_ids": [1, 2, 3, 4, 5]
}
```

**Response:** Questions added to quiz.

---

### POST /api/daily-quizzes/add-questions
Add questions to existing quiz.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "quiz_id": 1,
  "question_ids": [6, 7, 8]
}
```

**Response:** Questions added.

---

### POST /api/daily-quizzes/{id}/submit
Submit daily quiz answers.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "answers": [
    {"question_id": 1, "selected_option_id": 5}
  ]
}
```

**Response:** Quiz result.

---

### DELETE /api/daily-quizzes/{id}
Delete a daily quiz.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Quiz deleted" }`

---

## 15. Daily Quiz Answers

### GET /api/daily-quiz-answers
List all daily quiz answers.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Answer ID |
| student_id | integer | Student ID |
| daily_quiz_id | integer | Quiz ID |
| question_id | integer | Question ID |
| selected_option_id | integer | Selected option |
| is_correct | boolean | Correctness |
| time_taken | integer | Time in seconds |

---

### GET /api/daily-quiz-answers/{id}
Get daily quiz answer details.

**Headers:** `Authorization: Bearer {token}`

**Response:** Answer with question details.

---

### GET /api/daily-quiz-answers/student/{studentId}
Get student's daily quiz answers.

**Headers:** `Authorization: Bearer {token}`

**Response:** All answers by student.

---

### POST /api/daily-quiz-answers
Submit daily quiz answer.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "daily_quiz_id": 1,
  "question_id": 5,
  "selected_option_id": 10
}
```

---

## 16. Student Answers

### GET /api/student-answers
Get student answers.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Answer ID |
| student_id | integer | Student ID |
| exam_attempt_id | integer | Exam attempt ID |
| question_id | integer | Question ID |
| selected_option_id | integer | Selected option ID |
| is_correct | boolean | Correctness |
| confidence_level | string | high, medium, low |
| time_spent | integer | Time spent in seconds |

---

### POST /api/student-answers
Submit a student answer.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "exam_attempt_id": 1,
  "question_id": 5,
  "selected_option_id": 10
}
```

---

### GET /api/student-answers/student/{studentId}
Get answers by student.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** All answers from student.

---

### GET /api/student-answers/question/{questionId}
Get answers for a question.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** All student answers for question.

---

### GET /api/student-answers/exam-attempt/{examAttemptId}
Get answers for an exam attempt.

**Headers:** `Authorization: Bearer {token}`

**Response:** All answers in attempt.

---

### GET /api/student-answers/correct
Get all correct answers.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Correct answers only.

---

### GET /api/student-answers/incorrect
Get all incorrect answers.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Incorrect answers only.

---

### GET /api/student-answers/confidence/{level}
Get answers by confidence level.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Answers filtered by confidence.

---

### GET /api/student-answers/date-range
Get answers by date range.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Query Parameters:**
- `start_date` (required): Start date
- `end_date` (required): End date

**Response:** Answers in date range.

---

### GET /api/student-answers/search
Search student answers.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Query Parameters:**
- `search` (optional): Search term

**Response:** Search results.

---

### GET /api/student-answers/statistics
Get student answer statistics.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Statistics about answers.

---

### GET /api/student-answers/student/{studentId}/performance
Get student performance metrics.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Performance analytics for student.

---

### GET /api/student-answers/dashboard
Get student answers dashboard.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Dashboard overview.

---

### GET /api/student-answers/{id}
Get student answer details.

**Headers:** `Authorization: Bearer {token}`

**Response:** Answer details.

---

### DELETE /api/student-answers/{id}
Delete a student answer.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Answer deleted" }`

---

## 17. Exam Attempts

### POST /api/exam-attempts/start
Start an exam attempt.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "exam_id": 1,
  "mode": "normal"
}
```

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Attempt ID |
| student_id | integer | Student ID |
| exam_id | integer | Exam ID |
| start_time | timestamp | Start time |
| status | string | started, in_progress, completed |
| total_questions | integer | Total questions |

---

### POST /api/exam-attempts/{id}/submit
Submit exam attempt.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "answers": [
    {"question_id": 1, "selected_option_id": 5},
    {"question_id": 2, "selected_option_id": 8}
  ]
}
```

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Attempt ID |
| score | integer | Final score |
| total_questions | integer | Total questions |
| correct_answers | integer | Correct answers |
| accuracy_rate | float | Accuracy percentage |
| time_taken | integer | Total time |
| status | string | completed |

---

### GET /api/exam-attempts/{id}/result
Get exam attempt result.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Attempt ID |
| score | integer | Score |
| total_questions | integer | Total questions |
| correct_answers | integer | Correct answers |
| accuracy_rate | float | Accuracy % |
| time_taken | integer | Time in seconds |
| status | string | completed |
| exam | object | Exam details |
| student_answers | array | All answers with results |

---

### GET /api/exam-attempts/student/{studentId}
Get student's exam attempts.

**Headers:** `Authorization: Bearer {token}`

**Response:** List of all attempts by student.

---

### GET /api/exam-attempts/exam/{examId}
Get exam attempts for a specific exam.

**Headers:** `Authorization: Bearer {token}` (encoder/admin)

**Response:** All attempts for exam.

---

### GET /api/exam-attempts/ongoing
Get ongoing exam attempts for current user.

**Headers:** `Authorization: Bearer {token}`

**Response:** List of in-progress exams.

---

### GET /api/exam-attempts/statistics/{examId}
Get statistics for an exam.

**Headers:** `Authorization: Bearer {token}` (encoder/admin)

**Response:** Exam attempt statistics.

---

### GET /api/exam-attempts/performance/{studentId}
Get student performance across exams.

**Headers:** `Authorization: Bearer {token}` (encoder/admin)

**Response:** Student performance metrics.

---

### POST /api/exam-attempts/{id}/abandon
Abandon an exam attempt.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Exam attempt abandoned" }`

---

### GET /api/exam-attempts/{id}
Get exam attempt details.

**Headers:** `Authorization: Bearer {token}`

**Response:** Attempt with all details.

---

## 18. Leaderboard

### GET /api/leaderboard
Get general leaderboard.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Entry ID |
| user_id | integer | User ID |
| exam_id | integer | Exam ID |
| score | integer | Score |
| time_taken | integer | Time in seconds |
| accuracy_rate | float | Accuracy percentage |
| leaderboard_type | string | daily, weekly, monthly, all_time |
| rank | integer | User rank |
| user | object | User {id, name, telegram_username} |
| exam | object | Exam {id, exam_title} |
| is_top_performer | boolean | Top 3 flag |
| is_winner | boolean | First place flag |
| performance_level | string | Excellent, Good, Average, etc. |
| rank_badge | object | Badge {type, label, color} |

---

### GET /api/leaderboard/all-time
Get all-time leaderboard.

**Headers:** `Authorization: Bearer {token}`

**Response:** Same as general leaderboard.

---

### GET /api/leaderboard/daily
Get daily leaderboard.

**Headers:** `Authorization: Bearer {token}`

**Response:** Same structure, filtered by daily.

---

### GET /api/leaderboard/weekly
Get weekly leaderboard.

**Headers:** `Authorization: Bearer {token}`

---

### GET /api/leaderboard/monthly
Get monthly leaderboard.

**Headers:** `Authorization: Bearer {token}`

---

### GET /api/leaderboard/top
Get top 10 performers.

**Headers:** `Authorization: Bearer {token}`

**Response:** Top 10 entries with achievements.

---

### GET /api/leaderboard/user/{userId}
Get user's positions across all leaderboards.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| position | integer | User's rank |
| score | integer | User's score |
| type | string | Leaderboard type |
| performance_summary | object | Performance details |

---

### GET /api/leaderboard/exam/{examId}
Get exam-specific leaderboard.

**Headers:** `Authorization: Bearer {token}`

**Response:** Leaderboard for specific exam.

---

### GET /api/leaderboard/date-range
Get leaderboard by date range.

**Headers:** `Authorization: Bearer {token}` (admin)

**Query Parameters:**
- `start_date` (required): Start date
- `end_date` (required): End date

**Response:** Leaderboard entries in date range.

---

### POST /api/leaderboard
Create leaderboard entry.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "user_id": 1,
  "exam_id": 1,
  "score": 100,
  "time_taken": 300,
  "leaderboard_type": "daily"
}
```

---

### PUT /api/leaderboard/{id}
Update leaderboard entry.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "score": 150
}
```

---

### DELETE /api/leaderboard/{id}
Delete leaderboard entry.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Entry deleted" }`

---

## 19. Scholarships

### GET /api/scholarships
List all scholarships.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Scholarship ID |
| title | string | Scholarship title |
| description | text | Description |
| requirements | text | Requirements |
| benefits | text | Benefits |
| amount | decimal | Scholarship amount |
| currency | string | Currency code |
| application_deadline | date | Deadline |
| status | string | active, inactive |
| type | object | Scholarship type {id, type_name} |
| is_expired | boolean | Expired status |
| days_until_deadline | integer | Days remaining |
| urgency_level | string | critical, high, medium, low |

---

### GET /api/scholarships/{id}
Get scholarship details.

**Headers:** `Authorization: Bearer {token}`

**Response:** Full scholarship with requirements and benefits.

---

### PUT /api/scholarships/{id}/activate
Activate a scholarship.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Scholarship activated" }`

---

### PUT /api/scholarships/{id}/deactivate
Deactivate a scholarship.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Scholarship deactivated" }`

---

### GET /api/scholarship-types
List scholarship types.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Type ID |
| type_name | string | Type name |
| description | text | Description |
| is_active | boolean | Active status |

---

### GET /api/scholarship-types/{id}
Get scholarship type details.

**Headers:** `Authorization: Bearer {token}`

**Response:** Type with scholarships.

---

### GET /api/scholarship-types/active
Get active scholarship types.

**Headers:** `Authorization: Bearer {token}`

---

### GET /api/scholarship-types/with-scholarships
Get types with their scholarships.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Types with scholarship counts.

---

### GET /api/scholarship-types/search
Search scholarship types.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Query Parameters:**
- `search` (optional): Search term

**Response:** Search results.

---

### GET /api/scholarship-types/statistics
Get scholarship type statistics.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Statistics about types.

---

### GET /api/scholarship-types/dashboard
Get scholarship types dashboard.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Dashboard overview.

---

### GET /api/scholarship-types/status/{status}
Get types by status.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Types filtered by status.

---

### PUT /api/scholarship-types/{id}/activate
Activate a scholarship type.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Type activated" }`

---

### PUT /api/scholarship-types/{id}/deactivate
Deactivate a scholarship type.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Type deactivated" }`

---

### POST /api/scholarship-types
Create scholarship type.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "type_name": "Government",
  "description": "Government funded scholarships"
}
```

---

### PUT /api/scholarship-types/{id}
Update scholarship type.

**Headers:** `Authorization: Bearer {token}` (admin)

---

### DELETE /api/scholarship-types/{id}
Delete scholarship type.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Type deleted" }`

---

### POST /api/scholarships
Create scholarship.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "title": " Merit Scholarship",
  "description": "For high performers",
  "requirements": "GPA 3.5+",
  "benefits": "Full tuition",
  "amount": 50000,
  "type_id": 1,
  "application_deadline": "2024-12-31"
}
```

---

### PUT /api/scholarships/{id}
Update scholarship.

**Headers:** `Authorization: Bearer {token}` (admin)

---

### DELETE /api/scholarships/{id}
Delete scholarship.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Scholarship deleted" }`

---

## 20. Student Preferences

### GET /api/student-exam-preferences
List student exam preferences.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Preference ID |
| student_id | integer | Student ID |
| preferred_difficulty | string | easy, medium, hard |
| preferred_topics | array | Topic IDs |
| preferred_time_limit | integer | Time in minutes |
| notification_settings | object | Notification config |

---

### POST /api/student-exam-preferences
Create exam preferences.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "preferred_difficulty": "medium",
  "preferred_topics": [1, 2, 3],
  "preferred_time_limit": 60
}
```

---

### GET /api/student-exam-preferences/{id}
Get exam preference details.

**Headers:** `Authorization: Bearer {token}`

**Response:** Preference details.

---

### GET /api/student-exam-preferences/student/{studentId}
Get student's exam preferences.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Student preferences.

---

### GET /api/student-exam-preferences/category/{categoryId}
Get preferences by category.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Preferences for category.

---

### GET /api/student-exam-preferences/topic/{topicId}
Get preferences by topic.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Preferences for topic.

---

### GET /api/student-exam-preferences/difficulty/{difficulty}
Get preferences by difficulty.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Preferences filtered by difficulty.

---

### GET /api/student-exam-preferences/exam-type/{examType}
Get preferences by exam type.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Preferences for exam type.

---

### GET /api/student-exam-preferences/amount
Get preferences by time amount.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Preferences grouped by time limit.

---

### GET /api/student-exam-preferences/search
Search student exam preferences.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Query Parameters:**
- `search` (optional): Search term

**Response:** Search results.

---

### GET /api/student-exam-preferences/statistics
Get exam preference statistics.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Statistics.

---

### GET /api/student-exam-preferences/student/{studentId}/summary
Get student exam preference summary.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Summary for student.

---

### GET /api/student-exam-preferences/dashboard
Get exam preferences dashboard.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Dashboard overview.

---

### PUT /api/student-exam-preferences/{id}
Update exam preferences.

**Headers:** `Authorization: Bearer {token}`

---

### DELETE /api/student-exam-preferences/{id}
Delete exam preferences.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Preferences deleted" }`

---

### GET /api/student-scholarship-preferences
List student scholarship preferences.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Preference ID |
| student_id | integer | Student ID |
| scholarship_type_id | integer | Scholarship type |
| preferred_amount | decimal | Amount range |
| education_level | string | bachelor, master, phd |
| field_of_study | string | Study field |

---

### POST /api/student-scholarship-preferences
Create scholarship preferences.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "scholarship_type_id": 1,
  "preferred_amount": 50000,
  "education_level": "bachelor",
  "field_of_study": "Engineering"
}
```

---

### GET /api/student-scholarship-preferences/{id}
Get scholarship preference details.

**Headers:** `Authorization: Bearer {token}`

**Response:** Preference details.

---

### GET /api/student-scholarship-preferences/student/{studentId}
Get student's scholarship preferences.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Student preferences.

---

### GET /api/student-scholarship-preferences/type/{typeId}
Get preferences by scholarship type.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Preferences for type.

---

### GET /api/student-scholarship-preferences/education-level/{level}
Get preferences by education level.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Preferences for level.

---

### GET /api/student-scholarship-preferences/deadline-range/{range}
Get preferences by deadline range.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Preferences grouped by deadline.

---

### GET /api/student-scholarship-preferences/amount
Get preferences by amount.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Preferences grouped by amount.

---

### GET /api/student-scholarship-preferences/search
Search scholarship preferences.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Query Parameters:**
- `search` (optional): Search term

**Response:** Search results.

---

### GET /api/student-scholarship-preferences/statistics
Get scholarship preference statistics.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Statistics.

---

### GET /api/student-scholarship-preferences/student/{studentId}/summary
Get student scholarship preference summary.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Summary for student.

---

### GET /api/student-scholarship-preferences/dashboard
Get scholarship preferences dashboard.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Dashboard overview.

---

### GET /api/student-scholarship-preferences/{id}/matching-scholarships
Get scholarships matching preferences.

**Headers:** `Authorization: Bearer {token}`

**Response:** List of matching scholarships.

---

### PUT /api/student-scholarship-preferences/{id}
Update scholarship preferences.

**Headers:** `Authorization: Bearer {token}`

---

### DELETE /api/student-scholarship-preferences/{id}
Delete scholarship preferences.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Preferences deleted" }`

---

## 21. Student Activity Logs

### GET /api/student-activity-logs
List student activity logs.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Log ID |
| student_id | integer | Student ID |
| activity_type | string | login, exam_start, exam_complete, etc. |
| description | text | Activity description |
| reference_id | integer | Related entity ID |
| created_at | timestamp | Activity timestamp |

---

### GET /api/student-activity-logs/{id}
Get activity log details.

**Headers:** `Authorization: Bearer {token}`

**Response:** Log details.

---

### GET /api/student-activity-logs/student/{studentId}
Get logs for a student.

**Headers:** `Authorization: Bearer {token}`

**Response:** All logs for student.

---

### GET /api/student-activity-logs/type/{type}
Get logs by activity type.

**Headers:** `Authorization: Bearer {token}`

**Response:** Logs filtered by type.

---

### GET /api/student-activity-logs/date-range
Get logs by date range.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Query Parameters:**
- `start_date` (required): Start date
- `end_date` (required): End date

**Response:** Logs in date range.

---

### GET /api/student-activity-logs/recent
Get recent activity logs.

**Headers:** `Authorization: Bearer {token}`

**Response:** Recent activities.

---

### GET /api/student-activity-logs/session/{sessionId}
Get logs by session.

**Headers:** `Authorization: Bearer {token}`

**Response:** Activities in session.

---

### GET /api/student-activity-logs/search
Search activity logs.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Query Parameters:**
- `search` (optional): Search term

**Response:** Search results.

---

### GET /api/student-activity-logs/statistics
Get activity log statistics.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Statistics.

---

### GET /api/student-activity-logs/student/{studentId}/summary
Get student activity summary.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Summary for student.

---

### GET /api/student-activity-logs/dashboard
Get activity logs dashboard.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** Dashboard overview.

---

### POST /api/student-activity-logs
Create activity log.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "activity_type": "exam_start",
  "description": "Started Math Exam",
  "reference_id": 1
}
```

---

### POST /api/activities/log
Log an activity.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "activity_type": "login",
  "description": "User logged in"
}
```

**Response:** Created log.

---

### GET /api/activities/recent
Get recent activities.

**Headers:** `Authorization: Bearer {token}`

**Response:** Recent activity list.

---

### GET /api/activities/student/{studentId}
Get student activities.

**Headers:** `Authorization: Bearer {token}`

**Response:** Student activities.

---

### GET /api/activities/type/{type}
Get activities by type.

**Headers:** `Authorization: Bearer {token}`

**Response:** Activities filtered by type.

---

### DELETE /api/student-activity-logs/{id}
Delete activity log.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Log deleted" }`

---

## 22. Feedback

### GET /api/feedback
List all feedback.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Feedback ID |
| user_id | integer | User ID |
| exam_id | integer | Exam ID (optional) |
| question_id | integer | Question ID (optional) |
| rating | integer | Rating 1-5 |
| comment | text | Feedback comment |
| status | string | pending, reviewed, resolved |
| created_at | timestamp | Creation date |

---

### GET /api/feedback/{id}
Get feedback details.

**Headers:** `Authorization: Bearer {token}`

**Response:** Feedback details.

---

### POST /api/feedback
Submit feedback.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "exam_id": 1,
  "rating": 5,
  "comment": "Great exam!"
}
```

---

### GET /api/feedback/user/{userId}
Get feedback by user.

**Headers:** `Authorization: Bearer {token}`

**Response:** User's feedback.

---

### GET /api/feedback/exam/{examId}
Get feedback for an exam.

**Headers:** `Authorization: Bearer {token}`

**Response:** Exam feedback.

---

### GET /api/feedback/question/{questionId}
Get feedback for a question.

**Headers:** `Authorization: Bearer {token}`

**Response:** Question feedback.

---

### PUT /api/feedback/{id}
Update feedback.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "comment": "Updated comment"
}
```

---

### PUT /api/feedback/{id}/status
Update feedback status.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "status": "resolved"
}
```

**Response:** `{ "message": "Status updated" }`

---

### DELETE /api/feedback/{id}
Delete feedback.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Feedback deleted" }`

---

## 23. Blog Posts

### GET /api/posts
List all blog posts.

**Headers:** `Authorization: Bearer {token}`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Post ID |
| title | string | Post title |
| slug | string | URL slug |
| excerpt | string | Short excerpt |
| content | text | Full content |
| featured_image | string | Image URL |
| status | string | draft, published |
| is_featured | boolean | Featured status |
| published_at | timestamp | Publish date |
| author | object | Author {id, name} |
| categories | array | Category objects |
| tags | array | Tag objects |
| likes_count | integer | Like count |
| comments_count | integer | Comment count |

---

### GET /api/posts/featured
Get featured posts.

**Response:** List of featured posts.

---

### GET /api/posts/{slug}
Get post by slug.

**Response:** Post details.

---

### GET /api/posts/{slug}/related
Get related posts.

**Response:** Related posts based on categories/tags.

---

### POST /api/posts
Create a new post.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Request Body:**
```json
{
  "title": "My Post",
  "content": "Post content...",
  "status": "published",
  "category_ids": [1, 2]
}
```

---

### PUT /api/posts/{id}
Update a post.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Request Body:**
```json
{
  "title": "Updated Title",
  "content": "Updated content..."
}
```

---

### DELETE /api/posts/{id}
Delete a post.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** `{ "message": "Post deleted" }`

---

### POST /api/posts/{postId}/like
Toggle like on a post.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Like toggled", "is_liked": true/false }`

---

### GET /api/posts/{postId}/like/check
Check if user liked a post.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "is_liked": true/false }`

---

### GET /api/posts/{postId}/likes
Get likes for a post.

**Headers:** `Authorization: Bearer {token}`

**Response:** List of users who liked.

---

## 24. Blog Categories & Tags

### GET /api/categories
List all blog categories.

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Category ID |
| name | string | Category name |
| slug | string | URL slug |
| description | text | Description |
| posts_count | integer | Number of posts |
| created_at | timestamp | Creation date |

---

### GET /api/categories/{slug}
Get category by slug.

**Response:** Category with posts.

---

### POST /api/categories
Create a category.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Request Body:**
```json
{
  "name": "Technology",
  "description": "Tech related posts"
}
```

---

### PUT /api/categories/{id}
Update a category.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

---

### DELETE /api/categories/{id}
Delete a category.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** `{ "message": "Category deleted" }`

---

### GET /api/tags
List all blog tags.

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Tag ID |
| name | string | Tag name |
| slug | string | URL slug |
| posts_count | integer | Number of posts |

---

### GET /api/tags/{slug}
Get tag by slug.

**Response:** Tag with posts.

---

### POST /api/tags
Create a tag.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Request Body:**
```json
{
  "name": "Tutorial"
}
```

---

### PUT /api/tags/{id}
Update a tag.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

---

### DELETE /api/tags/{id}
Delete a tag.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** `{ "message": "Tag deleted" }`

---

## 25. Post Comments & Likes

### GET /api/posts/{postId}/comments
Get comments for a post.

**Response:** List of comments.

---

### POST /api/posts/{postId}/comments
Add a comment to a post.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "content": "Great article!"
}
```

**Response:** Created comment.

---

### PUT /api/comments/{id}
Update a comment.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "content": "Updated comment"
}
```

---

### DELETE /api/comments/{id}
Delete a comment.

**Headers:** `Authorization: Bearer {token}`

**Response:** `{ "message": "Comment deleted" }`

---

## 26. Post Media

### GET /api/posts/{postId}/media
Get media for a post.

**Response:** List of media items.

---

### POST /api/posts/{postId}/media
Upload media for a post.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Request Body:**
```json
{
  "media_type": "image",
  "url": "https://example.com/image.jpg"
}
```

**Response:** Created media.

---

### PUT /api/post-media/{id}
Update post media.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Request Body:**
```json
{
  "url": "https://example.com/new-image.jpg"
}
```

---

### DELETE /api/post-media/{id}
Delete post media.

**Headers:** `Authorization: Bearer {token}` (admin/encoder)

**Response:** `{ "message": "Media deleted" }`

---

## 27. Payments

### POST /api/payments/initialize
Initialize a payment.

**Headers:** `Authorization: Bearer {token}`

**Request Body:**
```json
{
  "amount": 1000,
  "currency": "ETB",
  "email": "user@example.com",
  "callback_url": "https://example.com/callback"
}
```

**Response:** Payment initialization with checkout URL.

---

## 28. Features

### GET /api/admin/feature-settings
List all feature settings.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Feature ID |
| feature_name | string | Feature identifier |
| display_name | string | Display name |
| description | string | Description |
| is_active | boolean | Active status |
| is_free | boolean | Free tier |
| created_at | timestamp | Creation date |

---

### POST /api/admin/feature-settings
Create feature setting.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "feature_name": "premium_exams",
  "display_name": "Premium Exams",
  "description": "Access to premium exams",
  "is_active": true,
  "is_free": false
}
```

---

### PUT /api/admin/feature-settings/{id}
Update feature setting.

**Headers:** `Authorization: Bearer {token}` (admin)

---

### DELETE /api/admin/feature-settings/{id}
Delete feature setting.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Feature deleted" }`

---

### POST /api/admin/feature-settings/{id}/toggle
Toggle feature active status.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Feature toggled" }`

---

### POST /api/admin/feature-settings/{id}/set-premium
Set feature as premium.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Feature set to premium" }`

---

### POST /api/admin/feature-settings/{id}/set-free
Set feature as free.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Feature set to free" }`

---

### POST /api/admin/feature-settings/seed-defaults
Seed default feature settings.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Default features seeded" }`

---

## 29. Telegram Campaigns

### GET /api/telegram-campaigns
List all Telegram campaigns.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Campaign ID |
| title | string | Campaign title |
| message | text | Message content |
| campaign_type | string | promotional, notification |
| target_audience | string | Target audience |
| status | string | draft, scheduled, sent |
| scheduled_at | timestamp | Scheduled time |
| sent_at | timestamp | Sent time |
| recipient_count | integer | Recipients count |
| created_by | integer | Creator user ID |

---

### GET /api/telegram-campaigns/{id}
Get campaign details.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Campaign with statistics.

---

### POST /api/telegram-campaigns
Create Telegram campaign.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "title": "New Campaign",
  "message": "Your message here",
  "campaign_type": "promotional",
  "target_audience": "all_students"
}
```

---

### PUT /api/telegram-campaigns/{id}
Update campaign.

**Headers:** `Authorization: Bearer {token}` (admin)

---

### DELETE /api/telegram-campaigns/{id}
Delete campaign.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Campaign deleted" }`

---

### GET /api/telegram-campaigns/type/{campaignType}
Get campaigns by type.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Campaigns filtered by type.

---

### GET /api/telegram-campaigns/audience/{targetAudience}
Get campaigns by audience.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Campaigns for audience.

---

### GET /api/telegram-campaigns/active
Get active campaigns.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Currently active campaigns.

---

### GET /api/telegram-campaigns/scheduled
Get scheduled campaigns.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Scheduled campaigns.

---

### GET /api/telegram-campaigns/sent
Get sent campaigns.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Sent campaigns.

---

### GET /api/telegram-campaigns/creator/{creatorId}
Get campaigns by creator.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Campaigns created by user.

---

### GET /api/telegram-campaigns/search
Search campaigns.

**Headers:** `Authorization: Bearer {token}` (admin)

**Query Parameters:**
- `search` (optional): Search term

**Response:** Search results.

---

### GET /api/telegram-campaigns/statistics
Get campaign statistics.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Statistics.

---

### GET /api/telegram-campaigns/dashboard
Get campaign dashboard.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Dashboard overview.

---

### POST /api/telegram-campaigns/{id}/send
Send campaign immediately.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Campaign sent" }`

---

### POST /api/telegram-campaigns/{id}/schedule
Schedule campaign.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "scheduled_at": "2024-01-15 10:00:00"
}
```

**Response:** `{ "message": "Campaign scheduled" }`

---

### POST /api/telegram-campaigns/{id}/cancel
Cancel campaign.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Campaign cancelled" }`

---

### POST /api/telegram-campaigns/{id}/duplicate
Duplicate campaign.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Created duplicate campaign.

---

## 30. Telegram Scholarship Notifications

### GET /api/telegram-scholarship-notifications
List scholarship notifications.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Notification ID |
| scholarship_id | integer | Related scholarship |
| message | text | Notification message |
| priority | string | high, medium, low |
| notification_type | string | reminder, new, deadline |
| status | string | pending, sent, failed |
| scheduled_at | timestamp | Scheduled time |
| sent_at | timestamp | Sent time |

---

### GET /api/telegram-scholarship-notifications/{notification}
Get notification details.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Notification details.

---

### POST /api/telegram-scholarship-notifications
Create notification.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "scholarship_id": 1,
  "message": "New scholarship available!",
  "priority": "high",
  "notification_type": "new"
}
```

---

### PUT /api/telegram-scholarship-notifications/{notification}
Update notification.

**Headers:** `Authorization: Bearer {token}` (admin)

---

### DELETE /api/telegram-scholarship-notifications/{notification}
Delete notification.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Notification deleted" }`

---

### GET /api/telegram-scholarship-notifications/scholarship/{scholarshipId}
Get notifications for scholarship.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Notifications for scholarship.

---

### GET /api/telegram-scholarship-notifications/type/{typeId}
Get notifications by type.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Notifications filtered.

---

### GET /api/telegram-scholarship-notifications/notification-type/{type}
Get by notification type.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** By type.

---

### GET /api/telegram-scholarship-notifications/priority/{priority}
Get by priority.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** By priority.

---

### GET /api/telegram-scholarship-notifications/sent
Get sent notifications.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Sent notifications.

---

### GET /api/telegram-scholarship-notifications/scheduled
Get scheduled notifications.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Scheduled notifications.

---

### GET /api/telegram-scholarship-notifications/failed
Get failed notifications.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Failed notifications.

---

### GET /api/telegram-scholarship-notifications/sender/{senderId}
Get by sender.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** By sender.

---

### GET /api/telegram-scholarship-notifications/search
Search notifications.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Search results.

---

### GET /api/telegram-scholarship-notifications/statistics
Get statistics.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Statistics.

---

### GET /api/telegram-scholarship-notifications/dashboard
Get dashboard.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Dashboard.

---

### POST /api/telegram-scholarship-notifications/{notification}/send
Send notification now.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Notification sent" }`

---

### POST /api/telegram-scholarship-notifications/{notification}/schedule
Schedule notification.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "scheduled_at": "2024-01-15 10:00:00"
}
```

**Response:** `{ "message": "Notification scheduled" }`

---

### POST /api/telegram-scholarship-notifications/{notification}/cancel
Cancel notification.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Notification cancelled" }`

---

### POST /api/telegram-scholarship-notifications/{notification}/resend
Resend failed notification.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Notification resent" }`

---

### POST /api/telegram-scholarship-notifications/{notification}/duplicate
Duplicate notification.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** Created duplicate.

---

## 31. Ads

### GET /api/ads
List all ads.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Ad ID |
| title | string | Ad title |
| image_url | string | Image URL |
| link_url | string | Link URL |
| is_active | boolean | Active status |
| position | string | Position |

---

### POST /api/ads
Create ad.

**Headers:** `Authorization: Bearer {token}` (admin)

**Request Body:**
```json
{
  "title": "Banner Ad",
  "image_url": "https://example.com/ad.jpg",
  "link_url": "https://example.com",
  "position": "header"
}
```

---

### PUT /api/ads/{id}
Update ad.

**Headers:** `Authorization: Bearer {token}` (admin)

---

### DELETE /api/ads/{id}
Delete ad.

**Headers:** `Authorization: Bearer {token}` (admin)

**Response:** `{ "message": "Ad deleted" }`

---

## 32. Admin Panel

### GET /api/admin/dashboard
Get admin dashboard overview.

**Headers:** `Authorization: Bearer {token} (admin only)`

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| total_users | integer | Total users |
| total_questions | integer | Total questions |
| total_exams | integer | Total exams |
| total_categories | integer | Total categories |
| active_students | integer | Active students |
| pending_questions | integer | Questions awaiting approval |
| total_exam_attempts | integer | Total attempts |
| completed_attempts | integer | Completed attempts |

---

### GET /api/admin/stats
Get admin dashboard statistics with percentage change vs last month.

**Headers:** `Authorization: Bearer {token} (admin only)**

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| success | boolean | Request success status |
| data.total_users | object | User statistics {count, percentage, vs_last_month} |
| data.total_questions | object | Question statistics |
| data.active_exams | object | Active exam statistics |
| data.scholarships | object | Active scholarship statistics |

---

### GET /api/users
List all users (paginated).

**Headers:** `Authorization: Bearer {token} (admin only)**

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | User ID |
| name | string | User name |
| email | string | User email |
| role | string | admin, encoder, student |
| telegram_username | string | Telegram username |
| created_at | timestamp | Account creation |
| questions_count | integer | Questions created |
| exams_count | integer | Exams created |
| attempts_count | integer | Exam attempts |

---

### POST /api/users
Create a new user.

**Headers:** `Authorization: Bearer {token} (admin only)**

**Request Body:**
```json
{
  "name": "New User",
  "email": "newuser@example.com",
  "password": "password123",
  "role": "student"
}
```

---

### GET /api/users/{id}
Get user details.

**Headers:** `Authorization: Bearer {token} (admin only)**

**Response:** User with relationships.

---

### PUT /api/users/{id}
Update user.

**Headers:** `Authorization: Bearer {token} (admin only)**

---

### DELETE /api/users/{id}
Delete user.

**Headers:** `Authorization: Bearer {token} (admin only)**

**Response:** `{ "message": "User deleted" }`

---

### GET /api/admin/showcased-students
Get showcased students.

**Headers:** `Authorization: Bearer {token} (admin only)**

**Response:** List of showcased students.

---

### POST /api/admin/showcased-students
Create showcased student.

**Headers:** `Authorization: Bearer {token} (admin only)**

**Request Body:**
```json
{
  "student_id": 1,
  "showcase_title": "Top Performer",
  "description": "Excellent in Mathematics"
}
```

---

### PUT /api/admin/showcased-students/{id}
Update showcased student.

**Headers:** `Authorization: Bearer {token} (admin only)**

---

### DELETE /api/admin/showcased-students/{id}
Delete showcased student.

**Headers:** `Authorization: Bearer {token} (admin only)`

**Response:** `{ "message": "Showcase deleted" }`

---

### GET /api/admin/payment-settings
Get payment settings.

**Headers:** `Authorization: Bearer {token} (admin only)**

**Response Columns:**
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Setting ID |
| key | string | Setting key |
| value | string | Setting value |
| description | string | Description |

---

### POST /api/admin/payment-settings
Create payment setting.

**Headers:** `Authorization: Bearer {token} (admin only)**

**Request Body:**
```json
{
  "key": "chapa_secret_key",
  "value": "secret_key_here",
  "description": "Chapa secret key"
}
```

---

### PUT /api/admin/payment-settings/{id}
Update payment setting.

**Headers:** `Authorization: Bearer {token} (admin only)**

---

### DELETE /api/admin/payment-settings/{id}
Delete payment setting.

**Headers:** `Authorization: Bearer {token} (admin only)**

**Response:** `{ "message": "Setting deleted" }`

---

### GET /api/reports/performance
Get performance reports.

**Headers:** `Authorization: Bearer {token} (admin/student)**

**Response:** Performance analytics data.

---

### GET /api/content/questions
Get all questions for content management.

**Headers:** `Authorization: Bearer {token} (admin/encoder)`

**Response:** Questions list with relationships.

---

### GET /api/content/question-options
Get all question options for content management.

**Headers:** `Authorization: Bearer {token} (admin/encoder)**

**Response:** Options list.

---

### GET /api/content/exams
Get all exams for content management.

**Headers:** `Authorization: Bearer {token} (admin/encoder)**

**Response:** Exams list.

---

### GET /api/content/exam-questions
Get all exam questions for content management.

**Headers:** `Authorization: Bearer {token} (admin/encoder)**

**Response:** Exam questions list.

---

### GET /api/content/daily-quizzes
Get all daily quizzes for content management.

**Headers:** `Authorization: Bearer {token} (admin/encoder)**

**Response:** Quizzes list.

---

### GET /api/content/daily-quiz-questions
Get all daily quiz questions for content management.

**Headers:** `Authorization: Bearer {token} (admin/encoder)**

**Response:** Quiz questions list.

---

## Authentication Example

```bash
# Login to get token
curl -X POST https://ofijan.barakaagroplc.com/api/login \
  -H "Content-Type: application/json" \
  -H "Accept: application/json" \
  -d '{"email":"user@example.com","password":"password"}'

# Response:
# {
#   "token": "1|abc123...",
#   "token_type": "Bearer"
# }

# Use token in requests
curl -X GET https://ofijan.barakaagroplc.com/api/profile \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Accept: application/json"
```

---

## Query Parameters Reference

### Pagination
All list endpoints support pagination:
```
?page=1&per_page=15
```

### Include Relationships
Many endpoints support the `include` parameter to eager load relationships:
```
?include=category,creator,examQuestions
```

### Filtering
Common filter parameters:
```
?status=active
?approved=true
?topic_id=1
?search=keyword
```

### Sorting
```
?sort_by=created_at&sort_order=desc
```

---

## Error Responses

| Status Code | Description | Response Body |
|-------------|-------------|---------------|
| 400 | Bad Request | `{ "message": "Validation error", "errors": {...} }` |
| 401 | Unauthorized | `{ "message": "Unauthenticated" }` |
| 403 | Forbidden | `{ "message": "This action is unauthorized" }` |
| 404 | Not Found | `{ "message": "Resource not found" }` |
| 422 | Validation Error | `{ "message": "The given data was invalid", "errors": {...} }` |
| 500 | Server Error | `{ "message": "Server error" }` |

---

## Role-Based Access

| Role | Access Level |
|------|--------------|
| admin | Full access to all endpoints |
| encoder | Create/manage questions, exams, content |
| student | Take exams, view own progress |

---

*Last Updated: March 2026*
*API Version: v1*
*Domain: ofijan.barakaagroplc.com*
d po