/*
 * English lesson audio: one MP3 per sentence of every passage, one per glossary word,
 * and one per speaking model answer, using Microsoft Edge's free online voices
 * (unofficial msedge-tts package). The page plays these first and falls back to the
 * device's own English voice only when a file is missing.
 *
 *   npm install msedge-tts                      (once, in a folder outside the repo)
 *   NODE_PATH=<that folder>/node_modules node tools/gen-english-audio.mjs eng-1-1
 *
 * Files: <lesson>/audio/<passage>.mp3 + <passage>.json (sentence start times), w-<word>.mp3, m-<n>.mp3
 * Re-run after changing text: existing files are kept, missing ones are made, stale ones removed.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {MsEdgeTTS, OUTPUT_FORMAT} = require('msedge-tts');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const lesson = process.argv[2] || 'eng-1-1';
const html = fs.readFileSync(path.join(ROOT, lesson, 'index.html'), 'utf8');
/* the content block defines GLOSS, SCRIPTS and LV */
const block = html.slice((html.includes('const VOCAB={')?html.indexOf('const VOCAB={'):html.indexOf('const GLOSS={')), html.indexOf('/* stubs other engine code expects */'));
const {GLOSS, SCRIPTS, LV} = new Function(block + '\nreturn {GLOSS, SCRIPTS, LV};')();

/* keep in sync with the page: audio keys */
const slug = w => w.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plain = s => s.replace(/[{}]/g, '');
/* voices: warm, young US voices; a learning pace (~135–140 words/min). The page's "real speed" button plays at 1.15×. */
const VOICE = {
  broadcast: {name: 'en-US-AvaMultilingualNeural', rate: '-12%'},
  post: {name: 'en-US-EmmaMultilingualNeural', rate: '-8%'},
  nadia: {name: 'en-US-EmmaMultilingualNeural', rate: '-12%'},
  default: {name: 'en-US-AvaMultilingualNeural', rate: '-12%'},
  word: {name: 'en-US-AvaMultilingualNeural', rate: '-15%'},
  model: {name: 'en-US-AvaMultilingualNeural', rate: '-10%'},
};

/* each passage is ONE continuous recording; sentence start times come from the service's word timings.
   A passage can pick its own voice with tts:{name, rate} in SCRIPTS (e.g. a second speaker in a listening task) */
const jobs = [];
for (const [key, sc] of Object.entries(SCRIPTS)) jobs.push({file: `${key}.mp3`, times: `${key}.json`, sentences: sc.s.map(plain), v: sc.tts || VOICE[key] || VOICE.default});
const words = new Set(Object.keys(GLOSS));
for (const L of LV) for (const s of L.sc) if (s.k === 'match') s.pairs.forEach(p => words.add(p[0].toLowerCase()));
for (const w of words) jobs.push({file: `w-${slug(w)}.mp3`, text: w, v: VOICE.word});
let mi = 0;
for (const L of LV) for (const s of L.sc) if ((s.k === 'speak' || s.k === 'speak3') && s.model) jobs.push({file: `m-${mi++}.mp3`, text: s.model, v: VOICE.model});

const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
async function synth(v, text, wantTimes) {
  for (let attempt = 1; ; attempt++) {
    const t = new MsEdgeTTS();
    try {
      await t.setMetadata(v.name, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, wantTimes ? {wordBoundaryEnabled: true} : undefined);
      const {audioStream, metadataStream} = t.toStream(esc(text), {rate: v.rate});
      const words = [];
      if (metadataStream) metadataStream.on('data', d => { for (const m of JSON.parse(d.toString()).Metadata || []) if (m.Type === 'WordBoundary') words.push({t: m.Data.Offset / 1e7, w: m.Data.text.Text}); });
      const chunks = []; for await (const c of audioStream) chunks.push(c);
      await new Promise(r => setTimeout(r, 200));
      const buf = Buffer.concat(chunks);
      if (buf.length < 800) throw new Error('empty audio');
      if (wantTimes && !words.length) throw new Error('no word timings');
      return {buf, words};
    } catch (e) {
      if (attempt >= 10) throw new Error(`gave up on: ${text.slice(0, 60)} (${e.message})`);
      await new Promise(r => setTimeout(r, Math.min(12000, 2500 * attempt)));
    } finally { try { t.close(); } catch {} }
  }
}
/* sentence i starts at the timing of its first word (matched in order) */
const norm = w => w.toLowerCase().replace(/[^a-z0-9']/g, '');
function sentenceStarts(sentences, words) {
  const starts = []; let k = 0;
  for (const s of sentences) {
    const first = norm(s.split(/\s+/)[0]);
    let j = k; while (j < words.length && norm(words[j].w) !== first) j++;
    if (j >= words.length) j = Math.min(k, words.length - 1);
    starts.push(Math.max(0, +(words[j].t - 0.12).toFixed(2)));
    k = j + Math.max(1, s.split(/\s+/).length - 3);
  }
  return starts;
}

const out = path.join(ROOT, lesson, 'audio');
fs.mkdirSync(out, {recursive: true});
const keep = new Set(jobs.flatMap(j => j.times ? [j.file, j.times] : [j.file]));
let made = 0, skipped = 0;
for (const j of jobs) {
  const f = path.join(out, j.file);
  if (fs.existsSync(f) && fs.statSync(f).size > 800 && (!j.times || fs.existsSync(path.join(out, j.times)))) { skipped++; continue; }
  const text = j.sentences ? j.sentences.map(x => /[.,!?…:;]["”’']?$/.test(x.trim()) ? x : x + '.').join(' ') : j.text; // a headline has no full stop: add one for the voice, so it pauses
  const {buf, words} = await synth(j.v, text, !!j.sentences);
  fs.writeFileSync(f, buf); made++;
  if (j.sentences) fs.writeFileSync(path.join(out, j.times), JSON.stringify({starts: sentenceStarts(j.sentences, words), dur: +(buf.length * 8 / 48000).toFixed(2)}));
  process.stdout.write(`${j.file} ${(buf.length / 1024).toFixed(0)}KB  ${text.slice(0, 50)}\n`);
  await new Promise(r => setTimeout(r, 400));
}
let removed = 0;
for (const fn of fs.readdirSync(out)) if ((fn.endsWith('.mp3') || (fn.endsWith('.json') && fn !== 'index.json')) && !keep.has(fn)) { fs.unlinkSync(path.join(out, fn)); removed++; }
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify([...keep].sort()));
console.log(`\n${keep.size} files: ${made} generated, ${skipped} already there, ${removed} stale removed`);
