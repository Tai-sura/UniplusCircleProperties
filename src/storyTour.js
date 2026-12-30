/**
 * Uni+ Circle Universe — 4-Station, 16-Beat Zero-DOM Guided Tour Timeline
 * Multi-phase keyframe tracks, clause-synced bilingual captions, vector director effects,
 * KPI pulse cues, and mascot micro-motion synchronized to audio/manifest.json.
 */

export const STATION_COUNT = 4;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function applyEase(t, mode = 'smooth') {
  const x = clamp01(t);
  if (mode === 'out') {
    const inv = 1 - x;
    return 1 - inv * inv * inv;
  }
  if (mode === 'linear') return x;
  return x * x * (3 - 2 * x);
}

/**
 * Sample a beat's multi-phase keyframe track at normalized progress localU ∈ [0, 1].
 * Interpolates every numeric key in `params` and takes `flags` from the active segment start.
 */
export function sampleKeyframes(keyframes, localU) {
  if (!Array.isArray(keyframes) || keyframes.length === 0) {
    return { params: {}, flags: {} };
  }
  const u = clamp01(localU);
  if (keyframes.length === 1 || u <= keyframes[0].u) {
    return {
      params: { ...(keyframes[0].params || {}) },
      flags: { ...(keyframes[0].flags || {}) },
    };
  }
  const last = keyframes[keyframes.length - 1];
  if (u >= last.u) {
    return {
      params: { ...(last.params || {}) },
      flags: { ...(last.flags || {}) },
    };
  }
  for (let i = 0; i < keyframes.length - 1; i++) {
    const k0 = keyframes[i];
    const k1 = keyframes[i + 1];
    if (u >= k0.u && u <= k1.u) {
      const span = Math.max(1e-6, k1.u - k0.u);
      const t = applyEase((u - k0.u) / span, k1.ease || k0.ease || 'smooth');
      const p0 = k0.params || {};
      const p1 = k1.params || {};
      const params = {};
      const keys = new Set([...Object.keys(p0), ...Object.keys(p1)]);
      for (const key of keys) {
        const v0 = p0[key];
        const v1 = p1[key];
        if (typeof v0 === 'number' && typeof v1 === 'number') {
          params[key] = v0 + (v1 - v0) * t;
        } else if (v0 !== undefined) {
          params[key] = v0;
        } else {
          params[key] = v1;
        }
      }
      const flags = { ...(k0.flags || {}) };
      return { params, flags };
    }
  }
  return {
    params: { ...(last.params || {}) },
    flags: { ...(last.flags || {}) },
  };
}

export function getActiveClause(clauses, localU) {
  if (!Array.isArray(clauses) || clauses.length === 0) {
    return { index: 0, text: '' };
  }
  const u = clamp01(localU);
  let activeIdx = 0;
  for (let i = 0; i < clauses.length; i++) {
    if (clauses[i].u <= u + 1e-6) activeIdx = i;
    else break;
  }
  return { index: activeIdx, text: clauses[activeIdx].text };
}

export function getActiveEffects(effects, localU) {
  if (!Array.isArray(effects) || effects.length === 0) return [];
  const u = clamp01(localU);
  const out = [];
  for (const fx of effects) {
    if (u >= fx.u0 && u <= fx.u1) {
      const span = Math.max(1e-4, fx.u1 - fx.u0);
      out.push({ ...fx, progress: clamp01((u - fx.u0) / span) });
    }
  }
  return out;
}

export function getActiveKpiPulse(kpiPulses, localU) {
  const indexSet = new Set();
  let formula = false;
  let reason = false;
  if (Array.isArray(kpiPulses)) {
    const u = clamp01(localU);
    for (const p of kpiPulses) {
      if (u >= p.u0 && u <= p.u1) {
        if (Array.isArray(p.indices)) {
          for (const idx of p.indices) indexSet.add(idx);
        }
        if (p.formula) formula = true;
        if (p.reason) reason = true;
      }
    }
  }
  return {
    indices: Array.from(indexSet).sort((a, b) => a - b),
    formula,
    reason,
  };
}

export function getActiveMascot(beat, localU) {
  if (!beat || !Array.isArray(beat.mascotCues) || beat.mascotCues.length === 0) {
    return { mood: beat?.mascot || 'idle', anim: '' };
  }
  const u = clamp01(localU);
  let active = beat.mascotCues[0];
  for (const cue of beat.mascotCues) {
    if (cue.u <= u + 1e-6) active = cue;
    else break;
  }
  return { mood: active.mood || beat.mascot || 'idle', anim: active.anim || '' };
}

const STATION_BRIDGE_KINDS = Object.freeze({
  1: 'chords_to_angles',
  2: 'cross_to_cyclic',
  3: 'concyclic_to_tangent',
});

export function computeStationBridge(stationIdx, stationLocalSec) {
  const sec = Math.max(0, Number(stationLocalSec) || 0);
  if (stationIdx <= 0 || sec >= 0.70 || !STATION_BRIDGE_KINDS[stationIdx]) {
    return { active: false, fromStation: -1, toStation: stationIdx, progress: 1, alpha: 0, kind: '' };
  }
  const progress = clamp01(sec / 0.70);
  const alpha = clamp01(1 - progress * progress);
  return {
    active: true,
    fromStation: stationIdx - 1,
    toStation: stationIdx,
    progress,
    alpha,
    kind: STATION_BRIDGE_KINDS[stationIdx],
  };
}

function computeChapterBanner(stationIdx, stationLocalSec) {
  const sec = Math.max(0, Number(stationLocalSec) || 0);
  const visible = sec < 1.85;
  let alpha = 0;
  if (visible) {
    if (sec < 0.22) alpha = sec / 0.22;
    else if (sec <= 1.40) alpha = 1;
    else alpha = clamp01((1.85 - sec) / 0.45);
  }
  return { visible, stationIdx, alpha, bridgeKey: `tourBridgeS${stationIdx}` };
}

