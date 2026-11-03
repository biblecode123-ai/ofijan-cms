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

console.log('--- routes/api.php ---');
console.log(readFile('routes\\api.php').substring(0, 1000));

console.log('--- routes/api/v1.php ---');
console.log(readFile('routes\\api\\v1.php').substring(0, 1000));

console.log('--- routes in routes/api/v1/ ---');
try {
  const v1Files = fs.readdirSync(path.join(backendDir, 'routes\\api\\v1'));
  console.log('v1 files:', v1Files);
  for (const f of v1Files) {
    const c = readFile(path.join('routes\\api\\v1', f));
    if (c.includes('create-json') || c.includes('create-new') || c.includes('ExamImportExportController') || c.includes('import')) {
      console.log(`Found in routes/api/v1/${f}:`);
      console.log(c);
    }
  }
} catch (e) {
  console.log('v1 dir err:', e.message);
}

console.log('--- Question.php fillable ---');
const qContent = readFile('app\\Models\\Question.php');
const fillableMatch = qContent.match(/protected\s+\$fillable\s*=\s*\[[\s\S]*?\];/);
console.log(fillableMatch ? fillableMatch[0] : 'no fillable found');

console.log('--- ExamController.php getWithQuestions ---');
const ecContent = readFile('app\\Http\\Controllers\\ExamController.php');
const gwq = ecContent.match(/function\s+getWithQuestions[\s\S]*?return\s+response[\s\S]*?;/);
console.log(gwq ? gwq[0].substring(0, 1500) : 'not found');
