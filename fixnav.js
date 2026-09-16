const fs = require('fs');
const p = 'C:/Users/k/Documents/ofijan-cms/src/components/layout/sidebar-config.ts';
let s = fs.readFileSync(p, 'utf8');
// import ShieldAlert
const impAnchor = '  BookMarked,\n';
if (!s.includes(impAnchor)) { console.error('IMP ANCHOR NOT FOUND'); process.exit(1); }
s = s.replace(impAnchor, '  BookMarked,\n  ShieldAlert,\n');
// nav entry under Short Notes children
const navAnchor = [
'              { title: "Create Short Note", href: "/admin/short-notes/create", icon: PlusCircle },',
].join('\n');
if (!s.includes(navAnchor)) { console.error('NAV ANCHOR NOT FOUND'); process.exit(1); }
s = s.replace(navAnchor, navAnchor + '\n              { title: "Protection Panel", href: "/admin/short-notes/protection", icon: ShieldAlert },');
fs.writeFileSync(p, s);
console.log('nav added');
