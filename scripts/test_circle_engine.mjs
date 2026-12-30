/**
 * Layer 1 Unit & Boundary Tests for src/circleEngine.js (CIR-001 .. CIR-046)
 * Run: node scripts/test_circle_engine.mjs
 */

import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const eng = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'circleEngine.js')).href);

const tests = [];
const t = (id, name, fn) => tests.push({ id, name, fn });
const approx = (actual, expected, tol = 1e-5, msg = '') => {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`
  );
};

// Primitives & Precision Policy
t('CIR-001', 'PRECISION_POLICY exported and immutable', () => {
  assert.equal(eng.PRECISION_POLICY.internal, 'IEEE-754');
  assert.equal(Object.isFrozen(eng.PRECISION_POLICY), true);
});
t('CIR-002', 'normDeg wraps negative and >=360 angles', () => {
  approx(eng.normDeg(-30), 330);
  approx(eng.normDeg(725), 5);
  approx(eng.normDeg(0), 0);
});
t('CIR-003', 'ptOnCircle preserves exact radius r', () => {
  for (const d of [0, 37, 148, 270, 359]) {
    const p = eng.ptOnCircle(0, 0, 5, d);
    approx(eng.dist({ x: 0, y: 0 }, p), 5, 1e-9);
  }
});
t('CIR-004', 'angleAtVertexDeg returns 90° for perpendicular vectors', () => {
  approx(eng.angleAtVertexDeg({ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 0, y: 4 }), 90);
});
t('CIR-005', 'circumcircleFrom3Pts recovers exact circle', () => {
  const cc = eng.circumcircleFrom3Pts(
    eng.ptOnCircle(2, -1, 5, 10),
    eng.ptOnCircle(2, -1, 5, 130),
    eng.ptOnCircle(2, -1, 5, 250)
  );
  assert.equal(cc.valid, true);
  approx(cc.O.x, 2, 1e-6);
  approx(cc.O.y, -1, 1e-6);
  approx(cc.R, 5, 1e-6);
});
t('CIR-006', 'circumcircleFrom3Pts guards collinear points', () => {
  const cc = eng.circumcircleFrom3Pts({ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 4, y: 4 });
  assert.equal(cc.valid, false);
  assert.equal(cc.R, Infinity);
});
t('CIR-007', 'formatAngle removes trailing .0 cleanly', () => {
  assert.equal(eng.formatAngle(90.0, 1), '90°');
  assert.equal(eng.formatAngle(64.5, 1), '64.5°');
  assert.equal(eng.formatAngle(NaN), '—');
});

// Station 1 — Chords & Centre
t('CIR-008', 'solveChordPerp through centre bisects chord at 90°', () => {
  const res = eng.solveChordPerp({ chordA: 208, chordB: 332, offCentre: false });
  assert.equal(res.isThroughCentre, true);
  assert.equal(res.isPerp, true);
  assert.equal(res.isBisected, true);
  approx(res.distAM, res.distMB, 1e-9);
  approx(res.distAF, res.distFB, 1e-9);
  approx(res.angleAtM, 90, 1e-6);
});
t('CIR-009', 'solveChordPerp satisfies Pythagoras r^2 = d^2 + (AB/2)^2', () => {
  for (const [a, b] of [[200, 340], [10, 140], [90, 200]]) {
    const res = eng.solveChordPerp({ chordA: a, chordB: b, r: 5 });
    approx(res.pythLHS, res.pythRHS, 1e-9);
  }
});
t('CIR-010', 'solveChordPerp off-centre fails to bisect chord', () => {
  const res = eng.solveChordPerp({ chordA: 200, chordB: 340, offCentre: true, refX: 2.2, refY: 0.5 });
  assert.equal(res.isThroughCentre, false);
  assert.equal(res.isBisected, false);
  assert.ok(Math.abs(res.distAF - res.distFB) > 1.5);
});
t('CIR-011', 'solveChordPerp guards tiny chord endpoints', () => {
  const res = eng.solveChordPerp({ chordA: 100, chordB: 101, r: 5 });
  assert.ok(res.chordLen >= 0.4 * 5);
});
t('CIR-012', 'solveEqualChords lockEqual guarantees exact equal lengths & distances', () => {
  const res = eng.solveEqualChords({ chordA: 205, chordB: 305, chordC: 35, lockEqual: true });
  assert.equal(res.chordsEqual, true);
  assert.equal(res.equidistant, true);
  approx(res.lenAB, res.lenCD, 1e-9);
  approx(res.d1, res.d2, 1e-9);
});
t('CIR-013', 'solveEqualChords unequal span detects unequal distance from O', () => {
  const res = eng.solveEqualChords({ chordA: 205, chordB: 305, chordC: 35, spanDeg: 150, lockEqual: false });
  assert.equal(res.chordsEqual, false);
  assert.equal(res.equidistant, false);
  assert.ok(res.lenCD > res.lenAB);
  assert.ok(res.d2 < res.d1);
});
t('CIR-013b', 'solveTwoPerpBisectors unequal chords intersect at exact centre O(0,0)', () => {
  const res = eng.solveTwoPerpBisectors({ chordA: 142, chordB: 208, chordC: 290, chordD: 48, r: 5 });
  assert.equal(res.chordsEqual, false);
  assert.equal(res.isParallel, false);
  assert.equal(res.isUniqueCentre, true);
  assert.ok(res.centreErr < 1e-9, `centreErr=${res.centreErr}`);
  approx(res.intersection.x, 0, 1e-9);
  approx(res.intersection.y, 0, 1e-9);
});
t('CIR-013c', 'solveTwoPerpBisectors 3-point mode P, Q, R locates exact centre O(0,0)', () => {
  const res = eng.solveTwoPerpBisectors({ chordA: 142, chordB: 208, chordD: 48, threePtMode: true, r: 5 });
  assert.equal(res.threePtMode, true);
  assert.equal(res.isParallel, false);
  assert.ok(res.lenAB !== res.lenCD);
  assert.ok(res.centreErr < 1e-9, `centreErr=${res.centreErr}`);
  approx(res.A.x, res.C.x, 1e-9);
  approx(res.A.y, res.C.y, 1e-9);
});
t('CIR-013d', 'solveTwoPerpBisectors flags parallel chords as degenerate', () => {
  const res = eng.solveTwoPerpBisectors({ chordA: 145, chordB: 35, chordC: 215, chordD: 325, r: 5 });
  assert.equal(res.isParallel, true);
  assert.equal(res.isUniqueCentre, false);
  assert.equal(res.intersection, null);
});
t('CIR-013e', 'solveTwoPerpBisectors guards tiny chord endpoint separation', () => {
  const res = eng.solveTwoPerpBisectors({ chordA: 100, chordB: 101, chordC: 220, chordD: 221, r: 5 });
  assert.ok(res.lenAB >= 0.4 * 5);
  assert.ok(res.lenCD >= 0.4 * 5);
});

// Station 2 — Centre Angle, Semicircle & Same Segment
t('CIR-014', 'solveCentreAngle arrow baseline 110° = 2 × 55°', () => {
  const res = eng.solveCentreAngle({ aDeg: 215, bDeg: 325, cDeg: 102 });
  approx(res.centralDeg, 110, 1e-6);
  approx(res.inscribedDeg, 55, 1e-6);
  assert.equal(res.shapeKind, 'arrow');
  assert.equal(res.isReflex, false);
});
t('CIR-015', 'solveCentreAngle overlap shape preserves 2:1 exactly', () => {
  const res = eng.solveCentreAngle({ aDeg: 215, bDeg: 325, cDeg: 18 });
  assert.equal(res.shapeKind, 'overlap');
  approx(res.centralDeg, 2 * res.inscribedDeg, 1e-6);
});
t('CIR-016', 'solveCentreAngle reflex > 180° preserves 2:1 (250° = 2 × 125°)', () => {
  const res = eng.solveCentreAngle({ aDeg: 215, bDeg: 325, cDeg: 270 });
  assert.equal(res.shapeKind, 'reflex');
  assert.equal(res.isReflex, true);
  approx(res.centralDeg, 250, 1e-6);
  approx(res.inscribedDeg, 125, 1e-6);
  approx(res.identityErr, 0, 1e-6);
});
t('CIR-017', 'solveCentreAngle semicircle boundary 180° = 2 × 90°', () => {
  const res = eng.solveCentreAngle({ aDeg: 180, bDeg: 0, cDeg: 112 });
  assert.equal(res.shapeKind, 'semicircle');
  approx(res.centralDeg, 180, 1e-6);
  approx(res.inscribedDeg, 90, 1e-6);
});
t('CIR-018', 'solveCentreAngle clamps C away from A and B', () => {
  const res = eng.solveCentreAngle({ aDeg: 215, bDeg: 325, cDeg: 215.5 });
  assert.ok(Math.abs(eng.signedAngleDiffDeg(res.cDeg, res.aDeg)) >= 7.99);
});
t('CIR-019', 'solveSemicircle exact 90° across rotated diameters & C positions', () => {
  for (const [d, c] of [[180, 118], [180, 35], [140, 290], [220, 40]]) {
    const res = eng.solveSemicircle({ diamDeg: d, cDeg: c });
    approx(res.angleC, 90, 1e-6);
    approx(res.sumCheck, 180, 1e-6);
    assert.deepEqual(res.excludedEndpoints, ['A', 'B']);
  }
});
t('CIR-020', 'solveSameSegment locks ∠C === ∠D on same arc', () => {
  const res = eng.solveSameSegment({ aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 52 });
  assert.equal(res.sameArc, true);
  approx(res.angleC, 52, 1e-6);
  approx(res.angleD, 52, 1e-6);
  approx(res.diffDeg, 0, 1e-6);
});
t('CIR-021', 'solveSameSegment flags opposite arc as cyclic sum 180° instead of equal', () => {
  const res = eng.solveSameSegment({ aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 270 });
  assert.equal(res.sameArc, false);
  approx(res.sumDeg, 180, 1e-6);
  assert.ok(Math.abs(res.angleC - res.angleD) > 10);
});

// Station 3 — Cyclic Quad & Concyclic Converse
t('CIR-022', 'solveCyclicQuad opposite angles sum strictly to 180°', () => {
  const res = eng.solveCyclicQuad({ aDeg: 148, bDeg: 222, cDeg: 322, dDeg: 52 });
  assert.equal(res.isCyclic, true);
  approx(res.oppPair1.sum, 180, 1e-6);
  approx(res.oppPair2.sum, 180, 1e-6);
  approx(res.angleA, 95, 1e-6);
  approx(res.angleC, 85, 1e-6);
});
t('CIR-023', 'solveCyclicQuad OABC trap reports isCyclic=false and ∠B=70°, ∠AOC=140°', () => {
  const res = eng.solveCyclicQuad({ aDeg: 205, bDeg: 75, cDeg: 345, trapOABC: true });
  assert.equal(res.isCyclic, false);
  assert.equal(res.trapOABC, true);
  approx(res.angleB, 70, 1e-6);
  approx(res.interiorAOC, 140, 1e-6);
  approx(res.reflexAOC, 220, 1e-6);
  approx(res.sumOB, 210, 1e-6);
  assert.ok(Math.abs(res.sumOB - 180) > 25);
});
t('CIR-024', 'solveCyclicQuad OABC coincidence when ∠B=60° still reports isCyclic=false', () => {
  const res = eng.solveCyclicQuad({ aDeg: 210, bDeg: 90, cDeg: 330, trapOABC: true });
  assert.equal(res.isCyclic, false);
  assert.equal(res.isCoincident180, true);
  approx(res.angleB, 60, 1e-6);
  approx(res.interiorAOC, 120, 1e-6);
});
t('CIR-025', 'solveCyclicExt exact exterior angle === interior opposite angle', () => {
  for (const [a, b, c, d] of [[132, 220, 324, 42], [110, 200, 310, 25], [148, 222, 322, 52]]) {
    const res = eng.solveCyclicExt({ aDeg: a, bDeg: b, cDeg: c, dDeg: d });
    approx(res.errDeg, 0, 1e-6);
    approx(res.extAngleDCE + res.intAdjBCD, 180, 1e-6);
  }
});
t('CIR-026', 'solveConcyclicTest detects point ON circle', () => {
  const pOn = eng.ptOnCircle(0, 0, 5, 48);
  const res = eng.solveConcyclicTest({ aDeg: 148, bDeg: 224, cDeg: 326, dx: pOn.x, dy: pOn.y, r: 5 });
  assert.equal(res.isConcyclic, true);
  assert.equal(res.position, 'on');
  assert.equal(res.testMode, 'opp_supp');
  approx(res.oppSum, 180, 1e-5);
});
t('CIR-027', 'solveConcyclicTest detects point OUTSIDE circle (opp sum < 180°)', () => {
  const pOut = eng.ptOnCircle(0, 0, 8, 52);
  const res = eng.solveConcyclicTest({ aDeg: 148, bDeg: 224, cDeg: 326, dx: pOut.x, dy: pOut.y, r: 5 });
  assert.equal(res.isConcyclic, false);
  assert.equal(res.position, 'outside');
  assert.ok(res.oppSum < 180);
});
t('CIR-028', 'solveConcyclicTest detects point INSIDE circle (opp sum > 180°)', () => {
  const pIn = eng.ptOnCircle(0, 0, 3.0, 52);
  const res = eng.solveConcyclicTest({ aDeg: 148, bDeg: 224, cDeg: 326, dx: pIn.x, dy: pIn.y, r: 5 });
  assert.equal(res.isConcyclic, false);
  assert.equal(res.position, 'inside');
  assert.ok(res.oppSum > 180);
});
t('CIR-029', 'solveConcyclicTest same-side point triggers same_segment converse', () => {
  const pOn = eng.ptOnCircle(0, 0, 5, 280);
  const res = eng.solveConcyclicTest({ aDeg: 148, bDeg: 224, cDeg: 326, dx: pOn.x, dy: pOn.y, r: 5 });
  assert.equal(res.isConcyclic, true);
  assert.equal(res.testMode, 'same_segment');
  approx(res.sameSideDiff, 0, 1e-5);
});

// Station 4 — Tangents & Alternate Segment
t('CIR-030', 'solveTangentRadius exact 90° around entire circle', () => {
  for (const p of [0, 37, 90, 180, 270, 323]) {
    const res = eng.solveTangentRadius({ pDeg: p, r: 5 });
    assert.equal(res.isPerp, true);
    approx(res.angleOPT, 90, 1e-6);
  }
});
t('CIR-031', 'solveTangentKite matches Frame 03 (∠O=116°, ∠K=64°)', () => {
  const kx = 5 / Math.cos(eng.degToRad(58));
  const res = eng.solveTangentKite({ kx, ky: 0, r: 5 });
  assert.equal(res.clamped, false);
  approx(res.angleAOB, 116, 1e-5);
  approx(res.angleAKB, 64, 1e-5);
  approx(res.sumOK, 180, 1e-6);
  approx(res.lenKA, res.lenKB, 1e-9);
  approx(res.angleOAK, 90, 1e-6);
  approx(res.angleOBK, 90, 1e-6);
});
t('CIR-032', 'solveTangentKite clamps K dragged inside or too close to circle', () => {
  const res = eng.solveTangentKite({ kx: 2.0, ky: 1.0, r: 5 });
  assert.equal(res.clamped, true);
  assert.ok(res.distOK >= 1.18 * 5 - 1e-9);
  approx(res.lenKA, res.lenKB, 1e-9);
});
t('CIR-033', 'solveAltSegment right side matches Frame 04 (64° === 64°)', () => {
  const res = eng.solveAltSegment({ pDeg: 270, qDeg: 38, rDeg: 148, side: 'right', limitT: 1 });
  approx(res.tanChordDeg, 64, 1e-6);
  approx(res.altInscribedDeg, 64, 1e-6);
  approx(res.theoremErrDeg, 0, 1e-6);
});
t('CIR-034', 'solveAltSegment left side matches ∠PQR (61° === 61°)', () => {
  const res = eng.solveAltSegment({ pDeg: 270, qDeg: 38, rDeg: 148, side: 'left', limitT: 1 });
  approx(res.tanChordDeg, 61, 1e-6);
  approx(res.altInscribedDeg, 61, 1e-6);
  approx(res.theoremErrDeg, 0, 1e-6);
});
t('CIR-035', 'solveAltSegment holds invariance as R glides along arc', () => {
  for (const rd of [80, 112, 148, 190, 225]) {
    const res = eng.solveAltSegment({ pDeg: 270, qDeg: 38, rDeg: rd, side: 'right', limitT: 1 });
    approx(res.tanChordDeg, 64, 1e-6);
    approx(res.altInscribedDeg, 64, 1e-6);
  }
});
t('CIR-036', 'solveAltSegment limit proof holds ∠EPQ === ∠SRQ for every t in [0, 1]', () => {
  for (const lt of [0, 0.25, 0.5, 0.75, 0.92, 0.99, 1.0]) {
    const res = eng.solveAltSegment({ pDeg: 270, qDeg: 38, rDeg: 148, side: 'right', limitT: lt });
    approx(res.secantExtDeg, res.oppCyclicDeg, 1e-5, `limitT=${lt}`);
    approx(res.limitErrDeg, 0, 1e-5, `limitT=${lt}`);
  }
  const r1 = eng.solveAltSegment({ pDeg: 270, qDeg: 38, rDeg: 148, side: 'right', limitT: 1.0 });
  approx(r1.secantExtDeg, 64, 1e-5);
  assert.equal(r1.isAtLimit, true);
});
t('CIR-037', 'solveAltSegment works cleanly under arbitrary rotation pDeg=45', () => {
  const res = eng.solveAltSegment({ pDeg: 45, qDeg: 170, rDeg: 280, side: 'right', limitT: 0.4 });
  approx(res.theoremErrDeg, 0, 1e-5);
  approx(res.limitErrDeg, 0, 1e-5);
});
t('CIR-038', 'All solvers return strictly finite numbers with zero NaN', () => {
  const samples = [
    eng.solveChordPerp(),
    eng.solveEqualChords(),
    eng.solveCentreAngle(),
    eng.solveSemicircle(),
    eng.solveSameSegment(),
    eng.solveCyclicQuad({ trapOABC: false }),
    eng.solveCyclicQuad({ trapOABC: true }),
    eng.solveCyclicExt(),
    eng.solveConcyclicTest(),
    eng.solveTangentRadius(),
    eng.solveTangentKite(),
    eng.solveAltSegment({ limitT: 0.5 }),
  ];
  const json = JSON.stringify(samples);
  assert.ok(!json.includes('NaN') && !json.includes('null'), 'Found NaN/null in solver output');
});

// Verify zero DOM globals referenced in circleEngine.js
t('CIR-039', 'solveTangentKite arbitrary diagonal position preserves orthogonality', () => {
  const res = eng.solveTangentKite({ kx: -6, ky: 8, r: 5 });
  approx(res.distOK, 10, 1e-6);
  approx(res.lenKA, Math.sqrt(75), 1e-6);
  approx(res.lenKB, Math.sqrt(75), 1e-6);
  approx(res.angleAOB, 120, 1e-5);
  approx(res.angleAKB, 60, 1e-5);
});
t('CIR-040', 'solveConcyclicTest handles origin D(0,0) safely without NaN (near-diameter & interior)', () => {
  // Default chord (148°, 326°) spans 178°, so origin lies ~0.087 units from line AC -> collinear guard fires cleanly
  const resNear = eng.solveConcyclicTest({ dx: 0, dy: 0, r: 5 });
  assert.equal(resNear.isConcyclic, false);
  assert.equal(resNear.isDegenerate, true);
  assert.equal(resNear.position, 'collinear');
  assert.ok(Number.isFinite(resNear.oppSum));
  // Clearly non-diameter chord (120°, 330°) places origin strictly inside
  const resIn = eng.solveConcyclicTest({ aDeg: 120, bDeg: 220, cDeg: 330, dx: 0, dy: 0, r: 5 });
  assert.equal(resIn.isConcyclic, false);
  assert.equal(resIn.isDegenerate, false);
  assert.equal(resIn.position, 'inside');
  assert.ok(Number.isFinite(resIn.oppSum));
});
t('CIR-041', 'solveCentreAngle full 360 sweep invariance', () => {
  for (let c = 0; c < 360; c += 15) {
    const res = eng.solveCentreAngle({ aDeg: 215, bDeg: 325, cDeg: c });
    approx(res.centralDeg, 2 * res.inscribedDeg, 1e-5, `c=${c}`);
  }
});
t('CIR-042', 'solveSameSegment arcRatioToCircle matches arcABDeg/360', () => {
  const res = eng.solveSameSegment({ aDeg: 200, bDeg: 320, cDeg: 90, dDeg: 40 });
  approx(res.arcRatioToCircle, 120 / 360, 1e-6);
  approx(res.angleC, 60, 1e-6);
  approx(res.angleD, 60, 1e-6);
});
t('CIR-043', 'solveCyclicExt anchors CCW order at A preserving vertexKeys A,B,C,D', () => {
  const res = eng.solveCyclicExt({ aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 42 });
  assert.deepEqual(res.vertexKeys, ['A', 'B', 'C', 'D']);
  approx(res.aDeg, 132, 1e-6);
  approx(res.dDeg, 42, 1e-6);
  approx(res.errDeg, 0, 1e-6);
});
t('CIR-044', 'solveCyclicExt moving dDeg moves vertex D without relabeling A', () => {
  const base = eng.solveCyclicExt({ aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 42 });
  const moved = eng.solveCyclicExt({ aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 78 });
  approx(moved.aDeg, base.aDeg, 1e-6);
  approx(moved.dDeg, 78, 1e-6);
  assert.deepEqual(moved.vertexKeys, ['A', 'B', 'C', 'D']);
  approx(moved.errDeg, 0, 1e-6);
});
t('CIR-045', 'solveCyclicExt and solveCyclicQuad enforce wrap-around gap near 0/360', () => {
  const ext = eng.solveCyclicExt({ aDeg: 350, bDeg: 355, cDeg: 358, dDeg: 345 });
  approx(ext.errDeg, 0, 1e-6);
  const gapEA = Math.min(
    eng.ccwSweepDeg(ext.dDeg, ext.aDeg),
    eng.ccwSweepDeg(ext.aDeg, ext.dDeg)
  );
  assert.ok(gapEA >= 15.9, `expected ext wrap gap >= 16, got ${gapEA}`);
  const quad = eng.solveCyclicQuad({ aDeg: 355, bDeg: 359, cDeg: 2, dDeg: 350, trapOABC: false });
  approx(quad.oppPair1.sum, 180, 1e-6);
  approx(quad.oppPair2.sum, 180, 1e-6);
});

// Full-Domain Parameter Sweeps & Display-Formula Consistency Gates (CIR-046 .. CIR-055)
t('CIR-046', 'clampAwayFrom full-circle sweep guarantees zero minSep violations', () => {
  for (let p = 0; p < 360; p += 30) {
    for (let q = 0; q < 360; q += 6) {
      const Q = eng.clampAwayFrom(q, [p], 22);
      for (let r = 0; r < 360; r += 6) {
        const R = eng.clampAwayFrom(r, [p, Q], 22);
        const dPQ = Math.abs(eng.signedAngleDiffDeg(p, Q));
        const dPR = Math.abs(eng.signedAngleDiffDeg(p, R));
        const dQR = Math.abs(eng.signedAngleDiffDeg(Q, R));
        assert.ok(dPQ >= 21.999 && dPR >= 21.999 && dQR >= 21.999,
          `clampAwayFrom failed p=${p} q=${q} r=${r} -> Q=${Q} R=${R} gaps=(${dPQ},${dPR},${dQR})`);
      }
    }
  }
});

t('CIR-047', 'solveAltSegment full 360x360 sweep + user repro (188.4° vs 148°)', () => {
  const repro = eng.solveAltSegment({ pDeg: 270, qDeg: 188.4, rDeg: 148, side: 'right', limitT: 1 });
  approx(repro.tanChordDeg, repro.altInscribedDeg, 1e-6, 'user repro');
  approx(repro.theoremErrDeg, 0, 1e-6, 'user repro err');
  assert.equal(repro.isCCW_PQR, false);
  assert.equal(repro.activeTanSide, 'left');
  approx(repro.tanChordDeg, 40.8, 1e-5, 'user repro value');
  for (const side of ['right', 'left']) {
    for (let q = 0; q < 360; q += 15) {
      for (let rd = 0; rd < 360; rd += 15) {
        const res = eng.solveAltSegment({ pDeg: 270, qDeg: q, rDeg: rd, side, limitT: 1 });
        assert.ok(res.theoremErrDeg < 1e-6, `alt ${side} q=${q} r=${rd} err=${res.theoremErrDeg}`);
      }
    }
  }
});

t('CIR-048', 'solveAltSegment limit proof holds for BOTH cyclic orders across t in [0,1]', () => {
  for (const [q, rd] of [[38, 148], [188.4, 148], [210, 60], [320, 120]]) {
    for (const lt of [0, 0.25, 0.5, 0.75, 0.99, 1]) {
      const res = eng.solveAltSegment({ pDeg: 270, qDeg: q, rDeg: rd, side: 'right', limitT: lt });
      assert.ok(res.limitErrDeg < 1e-5, `alt limit q=${q} r=${rd} t=${lt} err=${res.limitErrDeg}`);
    }
  }
  for (let q = 0; q < 360; q += 30) {
    for (let rd = 0; rd < 360; rd += 30) {
      for (const lt of [0, 0.5, 1]) {
        const res = eng.solveAltSegment({ pDeg: 270, qDeg: q, rDeg: rd, side: 'right', limitT: lt });
        assert.ok(res.limitErrDeg < 1e-5, `alt sweep limit q=${q} r=${rd} t=${lt} err=${res.limitErrDeg}`);
      }
    }
  }
});

t('CIR-049', 'solveEqualChords full sweep guarantees chordsEqual===equidistant & 2dp display parity', () => {
  for (let a = 0; a < 360; a += 20) {
    for (let b = 0; b < 360; b += 40) {
      for (let sp = 30; sp <= 180; sp += 15) {
        const r = eng.solveEqualChords({ chordA: a, chordB: b, chordC: 35, spanDeg: sp, lockEqual: false });
        assert.equal(r.chordsEqual, r.equidistant, `tol mismatch a=${a} b=${b} sp=${sp}`);
        if (r.chordsEqual) {
          assert.equal(eng.formatNum(r.lenAB), eng.formatNum(r.lenCD), `chordsEqual len mismatch a=${a} b=${b} sp=${sp}`);
          assert.equal(eng.formatNum(r.d1), eng.formatNum(r.d2), `chordsEqual d mismatch a=${a} b=${b} sp=${sp}`);
        }
      }
    }
  }
  const diam = eng.solveEqualChords({ chordA: 180, chordB: 0, chordC: 45, lockEqual: true });
  approx(diam.abArc, 180, 1e-6);
  approx(diam.lenAB, 10, 1e-6);
  approx(diam.lenCD, 10, 1e-6);
});

t('CIR-050', 'solveChordPerp offCentre sweep checks strict isBisected, extension foot & diameter', () => {
  const near = eng.solveChordPerp({ chordA: 208, chordB: 332, offCentre: true, refX: -0.1, refY: 0.6 });
  assert.equal(near.isBisected, false);
  const exact = eng.solveChordPerp({ chordA: 208, chordB: 332, offCentre: true, refX: 0, refY: 0.6 });
  assert.equal(exact.isBisected, true);
  assert.equal(exact.isThroughCentre, false);
  const extFoot = eng.solveChordPerp({ chordA: 0, chordB: 30, offCentre: true, refX: 0, refY: 2 });
  assert.equal(extFoot.footOnSegment, false);
  const diam = eng.solveChordPerp({ chordA: 180, chordB: 0, offCentre: false });
  assert.ok(Number.isFinite(diam.angleAtM) && diam.angleAtM === 90);
});

t('CIR-051', 'solveConcyclicTest enforces strict 0.001 tolerance and collinear degenerate guard', () => {
  for (const dist of [4.65, 4.8, 5.2, 5.35]) {
    const res = eng.solveConcyclicTest({ aDeg: 148, bDeg: 224, cDeg: 326, dx: dist * Math.cos(0.8), dy: dist * Math.sin(0.8), r: 5 });
    assert.equal(res.isConcyclic, false, `dist=${dist} must NOT be concyclic`);
  }
  const A = eng.ptOnCircle(0, 0, 5, 148);
  const C = eng.ptOnCircle(0, 0, 5, 326);
  const midAC = { x: (A.x + C.x) / 2, y: (A.y + C.y) / 2 };
  const degRes = eng.solveConcyclicTest({ aDeg: 148, bDeg: 224, cDeg: 326, dx: midAC.x, dy: midAC.y, r: 5 });
  assert.equal(degRes.isDegenerate, true);
  assert.equal(degRes.isConcyclic, false);
  const snapped = eng.solveConcyclicTest({ aDeg: 148, bDeg: 224, cDeg: 326, dx: degRes.snapD.x, dy: degRes.snapD.y, r: 5 });
  if (!snapped.isDegenerate) {
    assert.equal(snapped.isConcyclic, true);
    if (snapped.testMode === 'opp_supp') assert.equal(eng.formatAngle(snapped.oppSum), '180°');
    else assert.equal(eng.formatAngle(snapped.sameSideDiff), '0°');
  }
});

t('CIR-052', 'solveCyclicQuad trapOABC full sweep matches 2*angleB and strict 180 coincidence', () => {
  for (let a = 0; a < 360; a += 30) {
    for (let b = 0; b < 360; b += 30) {
      const rt = eng.solveCyclicQuad({ aDeg: a, bDeg: b, cDeg: 345, trapOABC: true });
      const targetCentral = rt.subtSweep > 180 ? rt.reflexAOC : rt.interiorAOC;
      approx(targetCentral, 2 * rt.angleB, 1e-5, `a=${a} b=${b}`);
      if (rt.isCoincident180) {
        assert.equal(eng.formatAngle(rt.sumOB), '180°', `a=${a} b=${b} sumOB=${rt.sumOB}`);
      }
    }
  }
});

t('CIR-053', 'solveCentreAngle full sweep + 0.2° snap exact 1dp 2:1 parity', () => {
  const semiNear = eng.solveCentreAngle({ aDeg: 180, bDeg: 1, cDeg: 90 });
  assert.equal(semiNear.shapeKind, 'reflex');
  assert.equal(semiNear.isReflex, true);
  for (let a = 0; a < 360; a += 18) {
    for (let c = 0; c < 360; c += 24) {
      const aSnap = Math.round((a + 0.4) * 5) / 5;
      const r = eng.solveCentreAngle({ aDeg: aSnap, bDeg: 325, cDeg: c });
      approx(r.centralDeg, 2 * r.inscribedDeg, 1e-5);
      if (r.shapeKind === 'semicircle') assert.equal(eng.formatAngle(r.centralDeg), '180°');
      if (r.centralDeg > 180.05) assert.equal(r.isReflex, true);
      const fc = parseFloat(eng.formatAngle(r.centralDeg));
      const fi = parseFloat(eng.formatAngle(r.inscribedDeg));
      approx(fc, 2 * fi, 0.051, `snap 1dp a=${aSnap} c=${c}`);
    }
  }
});

t('CIR-054', 'solveCyclicExt dynamic vertexKeys/names stay consistent across crossings', () => {
  for (let a = 0; a < 360; a += 30) {
    for (let d = 0; d < 360; d += 15) {
      const r = eng.solveCyclicExt({ aDeg: a, bDeg: 220, cDeg: 324, dDeg: d });
      approx(r.errDeg, 0, 1e-6);
      assert.equal(r.extName, `${r.vertexKeys[3]}${r.vertexKeys[2]}E`);
      assert.equal(r.oppName, `${r.vertexKeys[1]}${r.vertexKeys[0]}${r.vertexKeys[3]}`);
      assert.equal(r.adjName, `${r.vertexKeys[1]}${r.vertexKeys[2]}${r.vertexKeys[3]}`);
    }
  }
});

t('CIR-055', 'sameSegment, semicircle, tangentRadius & tangentKite full-domain sweep', () => {
  for (let d = 0; d < 360; d += 30) {
    const semi = eng.solveSemicircle({ diamDeg: d, cDeg: d + 60 });
    approx(semi.angleC, 90, 1e-5);
    const rad = eng.solveTangentRadius({ pDeg: d });
    approx(rad.angleOPT, 90, 1e-5);
    const kite = eng.solveTangentKite({ kx: 9.5 * Math.cos(eng.degToRad(d)), ky: 9.5 * Math.sin(eng.degToRad(d)) });
    approx(kite.sumOK, 180, 1e-5);
    approx(kite.lenKA, kite.lenKB, 1e-6);
    for (let c = 0; c < 360; c += 60) {
      const ss = eng.solveSameSegment({ aDeg: 218, bDeg: 322, cDeg: c, dDeg: d });
      if (ss.sameArc) approx(ss.angleC, ss.angleD, 1e-5);
      else approx(ss.angleC + ss.angleD, 180, 1e-5);
    }
  }
});

// Tour Audio-Visual Sync Verification (CIR-056 .. CIR-060)
const fsMod = await import('node:fs');
const tour = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'storyTour.js')).href);
const manifestJson = JSON.parse(fsMod.readFileSync(path.join(__dirname, '..', 'audio', 'manifest.json'), 'utf8'));
tour.applyAudioManifestTimings(manifestJson);

function sampleBeatU(beatId, u, lang = 'zh-HK') {
  const tl = tour.getTourTimeline(lang);
  const eIdx = tl.entries.findIndex((e) => e.beat.id === beatId);
  const entry = tl.entries[eIdx];
  assert.ok(entry, `Beat ${beatId} missing`);
  let t = entry.startMs + (entry.endMs - entry.startMs) * u;
  if (u >= 1 && eIdx < tl.entries.length - 1) t = entry.endMs - 1e-4;
  return tour.getBeatAtMs(t, lang);
}

t('CIR-056', 'All 17 tour beats have monotonic keyframes, bilingual clauses, and EN Station 1 opening', () => {
  assert.equal(tour.TOUR_BEATS.length, 17);
  for (const b of tour.TOUR_BEATS) {
    assert.ok(Array.isArray(b.keyframes) && b.keyframes.length >= 2, `${b.id} keyframes`);
    for (let i = 1; i < b.keyframes.length; i++) {
      assert.ok(b.keyframes[i].u >= b.keyframes[i - 1].u, `${b.id} non-monotonic keyframe`);
    }
    assert.ok(b.keyframes[0].u === 0 && b.keyframes[b.keyframes.length - 1].u === 1, `${b.id} endpoints`);
    for (const lg of ['zh', 'en']) {
      assert.ok(Array.isArray(b.clauses?.[lg]) && b.clauses[lg].length >= 2, `${b.id} clauses.${lg}`);
      for (const cl of b.clauses[lg]) assert.ok(cl.text && cl.text.trim().length > 0, `${b.id} empty clause`);
    }
  }
  assert.ok(sampleBeatU('c0-1', 0.02, 'en').captionText.includes('Station 1'), 'c0-1 EN clause 0 must mention Station 1');
});

t('CIR-057', 'Station 1 sync lockpoints (c0-1 perp_build, c0-2 AF=6/FB=2, c0-4 diameter)', () => {
  const f1 = sampleBeatU('c0-1', 0.40);
  assert.ok(f1.activeEffects.some((e) => e.kind === 'perp_build'));

  const f2 = sampleBeatU('c0-2', 0.55);
  const p2 = eng.solveChordPerp({ ...f2.params, offCentre: f2.flags.offCentre });
  approx(p2.distAF, 6.0, 0.02, 'c0-2 AF');
  approx(p2.distFB, 2.0, 0.02, 'c0-2 FB');

  const f4 = sampleBeatU('c0-4', 0.90);
  const p4 = eng.solveEqualChords({ ...f4.params, lockEqual: f4.flags.lockEqual });
  approx(p4.effSpan, 180, 0.05, 'c0-4 diameter span');
  approx(p4.d2, 0.0, 0.02, 'c0-4 diameter d2');
});

t('CIR-058', 'Station 2 sync lockpoints (c1-1 arrow+overlap, c1-2 reflex 125/250, c1-4 same→opp)', () => {
  const shapes = new Set();
  for (let u = 0; u <= 1.0; u += 0.05) {
    const f = sampleBeatU('c1-1', u);
    shapes.add(eng.solveCentreAngle(f.params).shapeKind);
  }
  assert.ok(shapes.has('arrow') && shapes.has('overlap'), `c1-1 shapes=${[...shapes]}`);

  const f12 = sampleBeatU('c1-2', 0.50);
  const r12 = eng.solveCentreAngle(f12.params);
  assert.equal(r12.isReflex, true);
  approx(r12.inscribedDeg, 125, 0.1);
  approx(r12.centralDeg, 250, 0.1);
  assert.ok(f12.activeEffects.some((e) => e.kind === 'reflex_inner_x'));

  const f14a = sampleBeatU('c1-4', 0.35);
  const r14a = eng.solveSameSegment(f14a.params);
  assert.equal(r14a.sameArc, true);
  approx(r14a.angleC, 52, 0.1);

  const f14b = sampleBeatU('c1-4', 0.80);
  const r14b = eng.solveSameSegment(f14b.params);
  assert.equal(r14b.sameArc, false);
  approx(r14b.sumDeg, 180, 0.1);
});

t('CIR-059', 'Station 3 sync lockpoints (c2-2 OABC invariant, c2-4 non-concyclic→snap)', () => {
  const f22 = sampleBeatU('c2-2', 0.84);
  assert.ok(Math.abs(f22.params.bDeg - 75) > 20, 'c2-2 B should animate on major arc');
  const r22 = eng.solveCyclicQuad({ ...f22.params, trapOABC: f22.flags.trapOABC });
  approx(r22.angleB, 70, 0.1);
  approx(r22.interiorAOC, 140, 0.1);

  const f24a = sampleBeatU('c2-4', 0.30);
  assert.equal(eng.solveConcyclicTest(f24a.params).isConcyclic, false);
  const f24b = sampleBeatU('c2-4', 0.65);
  assert.equal(eng.solveConcyclicTest(f24b.params).isConcyclic, true);
  assert.ok(f24b.activeEffects.some((e) => e.kind === 'concyclic_shockwave'));
});

t('CIR-060', 'Station 4 sync lockpoints (c3-3 limit 0→1, c3-4 side flip + jump + rotate P)', () => {
  const f33a = sampleBeatU('c3-3', 0.15);
  assert.equal(eng.solveAltSegment({ ...f33a.params, side: f33a.flags.side }).isAtLimit, false);
  const f33b = sampleBeatU('c3-3', 0.80);
  assert.equal(eng.solveAltSegment({ ...f33b.params, side: f33b.flags.side }).isAtLimit, true);

  const f34a = sampleBeatU('c3-4', 0.20);
  const f34b = sampleBeatU('c3-4', 0.50);
  const f34c = sampleBeatU('c3-4', 0.88);
  assert.equal(f34a.flags.side, 'right');
  assert.equal(f34b.flags.side, 'left');
  assert.ok(f34b.activeEffects.some((e) => e.kind === 'alt_jump_arrow'));
  assert.ok(Math.abs(f34c.params.pDeg - 270) > 20, 'c3-4 P must rotate during outro');
});

const tutorMod = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'tutorEngine.js')).href);
const cuesMod = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'tutorCues.js')).href);
const stateMod = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'stateManager.js')).href);

t('CIR-061', 'clampTutorPosition enforces safe bounds and mobile 76px WA safe zone', () => {
  const mob = tutorMod.clampTutorPosition({ x: 388, y: 830 }, 390, 844, { compact: true, forManualDrag: true });
  assert.ok(mob.x <= 390 && mob.x > 308);
  assert.ok(mob.y <= 844 - 88, `Expected mobile WA safe zone y <= ${844 - 88}, got ${mob.y}`);
  const desk = tutorMod.clampTutorPosition({ x: -100, y: 9999 }, 1440, 900, { compact: false, forManualDrag: true });
  assert.ok(desk.x >= 22 && desk.y <= 900 - 74);
  assert.ok(desk.nx >= 0 && desk.nx <= 1 && desk.ny >= 0 && desk.ny <= 1);
});

t('CIR-062', 'chooseOptimalTutorSpot achieves zero overlap and prefers desktop left wing', () => {
  const avoidRects = [
    { x: 0, y: 0, w: 320, h: 64, kind: 'hud' },
    { x: 1170, y: 12, w: 256, h: 320, kind: 'panel' },
    { x: 12, y: 810, w: 1416, h: 78, kind: 'subtitle' },
    { x: 580, y: 400, w: 80, h: 30, kind: 'label' },
  ];
  const plotArea = { x: 420, y: 140, w: 460, h: 460 };
  const panelRect = { x: 1170, y: 12, w: 256, h: 320 };
  const spot = tutorMod.chooseOptimalTutorSpot(
    { x: 650, y: 380 },
    [{ id: 'A', x: 520, y: 480 }],
    1440,
    900,
    { compact: false, showInfo: true, avoidRects, plotArea, panelRect }
  );
  assert.equal(spot.overlapArea, 0, `Expected 0 overlapArea, got ${spot.overlapArea}`);
  assert.ok(spot.x < plotArea.x, `Expected left presenter wing x < ${plotArea.x}, got ${spot.x}`);
  assert.equal(spot.facing, 1);
});

t('CIR-063', 'computeTutorMotion covers fly-in, hop, pop-in, land, and reduced-motion', () => {
  const fly = tutorMod.computeTutorMotion({ type: 'fly-in', from: { x: -34, y: 300 }, to: { x: 80, y: 340 }, duration: 0.5 }, 0.25, false);
  assert.equal(fly.ghosts.length, 4);
  assert.ok(fly.airborne > 0.2 && !fly.done);

  const hopCrouch = tutorMod.computeTutorMotion({ type: 'hop', from: { x: 80, y: 340 }, to: { x: 200, y: 340 }, duration: 0.48 }, 0.04, false);
  const hopAir = tutorMod.computeTutorMotion({ type: 'hop', from: { x: 80, y: 340 }, to: { x: 200, y: 340 }, duration: 0.48 }, 0.24, false);
  const hopLand = tutorMod.computeTutorMotion({ type: 'hop', from: { x: 80, y: 340 }, to: { x: 200, y: 340 }, duration: 0.48 }, 0.44, false);
  assert.ok(hopCrouch.scaleY < 1 && hopAir.airborne > 0.5 && hopLand.ringProgress >= 0);

  const popMid = tutorMod.computeTutorMotion({ type: 'pop-in', from: { x: 80, y: 340 }, to: { x: 80, y: 340 }, duration: 0.34 }, 0.20, false);
  assert.ok(popMid.scale > 1.0, `Expected elastic pop-in overshoot > 1.0, got ${popMid.scale}`);

  const land = tutorMod.computeTutorMotion({ type: 'land', from: { x: 80, y: 340 }, to: { x: 80, y: 340 }, duration: 0.18 }, 0.09, false);
  assert.ok(land.scaleX > 1 && land.scaleY < 1 && land.ringProgress >= 0);

  const rmMid = tutorMod.computeTutorMotion({ type: 'fly-in', from: { x: -34, y: 300 }, to: { x: 80, y: 340 }, duration: 0.5 }, 0.09, true);
  const rmEnd = tutorMod.computeTutorMotion({ type: 'fly-in', from: { x: -34, y: 300 }, to: { x: 80, y: 340 }, duration: 0.5 }, 0.18, true);
  assert.equal(rmMid.x, 80);
  assert.equal(rmMid.y, 340);
  assert.equal(rmMid.ghosts.length, 0);
  assert.equal(rmMid.done, false);
  assert.equal(rmEnd.done, true);
  assert.equal(rmEnd.opacity, 1);
});

t('CIR-064', 'TutorController lifecycle and ?tutor=0/1 deep link allowlist', () => {
  const tc = new tutorMod.TutorController();
  assert.equal(tc.mode, 'auto');
  assert.equal(tc.cycleBubble(false), 1);
  assert.equal(tc.cycleBubble(false), 2);
  assert.equal(tc.cycleBubble(false), 0);
  assert.equal(tc.cycleBubble(true), 1);
  assert.equal(tc.cycleBubble(true), 0);

  tc.beginDrag(100, 200);
  tc.moveDrag(260, 180, 1440, 900);
  assert.equal(tc.mode, 'pinned');
  tc.endDrag();
  assert.equal(tc.lastMotionType, 'land');

  tc.unpinToAuto('fly-in');
  assert.equal(tc.mode, 'auto');
  assert.equal(tc.queuedStage, 'fly-in');

  tc.setManualPosition(300, 300, 1440, 900);
  assert.equal(tc.mode, 'pinned');
  tc.resetScene({ autoFlyIn: true });
  assert.equal(tc.mode, 'auto');
  assert.equal(tc.bubbleLevel, 0);
  assert.equal(tc.queuedStage, 'fly-in');

  const q0 = stateMod.parseWhitelistedQuery('?tutor=0');
  const q1 = stateMod.parseWhitelistedQuery('?tutor=1');
  const qDef = stateMod.parseWhitelistedQuery('?sub=centre');
  assert.equal(q0.tutor, false);
  assert.equal(q1.tutor, true);
  assert.equal(qDef.tutor, null);
});

t('CIR-065', 'resolveCircleTutorCue covers all 12 sub-modes, traps, and tour beats', () => {
  const layout = { cx: 400, cy: 300, sx: 30, sy: 30 };
  const cases = [
    ['perp', { offCentre: false, M: { x: 0, y: -3 } }, 'idle', false],
    ['perp', { offCentre: true, isThroughCentre: false, isBisected: false, F: { x: 1, y: -3 } }, 'warn', true],
    ['equal', { chordsEqual: true, M2: { x: 2, y: 2 } }, 'happy', false],
    ['bisect', { isParallel: false, hideCentre: false, threePtMode: false, O: { x: 0, y: 0 } }, 'happy', false],
    ['bisect', { isParallel: true, hideCentre: false, threePtMode: false, O: { x: 0, y: 0 } }, 'warn', true],
    ['bisect', { isParallel: false, hideCentre: true, threePtMode: false, O: { x: 0, y: 0 } }, 'think', false],
    ['bisect', { isParallel: false, hideCentre: false, threePtMode: true, O: { x: 0, y: 0 } }, 'happy', false],
    ['centre', { isReflex: true, O: { x: 0, y: 0 } }, 'warn', true],
    ['semi', { C: { x: 0, y: 5 } }, 'happy', false],
    ['same', { sameArc: false, D: { x: 0, y: -5 } }, 'warn', true],
    ['opp', { trapOABC: true, O: { x: 0, y: 0 } }, 'warn', true],
    ['ext', { C: { x: 3, y: 4 } }, 'happy', false],
    ['concyclic', { isDegenerate: true, D: { x: 0, y: 0 } }, 'warn', true],
    ['concyclic', { isDegenerate: false, isConcyclic: true, D: { x: 3, y: 4 } }, 'eureka', false],
    ['concyclic', { isDegenerate: false, isConcyclic: false, D: { x: 4, y: 4 } }, 'think', false],
    ['rad', { P: { x: 5, y: 0 } }, 'idle', false],
    ['kite', { K: { x: 8, y: 0 } }, 'happy', false],
    ['alt', { isAtLimit: false, S: { x: 2, y: 4 } }, 'point', false],
    ['alt', { isAtLimit: true, side: 'right', R: { x: -3, y: 4 } }, 'eureka', false],
  ];
  for (const [sub, comp, expMood, expTrap] of cases) {
    const cue = cuesMod.resolveCircleTutorCue(sub, comp, 'zh-HK', layout);
    assert.equal(cue.mood, expMood, `${sub} mood`);
    assert.equal(cue.trap, expTrap, `${sub} trap`);
    assert.ok(cue.title.zh && cue.title.en && cue.hints.length === 2 && cue.teacherQuestion.zh && cue.teacherQuestion.en);
    assert.ok(cue.screenTarget && Number.isFinite(cue.screenTarget.x));
  }

  const c22 = cuesMod.resolveCircleTutorCue('opp', { trapOABC: true, O: { x: 0, y: 0 } }, 'zh-HK', layout, {
    tourMode: true,
    tourFrame: { beat: { id: 'c2-2', mascot: 'warn' }, mascotMood: 'warn' },
  });
  assert.equal(c22.mood, 'warn');
  assert.equal(c22.trap, true);

  const c24 = cuesMod.resolveCircleTutorCue('concyclic', { isConcyclic: true, D: { x: 3, y: 4 } }, 'zh-HK', layout, {
    tourMode: true,
    tourFrame: { beat: { id: 'c2-4', mascot: 'victory' }, mascotMood: 'victory' },
  });
  assert.equal(c24.mood, 'eureka');
});

t('CIR-066', 'Zero-jump continuity alignments (c0-3→c0-4, c1-1→c1-2, c3-1→c3-2) and c0-1 4-clause 3-4-5 sync', () => {
  const byId = Object.fromEntries(tour.TOUR_BEATS.map((b) => [b.id, b]));
  assert.equal(byId['c0-1'].clauses.zh.length, 4);
  assert.equal(byId['c0-1'].clauses.en.length, 4);
  approx(byId['c0-1'].clauses.zh[3].u, 0.64, 1e-6);

  const f03End = sampleBeatU('c0-3', 1.0);
  const f04Start = sampleBeatU('c0-4', 0.0);
  approx(f03End.params.chordC, f04Start.params.chordC, 1e-6, 'c0-3→c0-4 chordC');
  const f04End = sampleBeatU('c0-4', 1.0);
  approx(f04End.params.chordC, 0, 1e-6, 'c0-4 horizontal diameter chordC');
  approx(f04End.params.spanDeg, 180, 1e-6, 'c0-4 diameter spanDeg');

  const f11End = sampleBeatU('c1-1', 1.0);
  const f12Start = sampleBeatU('c1-2', 0.0);
  approx(f11End.params.cDeg, f12Start.params.cDeg, 1e-6, 'c1-1→c1-2 cDeg');

  const f31End = sampleBeatU('c3-1', 1.0);
  const exactContactDeg = (Math.acos(5 / 11) * 180) / Math.PI;
  assert.ok(Math.abs(f31End.params.pDeg - exactContactDeg) < 0.2, `c3-1 end pDeg ${f31End.params.pDeg} should match arccos(5/11)≈${exactContactDeg.toFixed(2)}`);
});

t('CIR-067', 'computeStationBridge active windows and chapter banner bridgeKey', () => {
  const b0 = tour.computeStationBridge(0, 0.25);
  assert.equal(b0.active, false);
  const b1 = tour.computeStationBridge(1, 0.25);
  assert.equal(b1.active, true);
  assert.equal(b1.kind, 'chords_to_angles');
  assert.equal(b1.fromStation, 0);
  assert.equal(b1.toStation, 1);
  assert.ok(b1.alpha > 0 && b1.alpha < 1);
  const b2 = tour.computeStationBridge(2, 0.35);
  assert.equal(b2.active, true);
  assert.equal(b2.kind, 'cross_to_cyclic');
  const b3 = tour.computeStationBridge(3, 0.10);
  assert.equal(b3.active, true);
  assert.equal(b3.kind, 'concyclic_to_tangent');
  const bEnd = tour.computeStationBridge(2, 0.70);
  assert.equal(bEnd.active, false);

  const fS1 = tour.getBeatAtMs(tour.getStationStartMs(1, 'zh-HK') + 250, 'zh-HK');
  assert.equal(fS1.chapterBanner.bridgeKey, 'tourBridgeS1');
  assert.equal(fS1.stationBridge.active, true);
});

t('CIR-068', 'New visual flash and finale halo director effects registered in TOUR_BEATS', () => {
  const byId = Object.fromEntries(tour.TOUR_BEATS.map((b) => [b.id, b]));
  assert.ok(byId['c1-1'].effects.some((e) => e.kind === 'centre_2x_pair'));
  assert.ok(byId['c1-3'].effects.some((e) => e.kind === 'semi_tri_flash'));
  assert.ok(byId['c3-3'].effects.some((e) => e.kind === 'alt_ext_callback'));
  assert.ok(byId['c3-4'].effects.some((e) => e.kind === 'tour_finale_halo'));
  assert.equal(sampleBeatU('c3-4', 0.92).activeEffects.some((e) => e.kind === 'tour_finale_halo'), true);
});

t('CIR-069', 'solveEqualChords supports independent chordD when unlocked and preserves lockEqual', () => {
  const locked = eng.solveEqualChords({ chordA: 205, chordB: 305, chordC: 35, chordD: 210, lockEqual: true });
  approx(locked.dDeg, 135, 1e-6, 'locked ignores chordD');
  assert.equal(locked.chordsEqual, true);

  const unlockedCCW = eng.solveEqualChords({ chordA: 205, chordB: 305, chordC: 35, chordD: 200, lockEqual: false });
  approx(unlockedCCW.dDeg, 200, 1e-6, 'unlocked CCW D');
  approx(unlockedCCW.effSpan, 165, 1e-6, 'unlocked CCW span');

  const unlockedCW = eng.solveEqualChords({ chordA: 205, chordB: 305, chordC: 35, chordD: 300, lockEqual: false });
  approx(unlockedCW.dDeg, 300, 1e-6, 'unlocked CW D');
  approx(unlockedCW.effSpan, 95, 1e-6, 'unlocked CW span');

  const clamped = eng.solveEqualChords({ chordA: 205, chordB: 305, chordC: 35, chordD: 45, lockEqual: false });
  assert.ok(Math.abs(eng.signedAngleDiffDeg(clamped.cDeg, clamped.dDeg)) >= 30 - 1e-6, 'min 30 deg separation');
});

t('CIR-070', 'solveTwoPerpBisectors & deep links preserve decoupled chord and bisector flags', () => {
  const rDef = eng.solveTwoPerpBisectors();
  assert.equal(rDef.showChord1, true);
  assert.equal(rDef.showChord2, true);
  assert.equal(rDef.showBisect1, true);
  assert.equal(rDef.showBisect2, true);
  const rChordsOnly = eng.solveTwoPerpBisectors({ showChord1: true, showChord2: true, showBisect1: false, showBisect2: false });
  assert.equal(rChordsOnly.showChord1, true);
  assert.equal(rChordsOnly.showChord2, true);
  assert.equal(rChordsOnly.showBisect1, false);
  assert.equal(rChordsOnly.showBisect2, false);
  const rOneBisect = eng.solveTwoPerpBisectors({ showChord1: false, showChord2: true, showBisect1: true, showBisect2: false });
  assert.equal(rOneBisect.showChord1, false);
  assert.equal(rOneBisect.showChord2, true);
  assert.equal(rOneBisect.showBisect1, true);
  assert.equal(rOneBisect.showBisect2, false);
  const q = stateMod.parseWhitelistedQuery('?sub=bisect&threePtMode=1&showBisect1=0&showBisect2=0');
  assert.equal(q.sub, 'bisect');
  assert.equal(q.patch.threePtMode, true);
  assert.equal(q.patch.showBisect1, false);
  assert.equal(q.patch.showBisect2, false);
});

t('CIR-071', 'Per-station sub-scenario timeline markers (getStationWindowMs, getSubStartMs, getStationSubMarkers)', () => {
  for (let st = 0; st < 4; st++) {
    const win = tour.getStationWindowMs(st, 'zh-HK');
    assert.ok(win.durMs > 0 && win.endMs > win.startMs, `station ${st} window`);
    const markers = tour.getStationSubMarkers(st, 'zh-HK');
    assert.equal(markers.length, 3, `station ${st} should have 3 sub-markers`);
    approx(markers[0].pct, 0, 1e-6, `station ${st} marker 0 starts at 0%`);
    for (let i = 1; i < markers.length; i++) {
      assert.ok(markers[i].pct > markers[i - 1].pct, `station ${st} strictly increasing marker pct`);
    }
    for (const m of markers) {
      approx(tour.getSubStartMs(st, m.sub, 'zh-HK'), m.startMs, 1e-6, `getSubStartMs matches marker ${m.sub}`);
      assert.equal(tour.getBeatAtMs(m.startMs, 'zh-HK').beat.sub, m.sub, `getBeatAtMs at exact marker ${m.sub} startMs`);
    }
  }
  const s0Markers = tour.getStationSubMarkers(0, 'zh-HK');
  assert.deepEqual(s0Markers.map((m) => m.sub), ['perp', 'equal', 'bisect']);
  assert.ok(s0Markers[2].pct > 65, `bisect marker expected > 65%, got ${s0Markers[2].pct}`);
});

t('CIR-072', 'resolveCircleTutorCue covers decoupled hidden chord and bisector states', () => {
  const layout = { cx: 400, cy: 300, sx: 30, sy: 30 };
  const cStep0 = cuesMod.resolveCircleTutorCue('bisect', { showChord1: false, showChord2: false, showBisect1: false, showBisect2: false, isParallel: true, O: { x: 0, y: 0 } }, 'zh-HK', layout);
  assert.equal(cStep0.mood, 'idle');
  assert.equal(cStep0.trap, false);
  const cChordsOnly = cuesMod.resolveCircleTutorCue('bisect', { showChord1: true, showChord2: true, showBisect1: false, showBisect2: false, threePtMode: true, isParallel: false, O: { x: 0, y: 0 } }, 'zh-HK', layout);
  assert.equal(cChordsOnly.cueId, 'lab:bisect:chords_only');
  assert.equal(cChordsOnly.mood, 'idle');
  assert.equal(cChordsOnly.trap, false);
  const cStep1 = cuesMod.resolveCircleTutorCue('bisect', { showChord1: true, showChord2: true, showBisect1: true, showBisect2: false, isParallel: true, M1: { x: 1, y: 1 }, O: { x: 0, y: 0 } }, 'zh-HK', layout);
  assert.equal(cStep1.mood, 'point');
  assert.equal(cStep1.trap, false);
  const cChordHidden = cuesMod.resolveCircleTutorCue('bisect', { showChord1: false, showChord2: true, showBisect1: true, showBisect2: true, isParallel: false, O: { x: 0, y: 0 } }, 'zh-HK', layout);
  assert.equal(cChordHidden.cueId, 'lab:bisect:chord_hidden');
  assert.equal(cChordHidden.mood, 'point');
});

t('CIR-073', 'c0-5 guided tour hides perpendicular bisectors initially on both 2-chord and 3-point entries', () => {
  const startMs = tour.getSubStartMs(0, 'bisect', 'zh-HK');
  const durMs = tour.getStationWindowMs(0, 'zh-HK').endMs - startMs;
  const atU = (u) => tour.getBeatAtMs(startMs + durMs * u, 'zh-HK');
  const f08 = atU(0.08).flags;
  assert.equal(f08.threePtMode, false);
  assert.equal(f08.showBisect1, false);
  assert.equal(f08.showBisect2, false);
  const f38 = atU(0.38).flags;
  assert.equal(f38.threePtMode, false);
  assert.equal(f38.showBisect1, true);
  assert.equal(f38.showBisect2, false);
  const f48 = atU(0.48).flags;
  assert.equal(f48.threePtMode, false);
  assert.equal(f48.showBisect1, true);
  assert.equal(f48.showBisect2, true);
  const f60 = atU(0.60).flags;
  assert.equal(f60.threePtMode, true);
  assert.equal(f60.showBisect1, false);
  assert.equal(f60.showBisect2, false);
  const f73 = atU(0.73).flags;
  assert.equal(f73.threePtMode, true);
  assert.equal(f73.showBisect1, true);
  assert.equal(f73.showBisect2, false);
  const f85 = atU(0.85).flags;
  assert.equal(f85.threePtMode, true);
  assert.equal(f85.showBisect1, true);
  assert.equal(f85.showBisect2, true);
});

let passed = 0;
let failed = 0;
for (const tc of tests) {
  try {
    tc.fn();
    passed++;
  } catch (err) {
    failed++;
    console.error(`FAIL ${tc.id} (${tc.name}):`, err.message);
  }
}
console.log(JSON.stringify({ ok: failed === 0, total: tests.length, passed, failed }, null, 2));
if (failed > 0) process.exit(1);
