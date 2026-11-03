const fs = require('fs');
const backendDir = 'c:\\Users\\PC\\Documents\\ofijan-backend';
try {
  const c = fs.readFileSync(backendDir + '\\app\\Http\\Controllers\\Api\\V1\\Exam\\ExamImportController.php', 'utf8');
  console.log(c.substring(0, 1500));
} catch (e) {
  console.log('Error reading ExamImportController:', e.message);
}
