/**
 * Uni+ Circle Universe — Zero-DOM Single Source of Truth (SSOT) Math Engine
 * Internal precision: full IEEE-754 double precision; rounding strictly at display layer.
 */

export const PRECISION_POLICY = Object.freeze({
  internal: 'IEEE-754',
  angleDp: 1,
  lengthDp: 2,
  tolDeg: 1.5,
  concyclicTolRatio: 0.001,
  eps: 1e-9,
});

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}

export function normDeg(deg) {
  const v = deg % 360;
  return v < 0 ? v + 360 : v;
}

export function signedAngleDiffDeg(a, b) {
  let d = normDeg(b - a);
  if (d > 180) d -= 360;
  return d;
}

export function ccwSweepDeg(startDeg, endDeg) {
  return normDeg(endDeg - startDeg);
}

export function isStrictBetweenCCW(testDeg, startDeg, endDeg, marginDeg = 0) {
  const span = ccwSweepDeg(startDeg, endDeg);
  const pos = ccwSweepDeg(startDeg, testDeg);
  return pos > marginDeg && pos < span - marginDeg;
}

export function ptOnCircle(cx, cy, r, deg) {
  const rad = degToRad(deg);
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export function angleFromOriginDeg(p, cx = 0, cy = 0) {
  return normDeg(radToDeg(Math.atan2(p.y - cy, p.x - cx)));
}

export function dist(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function dot(u, v) {
  return u.x * v.x + u.y * v.y;
}

export function cross2(u, v) {
  return u.x * v.y - u.y * v.x;
}

export function angleAtVertexDeg(v, p1, p2) {
  const u = { x: p1.x - v.x, y: p1.y - v.y };
  const w = { x: p2.x - v.x, y: p2.y - v.y };
  const mag = Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y);
  if (mag < PRECISION_POLICY.eps) return 0;
  const c = Math.max(-1, Math.min(1, dot(u, w) / mag));
  return radToDeg(Math.acos(c));
}

export function shortArcCCW(aDeg, bDeg) {
  const d = ccwSweepDeg(aDeg, bDeg);
  if (d <= 180) return { start: normDeg(aDeg), sweep: d };
  return { start: normDeg(bDeg), sweep: 360 - d };
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function clampAwayFrom(deg, blockedDegs, minSepDeg = 8) {
  const target = normDeg(deg);
  const raw = (blockedDegs || []).map(normDeg).sort((a, b) => a - b);
  const blocked = [];
  for (const b of raw) {
    if (blocked.length === 0 || Math.abs(signedAngleDiffDeg(blocked[blocked.length - 1], b)) > 1e-9) {
      blocked.push(b);
    }
  }
  if (blocked.length > 1 && Math.abs(signedAngleDiffDeg(blocked[blocked.length - 1], blocked[0])) <= 1e-9) {
    blocked.pop();
  }
  if (blocked.length === 0) return target;
  if (blocked.every((b) => Math.abs(signedAngleDiffDeg(b, target)) >= minSepDeg - 1e-9)) {
    return target;
  }

  const n = blocked.length;
  const candidates = [];
  let maxGap = -1;
  let maxGapMid = target;
  for (let i = 0; i < n; i++) {
    const b0 = blocked[i];
    const b1 = blocked[(i + 1) % n];
    const gap = n === 1 ? 360 : ccwSweepDeg(b0, b1);
    if (gap > maxGap) {
      maxGap = gap;
      maxGapMid = normDeg(b0 + gap * 0.5);
    }
    if (gap >= 2 * minSepDeg - 1e-9) {
      candidates.push(normDeg(b0 + minSepDeg));
      candidates.push(normDeg(b1 - minSepDeg));
    }
  }
  if (candidates.length === 0) return maxGapMid;

  let best = candidates[0];
  let bestDist = Math.abs(signedAngleDiffDeg(target, best));
  for (let i = 1; i < candidates.length; i++) {
    const d = Math.abs(signedAngleDiffDeg(target, candidates[i]));
    if (d < bestDist) {
      bestDist = d;
      best = candidates[i];
    }
  }
  return best;
}

export function formatAngle(val, dp = PRECISION_POLICY.angleDp) {
  if (!Number.isFinite(val)) return '—';
  const rounded = Math.abs(val) < 1e-6 ? 0 : val;
  const fixed = rounded.toFixed(dp);
  const cleaned = fixed.replace(/\.0+$/, '');
  return `${cleaned}°`;
}

export function formatNum(val, dp = PRECISION_POLICY.lengthDp) {
  if (!Number.isFinite(val)) return '—';
  const rounded = Math.abs(val) < 1e-9 ? 0 : val;
  return rounded.toFixed(dp);
}

export function footOfPerpOnLine(P, A, B) {
  const ab = { x: B.x - A.x, y: B.y - A.y };
  const len2 = ab.x * ab.x + ab.y * ab.y;
  if (len2 < PRECISION_POLICY.eps) return { x: A.x, y: A.y, t: 0, dist: dist(P, A) };
  const ap = { x: P.x - A.x, y: P.y - A.y };
  const t = dot(ap, ab) / len2;
  const F = { x: A.x + t * ab.x, y: A.y + t * ab.y };
  return { x: F.x, y: F.y, t, dist: dist(P, F) };
}

export function circumcircleFrom3Pts(A, B, C) {
  const d = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
  if (Math.abs(d) < 1e-6) {
    return { valid: false, O: null, R: Infinity, area2: 0 };
  }
  const a2 = A.x * A.x + A.y * A.y;
  const b2 = B.x * B.x + B.y * B.y;
  const c2 = C.x * C.x + C.y * C.y;
  const ox = (a2 * (B.y - C.y) + b2 * (C.y - A.y) + c2 * (A.y - B.y)) / d;
  const oy = (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / d;
  const O = { x: ox, y: oy };
  return { valid: true, O, R: dist(O, A), area2: Math.abs(d) / 2 };
}

function orderPointsCCW(pts) {
  return [...pts].sort((p, q) => p.deg - q.deg);
}

/* =====================================================================
 * Station 1 — Chords & Centre
 * ===================================================================== */

export function solveChordPerp({
  chordA = 208,
  chordB = 332,
  offCentre = false,
  refX = 1.6,
  refY = 0.8,
  r = 5,
} = {}) {
  const aDeg = normDeg(chordA);
  let bDeg = normDeg(chordB);
  // Guard chord endpoints so |A - B| >= 0.4 * r (min angle separation ~23.2 deg)
  const minSep = Math.max(24, radToDeg(2 * Math.asin(Math.min(0.95, 0.2))));
  const diffAB = Math.abs(signedAngleDiffDeg(aDeg, bDeg));
  if (diffAB < minSep) {
    const sign = signedAngleDiffDeg(aDeg, bDeg) >= 0 ? 1 : -1;
    bDeg = normDeg(aDeg + sign * minSep);
  }
  const A = ptOnCircle(0, 0, r, aDeg);
  const B = ptOnCircle(0, 0, r, bDeg);
  const O = { x: 0, y: 0 };
  const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };

  // Clamp arbitrary ref point inside 0.65*r for clean visual contrast
  const rawMag = Math.hypot(refX, refY);
  const maxRef = r * 0.65;
  const px = rawMag > maxRef ? (refX / rawMag) * maxRef : refX;
  const py = rawMag > maxRef ? (refY / rawMag) * maxRef : refY;
  const P = offCentre ? { x: px, y: py } : O;

  const footInfo = footOfPerpOnLine(P, A, B);
  const F = { x: footInfo.x, y: footInfo.y };
  const chordLen = dist(A, B);
  const distOM = dist(O, M);
  const distAM = dist(A, M);
  const distMB = dist(M, B);
  const distAF = dist(A, F);
  const distFB = dist(F, B);
  const distPF = footInfo.dist;
  const isThroughCentre = dist(P, O) < 0.005;
  const angleAtM = dist(P, M) > 1e-6 ? angleAtVertexDeg(M, P, A) : 90;
  const isPerp = Math.abs(angleAtM - 90) <= PRECISION_POLICY.tolDeg;
  const isBisected = Math.abs(distAF - distFB) < 0.005;
  const footOnSegment = footInfo.t >= -1e-6 && footInfo.t <= 1 + 1e-6;
  const pythLHS = r * r;
  const pythRHS = distOM * distOM + (chordLen / 2) * (chordLen / 2);

  return {
    kind: 'perp',
    r,
    aDeg,
    bDeg,
    O,
    A,
    B,
    M,
    P,
    F,
    footT: footInfo.t,
    footOnSegment,
    offCentre: Boolean(offCentre),
    isThroughCentre,
    chordLen,
    distOM,
    distPF,
    distAM,
    distMB,
    distAF,
    distFB,
    angleAtM,
    isPerp,
    isBisected,
    pythLHS,
    pythRHS,
    pythResidual: Math.abs(pythLHS - pythRHS),
  };
}

export function solveEqualChords({
  chordA = 205,
  chordB = 305,
  chordC = 50,
  chordD = null,
  spanDeg = 100,
  lockEqual = true,
  r = 5,
} = {}) {
  const aDeg = normDeg(chordA);
  let bDeg = normDeg(chordB);
  if (Math.abs(signedAngleDiffDeg(aDeg, bDeg)) < 30) {
    bDeg = normDeg(aDeg + 30);
  }
  const abArc = Math.abs(signedAngleDiffDeg(aDeg, bDeg));
  const cDeg = normDeg(chordC);
  let effSpan;
  let dDeg;
  if (lockEqual) {
    effSpan = abArc;
    dDeg = normDeg(cDeg + effSpan);
  } else if (chordD !== null && chordD !== undefined && Number.isFinite(Number(chordD))) {
    const rawD = normDeg(Number(chordD));
    const diff = signedAngleDiffDeg(cDeg, rawD);
    if (Math.abs(diff) < 30) {
      const sign = diff >= 0 ? 1 : -1;
      dDeg = normDeg(cDeg + sign * 30);
    } else {
      dDeg = rawD;
    }
    effSpan = Math.abs(signedAngleDiffDeg(cDeg, dDeg));
  } else {
    effSpan = clamp(spanDeg, 30, 180);
    dDeg = normDeg(cDeg + effSpan);
  }

  const O = { x: 0, y: 0 };
  const A = ptOnCircle(0, 0, r, aDeg);
  const B = ptOnCircle(0, 0, r, bDeg);
  const C = ptOnCircle(0, 0, r, cDeg);
  const D = ptOnCircle(0, 0, r, dDeg);
  const M1 = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const M2 = { x: (C.x + D.x) / 2, y: (C.y + D.y) / 2 };

  const lenAB = dist(A, B);
  const lenCD = dist(C, D);
  const d1 = dist(O, M1);
  const d2 = dist(O, M2);
  const chordsEqual = Boolean(lockEqual) || (Math.abs(lenAB - lenCD) < 0.005 && Math.abs(d1 - d2) < 0.005);
  const equidistant = chordsEqual;

  return {
    kind: 'equal',
    r,
    aDeg,
    bDeg,
    cDeg,
    dDeg,
    abArc,
    effSpan,
    lockEqual: Boolean(lockEqual),
    O,
    A,
    B,
    C,
    D,
    M1,
    M2,
    lenAB,
    lenCD,
    d1,
    d2,
    chordsEqual,
    equidistant,
  };
}

function formatLineEq(a, b, c) {
  const parts = [];
  const nearZero = (v) => Math.abs(v) < 0.005;
  const pushTerm = (coeff, sym) => {
    if (nearZero(coeff)) return;
    const absStr = Math.abs(coeff - 1) < 0.005 && sym
      ? ''
      : Math.abs(coeff + 1) < 0.005 && sym
        ? ''
        : Math.abs(coeff).toFixed(2).replace(/\.00$/, '');
    if (parts.length === 0) {
      parts.push(`${coeff < 0 ? '−' : ''}${absStr}${sym}`);
    } else {
      parts.push(`${coeff < 0 ? ' − ' : ' + '}${absStr}${sym}`);
    }
  };
  pushTerm(a, 'x');
  pushTerm(b, 'y');
  if (parts.length === 0) return '0 = 0';
  const rhs = -c;
  const rhsStr = nearZero(rhs) ? '0' : `${rhs < 0 ? '−' : ''}${Math.abs(rhs).toFixed(2).replace(/\.00$/, '')}`;
  return `${parts.join('')} = ${rhsStr}`;
}

export function solveTwoPerpBisectors({
  chordA = 142,
  chordB = 208,
  chordC = 290,
  chordD = 48,
  threePtMode = false,
  hideCentre = false,
  showChord1 = true,
  showChord2 = true,
  showBisect1 = true,
  showBisect2 = true,
  r = 5,
} = {}) {
  const minSep = 24;
  const aDeg = normDeg(chordA);
  let bDeg = normDeg(chordB);
  let cDeg = normDeg(chordC);
  let dDeg = normDeg(chordD);

  if (threePtMode) {
    bDeg = clampAwayFrom(bDeg, [aDeg], minSep);
    dDeg = clampAwayFrom(dDeg, [aDeg, bDeg], minSep);
    cDeg = aDeg;
  } else {
    if (Math.abs(signedAngleDiffDeg(aDeg, bDeg)) < minSep) {
      const s = signedAngleDiffDeg(aDeg, bDeg) >= 0 ? 1 : -1;
      bDeg = normDeg(aDeg + s * minSep);
    }
    if (Math.abs(signedAngleDiffDeg(cDeg, dDeg)) < minSep) {
      const s = signedAngleDiffDeg(cDeg, dDeg) >= 0 ? 1 : -1;
      dDeg = normDeg(cDeg + s * minSep);
    }
  }

  const O = { x: 0, y: 0 };
  const A = ptOnCircle(0, 0, r, aDeg);
  const B = ptOnCircle(0, 0, r, bDeg);
  const C = threePtMode ? { x: A.x, y: A.y } : ptOnCircle(0, 0, r, cDeg);
  const D = ptOnCircle(0, 0, r, dDeg);
  const M1 = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const M2 = { x: (C.x + D.x) / 2, y: (C.y + D.y) / 2 };

  const makePerpBisector = (U, V, M) => {
    const nx = V.x - U.x;
    const ny = V.y - U.y;
    const nLen = Math.hypot(nx, ny) || 1;
    let a = nx / nLen;
    let b = ny / nLen;
    if (a < -1e-9 || (Math.abs(a) <= 1e-9 && b < 0)) {
      a = -a;
      b = -b;
    }
    const c = -(a * M.x + b * M.y);
    const dir = { x: -b, y: a };
    return { a, b, c, dir, eq: formatLineEq(a, b, c) };
  };

  const L1 = makePerpBisector(A, B, M1);
  const L2 = makePerpBisector(C, D, M2);
  const lenAB = dist(A, B);
  const lenCD = dist(C, D);
  const chordsEqual = Math.abs(lenAB - lenCD) < 0.05;

  const det = L1.a * L2.b - L2.a * L1.b;
  const crossVal = Math.abs(det);
  const dotVal = Math.abs(L1.a * L2.a + L1.b * L2.b);
  const angleBetweenDeg = radToDeg(Math.atan2(crossVal, dotVal));
  const isParallel = angleBetweenDeg < 3.0;
  const isUniqueCentre = !isParallel;

  let intersection = null;
  let centreErr = Infinity;
  if (!isParallel && Math.abs(det) > PRECISION_POLICY.eps) {
    const ix = (L1.b * L2.c - L2.b * L1.c) / det;
    const iy = (L2.a * L1.c - L1.a * L2.c) / det;
    intersection = { x: ix, y: iy };
    centreErr = dist(intersection, O);
  }

  return {
    kind: 'bisect',
    r,
    aDeg,
    bDeg,
    cDeg,
    dDeg,
    threePtMode: Boolean(threePtMode),
    hideCentre: Boolean(hideCentre),
    showChord1: Boolean(showChord1),
    showChord2: Boolean(showChord2),
    showBisect1: Boolean(showBisect1),
    showBisect2: Boolean(showBisect2),
    O,
    A,
    B,
    C,
    D,
    M1,
    M2,
    lenAB,
    lenCD,
    chordsEqual,
    L1,
    L2,
    angleBetweenDeg,
    isParallel,
    isUniqueCentre,
    intersection,
    centreErr,
  };
}

/* =====================================================================
 * Station 2 — Centre Angle, Semicircle & Same Segment
 * ===================================================================== */

export function solveCentreAngle({
  aDeg = 215,
  bDeg = 325,
  cDeg = 102,
  r = 5,
} = {}) {
  const A_deg = normDeg(aDeg);
  let B_deg = normDeg(bDeg);
  if (Math.abs(signedAngleDiffDeg(A_deg, B_deg)) < 24) {
    B_deg = normDeg(A_deg + 24);
  }
  const C_deg = clampAwayFrom(cDeg, [A_deg, B_deg], 8);

  const O = { x: 0, y: 0 };
  const A = ptOnCircle(0, 0, r, A_deg);
  const B = ptOnCircle(0, 0, r, B_deg);
  const C = ptOnCircle(0, 0, r, C_deg);

  // Determine which arc C sits on -> subtended arc is the opposite arc!
  const sweepAB = ccwSweepDeg(A_deg, B_deg);
  const cOnAB = isStrictBetweenCCW(C_deg, A_deg, B_deg, 0);
  const subtStart = cOnAB ? B_deg : A_deg;
  const subtSweep = cOnAB ? 360 - sweepAB : sweepAB; // centralDeg in (0, 360)
  const centralDeg = subtSweep;
  const inscribedDeg = angleAtVertexDeg(C, A, B);
  const identityErr = Math.abs(centralDeg - 2 * inscribedDeg);

  // Shape classification: arrow / overlap / semicircle / reflex
  const ca = { x: A.x - C.x, y: A.y - C.y };
  const cb = { x: B.x - C.x, y: B.y - C.y };
  const co = { x: O.x - C.x, y: O.y - C.y };
  const crAO = cross2(ca, co);
  const crOB = cross2(co, cb);
  const isSemi = Math.abs(centralDeg - 180) <= 0.05;
  const isReflex = centralDeg > 180 + 0.05;
  const oStrictlyInside = crAO * crOB > 0 && !isSemi && !isReflex;

  let shapeKind = 'arrow';
  if (isSemi) shapeKind = 'semicircle';
  else if (isReflex) shapeKind = 'reflex';
  else if (!oStrictlyInside) shapeKind = 'overlap';

  return {
    kind: 'centre',
    r,
    aDeg: A_deg,
    bDeg: B_deg,
    cDeg: C_deg,
    O,
    A,
    B,
    C,
    subtStart,
    subtSweep,
    centralDeg,
    inscribedDeg,
    isReflex,
    identityErr,
    shapeKind,
  };
}

export function solveSemicircle({
  diamDeg = 180,
  cDeg = 118,
  r = 5,
} = {}) {
  const aDeg = normDeg(diamDeg);
  const bDeg = normDeg(diamDeg + 180);
  const C_deg = clampAwayFrom(cDeg, [aDeg, bDeg], 8);
  const O = { x: 0, y: 0 };
  const A = ptOnCircle(0, 0, r, aDeg);
  const B = ptOnCircle(0, 0, r, bDeg);
  const C = ptOnCircle(0, 0, r, C_deg);
  const angleC = angleAtVertexDeg(C, A, B);
  const angleA = angleAtVertexDeg(A, B, C);
  const angleB = angleAtVertexDeg(B, A, C);

  return {
    kind: 'semi',
    r,
    aDeg,
    bDeg,
    cDeg: C_deg,
    O,
    A,
    B,
    C,
    angleC,
    angleA,
    angleB,
    sumCheck: angleA + angleB + angleC,
    excludedEndpoints: ['A', 'B'],
  };
}

export function solveSameSegment({
  aDeg = 218,
  bDeg = 322,
  cDeg = 128,
  dDeg = 52,
  r = 5,
} = {}) {
  const A_deg = normDeg(aDeg);
  let B_deg = normDeg(bDeg);
  if (Math.abs(signedAngleDiffDeg(A_deg, B_deg)) < 24) {
    B_deg = normDeg(A_deg + 24);
  }
  const C_deg = clampAwayFrom(cDeg, [A_deg, B_deg], 8);
  const D_deg = clampAwayFrom(dDeg, [A_deg, B_deg, C_deg], 8);

  const O = { x: 0, y: 0 };
  const A = ptOnCircle(0, 0, r, A_deg);
  const B = ptOnCircle(0, 0, r, B_deg);
  const C = ptOnCircle(0, 0, r, C_deg);
  const D = ptOnCircle(0, 0, r, D_deg);

  const cOnAB = isStrictBetweenCCW(C_deg, A_deg, B_deg, 0);
  const dOnAB = isStrictBetweenCCW(D_deg, A_deg, B_deg, 0);
  const sameArc = cOnAB === dOnAB;
  const sweepAB = ccwSweepDeg(A_deg, B_deg);
  const subtStart = cOnAB ? B_deg : A_deg;
  const subtSweep = cOnAB ? 360 - sweepAB : sweepAB;

  const angleC = angleAtVertexDeg(C, A, B);
  const angleD = angleAtVertexDeg(D, A, B);
  const diffDeg = Math.abs(angleC - angleD);
  const sumDeg = angleC + angleD;

  return {
    kind: 'same',
    r,
    aDeg: A_deg,
    bDeg: B_deg,
    cDeg: C_deg,
    dDeg: D_deg,
    O,
    A,
    B,
    C,
    D,
    sameArc,
    subtStart,
    subtSweep,
    arcABDeg: subtSweep,
    arcRatioToCircle: subtSweep / 360,
    angleC,
    angleD,
    diffDeg,
    sumDeg,
  };
}

/* =====================================================================
 * Station 3 — Cyclic Quadrilateral & Converse Concyclic Lab
 * ===================================================================== */

export function solveCyclicQuad({
  aDeg = 148,
  bDeg = 222,
  cDeg = 322,
  dDeg = 52,
  trapOABC = false,
  r = 5,
} = {}) {
  const O = { x: 0, y: 0 };

  if (trapOABC) {
    // Classic HKDSE trap: OABC where O is centre, NOT on circumference!
    const A_deg = normDeg(aDeg);
    const B_deg = clampAwayFrom(bDeg, [A_deg], 16);
    const C_deg = clampAwayFrom(cDeg, [A_deg, B_deg], 16);
    const A = ptOnCircle(0, 0, r, A_deg);
    const B = ptOnCircle(0, 0, r, B_deg);
    const C = ptOnCircle(0, 0, r, C_deg);

    const sweepAC = ccwSweepDeg(A_deg, C_deg);
    const bOnAC = isStrictBetweenCCW(B_deg, A_deg, C_deg, 0);
    const subtSweep = bOnAC ? 360 - sweepAC : sweepAC; // central angle facing B
    const subtStart = bOnAC ? C_deg : A_deg;

    const angleB = angleAtVertexDeg(B, A, C);
    const interiorAOC = angleAtVertexDeg(O, A, C); // always <= 180
    const reflexAOC = 360 - interiorAOC;
    const sumOB = angleB + interiorAOC;
    const isCoincident180 = Math.abs(sumOB - 180) < 0.05;

    return {
      kind: 'opp',
      trapOABC: true,
      isCyclic: false,
      r,
      aDeg: A_deg,
      bDeg: B_deg,
      cDeg: C_deg,
      dDeg: normDeg(dDeg),
      O,
      A,
      B,
      C,
      D: O,
      subtStart,
      subtSweep,
      angleB,
      interiorAOC,
      reflexAOC,
      sumOB,
      isCoincident180,
      angleBAO: angleAtVertexDeg(A, B, O),
      angleBCO: angleAtVertexDeg(C, B, O),
    };
  }

  // Order A, B, C, D strictly CCW around the circle to guarantee simple cyclic quad
  const raw = [
    { name: 'A', deg: normDeg(aDeg) },
    { name: 'B', deg: normDeg(bDeg) },
    { name: 'C', deg: normDeg(cDeg) },
    { name: 'D', deg: normDeg(dDeg) },
  ];
  const ordered = orderPointsCCW(raw);
  // Enforce >= 12 deg separation between adjacent vertices including wrap-around
  for (let i = 1; i < 4; i++) {
    if (ordered[i].deg - ordered[i - 1].deg < 12) {
      ordered[i].deg = ordered[i - 1].deg + 12;
    }
  }
  if (360 - (ordered[3].deg - ordered[0].deg) < 12) {
    ordered[3].deg = ordered[0].deg + 348;
    ordered[2].deg = Math.min(ordered[2].deg, ordered[3].deg - 12);
    ordered[1].deg = Math.min(ordered[1].deg, ordered[2].deg - 12);
  }
  for (let i = 0; i < 4; i++) ordered[i].deg = normDeg(ordered[i].deg);
  const byName = Object.fromEntries(ordered.map((it) => [it.name, it.deg]));
  const pts = ordered.map((it) => ({ ...it, ...ptOnCircle(0, 0, r, it.deg) }));

  // Compute angles in cyclic order p0-p1-p2-p3
  const anglesByOrder = pts.map((v, i) => {
    const prev = pts[(i + 3) % 4];
    const next = pts[(i + 1) % 4];
    return { name: v.name, deg: angleAtVertexDeg(v, prev, next) };
  });
  const angleMap = Object.fromEntries(anglesByOrder.map((it) => [it.name, it.deg]));
  const oppPair1 = [anglesByOrder[0], anglesByOrder[2]];
  const oppPair2 = [anglesByOrder[1], anglesByOrder[3]];

  return {
    kind: 'opp',
    trapOABC: false,
    isCyclic: true,
    r,
    aDeg: byName.A,
    bDeg: byName.B,
    cDeg: byName.C,
    dDeg: byName.D,
    O,
    A: ptOnCircle(0, 0, r, byName.A),
    B: ptOnCircle(0, 0, r, byName.B),
    C: ptOnCircle(0, 0, r, byName.C),
    D: ptOnCircle(0, 0, r, byName.D),
    orderedPts: pts,
    angleA: angleMap.A,
    angleB: angleMap.B,
    angleC: angleMap.C,
    angleD: angleMap.D,
    oppPair1: {
      names: [oppPair1[0].name, oppPair1[1].name],
      a: oppPair1[0].deg,
      b: oppPair1[1].deg,
      sum: oppPair1[0].deg + oppPair1[1].deg,
    },
    oppPair2: {
      names: [oppPair2[0].name, oppPair2[1].name],
      a: oppPair2[0].deg,
      b: oppPair2[1].deg,
      sum: oppPair2[0].deg + oppPair2[1].deg,
    },
  };
}

export function solveCyclicExt({
  aDeg = 132,
  bDeg = 220,
  cDeg = 324,
  dDeg = 42,
  r = 5,
} = {}) {
  const A_deg = normDeg(aDeg);
  const ordered = [
    { name: 'A', sweep: 0 },
    { name: 'B', sweep: ccwSweepDeg(A_deg, bDeg) },
    { name: 'C', sweep: ccwSweepDeg(A_deg, cDeg) },
    { name: 'D', sweep: ccwSweepDeg(A_deg, dDeg) },
  ].sort((p, q) => p.sweep - q.sweep);

  // Enforce >= 16 deg separation on all 4 cyclic gaps including wrap-around
  const s = ordered.map((it) => it.sweep);
  for (let i = 1; i < 4; i++) {
    if (s[i] - s[i - 1] < 16) s[i] = s[i - 1] + 16;
  }
  if (s[3] > 344) {
    s[3] = 344;
    s[2] = Math.min(s[2], 328);
    s[1] = Math.min(s[1], 312);
  }
  for (let i = 0; i < 4; i++) {
    ordered[i].deg = normDeg(A_deg + s[i]);
  }
  const O = { x: 0, y: 0 };
  const A = ptOnCircle(0, 0, r, ordered[0].deg);
  const B = ptOnCircle(0, 0, r, ordered[1].deg);
  const C = ptOnCircle(0, 0, r, ordered[2].deg);
  const D = ptOnCircle(0, 0, r, ordered[3].deg);

  // Pick B-C as base chord and extend past C to E
  const bcVec = { x: C.x - B.x, y: C.y - B.y };
  const bcLen = Math.hypot(bcVec.x, bcVec.y) || 1;
  const extLen = Math.min(r * 0.72, 3.6);
  const E = { x: C.x + (bcVec.x / bcLen) * extLen, y: C.y + (bcVec.y / bcLen) * extLen };

  const intOppAngleBAD = angleAtVertexDeg(A, B, D);
  const intAdjBCD = angleAtVertexDeg(C, B, D);
  const extAngleDCE = angleAtVertexDeg(C, D, E);
  const errDeg = Math.abs(extAngleDCE - intOppAngleBAD);
  const vertexKeys = ordered.map((o) => o.name);
  const degByKey = Object.fromEntries(ordered.map((o) => [o.name, o.deg]));
  const [v0, v1, v2, v3] = vertexKeys;

  return {
    kind: 'ext',
    r,
    vertexKeys,
    degByKey,
    extName: `${v3}${v2}E`,
    oppName: `${v1}${v0}${v3}`,
    adjName: `${v1}${v2}${v3}`,
    aDeg: ordered[0].deg,
    bDeg: ordered[1].deg,
    cDeg: ordered[2].deg,
    dDeg: ordered[3].deg,
    O,
    A,
    B,
    C,
    D,
    E,
    intOppAngleBAD,
    intAdjBCD,
    extAngleDCE,
    errDeg,
  };
}

export function solveConcyclicTest({
  aDeg = 148,
  bDeg = 224,
  cDeg = 326,
  dx = 4.2,
  dy = 4.8,
  r = 5,
} = {}) {
  const O = { x: 0, y: 0 };
  const A_deg = normDeg(aDeg);
  const B_deg = clampAwayFrom(bDeg, [A_deg], 22);
  const C_deg = clampAwayFrom(cDeg, [A_deg, B_deg], 22);
  const A = ptOnCircle(0, 0, r, A_deg);
  const B = ptOnCircle(0, 0, r, B_deg);
  const C = ptOnCircle(0, 0, r, C_deg);

  const lim = r * 1.8;
  const cx = clamp(dx, -lim, lim);
  const cy = clamp(dy, -lim, lim);
  const D = { x: cx, y: cy };

  const distOD = dist(O, D);
  const radialErr = Math.abs(distOD - r);
  const tol = r * PRECISION_POLICY.concyclicTolRatio;

  // Determine whether D lies on same side of chord AC as B
  const ac = { x: C.x - A.x, y: C.y - A.y };
  const lenAC = dist(A, C) || 1;
  const sideB = cross2(ac, { x: B.x - A.x, y: B.y - A.y });
  const sideD = cross2(ac, { x: D.x - A.x, y: D.y - A.y });
  const perpDistAC = Math.abs(sideD) / lenAC;
  const isDegenerate = dist(D, A) < 0.35 || dist(D, C) < 0.35 || perpDistAC < 0.12;
  const sameSideAsB = sideB * sideD > 0;
  const isConcyclic = !isDegenerate && radialErr <= tol;

  const angleB = angleAtVertexDeg(B, A, C);
  const angleD = angleAtVertexDeg(D, A, C);
  const oppSum = angleB + angleD;
  const sameSideDiff = Math.abs(angleD - angleB);
  const testMode = isDegenerate ? 'degenerate' : (sameSideAsB ? 'same_segment' : 'opp_supp');
  const position = isDegenerate ? 'collinear' : (isConcyclic ? 'on' : distOD < r ? 'inside' : 'outside');

  // Exact snapped point on circle along ray OD
  const dAngle = distOD > 1e-6 ? angleFromOriginDeg(D) : 45;
  const snapD = ptOnCircle(0, 0, r, dAngle);

  return {
    kind: 'concyclic',
    r,
    aDeg: A_deg,
    bDeg: B_deg,
    cDeg: C_deg,
    dx: cx,
    dy: cy,
    O,
    A,
    B,
    C,
    D,
    snapD,
    dAngle,
    distOD,
    radialErr,
    concyclicTol: tol,
    isDegenerate,
    isConcyclic,
    position,
    testMode,
    angleB,
    angleD,
    oppSum,
    sameSideDiff,
  };
}

/* =====================================================================
 * Station 4 — Tangents & Alternate Segment Limit Proof
 * ===================================================================== */

export function solveTangentRadius({ pDeg = 0, r = 5 } = {}) {
  const P_deg = normDeg(pDeg);
  const O = { x: 0, y: 0 };
  const P = ptOnCircle(0, 0, r, P_deg);
  const rad = degToRad(P_deg);
  // CCW tangent unit vector (-sin, cos)
  const uTan = { x: -Math.sin(rad), y: Math.cos(rad) };
  const halfLen = r * 1.18;
  const T1 = { x: P.x - uTan.x * halfLen, y: P.y - uTan.y * halfLen };
  const T2 = { x: P.x + uTan.x * halfLen, y: P.y + uTan.y * halfLen };
  const angleOPT = angleAtVertexDeg(P, O, T2);
  // Normal line equation through P: cos(p)*x + sin(p)*y - r = 0
  return {
    kind: 'rad',
    r,
    pDeg: P_deg,
    O,
    P,
    uTan,
    T1,
    T2,
    angleOPT,
    isPerp: Math.abs(angleOPT - 90) < 1e-6,
  };
}

export function solveTangentKite({ kx = 9.435, ky = 0, r = 5 } = {}) {
  const O = { x: 0, y: 0 };
  const rawDist = Math.hypot(kx, ky);
  const minDist = 1.18 * r;
  const maxDist = 2.6 * r;
  let clamped = false;
  let d = rawDist;
  let dirRad = rawDist > PRECISION_POLICY.eps ? Math.atan2(ky, kx) : 0;
  if (d < minDist) {
    d = minDist;
    clamped = true;
  } else if (d > maxDist) {
    d = maxDist;
    clamped = true;
  }
  const K = { x: d * Math.cos(dirRad), y: d * Math.sin(dirRad) };
  const alpha = Math.acos(Math.max(-1, Math.min(1, r / d))); // rad between OK and OA
  const alphaDeg = radToDeg(alpha);
  const kDeg = normDeg(radToDeg(dirRad));
  const aDeg = normDeg(kDeg + alphaDeg);
  const bDeg = normDeg(kDeg - alphaDeg);
  const A = ptOnCircle(0, 0, r, aDeg);
  const B = ptOnCircle(0, 0, r, bDeg);

  const lenKA = dist(K, A);
  const lenKB = dist(K, B);
  const angleAOB = angleAtVertexDeg(O, A, B);
  const angleAKB = angleAtVertexDeg(K, A, B);
  const angleOAK = angleAtVertexDeg(A, O, K);
  const angleOBK = angleAtVertexDeg(B, O, K);

  return {
    kind: 'kite',
    r,
    O,
    A,
    B,
    K,
    kx: K.x,
    ky: K.y,
    kDeg,
    aDeg,
    bDeg,
    distOK: d,
    clamped,
    lenKA,
    lenKB,
    lenDiff: Math.abs(lenKA - lenKB),
    angleAOB,
    angleAKB,
    sumOK: angleAOB + angleAKB,
    angleOAK,
    angleOBK,
  };
}

export function solveAltSegment({
  pDeg = 270,
  qDeg = 38,
  rDeg = 148,
  side = 'right',
  limitT = 1,
  r = 5,
} = {}) {
  const O = { x: 0, y: 0 };
  const P_deg = normDeg(pDeg);
  const Q_deg = clampAwayFrom(qDeg, [P_deg], 22);
  const R_deg = clampAwayFrom(rDeg, [P_deg, Q_deg], 22);
  const t = clamp(limitT, 0, 1);

  const P = ptOnCircle(0, 0, r, P_deg);
  const Q = ptOnCircle(0, 0, r, Q_deg);
  const R = ptOnCircle(0, 0, r, R_deg);

  const rad = degToRad(P_deg);
  // uTanCCW points right when pDeg = 270 (bottom)
  const uTanCCW = { x: -Math.sin(rad), y: Math.cos(rad) };
  const uTanCW = { x: -uTanCCW.x, y: -uTanCCW.y };
  const tanLen = r * 1.25;
  const T_L = { x: P.x + uTanCW.x * tanLen, y: P.y + uTanCW.y * tanLen };
  const T_R = { x: P.x + uTanCCW.x * tanLen, y: P.y + uTanCCW.y * tanLen };

  // Orientation-adaptive alternate segment pairing:
  // If P -> Q -> R is CCW, chord PQ faces R across the CCW tangent (T_R) and chord PR faces Q across T_L.
  // If P -> R -> Q is CCW (e.g. Q dragged past R), the tangent sides swap automatically!
  const isCCW_PQR = ccwSweepDeg(P_deg, Q_deg) < ccwSweepDeg(P_deg, R_deg);

  // Chord PQ pair (side === 'right' -> chord PQ vs ∠PRQ)
  const tanSidePQ = isCCW_PQR ? 'right' : 'left';
  const tanRayPQ = isCCW_PQR ? T_R : T_L;
  const tanChordRight = angleAtVertexDeg(P, tanRayPQ, Q);
  const altAngleRight = angleAtVertexDeg(R, P, Q);

  // Chord PR pair (side === 'left' -> chord PR vs ∠PQR)
  const tanSidePR = isCCW_PQR ? 'left' : 'right';
  const tanRayPR = isCCW_PQR ? T_L : T_R;
  const tanChordLeft = angleAtVertexDeg(P, tanRayPR, R);
  const altAngleLeft = angleAtVertexDeg(Q, P, R);

  const effSide = side === 'left' ? 'left' : 'right';
  const activeTanSide = effSide === 'right' ? tanSidePQ : tanSidePR;
  const tanChordDeg = effSide === 'right' ? tanChordRight : tanChordLeft;
  const altInscribedDeg = effSide === 'right' ? altAngleRight : altAngleLeft;

  // Limit Proof for chord PQ vs ∠PRQ:
  // Slide S along the open arc RP (excluding Q) toward P so SPQR (or SQPR) stays a simple cyclic quad!
  const arcSpan = isCCW_PQR ? ccwSweepDeg(R_deg, P_deg) : ccwSweepDeg(P_deg, R_deg);
  const sMaxOffset = Math.min(54, arcSpan * 0.48);
  const sDeg = isCCW_PQR
    ? normDeg(P_deg - (1 - t) * sMaxOffset)
    : normDeg(P_deg + (1 - t) * sMaxOffset);
  const isAtLimit = t >= 0.999;
  const S = isAtLimit ? P : ptOnCircle(0, 0, r, sDeg);

  let uSec = isCCW_PQR ? uTanCCW : uTanCW;
  if (!isAtLimit) {
    const sp = { x: P.x - S.x, y: P.y - S.y };
    const m = Math.hypot(sp.x, sp.y) || 1;
    uSec = { x: sp.x / m, y: sp.y / m };
  }
  const E = { x: P.x + uSec.x * r * 1.12, y: P.y + uSec.y * r * 1.12 };
  const S_back = isAtLimit
    ? (isCCW_PQR ? T_L : T_R)
    : { x: S.x - uSec.x * r * 0.35, y: S.y - uSec.y * r * 0.35 };

  const secantExtDeg = isAtLimit ? tanChordRight : angleAtVertexDeg(P, E, Q);
  const oppCyclicDeg = isAtLimit ? altAngleRight : angleAtVertexDeg(R, S, Q);
  const limitErrDeg = Math.abs(secantExtDeg - oppCyclicDeg);

  return {
    kind: 'alt',
    r,
    side: effSide,
    isCCW_PQR,
    activeTanSide,
    limitT: t,
    isAtLimit,
    pDeg: P_deg,
    qDeg: Q_deg,
    rDeg: R_deg,
    sDeg,
    O,
    P,
    Q,
    R,
    S,
    S_back,
    E,
    T_L,
    T_R,
    uTanCCW,
    uTanCW,
    uSec,
    tanChordRight,
    altAngleRight,
    tanChordLeft,
    altAngleLeft,
    tanChordDeg,
    altInscribedDeg,
    theoremErrDeg: Math.abs(tanChordDeg - altInscribedDeg),
    secantExtDeg,
    oppCyclicDeg,
    limitErrDeg,
  };
}
