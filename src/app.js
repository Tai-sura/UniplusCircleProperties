/**
 * Uni+ Circle Universe — Application Controller
 * Wires circleEngine SSOT, equal-aspect Canvas 2D renderer, pointer dragging,
 * SessionStateStack modals, 60s Speedrun Challenge, 16 MC + 4 LQ, Teacher Mode,
 * Dual Theme (Dark Black-Gold / Warm Ivory), Bilingual (zh-HK / en), and window.__sim / __film hooks.
 */

import {
  PRECISION_POLICY,
  clamp,
  normDeg,
  signedAngleDiffDeg,
  formatAngle,
  formatNum,
  ptOnCircle,
  angleFromOriginDeg,
  solveChordPerp,
  solveEqualChords,
  solveTwoPerpBisectors,
  solveCentreAngle,
  solveSemicircle,
  solveSameSegment,
  solveCyclicQuad,
  solveCyclicExt,
  solveConcyclicTest,
  solveTangentRadius,
  solveTangentKite,
  solveAltSegment,
} from './circleEngine.js';
import {
  STATION_SUBS,
  SessionStateStack,
  upgradeMastery,
  parseWhitelistedQuery,
  loadProgress,
  saveProgress,
} from './stateManager.js';
import { tUi } from './i18n.js';
import {
  THEOREMS_9,
  PRESETS_P1_P8,
  STATION_NOTES,
  TRAP_CARDS,
  GLOSSARY_TERMS,
  QUIZ_MC,
  QUIZ_LQ,
  generateSpeedrunQuestion,
} from './curriculumData.js';
import {
  getPalette,
  renderMainCanvas,
  renderMiniTheorem,
  renderSpeedrunCanvas,
} from './canvasRenderer.js';
import {
  TutorController,
  computeBubblePlacement,
  measureAvoidOverlap,
} from './tutorEngine.js';
import {
  resolveCircleTutorCue,
} from './tutorCues.js';
import {
  AUDIO_STATES,
  TourAudioEngine,
} from './tourAudioEngine.js';
import {
  STATION_COUNT,
  applyAudioManifestTimings,
  getTotalTourMs,
  getStationStartMs,
  getStationWindowMs,
  getSubStartMs,
  getStationSubMarkers,
  getStationFromMs,
  getBeatAtMs,
  getBeatStartMs,
  getTourScriptManifest,
  sampleKeyframes,
} from './storyTour.js';

const DEFAULT_PARAMS = {
  // Station 0: chords
  chordA: 208,
  chordB: 332,
  chordC: 42,
  chordD: 48,
  equalD: null,
  spanDeg: 100,
  offCentre: false,
  refX: 2.0,
  refY: 0.6,
  lockEqual: true,
  threePtMode: false,
  hideCentre: false,
  showChord1: true,
  showChord2: true,
  showBisect1: true,
  showBisect2: true,
  // Station 1: centre/semi/same
  aDeg: 215,
  bDeg: 325,
  cDeg: 102,
  dDeg: 52,
  diamDeg: 180,
  // Station 2: cyclic/concyclic
  trapOABC: false,
  dx: 4.5,
  dy: 4.9,
  // Station 3: tangents/alt
  pDeg: 270,
  qDeg: 38,
  rDeg: 148,
  kx: 9.435,
  ky: 0,
  side: 'right',
  limitT: 1,
};

const SUB_DEFAULTS = Object.freeze({
  perp: { chordA: 208, chordB: 332, offCentre: false, refX: 2.0, refY: 0.6 },
  equal: { chordA: 205, chordB: 305, chordC: 35, equalD: null, spanDeg: 100, lockEqual: true },
  bisect: { chordA: 142, chordB: 208, chordC: 290, chordD: 48, threePtMode: false, hideCentre: false, showChord1: true, showChord2: true, showBisect1: true, showBisect2: true },
  centre: { aDeg: 215, bDeg: 325, cDeg: 102 },
  semi: { diamDeg: 180, cDeg: 120 },
  same: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 52 },
  opp: { trapOABC: false, aDeg: 148, bDeg: 222, cDeg: 322, dDeg: 52 },
  ext: { aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 42 },
  concyclic: { aDeg: 148, bDeg: 224, cDeg: 326, dx: 4.5, dy: 4.9 },
  rad: { pDeg: 0 },
  kite: { kx: 9.435, ky: 0 },
  alt: { pDeg: 270, qDeg: 38, rDeg: 148, side: 'right', limitT: 1 },
});

const SUB_REASON_MAP = {
  perp: { en: 'line from centre ⊥ chord', zh: '圓心至弦的垂線' },
  equal: { en: 'equal chords, equidistant from centre', zh: '等弦與圓心等距' },
  bisect: { en: '⊥ bisector of chord passes through centre', zh: '弦的垂直平分線必過圓心' },
  centre: { en: '∠ at centre twice ∠ at ⊙ce', zh: '圓心角兩倍於圓周角' },
  semi: { en: '∠ in semi-circle', zh: '半圓上的圓周角' },
  same: { en: '∠s in same segment', zh: '同弓形內的圓周角' },
  opp: { en: 'opp. ∠s, cyclic quad.', zh: '圓內接四邊形對角' },
  ext: { en: 'ext. ∠, cyclic quad.', zh: '圓內接四邊形外角' },
  concyclic: { en: 'opp. ∠s supp. (converse)', zh: '對角互補（四點共圓判別）' },
  rad: { en: 'tangent ⊥ radius', zh: '切線⊥半徑' },
  kite: { en: 'tangent properties', zh: '切線性質' },
  alt: { en: '∠ in alt. segment', zh: '交錯弓形的圓周角' },
};

const stateStack = new SessionStateStack();
const saved = loadProgress(['s0', 's1', 's2', 's3'], QUIZ_MC.length);
const query = parseWhitelistedQuery(typeof window !== 'undefined' ? window.location.search : '');

const ALL_SUBS = Object.freeze([
  [0, 'perp'],
  [0, 'equal'],
  [0, 'bisect'],
  [1, 'centre'],
  [1, 'semi'],
  [1, 'same'],
  [2, 'opp'],
  [2, 'ext'],
  [2, 'concyclic'],
  [3, 'rad'],
  [3, 'kite'],
  [3, 'alt'],
]);
const DEMO_SPEEDS = [0.5, 1, 1.5, 2];
const CONSOLE_MODES = ['full', 'sliders', 'hidden'];

const state = {
  station: query.station !== null ? query.station : 1,
  sub: query.sub !== null ? query.sub : 'centre',
  theme: query.theme || document.documentElement.dataset.theme || saved?.theme || 'dark',
  lang: query.lang || saved?.lang || 'zh-HK',
  theatre: Boolean(query.theatre),
  teacherMode: false,
  zoom: 1,
  consoleMode: 'full',
  demoPlaying: false,
  demoSpeed: 1,
  demoProgress: 0,
  tourActive: false,
  tourPaused: false,
  tourCompleted: false,
  tourElapsedMs: 0,
  voiceEnabled: query.voice !== null ? query.voice : (saved?.voiceEnabled !== false),
  tutorEnabled: query.tutor !== null ? query.tutor : (saved?.tutorEnabled !== false),
  mobileTeleOpen: false,
  optionsOpen: false,
  activePreset: query.preset || null,
  mastery: saved?.mastery || { s1: 'visited' },
  quizAnswers: saved?.quizAnswers || Array(QUIZ_MC.length).fill(null),
  bestScore: saved?.bestScore || 0,
  lqRevealed: {},
  ...DEFAULT_PARAMS,
  ...query.patch,
};

if (query.preset) {
  const found = PRESETS_P1_P8.find((p) => p.id === query.preset);
  if (found) {
    state.station = found.station;
    state.sub = found.sub;
    Object.assign(state, found.patch);
  }
}

const tourAudio = new TourAudioEngine();
const tutor = new TutorController();
let lastComputed = null;
let lastLayout = null;
let activeHandle = null;
let lastMathDragPos = null;
let tutorPointer = null;
let lastTutorTapAt = 0;
let tutorRaf = null;
let tutorLastTs = 0;
let lastTutorCue = null;
let lastTourSnapEureka = false;
let lastTourLimitEureka = false;
let tourCompleteDismissed = false;
let activeSliderId = null;
let lastCtrlStructKey = '';
let lastMarkerStructKey = '';
let presetLang = '';
let limitRaf = null;
let limitPlaying = false;
let demoRaf = null;
let demoLastTs = 0;
let tourRaf = null;
let tourLastTs = 0;
let lastBeatIndex = -1;
let lastTourFrame = null;
let lastClauseKey = '';
let activeAudioStation = -1;
let waitFrozenSince = 0;
let scrubWasPlaying = false;
let quizTab = 'speedrun';
let drawerTab = 'notes';
let srTimerId = null;
let srState = {
  running: false,
  finished: false,
  timeLeft: 60,
  score: 0,
  streak: 0,
  idx: 0,
  answered: null,
  question: generateSpeedrunQuestion(0),
};

const canvas = document.getElementById('main-canvas');
const ctx = canvas.getContext('2d');

const ICON_SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/>';
const ICON_MOON = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
const ICON_PLAY = '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>';
const ICON_PAUSE = '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>';
const ICON_REPLAY = '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>';
const ICON_VOL_ON = '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
const ICON_VOL_OFF = '<path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTourCaptionHtml(raw) {
  return escapeHtml(raw).replace(/\[\[([^\]]+)\]\]/g, '<mark class="tour-kw">$1</mark>');
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function setRangePct(el) {
  if (!el) return;
  const min = Number(el.min || 0);
  const max = Number(el.max || 100);
  const val = Number(el.value || 0);
  const pct = max > min ? clamp(((val - min) / (max - min)) * 100, 0, 100) : 0;
  el.style.setProperty('--pct', `${pct.toFixed(2)}%`);
}


function persist() {
  saveProgress({
    lang: state.lang,
    theme: state.theme,
    voiceEnabled: state.voiceEnabled,
    tutorEnabled: state.tutorEnabled,
    bestScore: state.bestScore,
    mastery: state.mastery,
    quizAnswers: state.quizAnswers,
  });
}

function getSnapshot() {
  const out = {
    station: state.station,
    sub: state.sub,
    activePreset: state.activePreset,
  };
  for (const k of Object.keys(DEFAULT_PARAMS)) out[k] = state[k];
  return out;
}

function applySnapshot(snap) {
  if (!snap) return;
  state.station = snap.station;
  state.sub = snap.sub;
  state.activePreset = snap.activePreset ?? null;
  for (const k of Object.keys(DEFAULT_PARAMS)) {
    if (Object.prototype.hasOwnProperty.call(snap, k)) state[k] = snap[k];
  }
}

function computeCurrent() {
  const s = state.sub;
  if (s === 'perp') {
    return solveChordPerp({
      chordA: state.chordA,
      chordB: state.chordB,
      offCentre: state.offCentre,
      refX: state.refX,
      refY: state.refY,
    });
  }
  if (s === 'equal') {
    return solveEqualChords({
      chordA: state.chordA,
      chordB: state.chordB,
      chordC: state.chordC,
      chordD: state.lockEqual ? null : state.equalD,
      spanDeg: state.spanDeg,
      lockEqual: state.lockEqual,
    });
  }
  if (s === 'bisect') {
    return solveTwoPerpBisectors({
      chordA: state.chordA,
      chordB: state.chordB,
      chordC: state.chordC,
      chordD: state.chordD,
      threePtMode: state.threePtMode,
      hideCentre: state.hideCentre,
      showChord1: state.showChord1,
      showChord2: state.showChord2,
      showBisect1: state.showBisect1,
      showBisect2: state.showBisect2,
    });
  }
  if (s === 'centre') {
    return solveCentreAngle({ aDeg: state.aDeg, bDeg: state.bDeg, cDeg: state.cDeg });
  }
  if (s === 'semi') {
    return solveSemicircle({ diamDeg: state.diamDeg, cDeg: state.cDeg });
  }
  if (s === 'same') {
    return solveSameSegment({ aDeg: state.aDeg, bDeg: state.bDeg, cDeg: state.cDeg, dDeg: state.dDeg });
  }
  if (s === 'opp') {
    return solveCyclicQuad({
      aDeg: state.aDeg,
      bDeg: state.bDeg,
      cDeg: state.cDeg,
      dDeg: state.dDeg,
      trapOABC: state.trapOABC,
    });
  }
  if (s === 'ext') {
    return solveCyclicExt({ aDeg: state.aDeg, bDeg: state.bDeg, cDeg: state.cDeg, dDeg: state.dDeg });
  }
  if (s === 'concyclic') {
    return solveConcyclicTest({
      aDeg: state.aDeg,
      bDeg: state.bDeg,
      cDeg: state.cDeg,
      dx: state.dx,
      dy: state.dy,
    });
  }
  if (s === 'rad') {
    return solveTangentRadius({ pDeg: state.pDeg });
  }
  if (s === 'kite') {
    return solveTangentKite({ kx: state.kx, ky: state.ky });
  }
  return solveAltSegment({
    pDeg: state.pDeg,
    qDeg: state.qDeg,
    rDeg: state.rDeg,
    side: state.side,
    limitT: state.limitT,
  });
}

function wrapDeg360(d) {
  return ((Number(d) % 360) + 360) % 360;
}

function sepDp(a, b, baseDp = 2) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) < 1e-6) return baseDp;
  for (let dp = baseDp; dp <= 4; dp++) {
    if (a.toFixed(dp) !== b.toFixed(dp)) return dp;
  }
  return 4;
}

function snapCircleDeg(d) {
  return normDeg(Math.round(d * 5) / 5);
}

function setTipAndAria(el, tip, aria) {
  if (!el) return;
  if (tip !== undefined) el.dataset.tip = tip;
  if (aria !== undefined) el.setAttribute('aria-label', aria);
}

function updateZoomUI() {
  const pctTxt = `${Math.round(state.zoom * 100)}%`;
  const rst = document.getElementById('btn-zoom-reset');
  const tog = document.getElementById('zoom-toggle-pct');
  if (rst) {
    rst.textContent = pctTxt;
    rst.classList.toggle('modified', Math.abs(state.zoom - 1) > 0.01);
  }
  if (tog) tog.textContent = pctTxt;
}

function updateVoiceButtonUI() {
  const L = state.lang;
  const btn = document.getElementById('btn-voice');
  const ico = document.getElementById('ico-voice');
  const txt = document.getElementById('voice-txt');
  if (btn) {
    btn.classList.toggle('voice-on', state.voiceEnabled);
    btn.setAttribute('aria-pressed', state.voiceEnabled ? 'true' : 'false');
    setTipAndAria(btn, tUi(L, 'tipVoice'), tUi(L, 'tipVoice'));
  }
  if (ico) ico.innerHTML = state.voiceEnabled ? ICON_VOL_ON : ICON_VOL_OFF;
  if (txt) txt.textContent = state.voiceEnabled ? tUi(L, 'btnVoiceOn') : tUi(L, 'btnVoiceOff');
}

function syncAudioStatusChip() {
  const el = document.getElementById('audio-status');
  if (!el) return;
  const L = state.lang;
  if (!state.tourActive || state.tourCompleted) {
    el.hidden = true;
    el.textContent = '';
    el.classList.remove('err');
    return;
  }
  if (!state.voiceEnabled) {
    el.hidden = false;
    el.textContent = tUi(L, 'audioMuted');
    el.classList.remove('err');
    return;
  }
  if (tourAudio.autoplayBlocked) {
    el.hidden = false;
    el.textContent = tUi(L, 'audioTapPlay');
    el.classList.remove('err');
    return;
  }
  if (tourAudio.state === AUDIO_STATES.LOADING || tourAudio.state === AUDIO_STATES.BUFFERING) {
    el.hidden = false;
    el.textContent = tUi(L, 'audioLoading');
    el.classList.remove('err');
    return;
  }
  if (!tourAudio.manifestLoaded || tourAudio.state === AUDIO_STATES.ERROR) {
    el.hidden = false;
    el.textContent = tUi(L, 'audioError');
    el.classList.add('err');
    return;
  }
  el.hidden = true;
  el.textContent = '';
  el.classList.remove('err');
}

function updatePlayButtonUI() {
  const L = state.lang;
  const isPlaying = (state.tourActive && !state.tourPaused && !state.tourCompleted) || state.demoPlaying;
  const ico = document.getElementById('ico-play');
  const txt = document.getElementById('play-txt');
  if (ico) ico.innerHTML = state.tourCompleted ? ICON_REPLAY : (isPlaying ? ICON_PAUSE : ICON_PLAY);
  if (txt) {
    txt.textContent = state.tourCompleted
      ? tUi(L, 'btnReplayTour')
      : (isPlaying ? tUi(L, 'btnPauseDemo') : (state.tourActive ? tUi(L, 'lblShortTour') : tUi(L, 'btnPlayDemo')));
  }
  const topBtn = document.getElementById('btn-tour');
  const topIco = document.getElementById('ico-tour-top');
  const topLbl = document.getElementById('lbl-short-tour');
  if (topBtn) {
    topBtn.classList.toggle('on', state.tourActive && !state.tourCompleted);
    topBtn.setAttribute('aria-pressed', state.tourActive && !state.tourPaused && !state.tourCompleted ? 'true' : 'false');
    setTipAndAria(topBtn, tUi(L, 'tipTour'), tUi(L, 'btnTour'));
  }
  if (topIco) topIco.innerHTML = state.tourCompleted ? ICON_REPLAY : (isPlaying && state.tourActive ? ICON_PAUSE : ICON_PLAY);
  if (topLbl) topLbl.textContent = state.tourCompleted ? tUi(L, 'btnReplayTour') : tUi(L, 'lblShortTour');
}

function getSubStartPct(stationIdx, sub, lang = state.lang) {
  const markers = getStationSubMarkers(stationIdx, lang);
  const found = markers.find((m) => m.sub === sub);
  return found ? found.pct : 0;
}

