const fs = require('fs');
const backendDir = 'c:\\Users\\PC\\Documents\\ofijan-backend';
const examRoutes = fs.readFileSync(backendDir + '\\routes\\api\\v1\\exam.php', 'utf8');

console.log('--- Lines matching ExamImport or create in routes/api/v1/exam.php ---');
examRoutes.split('\n').forEach((line, idx) => {
  if (line.includes('ExamImport') || line.includes('create-') || line.includes('json') || line.includes('import')) {
    console.log(`${idx + 1}: ${line}`);
  }
});
