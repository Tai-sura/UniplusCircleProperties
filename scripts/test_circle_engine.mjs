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
t('CIR-040', 'solveConcyclicTest handles origin D(0,0) safely without NaN', () => {
  const res = eng.solveConcyclicTest({ dx: 0, dy: 0, r: 5 });
  assert.equal(res.isConcyclic, false);
  assert.equal(res.position, 'inside');
  assert.ok(Number.isFinite(res.oppSum));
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