function renderStationMarkers() {
  const wrap = document.getElementById('scrub-markers');
  if (!wrap) return;
  const L = state.lang;
  const win = getStationWindowMs(state.station, L);
  const key = `${state.station}|${L}|${Math.round(win.durMs)}`;
  wrap.setAttribute('aria-label', tUi(L, 'ariaScrubMarkers'));
  if (key !== lastMarkerStructKey) {
    lastMarkerStructKey = key;
    const markers = getStationSubMarkers(state.station, L);
    wrap.innerHTML = '';
    for (const m of markers) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'scrub-mark'
        + (m.pct <= 4 ? ' edge-left' : m.pct >= 94 ? ' edge-right' : '');
      btn.dataset.sub = m.sub;
      btn.dataset.ms = String(Math.round(m.startMs));
      btn.style.setProperty('--pos', `${m.pct.toFixed(2)}%`);
      const label = `${m.roman} ${tUi(L, `sub_${m.sub}`)} · ${formatClock(m.localSec)}`;
      btn.title = label;
      btn.setAttribute('aria-label', label);
      btn.innerHTML = `<span class="sm-tag"><span class="sm-num">${m.roman}</span><span class="sm-time">${formatClock(m.localSec)}</span></span><span class="sm-tick" aria-hidden="true"></span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.tourActive) {
          seekTourToMs(m.startMs, { autoPlayAudio: !state.tourPaused && !state.tourCompleted });
        } else {
          goToStation(state.station, m.sub);
        }
      });
      wrap.appendChild(btn);
    }
  }
  for (const el of wrap.querySelectorAll('.scrub-mark')) {
    el.classList.toggle('active', el.dataset.sub === state.sub);
  }
}

function updateDemoProgressUI() {
  const L = state.lang;
  renderStationMarkers();
  const win = getStationWindowMs(state.station, L);
  const p = clamp(Number(state.demoProgress) || 0, 0, 100);
  const scrub = document.getElementById('demo-scrub');
  if (scrub && document.activeElement !== scrub && activeSliderId !== 'demo-scrub') {
    scrub.value = String(p.toFixed(1));
  }
  if (scrub) setRangePct(scrub);
  const badge = document.getElementById('demo-badge');
  if (badge) {
    const durSec = win.durMs / 1000;
    const localSec = state.tourActive
      ? clamp((state.tourElapsedMs - win.startMs) / 1000, 0, durSec)
      : (p / 100) * durSec;
    badge.textContent = `${formatClock(localSec)} / ${formatClock(durSec)}`;
  }
  const fill = document.getElementById('film-pfill');
  const thumb = document.getElementById('film-pthumb');
  if (fill) fill.style.width = `${p.toFixed(2)}%`;
  if (thumb) thumb.style.setProperty('--pct', `${p.toFixed(2)}%`);
}

function renderChromeText() {
  const L = state.lang;
  document.documentElement.lang = L;
  document.documentElement.dataset.theme = state.theme;
  document.title = `${tUi(L, 'appTitle')}｜${tUi(L, 'appSubtitle')}`;
  document.body.dataset.theatre = state.theatre ? '1' : '0';
  document.body.classList.toggle('theatre-mode', state.theatre);
  document.body.dataset.teacher = state.teacherMode ? '1' : '0';
  document.body.dataset.tour = state.tourActive ? '1' : '0';
  document.body.dataset.consoleMode = state.consoleMode;

  const titleEl = document.getElementById('ui-app-title');
  const titleText = tUi(L, 'appTitle');
  if (titleText.includes('•')) {
    const parts = titleText.split('•');
    const frag = document.createDocumentFragment();
    parts.forEach((part, idx) => {
      if (idx > 0) {
        const dot = document.createElement('span');
        dot.className = 'title-dot';
        dot.textContent = '•';
        frag.appendChild(dot);
      }
      if (part) frag.appendChild(document.createTextNode(part));
    });
    titleEl.replaceChildren(frag);
  } else {
    titleEl.textContent = titleText;
  }
  document.getElementById('ui-app-sub').textContent = tUi(L, 'appSubtitle');

  const btnCs = document.getElementById('btn-cheatsheet');
  setTipAndAria(btnCs, tUi(L, 'tipCheatSheet'), tUi(L, 'btnCheatSheet'));
  document.getElementById('lbl-short-cs').textContent = tUi(L, 'lblShortCheat');

  const btnNotes = document.getElementById('btn-notes');
  setTipAndAria(btnNotes, tUi(L, 'tipNotes'), tUi(L, 'btnNotes'));
  document.getElementById('lbl-short-notes').textContent = tUi(L, 'lblShortNotes');

  const btnQuiz = document.getElementById('btn-quiz');
  setTipAndAria(btnQuiz, tUi(L, 'tipQuiz'), tUi(L, 'btnQuiz'));
  document.getElementById('lbl-short-quiz').textContent = tUi(L, 'lblShortQuiz');

  const btnTele = document.getElementById('btn-telemetry-toggle');
  setTipAndAria(btnTele, tUi(L, 'tipTelemetry'), tUi(L, 'tipTelemetry'));
  btnTele.setAttribute('aria-expanded', state.mobileTeleOpen ? 'true' : 'false');
  btnTele.classList.toggle('on', state.mobileTeleOpen);
  document.getElementById('lbl-short-tele').textContent = tUi(L, 'lblShortTele');

  const btnTheme = document.getElementById('btn-theme');
  const nextThemeTip = state.theme === 'dark' ? tUi(L, 'tipThemeLight') : tUi(L, 'tipThemeDark');
  setTipAndAria(btnTheme, nextThemeTip, nextThemeTip);
  document.getElementById('ico-theme').innerHTML = state.theme === 'dark' ? ICON_SUN : ICON_MOON;
  document.getElementById('lbl-short-theme').textContent = state.theme === 'dark' ? tUi(L, 'lblShortThemeLight') : tUi(L, 'lblShortThemeDark');

  const btnTheatre = document.getElementById('btn-theatre');
  setTipAndAria(btnTheatre, tUi(L, 'tipTheatre'), tUi(L, 'btnTheatre'));
  btnTheatre.classList.toggle('on', state.theatre);
  btnTheatre.setAttribute('aria-pressed', state.theatre ? 'true' : 'false');
  document.getElementById('lbl-short-theatre').textContent = tUi(L, 'lblShortTheatre');

  const btnLang = document.getElementById('btn-lang');
  btnLang.textContent = tUi(L, 'btnLang');
  setTipAndAria(btnLang, tUi(L, 'tipLang'), tUi(L, 'tipLang'));

  document.getElementById('btn-theatre-exit').textContent = `✕ ${tUi(L, 'btnExitTheatre')}`;
  document.getElementById('btn-zoom-fit').textContent = tUi(L, 'zoomFit');
  updateZoomUI();

  document.getElementById('ui-drag-hint').textContent = tUi(L, 'scaleBadge');
  document.getElementById('ui-ctrl-title').textContent = tUi(L, 'ctrlTitle');
  document.getElementById('dock-tag-1').textContent = tUi(L, 'dockRow1');
  document.getElementById('dock-tag-2').textContent = tUi(L, 'dockRow2');

  const btnOpts = document.getElementById('btn-options');
  document.getElementById('options-btn-lbl').textContent = tUi(L, 'btnOptions');
  btnOpts.classList.toggle('on', state.optionsOpen);
  btnOpts.setAttribute('aria-expanded', state.optionsOpen ? 'true' : 'false');
  document.getElementById('options-popover').hidden = !state.optionsOpen;
  document.getElementById('opt-title').textContent = tUi(L, 'optTitle');

  const teacherBtn = document.getElementById('btn-teacher');
  teacherBtn.classList.toggle('on', state.teacherMode);
  teacherBtn.setAttribute('aria-checked', state.teacherMode ? 'true' : 'false');
  document.getElementById('opt-teacher-lbl').textContent = tUi(L, 'optTeacher');
  document.getElementById('opt-teacher-state').textContent = state.teacherMode ? tUi(L, 'optOn') : tUi(L, 'optOff');

  const tutorBtn = document.getElementById('btn-tutor-toggle');
  if (tutorBtn) {
    tutorBtn.classList.toggle('on', state.tutorEnabled);
    tutorBtn.setAttribute('aria-checked', state.tutorEnabled ? 'true' : 'false');
  }
  const optTutorLbl = document.getElementById('opt-tutor-lbl');
  if (optTutorLbl) optTutorLbl.textContent = tUi(L, 'optTutor');
  const optTutorState = document.getElementById('opt-tutor-state');
  if (optTutorState) optTutorState.textContent = state.tutorEnabled ? tUi(L, 'optOn') : tUi(L, 'optOff');
  const tutorCloseBtn = document.getElementById('btn-tutor-close');
  if (tutorCloseBtn) tutorCloseBtn.setAttribute('aria-label', tUi(L, 'tutorCloseAria'));

  document.getElementById('ui-preset-title').textContent = tUi(L, 'optPresets');
  document.getElementById('opt-cs-lbl').textContent = `⊞ ${tUi(L, 'btnCheatSheet')}`;

  setTipAndAria(document.getElementById('btn-prev-sub'), tUi(L, 'btnPrevSub'), tUi(L, 'btnPrevSub'));
  setTipAndAria(document.getElementById('btn-next-sub'), tUi(L, 'btnNextSub'), tUi(L, 'btnNextSub'));
  setTipAndAria(document.getElementById('btn-reset'), tUi(L, 'btnReset'), tUi(L, 'btnReset'));
  document.getElementById('reset-txt').textContent = tUi(L, 'btnReset');
  document.getElementById('btn-speed').textContent = `${state.demoSpeed}×`;
  const btnCm = document.getElementById('btn-console-mode');
  setTipAndAria(btnCm, tUi(L, 'tipConsoleMode'), tUi(L, 'tipConsoleMode'));
  btnCm.classList.toggle('on', state.consoleMode !== 'full');
  updateVoiceButtonUI();
  updatePlayButtonUI();
  updateDemoProgressUI();
  syncAudioStatusChip();
  syncTourCompleteBar();

  document.getElementById('ui-teacher-banner').textContent = tUi(L, 'teacherActive');
  document.getElementById('ui-disclaimer').textContent = tUi(L, 'disclaimerText');
  document.getElementById('ui-footer-brand').textContent = tUi(L, 'footerBrand');

  document.getElementById('cs-modal-title').textContent = tUi(L, 'cheatTitle');
  document.getElementById('cs-modal-sub').textContent = tUi(L, 'cheatSub');
  document.getElementById('cs-modal-hint').textContent = tUi(L, 'cheatHint');
  document.getElementById('btn-close-cs').textContent = tUi(L, 'btnClose');

  document.getElementById('quiz-modal-title').textContent = tUi(L, 'quizTitle');
  document.getElementById('btn-close-quiz').textContent = tUi(L, 'btnClose');
  document.getElementById('drawer-title').textContent = tUi(L, 'btnNotes');
  document.getElementById('btn-close-drawer').textContent = tUi(L, 'btnClose');
}

function syncPresetChipsActive() {
  const L = state.lang;
  const presetWrap = document.getElementById('preset-pills');
  if (presetLang !== L || presetWrap.children.length !== PRESETS_P1_P8.length) {
    presetWrap.innerHTML = '';
    for (const p of PRESETS_P1_P8) {
      const pb = document.createElement('button');
      pb.type = 'button';
      pb.className = 'pchip';
      pb.dataset.preset = p.id;
      pb.textContent = p.id;
      pb.title = L === 'en' ? p.title.en : p.title.zh;
      pb.onclick = () => {
        setOptionsOpen(false);
        applyPreset(p.id);
      };
      presetWrap.appendChild(pb);
    }
    presetLang = L;
  }
  for (const el of presetWrap.querySelectorAll('.pchip')) {
    el.classList.toggle('active', state.activePreset === el.dataset.preset);
  }
}

function renderDockAndSubs() {
  const L = state.lang;
  const dock = document.getElementById('station-dock');
  dock.innerHTML = '';
  for (let i = 0; i < 4; i++) {
    const m = state.mastery[`s${i}`];
    const done = m === 'explored' || m === 'mastered';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dock-pill pill-topic' + (state.station === i ? ' on' : '') + (done ? ' done' : '');
    b.innerHTML = `<span class="dock-num">${i + 1}</span><span>${tUi(L, `station${i}`)}</span>`;
    b.onclick = () => goToStation(i, STATION_SUBS[i][0]);
    dock.appendChild(b);
  }

  const subRow = document.getElementById('sub-row');
  subRow.innerHTML = '';
  STATION_SUBS[state.station].forEach((sub, idx) => {
    const sb = document.createElement('button');
    sb.type = 'button';
    sb.className = 'dock-pill pill-preset' + (state.sub === sub ? ' on' : '');
    sb.innerHTML = `<span class="dock-num">${['i', 'ii', 'iii'][idx] || idx + 1}</span><span>${tUi(L, `sub_${sub}`)}</span>`;
    sb.onclick = () => goToStation(state.station, sub);
    subRow.appendChild(sb);
  });

  syncPresetChipsActive();
}

function renderReasonBar(comp) {
  const L = state.lang;
  const base = SUB_REASON_MAP[state.sub] || SUB_REASON_MAP.centre;
  let en = base.en;
  let zh = base.zh;
  let badgeTxt = tUi(L, 'statusOk');
  let isTrap = false;

  if (state.sub === 'perp' && comp.offCentre) {
    if (comp.isThroughCentre) {
      isTrap = false;
      badgeTxt = tUi(L, 'statusOk');
    } else if (comp.isBisected) {
      isTrap = false;
      badgeTxt = tUi(L, 'statusSpecial');
    } else {
      isTrap = true;
      badgeTxt = tUi(L, 'statusTrap');
    }
  } else if (state.sub === 'bisect') {
    if (comp.showBisect1 === false || comp.showBisect2 === false) {
      isTrap = false;
      badgeTxt = tUi(L, 'lblStepSingle');
    } else if (comp.isParallel) {
      isTrap = true;
      badgeTxt = tUi(L, 'statusParallel');
    }
  } else if (state.sub === 'same' && !comp.sameArc) {
    en = 'opp. ∠s, cyclic quad.';
    zh = '圓內接四邊形對角（已跨弦）';
    isTrap = true;
    badgeTxt = tUi(L, 'statusTrap');
  } else if (state.sub === 'opp' && comp.trapOABC) {
    en = '∠ at centre twice ∠ at ⊙ce';
    zh = '圓心角兩倍於圓周角（非圓內接）';
    isTrap = true;
    badgeTxt = tUi(L, 'statusNotCyclic');
  } else if (state.sub === 'concyclic') {
    if (comp.isDegenerate) {
      en = 'collinear / degenerate points';
      zh = '三點共線或重合（非四邊形）';
      isTrap = true;
      badgeTxt = tUi(L, 'statusDegenerate');
    } else {
      if (comp.testMode === 'same_segment') {
        en = 'converse of ∠s in same segment';
        zh = '同弓形圓周角逆定理';
      }
      if (!comp.isConcyclic) {
        isTrap = true;
        badgeTxt = tUi(L, 'statusFalse');
      }
    }
  } else if (state.sub === 'alt' && !comp.isAtLimit) {
    en = 'ext. ∠, cyclic quad. → ∠ in alt. segment';
    zh = '圓內接外角滑向交錯弓形角';
  }

  document.getElementById('ui-reason-en').textContent = en;
  document.getElementById('ui-reason-zh').textContent = zh;
  const st = document.getElementById('ui-reason-status');
  st.textContent = badgeTxt;
  st.classList.toggle('trap', isTrap);

  const kicker = document.getElementById('ui-hud-kicker');
  const title = document.getElementById('ui-hud-title');
  const info = document.getElementById('sceneinfo');
  if (kicker) kicker.textContent = tUi(L, 'stationPrefix').replace('{n}', String(state.station + 1));
  if (title) title.textContent = `${tUi(L, `station${state.station}`)}：${tUi(L, `sub_${state.sub}`)}`;
  if (info) info.textContent = `${tUi(L, 'lblStationInfo').replace('{i}', String(state.station + 1))} · ${tUi(L, `sub_${state.sub}`)}`;

  const reasonBar = document.getElementById('reason-bar');
  if (reasonBar) {
    reasonBar.classList.toggle('tour-reason-pulse', Boolean(state.tourActive && lastTourFrame?.kpiPulse?.reason));
  }
}

function metricHtml(lbl, val, cls = '', pulse = false) {
  return `<div class="metric-box${pulse ? ' tour-pulse' : ''}"><div class="metric-lbl">${lbl}</div><div class="metric-val ${cls}">${val}</div></div>`;
}

function sliderCardHtml(id, lbl, valId, valText, min, max, step, val) {
  return `
    <label class="slider" for="${id}">
      <div class="slider-head">
        <span class="slabel">${lbl}</span>
        <span class="sval" id="${valId}">${valText}</span>
      </div>
      <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}">
    </label>`;
}

function setEqualPointD(deg) {
  const norm = normDeg(deg);
  if (state.lockEqual) {
    const abArc = lastComputed && Number.isFinite(lastComputed.abArc)
      ? lastComputed.abArc
      : Math.abs(signedAngleDiffDeg(state.chordA, state.chordB));
    state.chordC = normDeg(norm - abArc);
    state.equalD = null;
  } else {
    state.equalD = norm;
    state.spanDeg = clamp(Math.abs(signedAngleDiffDeg(state.chordC, norm)), 30, 180);
  }
}

function getCtrlStructKey() {
  return `${state.lang}|${state.sub}|${state.offCentre ? 1 : 0}|${state.lockEqual ? 1 : 0}|${state.trapOABC ? 1 : 0}|${state.threePtMode ? 1 : 0}|${state.hideCentre ? 1 : 0}`;
}

function syncControlStructure(comp) {
  const key = getCtrlStructKey();
  if (key === lastCtrlStructKey) return;
  lastCtrlStructKey = key;

  const L = state.lang;
  const grp = document.getElementById('ctrl-group');
  const s = state.sub;
  let cards = '';
  let actions = '';

  if (s === 'perp') {
    cards =
      sliderCardHtml('rng-chorda', tUi(L, 'lblChordA'), 'val-chorda', formatAngle(state.chordA, 0), 0, 360, 1, Math.round(wrapDeg360(state.chordA))) +
      sliderCardHtml('rng-chordb', tUi(L, 'lblChordB'), 'val-chordb', formatAngle(state.chordB, 0), 0, 360, 1, Math.round(wrapDeg360(state.chordB))) +
      (state.offCentre ? sliderCardHtml('rng-refx', tUi(L, 'lblRefOffset'), 'val-refx', formatNum(state.refX), -3.0, 3.0, 0.05, state.refX) : '');
    actions = `
      <label class="toggle-row trap-box">
        <input type="checkbox" id="chk-offcentre" ${state.offCentre ? 'checked' : ''}>
        <span>${tUi(L, 'lblOffCentre')}</span>
      </label>`;
  } else if (s === 'equal') {
    cards =
      sliderCardHtml('rng-chorda', tUi(L, 'lblChordA'), 'val-chorda', formatAngle(state.chordA, 0), 0, 360, 1, Math.round(wrapDeg360(state.chordA))) +
      sliderCardHtml('rng-chordc', tUi(L, 'lblChordC'), 'val-chordc', formatAngle(state.chordC, 0), 0, 360, 1, Math.round(wrapDeg360(state.chordC))) +
      sliderCardHtml('rng-equald', tUi(L, 'lblChordD'), 'val-equald', formatAngle(comp.dDeg, 0), 0, 360, 1, Math.round(wrapDeg360(comp.dDeg))) +
      (!state.lockEqual ? sliderCardHtml('rng-span', tUi(L, 'lblChordSpan'), 'val-span', formatAngle(comp.effSpan, 0), 30, 180, 1, Math.round(comp.effSpan)) : '');
    actions = `
      <label class="toggle-row">
        <input type="checkbox" id="chk-lockeq" ${state.lockEqual ? 'checked' : ''}>
        <span>${tUi(L, 'lblLockEqual')}</span>
      </label>`;
  } else if (s === 'bisect') {
    const ch1Lbl = state.threePtMode ? tUi(L, 'btnShowPQ') : tUi(L, 'btnShowAB');
    const ch2Lbl = state.threePtMode ? tUi(L, 'btnShowPR') : tUi(L, 'btnShowCD');
    const l1Lbl = state.threePtMode ? tUi(L, 'btnShowL1PQ') : tUi(L, 'btnShowL1AB');
    const l2Lbl = state.threePtMode ? tUi(L, 'btnShowL2PR') : tUi(L, 'btnShowL2CD');
    const l1Tip = state.threePtMode ? tUi(L, 'tipShowL1PQ') : tUi(L, 'tipShowL1AB');
    const l2Tip = state.threePtMode ? tUi(L, 'tipShowL2PR') : tUi(L, 'tipShowL2CD');
    if (state.threePtMode) {
      cards =
        sliderCardHtml('rng-chorda', tUi(L, 'lblPtP'), 'val-chorda', formatAngle(state.chordA, 0), 0, 360, 1, Math.round(wrapDeg360(state.chordA))) +
        sliderCardHtml('rng-chordb', tUi(L, 'lblPtQ'), 'val-chordb', formatAngle(state.chordB, 0), 0, 360, 1, Math.round(wrapDeg360(state.chordB))) +
        sliderCardHtml('rng-chordd', tUi(L, 'lblPtR'), 'val-chordd', formatAngle(state.chordD, 0), 0, 360, 1, Math.round(wrapDeg360(state.chordD)));
    } else {
      cards =
        sliderCardHtml('rng-chorda', tUi(L, 'lblChordA'), 'val-chorda', formatAngle(state.chordA, 0), 0, 360, 1, Math.round(wrapDeg360(state.chordA))) +
        sliderCardHtml('rng-chordb', tUi(L, 'lblChordB'), 'val-chordb', formatAngle(state.chordB, 0), 0, 360, 1, Math.round(wrapDeg360(state.chordB))) +
        sliderCardHtml('rng-chordd', tUi(L, 'lblChordD'), 'val-chordd', formatAngle(state.chordD, 0), 0, 360, 1, Math.round(wrapDeg360(state.chordD)));
    }
    actions = `
      <button type="button" class="vis-btn vis-c1 ${state.showChord1 ? 'active' : ''}" id="btn-toggle-ch1" aria-pressed="${state.showChord1 ? 'true' : 'false'}">
        <span class="vis-dot" aria-hidden="true"></span>
        <span class="vis-lbl">${ch1Lbl}</span>
        <span class="vis-ico" aria-hidden="true">${state.showChord1 ? '✓' : '○'}</span>
      </button>
      <button type="button" class="vis-btn vis-c1 vis-bisect ${state.showBisect1 ? 'active' : ''}" id="btn-toggle-l1" aria-pressed="${state.showBisect1 ? 'true' : 'false'}" title="${l1Tip}">
        <span class="vis-dash" aria-hidden="true"></span>
        <span class="vis-lbl">${l1Lbl}</span>
        <span class="vis-ico" aria-hidden="true">${state.showBisect1 ? '✓' : '○'}</span>
      </button>
      <button type="button" class="vis-btn vis-c2 ${state.showChord2 ? 'active' : ''}" id="btn-toggle-ch2" aria-pressed="${state.showChord2 ? 'true' : 'false'}">
        <span class="vis-dot" aria-hidden="true"></span>
        <span class="vis-lbl">${ch2Lbl}</span>
        <span class="vis-ico" aria-hidden="true">${state.showChord2 ? '✓' : '○'}</span>
      </button>
      <button type="button" class="vis-btn vis-c2 vis-bisect ${state.showBisect2 ? 'active' : ''}" id="btn-toggle-l2" aria-pressed="${state.showBisect2 ? 'true' : 'false'}" title="${l2Tip}">
        <span class="vis-dash" aria-hidden="true"></span>
        <span class="vis-lbl">${l2Lbl}</span>
        <span class="vis-ico" aria-hidden="true">${state.showBisect2 ? '✓' : '○'}</span>
      </button>
      <label class="toggle-row">
        <input type="checkbox" id="chk-threept" ${state.threePtMode ? 'checked' : ''}>
        <span>${tUi(L, 'lblThreePtMode')}</span>
      </label>
      <label class="toggle-row">
        <input type="checkbox" id="chk-hidecentre" ${state.hideCentre ? 'checked' : ''}>
        <span>${tUi(L, 'lblHideCentre')}</span>
      </label>
      <button type="button" class="btn trap-btn" id="btn-parallel-trap">${tUi(L, 'btnParallelTrap')}</button>`;
  } else if (s === 'centre') {
    cards =
      sliderCardHtml('rng-adeg', tUi(L, 'lblAngleA'), 'val-adeg', formatAngle(state.aDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.aDeg))) +
      sliderCardHtml('rng-cdeg', tUi(L, 'lblAngleC'), 'val-cdeg', formatAngle(state.cDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.cDeg)));
  } else if (s === 'semi') {
    cards =
      sliderCardHtml('rng-diamdeg', tUi(L, 'lblDiamDeg'), 'val-diamdeg', formatAngle(state.diamDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.diamDeg))) +
      sliderCardHtml('rng-cdeg', tUi(L, 'lblAngleC'), 'val-cdeg', formatAngle(state.cDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.cDeg)));
  } else if (s === 'same' || s === 'ext') {
    cards =
      sliderCardHtml('rng-adeg', tUi(L, 'lblAngleA'), 'val-adeg', formatAngle(state.aDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.aDeg))) +
      sliderCardHtml('rng-ddeg', tUi(L, 'lblAngleD'), 'val-ddeg', formatAngle(state.dDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.dDeg)));
  } else if (s === 'opp') {
    cards = state.trapOABC
      ? sliderCardHtml('rng-adeg', tUi(L, 'lblAngleA'), 'val-adeg', formatAngle(state.aDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.aDeg))) +
        sliderCardHtml('rng-bdeg', tUi(L, 'lblAngleB'), 'val-bdeg', formatAngle(state.bDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.bDeg)))
      : sliderCardHtml('rng-adeg', tUi(L, 'lblAngleA'), 'val-adeg', formatAngle(state.aDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.aDeg))) +
        sliderCardHtml('rng-ddeg', tUi(L, 'lblAngleD'), 'val-ddeg', formatAngle(state.dDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.dDeg)));
    actions = `
      <label class="toggle-row trap-box">
        <input type="checkbox" id="chk-oabc" ${state.trapOABC ? 'checked' : ''}>
        <span>${tUi(L, 'lblTrapOABC')}</span>
      </label>`;
  } else if (s === 'concyclic') {
    const od = Math.hypot(state.dx, state.dy);
    const dAng = wrapDeg360((Math.atan2(state.dy, state.dx) * 180) / Math.PI);
    cards =
      sliderCardHtml('rng-od', tUi(L, 'lblDistOD'), 'val-od', formatNum(od), 1.5, 8.5, 0.05, od.toFixed(2)) +
      sliderCardHtml('rng-dang', tUi(L, 'lblAngleOD'), 'val-dang', formatAngle(dAng, 0), 0, 360, 1, Math.round(dAng));
    actions = `<button type="button" class="btn accent" id="btn-snap-circle">${tUi(L, 'btnSnapCircle')}</button>`;
  } else if (s === 'rad') {
    cards = sliderCardHtml('rng-pdeg', tUi(L, 'lblAngleP'), 'val-pdeg', formatAngle(state.pDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.pDeg)));
  } else if (s === 'kite') {
    const kAng = wrapDeg360((Math.atan2(state.ky, state.kx) * 180) / Math.PI);
    cards =
      sliderCardHtml('rng-distk', tUi(L, 'lblDistK'), 'val-distk', formatNum(comp.distOK), 5.9, 13.0, 0.05, comp.distOK.toFixed(2)) +
      sliderCardHtml('rng-kang', tUi(L, 'lblAngleK'), 'val-kang', formatAngle(kAng, 0), 0, 360, 1, Math.round(kAng));
  } else {
    cards =
      sliderCardHtml('rng-pdeg', tUi(L, 'lblAngleP'), 'val-pdeg', formatAngle(state.pDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.pDeg))) +
      sliderCardHtml('rng-rdeg', tUi(L, 'lblAngleR'), 'val-rdeg', formatAngle(state.rDeg, 0), 0, 360, 1, Math.round(wrapDeg360(state.rDeg))) +
      sliderCardHtml('rng-limitt', tUi(L, 'lblLimitProof'), 'val-limitt', state.limitT.toFixed(2), 0, 1, 0.005, state.limitT);
    actions = `
      <button type="button" class="sbtn ${state.side === 'right' ? 'active' : ''}" id="btn-side-r">${tUi(L, 'lblSideRight')}</button>
      <button type="button" class="sbtn ${state.side === 'left' ? 'active' : ''}" id="btn-side-l">${tUi(L, 'lblSideLeft')}</button>
      <button type="button" class="btn accent" id="btn-play-limit">${limitPlaying ? tUi(L, 'btnPauseLimit') : tUi(L, 'btnPlayLimit')}</button>`;
  }

  grp.innerHTML = `<div class="ctrl-row">${cards}</div>${actions ? `<div class="ctrl-actions">${actions}</div>` : ''}`;
  grp.querySelectorAll('input[type="range"]').forEach(setRangePct);

  const bind = (id, ev, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener(ev, fn);
  };
  const bindSlider = (id, onVal) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', () => { activeSliderId = id; });
    el.addEventListener('focus', () => { activeSliderId = id; });
    el.addEventListener('pointerup', () => { if (activeSliderId === id) activeSliderId = null; });
    el.addEventListener('pointercancel', () => { if (activeSliderId === id) activeSliderId = null; });
    el.addEventListener('blur', () => { if (activeSliderId === id) activeSliderId = null; });
    el.addEventListener('input', (e) => {
      stopDemoAnim();
      state.activePreset = null;
      setRangePct(el);
      syncPresetChipsActive();
      onVal(Number(e.target.value));
      drawLiveUpdate();
    });
    el.addEventListener('change', () => {
      if (activeSliderId === id) activeSliderId = null;
      markExplored();
    });
  };

  bind('chk-offcentre', 'change', (e) => { stopDemoAnim(); state.activePreset = null; state.offCentre = e.target.checked; markExplored(); drawAll(); });
  bindSlider('rng-chorda', (v) => { state.chordA = v; });
  bindSlider('rng-chordb', (v) => { state.chordB = v; });
  bindSlider('rng-chordc', (v) => {
    state.chordC = v;
    if (state.sub === 'equal') {
      if (state.lockEqual) state.equalD = null;
      else if (state.equalD !== null) state.spanDeg = clamp(Math.abs(signedAngleDiffDeg(v, state.equalD)), 30, 180);
    }
  });
  bindSlider('rng-equald', (v) => { setEqualPointD(v); });
  bindSlider('rng-chordd', (v) => { state.chordD = v; });
  bind('btn-toggle-ch1', 'click', () => {
    stopDemoAnim();
    state.activePreset = null;
    state.showChord1 = !state.showChord1;
    markExplored();
    drawAll();
  });
  bind('btn-toggle-ch2', 'click', () => {
    stopDemoAnim();
    state.activePreset = null;
    state.showChord2 = !state.showChord2;
    markExplored();
    drawAll();
  });
  bind('btn-toggle-l1', 'click', () => {
    stopDemoAnim();
    state.activePreset = null;
    state.showBisect1 = !state.showBisect1;
    markExplored();
    drawAll();
  });
  bind('btn-toggle-l2', 'click', () => {
    stopDemoAnim();
    state.activePreset = null;
    state.showBisect2 = !state.showBisect2;
    markExplored();
    drawAll();
  });
  bind('chk-threept', 'change', (e) => {
    stopDemoAnim();
    state.activePreset = null;
    state.threePtMode = e.target.checked;
    if (state.threePtMode) {
      state.chordA = 142;
      state.chordB = 208;
      state.chordD = 48;
    }
    markExplored();
    drawAll();
  });
  bind('chk-hidecentre', 'change', (e) => {
    stopDemoAnim();
    state.activePreset = null;
    state.hideCentre = e.target.checked;
    markExplored();
    drawAll();
  });
  bind('btn-parallel-trap', 'click', () => {
    stopDemoAnim();
    state.activePreset = null;
    state.threePtMode = false;
    state.showChord1 = true;
    state.showChord2 = true;
    state.showBisect1 = true;
    state.showBisect2 = true;
    state.chordA = 145;
    state.chordB = 35;
    state.chordC = 215;
    state.chordD = 325;
    markExplored();
    drawAll();
  });
  bindSlider('rng-refx', (v) => { state.refX = v; });
  bind('chk-lockeq', 'change', (e) => {
    stopDemoAnim();
    state.activePreset = null;
    state.lockEqual = e.target.checked;
    if (state.lockEqual) {
      state.equalD = null;
    } else {
      state.equalD = lastComputed ? lastComputed.dDeg : normDeg(state.chordC + state.spanDeg);
    }
    markExplored();
    drawAll();
  });
  bindSlider('rng-span', (v) => { state.spanDeg = v; state.equalD = null; });
  bindSlider('rng-adeg', (v) => { state.aDeg = v; });
  bindSlider('rng-diamdeg', (v) => { state.diamDeg = v; });
  bindSlider('rng-bdeg', (v) => { state.bDeg = v; });
  bindSlider('rng-cdeg', (v) => { state.cDeg = v; });
  bindSlider('rng-ddeg', (v) => { state.dDeg = v; });
  bind('chk-oabc', 'change', (e) => {
    stopDemoAnim();
    state.activePreset = null;
    state.trapOABC = e.target.checked;
    if (state.trapOABC) {
      state.aDeg = 205;
      state.bDeg = 75;
      state.cDeg = 345;
    } else {
      state.aDeg = 148;
      state.bDeg = 222;
      state.cDeg = 322;
      state.dDeg = 52;
    }
    markExplored();
    drawAll();
  });
  bindSlider('rng-od', (d) => {
    const ang = Math.atan2(state.dy, state.dx);
    state.dx = d * Math.cos(ang);
    state.dy = d * Math.sin(ang);
  });
  bindSlider('rng-dang', (deg) => {
    const d = Math.max(0.5, Math.hypot(state.dx, state.dy));
    const rad = (deg * Math.PI) / 180;
    state.dx = d * Math.cos(rad);
    state.dy = d * Math.sin(rad);
  });
  bind('btn-snap-circle', 'click', () => {
    if (lastComputed && lastComputed.snapD) {
      stopDemoAnim();
      state.activePreset = null;
      state.dx = lastComputed.snapD.x;
      state.dy = lastComputed.snapD.y;
      syncPresetChipsActive();
      markExplored();
      drawLiveUpdate();
    }
  });
  bindSlider('rng-pdeg', (v) => { state.pDeg = v; });
  bindSlider('rng-distk', (d) => {
    const curAng = Math.atan2(state.ky, state.kx);
    state.kx = d * Math.cos(curAng);
    state.ky = d * Math.sin(curAng);
  });
  bindSlider('rng-kang', (deg) => {
    const d = Math.max(5.9, Math.hypot(state.kx, state.ky));
    const rad = (deg * Math.PI) / 180;
    state.kx = d * Math.cos(rad);
    state.ky = d * Math.sin(rad);
  });
  bind('btn-side-r', 'click', () => {
    stopDemoAnim();
    state.activePreset = null;
    state.side = 'right';
    state.limitT = 1;
    state.demoProgress = 100;
    stopLimitAnim();
    syncPresetChipsActive();
    markExplored();
    drawLiveUpdate();
  });
  bind('btn-side-l', 'click', () => {
    stopDemoAnim();
    state.activePreset = null;
    state.side = 'left';
    state.limitT = 1;
    state.demoProgress = 100;
    stopLimitAnim();
    syncPresetChipsActive();
    markExplored();
    drawLiveUpdate();
  });
  bindSlider('rng-limitt', (v) => {
    stopLimitAnim();
    state.limitT = v;
    state.demoProgress = clamp(v * 100, 0, 100);
    if (v < 0.999) state.side = 'right';
  });
  bind('btn-play-limit', 'click', toggleLimitAnim);
  bindSlider('rng-rdeg', (v) => { state.rDeg = v; });
}

function getAltFormulaText(comp) {
  if (!comp.isAtLimit) {
    return `S → P (${comp.limitT.toFixed(2)}): ∠EPQ = ∠SRQ = ${formatAngle(comp.secantExtDeg)}`;
  }
  const tanLbl = comp.activeTanSide === 'right' ? 'T_R' : 'T_L';
  const isPQ = comp.side === 'right';
  const pairTxt = isPQ
    ? `∠${tanLbl}PQ = ∠PRQ`
    : `∠${tanLbl}PR = ∠PQR`;
  return `${pairTxt} = ${formatAngle(comp.tanChordDeg)}`;
}

function syncSliderControl(id, value, valId, text) {
  const lbl = document.getElementById(valId);
  if (lbl) lbl.textContent = text;
  const el = document.getElementById(id);
  if (el) {
    if (document.activeElement !== el && activeSliderId !== id) {
      el.value = String(value);
    }
    setRangePct(el);
  }
}

function updateReadoutsAndValues(comp) {
  const L = state.lang;
  const grid = document.getElementById('metric-grid');
  const form = document.getElementById('formula-card');

  let mHtml = '';
  let fHtml = '';
  let fText = null;
  const s = state.sub;

  if (s === 'perp') {
    if (comp.offCentre) {
      const dp = comp.isBisected ? 2 : sepDp(comp.distAF, comp.distFB, 2);
      const cls = comp.isBisected ? 'ok' : 'warn';
      mHtml =
        metricHtml('AF', formatNum(comp.distAF, dp), cls) +
        metricHtml('FB', formatNum(comp.distFB, dp), cls) +
        metricHtml('PF', formatNum(comp.distPF)) +
        metricHtml('AM = MB', formatNum(comp.distAM));
      if (comp.isThroughCentre) {
        fText = `AF = ${formatNum(comp.distAF, dp)} = FB = ${formatNum(comp.distFB)}  (P = O)`;
      } else if (comp.isBisected) {
        fText = L === 'en'
          ? `AF = FB = ${formatNum(comp.distAF, dp)}  (special: PF passes through O)`
          : `AF = FB = ${formatNum(comp.distAF, dp)}（特例：直線 PF 過 O）`;
      } else {
        fText = `AF = ${formatNum(comp.distAF, dp)} ≠ FB = ${formatNum(comp.distFB, dp)}  (P ≠ O)`;
      }
    } else {
      mHtml =
        metricHtml('AM = MB', formatNum(comp.distAM), 'ok') +
        metricHtml('OM (d)', formatNum(comp.distOM)) +
        metricHtml('AB', formatNum(comp.chordLen)) +
        metricHtml('∠OMA', formatAngle(comp.angleAtM), 'ok');
      fText = `r² = d² + (AB/2)²  ⇒  ${formatNum(comp.pythLHS)} = ${formatNum(comp.pythRHS)}`;
    }
    syncSliderControl('rng-chorda', Math.round(wrapDeg360(comp.aDeg)), 'val-chorda', formatAngle(comp.aDeg, 0));
    syncSliderControl('rng-chordb', Math.round(wrapDeg360(comp.bDeg)), 'val-chordb', formatAngle(comp.bDeg, 0));
    syncSliderControl('rng-refx', comp.P.x, 'val-refx', formatNum(comp.P.x));
    const chk = document.getElementById('chk-offcentre');
    if (chk) chk.checked = Boolean(state.offCentre);
  } else if (s === 'equal') {
    const lenDp = comp.chordsEqual ? 2 : sepDp(comp.lenAB, comp.lenCD, 2);
    const dDp = comp.chordsEqual ? 2 : sepDp(comp.d1, comp.d2, 2);
    mHtml =
      metricHtml('AB', formatNum(comp.lenAB, lenDp)) +
      metricHtml('CD', formatNum(comp.lenCD, lenDp), comp.chordsEqual ? 'ok' : '') +
      metricHtml('d₁ (OM₁)', formatNum(comp.d1, dDp)) +
      metricHtml('d₂ (OM₂)', formatNum(comp.d2, dDp), comp.equidistant ? 'ok' : 'warn');
    fText = comp.chordsEqual
      ? `AB = CD = ${formatNum(comp.lenAB, lenDp)}  ⇔  d₁ = d₂ = ${formatNum(comp.d1, dDp)}`
      : `d₂ ${comp.d2 < comp.d1 ? '<' : '>'} d₁  ⇒  CD ${comp.lenCD > comp.lenAB ? '>' : '<'} AB`;
    syncSliderControl('rng-chorda', Math.round(wrapDeg360(comp.aDeg)), 'val-chorda', formatAngle(comp.aDeg, 0));
    syncSliderControl('rng-chordc', Math.round(wrapDeg360(comp.cDeg)), 'val-chordc', formatAngle(comp.cDeg, 0));
    syncSliderControl('rng-equald', Math.round(wrapDeg360(comp.dDeg)), 'val-equald', formatAngle(comp.dDeg, 0));
    syncSliderControl('rng-span', Math.round(comp.effSpan), 'val-span', formatAngle(comp.effSpan, 0));
    const chk = document.getElementById('chk-lockeq');
    if (chk) chk.checked = Boolean(state.lockEqual);
  } else if (s === 'bisect') {
    const showCh1 = comp.showChord1 !== false;
    const showCh2 = comp.showChord2 !== false;
    const showL1 = comp.showBisect1 !== false;
    const showL2 = comp.showBisect2 !== false;
    const bothBisectors = showL1 && showL2;
    const lenDp = comp.chordsEqual ? 2 : sepDp(comp.lenAB, comp.lenCD, 2);
    const l1Lbl = comp.threePtMode ? 'PQ' : 'AB';
    const l2Lbl = comp.threePtMode ? 'PR' : 'CD';
    const sym = comp.chordsEqual ? '=' : '≠';
    mHtml =
      metricHtml(l1Lbl, showCh1 ? formatNum(comp.lenAB, lenDp) : tUi(L, 'lblHidden'), showCh1 ? '' : 'dim') +
      metricHtml(l2Lbl, showCh2 ? formatNum(comp.lenCD, lenDp) : tUi(L, 'lblHidden'), showCh2 ? '' : 'dim') +
      metricHtml(
        tUi(L, 'lblBisectInter'),
        !bothBisectors
          ? tUi(L, 'lblNeedBisectors')
          : (comp.isParallel ? tUi(L, 'lblParallelOverlap') : (comp.hideCentre ? '?' : 'O(0, 0)')),
        !bothBisectors ? '' : (comp.isParallel ? 'warn' : 'ok'),
      ) +
      metricHtml(
        tUi(L, 'lblBisectAngle'),
        bothBisectors ? formatAngle(comp.angleBetweenDeg, 1) : '—',
        bothBisectors && comp.isParallel ? 'warn' : '',
      );
    if (!showCh1 && !showCh2 && !showL1 && !showL2) {
      fText = L === 'en'
        ? `Toggle chord or perp. bisector buttons below to reveal step by step`
        : `按下方按鈕逐步顯示弦或垂直平分線 L₁、L₂`;
    } else if (!showL1 && !showL2) {
      fText = comp.threePtMode
        ? (L === 'en'
          ? `PQ = ${formatNum(comp.lenAB, lenDp)}, PR = ${formatNum(comp.lenCD, lenDp)}  ·  Toggle L₁, L₂ below`
          : `PQ = ${formatNum(comp.lenAB, lenDp)}, PR = ${formatNum(comp.lenCD, lenDp)}  ·  按下方開啟 L₁、L₂`)
        : (L === 'en'
          ? `AB ${sym} CD  ·  Toggle L₁, L₂ below`
          : `AB ${sym} CD  ·  按下方開啟 L₁、L₂`);
    } else if (showL1 && !showL2) {
      fText = L === 'en'
        ? `Step 1: O ∈ L₁  (${comp.L1.eq})`
        : `步驟 1：圓心 O ∈ L₁（${comp.L1.eq}）`;
    } else if (!showL1 && showL2) {
      fText = L === 'en'
        ? `Step 1: O ∈ L₂  (${comp.L2.eq})`
        : `步驟 1：圓心 O ∈ L₂（${comp.L2.eq}）`;
    } else if (comp.isParallel) {
      fText = L === 'en'
        ? 'AB ∥ CD  ⇒  L₁ and L₂ coincide (no unique O)'
        : 'AB ∥ CD  ⇒  兩條中垂線重疊（無唯一圓心）';
    } else if (comp.threePtMode) {
      fText = `L₁: ${comp.L1.eq}  |  L₂: ${comp.L2.eq}  ⇒  O(0, 0), r = ${formatNum(comp.r, 0)}`;
    } else {
      fText = `AB ${sym} CD  ⇒  L₁ ∩ L₂ = ${comp.hideCentre ? '?' : 'O(0, 0)'}`;
    }
    syncSliderControl('rng-chorda', Math.round(wrapDeg360(comp.aDeg)), 'val-chorda', formatAngle(comp.aDeg, 0));
    syncSliderControl('rng-chordb', Math.round(wrapDeg360(comp.bDeg)), 'val-chordb', formatAngle(comp.bDeg, 0));
    syncSliderControl('rng-chordd', Math.round(wrapDeg360(comp.dDeg)), 'val-chordd', formatAngle(comp.dDeg, 0));
    const chk3 = document.getElementById('chk-threept');
    if (chk3) chk3.checked = Boolean(state.threePtMode);
    const chkh = document.getElementById('chk-hidecentre');
    if (chkh) chkh.checked = Boolean(state.hideCentre);
    const btn1 = document.getElementById('btn-toggle-ch1');
    if (btn1) {
      btn1.classList.toggle('active', showCh1);
      btn1.setAttribute('aria-pressed', showCh1 ? 'true' : 'false');
      const lbl1 = btn1.querySelector('.vis-lbl');
      const ico1 = btn1.querySelector('.vis-ico');
      if (lbl1) lbl1.textContent = comp.threePtMode ? tUi(L, 'btnShowPQ') : tUi(L, 'btnShowAB');
      if (ico1) ico1.textContent = showCh1 ? '✓' : '○';
    }
    const btn2 = document.getElementById('btn-toggle-ch2');
    if (btn2) {
      btn2.classList.toggle('active', showCh2);
      btn2.setAttribute('aria-pressed', showCh2 ? 'true' : 'false');
      const lbl2 = btn2.querySelector('.vis-lbl');
      const ico2 = btn2.querySelector('.vis-ico');
      if (lbl2) lbl2.textContent = comp.threePtMode ? tUi(L, 'btnShowPR') : tUi(L, 'btnShowCD');
      if (ico2) ico2.textContent = showCh2 ? '✓' : '○';
    }
    const btnL1 = document.getElementById('btn-toggle-l1');
    if (btnL1) {
      btnL1.classList.toggle('active', showL1);
      btnL1.setAttribute('aria-pressed', showL1 ? 'true' : 'false');
      btnL1.title = comp.threePtMode ? tUi(L, 'tipShowL1PQ') : tUi(L, 'tipShowL1AB');
      const lblL1 = btnL1.querySelector('.vis-lbl');
      const icoL1 = btnL1.querySelector('.vis-ico');
      if (lblL1) lblL1.textContent = comp.threePtMode ? tUi(L, 'btnShowL1PQ') : tUi(L, 'btnShowL1AB');
      if (icoL1) icoL1.textContent = showL1 ? '✓' : '○';
    }
    const btnL2 = document.getElementById('btn-toggle-l2');
    if (btnL2) {
      btnL2.classList.toggle('active', showL2);
      btnL2.setAttribute('aria-pressed', showL2 ? 'true' : 'false');
      btnL2.title = comp.threePtMode ? tUi(L, 'tipShowL2PR') : tUi(L, 'tipShowL2CD');
      const lblL2 = btnL2.querySelector('.vis-lbl');
      const icoL2 = btnL2.querySelector('.vis-ico');
      if (lblL2) lblL2.textContent = comp.threePtMode ? tUi(L, 'btnShowL2PR') : tUi(L, 'btnShowL2CD');
      if (icoL2) icoL2.textContent = showL2 ? '✓' : '○';
    }
  } else if (s === 'centre') {
    const shapeKey = comp.shapeKind === 'arrow' ? 'shapeArrow'
      : comp.shapeKind === 'overlap' ? 'shapeOverlap'
      : comp.shapeKind === 'reflex' ? 'shapeReflex'
      : 'shapeSemi';
    mHtml =
      metricHtml(comp.isReflex ? tUi(L, 'lblReflexAOB') : '∠AOB', formatAngle(comp.centralDeg), comp.isReflex ? 'warn' : '') +
      metricHtml('∠ACB', formatAngle(comp.inscribedDeg), 'ok') +
      metricHtml('∠AOB / ∠ACB', '2.00×') +
      metricHtml(tUi(L, 'lblShape'), tUi(L, shapeKey));
    fText = `${formatAngle(comp.centralDeg)} = 2 × ${formatAngle(comp.inscribedDeg)}`;
    syncSliderControl('rng-adeg', Math.round(wrapDeg360(comp.aDeg)), 'val-adeg', formatAngle(comp.aDeg, 0));
    syncSliderControl('rng-cdeg', Math.round(wrapDeg360(comp.cDeg)), 'val-cdeg', formatAngle(comp.cDeg, 0));
  } else if (s === 'semi') {
    mHtml =
      metricHtml('∠ACB', formatAngle(comp.angleC), 'ok') +
      metricHtml('∠CAB', formatAngle(comp.angleA)) +
      metricHtml('∠CBA', formatAngle(comp.angleB)) +
      metricHtml('Σ △ABC', formatAngle(comp.sumCheck), 'ok');
    fText = `AB = 2R = ${formatNum(2 * comp.r)}  ⇒  ∠ACB = 90°  (C ≠ A, B)`;
    syncSliderControl('rng-diamdeg', Math.round(wrapDeg360(comp.aDeg)), 'val-diamdeg', formatAngle(comp.aDeg, 0));
    syncSliderControl('rng-cdeg', Math.round(wrapDeg360(comp.cDeg)), 'val-cdeg', formatAngle(comp.cDeg, 0));
  } else if (s === 'same') {
    mHtml =
      metricHtml('∠ACB', formatAngle(comp.angleC), 'ok') +
      metricHtml('∠ADB', formatAngle(comp.angleD), comp.sameArc ? 'ok' : 'warn') +
      metricHtml(comp.sameArc ? '|∠C−∠D|' : '∠C+∠D', comp.sameArc ? formatAngle(comp.diffDeg) : formatAngle(comp.sumDeg)) +
      metricHtml(L === 'en' ? 'Arc AB' : '弧 AB', formatAngle(comp.arcABDeg));
    fText = comp.sameArc
      ? (L === 'en' ? `Same arc: ∠ACB = ∠ADB = ${formatAngle(comp.angleC)}` : `同弓形：∠ACB = ∠ADB = ${formatAngle(comp.angleC)}`)
      : (L === 'en' ? `Opposite arcs: ∠ACB + ∠ADB = ${formatAngle(comp.sumDeg)} = 180°` : `相反兩側：∠ACB + ∠ADB = ${formatAngle(comp.sumDeg)} = 180°`);
    syncSliderControl('rng-adeg', Math.round(wrapDeg360(comp.aDeg)), 'val-adeg', formatAngle(comp.aDeg, 0));
    syncSliderControl('rng-ddeg', Math.round(wrapDeg360(comp.dDeg)), 'val-ddeg', formatAngle(comp.dDeg, 0));
  } else if (s === 'opp') {
    if (comp.trapOABC) {
      mHtml =
        metricHtml('∠ABC', formatAngle(comp.angleB)) +
        metricHtml(L === 'en' ? '∠AOC (int.)' : '∠AOC (內)', formatAngle(comp.interiorAOC), 'warn') +
        metricHtml(L === 'en' ? 'Reflex ∠AOC' : '反角 ∠AOC', formatAngle(comp.reflexAOC)) +
        metricHtml('∠B + ∠O', formatAngle(comp.sumOB), 'warn');
      if (comp.subtSweep > 180) {
        fHtml = L === 'en'
          ? `O is centre!<br><span class="nowrap">Reflex ∠AOC = 2∠ABC = ${formatAngle(comp.reflexAOC)}</span> <span class="nowrap">(not 180°−∠B)</span>`
          : `O 唔喺圓周！<br><span class="nowrap">反角 ∠AOC = 2∠ABC = ${formatAngle(comp.reflexAOC)}</span><span class="nowrap">（唔係 180°−∠B）</span>`;
      } else {
        fHtml = L === 'en'
          ? `O is centre!<br><span class="nowrap">∠AOC = 2∠ABC = ${formatAngle(comp.interiorAOC)}</span> <span class="nowrap">(not 180°−∠B)</span>`
          : `O 唔喺圓周！<br><span class="nowrap">∠AOC = 2∠ABC = ${formatAngle(comp.interiorAOC)}</span><span class="nowrap">（唔係 180°−∠B）</span>`;
      }
      syncSliderControl('rng-adeg', Math.round(wrapDeg360(comp.aDeg)), 'val-adeg', formatAngle(comp.aDeg, 0));
      syncSliderControl('rng-bdeg', Math.round(wrapDeg360(comp.bDeg)), 'val-bdeg', formatAngle(comp.bDeg, 0));
    } else {
      mHtml =
        metricHtml(`∠${comp.oppPair1.names[0]}`, formatAngle(comp.oppPair1.a)) +
        metricHtml(`∠${comp.oppPair1.names[1]}`, formatAngle(comp.oppPair1.b)) +
        metricHtml(`∠${comp.oppPair2.names[0]}`, formatAngle(comp.oppPair2.a)) +
        metricHtml(`∠${comp.oppPair2.names[1]}`, formatAngle(comp.oppPair2.b));
      fText = `∠${comp.oppPair1.names[0]}+∠${comp.oppPair1.names[1]} = 180°  |  ∠${comp.oppPair2.names[0]}+∠${comp.oppPair2.names[1]} = 180°`;
      syncSliderControl('rng-adeg', Math.round(wrapDeg360(comp.aDeg)), 'val-adeg', formatAngle(comp.aDeg, 0));
      syncSliderControl('rng-ddeg', Math.round(wrapDeg360(comp.dDeg)), 'val-ddeg', formatAngle(comp.dDeg, 0));
    }
    const chk = document.getElementById('chk-oabc');
    if (chk) chk.checked = Boolean(state.trapOABC);
  } else if (s === 'ext') {
    const extN = comp.extName || 'DCE';
    const oppN = comp.oppName || 'BAD';
    const adjN = comp.adjName || 'BCD';
    mHtml =
      metricHtml(L === 'en' ? `Ext. ∠${extN}` : `外角 ∠${extN}`, formatAngle(comp.extAngleDCE), 'ok') +
      metricHtml(L === 'en' ? `Int. Opp. ∠${oppN}` : `內對角 ∠${oppN}`, formatAngle(comp.intOppAngleBAD), 'ok') +
      metricHtml(L === 'en' ? `Adj. ∠${adjN}` : `鄰角 ∠${adjN}`, formatAngle(comp.intAdjBCD)) +
      metricHtml(tUi(L, 'lblDiff'), formatAngle(comp.errDeg));
    fText = `∠${extN} = ${formatAngle(comp.extAngleDCE)} = ∠${oppN}`;
    const degA = comp.degByKey ? comp.degByKey.A : comp.aDeg;
    const degD = comp.degByKey ? comp.degByKey.D : comp.dDeg;
    syncSliderControl('rng-adeg', Math.round(wrapDeg360(degA)), 'val-adeg', formatAngle(degA, 0));
    syncSliderControl('rng-ddeg', Math.round(wrapDeg360(degD)), 'val-ddeg', formatAngle(degD, 0));
  } else if (s === 'concyclic') {
    const dAng = wrapDeg360((Math.atan2(comp.D.y, comp.D.x) * 180) / Math.PI);
    mHtml =
      metricHtml('OD', formatNum(comp.distOD), comp.isConcyclic ? 'ok' : 'warn') +
      metricHtml('R', formatNum(comp.r)) +
      metricHtml('∠ABC', formatAngle(comp.angleB)) +
      metricHtml('∠ADC', comp.isDegenerate ? '—' : formatAngle(comp.angleD), comp.isConcyclic ? 'ok' : 'warn');
    if (comp.isDegenerate) {
      fText = L === 'en'
        ? 'Degenerate: D lies on line AC (not a quadrilateral)'
        : '退化：D 落喺直線 AC 上（非四邊形）';
    } else {
      fText = comp.testMode === 'opp_supp'
        ? (L === 'en' ? `∠B + ∠D = ${formatAngle(comp.oppSum)}  (Concyclic iff 180°)` : `∠B + ∠D = ${formatAngle(comp.oppSum)}（等於 180° 即共圓）`)
        : (L === 'en' ? `|∠D − ∠B| = ${formatAngle(comp.sameSideDiff)}  (Concyclic iff 0°)` : `|∠D − ∠B| = ${formatAngle(comp.sameSideDiff)}（等於 0° 即共圓）`);
    }
    syncSliderControl('rng-od', clamp(comp.distOD, 1.5, 8.5).toFixed(2), 'val-od', formatNum(comp.distOD));
    syncSliderControl('rng-dang', Math.round(dAng), 'val-dang', formatAngle(dAng, 0));
  } else if (s === 'rad') {
    mHtml =
      metricHtml('∠OPT', formatAngle(comp.angleOPT), 'ok') +
      metricHtml('OP (R)', formatNum(comp.r)) +
      metricHtml('P (°)', formatAngle(comp.pDeg, 0)) +
      metricHtml(tUi(L, 'lblPrecision'), PRECISION_POLICY.internal);
    fText = L === 'en' ? 'OP ⊥ tangent  ⇒  ∠OPT = 90°  (∀ P on circle)' : 'OP ⊥ 切線  ⇒  ∠OPT = 90°（任何圓周點 P）';
    syncSliderControl('rng-pdeg', Math.round(wrapDeg360(comp.pDeg)), 'val-pdeg', formatAngle(comp.pDeg, 0));
  } else if (s === 'kite') {
    const kAng = wrapDeg360((Math.atan2(comp.K.y, comp.K.x) * 180) / Math.PI);
    mHtml =
      metricHtml('KA', formatNum(comp.lenKA), 'ok') +
      metricHtml('KB', formatNum(comp.lenKB), 'ok') +
      metricHtml('∠AOB', formatAngle(comp.angleAOB)) +
      metricHtml('∠AKB', formatAngle(comp.angleAKB));
    fText = `KA = KB = ${formatNum(comp.lenKA)}  |  ∠O + ∠K = ${formatAngle(comp.sumOK)}`;
    syncSliderControl('rng-distk', comp.distOK.toFixed(2), 'val-distk', formatNum(comp.distOK));
    syncSliderControl('rng-kang', Math.round(kAng), 'val-kang', formatAngle(kAng, 0));
  } else {
    mHtml =
      metricHtml(comp.isAtLimit ? tUi(L, 'lblTanChordAng') : tUi(L, 'lblExtEPQ'), formatAngle(comp.isAtLimit ? comp.tanChordDeg : comp.secantExtDeg), 'ok') +
      metricHtml(comp.isAtLimit ? tUi(L, 'lblOppAng') : tUi(L, 'lblOppSRQ'), formatAngle(comp.isAtLimit ? comp.altInscribedDeg : comp.oppCyclicDeg), 'ok') +
      metricHtml(tUi(L, 'lblLimitT'), comp.limitT.toFixed(2)) +
      metricHtml(tUi(L, 'lblDiff'), formatAngle(comp.isAtLimit ? comp.theoremErrDeg : comp.limitErrDeg));
    fText = getAltFormulaText(comp);
    syncSliderControl('rng-pdeg', Math.round(wrapDeg360(comp.pDeg)), 'val-pdeg', formatAngle(comp.pDeg, 0));
    syncSliderControl('rng-limitt', state.limitT, 'val-limitt', state.limitT.toFixed(2));
    syncSliderControl('rng-rdeg', Math.round(wrapDeg360(comp.rDeg)), 'val-rdeg', formatAngle(comp.rDeg, 0));
    const btnR = document.getElementById('btn-side-r');
    const btnL = document.getElementById('btn-side-l');
    const btnPlay = document.getElementById('btn-play-limit');
    if (btnR) btnR.classList.toggle('active', state.side === 'right');
    if (btnL) btnL.classList.toggle('active', state.side === 'left');
    if (btnPlay) btnPlay.textContent = limitPlaying ? tUi(L, 'btnPauseLimit') : tUi(L, 'btnPlayLimit');
  }

  grid.innerHTML = mHtml;
  if (fHtml) form.innerHTML = fHtml;
  else form.textContent = fText;

  const activeKpiSet = new Set(state.tourActive && lastTourFrame?.kpiPulse?.indices ? lastTourFrame.kpiPulse.indices : []);
  const formulaPulse = Boolean(state.tourActive && lastTourFrame?.kpiPulse?.formula);
  grid.querySelectorAll('.metric-box').forEach((el, idx) => {
    el.classList.toggle('tour-pulse', activeKpiSet.has(idx));
  });
  form.classList.toggle('tour-pulse', formulaPulse);

  if (state.mobileTeleOpen) {
    const mTele = document.getElementById('mobile-telemetry');
    const stEl = document.getElementById('ui-reason-status');
    const stCls = stEl && stEl.classList.contains('trap') ? ' trap' : '';
    const stTxt = stEl ? stEl.textContent : '';
    if (mTele) {
      mTele.innerHTML = `
        <div class="tele-head" style="margin-bottom:6px;">
          <span class="tele-kicker">${tUi(L, 'ctrlTitle')}</span>
          <span class="reason-status${stCls}">${stTxt}</span>
        </div>
        <div class="mtele-grid">${mHtml}</div>
        <div class="mtele-formula${formulaPulse ? ' tour-pulse' : ''}" style="margin-top:6px;">${fHtml || fText || ''}</div>`;
      mTele.querySelectorAll('.metric-box').forEach((el, idx) => {
        el.classList.toggle('tour-pulse', activeKpiSet.has(idx));
      });
    }
  }
  updateDemoProgressUI();
}

function renderControlsAndReadouts(comp) {
  syncControlStructure(comp);
  updateReadoutsAndValues(comp);
}

function markExplored() {
  upgradeMastery(state.mastery, `s${state.station}`, 'explored');
  persist();
}

const STAGE_OBSTACLE_SELECTORS = ['#stage-tele', '.hud', '#tour-chapter-pill', '#tour-complete-bar', '#stage-zoom', '#reason-bar', '.stage-scale'];

function getStageDomObstacles() {
  const cr = canvas.getBoundingClientRect();
  if (cr.width <= 0 || cr.height <= 0) return [];
  const obs = [];
  for (const sel of STAGE_OBSTACLE_SELECTORS) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    obs.push({
      sel,
      left: r.left - cr.left,
      top: r.top - cr.top,
      right: r.right - cr.left,
      bottom: r.bottom - cr.top,
    });
  }
  return obs;
}

const DOM_OBS_KIND_MAP = {
  '#stage-tele': 'panel',
  '.hud': 'hud',
  '#tour-chapter-pill': 'ribbon',
  '#tour-complete-bar': 'ribbon',
  '#stage-zoom': 'zoom',
  '#reason-bar': 'subtitle',
  '.stage-scale': 'scale',
};

function getReducedMotion() {
  return Boolean(
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function collectTutorAvoidRects(layout, domObs, W, H) {
  const avoidRects = [];
  let panelRect = null;
  if (layout && Array.isArray(layout.labelRects)) {
    for (const lr of layout.labelRects) {
      if (lr && Number.isFinite(lr.x) && Number.isFinite(lr.y)) {
        avoidRects.push({ x: lr.x, y: lr.y, w: lr.w, h: lr.h, kind: lr.kind || 'label' });
      }
    }
  }
  if (layout && layout.bannerRect) {
    const b = layout.bannerRect;
    if (Number.isFinite(b.left) && Number.isFinite(b.right)) {
      avoidRects.push({
        x: b.left,
        y: b.top,
        w: b.right - b.left,
        h: b.bottom - b.top,
        kind: 'ribbon',
      });
    }
  }
  if (Array.isArray(domObs)) {
    for (const o of domObs) {
      const kind = DOM_OBS_KIND_MAP[o.sel] || 'ui';
      const rect = { x: o.left, y: o.top, w: o.right - o.left, h: o.bottom - o.top, kind };
      avoidRects.push(rect);
      if (o.sel === '#stage-tele') panelRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
    }
  }
  if (W < 860 && H > 0) {
    // Mobile 76px bottom-right WhatsApp floating action button safe zone
    avoidRects.push({ x: W - 82, y: H - 86, w: 82, h: 86, kind: 'ui' });
  }
  return { avoidRects, panelRect };
}

function syncTutorDomOverlays(cue, W, H, domObs) {
  const pillEl = document.getElementById('tutor-prompt-pill');
  const unpinEl = document.getElementById('tutor-unpin-chip');
  const bubbleEl = document.getElementById('tutor-bubble');
  const tbTitle = document.getElementById('tb-title');
  const tbBody = document.getElementById('tb-body');
  const tbFoot = document.getElementById('tb-foot');
  if (!pillEl || !unpinEl || !bubbleEl) return;

  if (!state.tutorEnabled || state.theatre || !cue) {
    pillEl.hidden = true;
    unpinEl.hidden = true;
    bubbleEl.hidden = true;
    return;
  }

  const snap = tutor.getSnapshot();
  const L = state.lang;
  const hb = snap.hitBox;
  const reasonObs = Array.isArray(domObs) ? domObs.find((o) => o.sel === '#reason-bar') : null;
  const bottomSafeY = reasonObs ? reasonObs.top : null;

  if (snap.bubbleLevel === 0) {
    bubbleEl.hidden = true;

    const showPrompt = Boolean((cue.trap || snap.mood === 'eureka') && H >= 280 && !state.tourActive && !tutor.dragging && hb);
    if (showPrompt) {
      pillEl.textContent = cue.trap ? tUi(L, 'tutorTrapPill') : tUi(L, 'tutorTipPill');
      pillEl.classList.toggle('trap', Boolean(cue.trap));
      pillEl.hidden = false;
      const pw = pillEl.offsetWidth || 64;
      const ph = pillEl.offsetHeight || 22;
      const px = clamp(snap.x - pw / 2, 8, Math.max(8, W - pw - 8));
      const py = clamp(hb.y - ph - 4, 46, Math.max(46, H - ph - 8));
      pillEl.style.left = `${Math.round(px)}px`;
      pillEl.style.top = `${Math.round(py)}px`;
    } else {
      pillEl.hidden = true;
    }

    const showUnpin = Boolean(tutor.mode === 'pinned' && !tutor.dragging && H >= 280 && hb);
    if (showUnpin) {
      unpinEl.textContent = tUi(L, 'tutorPinnedBadge');
      unpinEl.hidden = false;
      const uw = unpinEl.offsetWidth || 78;
      const uh = unpinEl.offsetHeight || 22;
      const ux = clamp(snap.x - uw / 2, 8, Math.max(8, W - uw - 8));
      const floorLimit = (bottomSafeY ? bottomSafeY - 6 : H - 10) - uh;
      const uyRaw = snap.y + 4 <= floorLimit
        ? snap.y + 4
        : hb.y - uh - (pillEl.hidden ? 4 : 30);
      const uy = clamp(uyRaw, 46, Math.max(46, H - uh - 8));
      unpinEl.style.left = `${Math.round(ux)}px`;
      unpinEl.style.top = `${Math.round(uy)}px`;
    } else {
      unpinEl.hidden = true;
    }
    return;
  }

  pillEl.hidden = true;
  unpinEl.hidden = true;

  if (state.teacherMode) {
    if (tbTitle) tbTitle.textContent = tUi(L, 'tutorTeacherTitle');
    if (tbBody) tbBody.textContent = L === 'en' ? cue.teacherQuestion.en : cue.teacherQuestion.zh;
    if (tbFoot) tbFoot.textContent = tUi(L, 'tutorCloseTip');
  } else {
    if (tbTitle) tbTitle.textContent = L === 'en' ? cue.title.en : cue.title.zh;
    const hintIdx = Math.min(cue.hints.length - 1, Math.max(0, snap.bubbleLevel - 1));
    const hint = cue.hints[hintIdx];
    if (tbBody) tbBody.textContent = L === 'en' ? hint.en : hint.zh;
    if (tbFoot) tbFoot.textContent = (snap.bubbleLevel === 1 && cue.hints.length > 1)
      ? tUi(L, 'tutorNextTip')
      : tUi(L, 'tutorCloseTip');
  }

  bubbleEl.classList.toggle('trap', Boolean(cue.trap && !state.teacherMode));
  bubbleEl.hidden = false;
  const bw = bubbleEl.offsetWidth || 244;
  const bh = bubbleEl.offsetHeight || 104;
  const pos = computeBubblePlacement(
    { x: snap.x, y: snap.y },
    { w: bw, h: bh },
    cue.screenTarget,
    W,
    H,
    {
      compact: W < 860,
      showInfo: W >= 860 && !state.theatre,
      scale: snap.scale,
      bottomSafeY,
    }
  );
  bubbleEl.style.left = `${Math.round(clamp(pos.x, 8, Math.max(8, W - bw - 8)))}px`;
  bubbleEl.style.top = `${Math.round(clamp(pos.y, 46, Math.max(46, H - bh - 8)))}px`;
}

function stopTutorAnimLoop() {
  if (tutorRaf !== null) {
    cancelAnimationFrame(tutorRaf);
    tutorRaf = null;
  }
  tutorLastTs = 0;
}

function canRunTutorAnimLoop() {
  if (!state.tutorEnabled || state.theatre || limitPlaying) return false;
  if (typeof document !== 'undefined' && document.hidden) return false;
  if (state.tourActive && !state.tourPaused && !state.tourCompleted) return false;
  if (getReducedMotion() && !tutor.isAnimating()) return false;
  return true;
}

function ensureTutorAnimLoop() {
  if (!canRunTutorAnimLoop()) {
    stopTutorAnimLoop();
    return;
  }
  if (tutorRaf !== null) return;
  tutorLastTs = performance.now();
  const tick = (now) => {
    tutorRaf = null;
    if (!canRunTutorAnimLoop()) {
      tutorLastTs = 0;
      return;
    }
    const dt = Math.max(0.001, Math.min(0.05, (now - tutorLastTs) / 1000));
    tutorLastTs = now;
    tutor.step(dt, { speaking: false });
    drawCanvasOnly();
    if (canRunTutorAnimLoop()) {
      tutorRaf = requestAnimationFrame(tick);
    } else {
      tutorLastTs = 0;
    }
  };
  tutorRaf = requestAnimationFrame(tick);
}

function toggleTutor(force) {
  state.tutorEnabled = typeof force === 'boolean' ? force : !state.tutorEnabled;
  persist();
  if (!state.tutorEnabled) {
    tutor.resetBubble();
    stopTutorAnimLoop();
    syncTutorDomOverlays(null, 0, 0, []);
  } else {
    tutor.requestStage('pop-in');
  }
  drawAll();
  ensureTutorAnimLoop();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopTutorAnimLoop();
    else ensureTutorAnimLoop();
  });
}

function drawCanvasOnly() {
  lastComputed = computeCurrent();
  renderReasonBar(lastComputed);
  const isWide = window.innerWidth >= 860;
  const reducedMotion = getReducedMotion();
  const domObs = getStageDomObstacles();
  lastLayout = renderMainCanvas(canvas, ctx, state, lastComputed, {
    activeHandle,
    pulseTime: performance.now() / 1000,
    zoom: state.zoom,
    hasFloatingTele: isWide && !state.theatre,
    hasMascot: state.tutorEnabled && isWide && !state.theatre,
    domObstacles: domObs,
    tourCue: state.tourActive ? lastTourFrame : null,
    reducedMotion,
  });

  if (state.tutorEnabled) {
    const cue = resolveCircleTutorCue(state.sub, lastComputed, state.lang, lastLayout, {
      tourMode: state.tourActive,
      tourFrame: lastTourFrame,
    });
    lastTutorCue = cue;
    const W = lastLayout.width;
    const H = lastLayout.height;
    const { avoidRects, panelRect } = collectTutorAvoidRects(lastLayout, domObs, W, H);
    tutor.render(ctx, {
      W,
      H,
      time: tutor.clock,
      pal: getPalette(state.theme),
      cue,
      handles: lastLayout.handles,
      dragPos: lastMathDragPos,
      theatreMode: state.theatre,
      showInfo: isWide && !state.theatre,
      isUserDraggingMath: Boolean(activeHandle),
      reducedMotion,
      avoidRects,
      plotArea: lastLayout.plotArea,
      panelRect,
      tourMode: state.tourActive,
    });
    syncTutorDomOverlays(cue, W, H, domObs);
  } else {
    lastTutorCue = null;
    syncTutorDomOverlays(null, 0, 0, []);
  }
}

function drawLiveUpdate() {
  drawCanvasOnly();
  updateReadoutsAndValues(lastComputed);
}

function drawAll() {
  renderChromeText();
  renderDockAndSubs();
  drawCanvasOnly();
  renderControlsAndReadouts(lastComputed);
  if (document.getElementById('modal-cheatsheet').classList.contains('open')) {
    renderCheatSheetModal();
  }
}

function goToStation(stationIdx, sub, patch = null) {
  stopLimitAnim();
  stopDemoAnim();
  const sIdx = clamp(Math.round(stationIdx), 0, 3);
  state.station = sIdx;
  const allowed = STATION_SUBS[sIdx];
  state.sub = allowed.includes(sub) ? sub : allowed[0];
  state.demoProgress = getSubStartPct(state.station, state.sub, state.lang);
  state.activePreset = null;
  if (patch && typeof patch === 'object') Object.assign(state, patch);
  upgradeMastery(state.mastery, `s${sIdx}`, 'visited');
  tutor.resetScene({ autoFlyIn: true });
  persist();
  drawAll();
  ensureTutorAnimLoop();
}

function applyPreset(id) {
  const p = PRESETS_P1_P8.find((x) => x.id === id);
  if (!p) return;
  const prevStation = state.station;
  stopLimitAnim();
  stopDemoAnim();
  state.station = p.station;
  state.sub = p.sub;
  state.demoProgress = getSubStartPct(state.station, state.sub, state.lang);
  Object.assign(state, p.patch);
  state.activePreset = p.id;
  upgradeMastery(state.mastery, `s${p.station}`, 'explored');
  if (p.station !== prevStation) {
    tutor.resetScene({ autoFlyIn: true });
  } else {
    tutor.resetBubble();
    tutor.requestStage((p.patch?.offCentre || p.patch?.trapOABC) ? 'pop-in' : 'hop');
  }
  persist();
  drawAll();
  ensureTutorAnimLoop();
}

function stopLimitAnim() {
  limitPlaying = false;
  if (limitRaf !== null) {
    cancelAnimationFrame(limitRaf);
    limitRaf = null;
  }
}

function cancelTourRaf() {
  if (tourRaf !== null) {
    cancelAnimationFrame(tourRaf);
    tourRaf = null;
  }
}

function syncTourCompleteBar() {
  const bar = document.getElementById('tour-complete-bar');
  if (!bar) return;
  const L = state.lang;
  const show = Boolean(state.tourActive && state.tourCompleted && !state.theatre && !tourCompleteDismissed);
  bar.hidden = !show;
  const badge = document.getElementById('tc-badge');
  if (badge) badge.textContent = tUi(L, 'tourDoneTitle');
  const bExplore = document.getElementById('btn-tc-explore');
  if (bExplore) bExplore.textContent = tUi(L, 'tourDoneExplore');
  const bTh = document.getElementById('btn-tc-theorems');
  if (bTh) bTh.textContent = tUi(L, 'tourDoneTheorems');
  const bQuiz = document.getElementById('btn-tc-quiz');
  if (bQuiz) bQuiz.textContent = tUi(L, 'tourDoneQuiz');
  const bReplay = document.getElementById('btn-tc-replay');
  if (bReplay) bReplay.textContent = tUi(L, 'tourDoneReplay');
  const bClose = document.getElementById('btn-tc-close');
  if (bClose) bClose.setAttribute('aria-label', tUi(L, 'tourDoneCloseAria'));
  bar.setAttribute('aria-label', tUi(L, 'tourDoneTitle'));
  if (show) {
    if (window.innerWidth >= 860) {
      bar.style.bottom = '';
    } else {
      const rb = document.getElementById('reason-bar');
      const rbH = rb ? rb.getBoundingClientRect().height : 58;
      bar.style.bottom = `${Math.round(Math.max(66, rbH + 22))}px`;
    }
  }
}

function exitTour(restoreSnapshot = false) {
  cancelTourRaf();
  tourAudio.stop();
  activeAudioStation = -1;
  waitFrozenSince = 0;
  const wasActive = state.tourActive;
  state.tourActive = false;
  state.tourPaused = false;
  state.tourCompleted = false;
  state.demoPlaying = false;
  tourCompleteDismissed = false;
  lastBeatIndex = -1;
  lastTourFrame = null;
  lastClauseKey = '';
  lastTourSnapEureka = false;
  lastTourLimitEureka = false;
  const cap = document.getElementById('ui-tour-caption');
  if (cap) {
    cap.textContent = '';
    cap.classList.remove('clause-swap');
  }
  const chPill = document.getElementById('tour-chapter-pill');
  if (chPill) {
    chPill.hidden = true;
    chPill.textContent = '';
    chPill.style.opacity = '0';
  }
  const reasonBar = document.getElementById('reason-bar');
  if (reasonBar) reasonBar.classList.remove('tour-reason-pulse');
  tutor.resetBubble();
  tutor.requestStage('hop');
  document.body.dataset.tour = '0';
  if (wasActive && restoreSnapshot) {
    const snap = stateStack.pop('tour');
    if (snap) applySnapshot(snap);
  } else if (wasActive) {
    stateStack.pop('tour');
  }
  updatePlayButtonUI();
  syncAudioStatusChip();
  syncTourCompleteBar();
  ensureTutorAnimLoop();
}

function stopDemoAnim() {
  state.demoPlaying = false;
  demoLastTs = 0;
  if (demoRaf !== null) {
    cancelAnimationFrame(demoRaf);
    demoRaf = null;
  }
  if (state.tourActive) {
    exitTour(false);
    return;
  }
  updatePlayButtonUI();
}

function applyTourFrame(elapsedMs, forceFull = false) {
  const L = state.lang;
  const totalMs = getTotalTourMs(L);
  const clampedMs = clamp(elapsedMs, 0, totalMs);
  state.tourElapsedMs = clampedMs;
  const info = getBeatAtMs(clampedMs, L);
  const { beat, index } = info;
  const stWin = getStationWindowMs(beat.station, L);
  state.demoProgress = stWin.durMs > 0 ? clamp(((clampedMs - stWin.startMs) / stWin.durMs) * 100, 0, 100) : 0;
  info.prevParams = sampleKeyframes(
    beat.keyframes || [
      { u: 0, params: beat.from || {}, flags: beat.flags || {} },
      { u: 1, params: beat.to || beat.from || {}, flags: beat.flags || {} },
    ],
    Math.max(0, info.localU - 0.035)
  ).params;
  lastTourFrame = info;

  const stationChanged = state.station !== beat.station;
  const subChanged = state.sub !== beat.sub;
  let flagChanged = false;

  state.station = beat.station;
  state.sub = beat.sub;
  state.activePreset = null;
  if (info.flags) {
    for (const [fk, fv] of Object.entries(info.flags)) {
      if (state[fk] !== fv) {
        state[fk] = fv;
        flagChanged = true;
      }
    }
  }
  if (info.params) {
    for (const [k, v] of Object.entries(info.params)) {
      if (v !== undefined) state[k] = v;
    }
  }

  const cap = document.getElementById('ui-tour-caption');
  const clauseKey = `${beat.id}:${info.clauseIndex}:${L}`;
  if (cap && clauseKey !== lastClauseKey) {
    lastClauseKey = clauseKey;
    cap.innerHTML = formatTourCaptionHtml(info.captionText);
    cap.classList.remove('clause-swap');
    void cap.offsetWidth;
    cap.classList.add('clause-swap');
  }

  const chPill = document.getElementById('tour-chapter-pill');
  if (chPill) {
    const cb = info.chapterBanner;
    if (cb && cb.visible && cb.alpha > 0.01) {
      const txt = cb.bridgeKey
        ? tUi(L, cb.bridgeKey)
        : `${tUi(L, 'stationPrefix').replace('{n}', String(cb.stationIdx + 1))} · ${tUi(L, `station${cb.stationIdx}`)}`;
      if (chPill.textContent !== txt) chPill.textContent = txt;
      chPill.style.opacity = cb.alpha.toFixed(3);
      chPill.hidden = false;
    } else {
      chPill.hidden = true;
      chPill.style.opacity = '0';
    }
  }

  if (stationChanged) {
    upgradeMastery(state.mastery, `s${beat.station}`, 'visited');
    tutor.resetScene({ autoFlyIn: true });
    lastTourSnapEureka = false;
    lastTourLimitEureka = false;
  } else if (index !== lastBeatIndex) {
    tutor.resetBubble();
    if (tutor.mode === 'auto') {
      tutor.requestStage((beat.id === 'c0-2' || beat.id === 'c1-2' || beat.id === 'c2-2') ? 'pop-in' : 'hop');
    }
  }

  if (forceFull || index !== lastBeatIndex || stationChanged || subChanged || flagChanged) {
    lastBeatIndex = index;
    drawAll();
  } else {
    drawLiveUpdate();
  }

  if (beat.id === 'c2-4' && lastComputed?.isConcyclic && !lastTourSnapEureka) {
    lastTourSnapEureka = true;
    tutor.triggerEureka(2.2);
  }
  if (beat.id === 'c3-3' && lastComputed?.isAtLimit && !lastTourLimitEureka) {
    lastTourLimitEureka = true;
    tutor.triggerEureka(2.0);
  }
  syncTourCompleteBar();
  if (state.tourPaused || state.tourCompleted) {
    ensureTutorAnimLoop();
  }
}

function completeTour() {
  const totalMs = getTotalTourMs(state.lang);
  cancelTourRaf();
  tourAudio.stop();
  activeAudioStation = -1;
  waitFrozenSince = 0;
  state.tourElapsedMs = totalMs;
  state.demoProgress = 100;
  state.tourPaused = true;
  state.tourCompleted = true;
  state.demoPlaying = false;
  tourCompleteDismissed = false;
  applyTourFrame(totalMs, false);
  updatePlayButtonUI();
  updateDemoProgressUI();
  syncAudioStatusChip();
}

function startTourAudioAtMs(elapsedMs, autoPlay = true) {
  if (!state.voiceEnabled || !tourAudio.manifestLoaded) {
    activeAudioStation = -1;
    tourAudio.stop();
    syncAudioStatusChip();
    return;
  }
  const { stationIdx, localSec } = getStationFromMs(elapsedMs, state.lang);
  activeAudioStation = stationIdx;
  tourAudio.setPlaybackRate(state.demoSpeed);
  if (stationIdx + 1 < STATION_COUNT) {
    tourAudio.preloadStation(state.lang, stationIdx + 1);
  }
  tourAudio.playStation({
    stationIdx,
    lang: state.lang,
    startSec: localSec,
    autoPlay,
  });
  syncAudioStatusChip();
}

function ensureTourLoop() {
  cancelTourRaf();
  tourLastTs = performance.now();
  const tick = (now) => {
    if (!state.tourActive || state.tourPaused || state.tourCompleted) {
      tourRaf = null;
      return;
    }
    const L = state.lang;
    const totalMs = getTotalTourMs(L);
    const dt = Math.max(0, Math.min(80, now - tourLastTs));
    tourLastTs = now;
    tutor.step(dt / 1000, {
      speaking: state.voiceEnabled && tourAudio.state === AUDIO_STATES.PLAYING,
    });

    if (state.voiceEnabled && tourAudio.manifestLoaded && tourAudio.state === AUDIO_STATES.PLAYING && activeAudioStation >= 0) {
      waitFrozenSince = 0;
      const nextMs = getStationStartMs(activeAudioStation, L) + tourAudio.getCurrentTimeSec() * 1000;
      if (nextMs >= totalMs - 20 && activeAudioStation === STATION_COUNT - 1) {
        completeTour();
        return;
      }
      applyTourFrame(Math.min(nextMs, totalMs));
    } else if (state.voiceEnabled && tourAudio.manifestLoaded && tourAudio.waitFrozen) {
      if (!waitFrozenSince) waitFrozenSince = now;
      if (now - waitFrozenSince > 2200) {
        const nextMs = state.tourElapsedMs + dt * state.demoSpeed;
        if (nextMs >= totalMs) {
          completeTour();
          return;
        }
        applyTourFrame(nextMs);
      }
    } else {
      waitFrozenSince = 0;
      const nextMs = state.tourElapsedMs + dt * state.demoSpeed;
      if (nextMs >= totalMs) {
        completeTour();
        return;
      }
      applyTourFrame(nextMs);
    }

    syncAudioStatusChip();
    tourRaf = requestAnimationFrame(tick);
  };
  tourRaf = requestAnimationFrame(tick);
}

function startOrToggleTour({ fromStation = null, fromSub = null, forceStart = false } = {}) {
  stopLimitAnim();
  stopTutorAnimLoop();
  if (demoRaf !== null) {
    cancelAnimationFrame(demoRaf);
    demoRaf = null;
  }

  if (!state.tourActive || forceStart) {
    if (!state.tourActive) stateStack.push('tour', getSnapshot());
    const startMs = fromStation !== null && fromSub
      ? getSubStartMs(fromStation, fromSub, state.lang)
      : (fromStation !== null ? getStationStartMs(fromStation, state.lang) : 0);
    state.tourActive = true;
    state.tourPaused = false;
    state.tourCompleted = false;
    state.demoPlaying = true;
    lastBeatIndex = -1;
    waitFrozenSince = 0;
    lastTourSnapEureka = false;
    lastTourLimitEureka = false;
    tourCompleteDismissed = false;
    tutor.resetBubble();
    tutor.requestStage('fly-in', { forceAuto: true });
    applyTourFrame(startMs, true);
    startTourAudioAtMs(startMs, true);
    ensureTourLoop();
    return;
  }

  if (state.tourCompleted) {
    state.tourCompleted = false;
    state.tourPaused = false;
    state.demoPlaying = true;
    lastBeatIndex = -1;
    waitFrozenSince = 0;
    lastTourSnapEureka = false;
    lastTourLimitEureka = false;
    tourCompleteDismissed = false;
    tutor.resetBubble();
    tutor.requestStage('fly-in', { forceAuto: true });
    applyTourFrame(0, true);
    startTourAudioAtMs(0, true);
    ensureTourLoop();
    return;
  }

  if (state.tourPaused) {
    state.tourPaused = false;
    state.demoPlaying = true;
    waitFrozenSince = 0;
    updatePlayButtonUI();
    if (state.voiceEnabled && tourAudio.manifestLoaded) {
      const { stationIdx } = getStationFromMs(state.tourElapsedMs, state.lang);
      const entry = tourAudio.getTrackEntry(state.lang, stationIdx);
      const expectSrc = entry && entry.outFile ? `./${entry.outFile}` : null;
      if (
        expectSrc &&
        tourAudio.tourAudioMeta.stationIdx === stationIdx &&
        tourAudio.tourAudioMeta.lang === state.lang &&
        tourAudio.tourAudioMeta.src === expectSrc &&
        tourAudio.audio &&
        tourAudio.audio.src
      ) {
        tourAudio.resume();
      } else {
        startTourAudioAtMs(state.tourElapsedMs, true);
      }
    }
    syncAudioStatusChip();
    ensureTourLoop();
    return;
  }

  // Pause active tour
  state.tourPaused = true;
  state.demoPlaying = false;
  cancelTourRaf();
  tourAudio.pause();
  updatePlayButtonUI();
  syncAudioStatusChip();
  ensureTutorAnimLoop();
}

function seekTourToMs(targetMs, { autoPlayAudio = false } = {}) {
  const L = state.lang;
  const totalMs = getTotalTourMs(L);
  const clamped = clamp(Number(targetMs) || 0, 0, totalMs);
  state.tourCompleted = clamped >= totalMs - 20;
  if (state.tourCompleted) tourCompleteDismissed = false;
  lastBeatIndex = -1;
  applyTourFrame(clamped, true);
  if (autoPlayAudio && !state.tourCompleted) {
    state.tourPaused = false;
    state.demoPlaying = true;
    startTourAudioAtMs(clamped, true);
    ensureTourLoop();
  } else {
    updatePlayButtonUI();
    syncAudioStatusChip();
  }
}

function stepTourStation(delta) {
  const cur = getStationFromMs(state.tourElapsedMs, state.lang).stationIdx;
  const next = clamp(cur + delta, 0, STATION_COUNT - 1);
  const startMs = getStationStartMs(next, state.lang);
  seekTourToMs(startMs, { autoPlayAudio: !state.tourPaused && !state.tourCompleted });
}

function setVoiceEnabled(on) {
  state.voiceEnabled = Boolean(on);
  persist();
  updateVoiceButtonUI();
  if (state.tourActive && !state.tourPaused && !state.tourCompleted) {
    if (state.voiceEnabled) {
      startTourAudioAtMs(state.tourElapsedMs, true);
    } else {
      activeAudioStation = -1;
      tourAudio.stop();
    }
  }
  syncAudioStatusChip();
}

tourAudio.setCallbacks({
  onEnded: (stationIdx) => {
    if (!state.tourActive || state.tourPaused || state.tourCompleted) return;
    if (stationIdx + 1 < STATION_COUNT) {
      const nextMs = getStationStartMs(stationIdx + 1, state.lang);
      lastBeatIndex = -1;
      applyTourFrame(nextMs, true);
      startTourAudioAtMs(nextMs, true);
    } else {
      completeTour();
    }
  },
  onStateChange: () => {
    syncAudioStatusChip();
  },
  onAutoplayBlocked: () => {
    syncAudioStatusChip();
  },
});

function applyDemoProgress(pPct) {
  const p = clamp(Number(pPct) || 0, 0, 100);
  const u = p / 100;
  state.demoProgress = p;
  state.activePreset = null;
  const s = state.sub;
  if (s === 'perp') {
    if (state.offCentre) state.refX = -2.2 + 4.4 * u;
    else state.chordA = 175 + 70 * u;
  } else if (s === 'equal') {
    if (!state.lockEqual) state.spanDeg = 55 + 85 * u;
    else state.chordA = 170 + 70 * u;
  } else if (s === 'bisect') {
    state.chordD = 12 + 68 * u;
  } else if (s === 'centre') {
    state.cDeg = 40 + 245 * u;
  } else if (s === 'semi') {
    state.cDeg = 30 + 130 * u;
  } else if (s === 'same') {
    state.dDeg = 25 + 140 * u;
  } else if (s === 'opp') {
    if (state.trapOABC) state.bDeg = 35 + 110 * u;
    else state.dDeg = 10 + 120 * u;
  } else if (s === 'ext') {
    state.dDeg = 15 + 80 * u;
  } else if (s === 'concyclic') {
    const ang = Math.atan2(state.dy, state.dx);
    const od = 3.2 + 3.6 * u;
    state.dx = od * Math.cos(ang);
    state.dy = od * Math.sin(ang);
  } else if (s === 'rad') {
    state.pDeg = 360 * u;
  } else if (s === 'kite') {
    const ang = Math.atan2(state.ky, state.kx);
    const d = 6.2 + 6.0 * u;
    state.kx = d * Math.cos(ang);
    state.ky = d * Math.sin(ang);
  } else {
    state.side = 'right';
    state.limitT = u;
  }
}

function toggleDemoAnim() {
  startOrToggleTour({
    fromStation: state.tourActive ? null : state.station,
    fromSub: state.tourActive ? null : state.sub,
  });
}

function setOptionsOpen(open) {
  state.optionsOpen = Boolean(open);
  const btn = document.getElementById('btn-options');
  const pop = document.getElementById('options-popover');
  if (btn) {
    btn.classList.toggle('on', state.optionsOpen);
    btn.setAttribute('aria-expanded', state.optionsOpen ? 'true' : 'false');
  }
  if (pop) pop.hidden = !state.optionsOpen;
}

function setZoom(z) {
  state.zoom = Math.round(clamp(Number(z) || 1, 0.7, 1.5) * 100) / 100;
  updateZoomUI();
  drawCanvasOnly();
}

function setConsoleMode(mode) {
  state.consoleMode = CONSOLE_MODES.includes(mode) ? mode : 'full';
  renderChromeText();
  drawCanvasOnly();
}

function cycleConsoleMode() {
  const idx = CONSOLE_MODES.indexOf(state.consoleMode);
  setConsoleMode(CONSOLE_MODES[(idx + 1) % CONSOLE_MODES.length]);
}

function stepSub(delta) {
  const curIdx = ALL_SUBS.findIndex(([st, sb]) => st === state.station && sb === state.sub);
  const safeIdx = curIdx >= 0 ? curIdx : 0;
  const nextIdx = (safeIdx + delta + ALL_SUBS.length) % ALL_SUBS.length;
  const [nSt, nSb] = ALL_SUBS[nextIdx];
  goToStation(nSt, nSb);
}

function toggleLimitAnim() {
  if (limitPlaying) {
    stopLimitAnim();
    updateReadoutsAndValues(lastComputed);
    ensureTutorAnimLoop();
    return;
  }
  stopDemoAnim();
  stopTutorAnimLoop();
  state.side = 'right';
  if (state.limitT >= 0.99) state.limitT = 0;
  limitPlaying = true;
  const startT = performance.now();
  const startVal = state.limitT;
  const durMs = Math.max(400, (1 - startVal) * 2600);
  const tick = (now) => {
    if (!limitPlaying) return;
    const p = clamp((now - startT) / durMs, 0, 1);
    const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    state.limitT = startVal + (1 - startVal) * eased;
    state.demoProgress = clamp(state.limitT * 100, 0, 100);
    tutor.step(0.016, { speaking: false });
    drawLiveUpdate();
    if (p < 1) limitRaf = requestAnimationFrame(tick);
    else {
      stopLimitAnim();
      updateReadoutsAndValues(lastComputed);
      ensureTutorAnimLoop();
    }
  };
  drawLiveUpdate();
  limitRaf = requestAnimationFrame(tick);
}

/* ---------------- Pointer Dragging (setPointerCapture) ---------------- */
function pointerToWorld(e) {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  return { px, py, wx: (px - lastLayout.cx) / lastLayout.sx, wy: (lastLayout.cy - py) / lastLayout.sy };
}

canvas.addEventListener('pointerdown', (e) => {
  if (!lastLayout) return;
  const { px, py } = pointerToWorld(e);
  const hitBonus = e.pointerType === 'touch' ? 8 : 0;
  let best = null;
  let bestD = Infinity;
  if (lastLayout.handles && lastLayout.handles.length) {
    for (const h of lastLayout.handles) {
      const d = Math.hypot(px - h.x, py - h.y);
      if (d <= h.hitR + hitBonus && d < bestD) {
        bestD = d;
        best = h;
      }
    }
  }
  if (best) {
    stopDemoAnim();
    activeHandle = best.id;
    lastMathDragPos = { x: px, y: py };
    canvas.classList.add('dragging');
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    drawCanvasOnly();
    return;
  }
  if (state.tutorEnabled && !state.theatre && tutor.hit(px, py) === 'tutor') {
    tutorPointer = { pointerId: e.pointerId, startX: px, startY: py, dragged: false };
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    canvas.style.cursor = 'grabbing';
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!lastLayout) return;
  const { px, py, wx, wy } = pointerToWorld(e);
  if (tutorPointer && e.pointerId === tutorPointer.pointerId) {
    if (!tutorPointer.dragged && Math.hypot(px - tutorPointer.startX, py - tutorPointer.startY) >= 7) {
      tutorPointer.dragged = true;
      tutor.beginDrag(tutorPointer.startX, tutorPointer.startY);
    }
    if (tutorPointer.dragged) {
      tutor.moveDrag(px, py, lastLayout.width, lastLayout.height, {
        compact: lastLayout.width < 860,
        theatreMode: state.theatre,
        showInfo: lastLayout.width >= 860 && !state.theatre,
        tourMode: state.tourActive,
      });
      drawCanvasOnly();
    }
    return;
  }
  if (!activeHandle) {
    const overHandle = (lastLayout.handles || []).some((h) => Math.hypot(px - h.x, py - h.y) <= h.hitR);
    const overTutor = state.tutorEnabled && !state.theatre && tutor.hit(px, py) === 'tutor';
    canvas.style.cursor = (overHandle || overTutor) ? 'grab' : '';
    return;
  }
  lastMathDragPos = { x: px, y: py };
  const ang = snapCircleDeg(angleFromOriginDeg({ x: wx, y: wy }));
  state.activePreset = null;

  if (state.sub === 'perp') {
    if (activeHandle === 'A') state.chordA = ang;
    else if (activeHandle === 'B') state.chordB = ang;
    else if (activeHandle === 'P') { state.refX = clamp(wx, -3.2, 3.2); state.refY = clamp(wy, -3.2, 3.2); }
  } else if (state.sub === 'equal') {
    if (activeHandle === 'A') state.chordA = ang;
    else if (activeHandle === 'B') state.chordB = ang;
    else if (activeHandle === 'C') {
      state.chordC = ang;
      if (state.lockEqual) state.equalD = null;
      else if (state.equalD !== null) state.spanDeg = clamp(Math.abs(signedAngleDiffDeg(ang, state.equalD)), 30, 180);
    } else if (activeHandle === 'D') {
      setEqualPointD(ang);
    }
  } else if (state.sub === 'bisect') {
    if (activeHandle === 'A' || activeHandle === 'P') state.chordA = ang;
    else if (activeHandle === 'B' || activeHandle === 'Q') state.chordB = ang;
    else if (activeHandle === 'C') state.chordC = ang;
    else if (activeHandle === 'D' || activeHandle === 'R') state.chordD = ang;
  } else if (state.sub === 'centre' || state.sub === 'semi') {
    if (activeHandle === 'A') state.aDeg = ang;
    else if (activeHandle === 'B') state.bDeg = ang;
    else if (activeHandle === 'C') state.cDeg = ang;
  } else if (state.sub === 'same' || state.sub === 'opp' || state.sub === 'ext') {
    if (activeHandle === 'A') state.aDeg = ang;
    else if (activeHandle === 'B') state.bDeg = ang;
    else if (activeHandle === 'C') state.cDeg = ang;
    else if (activeHandle === 'D') state.dDeg = ang;
  } else if (state.sub === 'concyclic' && activeHandle === 'D') {
    state.dx = clamp(wx, -9, 9);
    state.dy = clamp(wy, -9, 9);
  } else if (state.sub === 'rad' && activeHandle === 'P') {
    state.pDeg = ang;
  } else if (state.sub === 'kite' && activeHandle === 'K') {
    const solved = solveTangentKite({ kx: wx, ky: wy });
    state.kx = solved.kx;
    state.ky = solved.ky;
  } else if (state.sub === 'alt') {
    if (activeHandle === 'P') state.pDeg = ang;
    else if (activeHandle === 'Q') state.qDeg = ang;
    else if (activeHandle === 'R') state.rDeg = ang;
  }

  syncPresetChipsActive();
  drawLiveUpdate();
});

const endDrag = (e) => {
  if (tutorPointer && e.pointerId === tutorPointer.pointerId) {
    const tp = tutorPointer;
    tutorPointer = null;
    canvas.style.cursor = '';
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    if (tp.dragged) {
      tutor.endDrag();
      drawCanvasOnly();
      ensureTutorAnimLoop();
    } else if (e.type === 'pointerup') {
      const now = performance.now();
      if (tutor.mode === 'pinned' && now - lastTutorTapAt < 450) {
        lastTutorTapAt = 0;
        tutor.resetBubble();
        tutor.unpinToAuto('fly-in');
      } else {
        lastTutorTapAt = now;
        tutor.cycleBubble(state.teacherMode);
      }
      drawCanvasOnly();
      ensureTutorAnimLoop();
    }
    return;
  }
  if (!activeHandle) return;
  const releasedHandle = activeHandle;
  activeHandle = null;
  lastMathDragPos = null;
  canvas.classList.remove('dragging');
  try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
  if (
    e.type === 'pointerup' &&
    releasedHandle === 'D' &&
    state.sub === 'concyclic' &&
    lastComputed &&
    !lastComputed.isDegenerate &&
    Math.abs(lastComputed.distOD - lastComputed.r) <= 0.25
  ) {
    state.dx = lastComputed.snapD.x;
    state.dy = lastComputed.snapD.y;
    tutor.triggerEureka(2.0);
    markExplored();
    drawLiveUpdate();
    ensureTutorAnimLoop();
    return;
  }
  markExplored();
  drawCanvasOnly();
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

/* ---------------- Modals & SessionStateStack ---------------- */
function openCheatSheet(open) {
  const modal = document.getElementById('modal-cheatsheet');
  if (open) {
    if (!modal.classList.contains('open')) stateStack.push('cheatsheet', getSnapshot());
    closeModalEl('modal-quiz', false);
    closeModalEl('drawer-panel', false);
    modal.classList.add('open');
    renderCheatSheetModal();
  } else {
    closeModalEl('modal-cheatsheet', true);
  }
}

function renderCheatSheetModal() {
  const L = state.lang;
  const wrap = document.getElementById('cs-grid');
  wrap.innerHTML = '';
  for (const t of THEOREMS_9) {
    const col = state.theme === 'light' ? t.lightCol : t.col;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cs-tile';
    btn.style.borderColor = `${col}66`;
    btn.innerHTML = `
      <canvas width="272" height="200"></canvas>
      <div class="cs-zh" style="color:${col}">${'①②③④⑤⑥⑦⑧⑨'[t.n - 1]} ${L === 'en' ? t.en : t.zh}</div>
      <div class="cs-en">${t.reasonEn}</div>
    `;
    btn.onclick = () => {
      stateStack.pop('cheatsheet');
      document.getElementById('modal-cheatsheet').classList.remove('open');
      goToStation(t.station, t.sub, t.patch);
    };
    wrap.appendChild(btn);
    renderMiniTheorem(btn.querySelector('canvas'), t.n, col, state.theme);
  }
}

function stopSpeedrunTimer() {
  if (srTimerId !== null) {
    clearInterval(srTimerId);
    srTimerId = null;
  }
}

function openQuiz(open, tab = null) {
  const modal = document.getElementById('modal-quiz');
  if (open) {
    if (!modal.classList.contains('open')) stateStack.push('quiz', getSnapshot());
    closeModalEl('modal-cheatsheet', false);
    closeModalEl('drawer-panel', false);
    if (tab) quizTab = tab;
    modal.classList.add('open');
    renderQuizModal();
  } else {
    stopSpeedrunTimer();
    srState.running = false;
    closeModalEl('modal-quiz', true);
  }
}

function startSpeedrun() {
  stopSpeedrunTimer();
  srState = {
    running: true,
    finished: false,
    timeLeft: 60,
    score: 0,
    streak: 0,
    idx: 0,
    answered: null,
    question: generateSpeedrunQuestion(0),
  };
  srTimerId = setInterval(() => {
    if (!srState.running) return;
    srState.timeLeft = Math.max(0, srState.timeLeft - 1);
    const tEl = document.getElementById('sr-time-val');
    if (tEl) tEl.textContent = `${srState.timeLeft}s`;
    if (srState.timeLeft === 0) {
      srState.running = false;
      srState.finished = true;
      stopSpeedrunTimer();
      if (srState.score > state.bestScore) {
        state.bestScore = srState.score;
        persist();
      }
      renderQuizModal();
    }
  }, 1000);
  renderQuizModal();
}

function computeTier(score) {
  if (score >= 8) return 'Lv 5**';
  if (score >= 6) return 'Lv 5*';
  if (score >= 4) return 'Lv 5';
  if (score >= 2) return 'Lv 4';
  return 'Lv 3';
}

function renderQuizModal() {
  const L = state.lang;
  const tabs = document.getElementById('quiz-tabs');
  tabs.innerHTML = '';
  for (const [id, lbl] of [['speedrun', `⚡ ${tUi(L, 'tabSpeedrun')}`], ['mc', `📝 ${tUi(L, 'tabMC')}`], ['lq', `📐 ${tUi(L, 'tabLQ')}`]]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sbtn' + (quizTab === id ? ' active' : '');
    b.textContent = lbl;
    b.onclick = () => {
      quizTab = id;
      if (id !== 'speedrun') { stopSpeedrunTimer(); srState.running = false; }
      renderQuizModal();
    };
    tabs.appendChild(b);
  }

  const body = document.getElementById('quiz-body');
  if (quizTab === 'speedrun') {
    if (!srState.running && !srState.finished) {
      body.innerHTML = `
        <div class="sr-box">
          <img src="./assets/mascot/darwin_victory.webp" alt="" style="width:68px;height:68px;object-fit:contain;">
          <h3 style="margin:0;color:var(--cream);">${tUi(L, 'srIntroTitle')}</h3>
          <p style="margin:0;max-width:460px;text-align:center;color:var(--dim);font-size:13px;line-height:1.5;">${tUi(L, 'srIntroDesc')}</p>
          <div class="sr-chip">${tUi(L, 'srBest')}: ${state.bestScore}</div>
          <button type="button" class="tbtn active" id="btn-sr-start" style="padding:10px 20px;font-size:14px;">${tUi(L, 'srStartBtn')}</button>
        </div>`;
      document.getElementById('btn-sr-start').onclick = startSpeedrun;
      return;
    }
    if (srState.finished) {
      body.innerHTML = `
        <div class="sr-box">
          <img src="./assets/mascot/darwin_victory.webp" alt="" style="width:72px;height:72px;object-fit:contain;">
          <h3 style="margin:0;color:var(--cream);">${tUi(L, 'srFinished')}</h3>
          <div class="sr-stats" style="justify-content:center;">
            <span class="sr-chip">${tUi(L, 'srScore')}: ${srState.score}</span>
            <span class="sr-chip">${tUi(L, 'srGrade')}: ${computeTier(srState.score)}</span>
            <span class="sr-chip">${tUi(L, 'srBest')}: ${state.bestScore}</span>
          </div>
          <button type="button" class="tbtn active" id="btn-sr-restart" style="padding:10px 20px;">${tUi(L, 'srRestartBtn')}</button>
        </div>`;
      document.getElementById('btn-sr-restart').onclick = startSpeedrun;
      return;
    }

    const q = srState.question;
    body.innerHTML = `
      <div class="sr-box">
        <div class="sr-stats">
          <span class="sr-chip">⏱ <span id="sr-time-val">${srState.timeLeft}s</span></span>
          <span class="sr-chip">🔥 ${tUi(L, 'srStreak')}: ${srState.streak}</span>
          <span class="sr-chip">⭐ ${tUi(L, 'srScore')}: ${srState.score}</span>
          <span class="sr-chip">${computeTier(srState.score)}</span>
        </div>
        <canvas id="sr-canvas" width="680" height="392"></canvas>
        <div class="sr-prompt">${L === 'en' ? q.prompt.en : q.prompt.zh}</div>
        <div class="opt-grid" id="sr-opts"></div>
        <div id="sr-feedback" style="width:100%;display:${srState.answered !== null ? 'flex' : 'none'};justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"></div>
      </div>`;
    renderSpeedrunCanvas(document.getElementById('sr-canvas'), q, state.theme);
    const optWrap = document.getElementById('sr-opts');
    q.options.forEach((opt, oi) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt-btn';
      if (srState.answered !== null) {
        if (state.teacherMode) {
          if (oi === srState.answered) b.classList.add('selected');
        } else {
          if (oi === q.answer) b.classList.add('correct');
          else if (oi === srState.answered) b.classList.add('wrong');
        }
      }
      b.textContent = `${'ABCD'[oi]}. ${opt}`;
      b.onclick = () => {
        if (srState.answered !== null) return;
        srState.answered = oi;
        if (oi === q.answer) {
          srState.score += 1;
          srState.streak += 1;
          if (srState.score > state.bestScore) {
            state.bestScore = srState.score;
            persist();
          }
        } else {
          srState.streak = 0;
        }
        renderQuizModal();
      };
      optWrap.appendChild(b);
    });
    if (srState.answered !== null) {
      const fb = document.getElementById('sr-feedback');
      fb.innerHTML = `
        <span class="reason-en" style="font-size:12px;">${state.teacherMode ? '—' : q.reason}</span>
        <div class="inline-btns">
          <button type="button" class="tbtn" id="btn-sr-jump">${tUi(L, 'srJumpCanvas')}</button>
          <button type="button" class="tbtn active" id="btn-sr-next">${tUi(L, 'srNext')}</button>
        </div>`;
      document.getElementById('btn-sr-jump').onclick = () => {
        stopSpeedrunTimer();
        srState.running = false;
        stateStack.pop('quiz');
        document.getElementById('modal-quiz').classList.remove('open');
        goToStation(q.jump.station, q.jump.sub, q.jump.patch);
      };
      document.getElementById('btn-sr-next').onclick = () => {
        srState.idx += 1;
        srState.answered = null;
        srState.question = generateSpeedrunQuestion(srState.idx);
        renderQuizModal();
      };
    }
    return;
  }

  if (quizTab === 'mc') {
    const answeredCount = state.quizAnswers.filter((a) => a !== null).length;
    const correctCount = state.quizAnswers.reduce((acc, a, i) => acc + (a === QUIZ_MC[i].answer ? 1 : 0), 0);
    body.innerHTML = `
      <div class="reason-bar" style="margin-bottom:8px;">
        <span class="reason-en">${tUi(L, 'mcScoreLbl')}: ${answeredCount}/${QUIZ_MC.length}${state.teacherMode ? '' : ` · ✓ ${correctCount}/${QUIZ_MC.length}`}</span>
        <button type="button" class="tbtn" id="btn-mc-reset">${tUi(L, 'mcResetBtn')}</button>
      </div>
      <div class="mc-list" id="mc-list"></div>`;
    document.getElementById('btn-mc-reset').onclick = () => {
      state.quizAnswers = Array(QUIZ_MC.length).fill(null);
      persist();
      renderQuizModal();
    };
    const list = document.getElementById('mc-list');
    QUIZ_MC.forEach((mc, i) => {
      const chosen = state.quizAnswers[i];
      const item = document.createElement('div');
      item.className = 'mc-item';
      item.innerHTML = `
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
          <strong style="font-size:13.2px;line-height:1.4;">${mc.id} · ${L === 'en' ? mc.prompt.en : mc.prompt.zh}</strong>
          <button type="button" class="tbtn" data-jump="${i}">${tUi(L, 'mcJumpBtn')}</button>
        </div>
        <div class="opt-grid" id="mc-opts-${i}"></div>
        ${chosen !== null && !state.teacherMode ? `<div class="explain-box"><strong>${mc.reason}</strong> — ${L === 'en' ? mc.explain.en : mc.explain.zh}</div>` : ''}
      `;
      list.appendChild(item);
      item.querySelector('[data-jump]').onclick = () => {
        stateStack.pop('quiz');
        document.getElementById('modal-quiz').classList.remove('open');
        goToStation(mc.station, mc.sub, mc.patch);
      };
      const ow = item.querySelector(`#mc-opts-${i}`);
      mc.options.forEach((opt, oi) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'opt-btn';
        if (chosen !== null) {
          if (state.teacherMode) {
            if (oi === chosen) b.classList.add('selected');
          } else {
            if (oi === mc.answer) b.classList.add('correct');
            else if (oi === chosen) b.classList.add('wrong');
          }
        }
        b.textContent = `${'ABCD'[oi]}. ${opt}`;
        b.onclick = () => {
          state.quizAnswers[i] = oi;
          persist();
          renderQuizModal();
        };
        ow.appendChild(b);
      });
    });
    return;
  }

  // Paper 1 LQ proof tab
  body.innerHTML = `<div class="lq-list" id="lq-list"></div>`;
  const list = document.getElementById('lq-list');
  QUIZ_LQ.forEach((lq) => {
    const show = Boolean(state.lqRevealed[lq.id]) && !state.teacherMode;
    const item = document.createElement('div');
    item.className = 'lq-item';
    item.innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;">
        <strong>${L === 'en' ? lq.title.en : lq.title.zh}</strong>
        <span class="sr-chip">${lq.marks}</span>
      </div>
      <div style="font-size:13px;line-height:1.5;">${L === 'en' ? lq.prompt.en : lq.prompt.zh}</div>
      <div class="inline-btns">
        <button type="button" class="tbtn" data-toggle="${lq.id}" ${state.teacherMode ? 'disabled' : ''}>${state.teacherMode ? tUi(L, 'lqHideSteps') : (show ? tUi(L, 'btnClose') : tUi(L, 'lqShowSteps'))}</button>
        <button type="button" class="tbtn accent" data-jump="${lq.id}">${tUi(L, 'mcJumpBtn')}</button>
      </div>
      ${show ? `<div style="display:flex;flex-direction:column;gap:4px;">${(L === 'en' ? lq.steps.en : lq.steps.zh).map((st) => `<div class="step-line">${st}</div>`).join('')}</div>` : ''}
    `;
    list.appendChild(item);
    item.querySelector('[data-toggle]').onclick = () => {
      state.lqRevealed[lq.id] = !state.lqRevealed[lq.id];
      renderQuizModal();
    };
    item.querySelector('[data-jump]').onclick = () => {
      stateStack.pop('quiz');
      document.getElementById('modal-quiz').classList.remove('open');
      goToStation(lq.station, lq.sub, lq.patch);
    };
  });
}

function openDrawer(open, tab = null) {
  const modal = document.getElementById('drawer-panel');
  if (open) {
    if (!modal.classList.contains('open')) stateStack.push('drawer', getSnapshot());
    closeModalEl('modal-cheatsheet', false);
    closeModalEl('modal-quiz', false);
    if (tab) drawerTab = tab;
    modal.classList.add('open');
    renderDrawer();
  } else {
    closeModalEl('drawer-panel', true);
  }
}

function renderDrawer() {
  const L = state.lang;
  const tabs = document.getElementById('drawer-tabs');
  tabs.innerHTML = '';
  for (const [id, lbl] of [
    ['notes', tUi(L, 'drawerTabNotes')],
    ['traps', tUi(L, 'drawerTabTraps')],
    ['presets', tUi(L, 'drawerTabPresets')],
    ['glossary', tUi(L, 'drawerTabGlossary')],
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sbtn' + (drawerTab === id ? ' active' : '');
    b.textContent = lbl;
    b.onclick = () => { drawerTab = id; renderDrawer(); };
    tabs.appendChild(b);
  }

  const body = document.getElementById('drawer-body');
  if (drawerTab === 'notes') {
    const cur = STATION_NOTES[state.station];
    body.innerHTML = `
      <div class="note-card">
        <strong style="font-size:15px;color:var(--gold);">${L === 'en' ? cur.title.en : cur.title.zh}</strong>
        <p style="margin:0;font-size:13px;line-height:1.55;">${L === 'en' ? cur.summary.en : cur.summary.zh}</p>
        <ul style="margin:4px 0 0 18px;padding:0;font-size:12.6px;line-height:1.55;">
          ${(L === 'en' ? cur.bullets.en : cur.bullets.zh).map((x) => `<li>${x}</li>`).join('')}
        </ul>
      </div>`;
  } else if (drawerTab === 'traps') {
    body.innerHTML = '';
    TRAP_CARDS.forEach((tc) => {
      const card = document.createElement('div');
      card.className = 'note-card';
      card.innerHTML = `
        <strong style="color:var(--coral);">${L === 'en' ? tc.title.en : tc.title.zh}</strong>
        <div style="font-size:12.6px;line-height:1.5;">${L === 'en' ? tc.why.en : tc.why.zh}</div>
        <div class="explain-box">${L === 'en' ? tc.fix.en : tc.fix.zh}</div>
        <div><button type="button" class="tbtn accent">${tUi(L, 'mcJumpBtn')}</button></div>`;
      card.querySelector('button').onclick = () => {
        stateStack.pop('drawer');
        document.getElementById('drawer-panel').classList.remove('open');
        goToStation(tc.jump.station, tc.jump.sub, tc.jump.patch);
      };
      body.appendChild(card);
    });
  } else if (drawerTab === 'presets') {
    body.innerHTML = '';
    PRESETS_P1_P8.forEach((p) => {
      const card = document.createElement('div');
      card.className = 'note-card';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong>${p.id} · ${L === 'en' ? p.title.en : p.title.zh}</strong>
          <span class="sr-chip">${p.tag}</span>
        </div>
        <div style="font-size:12.5px;color:var(--dim);">${L === 'en' ? p.desc.en : p.desc.zh}</div>
        <div><button type="button" class="tbtn accent">${tUi(L, 'mcJumpBtn')}</button></div>`;
      card.querySelector('button').onclick = () => {
        stateStack.pop('drawer');
        document.getElementById('drawer-panel').classList.remove('open');
        applyPreset(p.id);
      };
      body.appendChild(card);
    });
  } else {
    body.innerHTML = GLOSSARY_TERMS.map((g) => `
      <div class="note-card" style="gap:3px;padding:9px 12px;">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <strong>${g.zh}</strong>
          <span style="font-family:var(--mono);font-size:12px;color:var(--gold);">${g.en}</span>
        </div>
        <div style="font-size:12px;color:var(--dim);">${L === 'en' ? g.desc.en : g.desc.zh}</div>
      </div>`).join('');
  }
}

