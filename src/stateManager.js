/**
 * Uni+ Circle Universe — State Management, SessionStateStack & Whitelisted Deep Links
 * Strictly rejects unvalidated JSON.parse URL overrides and unknown query parameters.
 */

export const MASTERY_RANK = Object.freeze({
  unvisited: 0,
  visited: 1,
  explored: 2,
  understood: 3,
  applied: 4,
  mastered: 5,
});

export function upgradeMastery(map, stationKey, level) {
  const cur = map[stationKey] || 'unvisited';
  if ((MASTERY_RANK[level] || 0) > (MASTERY_RANK[cur] || 0)) {
    map[stationKey] = level;
  }
  return map[stationKey];
}

export class SessionStateStack {
  constructor() {
    this.stack = [];
  }

  push(layerKind, snapshotObj) {
    this.stack.push({
      layerKind,
      snapshot: JSON.parse(JSON.stringify(snapshotObj)),
    });
  }

  pop(layerKind) {
    for (let i = this.stack.length - 1; i >= 0; i--) {
      if (!layerKind || this.stack[i].layerKind === layerKind) {
        const [item] = this.stack.splice(i, 1);
        return item.snapshot;
      }
    }
    return null;
  }

  has(layerKind) {
    return this.stack.some((s) => s.layerKind === layerKind);
  }

  clear() {
    this.stack.length = 0;
  }
}

export const STORAGE_KEY = 'uniplus_circle_properties_v1';
export const STORAGE_SCHEMA_VERSION = 1;

export const STATION_SUBS = Object.freeze({
  0: ['perp', 'equal', 'bisect'],
  1: ['centre', 'semi', 'same'],
  2: ['opp', 'ext', 'concyclic'],
  3: ['rad', 'kite', 'alt'],
});

const SUB_TO_STATION = {
  perp: 0,
  equal: 0,
  bisect: 0,
  centre: 1,
  semi: 1,
  same: 1,
  opp: 2,
  ext: 2,
  concyclic: 2,
  rad: 3,
  kite: 3,
  alt: 3,
};

const NUMERIC_ALLOWLIST = {
  aDeg: [0, 360],
  bDeg: [0, 360],
  cDeg: [0, 360],
  dDeg: [0, 360],
  pDeg: [0, 360],
  qDeg: [0, 360],
  rDeg: [0, 360],
  chordA: [0, 360],
  chordB: [0, 360],
  chordC: [0, 360],
  chordD: [0, 360],
  equalD: [0, 360],
  spanDeg: [30, 180],
  diamDeg: [0, 360],
  refX: [-3.2, 3.2],
  refY: [-3.2, 3.2],
  kx: [-13, 13],
  ky: [-13, 13],
  dx: [-9, 9],
  dy: [-9, 9],
  limitT: [0, 1],
};

const ENUM_ALLOWLIST = {
  sub: ['perp', 'equal', 'bisect', 'centre', 'semi', 'same', 'opp', 'ext', 'concyclic', 'rad', 'kite', 'alt'],
  theme: ['dark', 'light'],
  lang: ['zh-HK', 'en'],
  preset: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'],
  side: ['left', 'right'],
};

const BOOL_ALLOWLIST = ['trapOABC', 'offCentre', 'lockEqual', 'threePtMode', 'hideCentre', 'showChord1', 'showChord2', 'showBisect1', 'showBisect2', 'theatre', 'debug', 'tour', 'voice', 'tutor'];

