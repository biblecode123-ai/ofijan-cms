const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, 'src', 'app', '(cms)', 'admin', 'analytics', 'page.tsx');
const content = fs.readFileSync(file, 'utf8');

const lines = content.split(/\r?\n/);
let newLines = [];
let inConflict = false;
let keepLine = true;

for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('<<<<<<< HEAD')) {
        inConflict = true;
        keepLine = false;
        continue;
    }
    if (line.startsWith('=======')) {
        if (inConflict) {
            keepLine = true;
        }
        continue;
    }
    if (line.startsWith('>>>>>>>')) {
        if (inConflict) {
            inConflict = false;
            keepLine = true;
        }
        continue;
    }
    if (keepLine) {
        newLines.push(line);
    }
}

fs.writeFileSync(file, newLines.join('\n'));
console.log('Fixed conflicts!');