function closeModalEl(id, restore = true) {
  const el = document.getElementById(id);
  if (!el || !el.classList.contains('open')) return;
  el.classList.remove('open');
  if (id === 'modal-quiz') {
    stopSpeedrunTimer();
    srState.running = false;
  }
  const kind = id === 'modal-cheatsheet' ? 'cheatsheet' : id === 'modal-quiz' ? 'quiz' : 'drawer';
  const snap = stateStack.pop(kind);
  if (restore && snap) {
    applySnapshot(snap);
    drawAll();
  }
}

/* ---------------- Top Toolbar, Zoom, Popover & Transport Events ---------------- */
document.getElementById('btn-cheatsheet').onclick = () => openCheatSheet(true);
document.getElementById('btn-close-cs').onclick = () => openCheatSheet(false);
document.getElementById('btn-quiz').onclick = () => openQuiz(true, 'speedrun');
document.getElementById('btn-close-quiz').onclick = () => openQuiz(false);
document.getElementById('btn-notes').onclick = () => openDrawer(true, 'notes');
document.getElementById('btn-close-drawer').onclick = () => openDrawer(false);

document.getElementById('btn-telemetry-toggle').onclick = () => {
  state.mobileTeleOpen = !state.mobileTeleOpen;
  const drawer = document.getElementById('mobile-telemetry-drawer');
  if (drawer) drawer.classList.toggle('open', state.mobileTeleOpen);
  const btn = document.getElementById('btn-telemetry-toggle');
  if (btn) {
    btn.classList.toggle('on', state.mobileTeleOpen);
    btn.setAttribute('aria-expanded', state.mobileTeleOpen ? 'true' : 'false');
  }
  if (state.mobileTeleOpen && lastComputed) updateReadoutsAndValues(lastComputed);
};

