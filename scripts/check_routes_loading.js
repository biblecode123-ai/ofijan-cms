const fs = require('fs');
const path = require('path');
const backendDir = 'c:\\Users\\PC\\Documents\\ofijan-backend';

function searchInDir(dir, pattern) {
  const files = fs.readdirSync(dir, { withFileTypes: true });
  for (const f of files) {
    const full = path.join(dir, f.name);
    if (f.isDirectory()) {
      searchInDir(full, pattern);
    } else if (f.name.endsWith('.php')) {
      const content = fs.readFileSync(full, 'utf8');
      if (content.includes(pattern)) {
        console.log(`Found "${pattern}" in ${full}`);
      }
    }
  }
}

searchInDir(path.join(backendDir, 'routes'), 'exam-management');
searchInDir(path.join(backendDir, 'routes'), 'ExamImportExportController');
searchInDir(path.join(backendDir, 'routes'), 'create-json');
searchInDir(path.join(backendDir, 'routes'), 'create-new');

console.log('\n--- Checking routes/api/v1.php ---');
const v1Content = fs.readFileSync(path.join(backendDir, 'routes/api/v1.php'), 'utf8');
console.log('v1 includes:');
v1Content.split('\n').filter(l => l.includes('require') || l.includes('include') || l.includes('Route::')).slice(0, 30).forEach(l => console.log(l));