export const TOUR_BEATS = Object.freeze([
  // Station 1 — Chords & Centre (perp + equal)
  {
    id: 'c0-1',
    station: 0,
    sub: 'perp',
    dur: 10.5,
    mascot: 'idle',
    flags: { offCentre: false },
    from: { chordA: 216.87, chordB: 323.13 },
    to: { chordA: 216.87, chordB: 323.13 },
    keyframes: [
      { u: 0.00, params: { chordA: 216.87, chordB: 323.13 } },
      { u: 1.00, params: { chordA: 216.87, chordB: 323.13 } },
    ],
    effects: [
      { u0: 0.00, u1: 1.00, kind: 'perp_build' },
    ],
    kpiPulse: [
      { u0: 0.28, u1: 0.50, indices: [2] },
      { u0: 0.50, u1: 0.64, indices: [0, 3] },
      { u0: 0.64, u1: 1.00, indices: [0, 1], formula: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'idle', anim: '' },
      { u: 0.64, mood: 'happy', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '歡迎嚟到 Uni+ 圓•宇宙！先睇第 1 站：[[弦與圓心]]。' },
        { u: 0.28, text: '半徑 [[R = 5]]，由圓心 O 向長 [[8]] 嘅弦 AB 畫垂線，' },
        { u: 0.52, text: '即刻平分成兩段 [[4]]，' },
        { u: 0.64, text: '仲順便砌出經典 [[3-4-5 直角三角形]]！' },
      ],
      en: [
        { u: 0.00, text: 'Welcome to Uni+ Circle Universe! Station 1: [[Chords & Centre]].' },
        { u: 0.28, text: 'With [[R = 5]], drop a perpendicular from O to chord AB of length [[8]],' },
        { u: 0.52, text: 'splitting it evenly into [[4]] and [[4]],' },
        { u: 0.64, text: 'forming a classic [[3-4-5 right triangle]]!' },
      ],
    },
    subText: {
      zh: '歡迎嚟到 Uni+ 圓•宇宙！先睇第 1 站：[[弦與圓心]]。半徑 [[R = 5]]，由圓心 O 向長 [[8]] 嘅弦 AB 畫垂線，即刻平分成兩段 [[4]]，仲順便砌出經典 [[3-4-5 直角三角形]]！',
      en: 'Welcome to Uni+ Circle Universe! Station 1: [[Chords & Centre]]. With [[R = 5]], dropping a perpendicular from O to chord AB of length [[8]] splits it into [[4]] and [[4]], forming a classic [[3-4-5 right triangle]]!',
    },
  },
  {
    id: 'c0-2',
    station: 0,
    sub: 'perp',
    dur: 10.5,
    mascot: 'warn',
    flags: { offCentre: true },
    from: { chordA: 216.87, chordB: 323.13, refX: 0, refY: 0 },
    to: { chordA: 216.87, chordB: 323.13, refX: 2.0, refY: 0.6 },
    keyframes: [
      { u: 0.00, params: { chordA: 216.87, chordB: 323.13, refX: 0, refY: 0 } },
      { u: 0.14, params: { chordA: 216.87, chordB: 323.13, refX: 0, refY: 0 } },
      { u: 0.42, params: { chordA: 216.87, chordB: 323.13, refX: 2.0, refY: 0.6 }, ease: 'out' },
      { u: 1.00, params: { chordA: 216.87, chordB: 323.13, refX: 2.0, refY: 0.6 } },
    ],
    effects: [
      { u0: 0.14, u1: 0.44, kind: 'perp_shift_arrow' },
      { u0: 0.42, u1: 0.84, kind: 'perp_off_split' },
      { u0: 0.76, u1: 1.00, kind: 'spotlight_pt', target: 'O', col: 'coral' },
    ],
    kpiPulse: [
      { u0: 0.42, u1: 0.82, indices: [0, 1], formula: true },
      { u0: 0.76, u1: 1.00, reason: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'think', anim: '' },
      { u: 0.42, mood: 'warn', anim: 'warn' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '小心考試陷阱！開咗[[偏離圓心]]開關，將 P 移開圓心 O：' },
        { u: 0.42, text: '就算依然垂直條弦，左邊 [[AF = 6]]、右邊 [[FB = 2]]，根本唔平分！' },
        { u: 0.76, text: '記住，「[[過圓心]]」同「[[垂直]]」缺一不可。' },
      ],
      en: [
        { u: 0.00, text: 'Watch this exam trap! Switch on [[off-centre]] and shift P away from O:' },
        { u: 0.42, text: 'Even staying perpendicular to AB, [[AF = 6]] while [[FB = 2]] — no bisection!' },
        { u: 0.76, text: 'Both [[from centre]] and [[perpendicular]] are strictly required.' },
      ],
    },
    subText: {
      zh: '小心考試陷阱！開咗[[偏離圓心]]開關，將 P 移開圓心 O：就算依然垂直條弦，左邊 [[AF = 6]]、右邊 [[FB = 2]]，根本唔平分！記住，「過圓心」同「垂直」缺一不可。',
      en: 'Watch this exam trap! Shift [[P off centre O]]: even though the line stays perpendicular to the chord, [[AF = 6]] while [[FB = 2]] — no bisection! Both [[from centre]] and [[perpendicular]] are required.',
    },
  },
  {
    id: 'c0-3',
    station: 0,
    sub: 'equal',
    dur: 9.5,
    mascot: 'happy',
    flags: { lockEqual: true },
    from: { chordA: 205, chordB: 305, chordC: 25, spanDeg: 100 },
    to: { chordA: 205, chordB: 305, chordC: 35, spanDeg: 100 },
    keyframes: [
      { u: 0.00, params: { chordA: 205, chordB: 305, chordC: 25, spanDeg: 100 } },
      { u: 0.16, params: { chordA: 205, chordB: 305, chordC: 25, spanDeg: 100 } },
      { u: 0.56, params: { chordA: 205, chordB: 305, chordC: 88, spanDeg: 100 } },
      { u: 0.86, params: { chordA: 205, chordB: 305, chordC: 35, spanDeg: 100 } },
      { u: 1.00, params: { chordA: 205, chordB: 305, chordC: 35, spanDeg: 100 } },
    ],
    effects: [
      { u0: 0.16, u1: 0.88, kind: 'equal_orbit_trail' },
      { u0: 0.48, u1: 1.00, kind: 'equal_dist_pulse' },
    ],
    kpiPulse: [
      { u0: 0.16, u1: 0.46, indices: [0, 1] },
      { u0: 0.48, u1: 1.00, indices: [2, 3], formula: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'happy', anim: '' },
      { u: 0.48, mood: 'happy', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '跟住睇[[等弦等距]]：鎖實弦 CD 同弦 AB 一樣長，' },
        { u: 0.48, text: '無論點樣轉動條弦，兩條弦距圓心 O 永遠都係 [[3.21]]！' },
      ],
      en: [
        { u: 0.00, text: 'Next, [[equal chords are equidistant]] from O: lock [[CD = AB]] and rotate it.' },
        { u: 0.48, text: 'Both distances from centre O stay fixed at [[3.21]]!' },
      ],
    },
    subText: {
      zh: '跟住睇[[等弦等距]]：鎖實弦 CD 同弦 AB 一樣長，無論點樣轉動條弦，兩條弦距圓心 O 永遠都係 [[3.21]]——等長就必然等距！',
      en: 'Next, [[equal chords are equidistant]] from centre O. Lock [[CD = AB]] and rotate it around the circle — both distances from O stay fixed at [[3.21]]!',
    },
  },
  {
    id: 'c0-4',
    station: 0,
    sub: 'equal',
    dur: 9.5,
    mascot: 'think',
    flags: { lockEqual: false },
    from: { chordA: 205, chordB: 305, chordC: 35, spanDeg: 100 },
    to: { chordA: 205, chordB: 305, chordC: 0, spanDeg: 180 },
    keyframes: [
      { u: 0.00, params: { chordA: 205, chordB: 305, chordC: 35, spanDeg: 100 } },
      { u: 0.12, params: { chordA: 205, chordB: 305, chordC: 35, spanDeg: 100 } },
      { u: 0.58, params: { chordA: 205, chordB: 305, chordC: 35, spanDeg: 156 } },
      { u: 0.80, params: { chordA: 205, chordB: 305, chordC: 0, spanDeg: 180 }, ease: 'out' },
      { u: 1.00, params: { chordA: 205, chordB: 305, chordC: 0, spanDeg: 180 } },
    ],
    effects: [
      { u0: 0.14, u1: 0.76, kind: 'closer_chord_glow' },
      { u0: 0.78, u1: 1.00, kind: 'equal_diameter_glow' },
    ],
    kpiPulse: [
      { u0: 0.15, u1: 0.78, indices: [1, 3] },
      { u0: 0.78, u1: 1.00, indices: [1, 3], formula: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'think', anim: '' },
      { u: 0.78, mood: 'happy', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '而家解鎖拉長弦 CD：條弦一變長，距離圓心就愈縮愈近！' },
        { u: 0.56, text: '記住：[[弦愈近圓心愈長]]，成隻圓最長嘅弦就係[[直徑]]。' },
      ],
      en: [
        { u: 0.00, text: 'Now unlock and stretch chord CD wider — its distance from O shrinks!' },
        { u: 0.56, text: '[[Closer chords are longer]], and the longest chord is the [[diameter]].' },
      ],
    },
    subText: {
      zh: '而家解鎖拉長弦 CD：條弦一變長，距離圓心就愈縮愈近！所以記住：[[弦愈近圓心愈長]]，成隻圓最長嘅弦就係[[直徑]]。',
      en: 'Now unlock and stretch chord CD wider: as the chord grows, its distance from O shrinks! [[Closer chords are longer]], and the longest chord is the [[diameter]].',
    },
  },
  {
    id: 'c0-5',
    station: 0,
    sub: 'bisect',
    dur: 16.0,
    mascot: 'think',
    flags: { threePtMode: false, hideCentre: false, showChord1: true, showChord2: true, showBisect1: false, showBisect2: false },
    from: { chordA: 142, chordB: 208, chordC: 290, chordD: 48 },
    to: { chordA: 132, chordB: 212, chordC: 290, chordD: 56 },
    keyframes: [
      { u: 0.00, params: { chordA: 142, chordB: 208, chordC: 290, chordD: 48 }, flags: { threePtMode: false, hideCentre: false, showChord1: true, showChord2: true, showBisect1: false, showBisect2: false } },
      { u: 0.35, params: { chordA: 142, chordB: 208, chordC: 290, chordD: 24 }, flags: { threePtMode: false, hideCentre: false, showChord1: true, showChord2: true, showBisect1: true, showBisect2: false }, ease: 'smooth' },
      { u: 0.43, params: { chordA: 142, chordB: 208, chordC: 290, chordD: 24 }, flags: { threePtMode: false, hideCentre: false, showChord1: true, showChord2: true, showBisect1: true, showBisect2: true } },
      { u: 0.54, params: { chordA: 142, chordB: 208, chordC: 290, chordD: 24 }, flags: { threePtMode: true, hideCentre: false, showChord1: true, showChord2: true, showBisect1: false, showBisect2: false } },
      { u: 0.70, params: { chordA: 142, chordB: 208, chordC: 290, chordD: 36 }, flags: { threePtMode: true, hideCentre: false, showChord1: true, showChord2: true, showBisect1: true, showBisect2: false }, ease: 'smooth' },
      { u: 0.78, params: { chordA: 138, chordB: 210, chordC: 290, chordD: 46 }, flags: { threePtMode: true, hideCentre: false, showChord1: true, showChord2: true, showBisect1: true, showBisect2: true }, ease: 'smooth' },
      { u: 0.90, params: { chordA: 132, chordB: 212, chordC: 290, chordD: 56 }, flags: { threePtMode: true, hideCentre: false, showChord1: true, showChord2: true, showBisect1: true, showBisect2: true }, ease: 'smooth' },
      { u: 1.00, params: { chordA: 132, chordB: 212, chordC: 290, chordD: 56 }, flags: { threePtMode: true, hideCentre: false, showChord1: true, showChord2: true, showBisect1: true, showBisect2: true } },
    ],
    effects: [
      { u0: 0.35, u1: 0.54, kind: 'bisect_build' },
      { u0: 0.70, u1: 0.85, kind: 'bisect_build' },
      { u0: 0.78, u1: 1.00, kind: 'bisect_lock_O' },
    ],
    kpiPulse: [
      { u0: 0.08, u1: 0.34, indices: [0, 1] },
      { u0: 0.35, u1: 0.54, indices: [2], formula: true },
      { u0: 0.54, u1: 0.70, indices: [0, 1] },
      { u0: 0.70, u1: 0.92, indices: [2, 3], formula: true, reason: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'think', anim: '' },
      { u: 0.34, mood: 'happy', anim: 'pop' },
      { u: 0.56, mood: 'happy', anim: '' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '千祈唔好同[[等弦等距]]撈亂！想求圓心，兩條弦[[唔使一樣長]]。' },
        { u: 0.28, text: '只要兩條弦唔平行，[[垂直平分線交點]]永遠都係圓心 [[O]] 嘅位置！' },
        { u: 0.54, text: '近年 DSE [[圓方程]]常考畀三點求圓心——就係[[聯立兩條中垂線]]！' },
        { u: 0.85, text: '鎖實圓心之後，即刻去第 2 站睇圓心角！' },
      ],
      en: [
        { u: 0.00, text: 'Do not confuse this with [[equal chords]]! Two chords [[need not be equal]] to locate O.' },
        { u: 0.28, text: 'As long as they are non-parallel, their [[perp. bisectors intersect at centre O]]!' },
        { u: 0.54, text: 'Recent DSE [[equation of circle]] questions give 3 points — [[solve both bisectors]]!' },
        { u: 0.85, text: 'With centre [[O]] locked in, let us jump to Station 2!' },
      ],
    },
    subText: {
      zh: '千祈唔好同[[等弦等距]]撈亂！想求圓心，兩條弦完全[[唔使一樣長]]。只要兩條弦唔平行，佢哋嘅[[垂直平分線交點]]永遠都係圓心 [[O]] 嘅位置。近年 DSE [[圓方程]]常考畀三點求圓心，其實就係[[聯立兩條弦嘅垂直平分線]]！鎖實圓心之後，去第 2 站睇圓心角！',
      en: 'Do not confuse this with [[equal chords]]! To locate the centre, the two chords [[do not need the same length]]. As long as they are non-parallel, the intersection of their [[perpendicular bisectors]] is always centre [[O]]. Recent DSE [[equation of circle]] questions give 3 points — simply [[solve both perp. bisectors simultaneously]]! With centre O locked in, let us move to Station 2!',
    },
  },

  // Station 2 — Centre, Semicircle & Same Segment
  {
    id: 'c1-1',
    station: 1,
    sub: 'centre',
    dur: 10.5,
    mascot: 'idle',
    flags: {},
    from: { aDeg: 215, bDeg: 325, cDeg: 102 },
    to: { aDeg: 215, bDeg: 325, cDeg: 102 },
    keyframes: [
      { u: 0.00, params: { aDeg: 215, bDeg: 325, cDeg: 102 } },
      { u: 0.44, params: { aDeg: 215, bDeg: 325, cDeg: 102 } },
      { u: 0.60, params: { aDeg: 215, bDeg: 325, cDeg: 82 } },
      { u: 0.84, params: { aDeg: 215, bDeg: 325, cDeg: 28 } },
      { u: 1.00, params: { aDeg: 215, bDeg: 325, cDeg: 102 } },
    ],
    effects: [
      { u0: 0.14, u1: 0.46, kind: 'centre_arc_pulse' },
      { u0: 0.24, u1: 0.62, kind: 'centre_2x_pair' },
      { u0: 0.44, u1: 0.98, kind: 'rim_trail', target: 'C', spanDeg: 26, col: 'coral' },
    ],
    kpiPulse: [
      { u0: 0.26, u1: 0.56, indices: [0, 1] },
      { u0: 0.56, u1: 1.00, indices: [2, 3], formula: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'idle', anim: '' },
      { u: 0.58, mood: 'fly', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '嚟到第 2 站：[[圓心角與圓周角]]。' },
        { u: 0.26, text: '望實底部弧 AB：圓心角 [[110°]]、圓周角 [[55°]] 啱啱一半！' },
        { u: 0.56, text: '無論 C 滑去箭嘴形定重疊形，[[2 倍關係]]永遠鎖死唔變。' },
      ],
      en: [
        { u: 0.00, text: 'Station 2: [[Angle at Centre & Circumference]].' },
        { u: 0.26, text: 'On arc AB, central angle [[110°]] is twice inscribed [[55°]]!' },
        { u: 0.56, text: 'Across arrow and overlap shapes, the [[2:1 ratio]] never breaks.' },
      ],
    },
    subText: {
      zh: '嚟到第 2 站：[[圓心角與圓周角]]。望實底部同一條弧 AB，圓心角 [[110°]]、圓周角 [[55°]] 啱啱一半！無論 C 滑去箭嘴形定重疊形，[[2 倍關係]]永遠鎖死唔變。',
      en: 'Station 2: [[Angle at Centre & Circumference]]. On the same arc AB, the central angle is [[110°]] and inscribed angle is [[55°]] — exactly half across both arrow and overlap shapes!',
    },
  },
  {
    id: 'c1-2',
    station: 1,
    sub: 'centre',
    dur: 10.5,
    mascot: 'warn',
    flags: {},
    from: { aDeg: 215, bDeg: 325, cDeg: 102 },
    to: { aDeg: 215, bDeg: 325, cDeg: 270 },
    keyframes: [
      { u: 0.00, params: { aDeg: 215, bDeg: 325, cDeg: 102 } },
      { u: 0.12, params: { aDeg: 215, bDeg: 325, cDeg: 102 } },
      { u: 0.34, params: { aDeg: 215, bDeg: 325, cDeg: 270 }, ease: 'out' },
      { u: 0.66, params: { aDeg: 215, bDeg: 325, cDeg: 270 } },
      { u: 0.86, params: { aDeg: 215, bDeg: 325, cDeg: 286 } },
      { u: 1.00, params: { aDeg: 215, bDeg: 325, cDeg: 270 } },
    ],
    effects: [
      { u0: 0.12, u1: 0.36, kind: 'rim_trail', target: 'C', spanDeg: 34, col: 'coral' },
      { u0: 0.46, u1: 0.74, kind: 'reflex_inner_x' },
      { u0: 0.68, u1: 1.00, kind: 'reflex_outer_sweep' },
    ],
    kpiPulse: [
      { u0: 0.34, u1: 0.50, indices: [1] },
      { u0: 0.68, u1: 1.00, indices: [0], formula: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'warn', anim: 'warn' },
      { u: 0.68, mood: 'happy', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '頭號伏位！將 C 拉落下面條劣弧，圓周角變做 [[125°]]。' },
        { u: 0.48, text: '千祈唔好對住入面隻 110°！' },
        { u: 0.68, text: '要望外圍超過 180° 嘅[[反角 250°]]，先係真正兩倍！' },
      ],
      en: [
        { u: 0.00, text: 'Top exam trap! Drag C onto the minor arc: ∠ACB becomes [[125°]].' },
        { u: 0.48, text: 'Do NOT pair it with the inner 110°!' },
        { u: 0.68, text: 'Match it with the outer [[reflex angle 250°]]!' },
      ],
    },
    subText: {
      zh: '呢度有個頭號伏位！將 C 拉落下面條劣弧，圓周角變做 [[125°]]。千祈唔好對住入面隻 110°——要望外圍超過 180° 嘅[[反角 250°]]，先係真正兩倍！',
      en: 'Top exam trap! Drag C onto the minor arc and ∠ACB becomes [[125°]]. Do NOT match the inner 110° — pair it with the outer [[reflex angle 250°]]!',
    },
  },
  {
    id: 'c1-3',
    station: 1,
    sub: 'semi',
    dur: 9.5,
    mascot: 'happy',
    flags: {},
    from: { diamDeg: 180, cDeg: 145 },
    to: { diamDeg: 180, cDeg: 68 },
    keyframes: [
      { u: 0.00, params: { diamDeg: 180, cDeg: 145 } },
      { u: 0.16, params: { diamDeg: 180, cDeg: 145 } },
      { u: 0.60, params: { diamDeg: 180, cDeg: 42 } },
      { u: 0.84, params: { diamDeg: 180, cDeg: 68 } },
      { u: 1.00, params: { diamDeg: 180, cDeg: 68 } },
    ],
    effects: [
      { u0: 0.00, u1: 0.32, kind: 'semi_diam_glow' },
      { u0: 0.14, u1: 0.62, kind: 'semi_tri_flash' },
      { u0: 0.16, u1: 0.64, kind: 'rim_trail', target: 'C', spanDeg: 28, col: 'cyan' },
      { u0: 0.58, u1: 1.00, kind: 'semi_excl_pulse' },
    ],
    kpiPulse: [
      { u0: 0.24, u1: 0.60, indices: [0], formula: true },
      { u0: 0.58, u1: 1.00, reason: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'happy', anim: '' },
      { u: 0.58, mood: 'warn', anim: 'warn' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '將條弦拉成[[直徑 AB]]：圓心角 [[180°]]，圓周角鎖死 [[90°]]！' },
        { u: 0.58, text: '記住：半圓直角要將[[端點 A、B 除外]]，先可砌成三角形。' },
      ],
      en: [
        { u: 0.00, text: 'Stretch to [[diameter AB]]: central angle [[180°]] locks ∠ACB at [[90°]]!' },
        { u: 0.58, text: 'Remember, [[endpoints A and B are excluded]] so a triangle forms.' },
      ],
    },
    subText: {
      zh: '將條弦拉成[[直徑 AB]]，圓心角剛好係 [[180°]]，所以圓周角永遠鎖死 [[90°]]！記住：半圓直角要將[[端點 A、B 除外]]，先可以砌成三角形。',
      en: 'Stretch the chord into [[diameter AB]]: the central angle is [[180°]], locking ∠ACB at [[90°]]! Remember, [[endpoints A and B are excluded]] so a triangle can form.',
    },
  },
  {
    id: 'c1-4',
    station: 1,
    sub: 'same',
    dur: 10.0,
    mascot: 'fly',
    flags: {},
    from: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 62 },
    to: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 275 },
    keyframes: [
      { u: 0.00, params: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 62 } },
      { u: 0.14, params: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 62 } },
      { u: 0.34, params: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 88 } },
      { u: 0.50, params: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 22 } },
      { u: 0.68, params: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: -90 }, ease: 'out' },
      { u: 0.90, params: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: -72 } },
      { u: 1.00, params: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: -85 } },
    ],
    effects: [
      { u0: 0.14, u1: 0.50, kind: 'same_twin_pulse' },
      { u0: 0.50, u1: 0.74, kind: 'same_chord_cross' },
      { u0: 0.70, u1: 1.00, kind: 'same_opp_pulse' },
    ],
    kpiPulse: [
      { u0: 0.18, u1: 0.50, indices: [0, 1, 2] },
      { u0: 0.68, u1: 1.00, indices: [1, 2], formula: true, reason: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'fly', anim: '' },
      { u: 0.66, mood: 'warn', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '再睇[[同弓形圓周角]]：C、D 喺弦 AB 同一邊，永遠係 [[52°]]。' },
        { u: 0.50, text: '一旦將 D 跨過條弦去到對面，即變[[對角互補 180°]]！' },
      ],
      en: [
        { u: 0.00, text: '[[Same segment]]: while C and D share one side of AB, both stay [[52°]].' },
        { u: 0.50, text: 'Cross D across chord AB — they turn [[supplementary (180°)]]!' },
      ],
    },
    subText: {
      zh: '再睇[[同弓形圓周角]]：只要 C、D 喺弦 AB 同一邊，兩隻角永遠係 [[52°]]。但一旦將 D 跨過條弦去到對面，就會變做[[對角互補 180°]]！',
      en: 'Now [[angles in the same segment]]: on the same side of chord AB, both equal [[52°]]. Cross D to the opposite arc, and they become [[supplementary (180°)]]!',
    },
  },

  // Station 3 — Cyclic Quad & Concyclic Lab
  {
    id: 'c2-1',
    station: 2,
    sub: 'opp',
    dur: 9.5,
    mascot: 'idle',
    flags: { trapOABC: false },
    from: { aDeg: 148, bDeg: 222, cDeg: 322, dDeg: 35 },
    to: { aDeg: 148, bDeg: 222, cDeg: 322, dDeg: 56 },
    keyframes: [
      { u: 0.00, params: { aDeg: 148, bDeg: 222, cDeg: 322, dDeg: 35 } },
      { u: 0.22, params: { aDeg: 148, bDeg: 222, cDeg: 322, dDeg: 35 } },
      { u: 0.65, params: { aDeg: 148, bDeg: 222, cDeg: 322, dDeg: 96 } },
      { u: 0.90, params: { aDeg: 148, bDeg: 222, cDeg: 322, dDeg: 56 } },
      { u: 1.00, params: { aDeg: 148, bDeg: 222, cDeg: 322, dDeg: 56 } },
    ],
    effects: [
      { u0: 0.06, u1: 0.32, kind: 'cyclic_4pts_pulse' },
      { u0: 0.22, u1: 0.92, kind: 'rim_trail', target: 'D', spanDeg: 24, col: 'amber' },
      { u0: 0.54, u1: 1.00, kind: 'opp_pair_pulse' },
    ],
    kpiPulse: [
      { u0: 0.54, u1: 1.00, indices: [0, 1, 2, 3], formula: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'idle', anim: '' },
      { u: 0.54, mood: 'happy', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '第 3 站：[[圓內接四邊形]]。四個頂點全部踩正喺圓周上！' },
        { u: 0.54, text: '睇住 D 沿圓周滑行——兩對對角加埋永遠鎖死 [[180°]]！' },
      ],
      en: [
        { u: 0.00, text: 'Station 3: [[Cyclic Quadrilaterals]]. All four vertices sit on the rim.' },
        { u: 0.54, text: 'Glide D along the circle — both opposite pairs lock to [[180°]]!' },
      ],
    },
    subText: {
      zh: '第 3 站：[[圓內接四邊形]]。四個頂點全部踩正喺圓周上，睇住 D 沿圓周滑行——無論點郁，兩對對角加埋永遠鎖死 [[180°]]！',
      en: 'Station 3: [[Cyclic Quadrilaterals]]. With all four vertices on the circle, glide D along the rim — both pairs of opposite angles always sum to [[180°]]!',
    },
  },
  {
    id: 'c2-2',
    station: 2,
    sub: 'opp',
    dur: 11.0,
    mascot: 'warn',
    flags: { trapOABC: true },
    from: { aDeg: 205, bDeg: 75, cDeg: 345 },
    to: { aDeg: 205, bDeg: 75, cDeg: 345 },
    keyframes: [
      { u: 0.00, params: { aDeg: 205, bDeg: 75, cDeg: 345 } },
      { u: 0.64, params: { aDeg: 205, bDeg: 75, cDeg: 345 } },
      { u: 0.84, params: { aDeg: 205, bDeg: 112, cDeg: 345 } },
      { u: 1.00, params: { aDeg: 205, bDeg: 75, cDeg: 345 } },
    ],
    effects: [
      { u0: 0.08, u1: 0.44, kind: 'oabc_faux_link' },
      { u0: 0.34, u1: 0.66, kind: 'oabc_red_x' },
      { u0: 0.64, u1: 1.00, kind: 'oabc_twice_glow' },
    ],
    kpiPulse: [
      { u0: 0.18, u1: 0.56, indices: [3] },
      { u0: 0.64, u1: 1.00, indices: [0, 1], formula: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'warn', anim: 'warn' },
      { u: 0.66, mood: 'happy', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '全卷最多人中伏嘅大陷阱！睇下四邊形 [[OABC]]。' },
        { u: 0.36, text: '圓心 O 根本唔喺圓周上，千祈唔好用對角 180°！' },
        { u: 0.64, text: '呢度要用圓心角兩倍計出 [[∠AOC = 140°]]！' },
      ],
      en: [
        { u: 0.00, text: 'Number-one exam trap! Look closely at [[OABC]].' },
        { u: 0.36, text: 'Centre O is NOT on the circle — never subtract from 180°!' },
        { u: 0.64, text: 'Use angle at centre twice circumference: [[∠AOC = 140°]]!' },
      ],
    },
    subText: {
      zh: '全卷最多人中伏嘅大陷阱！睇下 [[OABC]]：圓心 O 根本唔喺圓周上，千祈唔好用對角 180°——呢度要用圓心角兩倍計出 [[∠AOC = 140°]]！',
      en: 'Number-one exam trap! Look at [[OABC]]: centre O is NOT on the circle! Never subtract from 180° — use angle at centre twice angle at circumference to get [[∠AOC = 140°]]!',
    },
  },
  {
    id: 'c2-3',
    station: 2,
    sub: 'ext',
    dur: 9.5,
    mascot: 'happy',
    flags: {},
    from: { aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 28 },
    to: { aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 46 },
    keyframes: [
      { u: 0.00, params: { aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 28 } },
      { u: 0.24, params: { aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 28 } },
      { u: 0.68, params: { aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 68 } },
      { u: 1.00, params: { aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 46 } },
    ],
    effects: [
      { u0: 0.00, u1: 0.28, kind: 'ext_ray_extend' },
      { u0: 0.26, u1: 0.62, kind: 'ext_opp_link' },
      { u0: 0.58, u1: 1.00, kind: 'ext_adj_bridge' },
    ],
    kpiPulse: [
      { u0: 0.22, u1: 0.58, indices: [0, 1] },
      { u0: 0.58, u1: 1.00, indices: [2], formula: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'happy', anim: '' },
      { u: 0.58, mood: 'happy', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '將邊 BC 向外延長去 E：[[外角 ∠DCE]] 永遠等於[[內對角 ∠BAD]]！' },
        { u: 0.56, text: '因為兩隻角都同隔離隻鄰角互補 [[180°]]。' },
      ],
      en: [
        { u: 0.00, text: 'Extend BC to E: [[exterior ∠DCE]] always equals [[interior opp. ∠BAD]].' },
        { u: 0.56, text: 'Both supplement the very same adjacent corner to [[180°]]!' },
      ],
    },
    subText: {
      zh: '將邊 BC 向外延長去到 E：外面隻[[外角 ∠DCE]]永遠等於斜對面隻[[內對角 ∠BAD]]，因為兩隻角都同隔離隻鄰角互補 180°！',
      en: 'Extend side BC straight out to E: the [[exterior angle]] always equals the [[interior opposite angle]], because both supplement the same adjacent corner!',
    },
  },
  {
    id: 'c2-4',
    station: 2,
    sub: 'concyclic',
    dur: 11.5,
    mascot: 'victory',
    flags: {},
    from: { aDeg: 148, bDeg: 224, cDeg: 326, dx: 4.5, dy: 4.9 },
    to: { aDeg: 148, bDeg: 224, cDeg: 326, dx: 3.382025, dy: 3.682649 },
    keyframes: [
      { u: 0.00, params: { aDeg: 148, bDeg: 224, cDeg: 326, dx: 4.5, dy: 4.9 } },
      { u: 0.42, params: { aDeg: 148, bDeg: 224, cDeg: 326, dx: 4.5, dy: 4.9 } },
      { u: 0.56, params: { aDeg: 148, bDeg: 224, cDeg: 326, dx: 3.382025, dy: 3.682649 }, ease: 'out' },
      { u: 1.00, params: { aDeg: 148, bDeg: 224, cDeg: 326, dx: 3.382025, dy: 3.682649 } },
    ],
    effects: [
      { u0: 0.10, u1: 0.44, kind: 'concyclic_gap_warn' },
      { u0: 0.55, u1: 0.86, kind: 'concyclic_shockwave' },
      { u0: 0.70, u1: 1.00, kind: 'concyclic_lock_glow' },
    ],
    kpiPulse: [
      { u0: 0.14, u1: 0.42, indices: [0, 3], formula: true },
      { u0: 0.55, u1: 0.82, indices: [0, 3], formula: true },
      { u0: 0.76, u1: 1.00, reason: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'think', anim: '' },
      { u: 0.56, mood: 'victory', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '點證[[四點共圓]]？D 喺圓外時對角和得 [[163.9°]]，未夠 180°。' },
        { u: 0.42, text: '一將 D 吸返落圓周——對角即刻 [[180°]]，發光圓浮現！' },
        { u: 0.76, text: '卷一證明題記得先證[[四點共圓]]，再引用性質。' },
      ],
      en: [
        { u: 0.00, text: 'How to prove [[concyclic]]? Outside, opposite angles sum to [[163.9°]].' },
        { u: 0.42, text: 'Snap D onto the rim — sum hits [[180°]] and the circle lights up!' },
        { u: 0.76, text: 'Always prove [[concyclicity]] before citing cyclic reasons.' },
      ],
    },
    subText: {
      zh: '反過嚟點證[[四點共圓]]？D 喺圓外時對角和得 [[163.9°]]；一將 D 吸返落圓周，對角即刻等於 [[180°]]，發光圓即時浮現！卷一證明題記得先證共圓再引性質。',
      en: 'How do we prove four points are [[concyclic]]? Outside the circle, opposite angles sum to only [[163.9°]]. Snap D onto the rim: sum hits [[180°]] and the glowing circle lights up! Always prove concyclicity first.',
    },
  },

  // Station 4 — Tangents & Alternate Segment
  {
    id: 'c3-1',
    station: 3,
    sub: 'rad',
    dur: 10.0,
    mascot: 'idle',
    flags: {},
    from: { pDeg: 0 },
    to: { pDeg: 63 },
    keyframes: [
      { u: 0.00, params: { pDeg: 0 } },
      { u: 0.24, params: { pDeg: 0 } },
      { u: 0.78, params: { pDeg: 135 } },
      { u: 1.00, params: { pDeg: 63 } },
    ],
    effects: [
      { u0: 0.10, u1: 0.36, kind: 'rad_contact_ping' },
      { u0: 0.24, u1: 0.98, kind: 'rim_trail', target: 'P', spanDeg: 28, col: 'violet' },
      { u0: 0.46, u1: 1.00, kind: 'rad_90_pulse' },
    ],
    kpiPulse: [
      { u0: 0.46, u1: 1.00, indices: [0, 1], formula: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'idle', anim: '' },
      { u: 0.46, mood: 'happy', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '最後一站：[[切線與交錯弓形角]]。切線只喺唯一切點 P 掂住圓周。' },
        { u: 0.46, text: '無論 P 點樣轉，半徑 OP 永遠同切線成 [[90° 直角]]！' },
      ],
      en: [
        { u: 0.00, text: 'Final station: [[Tangents & Alternate Segment]]. One contact point P.' },
        { u: 0.46, text: 'Rotate P anywhere — radius OP stays strictly at [[90°]]!' },
      ],
    },
    subText: {
      zh: '最後一站：[[切線與交錯弓形角]]。切線只喺唯一切點 P 輕輕掂住圓周；無論 P 點樣轉，過切點嘅半徑 OP 永遠同切線成 [[90° 直角]]！',
      en: 'Final station: [[Tangents & Alternate Segment]]. A tangent touches the circle at one contact point P — radius OP stays strictly at [[90°]] to the tangent everywhere!',
    },
  },
  {
    id: 'c3-2',
    station: 3,
    sub: 'kite',
    dur: 10.0,
    mascot: 'happy',
    flags: {},
    from: { kx: 11.0, ky: 0 },
    to: { kx: 8.2, ky: 0 },
    keyframes: [
      { u: 0.00, params: { kx: 11.0, ky: 0 } },
      { u: 0.16, params: { kx: 11.0, ky: 0 } },
      { u: 0.54, params: { kx: 8.6, ky: 1.8 } },
      { u: 0.84, params: { kx: 8.2, ky: -1.4 } },
      { u: 1.00, params: { kx: 8.2, ky: 0 } },
    ],
    effects: [
      { u0: 0.22, u1: 0.54, kind: 'kite_equal_pulse' },
      { u0: 0.50, u1: 0.76, kind: 'kite_90_flash' },
      { u0: 0.72, u1: 1.00, kind: 'kite_180_pulse' },
    ],
    kpiPulse: [
      { u0: 0.24, u1: 0.54, indices: [0, 1] },
      { u0: 0.60, u1: 1.00, indices: [2, 3], formula: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'happy', anim: '' },
      { u: 0.60, mood: 'happy', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '由圓外點 K 畫兩條切線，即成對稱[[切線風箏]]：[[KA = KB]]！' },
        { u: 0.50, text: '上下兩角都係 [[90°]]，所以 [[∠AOB + ∠AKB = 180°]]！' },
      ],
      en: [
        { u: 0.00, text: 'Two tangents from K form a symmetric [[tangent kite]]: [[KA = KB]]!' },
        { u: 0.50, text: 'Dual [[90°]] corners lock [[∠AOB + ∠AKB = 180°]]!' },
      ],
    },
    subText: {
      zh: '由圓外點 K 畫兩條切線，即刻砌出對稱嘅[[切線風箏]]：[[KA = KB]]、上下兩角都係 [[90°]]，所以 [[∠AOB + ∠AKB = 180°]]！',
      en: 'Two tangents from external point K form a symmetric [[tangent kite]]: [[KA = KB]], dual [[90°]] corners, and [[∠AOB + ∠AKB = 180°]]!',
    },
  },
  {
    id: 'c3-3',
    station: 3,
    sub: 'alt',
    dur: 11.5,
    mascot: 'fly',
    flags: { side: 'right' },
    from: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 0.08 },
    to: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 1.0 },
    keyframes: [
      { u: 0.00, params: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 0.08 }, flags: { side: 'right' } },
      { u: 0.24, params: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 0.08 }, flags: { side: 'right' } },
      { u: 0.72, params: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 1.0 }, flags: { side: 'right' } },
      { u: 1.00, params: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 1.0 }, flags: { side: 'right' } },
    ],
    effects: [
      { u0: 0.00, u1: 0.28, kind: 'alt_ext_callback' },
      { u0: 0.24, u1: 0.74, kind: 'alt_secant_trail' },
      { u0: 0.72, u1: 1.00, kind: 'alt_tangent_lock' },
    ],
    kpiPulse: [
      { u0: 0.24, u1: 0.70, indices: [0, 1, 2] },
      { u0: 0.72, u1: 1.00, indices: [0, 1], formula: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'fly', anim: '' },
      { u: 0.72, mood: 'victory', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '睇住 S 沿圓周滑向切點 P：圓內接外角一直等於內對角，' },
        { u: 0.66, text: '滑到[[極限重合]]嗰刻，割線變切線！' },
        { u: 0.82, text: '[[切弦角]]就剛好等於對面隻圓周角！' },
      ],
      en: [
        { u: 0.00, text: 'Watch S glide into contact P: cyclic exterior equals opposite angle.' },
        { u: 0.66, text: 'At the [[limit]], the secant turns into a [[tangent]]!' },
        { u: 0.82, text: 'The [[tangent-chord angle]] locks to the opposite arc angle!' },
      ],
    },
    subText: {
      zh: '睇住 S 沿圓周滑向切點 P：圓內接外角一直等於內對角，滑到[[極限重合]]嗰刻，割線變切線，[[切弦角]]就剛好等於對面隻圓周角！',
      en: 'Watch S slide into contact point P: the cyclic exterior angle stays equal to the opposite angle all the way to the [[limit]], where secant becomes [[tangent]]!',
    },
  },
  {
    id: 'c3-4',
    station: 3,
    sub: 'alt',
    dur: 11.5,
    mascot: 'victory',
    flags: { side: 'right' },
    from: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 1.0 },
    to: { pDeg: 298, qDeg: 38, rDeg: 148, limitT: 1.0 },
    keyframes: [
      { u: 0.00, params: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 1.0 }, flags: { side: 'right' } },
      { u: 0.34, params: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 1.0 }, flags: { side: 'right' } },
      { u: 0.35, params: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 1.0 }, flags: { side: 'left' } },
      { u: 0.62, params: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 1.0 }, flags: { side: 'left' } },
      { u: 0.88, params: { pDeg: 312, qDeg: 38, rDeg: 148, limitT: 1.0 }, flags: { side: 'left' } },
      { u: 1.00, params: { pDeg: 298, qDeg: 38, rDeg: 148, limitT: 1.0 }, flags: { side: 'left' } },
    ],
    effects: [
      { u0: 0.04, u1: 0.62, kind: 'alt_jump_arrow' },
      { u0: 0.20, u1: 0.58, kind: 'alt_wrong_adj_x' },
      { u0: 0.62, u1: 1.00, kind: 'rim_trail', target: 'P', spanDeg: 26, col: 'gold' },
      { u0: 0.82, u1: 1.00, kind: 'tour_finale_halo' },
    ],
    kpiPulse: [
      { u0: 0.04, u1: 0.60, indices: [0, 1], formula: true },
      { u0: 0.60, u1: 0.88, reason: true },
    ],
    mascotCues: [
      { u: 0.00, mood: 'fly', anim: 'pop' },
      { u: 0.62, mood: 'victory', anim: 'pop' },
    ],
    clauses: {
      zh: [
        { u: 0.00, text: '記住口訣：[[飛過條弦搵對面弓形隻角]]，唔好揀錯隔離隻角！' },
        { u: 0.56, text: '導覽完結！你可以自由拖拉切點 P 試下玩，' },
        { u: 0.78, text: '或者去 [[60 秒挑戰]] 同 [[9 定理總表]] 實戰！' },
      ],
      en: [
        { u: 0.00, text: 'Rule: [[jump across the chord]] — never pick the adjacent corner!' },
        { u: 0.56, text: 'Tour complete! Drag tangent point P freely to explore,' },
        { u: 0.78, text: 'or try the [[60s Challenge]] and [[9 Theorems]]!' },
      ],
    },
    subText: {
      zh: '記住口訣：[[飛過條弦搵對面弓形隻角]]，千祈唔好揀錯隔離隻角！導覽完結，你可以自由拖拉切點 P 試下玩，或者去 [[60 秒挑戰]] 同 [[9 定理總表]] 實戰！',
      en: 'Remember the rule: [[jump across the chord]] to the opposite inscribed angle — never pick the adjacent corner! Drag P freely to explore, or try the [[60s Challenge]] and [[9 Theorems]]!',
    },
  },
]);