document.getElementById('btn-options').onclick = (e) => {
  e.stopPropagation();
  setOptionsOpen(!state.optionsOpen);
};
document.getElementById('opt-cs-btn').onclick = () => {
  setOptionsOpen(false);
  openCheatSheet(true);
};
document.addEventListener('click', (e) => {
  if (!state.optionsOpen) return;
  if (!e.target.closest || !e.target.closest('.opts-anchor')) setOptionsOpen(false);
});

document.getElementById('btn-teacher').onclick = () => {
  state.teacherMode = !state.teacherMode;
  drawAll();
  if (document.getElementById('modal-quiz').classList.contains('open')) renderQuizModal();
};
document.getElementById('btn-tutor-toggle').onclick = () => {
  toggleTutor();
};
document.getElementById('tutor-prompt-pill').onclick = (e) => {
  e.stopPropagation();
  tutor.cycleBubble(state.teacherMode);
  drawCanvasOnly();
  ensureTutorAnimLoop();
};
document.getElementById('tutor-unpin-chip').onclick = (e) => {
  e.stopPropagation();
  tutor.unpinToAuto('fly-in');
  drawCanvasOnly();
  ensureTutorAnimLoop();
};
document.getElementById('tutor-bubble').onclick = (e) => {
  if (e.target.closest && e.target.closest('#btn-tutor-close')) return;
  tutor.cycleBubble(state.teacherMode);
  drawCanvasOnly();
};
document.getElementById('btn-tutor-close').onclick = (e) => {
  e.stopPropagation();
  tutor.resetBubble();
  drawCanvasOnly();
};
document.getElementById('btn-tc-explore').onclick = () => {
  exitTour(false);
  drawAll();
};
document.getElementById('btn-tc-theorems').onclick = () => {
  tourCompleteDismissed = true;
  syncTourCompleteBar();
  openCheatSheet(true);
};
document.getElementById('btn-tc-quiz').onclick = () => {
  tourCompleteDismissed = true;
  syncTourCompleteBar();
  openQuiz(true, 'speedrun');
};
document.getElementById('btn-tc-replay').onclick = () => {
  tourCompleteDismissed = false;
  startOrToggleTour({ fromStation: 0, forceStart: true });
};
document.getElementById('btn-tc-close').onclick = () => {
  tourCompleteDismissed = true;
  syncTourCompleteBar();
};
document.getElementById('btn-theatre').onclick = () => { state.theatre = !state.theatre; setOptionsOpen(false); drawAll(); };
document.getElementById('btn-theatre-exit').onclick = () => { state.theatre = false; drawAll(); };
document.getElementById('btn-theme').onclick = () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  persist();
  drawAll();
  if (document.getElementById('modal-quiz').classList.contains('open') && quizTab === 'speedrun' && srState.running) {
    renderSpeedrunCanvas(document.getElementById('sr-canvas'), srState.question, state.theme);
  }
};
function switchLangPreserveTour(targetLang) {
  const nextLang = targetLang === 'en' ? 'en' : 'zh-HK';
  if (state.lang === nextLang) return;
  let mapped = null;
  if (state.tourActive) {
    const info = getBeatAtMs(state.tourElapsedMs, state.lang);
    mapped = { index: info.index, localU: info.localU };
  }
  state.lang = nextLang;
  persist();
  if (state.tourActive && mapped) {
    const bStart = getBeatStartMs(mapped.index, nextLang);
    const nextInfo = getBeatAtMs(bStart + 10, nextLang);
    const span = Math.max(0, nextInfo.endMs - nextInfo.startMs);
    const targetMs = nextInfo.startMs + span * mapped.localU;
    lastBeatIndex = -1;
    applyTourFrame(targetMs, true);
    if (!state.tourPaused && !state.tourCompleted && state.voiceEnabled && tourAudio.manifestLoaded) {
      startTourAudioAtMs(targetMs, true);
    }
  } else {
    drawAll();
  }
  if (document.getElementById('modal-quiz').classList.contains('open')) renderQuizModal();
  if (document.getElementById('drawer-panel').classList.contains('open')) renderDrawer();
}

