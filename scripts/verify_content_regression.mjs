/**
 * Layer 1 Content, i18n Parity, Zero-DOM SSOT, Asset Manifest & Rule 31 Zero-Leakage Gate
 * Run: node scripts/verify_content_regression.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const failures = [];
const fail = (msg) => failures.push(msg);

// 1. Import modules safely
const { UI_TEXT } = await import(pathToFileURL(path.join(ROOT, 'src', 'i18n.js')).href);
const curr = await import(pathToFileURL(path.join(ROOT, 'src', 'curriculumData.js')).href);
const { THEOREMS_9, PRESETS_P1_P8, STATION_NOTES, TRAP_CARDS, GLOSSARY_TERMS, QUIZ_MC, QUIZ_LQ, generateSpeedrunQuestion } = curr;

// 2. Strict 1:1 zh-HK / en UI_TEXT parity
const zhKeys = new Set(Object.keys(UI_TEXT['zh-HK']));
const enKeys = new Set(Object.keys(UI_TEXT.en));
for (const k of zhKeys) if (!enKeys.has(k)) fail(`Missing EN i18n key: ${k}`);
for (const k of enKeys) if (!zhKeys.has(k)) fail(`Missing zh-HK i18n key: ${k}`);

// 3. Static scan every tUi(..., 'key') call across src/*.js
const srcDir = path.join(ROOT, 'src');
const srcFiles = fs.readdirSync(srcDir).filter((f) => f.endsWith('.js'));
const tUiRegex = /tUi\([^,]+,\s*['"]([A-Za-z0-9_]+)['"]/g;
let tUiCallsChecked = 0;
for (const f of srcFiles) {
  const txt = fs.readFileSync(path.join(srcDir, f), 'utf8');
  let m;
  while ((m = tUiRegex.exec(txt)) !== null) {
    tUiCallsChecked++;
    if (!zhKeys.has(m[1]) || !enKeys.has(m[1])) {
      fail(`Undefined tUi key "${m[1]}" in src/${f}`);
    }
  }
}

// 4. Verify src/circleEngine.js is strictly zero-DOM
const engineTxt = fs.readFileSync(path.join(srcDir, 'circleEngine.js'), 'utf8');
if (/\b(document|window|navigator|localStorage|CanvasRenderingContext2D)\b/.test(engineTxt)) {
  fail('DOM global reference found in zero-DOM src/circleEngine.js');
}

// 5. Rule 31 zero-leakage & zero-CDN scan on shipped runtime files
const bannedPatterns = [
  { name: 'share-btn', re: /btn-share|share-modal/i },
  { name: 'iframe-copy', re: /<iframe/i },
  { name: 'third-party-brand', re: /\bMathVow\b|\bFacebook\b/i },
  { name: 'ai-watermark', re: /豆包/ },
  { name: 'internal-worksheet', re: /\bSM16\b/i },
  { name: 'repo-leak', re: /github\.com|github\.io|Tai-sura|UniplusMathsmap|DSEMaths-3D-Trigonometry/i },
  { name: 'unsafe-json-url', re: /Object\.assign\([^)]*JSON\.parse/i },
  { name: 'external-cdn', re: /https?:\/\/(cdn\.|unpkg\.com|cdnjs\.cloudflare|fonts\.googleapis|fonts\.gstatic)/i },
];
const runtimeFiles = ['index.html', ...srcFiles.map((f) => path.join('src', f))];
if (fs.existsSync(path.join(ROOT, 'voice-review.html'))) runtimeFiles.push('voice-review.html');
for (const rel of runtimeFiles) {
  const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  for (const bp of bannedPatterns) {
    if (bp.re.test(content)) fail(`Rule 31 / Safety leak (${bp.name}) in ${rel}`);
  }
}

// 5b. Validate guided tour timeline & audio manifest
const { TOUR_BEATS, STATION_COUNT } = await import(pathToFileURL(path.join(ROOT, 'src', 'storyTour.js')).href);
const validSubs = new Set(['perp', 'equal', 'bisect', 'centre', 'semi', 'same', 'opp', 'ext', 'concyclic', 'rad', 'kite', 'alt']);
if (STATION_COUNT !== 4) fail(`Expected 4 tour stations, got ${STATION_COUNT}`);
if (!Array.isArray(TOUR_BEATS) || TOUR_BEATS.length !== 17) fail(`Expected 17 tour beats, got ${TOUR_BEATS?.length}`);
for (const b of TOUR_BEATS || []) {
  if (!b.id || b.station < 0 || b.station > 3 || !validSubs.has(b.sub)) fail(`Invalid tour beat ${b.id}`);
  if (!b.subText?.zh || !b.subText?.en) fail(`Missing bilingual subtitle in beat ${b.id}`);
}

const audioManifestPath = path.join(ROOT, 'audio', 'manifest.json');
let audioTracksCount = 0;
if (fs.existsSync(audioManifestPath)) {
  const am = JSON.parse(fs.readFileSync(audioManifestPath, 'utf8'));
  audioTracksCount = Array.isArray(am.tracks) ? am.tracks.length : 0;
  if (audioTracksCount !== 8) fail(`Expected 8 audio tracks in audio/manifest.json, got ${audioTracksCount}`);
  for (const tr of am.tracks || []) {
    if (!fs.existsSync(path.join(ROOT, tr.outFile))) fail(`Missing MP3 file: ${tr.outFile}`);
    if (tr.lufs < -21.2 || tr.lufs > -19.8) fail(`Audio LUFS out of range for ${tr.id}: ${tr.lufs}`);
    if (tr.peakDbfs > -1.5) fail(`Audio peak too hot for ${tr.id}: ${tr.peakDbfs}`);
    const expectedCues = tr.sceneIdx === 0 ? 5 : 4;
    if (!Array.isArray(tr.cuesTiming) || tr.cuesTiming.length !== expectedCues) fail(`Expected ${expectedCues} cuesTiming in ${tr.id}`);
  }
} else {
  fail('Missing audio/manifest.json');
}

// 6. Bilingual curriculum completeness
if (THEOREMS_9.length !== 9) fail(`Expected 9 theorems, got ${THEOREMS_9.length}`);
for (const th of THEOREMS_9) {
  if (!th.zh || !th.en || !th.reasonEn || !th.reasonZh) fail(`Incomplete theorem ${th.n}`);
}
if (PRESETS_P1_P8.length !== 8) fail(`Expected 8 presets, got ${PRESETS_P1_P8.length}`);
for (const p of PRESETS_P1_P8) {
  if (!p.title.zh || !p.title.en || !p.desc.zh || !p.desc.en) fail(`Incomplete preset ${p.id}`);
}
if (STATION_NOTES.length !== 4) fail(`Expected 4 station notes, got ${STATION_NOTES.length}`);
for (const sn of STATION_NOTES) {
  if (!sn.title.zh || !sn.title.en || !sn.summary.zh || !sn.summary.en) fail(`Incomplete note S${sn.station}`);
}
if (TRAP_CARDS.length !== 6) fail(`Expected 6 trap cards, got ${TRAP_CARDS.length}`);
for (const tc of TRAP_CARDS) {
  if (!tc.title.zh || !tc.title.en || !tc.why.zh || !tc.fix.en) fail(`Incomplete trap ${tc.id}`);
}
if (GLOSSARY_TERMS.length < 10) fail(`Too few glossary terms: ${GLOSSARY_TERMS.length}`);
for (const g of GLOSSARY_TERMS) {
  if (!g.zh || !g.en || !g.desc.zh || !g.desc.en) fail(`Incomplete glossary ${g.en}`);
}
if (QUIZ_MC.length !== 18) fail(`Expected 18 MC items, got ${QUIZ_MC.length}`);
for (const mc of QUIZ_MC) {
  if (mc.options.length !== 4 || mc.answer < 0 || mc.answer > 3) fail(`Invalid MC ${mc.id}`);
  if (!mc.prompt.zh || !mc.prompt.en || !mc.explain.zh || !mc.explain.en) fail(`Incomplete MC ${mc.id}`);
}
if (QUIZ_LQ.length !== 4) fail(`Expected 4 LQ items, got ${QUIZ_LQ.length}`);
for (const lq of QUIZ_LQ) {
  if (!lq.prompt.zh || !lq.prompt.en || !lq.steps.zh.length || !lq.steps.en.length) fail(`Incomplete LQ ${lq.id}`);
}
for (let i = 0; i < 8; i++) {
  const sr = generateSpeedrunQuestion(i);
  if (sr.options.length !== 4 || sr.answer < 0 || sr.answer > 3) fail(`Invalid speedrun Q${i}`);
}

// 7. License manifest & offline assets
const manifestPath = path.join(ROOT, 'ASSET-LICENSE-MANIFEST.json');
if (!fs.existsSync(manifestPath)) fail('Missing ASSET-LICENSE-MANIFEST.json');
else {
  const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (!Array.isArray(m.assets) || m.assets.length < 8) fail('ASSET-LICENSE-MANIFEST.json incomplete');
  for (const a of m.assets) {
    if (!fs.existsSync(path.join(ROOT, a.path))) fail(`Missing asset listed in manifest: ${a.path}`);
  }
}

const summary = {
  ok: failures.length === 0,
  filesChecked: runtimeFiles.length,
  i18nKeysZh: zhKeys.size,
  i18nKeysEn: enKeys.size,
  tUiCallsChecked,
  tourBeats: TOUR_BEATS.length,
  audioTracks: audioTracksCount,
  theorems: THEOREMS_9.length,
  presets: PRESETS_P1_P8.length,
  stationNotes: STATION_NOTES.length,
  trapCards: TRAP_CARDS.length,
  glossaryTerms: GLOSSARY_TERMS.length,
  quizMC: QUIZ_MC.length,
  quizLQ: QUIZ_LQ.length,
  failures: failures.length,
};
console.log(JSON.stringify(summary, null, 2));
if (failures.length > 0) {
  for (const f of failures) console.error('FAIL:', f);
  process.exit(1);
}
