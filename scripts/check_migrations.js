const fs = require('fs');
const path = require('path');
const backendDir = 'c:\\Users\\PC\\Documents\\ofijan-backend';
const migDir = path.join(backendDir, 'database/migrations');

const files = fs.readdirSync(migDir);
files.filter(f => f.includes('question') || f.includes('exam')).forEach(f => {
  const content = fs.readFileSync(path.join(migDir, f), 'utf8');
  if (content.includes('exam_questions') || content.includes('create_questions_table')) {
    console.log(`\n=== ${f} ===`);
    content.split('\n').forEach(line => {
      if (line.includes('Schema::') || line.includes('$table->') || line.includes('exam_questions') || line.includes('unique')) {
        console.log('  ' + line.trim());
      }
    });
  }
});
