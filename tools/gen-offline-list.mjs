/* offline.json: the pictures of every lesson, so that the installed app can keep a whole lesson. Run after adding a lesson or a picture:
   node tools/gen-offline-list.mjs            (--check = only say whether the file is up to date) */
import fs from 'node:fs'; import path from 'node:path';
const R = path.resolve(import.meta.dirname, '..'), o = {};
for (const d of fs.readdirSync(R).sort()) { if (!fs.existsSync(`${R}/${d}/index.html`) || !fs.existsSync(`${R}/${d}/assets`)) continue;
  o[d] = fs.readdirSync(`${R}/${d}/assets`, { recursive: true }).map(f => 'assets/' + String(f).replace(/\\/g, '/')).filter(f => /\.(png|jpe?g|webp|svg)$/.test(f)).sort(); }
const s = JSON.stringify(o).replace(/\],/g, '],\n') + '\n', F = R + '/offline.json', same = fs.existsSync(F) && fs.readFileSync(F, 'utf8') === s;
if (process.argv.includes('--check')) { console.log(same ? 'offline.json ok' : 'offline.json is OLD'); process.exit(same ? 0 : 1); }
fs.writeFileSync(F, s); console.log(Object.keys(o).length, 'lessons', Object.values(o).flat().length, 'pictures');