function buildFallbackTimeline() {
  let cursorMs = 0;
  const stationStartMs = [0, 0, 0, 0];
  const seenStation = new Set();
  const entries = TOUR_BEATS.map((beat, index) => {
    if (!seenStation.has(beat.station)) {
      stationStartMs[beat.station] = cursorMs;
      seenStation.add(beat.station);
    }
    const startMs = cursorMs;
    const endMs = cursorMs + beat.dur * 1000;
    cursorMs = endMs;
    return {
      index,
      beat,
      startMs,
      endMs,
      localStartSec: (startMs - stationStartMs[beat.station]) / 1000,
      localEndSec: (endMs - stationStartMs[beat.station]) / 1000,
    };
  });
  return {
    entries,
    stationStartMs,
    stationDurMs: stationStartMs.map((s, i) => (i < STATION_COUNT - 1 ? stationStartMs[i + 1] : cursorMs) - s),
    totalMs: cursorMs,
  };
}

const timelines = {
  'zh-HK': buildFallbackTimeline(),
  en: buildFallbackTimeline(),
};

/**
 * Hydrate exact per-station and per-cue timings from audio/manifest.json.
 * Every station starts cleanly at sum of previous MP3 durations so Audio-Master stays zero-drift.
 */
export function applyAudioManifestTimings(manifestData) {
  if (!manifestData || !Array.isArray(manifestData.tracks)) return false;
  let updated = false;
  for (const lang of ['zh-HK', 'en']) {
    const group = lang === 'en' ? 'tour_en' : 'tour_zh';
    const byScene = new Map();
    for (const tr of manifestData.tracks) {
      if (tr && tr.track === group && Number.isInteger(tr.sceneIdx)) {
        byScene.set(tr.sceneIdx, tr);
      }
    }
    if (byScene.size < STATION_COUNT) continue;

    const stationStartMs = [];
    const stationDurMs = [];
    const entries = [];
    let cursorMs = 0;

    for (let s = 0; s < STATION_COUNT; s++) {
      const tr = byScene.get(s);
      const sBeats = TOUR_BEATS.map((b, index) => ({ beat: b, index })).filter((x) => x.beat.station === s);
      const cues = Array.isArray(tr.cuesTiming) ? tr.cuesTiming : [];
      const durMs = Math.max(1000, Number(tr.durationSec || 0) * 1000);
      stationStartMs[s] = cursorMs;
      stationDurMs[s] = durMs;

      if (cues.length === sBeats.length) {
        sBeats.forEach(({ beat, index }, ci) => {
          const t0 = Number(cues[ci].tStart || 0);
          const t1 = Number(cues[ci].tEnd || durMs / 1000);
          entries.push({
            index,
            beat,
            startMs: cursorMs + t0 * 1000,
            endMs: cursorMs + t1 * 1000,
            localStartSec: t0,
            localEndSec: t1,
          });
        });
      } else {
        const sumDef = sBeats.reduce((a, x) => a + x.beat.dur, 0) || 1;
        let loc = 0;
        sBeats.forEach(({ beat, index }) => {
          const d = (beat.dur / sumDef) * (durMs / 1000);
          entries.push({
            index,
            beat,
            startMs: cursorMs + loc * 1000,
            endMs: cursorMs + (loc + d) * 1000,
            localStartSec: loc,
            localEndSec: loc + d,
          });
          loc += d;
        });
      }
      cursorMs += durMs;
    }

    timelines[lang] = { entries, stationStartMs, stationDurMs, totalMs: cursorMs };
    updated = true;
  }
  return updated;
}

