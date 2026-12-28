/**
 * Uni+ Circle Universe — Application Controller
 * Wires circleEngine SSOT, equal-aspect Canvas 2D renderer, pointer dragging,
 * SessionStateStack modals, 60s Speedrun Challenge, 16 MC + 4 LQ, Teacher Mode,
 * Dual Theme (Dark Black-Gold / Warm Ivory), Bilingual (zh-HK / en), and window.__sim / __film hooks.
 */

import {
  PRECISION_POLICY,
  clamp,
  formatAngle,
  formatNum,
  ptOnCircle,
  angleFromOriginDeg,
  solveChordPerp,
  solveEqualChords,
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
  renderMainCanvas,
  renderMiniTheorem,
  renderSpeedrunCanvas,
} from './canvasRenderer.js';

const DEFAULT_PARAMS = {
  // Station 0: chords
  chordA: 208,
  chordB: 332,
  chordC: 42,
  spanDeg: 100,
  offCentre: false,
  refX: 2.0,
  refY: 0.6,
  lockEqual: true,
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
  equal: { chordA: 205, chordB: 305, chordC: 35, spanDeg: 100, lockEqual: true },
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

const state = {
  station: query.station !== null ? query.station : 1,
  sub: query.sub !== null ? query.sub : 'centre',
  theme: query.theme || document.documentElement.dataset.theme || saved?.theme || 'dark',
  lang: query.lang || saved?.lang || 'zh-HK',
  theatre: Boolean(query.theatre),
  teacherMode: false,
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

let lastComputed = null;
let lastLayout = null;
let activeHandle = null;
let activeSliderId = null;
let lastCtrlStructKey = '';
let presetLang = '';
let limitRaf = null;
let limitPlaying = false;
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

function persist() {
  saveProgress({
    lang: state.lang,
    theme: state.theme,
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
      spanDeg: state.spanDeg,
      lockEqual: state.lockEqual,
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

function renderChromeText() {
  const L = state.lang;
  document.documentElement.lang = L;
  document.documentElement.dataset.theme = state.theme;
  document.title = `${tUi(L, 'appTitle')}｜${tUi(L, 'appSubtitle')}`;
  document.body.dataset.theatre = state.theatre ? '1' : '0';
  document.body.dataset.teacher = state.teacherMode ? '1' : '0';

  document.getElementById('ui-app-title').textContent = tUi(L, 'appTitle');
  document.getElementById('ui-app-sub').textContent = tUi(L, 'appSubtitle');
  document.getElementById('btn-cheatsheet').textContent = `⊞ ${tUi(L, 'btnCheatSheet')}`;
  document.getElementById('btn-quiz').textContent = `⚡ ${tUi(L, 'btnQuiz')}`;
  document.getElementById('btn-notes').textContent = `📖 ${tUi(L, 'btnNotes')}`;
  const teacherBtn = document.getElementById('btn-teacher');
  teacherBtn.textContent = `🎓 ${tUi(L, 'btnTeacher')}`;
  teacherBtn.classList.toggle('active', state.teacherMode);
  const theatreBtn = document.getElementById('btn-theatre');
  theatreBtn.textContent = `🎬 ${tUi(L, 'btnTheatre')}`;
  theatreBtn.classList.toggle('active', state.theatre);
  document.getElementById('btn-theatre-exit').textContent = `✕ ${tUi(L, 'btnExitTheatre')}`;
  document.getElementById('btn-theme').textContent = state.theme === 'dark' ? `☀ ${tUi(L, 'btnThemeLight')}` : `🌙 ${tUi(L, 'btnThemeDark')}`;
  document.getElementById('btn-lang').textContent = tUi(L, 'btnLang');
  document.getElementById('btn-reset').textContent = tUi(L, 'btnReset');
  document.getElementById('ui-drag-hint').textContent = tUi(L, 'dragHint');
  document.getElementById('ui-ctrl-title').textContent = tUi(L, 'ctrlTitle');
  document.getElementById('ui-preset-title').textContent = tUi(L, 'presetTitle');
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
      pb.onclick = () => applyPreset(p.id);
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
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dock-btn' + (state.station === i ? ' active' : '');
    b.innerHTML = `<small>0${i + 1}</small><span>${tUi(L, `station${i}`)}</span>`;
    b.onclick = () => goToStation(i, STATION_SUBS[i][0]);
    dock.appendChild(b);
  }

  const subRow = document.getElementById('sub-row');
  subRow.innerHTML = '';
  for (const sub of STATION_SUBS[state.station]) {
    const sb = document.createElement('button');
    sb.type = 'button';
    sb.className = 'sbtn' + (state.sub === sub ? ' active' : '');
    sb.textContent = tUi(L, `sub_${sub}`);
    sb.onclick = () => goToStation(state.station, sub);
    subRow.appendChild(sb);
  }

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
    isTrap = true;
    badgeTxt = tUi(L, 'statusTrap');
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
    if (comp.testMode === 'same_segment') {
      en = 'converse of ∠s in same segment';
      zh = '同弓形圓周角逆定理';
    }
    if (!comp.isConcyclic) {
      isTrap = true;
      badgeTxt = tUi(L, 'statusFalse');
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
}

function metricHtml(lbl, val, cls = '') {
  return `<div class="metric-box"><div class="metric-lbl">${lbl}</div><div class="metric-val ${cls}">${val}</div></div>`;
}

function getCtrlStructKey() {
  return `${state.lang}|${state.sub}|${state.offCentre ? 1 : 0}|${state.lockEqual ? 1 : 0}|${state.trapOABC ? 1 : 0}`;
}

function syncControlStructure(comp) {
  const key = getCtrlStructKey();
  if (key === lastCtrlStructKey) return;
  lastCtrlStructKey = key;

  const L = state.lang;
  const grp = document.getElementById('ctrl-group');
  const s = state.sub;
  let cHtml = '';

  if (s === 'perp') {
    cHtml = `
      <label class="toggle-row trap-box">
        <span>${tUi(L, 'lblOffCentre')}</span>
        <input type="checkbox" id="chk-offcentre" ${state.offCentre ? 'checked' : ''}>
      </label>
      ${state.offCentre ? `
      <div class="slider-row">
        <div class="slider-top"><span>${tUi(L, 'lblRefOffset')}</span><span id="val-refx">${formatNum(state.refX)}</span></div>
        <input type="range" id="rng-refx" min="-3.0" max="3.0" step="0.05" value="${state.refX}">
      </div>` : ''}
    `;
  } else if (s === 'equal') {
    cHtml = `
      <label class="toggle-row">
        <span>${tUi(L, 'lblLockEqual')}</span>
        <input type="checkbox" id="chk-lockeq" ${state.lockEqual ? 'checked' : ''}>
      </label>
      ${!state.lockEqual ? `
      <div class="slider-row">
        <div class="slider-top"><span>${tUi(L, 'lblChordSpan')}</span><span id="val-span">${formatAngle(comp.effSpan, 0)}</span></div>
        <input type="range" id="rng-span" min="32" max="174" step="1" value="${Math.round(comp.effSpan)}">
      </div>` : ''}
    `;
  } else if (s === 'centre' || s === 'semi') {
    cHtml = `
      <div class="slider-row">
        <div class="slider-top"><span>${tUi(L, 'lblAngleC')}</span><span id="val-cdeg">${formatAngle(state.cDeg, 0)}</span></div>
        <input type="range" id="rng-cdeg" min="0" max="360" step="1" value="${Math.round(state.cDeg)}">
      </div>
    `;
  } else if (s === 'same' || s === 'ext') {
    cHtml = `
      <div class="slider-row">
        <div class="slider-top"><span>${tUi(L, 'lblAngleD')}</span><span id="val-ddeg">${formatAngle(state.dDeg, 0)}</span></div>
        <input type="range" id="rng-ddeg" min="0" max="360" step="1" value="${Math.round(state.dDeg)}">
      </div>
    `;
  } else if (s === 'opp') {
    cHtml = `
      <label class="toggle-row trap-box">
        <span>${tUi(L, 'lblTrapOABC')}</span>
        <input type="checkbox" id="chk-oabc" ${state.trapOABC ? 'checked' : ''}>
      </label>
      ${state.trapOABC ? `
      <div class="slider-row">
        <div class="slider-top"><span>${tUi(L, 'lblAngleB')}</span><span id="val-bdeg">${formatAngle(state.bDeg, 0)}</span></div>
        <input type="range" id="rng-bdeg" min="0" max="360" step="1" value="${Math.round(state.bDeg)}">
      </div>` : `
      <div class="slider-row">
        <div class="slider-top"><span>${tUi(L, 'lblAngleD')}</span><span id="val-ddeg">${formatAngle(state.dDeg, 0)}</span></div>
        <input type="range" id="rng-ddeg" min="0" max="360" step="1" value="${Math.round(state.dDeg)}">
      </div>`}
    `;
  } else if (s === 'concyclic') {
    cHtml = `
      <div class="inline-btns">
        <button type="button" class="tbtn accent" id="btn-snap-circle">${tUi(L, 'btnSnapCircle')}</button>
      </div>
    `;
  } else if (s === 'rad') {
    cHtml = `
      <div class="slider-row">
        <div class="slider-top"><span>${tUi(L, 'lblAngleP')}</span><span id="val-pdeg">${formatAngle(state.pDeg, 0)}</span></div>
        <input type="range" id="rng-pdeg" min="0" max="360" step="1" value="${Math.round(state.pDeg)}">
      </div>
    `;
  } else if (s === 'kite') {
    cHtml = `
      <div class="slider-row">
        <div class="slider-top"><span>${tUi(L, 'lblDistK')}</span><span id="val-distk">${formatNum(comp.distOK)}</span></div>
        <input type="range" id="rng-distk" min="5.9" max="13.0" step="0.05" value="${comp.distOK.toFixed(2)}">
      </div>
    `;
  } else {
    cHtml = `
      <div class="inline-btns">
        <button type="button" class="sbtn ${state.side === 'right' ? 'active' : ''}" id="btn-side-r">${tUi(L, 'lblSideRight')}</button>
        <button type="button" class="sbtn ${state.side === 'left' ? 'active' : ''}" id="btn-side-l">${tUi(L, 'lblSideLeft')}</button>
      </div>
      <div class="slider-row">
        <div class="slider-top"><span>${tUi(L, 'lblLimitProof')}</span><span id="val-limitt">${state.limitT.toFixed(2)}</span></div>
        <input type="range" id="rng-limitt" min="0" max="1" step="0.005" value="${state.limitT}">
      </div>
      <div class="inline-btns">
        <button type="button" class="tbtn accent" id="btn-play-limit">${limitPlaying ? tUi(L, 'btnPauseLimit') : tUi(L, 'btnPlayLimit')}</button>
      </div>
      <div class="slider-row">
        <div class="slider-top"><span>${tUi(L, 'lblAngleR')}</span><span id="val-rdeg">${formatAngle(state.rDeg, 0)}</span></div>
        <input type="range" id="rng-rdeg" min="0" max="360" step="1" value="${Math.round(state.rDeg)}">
      </div>
    `;
  }

  grp.innerHTML = cHtml;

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
      state.activePreset = null;
      syncPresetChipsActive();
      onVal(Number(e.target.value));
      drawLiveUpdate();
    });
    el.addEventListener('change', () => {
      if (activeSliderId === id) activeSliderId = null;
      markExplored();
    });
  };

  bind('chk-offcentre', 'change', (e) => { state.activePreset = null; state.offCentre = e.target.checked; markExplored(); drawAll(); });
  bindSlider('rng-refx', (v) => { state.refX = v; });
  bind('chk-lockeq', 'change', (e) => { state.activePreset = null; state.lockEqual = e.target.checked; markExplored(); drawAll(); });
  bindSlider('rng-span', (v) => { state.spanDeg = v; });
  bindSlider('rng-bdeg', (v) => { state.bDeg = v; });
  bindSlider('rng-cdeg', (v) => { state.cDeg = v; });
  bindSlider('rng-ddeg', (v) => { state.dDeg = v; });
  bind('chk-oabc', 'change', (e) => {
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
  bind('btn-snap-circle', 'click', () => {
    if (lastComputed && lastComputed.snapD) {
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
  bind('btn-side-r', 'click', () => {
    state.activePreset = null;
    state.side = 'right';
    state.limitT = 1;
    stopLimitAnim();
    syncPresetChipsActive();
    markExplored();
    drawLiveUpdate();
  });
  bind('btn-side-l', 'click', () => {
    state.activePreset = null;
    state.side = 'left';
    state.limitT = 1;
    stopLimitAnim();
    syncPresetChipsActive();
    markExplored();
    drawLiveUpdate();
  });
  bindSlider('rng-limitt', (v) => {
    stopLimitAnim();
    state.limitT = v;
    if (v < 0.999) state.side = 'right';
  });
  bind('btn-play-limit', 'click', toggleLimitAnim);
  bindSlider('rng-rdeg', (v) => { state.rDeg = v; });
}

function getAltFormulaText(comp) {
  return comp.isAtLimit
    ? (state.lang === 'en' ? `Tan-chord ∠ = ${formatAngle(comp.tanChordDeg)} = Opp. inscribed ∠` : `切弦角 = ${formatAngle(comp.tanChordDeg)} = 交錯圓周角`)
    : `S → P (${comp.limitT.toFixed(2)}): ∠EPQ = ∠SRQ = ${formatAngle(comp.secantExtDeg)}`;
}

function syncSliderControl(id, value, valId, text) {
  const lbl = document.getElementById(valId);
  if (lbl) lbl.textContent = text;
  const el = document.getElementById(id);
  if (el && document.activeElement !== el && activeSliderId !== id) {
    el.value = String(value);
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
      mHtml =
        metricHtml('AF', formatNum(comp.distAF), 'warn') +
        metricHtml('FB', formatNum(comp.distFB), 'warn') +
        metricHtml('PF', formatNum(comp.distPF)) +
        metricHtml('AM = MB', formatNum(comp.distAM));
      fText = `AF = ${formatNum(comp.distAF)} ${comp.isBisected ? '=' : '≠'} FB = ${formatNum(comp.distFB)}  (P ≠ O)`;
    } else {
      mHtml =
        metricHtml('AM = MB', formatNum(comp.distAM), 'ok') +
        metricHtml('OM (d)', formatNum(comp.distOM)) +
        metricHtml('AB', formatNum(comp.chordLen)) +
        metricHtml('∠OMA', formatAngle(comp.angleAtM), 'ok');
      fText = `r² = d² + (AB/2)²  ⇒  ${formatNum(comp.pythLHS)} = ${formatNum(comp.pythRHS)}`;
    }
    syncSliderControl('rng-refx', state.refX, 'val-refx', formatNum(state.refX));
    const chk = document.getElementById('chk-offcentre');
    if (chk) chk.checked = Boolean(state.offCentre);
  } else if (s === 'equal') {
    mHtml =
      metricHtml('AB', formatNum(comp.lenAB)) +
      metricHtml('CD', formatNum(comp.lenCD), comp.chordsEqual ? 'ok' : '') +
      metricHtml('d₁ (OM₁)', formatNum(comp.d1)) +
      metricHtml('d₂ (OM₂)', formatNum(comp.d2), comp.equidistant ? 'ok' : 'warn');
    fText = comp.chordsEqual
      ? `AB = CD = ${formatNum(comp.lenAB)}  ⇔  d₁ = d₂ = ${formatNum(comp.d1)}`
      : `d₂ ${comp.d2 < comp.d1 ? '<' : '>'} d₁  ⇒  CD ${comp.lenCD > comp.lenAB ? '>' : '<'} AB`;
    syncSliderControl('rng-span', Math.round(comp.effSpan), 'val-span', formatAngle(comp.effSpan, 0));
    const chk = document.getElementById('chk-lockeq');
    if (chk) chk.checked = Boolean(state.lockEqual);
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
    syncSliderControl('rng-cdeg', Math.round(state.cDeg), 'val-cdeg', formatAngle(state.cDeg, 0));
  } else if (s === 'semi') {
    mHtml =
      metricHtml('∠ACB', formatAngle(comp.angleC), 'ok') +
      metricHtml('∠CAB', formatAngle(comp.angleA)) +
      metricHtml('∠CBA', formatAngle(comp.angleB)) +
      metricHtml('Σ △ABC', formatAngle(comp.sumCheck), 'ok');
    fText = `AB = 2R = ${formatNum(2 * comp.r)}  ⇒  ∠ACB = 90°  (C ≠ A, B)`;
    syncSliderControl('rng-cdeg', Math.round(state.cDeg), 'val-cdeg', formatAngle(state.cDeg, 0));
  } else if (s === 'same') {
    mHtml =
      metricHtml('∠ACB', formatAngle(comp.angleC), 'ok') +
      metricHtml('∠ADB', formatAngle(comp.angleD), comp.sameArc ? 'ok' : 'warn') +
      metricHtml(comp.sameArc ? '|∠C−∠D|' : '∠C+∠D', comp.sameArc ? formatAngle(comp.diffDeg) : formatAngle(comp.sumDeg)) +
      metricHtml(L === 'en' ? 'Arc AB' : '弧 AB', formatAngle(comp.arcABDeg));
    fText = comp.sameArc
      ? (L === 'en' ? `Same arc: ∠ACB = ∠ADB = ${formatAngle(comp.angleC)}` : `同弓形：∠ACB = ∠ADB = ${formatAngle(comp.angleC)}`)
      : (L === 'en' ? `Opposite arcs: ∠ACB + ∠ADB = ${formatAngle(comp.sumDeg)} = 180°` : `相反兩側：∠ACB + ∠ADB = ${formatAngle(comp.sumDeg)} = 180°`);
    syncSliderControl('rng-ddeg', Math.round(state.dDeg), 'val-ddeg', formatAngle(state.dDeg, 0));
  } else if (s === 'opp') {
    if (comp.trapOABC) {
      mHtml =
        metricHtml('∠ABC', formatAngle(comp.angleB)) +
        metricHtml(L === 'en' ? '∠AOC (int.)' : '∠AOC (內)', formatAngle(comp.interiorAOC), 'warn') +
        metricHtml(L === 'en' ? 'Reflex ∠AOC' : '反角 ∠AOC', formatAngle(comp.reflexAOC)) +
        metricHtml('∠B + ∠O', formatAngle(comp.sumOB), 'warn');
      if (comp.subtSweep > 180) {
        fHtml = L === 'en'
          ? `O is centre! Reflex ∠AOC = 2∠ABC = ${formatAngle(comp.reflexAOC)} <span class="nowrap">(not 180°−∠B)</span>`
          : `O 唔喺圓周！反角 ∠AOC = 2∠ABC = ${formatAngle(comp.reflexAOC)}<span class="nowrap">（唔係 180°−∠B）</span>`;
      } else {
        fHtml = L === 'en'
          ? `O is centre! ∠AOC = 2∠ABC = ${formatAngle(comp.interiorAOC)} <span class="nowrap">(not 180°−∠B)</span>`
          : `O 唔喺圓周！∠AOC = 2∠ABC = ${formatAngle(comp.interiorAOC)}<span class="nowrap">（唔係 180°−∠B）</span>`;
      }
      syncSliderControl('rng-bdeg', Math.round(state.bDeg), 'val-bdeg', formatAngle(state.bDeg, 0));
    } else {
      mHtml =
        metricHtml(`∠${comp.oppPair1.names[0]}`, formatAngle(comp.oppPair1.a)) +
        metricHtml(`∠${comp.oppPair1.names[1]}`, formatAngle(comp.oppPair1.b)) +
        metricHtml(`∠${comp.oppPair2.names[0]}`, formatAngle(comp.oppPair2.a)) +
        metricHtml(`∠${comp.oppPair2.names[1]}`, formatAngle(comp.oppPair2.b));
      fText = `∠${comp.oppPair1.names[0]}+∠${comp.oppPair1.names[1]} = 180°  |  ∠${comp.oppPair2.names[0]}+∠${comp.oppPair2.names[1]} = 180°`;
      syncSliderControl('rng-ddeg', Math.round(state.dDeg), 'val-ddeg', formatAngle(state.dDeg, 0));
    }
    const chk = document.getElementById('chk-oabc');
    if (chk) chk.checked = Boolean(state.trapOABC);
  } else if (s === 'ext') {
    mHtml =
      metricHtml(L === 'en' ? 'Ext. ∠DCE' : '外角 ∠DCE', formatAngle(comp.extAngleDCE), 'ok') +
      metricHtml(L === 'en' ? 'Int. Opp. ∠BAD' : '內對角 ∠BAD', formatAngle(comp.intOppAngleBAD), 'ok') +
      metricHtml(L === 'en' ? 'Adj. ∠BCD' : '鄰角 ∠BCD', formatAngle(comp.intAdjBCD)) +
      metricHtml(tUi(L, 'lblDiff'), formatAngle(comp.errDeg));
    fText = `∠DCE = ${formatAngle(comp.extAngleDCE)} = ∠BAD`;
    syncSliderControl('rng-ddeg', Math.round(state.dDeg), 'val-ddeg', formatAngle(state.dDeg, 0));
  } else if (s === 'concyclic') {
    mHtml =
      metricHtml('OD', formatNum(comp.distOD), comp.isConcyclic ? 'ok' : 'warn') +
      metricHtml('R', formatNum(comp.r)) +
      metricHtml('∠ABC', formatAngle(comp.angleB)) +
      metricHtml('∠ADC', formatAngle(comp.angleD), comp.isConcyclic ? 'ok' : 'warn');
    fText = comp.testMode === 'opp_supp'
      ? (L === 'en' ? `∠B + ∠D = ${formatAngle(comp.oppSum)}  (Concyclic iff 180°)` : `∠B + ∠D = ${formatAngle(comp.oppSum)}（等於 180° 即共圓）`)
      : (L === 'en' ? `|∠D − ∠B| = ${formatAngle(comp.sameSideDiff)}  (Concyclic iff 0°)` : `|∠D − ∠B| = ${formatAngle(comp.sameSideDiff)}（等於 0° 即共圓）`);
  } else if (s === 'rad') {
    mHtml =
      metricHtml('∠OPT', formatAngle(comp.angleOPT), 'ok') +
      metricHtml('OP (R)', formatNum(comp.r)) +
      metricHtml('P (°)', formatAngle(comp.pDeg, 0)) +
      metricHtml(tUi(L, 'lblPrecision'), PRECISION_POLICY.internal);
    fText = L === 'en' ? 'OP ⊥ tangent  ⇒  ∠OPT = 90°  (∀ P on circle)' : 'OP ⊥ 切線  ⇒  ∠OPT = 90°（任何圓周點 P）';
    syncSliderControl('rng-pdeg', Math.round(state.pDeg), 'val-pdeg', formatAngle(state.pDeg, 0));
  } else if (s === 'kite') {
    mHtml =
      metricHtml('KA', formatNum(comp.lenKA), 'ok') +
      metricHtml('KB', formatNum(comp.lenKB), 'ok') +
      metricHtml('∠AOB', formatAngle(comp.angleAOB)) +
      metricHtml('∠AKB', formatAngle(comp.angleAKB));
    fText = `KA = KB = ${formatNum(comp.lenKA)}  |  ∠O + ∠K = ${formatAngle(comp.sumOK)}`;
    syncSliderControl('rng-distk', comp.distOK.toFixed(2), 'val-distk', formatNum(comp.distOK));
  } else {
    mHtml =
      metricHtml(comp.isAtLimit ? tUi(L, 'lblTanChordAng') : tUi(L, 'lblExtEPQ'), formatAngle(comp.isAtLimit ? comp.tanChordDeg : comp.secantExtDeg), 'ok') +
      metricHtml(comp.isAtLimit ? tUi(L, 'lblOppAng') : tUi(L, 'lblOppSRQ'), formatAngle(comp.isAtLimit ? comp.altInscribedDeg : comp.oppCyclicDeg), 'ok') +
      metricHtml(tUi(L, 'lblLimitT'), comp.limitT.toFixed(2)) +
      metricHtml(tUi(L, 'lblDiff'), formatAngle(comp.isAtLimit ? comp.theoremErrDeg : comp.limitErrDeg));
    fText = getAltFormulaText(comp);
    syncSliderControl('rng-limitt', state.limitT, 'val-limitt', state.limitT.toFixed(2));
    syncSliderControl('rng-rdeg', Math.round(state.rDeg), 'val-rdeg', formatAngle(state.rDeg, 0));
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
}

function renderControlsAndReadouts(comp) {
  syncControlStructure(comp);
  updateReadoutsAndValues(comp);
}

function markExplored() {
  upgradeMastery(state.mastery, `s${state.station}`, 'explored');
  persist();
}

function drawCanvasOnly() {
  lastComputed = computeCurrent();
  lastLayout = renderMainCanvas(canvas, ctx, state, lastComputed, {
    activeHandle,
    pulseTime: performance.now() / 1000,
  });
  renderReasonBar(lastComputed);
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
  const sIdx = clamp(Math.round(stationIdx), 0, 3);
  state.station = sIdx;
  const allowed = STATION_SUBS[sIdx];
  state.sub = allowed.includes(sub) ? sub : allowed[0];
  state.activePreset = null;
  if (patch && typeof patch === 'object') Object.assign(state, patch);
  upgradeMastery(state.mastery, `s${sIdx}`, 'visited');
  persist();
  drawAll();
}

function applyPreset(id) {
  const p = PRESETS_P1_P8.find((x) => x.id === id);
  if (!p) return;
  stopLimitAnim();
  state.station = p.station;
  state.sub = p.sub;
  Object.assign(state, p.patch);
  state.activePreset = p.id;
  upgradeMastery(state.mastery, `s${p.station}`, 'explored');
  persist();
  drawAll();
}

function stopLimitAnim() {
  limitPlaying = false;
  if (limitRaf !== null) {
    cancelAnimationFrame(limitRaf);
    limitRaf = null;
  }
}

function toggleLimitAnim() {
  if (limitPlaying) {
    stopLimitAnim();
    updateReadoutsAndValues(lastComputed);
    return;
  }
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
    drawLiveUpdate();
    if (p < 1) limitRaf = requestAnimationFrame(tick);
    else {
      stopLimitAnim();
      updateReadoutsAndValues(lastComputed);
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
  if (!lastLayout || !lastLayout.handles.length) return;
  const { px, py } = pointerToWorld(e);
  const hitBonus = e.pointerType === 'touch' ? 8 : 0;
  let best = null;
  let bestD = Infinity;
  for (const h of lastLayout.handles) {
    const d = Math.hypot(px - h.x, py - h.y);
    if (d <= h.hitR + hitBonus && d < bestD) {
      bestD = d;
      best = h;
    }
  }
  if (!best) return;
  activeHandle = best.id;
  canvas.classList.add('dragging');
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  drawCanvasOnly();
});

canvas.addEventListener('pointermove', (e) => {
  if (!activeHandle || !lastLayout) return;
  const { wx, wy } = pointerToWorld(e);
  const ang = angleFromOriginDeg({ x: wx, y: wy });
  state.activePreset = null;

  if (state.sub === 'perp') {
    if (activeHandle === 'A') state.chordA = ang;
    else if (activeHandle === 'B') state.chordB = ang;
    else if (activeHandle === 'P') { state.refX = clamp(wx, -3.2, 3.2); state.refY = clamp(wy, -3.2, 3.2); }
  } else if (state.sub === 'equal') {
    if (activeHandle === 'A') state.chordA = ang;
    else if (activeHandle === 'B') state.chordB = ang;
    else if (activeHandle === 'C') state.chordC = ang;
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
    if (activeHandle === 'Q') state.qDeg = ang;
    else if (activeHandle === 'R') state.rDeg = ang;
  }

  syncPresetChipsActive();
  drawLiveUpdate();
});

const endDrag = (e) => {
  if (!activeHandle) return;
  activeHandle = null;
  canvas.classList.remove('dragging');
  try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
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

/* ---------------- Top Toolbar Events ---------------- */
document.getElementById('btn-cheatsheet').onclick = () => openCheatSheet(true);
document.getElementById('btn-close-cs').onclick = () => openCheatSheet(false);
document.getElementById('btn-quiz').onclick = () => openQuiz(true, 'speedrun');
document.getElementById('btn-close-quiz').onclick = () => openQuiz(false);
document.getElementById('btn-notes').onclick = () => openDrawer(true, 'notes');
document.getElementById('btn-close-drawer').onclick = () => openDrawer(false);
document.getElementById('btn-teacher').onclick = () => {
  state.teacherMode = !state.teacherMode;
  drawAll();
  if (document.getElementById('modal-quiz').classList.contains('open')) renderQuizModal();
};
document.getElementById('btn-theatre').onclick = () => { state.theatre = !state.theatre; drawAll(); };
document.getElementById('btn-theatre-exit').onclick = () => { state.theatre = false; drawAll(); };
document.getElementById('btn-theme').onclick = () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  persist();
  drawAll();
  if (document.getElementById('modal-quiz').classList.contains('open') && quizTab === 'speedrun' && srState.running) {
    renderSpeedrunCanvas(document.getElementById('sr-canvas'), srState.question, state.theme);
  }
};
document.getElementById('btn-lang').onclick = () => {
  state.lang = state.lang === 'zh-HK' ? 'en' : 'zh-HK';
  persist();
  drawAll();
  if (document.getElementById('modal-quiz').classList.contains('open')) renderQuizModal();
  if (document.getElementById('drawer-panel').classList.contains('open')) renderDrawer();
};
document.getElementById('btn-reset').onclick = () => {
  stopLimitAnim();
  Object.assign(state, DEFAULT_PARAMS, SUB_DEFAULTS[state.sub] || {});
  state.activePreset = null;
  drawAll();
};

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
  if (e.key !== 'Escape') return;
  if (document.getElementById('modal-cheatsheet').classList.contains('open')) openCheatSheet(false);
  else if (document.getElementById('modal-quiz').classList.contains('open')) openQuiz(false);
  else if (document.getElementById('drawer-panel').classList.contains('open')) openDrawer(false);
  else if (state.theatre) { state.theatre = false; drawAll(); }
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
  setLang: (l) => { state.lang = l === 'en' ? 'en' : 'zh-HK'; persist(); drawAll(); },
  setTheatre: (on) => { state.theatre = Boolean(on); drawAll(); },
  openCheatSheet: (on) => openCheatSheet(Boolean(on)),
  openQuiz: (on, tab) => openQuiz(Boolean(on), tab),
  openDrawer: (on, tab) => openDrawer(Boolean(on), tab),
  setTeacherMode: (on) => { state.teacherMode = Boolean(on); drawAll(); },
  reset: () => { stopLimitAnim(); Object.assign(state, DEFAULT_PARAMS, SUB_DEFAULTS[state.sub] || {}); state.activePreset = null; drawAll(); },
  getState: () => ({ ...getSnapshot(), theme: state.theme, lang: state.lang, theatre: state.theatre, teacherMode: state.teacherMode }),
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
  setLimitT: (t) => { stopLimitAnim(); state.limitT = clamp(Number(t), 0, 1); drawAll(); },
  setState: (patch) => { if (patch && typeof patch === 'object') Object.assign(state, patch); drawAll(); },
};

// Initial render
drawAll();
window.__ready = true;
