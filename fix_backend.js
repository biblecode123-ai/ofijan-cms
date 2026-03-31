const fs = require('fs');
const path = require('path');

const backendDir = path.join(__dirname, '..', 'ofijan-backend');

// 1. Fix Topic.php
const topicPath = path.join(backendDir, 'app', 'Models', 'Topic.php');
let topicContent = fs.readFileSync(topicPath, 'utf8');
topicContent = topicContent.replace(/public function category\(\)[\s\S]*?\{[\s\S]*?\}/, '// public function category() { \n    //   return $this->belongsTo(ExamCategory::class, \'category_id\');\n    // }');
fs.writeFileSync(topicPath, topicContent);
console.log('Fixed Topic.php');

// 2. Fix QuestionController.php
const qcPath = path.join(backendDir, 'app', 'Http', 'Controllers', 'QuestionController.php');
let qcContent = fs.readFileSync(qcPath, 'utf8');

// Inside getQuestionsByTopicAnalytics
qcContent = qcContent.replace(/->with\(\['category', 'questions' =>/g, "->with(['questions' =>");
qcContent = qcContent.replace(/'category' => \$topic->category \? \[[\s\S]*?\] : null,/g, "'category' => null,");

// Inside getTopicQuestions
qcContent = qcContent.replace(/->with\(\['options', 'createdBy', 'topic'\]\)/g, "->with(['options', 'createdBy', 'topic'])");

fs.writeFileSync(qcPath, qcContent);
console.log('Fixed QuestionController.php');

// 3. Update TopicSeeder.php to seed dummy questions for the Most Popular tab to test
const seederPath = path.join(backendDir, 'database', 'seeders', 'TopicSeeder.php');
let seederContent = fs.readFileSync(seederPath, 'utf8');

if (!seederContent.includes('App\\Models\\Question')) {
    seederContent = seederContent.replace(/use App\\Models\\Topic;/, "use App\\Models\\Topic;\nuse App\\Models\\Question;");
}

let seedLogic = `
        foreach ($topics as $topicData) {
            $topic = Topic::firstOrCreate(
                ['topic_name' => $topicData['topic_name']],
                $topicData
            );
            
            // Seed a few demo questions so the API aggregates >0 counts
            if ($topic->questions()->count() === 0) {
                for ($i = 1; $i <= 5; $i++) {
                    Question::create([
                        'topic_id' => $topic->id,
                        'question_text' => 'Demo question ' . $i . ' for ' . $topic->topic_name,
                        'question_type' => 'multiple_choice',
                        'approved' => true,
                        'points' => 1
                    ]);
                }
            }
        }
`;

seederContent = seederContent.replace(/foreach \(\$topics as \$topic\) \{[\s\S]*?\}/, seedLogic);
fs.writeFileSync(seederPath, seederContent);
console.log('Fixed TopicSeeder.php');