export function parseWhitelistedQuery(search = '') {
  const out = { patch: {}, station: null, sub: null, theme: null, lang: null, theatre: null, tour: null, voice: null, tutor: null, preset: null, debug: false };
  if (!search || typeof search !== 'string') return out;
  const qs = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  for (const [key, rawVal] of qs.entries()) {
    if (key === 'station') {
      const n = Number(rawVal);
      if (Number.isInteger(n) && n >= 0 && n <= 3) out.station = n;
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(ENUM_ALLOWLIST, key)) {
      if (ENUM_ALLOWLIST[key].includes(rawVal)) {
        if (key === 'sub') {
          out.sub = rawVal;
          if (out.station === null) out.station = SUB_TO_STATION[rawVal];
        } else if (key === 'theme') out.theme = rawVal;
        else if (key === 'lang') out.lang = rawVal;
        else if (key === 'preset') out.preset = rawVal;
        else out.patch[key] = rawVal;
      }
      continue;
    }
    if (BOOL_ALLOWLIST.includes(key)) {
      const b = rawVal === '1' || rawVal === 'true';
      if (rawVal === '1' || rawVal === '0' || rawVal === 'true' || rawVal === 'false') {
        if (key === 'theatre') out.theatre = b;
        else if (key === 'tour') out.tour = b;
        else if (key === 'voice') out.voice = b;
        else if (key === 'tutor') out.tutor = b;
        else if (key === 'debug') out.debug = b;
        else out.patch[key] = b;
      }
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(NUMERIC_ALLOWLIST, key)) {
      const num = Number(rawVal);
      const [lo, hi] = NUMERIC_ALLOWLIST[key];
      if (Number.isFinite(num) && num >= lo && num <= hi) {
        out.patch[key] = num;
      }
    }
    // Any unknown key is intentionally ignored.
  }

  if (out.station !== null && out.sub !== null && !STATION_SUBS[out.station].includes(out.sub)) {
    out.sub = STATION_SUBS[out.station][0];
  }
  return out;
}

export function loadProgress(stationKeys = ['s0', 's1', 's2', 's3'], quizLen = 16) {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (parsed.version !== STORAGE_SCHEMA_VERSION) return null;

    const lang = parsed.lang === 'en' ? 'en' : parsed.lang === 'zh-HK' ? 'zh-HK' : null;
    const theme = parsed.theme === 'light' ? 'light' : parsed.theme === 'dark' ? 'dark' : null;
    const voiceEnabled = typeof parsed.voiceEnabled === 'boolean' ? parsed.voiceEnabled : true;
    const tutorEnabled = typeof parsed.tutorEnabled === 'boolean' ? parsed.tutorEnabled : true;
    const bestScore = Number.isInteger(parsed.bestScore) && parsed.bestScore >= 0 && parsed.bestScore <= 999 ? parsed.bestScore : 0;

    const mastery = {};
    const valid = new Set(stationKeys);
    if (parsed.mastery && typeof parsed.mastery === 'object' && !Array.isArray(parsed.mastery)) {
      for (const [k, v] of Object.entries(parsed.mastery)) {
        if (valid.has(k) && typeof v === 'string' && Object.prototype.hasOwnProperty.call(MASTERY_RANK, v)) {
          mastery[k] = v;
        }
      }
    }

    const quizAnswers = Array(quizLen).fill(null);
    if (Array.isArray(parsed.quizAnswers)) {
      for (let i = 0; i < Math.min(parsed.quizAnswers.length, quizLen); i++) {
        const a = parsed.quizAnswers[i];
        if (a === 0 || a === 1 || a === 2 || a === 3) quizAnswers[i] = a;
      }
    }
    return { version: STORAGE_SCHEMA_VERSION, lang, theme, voiceEnabled, tutorEnabled, bestScore, mastery, quizAnswers };
  } catch (_) {
    return null;
  }
}

export function saveProgress({ lang, theme, voiceEnabled = true, tutorEnabled = true, bestScore, mastery, quizAnswers }) {
  try {
    if (typeof localStorage === 'undefined') return false;
    const safeMastery = {};
    if (mastery && typeof mastery === 'object') {
      for (const [k, v] of Object.entries(mastery)) {
        if (typeof v === 'string' && Object.prototype.hasOwnProperty.call(MASTERY_RANK, v)) {
          safeMastery[k] = v;
        }
      }
    }
    const payload = {
      version: STORAGE_SCHEMA_VERSION,
      lang: lang === 'en' ? 'en' : 'zh-HK',
      theme: theme === 'light' ? 'light' : 'dark',
      voiceEnabled: voiceEnabled !== false,
      tutorEnabled: tutorEnabled !== false,
      bestScore: Number.isInteger(bestScore) ? Math.max(0, Math.min(999, bestScore)) : 0,
      mastery: safeMastery,
      quizAnswers: Array.isArray(quizAnswers) ? quizAnswers.map((a) => (a >= 0 && a <= 3 ? a : null)) : [],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch (_) {
    return false;
  }
}