document.getElementById('btn-tour').onclick = () => {
  startOrToggleTour({ fromStation: state.tourActive ? null : 0 });
};
document.getElementById('btn-voice').onclick = () => setVoiceEnabled(!state.voiceEnabled);
document.getElementById('audio-status').onclick = () => {
  if (state.tourActive && tourAudio.autoplayBlocked && state.voiceEnabled) {
    startTourAudioAtMs(state.tourElapsedMs, true);
  }
};
document.getElementById('btn-lang').onclick = () => {
  switchLangPreserveTour(state.lang === 'zh-HK' ? 'en' : 'zh-HK');
};

// Stage zoom pill
document.getElementById('btn-zoom-toggle').onclick = () => {
  const wrap = document.getElementById('stage-zoom');
  const open = wrap.classList.toggle('zoom-open');
  document.getElementById('btn-zoom-toggle').setAttribute('aria-expanded', open ? 'true' : 'false');
};
document.getElementById('btn-zoom-out').onclick = () => setZoom(state.zoom - 0.15);
document.getElementById('btn-zoom-in').onclick = () => setZoom(state.zoom + 0.15);
document.getElementById('btn-zoom-reset').onclick = () => setZoom(1);
document.getElementById('btn-zoom-fit').onclick = () => setZoom(1);