export function getTourTimeline(lang = 'zh-HK') {
  return timelines[lang === 'en' ? 'en' : 'zh-HK'];
}

export function getTotalTourMs(lang = 'zh-HK') {
  return getTourTimeline(lang).totalMs;
}

export function getStationStartMs(stationIdx, lang = 'zh-HK') {
  const tl = getTourTimeline(lang);
  return tl.stationStartMs[Math.max(0, Math.min(STATION_COUNT - 1, stationIdx))] || 0;
}

export function getStationWindowMs(stationIdx, lang = 'zh-HK') {
  const tl = getTourTimeline(lang);
  const idx = Math.max(0, Math.min(STATION_COUNT - 1, stationIdx));
  const startMs = tl.stationStartMs[idx] || 0;
  const durMs = tl.stationDurMs[idx] || 0;
  return { startMs, durMs, endMs: startMs + durMs };
}

export function getSubStartMs(stationIdx, sub, lang = 'zh-HK') {
  const tl = getTourTimeline(lang);
  const idx = Math.max(0, Math.min(STATION_COUNT - 1, stationIdx));
  const found = tl.entries.find((e) => e.beat.station === idx && e.beat.sub === sub);
  return found ? found.startMs : (tl.stationStartMs[idx] || 0);
}

export function getStationSubMarkers(stationIdx, lang = 'zh-HK') {
  const tl = getTourTimeline(lang);
  const idx = Math.max(0, Math.min(STATION_COUNT - 1, stationIdx));
  const win = getStationWindowMs(idx, lang);
  const seen = new Set();
  const out = [];
  const romans = ['i', 'ii', 'iii'];
  for (const e of tl.entries) {
    if (e.beat.station !== idx || seen.has(e.beat.sub)) continue;
    seen.add(e.beat.sub);
    const localMs = Math.max(0, e.startMs - win.startMs);
    const markerIdx = out.length;
    out.push({
      idx: markerIdx,
      roman: romans[markerIdx] || String(markerIdx + 1),
      sub: e.beat.sub,
      startMs: e.startMs,
      localSec: localMs / 1000,
      pct: win.durMs > 0 ? clamp01(localMs / win.durMs) * 100 : 0,
    });
  }
  return out;
}

