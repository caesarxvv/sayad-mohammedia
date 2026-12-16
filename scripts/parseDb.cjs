const fs = require('fs');
const md = fs.readFileSync('docs/Moroccan_Coastal_Fishing_Database.md','utf8');
const start = md.indexOf('## 1.1 Coastal Species Database');
const end = md.indexOf('## 1.2');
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