// Integrated transport bar
document.getElementById('btn-prev-sub').onclick = () => {
  if (state.tourActive) stepTourStation(-1);
  else stepSub(-1);
};
document.getElementById('btn-next-sub').onclick = () => {
  if (state.tourActive) stepTourStation(1);
  else stepSub(1);
};
document.getElementById('btn-play').onclick = toggleDemoAnim;
document.getElementById('btn-speed').onclick = () => {
  const i = DEMO_SPEEDS.indexOf(state.demoSpeed);
  state.demoSpeed = DEMO_SPEEDS[(i + 1) % DEMO_SPEEDS.length];
  tourAudio.setPlaybackRate(state.demoSpeed);
  document.getElementById('btn-speed').textContent = `${state.demoSpeed}×`;
};
document.getElementById('btn-console-mode').onclick = cycleConsoleMode;
document.getElementById('btn-reset').onclick = () => {
  stopLimitAnim();
  stopDemoAnim();
  state.demoProgress = getSubStartPct(state.station, state.sub, state.lang);
  state.zoom = 1;
  Object.assign(state, DEFAULT_PARAMS, SUB_DEFAULTS[state.sub] || {});
  state.activePreset = null;
  tutor.resetBubble();
  tutor.requestStage('hop', { forceAuto: true });
  drawAll();
  ensureTutorAnimLoop();
};