export function getStationFromMs(elapsedMs, lang = 'zh-HK') {
  const tl = getTourTimeline(lang);
  const clamped = Math.max(0, Math.min(tl.totalMs, elapsedMs));
  for (let s = STATION_COUNT - 1; s >= 0; s--) {
    if (clamped >= tl.stationStartMs[s]) {
      return { stationIdx: s, localSec: Math.max(0, (clamped - tl.stationStartMs[s]) / 1000) };
    }
  }
  return { stationIdx: 0, localSec: 0 };
}

export function getBeatAtMs(elapsedMs, lang = 'zh-HK') {
  const normLang = lang === 'en' ? 'en' : 'zh-HK';
  const tl = getTourTimeline(normLang);
  const clampedMs = Math.max(0, Math.min(tl.totalMs, elapsedMs));
  let entry = tl.entries[0];
  for (let i = 0; i < tl.entries.length; i++) {
    const e = tl.entries[i];
    if (clampedMs < e.endMs || i === tl.entries.length - 1) {
      entry = e;
      break;
    }
  }
  const beat = entry.beat;
  const span = Math.max(100, entry.endMs - entry.startMs);
  const localU = clamp01((clampedMs - entry.startMs) / span);
  const ease = applyEase(localU, 'smooth');
  const sampled = sampleKeyframes(
    beat.keyframes || [
      { u: 0, params: beat.from || {}, flags: beat.flags || {} },
      { u: 1, params: beat.to || beat.from || {}, flags: beat.flags || {} },
    ],
    localU
  );
  const flags = { ...(beat.flags || {}), ...(sampled.flags || {}) };
  const langKey = normLang === 'en' ? 'en' : 'zh';
  const clauseRes = getActiveClause(beat.clauses?.[langKey], localU);
  const captionText = clauseRes.text || beat.subText[langKey];
  const activeEffects = getActiveEffects(beat.effects, localU);
  const kpiPulse = getActiveKpiPulse(beat.kpiPulse, localU);
  const mascotInfo = getActiveMascot(beat, localU);
  const stationStartMs = tl.stationStartMs[beat.station] || 0;
  const stationLocalSec = Math.max(0, (clampedMs - stationStartMs) / 1000);
  const chapterBanner = computeChapterBanner(beat.station, stationLocalSec);
  const stationBridge = computeStationBridge(beat.station, stationLocalSec);

  return {
    index: entry.index,
    beat,
    startMs: entry.startMs,
    endMs: entry.endMs,
    localU,
    ease,
    params: sampled.params,
    flags,
    clauseIndex: clauseRes.index,
    captionText,
    activeEffects,
    kpiPulse,
    mascotMood: mascotInfo.mood,
    mascotAnim: mascotInfo.anim,
    stationLocalSec,
    chapterBanner,
    stationBridge,
  };
}

export function sampleTourFrame(elapsedMs, lang = 'zh-HK') {
  return getBeatAtMs(elapsedMs, lang);
}

export function getBeatStartMs(index, lang = 'zh-HK') {
  const tl = getTourTimeline(lang);
  const idx = Math.max(0, Math.min(tl.entries.length - 1, index));
  return tl.entries[idx].startMs;
}

export function getTourScriptManifest() {
  return TOUR_BEATS.map((b, i) => ({
    index: i,
    id: b.id,
    station: b.station + 1,
    sub: b.sub,
    durationSec: b.dur,
    mascot: b.mascot,
    zhHK: b.subText.zh,
    en: b.subText.en,
  }));
}
