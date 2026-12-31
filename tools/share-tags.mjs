/* What WhatsApp, Facebook, Telegram, X … show when somebody shares a link: a picture, a title and one line about Nouri.
   Writes the same block in the head of every page; run after adding or rebuilding pages (safe to run again):
   node tools/share-tags.mjs            (--check = only say whether every page is up to date) */
import fs from 'node:fs'; import path from 'node:path';
const R = path.resolve(import.meta.dirname, '..'), SITE = 'https://nouri.farghl.com/', IMG = SITE + 'assets/app/share-card.png';
const HOME = 'ذاكر مع نوري • المذاكرة كأنها لعبة', LINE = 'نوري بيشرحلك منهجك بالبلدي وباللعب: فيزياء وكيمياء ورياضيات وعربي وإنجليزي وأكتر. المستوى حوالي ٥ دقايق.';
const esc = s => s.replace(/&(?!\w+;)/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const pages = ['', ...fs.readdirSync(R).filter(d => fs.existsSync(`${R}/${d}/index.html`)).sort().map(d => d + '/')];
let old = 0;
for (const d of pages) { const F = `${R}/${d}index.html`, h = fs.readFileSync(F, 'utf8'), clean = h.replace(/\n<!-- share -->[\s\S]*?<!-- \/share -->/g, '');
  const m = clean.match(/<title>([^<]*)<\/title>/); if (!m) throw Error('no title: ' + d);
  const t = !d ? HOME : /نوري/.test(m[1]) ? m[1] : m[1] + ' • ذاكر مع نوري';
  const own = /<meta name="description"/.test(clean);
  const block = `\n<!-- share -->${own ? '' : `<meta name="description" content="${LINE}">\n`}<meta property="og:type" content="website"><meta property="og:site_name" content="ذاكر مع نوري"><meta property="og:locale" content="ar_EG"><meta property="og:url" content="${SITE + d}">\n<meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${LINE}">\n<meta property="og:image" content="${IMG}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="نوري، طائر أبو منجل، وحواليه المواد">\n<meta name="twitter:card" content="summary_large_image"><!-- /share -->`;
  const n = clean.replace(m[0], () => m[0] + block); if (n !== h) { old++; if (!process.argv.includes('--check')) fs.writeFileSync(F, n); } }
console.log(pages.length, 'pages', process.argv.includes('--check') ? (old ? old + ' are OLD' : 'share tags ok') : old + ' written');
if (process.argv.includes('--check') && old) process.exit(1);
