const fs = require('fs');
const backendDir = 'c:\\Users\\PC\\Documents\\ofijan-backend';
try {
  const c = fs.readFileSync(backendDir + '\\app\\Http\\Controllers\\ExamQuestionController.php', 'utf8');
  console.log(c.substring(0, 2000));
} catch (e) {
  console.log('Error reading ExamQuestionController:', e.message);
}
