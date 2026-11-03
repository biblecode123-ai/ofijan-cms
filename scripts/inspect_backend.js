const fs = require('fs');
const path = require('path');

const backendDir = 'c:\\Users\\PC\\Documents\\ofijan-backend';

function readFile(relPath) {
  try {
    return fs.readFileSync(path.join(backendDir, relPath), 'utf8');
  } catch (e) {
    return 'ERROR: ' + e.message;
  }
}

console.log('--- Question.php fillable & relations ---');
const questionPhp = readFile('app\\Models\\Question.php');
console.log(questionPhp.substring(0, 1500));

console.log('\n--- Exam.php questions relation ---');
const examPhp = readFile('app\\Models\\Exam.php');
const qRelMatch = examPhp.match(/public function questions[\s\S]*?\{[\s\S]*?\}/);
console.log(qRelMatch ? qRelMatch[0] : 'not found');

console.log('\n--- ExamController.php questions count query ---');
const examController = readFile('app\\Http\\Controllers\\ExamController.php');
const countMatches = examController.match(/function\s+(?:index|show|getWithQuestions)[\s\S]*?\{[\s\S]*?\}/g);
if (countMatches) {
  countMatches.forEach(m => console.log(m.substring(0, 500) + '\n---'));
} else {
  console.log('No matches');
}

console.log('\n--- routes/api.php or routes/api/v1 ---');
try {
  const routesDir = path.join(backendDir, 'routes');
  console.log('Routes files:', fs.readdirSync(routesDir));
  if (fs.existsSync(path.join(routesDir, 'api'))) {
    console.log('Routes/api files:', fs.readdirSync(path.join(routesDir, 'api')));
  }
} catch (e) {
  console.log('Routes err:', e.message);
}
