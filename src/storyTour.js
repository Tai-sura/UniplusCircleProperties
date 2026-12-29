/**
 * Uni+ Circle Universe — 4-Station, 16-Beat Zero-DOM Guided Tour Timeline
 * Supports exact per-cue Audio-Master timing hydration from audio/manifest.json
 * while retaining smooth monotonic silent-mode fallback durations.
 */

export const STATION_COUNT = 4;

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
    subText: {
      zh: '歡迎嚟到 Uni+ 圓形宇宙！先睇第 1 站：[[弦與圓心]]。半徑 [[R = 5]]，由圓心 O 向長 [[8]] 嘅弦 AB 畫垂線，即刻平分成兩段 [[4]]，仲順便砌出經典 [[3-4-5 直角三角形]]！',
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
    to: { chordA: 205, chordB: 305, chordC: 65, spanDeg: 100 },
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
    to: { chordA: 205, chordB: 305, chordC: 35, spanDeg: 150 },
    subText: {
      zh: '而家解鎖拉長弦 CD：條弦一變長，距離圓心就愈縮愈近！所以記住：[[弦愈近圓心愈長]]，成隻圓最長嘅弦就係[[直徑]]。',
      en: 'Now unlock and stretch chord CD wider: as the chord grows, its distance from O shrinks! [[Closer chords are longer]], and the longest chord is the [[diameter]].',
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
    to: { aDeg: 215, bDeg: 325, cDeg: 42 },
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
    to: { diamDeg: 180, cDeg: 45 },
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
    to: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 270 },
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
    to: { aDeg: 148, bDeg: 222, cDeg: 322, dDeg: 72 },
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
    to: { aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 62 },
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
    to: { pDeg: 90 },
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
    from: { kx: 11.2, ky: 0 },
    to: { kx: 8.0, ky: 0 },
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
    from: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 0.12 },
    to: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 1.0 },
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
    flags: { side: 'left' },
    from: { pDeg: 270, qDeg: 38, rDeg: 148, limitT: 1.0 },
    to: { pDeg: 305, qDeg: 38, rDeg: 148, limitT: 1.0 },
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
  const tl = getTourTimeline(lang);
  const clampedMs = Math.max(0, Math.min(tl.totalMs, elapsedMs));
  for (let i = 0; i < tl.entries.length; i++) {
    const e = tl.entries[i];
    if (clampedMs <= e.endMs || i === tl.entries.length - 1) {
      const span = Math.max(100, e.endMs - e.startMs);
      const localU = Math.max(0, Math.min(1, (clampedMs - e.startMs) / span));
      const ease = localU * localU * (3 - 2 * localU);
      return { index: e.index, beat: e.beat, startMs: e.startMs, endMs: e.endMs, localU, ease };
    }
  }
  const first = tl.entries[0];
  return { index: 0, beat: first.beat, startMs: 0, endMs: first.endMs, localU: 0, ease: 0 };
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