const demoScrub = document.getElementById('demo-scrub');
demoScrub.addEventListener('pointerdown', () => {
  activeSliderId = 'demo-scrub';
  scrubWasPlaying = state.tourActive && !state.tourPaused && !state.tourCompleted;
  if (scrubWasPlaying) {
    cancelTourRaf();
    tourAudio.pause();
  }
});
demoScrub.addEventListener('focus', () => { activeSliderId = 'demo-scrub'; });
const finishScrub = () => {
  if (activeSliderId === 'demo-scrub') activeSliderId = null;
  if (state.tourActive && scrubWasPlaying) {
    const resumeNow = scrubWasPlaying;
    scrubWasPlaying = false;
    seekTourToMs(state.tourElapsedMs, { autoPlayAudio: resumeNow && !state.tourCompleted });
  } else {
    scrubWasPlaying = false;
  }
};
demoScrub.addEventListener('pointerup', finishScrub);
demoScrub.addEventListener('pointercancel', finishScrub);
demoScrub.addEventListener('blur', () => {
  if (activeSliderId === 'demo-scrub') activeSliderId = null;
  scrubWasPlaying = false;
});
demoScrub.addEventListener('input', (e) => {
  stopLimitAnim();
  setRangePct(demoScrub);
  const pct = clamp(Number(e.target.value) || 0, 0, 100);
  const win = getStationWindowMs(state.station, state.lang);
  const targetMs = win.startMs + (pct / 100) * win.durMs;
  if (!state.tourActive) {
    stateStack.push('tour', getSnapshot());
    state.tourActive = true;
    state.tourPaused = true;
    state.demoPlaying = false;
    lastBeatIndex = -1;
  }
  seekTourToMs(targetMs, { autoPlayAudio: false });
});
demoScrub.addEventListener('change', (e) => {
  if (state.tourActive && !scrubWasPlaying && activeSliderId === null) {
    const win = getStationWindowMs(state.station, state.lang);
    const pct = clamp(Number(e.target.value) || 0, 0, 100);
    const targetMs = win.startMs + (pct / 100) * win.durMs;
    seekTourToMs(targetMs, { autoPlayAudio: !state.tourPaused && !state.tourCompleted });
  }
});

