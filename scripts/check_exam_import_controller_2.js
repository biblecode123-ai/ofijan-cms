const fs = require('fs');
const backendDir = 'c:\\Users\\PC\\Documents\\ofijan-backend';
const c = fs.readFileSync(backendDir + '\\app\\Http\\Controllers\\Api\\V1\\Exam\\ExamImportController.php', 'utf8');
console.log(c.substring(1200, 3000));
