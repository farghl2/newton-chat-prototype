/*
 * Generates the Egyptian-Arabic voice-over for every message in index.html.
 * Uses Microsoft Edge's online "Read aloud" voices (ar-EG) through the unofficial
 * msedge-tts package. Run again after changing any lesson text:
 *
 *   npm install msedge-tts        (once, anywhere on NODE_PATH)
 *   node tools/gen-voice.mjs      (from the repo root)
 *
 * Each file is audio/<hash>.mp3 where hash = voiceKey(who, html) — the same
 * function the page uses — so a changed message simply gets a new file, and the
 * page falls back to the device voice for any message that has no file yet.
 */
import fs from 'node:fs';
import path from 'node:path';
import {MsEdgeTTS, OUTPUT_FORMAT} from 'msedge-tts';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const html = fs.readFileSync(path.join(ROOT, 'inertia', 'index.html'), 'utf8');

/* ---- keep these two in sync with index.html ---- */
const voiceKey = (w, x) => { let h = 0x811c9dc5; const s = w + '|' + x; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
/* Both use Salma: the free service's male Egyptian voice (Shakir) fails on most lines.
   Youssef is a kid, so a higher, slightly faster Salma; Nouri is calmer and lower. */
const VOICES = {y: {name: 'ar-EG-SalmaNeural', pitch: '+18%', rate: '+4%'}, n: {name: 'ar-EG-SalmaNeural', pitch: '-6%', rate: '-4%'}};
/* ------------------------------------------------ */

const f = (n, d = 1) => Number(n).toLocaleString('ar-EG', {minimumFractionDigits: d, maximumFractionDigits: d});
const stepsSrc = html.slice(html.indexOf('const steps=['), html.indexOf('\n];', html.indexOf('const steps=[')) + 3);
const steps = new Function('f', stepsSrc + '\nreturn steps;')(f);
const LAW = html.match(/s\.t==='law'\)return say\('n','([^']+)'/)[1];
const END = html.match(/if\(s\.t==='end'\)\{\s*await say\('n','([^']+)'/)[1];

/* every (who, html) pair that step()/ask() can pass to say() */
const lines = [];
const add = (w, x) => lines.push({w, x});
for (const s of steps) {
  if (s.t === 'say') add(s.w, s.x);
  else if (s.t === 'ask') {
    if (s.quiz) {
      add('n', `<span class="tag">سؤال ${f(s.n, 0)} من ٢</span><br>${s.x}`);
      add('n', 'إجابة صح. ' + s.why);
      add('n', `الإجابة الصح: «${s.o.find(z => z.ok).x}». ` + s.why);
    } else { add(s.w, s.x); s.o.forEach(o => o.r && add('n', o.r)); }
  } else if (s.t === 'law') add('n', LAW);
  else if (s.t === 'w') { add(s.w || 'n', s.x); if (s.after) [].concat(s.after).forEach(a => add('n', a)); }
  else if (s.t === 'sim') add('n', s.x);
  else if (s.t === 'end') add('n', END);
}

/* text the voice reads: no markup, no guillemets */
const speakable = x => x.replace(/<br\s*\/?>/g, '. ').replace(/<\/(h\d|p|div|span)>/g, '. ').replace(/<[^>]+>/g, ' ')
  .replace(/[«»"]/g, '').replace(/…/g, '، ').replace(/(\s*\.\s*){2,}/g, '. ').replace(/\s+/g, ' ').trim();
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const outDir = path.join(ROOT, 'audio');
fs.mkdirSync(outDir, {recursive: true});
const keep = new Set();
let made = 0, skipped = 0;
/* the free service drops connections now and then: fresh connection per message, with retries */
async function synth(v, text) {
  for (let attempt = 1; ; attempt++) {
    const t = new MsEdgeTTS();
    try {
      await t.setMetadata(v.name, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const {audioStream} = t.toStream(text, {pitch: v.pitch, rate: v.rate});
      const chunks = []; for await (const c of audioStream) chunks.push(c);
      const buf = Buffer.concat(chunks);
      if (buf.length < 1000) throw new Error('empty audio');
      return buf;
    } catch (e) {
      if (attempt >= 14) throw new Error(`gave up after ${attempt} tries on: ${text.slice(0, 60)} (${e.message})`);
      await new Promise(r => setTimeout(r, Math.min(15000, 3000 * attempt)));
    } finally { t.close(); }
  }
}
for (const {w, x} of lines) {
  const key = voiceKey(w, x), file = path.join(outDir, key + '.mp3');
  if (keep.has(key)) continue; keep.add(key);
  if (fs.existsSync(file) && fs.statSync(file).size > 1000) { skipped++; continue; }
  const buf = await synth(VOICES[w] || VOICES.n, esc(speakable(x)));
  fs.writeFileSync(file, buf); made++;
  await new Promise(r => setTimeout(r, 800));
  process.stdout.write(`${key} ${w} ${(buf.length / 1024).toFixed(0)}KB  ${speakable(x).slice(0, 50)}\n`);
}
/* remove recordings of messages that no longer exist */
let removed = 0;
for (const fn of fs.readdirSync(outDir)) if (fn.endsWith('.mp3') && !keep.has(fn.slice(0, -4))) { fs.unlinkSync(path.join(outDir, fn)); removed++; }
console.log(`\n${keep.size} messages: ${made} generated, ${skipped} already there, ${removed} stale removed`);
