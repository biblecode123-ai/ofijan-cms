const fs = require('fs');
const c = fs.readFileSync('c:\\Users\\PC\\Documents\\ofijan-backend\\routes\\api\\v1.php', 'utf8');
const lines = c.split('\n');
lines.forEach((l, i) => {
  if (l.includes('exam-management') || l.includes('exam.php')) {
    console.log(`${i+1}: ${l}`);
  }
});
