# Question Topic Analytics Feature

## Overview
This feature provides comprehensive analytics for questions grouped by topics, allowing administrators to understand question distribution, identify popular topics, and create targeted exams from specific topics.

## Features

### 1. Topic Analytics Dashboard
- **Top Popular Topics**: Displays topics ranked by popularity score
- **Visual Charts**: Bar chart and pie chart for question distribution
- **Topic Metrics**: Question count, popularity score, exam usage, recent activity
- **Filtering Options**: Adjustable limit and include inactive topics option

### 2. Topic Questions Viewer
- **Detailed Questions**: View all questions for a selected topic
- **Pagination**: Navigate through large sets of questions
- **Sorting Options**: Sort by date, points, question text
- **Question Details**: Full question text with metadata

### 3. Exam Creation from Topics
- **One-Click Exam Creation**: Create exams directly from topic questions
- **Flexible Configuration**: Choose exam type, duration, points per question
- **Question Selection**: Use all questions or specify count with randomization
- **Category Assignment**: Assign exams to specific categories

## API Endpoints

### Backend (Laravel)
```php
// Get questions grouped by topic with analytics
GET /api/admin/questions/by-topic-analytics
Parameters: limit, include_inactive

// Get questions for a specific topic
GET /api/admin/questions/topic/{topicId}
Parameters: page, per_page, include_unapproved, sort_by, sort_order

// Create exam from topic
POST /api/admin/topics/{topicId}/create-exam
Body: exam_title, category_id, exam_type, total_time, points_per_question, use_all_questions, question_count, randomize_questions, is_active
```

### Frontend (Next.js)
```typescript
// API methods added to questionApi
questionApi.getQuestionsByTopicAnalytics(limit, includeInactive)
questionApi.getTopicQuestions(topicId, page, perPage, includeUnapproved, sortBy, sortOrder)
questionApi.createExamFromTopic(topicId, examData)
```

## Frontend Components

### QuestionTopicAnalytics Component
- **Location**: `/src/components/admin/question-topic-analytics.tsx`
- **Features**: Charts, topic list, dialogs, exam creation
- **Dependencies**: Recharts, Radix UI components, Lucide icons

### Page Route
- **URL**: `/admin/questions/analytics`
- **Component**: `QuestionTopicAnalytics`
- **Navigation**: Added to admin sidebar under Content Management

## Popularity Score Calculation

The popularity score is calculated using multiple factors:

```javascript
Base Score: question_count × 10
Exam Usage: exam_usage_count × 5
Tags: tag_count × 2
Learning Objectives: learning_objectives_count × 3
Recent Activity: recent_questions_30_days × 15
```

## Installation & Setup

### 1. Backend Setup
The backend endpoints are already implemented in the `QuestionController.php`:
- `getQuestionsByTopicAnalytics()`
- `getTopicQuestions()`
- `createExamFromTopic()`

### 2. Frontend Setup
Install the required dependency:
```bash
npm install @radix-ui/react-checkbox
```

### 3. Navigation
The feature is added to the admin sidebar:
```
Content Management
├── Topics
└── Questions
    ├── Browse Questions
    ├── Create Question
    └── Topic Analytics ← New Feature
```

## Usage

### 1. Access the Analytics
1. Navigate to `/admin/questions/analytics`
2. View the dashboard with top topics and charts
3. Adjust filters as needed (limit, include inactive)

### 2. View Topic Questions
1. Click on any topic in the list
2. View all questions for that topic
3. Navigate through pages using pagination
4. Sort questions by different criteria

### 3. Create Exam from Topic
1. Select a topic and click "Create Exam from Topic"
2. Configure exam settings:
   - Exam title (auto-populated from topic name)
   - Exam category
   - Exam type (practice, test, gaming, study)
   - Duration in minutes
   - Points per question
   - Question selection options
3. Click "Create Exam" to generate the exam

## Data Models

### TopicAnalytics
```typescript
interface TopicAnalytics {
  id: number;
  topic_name: string;
  question_count: number;
  popularity_score: number;
  category?: { id: number; category_name: string };
  tags: string[];
  learning_objectives_count: number;
  recent_activity: number;
  exam_usage_count: number;
  created_at: string;
  updated_at: string;
}
```

### ExamCreationData
```typescript
interface ExamCreationData {
  exam_title: string;
  category_id: number;
  exam_type: "practice" | "test" | "gaming" | "study";
  total_time: number;
  points_per_question?: number;
  use_all_questions?: boolean;
  question_count?: number;
  randomize_questions?: boolean;
  is_active?: boolean;
}
```

## Testing

### Backend Testing
```bash
# Test analytics endpoint
curl -X GET "http://localhost:8000/api/admin/questions/by-topic-analytics?limit=5"

# Test topic questions endpoint
curl -X GET "http://localhost:8000/api/admin/questions/topic/1?page=1&per_page=20"
```

### Frontend Testing
Use the browser console with the test script:
```javascript
// Load the test script and run
testQuestionAnalyticsAPI()
```

## Troubleshooting

### Common Issues

1. **API Not Found**
   - Ensure backend is running on port 8000
   - Check route cache: `php artisan route:clear`
   - Verify admin authentication

2. **Missing Data**
   - Check if topics have questions: `php artisan tinker`
   - Verify questions are approved: `Question::where('approved', true)->count()`

3. **Chart Not Rendering**
   - Ensure Recharts is installed: `npm install recharts`
   - Check data format in API response

4. **Dialog Not Opening**
   - Verify Radix UI dependencies are installed
   - Check console for JavaScript errors

### Debug Mode
Add debug logging to the API:
```typescript
// In api.ts
console.log("API Request:", endpoint, options);
console.log("API Response:", data);
```

## Future Enhancements

1. **Advanced Filtering**: Filter by date range, category, question type
2. **Export Functionality**: Export analytics data to CSV/PDF
3. **Real-time Updates**: WebSocket integration for live data
4. **Comparison Tools**: Compare topics side by side
5. **Trend Analysis**: Historical data and trend visualization

## Dependencies

### Backend
- Laravel Framework
- Question and Topic models
- Exam and ExamCategory models

### Frontend
- Next.js 14
- React 18
- TypeScript
- Recharts (charts)
- Radix UI (components)
- Lucide React (icons)
- Tailwind CSS (styling)

## File Structure

```
Backend:
├── app/Http/Controllers/QuestionController.php
└── routes/api.php

Frontend:
├── src/
│   ├── app/(cms)/admin/questions/analytics/page.tsx
│   ├── components/admin/question-topic-analytics.tsx
│   ├── components/ui/checkbox.tsx
│   ├── lib/api.ts (updated)
│   └── components/layout/sidebar-config.ts (updated)
```

## Support

For issues or questions:
1. Check the browser console for errors
2. Verify backend API endpoints are accessible
3. Ensure all dependencies are installed
4. Test with the provided test script
