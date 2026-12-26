const fs = require('fs');
// Support both single-file and 3-part split (for GitHub size limits)
let md = '';
const parts = ['docs/db_part1.md','docs/db_part2.md','docs/db_part3.md'];
if (parts.every(p => fs.existsSync(p))) {
  md = parts.map(p => fs.readFileSync(p,'utf8')).join('\n');
} else if (fs.existsSync('docs/Moroccan_Coastal_Fishing_Database.md')) {
  md = fs.readFileSync('docs/Moroccan_Coastal_Fishing_Database.md','utf8');
} else {
  throw new Error('Database markdown not found');
}
const start = md.indexOf('## 1.1 Coastal Species Database');
const endCandidates = [md.indexOf('## 1.2', start), md.indexOf('# PART 1.2', start)].filter((i) => i > start);
const end = endCandidates.length ? Math.min(...endCandidates) : md.length;
const section = md.slice(start, end);

const blocks = section.split(/^### /m).slice(1);
const species = [];
for (const b of blocks) {
  const lines = b.split('\n');
  const title = lines[0].trim();
  if (!/^[A-Z]{2}-\d{2}/.test(title)) continue;
  const fields = {};
  for (const line of lines.slice(1)) {
    const l = line.trim();
    if (!l.startsWith('- **')) continue;
    const body = l.slice(2).trim();
    const re = /\*\*([^*]+?):\*\*\s*(.*?)(?=\s*\*\*[^*]+?:\*\*|$)/g;
    let m;
    while ((m = re.exec(body)) !== null) {
      const key = m[1].trim();
      const val = m[2].trim().replace(/\s*\|\s*$/, '').trim();
      if (val) fields[key] = val;
    }
  }
  species.push({ title, fields });
}

console.log('count', species.length);
fs.writeFileSync('scripts/species.json', JSON.stringify(species, null, 2));