['modal-cheatsheet', 'modal-quiz', 'drawer-panel'].forEach((id) => {
  document.getElementById(id).addEventListener('click', (e) => {
    if (e.target.id === id) {
      if (id === 'modal-cheatsheet') openCheatSheet(false);
      else if (id === 'modal-quiz') openQuiz(false);
      else openDrawer(false);
    }
  });
});

document.addEventListener('keydown', (e) => {
  const modalOpen =
    document.getElementById('modal-cheatsheet').classList.contains('open') ||
    document.getElementById('modal-quiz').classList.contains('open') ||
    document.getElementById('drawer-panel').classList.contains('open');

  if (e.key === 'Escape') {
    if (state.optionsOpen) { setOptionsOpen(false); return; }
    if (document.getElementById('modal-cheatsheet').classList.contains('open')) openCheatSheet(false);
    else if (document.getElementById('modal-quiz').classList.contains('open')) openQuiz(false);
    else if (document.getElementById('drawer-panel').classList.contains('open')) openDrawer(false);
    else if (tutor.isBubbleOpen()) { tutor.resetBubble(); drawCanvasOnly(); }
    else if (state.theatre) { state.theatre = false; drawAll(); }
    else if (state.tourActive && state.tourCompleted && !tourCompleteDismissed) { tourCompleteDismissed = true; syncTourCompleteBar(); }
    else if (state.tourActive) { exitTour(true); drawAll(); }
    return;
  }

  if (modalOpen) return;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
  if (e.key === ' ') {
    e.preventDefault();
    toggleDemoAnim();
  } else if (e.key === 'c' || e.key === 'C') {
    cycleConsoleMode();
  } else if (e.key === 'f' || e.key === 'F') {
    setZoom(1);
  } else if (e.key === 'h' || e.key === 'H') {
    if (!state.theatre) {
      if (!state.tutorEnabled) {
        state.tutorEnabled = true;
        persist();
        renderChromeText();
      }
      tutor.cycleBubble(state.teacherMode);
      drawCanvasOnly();
      ensureTutorAnimLoop();
    }
  }
});

/* ---------------- ResizeObserver (zero distortion) ---------------- */
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => {
    drawCanvasOnly();
  }).observe(document.getElementById('canvas-shell'));
} else {
  window.addEventListener('resize', () => drawCanvasOnly());
}

/* ---------------- QA & Video Director Hooks ---------------- */
window.__sim = {
  goTo: (stationIdx, sub, overrides) => goToStation(stationIdx, sub, overrides),
  applyPreset: (id) => applyPreset(id),
  setTheme: (t) => { state.theme = t === 'light' ? 'light' : 'dark'; persist(); drawAll(); },
  setLang: (l) => switchLangPreserveTour(l),
  setTheatre: (on) => { state.theatre = Boolean(on); drawAll(); },
  setZoom: (z) => setZoom(z),
  setConsoleMode: (m) => setConsoleMode(m),
  toggleDemo: () => toggleDemoAnim(),
  startTour: (stationIdx = 0) => startOrToggleTour({ fromStation: stationIdx, forceStart: true }),
  pauseTour: () => {
    if (state.tourActive && !state.tourPaused && !state.tourCompleted) {
      startOrToggleTour();
    }
  },
  stopTour: () => { exitTour(false); drawAll(); },
  seekTourMs: (ms, autoPlay = false) => {
    if (!state.tourActive) {
      state.tourActive = true;
    }
    if (!autoPlay) {
      state.tourPaused = true;
      state.demoPlaying = false;
      cancelTourRaf();
      tourAudio.pause();
    }
    seekTourToMs(ms, { autoPlayAudio: autoPlay });
  },
  setVoiceEnabled: (on) => setVoiceEnabled(on),
  toggleTutor: (on) => toggleTutor(on),
  clickTutor: () => {
    if (!state.tutorEnabled) toggleTutor(true);
    tutor.cycleBubble(state.teacherMode);
    drawCanvasOnly();
    ensureTutorAnimLoop();
    return tutor.getSnapshot();
  },
  dragTutor: (nx, ny) => {
    if (!lastLayout) return null;
    const r = tutor.setManualPosition(
      Number(nx) * lastLayout.width,
      Number(ny) * lastLayout.height,
      lastLayout.width,
      lastLayout.height,
      {
        compact: lastLayout.width < 860,
        theatreMode: state.theatre,
        showInfo: lastLayout.width >= 860 && !state.theatre,
        tourMode: state.tourActive,
      }
    );
    drawCanvasOnly();
    ensureTutorAnimLoop();
    return { ...r, ...tutor.getSnapshot() };
  },
  resetTutorPosition: () => {
    tutor.unpinToAuto('fly-in');
    drawCanvasOnly();
    ensureTutorAnimLoop();
    return tutor.getSnapshot();
  },
  stepTutorMotion: (sec = 0.6) => {
    const steps = Math.max(1, Math.ceil((Number(sec) || 0.6) / 0.04));
    const dt = (Number(sec) || 0.6) / steps;
    for (let i = 0; i < steps; i++) {
      tutor.step(dt, { speaking: state.tourActive && state.voiceEnabled && tourAudio.state === AUDIO_STATES.PLAYING });
      drawCanvasOnly();
    }
    return tutor.getSnapshot();
  },
  getTutorState: () => ({
    enabled: state.tutorEnabled,
    ...tutor.getSnapshot(),
    bubbleOpen: tutor.isBubbleOpen(),
    bubbleHidden: Boolean(document.getElementById('tutor-bubble')?.hidden),
    unpinVisible: !Boolean(document.getElementById('tutor-unpin-chip')?.hidden),
    promptVisible: !Boolean(document.getElementById('tutor-prompt-pill')?.hidden),
  }),
  getTutorOcclusion: () => {
    if (!lastLayout || !state.tutorEnabled) {
      return { labelArea: 0, tickArea: 0, dotArea: 0, uiArea: 0, totalArea: 0, hitCount: 0, hits: [] };
    }
    const snap = tutor.getSnapshot();
    const { avoidRects } = collectTutorAvoidRects(lastLayout, getStageDomObstacles(), lastLayout.width, lastLayout.height);
    return snap.visualRect
      ? measureAvoidOverlap(snap.visualRect, avoidRects)
      : { labelArea: 0, tickArea: 0, dotArea: 0, uiArea: 0, totalArea: 0, hitCount: 0, hits: [] };
  },
  getAudioState: () => tourAudio.getAudioState(),
  getTourScriptManifest: () => getTourScriptManifest(),
  getTourDirectorState: () => (state.tourActive && lastTourFrame ? {
    beatId: lastTourFrame.beat.id,
    localU: lastTourFrame.localU,
    clauseIndex: lastTourFrame.clauseIndex,
    activeEffects: lastTourFrame.activeEffects.map((e) => e.kind),
    kpiPulse: lastTourFrame.kpiPulse,
    chapterVisible: Boolean(lastTourFrame.chapterBanner?.visible && lastTourFrame.chapterBanner.alpha > 0.01),
    mascotMood: lastTourFrame.mascotMood,
    stationBridge: lastTourFrame.stationBridge,
    completeBarVisible: !Boolean(document.getElementById('tour-complete-bar')?.hidden),
  } : null),
  openCheatSheet: (on) => openCheatSheet(Boolean(on)),
  openQuiz: (on, tab) => openQuiz(Boolean(on), tab),
  openDrawer: (on, tab) => openDrawer(Boolean(on), tab),
  setTeacherMode: (on) => { state.teacherMode = Boolean(on); drawAll(); },
  reset: () => {
    stopLimitAnim();
    stopDemoAnim();
    state.demoProgress = getSubStartPct(state.station, state.sub, state.lang);
    state.zoom = 1;
    Object.assign(state, DEFAULT_PARAMS, SUB_DEFAULTS[state.sub] || {});
    state.activePreset = null;
    tutor.resetBubble();
    tutor.requestStage('hop', { forceAuto: true });
    drawAll();
    ensureTutorAnimLoop();
  },
  getStationMarkers: () => getStationSubMarkers(state.station, state.lang),
  getState: () => ({
    ...getSnapshot(),
    theme: state.theme,
    lang: state.lang,
    theatre: state.theatre,
    teacherMode: state.teacherMode,
    tutorEnabled: state.tutorEnabled,
    zoom: state.zoom,
    consoleMode: state.consoleMode,
    demoPlaying: state.demoPlaying,
    demoSpeed: state.demoSpeed,
    demoProgress: state.demoProgress,
    tourActive: state.tourActive,
    tourPaused: state.tourPaused,
    tourCompleted: state.tourCompleted,
    tourElapsedMs: Math.round(state.tourElapsedMs),
    tourTotalMs: Math.round(getTotalTourMs(state.lang)),
    voiceEnabled: state.voiceEnabled,
  }),
  getComputed: () => lastComputed,
  getMetrics: () => ({
    sx: lastLayout?.sx ?? 0,
    sy: lastLayout?.sy ?? 0,
    width: lastLayout?.width ?? 0,
    height: lastLayout?.height ?? 0,
    handles: (lastLayout?.handles || []).map((h) => ({ id: h.id, x: h.x, y: h.y })),
    stackDepth: stateStack.stack.length,
  }),
};

window.__film = {
  draw: () => drawCanvasOnly(),
  setLimitT: (t) => { stopLimitAnim(); stopDemoAnim(); state.limitT = clamp(Number(t), 0, 1); state.demoProgress = clamp(state.limitT * 100, 0, 100); drawAll(); },
  setState: (patch) => { if (patch && typeof patch === 'object') Object.assign(state, patch); drawAll(); },
};

// Initial render & async audio manifest hydration (graceful silent fallback if offline/missing)
drawAll();
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => { drawCanvasOnly(); }).catch(() => {});
}
ensureTutorAnimLoop();
tourAudio.loadManifest('./audio/manifest.json').then((manifestData) => {
  if (manifestData && applyAudioManifestTimings(manifestData)) {
    tourAudio.preloadStation(state.lang, state.station);
    if (!state.tourActive) {
      state.demoProgress = getSubStartPct(state.station, state.sub, state.lang);
    }
    syncAudioStatusChip();
    updateDemoProgressUI();
  }
  if (query.tour) {
    startOrToggleTour({ fromStation: state.station, fromSub: state.sub, forceStart: true });
  }
});
window.__ready = true;
