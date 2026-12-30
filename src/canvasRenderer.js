/**
 * Uni+ Circle Universe — Equal-Aspect 2D Canvas Renderer (sx === sy strictly enforced)
 * Supports:
 * - Dark Black-Gold Cinema Theme (matching approved Reel 1 preview aesthetics)
 * - Warm Ivory Notebook Theme (ruled cream paper + high-contrast teaching inks)
 * - Live Main Interactive Stage (all 11 sub-modes)
 * - 3x3 Cheat-Sheet Mini Canvases
 * - 60s Speedrun Challenge Mini Canvas
 */

import {
  clamp,
  degToRad,
  normDeg,
  radToDeg,
  ptOnCircle,
  shortArcCCW,
  ccwSweepDeg,
  formatAngle,
  formatNum,
  angleFromOriginDeg,
  solveCentreAngle,
} from './circleEngine.js';

export function getPalette(theme = 'dark') {
  if (theme === 'light') {
    return {
      isLight: true,
      bg: '#FFFDF8',
      grid: 'rgba(180, 140, 88, 0.16)',
      marginLine: 'rgba(217, 119, 6, 0.24)',
      circle: '#1E293B',
      circleSoft: 'rgba(30, 41, 59, 0.35)',
      circleGlow: 0,
      ink: '#1F160D',
      dim: '#6B5B47',
      gold: '#B45309',
      coral: '#C2410C',
      cyan: '#0369A1',
      mint: '#047857',
      amber: '#B45309',
      orange: '#C2410C',
      violet: '#6D28D9',
      teal: '#0F766E',
      pink: '#BE185D',
      bisect1: '#E11D48',
      bisect2: '#0D9488',
      pillBg: 'rgba(255, 253, 249, 0.96)',
      warnBg: 'rgba(254, 242, 242, 0.96)',
      warnBd: '#DC2626',
      warnInk: '#991B1B',
      okBg: 'rgba(236, 253, 245, 0.96)',
      okBd: '#059669',
      okInk: '#065F46',
      handleBg: '#FFFFFF',
      shadow: 'rgba(255, 253, 249, 0.9)',
      ghost: 'rgba(100, 82, 58, 0.38)',
      creamLine: '#334155',
    };
  }
  return {
    isLight: false,
    bg: '#080604',
    grid: 'rgba(255, 210, 150, 0.055)',
    marginLine: null,
    circle: '#ffd58a',
    circleSoft: 'rgba(255, 213, 138, 0.56)',
    circleGlow: 12,
    ink: '#fff6e4',
    dim: '#b9a88c',
    gold: '#ffd58a',
    coral: '#ff7a6b',
    cyan: '#6ee7ff',
    mint: '#8ce2b0',
    amber: '#ffb454',
    orange: '#fb923c',
    violet: '#c084fc',
    teal: '#4ce0d2',
    pink: '#f472b6',
    bisect1: '#fda4af',
    bisect2: '#2dd4bf',
    pillBg: 'rgba(14, 11, 8, 0.92)',
    warnBg: 'rgba(46, 15, 13, 0.94)',
    warnBd: '#ff7a6b',
    warnInk: '#ffc2ba',
    okBg: 'rgba(12, 34, 26, 0.94)',
    okBd: '#8ce2b0',
    okInk: '#c4f7dc',
    handleBg: '#FFFFFF',
    shadow: '#060504',
    ghost: 'rgba(255, 232, 189, 0.34)',
    creamLine: '#fff0d4',
  };
}

function drawBackground(ctx, w, h, pal) {
  ctx.save();
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);

  if (pal.isLight) {
    // Subtle lined-notebook warmth for Warm Ivory Light Mode
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    const step = 28;
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
    if (pal.marginLine) {
      const mx = w >= 860 ? 80.5 : 24.5;
      ctx.strokeStyle = pal.marginLine;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(mx, 0);
      ctx.lineTo(mx, h);
      ctx.stroke();
    }
  } else {
    const g1 = ctx.createRadialGradient(w * 0.20, h * 0.28, 20, w * 0.20, h * 0.28, Math.max(w, h) * 0.58);
    g1.addColorStop(0, 'rgba(96, 60, 24, 0.30)');
    g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.80, h * 0.72, 20, w * 0.80, h * 0.72, Math.max(w, h) * 0.52);
    g2.addColorStop(0, 'rgba(84, 54, 22, 0.22)');
    g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    const step = 34;
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCircle(ctx, cx, cy, R, stroke, lw = 2.4, glow = 0, dash = []) {
  ctx.save();
  if (glow > 0) {
    ctx.shadowColor = stroke;
    ctx.shadowBlur = glow;
  }
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.restore();
}

function drawArcStroke(ctx, cx, cy, R, startMathDeg, sweepCCWDeg, stroke, lw = 4.2, glow = 0) {
  ctx.save();
  if (glow > 0) {
    ctx.shadowColor = stroke;
    ctx.shadowBlur = glow;
  }
  const sRad = -degToRad(startMathDeg);
  const eRad = -degToRad(startMathDeg + sweepCCWDeg);
  ctx.beginPath();
  ctx.arc(cx, cy, R, sRad, eRad, true);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawSectorScreen(ctx, v, r, startMathDeg, sweepCCWDeg, fill, stroke, lw = 2) {
  const sRad = -degToRad(startMathDeg);
  const eRad = -degToRad(startMathDeg + sweepCCWDeg);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(v.x, v.y);
  ctx.arc(v.x, v.y, r, sRad, eRad, true);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(v.x, v.y, r, sRad, eRad, true);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.restore();
}

function drawLine(ctx, p1, p2, stroke, lw = 2.4, dash = [], glow = 0) {
  ctx.save();
  if (glow > 0) {
    ctx.shadowColor = stroke;
    ctx.shadowBlur = glow;
  }
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawDot(ctx, p, r, fill, stroke = null, lw = 0, glow = 0) {
  ctx.save();
  if (glow > 0) {
    ctx.shadowColor = fill;
    ctx.shadowBlur = glow;
  }
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke && lw > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  ctx.restore();
}

function drawDragHandle(ctx, p, col, pal, isActive = false, pulse = 0) {
  const ringR = isActive ? 17 : 13 + Math.sin(pulse * 2.4) * 1.4;
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
  ctx.fillStyle = isActive ? `${col}33` : `${col}1d`;
  ctx.fill();
  ctx.strokeStyle = isActive ? col : `${col}88`;
  ctx.lineWidth = isActive ? 2 : 1.3;
  ctx.stroke();
  ctx.restore();
  drawDot(ctx, p, isActive ? 7.2 : 6, pal.handleBg, col, 2.5, pal.isLight ? 0 : 8);
}

function drawRightAngle(ctx, v, uPt, wPt, sz, stroke, lw = 2.0) {
  const ul = Math.hypot(uPt.x - v.x, uPt.y - v.y);
  const wl = Math.hypot(wPt.x - v.x, wPt.y - v.y);
  if (ul < 1e-3 || wl < 1e-3) return;
  const ux = ((uPt.x - v.x) / ul) * sz;
  const uy = ((uPt.y - v.y) / ul) * sz;
  const wx = ((wPt.x - v.x) / wl) * sz;
  const wy = ((wPt.y - v.y) / wl) * sz;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(v.x + ux, v.y + uy);
  ctx.lineTo(v.x + ux + wx, v.y + uy + wy);
  ctx.lineTo(v.x + wx, v.y + wy);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function sepDp(a, b, baseDp = 2) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) < 1e-6) return baseDp;
  for (let dp = baseDp; dp <= 4; dp++) {
    if (a.toFixed(dp) !== b.toFixed(dp)) return dp;
  }
  return 4;
}

function drawTicks(ctx, p1, p2, count, len, stroke, lw = 2.0) {
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const L = Math.hypot(dx, dy) || 1;
  const tx = dx / L;
  const ty = dy / L;
  const nx = -ty;
  const ny = tx;
  const gap = 5.5;
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const off = (i - (count - 1) / 2) * gap;
    const cx = mx + tx * off;
    const cy = my + ty * off;
    ctx.beginPath();
    ctx.moveTo(cx - (nx * len) / 2, cy - (ny * len) / 2);
    ctx.lineTo(cx + (nx * len) / 2, cy + (ny * len) / 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawArrowHead(ctx, tip, dirAngleRad, sz, col) {
  ctx.save();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(tip.x - sz * Math.cos(dirAngleRad - 0.48), tip.y - sz * Math.sin(dirAngleRad - 0.48));
  ctx.lineTo(tip.x - sz * Math.cos(dirAngleRad + 0.48), tip.y - sz * Math.sin(dirAngleRad + 0.48));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPill(ctx, x, y, text, fg, bg, bd, fs = 12.5, padX = 7, padY = 3.5) {
  ctx.save();
  ctx.font = `800 ${fs}px "LXGW WenKai TC", "PingFang HK", "Noto Sans HK", ui-monospace, Menlo, monospace`;
  const w = ctx.measureText(text).width + padX * 2;
  const h = fs + padY * 2;
  const rx = x - w / 2;
  const ry = y - h / 2;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(rx, ry, w, h, Math.min(7, h / 2));
  else ctx.rect(rx, ry, w, h);
  ctx.fillStyle = bg;
  ctx.fill();
  if (bd) {
    ctx.strokeStyle = bd;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawVertexLabel(ctx, p, cx, cy, label, off, col, pal, fs = 14) {
  const dx = p.x - cx;
  const dy = p.y - cy;
  const L = Math.hypot(dx, dy) || 1;
  const lx = p.x + (dx / L) * off;
  const ly = p.y + (dy / L) * off;
  ctx.save();
  ctx.font = `900 ${fs}px "LXGW WenKai TC", "PingFang HK", "Noto Sans HK", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = pal.shadow;
  ctx.shadowBlur = pal.isLight ? 4 : 7;
  ctx.fillStyle = col;
  ctx.fillText(label, lx, ly);
  ctx.restore();
}

function drawExcludedRing(ctx, p, col, bg) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}

function screenAngleDeg(v, p) {
  return normDeg(radToDeg(Math.atan2(-(p.y - v.y), p.x - v.x)));
}

function bisectPoint(v, p1, p2, distPx) {
  const a1 = screenAngleDeg(v, p1);
  const a2 = screenAngleDeg(v, p2);
  const arc = shortArcCCW(a1, a2);
  const midRad = degToRad(arc.start + arc.sweep / 2);
  return { x: v.x + Math.cos(midRad) * distPx, y: v.y - Math.sin(midRad) * distPx };
}

function hexAlpha(hex, aHex) {
  if (/^#[0-9a-f]{6}$/i.test(hex)) return `${hex}${aHex}`;
  return hex;
}

function normVec(x, y, fx = 0, fy = -1) {
  const L = Math.hypot(x, y);
  if (L < 1e-6) return { x: fx, y: fy };
  return { x: x / L, y: y / L };
}

function clipRayToRect(origin, target, rect, minLen = 28) {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) return { x: target.x, y: target.y };
  let tMax = 1;
  if (dx > 1e-6) tMax = Math.min(tMax, (rect.right - origin.x) / dx);
  else if (dx < -1e-6) tMax = Math.min(tMax, (rect.left - origin.x) / dx);
  if (dy > 1e-6) tMax = Math.min(tMax, (rect.bottom - origin.y) / dy);
  else if (dy < -1e-6) tMax = Math.min(tMax, (rect.top - origin.y) / dy);
  const tMin = Math.min(1, minLen / len);
  const t = clamp(tMax, tMin, 1);
  return { x: origin.x + dx * t, y: origin.y + dy * t };
}

function measurePillSize(ctx, text, fs, padX = 7, padY = 3.5) {
  ctx.save();
  ctx.font = `800 ${fs}px "LXGW WenKai TC", "PingFang HK", "Noto Sans HK", ui-monospace, Menlo, monospace`;
  const w = ctx.measureText(String(text)).width + padX * 2;
  ctx.restore();
  return { w, h: fs + padY * 2 };
}

function measureLabelSize(ctx, text, fs = 14) {
  ctx.save();
  ctx.font = `900 ${fs}px "LXGW WenKai TC", "PingFang HK", "Noto Sans HK", system-ui, sans-serif`;
  const w = ctx.measureText(String(text)).width + 4;
  ctx.restore();
  return { w, h: fs + 4 };
}

function computeTopBannerLayout(ctx, topBanner, w, cx, isNarrow, isShort, domObstacles = []) {
  if (!topBanner) return null;
  let fs = isNarrow ? Math.min(10.5, topBanner.font || 11.4) : (isShort ? Math.min(10.5, topBanner.font || 11.4) : (topBanner.font || 11.5));
  let padX = isNarrow ? 6 : 7;
  let padY = isNarrow ? 3 : 3.5;
  const maxW = Math.max(160, w - 16);
  let sz = measurePillSize(ctx, topBanner.text, fs, padX, padY);
  if (sz.w > maxW) {
    const scale = maxW / sz.w;
    fs = Math.max(8.6, Math.floor(fs * scale * 10) / 10);
    padX = 4.5;
    sz = measurePillSize(ctx, topBanner.text, fs, padX, padY);
  }
  const bx = isNarrow ? w * 0.5 : clamp(cx, 8 + sz.w / 2, w - 8 - sz.w / 2);
  let by = isShort ? 22 : 26;
  if (isNarrow) {
    by = 68;
    const zoomObs = domObstacles.find((o) => o.sel === '#stage-zoom');
    if (zoomObs && zoomObs.bottom + 5 + sz.h / 2 > by) {
      by = Math.min(92, zoomObs.bottom + 5 + sz.h / 2);
    }
  }
  const rect = {
    sel: '__topBanner',
    left: bx - sz.w / 2,
    top: by - sz.h / 2,
    right: bx + sz.w / 2,
    bottom: by + sz.h / 2,
  };
  return { ...topBanner, x: bx, y: by, fs, padX, padY, rect };
}

function rectFromCenter(x, y, w, h) {
  return { left: x - w / 2, top: y - h / 2, right: x + w / 2, bottom: y + h / 2 };
}

function overlapArea(a, b, pad = 0) {
  const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left) + pad;
  const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) + pad;
  if (ox <= 0 || oy <= 0) return 0;
  return ox * oy;
}

class AnnotationManager {
  constructor(ctx, canvasW, canvasH, domObstacles = []) {
    this.ctx = ctx;
    this.w = canvasW;
    this.h = canvasH;
    this.domObstacles = domObstacles.slice();
    this.pointObstacles = [];
    this.items = [];
    this.seq = 0;
  }

  addObstacleRect(rect) {
    if (rect) this.domObstacles.push(rect);
  }

  addPointObstacle(x, y, r = 8, id = null, isHandle = false) {
    this.pointObstacles.push({ x, y, r, id, isHandle });
  }

  radialLabelPos(anchorPt, dirPtOrCx, cyOrDir, text, fs = 14, gap = 12, isDir = false) {
    const { w, h } = measureLabelSize(this.ctx, text, fs);
    const hw = w / 2;
    const hh = h / 2;
    const u = isDir
      ? normVec(dirPtOrCx.x, dirPtOrCx.y, 0, -1)
      : normVec(anchorPt.x - dirPtOrCx, anchorPt.y - cyOrDir, 0, -1);
    const off = gap + Math.abs(u.x) * hw + Math.abs(u.y) * hh;
    return { x: anchorPt.x + u.x * off, y: anchorPt.y + u.y * off, u, hw, hh, off };
  }

  addVertexLabel(cfg) {
    const fs = cfg.fs ?? 14;
    const sz = measureLabelSize(this.ctx, cfg.text, fs);
    this.items.push({
      kind: 'label',
      order: this.seq++,
      priority: cfg.priority ?? 1,
      id: cfg.id || cfg.text,
      x: cfg.x,
      y: cfg.y,
      text: cfg.text,
      col: cfg.col,
      pal: cfg.pal,
      fs,
      w: sz.w,
      h: sz.h,
      ownHandle: cfg.ownHandle || null,
      anchorPt: cfg.anchorPt || null,
      leaderCol: cfg.leaderCol || null,
      leaderThreshold: cfg.leaderThreshold ?? 999,
      forceLeader: Boolean(cfg.forceLeader),
      candidates: cfg.candidates || [],
    });
  }

  addPill(cfg) {
    const fs = cfg.fs ?? 12.5;
    const padX = cfg.padX ?? 7;
    const padY = cfg.padY ?? 3.5;
    const sz = measurePillSize(this.ctx, cfg.text, fs, padX, padY);
    this.items.push({
      kind: 'pill',
      order: this.seq++,
      priority: cfg.priority ?? 2,
      id: cfg.id || cfg.text,
      x: cfg.x,
      y: cfg.y,
      text: cfg.text,
      fg: cfg.fg,
      bg: cfg.bg,
      bd: cfg.bd,
      fs,
      padX,
      padY,
      w: sz.w,
      h: sz.h,
      ownHandle: null,
      anchorPt: cfg.anchorPt || null,
      leaderCol: cfg.leaderCol || null,
      leaderThreshold: cfg.leaderThreshold ?? 18,
      forceLeader: Boolean(cfg.forceLeader),
      candidates: cfg.candidates || [],
    });
  }

  clampPos(x, y, item) {
    const hw = item.w / 2;
    const hh = item.h / 2;
    return {
      x: clamp(x, 4 + hw, Math.max(4 + hw, this.w - 4 - hw)),
      y: clamp(y, 4 + hh, Math.max(4 + hh, this.h - 4 - hh)),
    };
  }

  scorePos(x, y, item, placed, candIdx) {
    const box = rectFromCenter(x, y, item.w, item.h);
    let cost = 0;
    for (const p of placed) {
      cost += overlapArea(box, p.box, 4) * 120;
    }
    for (const d of this.domObstacles) {
      cost += overlapArea(box, d, 3) * 100;
    }
    for (const pt of this.pointObstacles) {
      const r = pt.isHandle ? (item.ownHandle && pt.id === item.ownHandle ? 11.5 : 13.5) : pt.r;
      const pBox = { left: pt.x - r, top: pt.y - r, right: pt.x + r, bottom: pt.y + r };
      cost += overlapArea(box, pBox, 1.5) * (pt.isHandle ? 85 : 30);
    }
    const dist = Math.hypot(x - item.x, y - item.y);
    cost += dist * 0.04 + candIdx * 0.5;
    return cost;
  }

  scoreWithoutSelf(item, allPlaced, selfIdx) {
    const box = rectFromCenter(item.fx, item.fy, item.w, item.h);
    let cost = 0;
    for (let i = 0; i < allPlaced.length; i++) {
      if (i === selfIdx) continue;
      cost += overlapArea(box, allPlaced[i].box, 4) * 120;
    }
    for (const d of this.domObstacles) {
      cost += overlapArea(box, d, 3) * 100;
    }
    for (const pt of this.pointObstacles) {
      const r = pt.isHandle ? (item.ownHandle && pt.id === item.ownHandle ? 11.5 : 13.5) : pt.r;
      const pBox = { left: pt.x - r, top: pt.y - r, right: pt.x + r, bottom: pt.y + r };
      cost += overlapArea(box, pBox, 1.5) * (pt.isHandle ? 85 : 30);
    }
    return cost;
  }

  resolveAndDraw() {
    const sorted = this.items.slice().sort((a, b) => a.priority - b.priority || a.order - b.order);
    const placed = [];

    for (const item of sorted) {
      const rawCands = [{ x: item.x, y: item.y }, ...item.candidates];
      let best = null;
      for (let i = 0; i < rawCands.length; i++) {
        const p = this.clampPos(rawCands[i].x, rawCands[i].y, item);
        const s = this.scorePos(p.x, p.y, item, placed, i);
        if (!best || s < best.s) best = { x: p.x, y: p.y, s };
      }

      // Deterministic 2+ ring fallback search if semantic candidates still overlap
      if (best.s > 25) {
        const radii = [22, 38, 56, 74];
        const baseStep = Math.PI / 6;
        for (let ri = 0; ri < radii.length; ri++) {
          const rad = radii[ri];
          for (let ai = 0; ai < 12; ai++) {
            const ang = ai * baseStep;
            const p = this.clampPos(item.x + Math.cos(ang) * rad, item.y + Math.sin(ang) * rad, item);
            const s = this.scorePos(p.x, p.y, item, placed, rawCands.length + ri * 12 + ai);
            if (s < best.s) best = { x: p.x, y: p.y, s };
          }
          if (best.s < 8) break;
        }
      }

      const entry = {
        ...item,
        fx: best.x,
        fy: best.y,
        box: rectFromCenter(best.x, best.y, item.w, item.h),
      };
      placed.push(entry);
    }

    // Gentle 6-pass pairwise AABB separation (higher priority number yields first)
    const gap = 4.5;
    for (let pass = 0; pass < 6; pass++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const a = placed[i];
          const b = placed[j];
          const ox = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) + gap;
          const oy = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) + gap;
          if (ox <= 0 || oy <= 0) continue;

          const pushVert = oy <= ox;
          const sign = pushVert ? (b.fy >= a.fy ? 1 : -1) : (b.fx >= a.fx ? 1 : -1);
          const dist = (pushVert ? oy : ox) + 0.6;
          const aW = b.priority > a.priority ? 0.15 : a.priority > b.priority ? 0.85 : 0.5;
          const bW = 1 - aW;

          const nextA = this.clampPos(a.fx + (pushVert ? 0 : -sign * dist * aW), a.fy + (pushVert ? -sign * dist * aW : 0), a);
          const nextB = this.clampPos(b.fx + (pushVert ? 0 : sign * dist * bW), b.fy + (pushVert ? sign * dist * bW : 0), b);

          const prevCost = this.scoreWithoutSelf(a, placed, i) + this.scoreWithoutSelf(b, placed, j);
          const oldA = { fx: a.fx, fy: a.fy, box: a.box };
          const oldB = { fx: b.fx, fy: b.fy, box: b.box };
          a.fx = nextA.x; a.fy = nextA.y; a.box = rectFromCenter(a.fx, a.fy, a.w, a.h);
          b.fx = nextB.x; b.fy = nextB.y; b.box = rectFromCenter(b.fx, b.fy, b.w, b.h);
          const newCost = this.scoreWithoutSelf(a, placed, i) + this.scoreWithoutSelf(b, placed, j);
          if (newCost > prevCost + 1) {
            a.fx = oldA.fx; a.fy = oldA.fy; a.box = oldA.box;
            b.fx = oldB.fx; b.fy = oldB.fy; b.box = oldB.box;
          } else {
            moved = true;
          }
        }
      }
      if (!moved) break;
    }

    // 1. Subtle dashed leader lines (under labels & pills)
    for (const item of placed) {
      if (!item.anchorPt || !item.leaderCol) continue;
      const movedFromOrig = Math.hypot(item.fx - item.x, item.fy - item.y);
      const distFromAnchor = Math.hypot(item.fx - item.anchorPt.x, item.fy - item.anchorPt.y);
      if (item.forceLeader || (distFromAnchor > item.leaderThreshold && movedFromOrig > 12)) {
        drawLine(this.ctx, item.anchorPt, { x: item.fx, y: item.fy }, item.leaderCol, 1.1, [3, 3]);
      }
    }

    // 2. Vertex labels (after all handles, non-overlapping with pills)
    for (const item of placed) {
      if (item.kind !== 'label') continue;
      this.ctx.save();
      this.ctx.font = `900 ${item.fs}px "LXGW WenKai TC", "PingFang HK", "Noto Sans HK", system-ui, sans-serif`;
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.shadowColor = item.pal.shadow;
      this.ctx.shadowBlur = item.pal.isLight ? 4 : 7;
      this.ctx.fillStyle = item.col;
      this.ctx.fillText(item.text, item.fx, item.fy);
      this.ctx.restore();
    }

    // 3. Pills drawn crisp on top
    for (const item of placed) {
      if (item.kind !== 'pill') continue;
      drawPill(this.ctx, item.fx, item.fy, item.text, item.fg, item.bg, item.bd, item.fs, item.padX, item.padY);
    }

    return placed.map((item) => ({
      x: item.box.left,
      y: item.box.top,
      w: item.box.right - item.box.left,
      h: item.box.bottom - item.box.top,
      kind: item.kind,
    }));
  }
}

/* =====================================================================
 * Vector-Only Tour Director Overlay Helpers (ZERO ctx.fillText calls)
 * ===================================================================== */
function clamp01Local(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function getPalCol(pal, name) {
  if (!name) return pal.gold;
  if (name === 'coral') return pal.coral;
  if (name === 'mint') return pal.mint;
  if (name === 'cyan') return pal.cyan;
  if (name === 'amber') return pal.amber;
  if (name === 'violet') return pal.violet;
  if (name === 'teal') return pal.teal;
  if (name === 'pink') return pal.pink;
  return pal.gold;
}

function drawPulseRing(ctx, pt, baseR, col, phase, reducedMotion = false, lw = 2.4) {
  if (!pt) return;
  ctx.save();
  if (reducedMotion) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, baseR + 5, 0, Math.PI * 2);
    ctx.strokeStyle = hexAlpha(col, '66');
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, baseR + 11, 0, Math.PI * 2);
    ctx.strokeStyle = hexAlpha(col, '33');
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
    return;
  }
  const t = ((phase % 1) + 1) % 1;
  const r1 = baseR + t * 18;
  const a1 = Math.max(0.06, 0.85 * (1 - t));
  ctx.globalAlpha = a1;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, r1, 0, Math.PI * 2);
  ctx.strokeStyle = col;
  ctx.lineWidth = lw * (1 - 0.35 * t);
  ctx.stroke();

  const t2 = (t + 0.5) % 1;
  const r2 = baseR + t2 * 18;
  ctx.globalAlpha = Math.max(0.04, 0.6 * (1 - t2));
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, r2, 0, Math.PI * 2);
  ctx.strokeStyle = col;
  ctx.lineWidth = lw * 0.7;
  ctx.stroke();
  ctx.restore();
}

function drawVectorCross(ctx, pt, size, col, pal, alpha = 1) {
  if (!pt) return;
  ctx.save();
  ctx.globalAlpha = clamp01Local(alpha);
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, size * 1.15, 0, Math.PI * 2);
  ctx.fillStyle = pal.isLight ? 'rgba(255, 253, 249, 0.82)' : 'rgba(20, 10, 8, 0.78)';
  ctx.fill();
  ctx.strokeStyle = hexAlpha(col, '99');
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(pt.x - size * 0.58, pt.y - size * 0.58);
  ctx.lineTo(pt.x + size * 0.58, pt.y + size * 0.58);
  ctx.moveTo(pt.x + size * 0.58, pt.y - size * 0.58);
  ctx.lineTo(pt.x - size * 0.58, pt.y + size * 0.58);
  ctx.strokeStyle = col;
  ctx.lineWidth = 3.0;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawRimTrail(ctx, cx, cy, R, curDeg, prevDeg, maxSpanDeg, col, reducedMotion = false) {
  if (reducedMotion || !Number.isFinite(curDeg)) return;
  let delta = prevDeg !== null && Number.isFinite(prevDeg) ? (curDeg - prevDeg) : 0;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;
  if (Math.abs(delta) < 0.35) return;
  const dir = delta >= 0 ? 1 : -1;
  const span = Math.min(maxSpanDeg, Math.max(8, Math.abs(delta) * 2.6));
  const steps = 6;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < steps; i++) {
    const f0 = i / steps;
    const f1 = (i + 1) / steps;
    const a0 = -degToRad(curDeg - dir * span * f0);
    const a1 = -degToRad(curDeg - dir * span * f1);
    ctx.beginPath();
    ctx.arc(cx, cy, R, a0, a1, dir > 0);
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.55 * (1 - f0 * 0.85);
    ctx.lineWidth = 6.0 * (1 - f0 * 0.65);
    ctx.stroke();
  }
  ctx.restore();
}

function evalQuadBezier(p0, p1, p2, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

function drawAnimatedJumpComet(ctx, startPt, ctrlPt, endPt, col, progress, reducedMotion = false, pal = null) {
  if (!startPt || !ctrlPt || !endPt) return;
  const t = reducedMotion ? 1 : clamp01Local(progress);
  ctx.save();
  if (!pal || !pal.isLight) {
    ctx.shadowColor = col;
    ctx.shadowBlur = 10;
  }
  ctx.beginPath();
  ctx.setLineDash([7, 5]);
  ctx.moveTo(startPt.x, startPt.y);
  ctx.quadraticCurveTo(ctrlPt.x, ctrlPt.y, endPt.x, endPt.y);
  ctx.strokeStyle = hexAlpha(col, reducedMotion ? 'cc' : '77');
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.setLineDash([]);

  const endDir = Math.atan2(endPt.y - ctrlPt.y, endPt.x - ctrlPt.x);
  drawArrowHead(ctx, endPt, endDir, 10, col);

  if (!reducedMotion) {
    const orbT = (t * 1.8) % 1;
    const samples = 14;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const s = Math.max(0, orbT - (samples - i) * 0.028);
      const pt = evalQuadBezier(startPt, ctrlPt, endPt, s);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.92;
    ctx.stroke();

    const orb = evalQuadBezier(startPt, ctrlPt, endPt, orbT);
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = pal && pal.isLight ? '#FFFFFF' : '#fff9ea';
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.restore();
}

function smoothstepLocal(u) {
  const x = clamp01Local(u);
  return x * x * (3 - 2 * x);
}

function ptOnScreenRim(cx, cy, R, deg) {
  const rad = degToRad(deg);
  return { x: cx + R * Math.cos(rad), y: cy - R * Math.sin(rad) };
}

function lerpAngleShortest(a0, a1, t) {
  const diff = ((((a1 - a0) % 360) + 540) % 360) - 180;
  return a0 + diff * t;
}

function drawFlashingTriangle(ctx, p1, p2, p3, col, pal, flash, lw = 3.4, reducedMotion = false) {
  if (!p1 || !p2 || !p3) return;
  const f = reducedMotion ? 0.68 : clamp01Local(flash);
  const fillAlpha = pal.isLight ? (0.16 + 0.30 * f) : (0.14 + 0.28 * f);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.closePath();
  ctx.globalAlpha = fillAlpha;
  ctx.fillStyle = col;
  ctx.fill();

  if (!reducedMotion && f > 0.15) {
    ctx.globalAlpha = 0.24 * f;
    ctx.strokeStyle = col;
    ctx.lineWidth = lw + 5;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  ctx.globalAlpha = 0.72 + 0.28 * f;
  ctx.strokeStyle = col;
  ctx.lineWidth = lw + (reducedMotion ? 0.4 : 1.8 * f);
  ctx.lineJoin = 'round';
  if (!pal.isLight && f > 0.2) {
    ctx.shadowColor = col;
    ctx.shadowBlur = 8 + 10 * f;
  }
  ctx.stroke();
  ctx.restore();
}

function drawFlashingSector(ctx, v, r, startDeg, sweepDeg, col, pal, flash, lw = 2.6) {
  if (!v || r <= 1) return;
  const f = clamp01Local(flash);
  const sRad = -degToRad(startDeg);
  const eRad = -degToRad(startDeg + sweepDeg);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(v.x, v.y);
  ctx.arc(v.x, v.y, r, sRad, eRad, true);
  ctx.closePath();
  ctx.globalAlpha = 0.16 + 0.26 * f;
  ctx.fillStyle = col;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(v.x, v.y, r, sRad, eRad, true);
  ctx.globalAlpha = 0.72 + 0.28 * f;
  ctx.strokeStyle = col;
  ctx.lineWidth = lw + 1.4 * f;
  if (!pal.isLight && f > 0.2) {
    ctx.shadowColor = col;
    ctx.shadowBlur = 6 + 8 * f;
  }
  ctx.stroke();
  ctx.restore();
}

function drawExcludedHollowDot(ctx, pt, r, col, pal, flash) {
  if (!pt) return;
  const f = clamp01Local(flash);
  ctx.save();
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, r + 4.5 + 3.5 * f, 0, Math.PI * 2);
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.22 + 0.34 * f;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
  ctx.fillStyle = pal.bg;
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.8 + 0.8 * f;
  ctx.stroke();
  ctx.restore();
}

function drawTourDirectorOverlays(ctx, sub, computed, layoutCtx, tourCue, reducedMotion) {
  if (!tourCue) return;
  const hasFx = Array.isArray(tourCue.activeEffects) && tourCue.activeEffects.length > 0;
  const hasBridge = Boolean(tourCue.stationBridge && tourCue.stationBridge.active);
  if (!hasFx && !hasBridge) return;
  const { toScreen, cx, cy, R, pal, pulse, isCompact } = layoutCtx;
  const O = toScreen(computed.O || { x: 0, y: 0 });
  const prevP = tourCue.prevParams || {};
  const phase = pulse * 0.85;

  // Station-boundary morph ghost overlays (0.7s zero-audio story transitions)
  if (hasBridge && !reducedMotion) {
    const br = tourCue.stationBridge;
    const t = smoothstepLocal(br.progress);
    const a = clamp01Local(br.alpha);
    if (br.kind === 'chords_to_angles' && a > 0.02) {
      const d1 = lerpAngleShortest(180, 215, t);
      const d2 = lerpAngleShortest(0, 325, t);
      const p1 = ptOnScreenRim(cx, cy, R, d1);
      const p2 = ptOnScreenRim(cx, cy, R, d2);
      ctx.save();
      ctx.globalAlpha = 0.65 * a;
      drawLine(ctx, O, p1, pal.gold, 4.0, [6, 4], pal.isLight ? 0 : 10);
      drawLine(ctx, O, p2, pal.gold, 4.0, [6, 4], pal.isLight ? 0 : 10);
      const arc = shortArcCCW(d1, d2);
      drawArcStroke(ctx, cx, cy, R + 4, arc.start, arc.sweep, pal.gold, 4.0, pal.isLight ? 0 : 10);
      drawDot(ctx, p1, 5.5, pal.gold, pal.bg, 1.4);
      drawDot(ctx, p2, 5.5, pal.gold, pal.bg, 1.4);
      ctx.restore();
    } else if (br.kind === 'cross_to_cyclic' && a > 0.02) {
      const fromAngs = [128, 218, 275, 322];
      const toAngs = [148, 222, 322, 35];
      const pts = fromAngs.map((fa, i) => ptOnScreenRim(cx, cy, R, lerpAngleShortest(fa, toAngs[i], t)));
      ctx.save();
      ctx.globalAlpha = 0.62 * a;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = hexAlpha(pal.cyan, pal.isLight ? '28' : '24');
      ctx.fill();
      ctx.strokeStyle = pal.gold;
      ctx.lineWidth = 3.0;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const pt of pts) drawDot(ctx, pt, 5.2, pal.cyan, pal.bg, 1.4);
      ctx.restore();
    } else if (br.kind === 'concyclic_to_tangent' && a > 0.02) {
      const deg = lerpAngleShortest(47, 0, t);
      const pRim = ptOnScreenRim(cx, cy, R, deg);
      const uR = normVec(pRim.x - cx, pRim.y - cy, 1, 0);
      const uT = { x: -uR.y, y: uR.x };
      const tanLen = 28 + 46 * t;
      ctx.save();
      ctx.globalAlpha = 0.68 * a;
      drawArcStroke(ctx, cx, cy, R + 4, 0, 360 * (1 - t * 0.55), pal.mint, 3.2, pal.isLight ? 0 : 8);
      drawLine(ctx, O, pRim, pal.violet, 3.2, [5, 4]);
      drawLine(
        ctx,
        { x: pRim.x - uT.x * tanLen, y: pRim.y - uT.y * tanLen },
        { x: pRim.x + uT.x * tanLen, y: pRim.y + uT.y * tanLen },
        pal.gold,
        3.2
      );
      drawDot(ctx, pRim, 6.5, pal.mint, pal.bg, 1.8);
      ctx.restore();
    }
  }

  if (!hasFx) return;

  const getPrevAngleDeg = (target) => {
    if (target === 'C') return prevP.cDeg;
    if (target === 'D') return prevP.dDeg;
    if (target === 'P') return prevP.pDeg;
    return null;
  };
  const getCurAngleDeg = (target) => {
    if (target === 'C') return computed.cDeg;
    if (target === 'D') return computed.dDeg;
    if (target === 'P') return computed.pDeg;
    return null;
  };

  for (const fx of tourCue.activeEffects) {
    const k = fx.kind;
    const p = clamp01Local(fx.progress);
    const u = clamp01Local(tourCue.localU || 0);

    if (k === 'rim_trail') {
      const col = getPalCol(pal, fx.col);
      drawRimTrail(ctx, cx, cy, R, getCurAngleDeg(fx.target), getPrevAngleDeg(fx.target), fx.spanDeg || 26, col, reducedMotion);
    } else if (k === 'spotlight_pt' && fx.target === 'O') {
      drawPulseRing(ctx, O, 12, getPalCol(pal, fx.col || 'coral'), phase, reducedMotion, 2.8);
    } else if (k === 'perp_build' && sub === 'perp') {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const M = toScreen(computed.M);
      if (u < 0.26) {
        const arcT = reducedMotion ? 1 : clamp01Local(u / 0.22);
        drawArcStroke(ctx, cx, cy, R, 90, 360 * arcT, pal.gold, 3.8, pal.isLight ? 0 : 12);
        const rT = reducedMotion ? 1 : clamp01Local((u - 0.08) / 0.16);
        if (rT > 0.01) {
          const tip = { x: O.x + (A.x - O.x) * rT, y: O.y + (A.y - O.y) * rT };
          drawLine(ctx, O, tip, pal.gold, 3.8, [], pal.isLight ? 0 : 10);
          if (rT < 1) drawDot(ctx, tip, 4.5, pal.gold, pal.bg, 1.2);
        }
      } else if (u < 0.48) {
        const chordT = reducedMotion ? 1 : clamp01Local((u - 0.26) / 0.11);
        const bTip = { x: A.x + (B.x - A.x) * chordT, y: A.y + (B.y - A.y) * chordT };
        drawLine(ctx, A, bTip, pal.creamLine, 4.2, [], pal.isLight ? 0 : 9);
        const dropT = reducedMotion ? 1 : clamp01Local((u - 0.33) / 0.13);
        if (dropT > 0.01) {
          const mTip = { x: O.x + (M.x - O.x) * dropT, y: O.y + (M.y - O.y) * dropT };
          drawLine(ctx, O, mTip, pal.pink, 4.2, [], pal.isLight ? 0 : 12);
          if (dropT < 1) drawDot(ctx, mTip, 5, pal.pink, pal.bg, 1.4);
          else drawPulseRing(ctx, M, 9, pal.pink, phase, reducedMotion, 2.5);
        }
      } else if (u < 0.64) {
        const pulseT = reducedMotion ? 0.5 : (u - 0.48) / 0.16;
        drawLine(ctx, A, M, pal.mint, 4.5, [], pal.isLight ? 0 : 10);
        drawLine(ctx, M, B, pal.mint, 4.5, [], pal.isLight ? 0 : 10);
        drawPulseRing(ctx, { x: (A.x + M.x) / 2, y: (A.y + M.y) / 2 }, 7, pal.mint, pulseT * 2, reducedMotion, 2.2);
        drawPulseRing(ctx, { x: (M.x + B.x) / 2, y: (M.y + B.y) / 2 }, 7, pal.mint, pulseT * 2, reducedMotion, 2.2);
      } else {
        // 3-4-5 △OMA spotlight: sequential edge chase (3 -> 4 -> 5) + breathing flash
        const t345 = clamp01Local((u - 0.64) / 0.36);
        const flash = reducedMotion ? 0.72 : (0.5 + 0.5 * Math.sin(phase * 7.5));
        drawFlashingTriangle(ctx, O, M, A, pal.gold, pal, flash, 3.4, reducedMotion);
        const omMid = { x: (O.x + M.x) / 2, y: (O.y + M.y) / 2 };
        const amMid = { x: (A.x + M.x) / 2, y: (A.y + M.y) / 2 };
        const oaMid = { x: (O.x + A.x) / 2, y: (O.y + A.y) / 2 };
        if (t345 < 0.18) {
          drawLine(ctx, O, M, pal.pink, 5.2, [], pal.isLight ? 0 : 12);
          drawPulseRing(ctx, omMid, 9, pal.pink, phase, reducedMotion, 2.5);
        } else if (t345 < 0.36) {
          drawLine(ctx, O, M, pal.pink, 4.6, [], pal.isLight ? 0 : 9);
          drawLine(ctx, A, M, pal.mint, 5.2, [], pal.isLight ? 0 : 12);
          drawPulseRing(ctx, amMid, 9, pal.mint, phase, reducedMotion, 2.5);
        } else if (t345 < 0.54) {
          drawLine(ctx, O, M, pal.pink, 4.4, [], pal.isLight ? 0 : 8);
          drawLine(ctx, A, M, pal.mint, 4.4, [], pal.isLight ? 0 : 8);
          drawLine(ctx, O, A, pal.gold, 5.4, [], pal.isLight ? 0 : 14);
          drawPulseRing(ctx, oaMid, 10, pal.gold, phase, reducedMotion, 2.6);
        } else {
          drawLine(ctx, O, M, pal.pink, 4.2 + 1.0 * flash, [], pal.isLight ? 0 : 9);
          drawLine(ctx, A, M, pal.mint, 4.2 + 1.0 * flash, [], pal.isLight ? 0 : 9);
          drawLine(ctx, O, A, pal.gold, 4.5 + 1.2 * flash, [], pal.isLight ? 0 : 12);
        }
        drawRightAngle(ctx, M, O, A, (isCompact ? 11 : 15) + (reducedMotion ? 0 : 2.5 * flash), pal.pink, 2.8 + (reducedMotion ? 0 : flash));
      }
    } else if (k === 'perp_shift_arrow' && sub === 'perp') {
      const P = toScreen(computed.P);
      const dist = Math.hypot(P.x - O.x, P.y - O.y);
      if (dist > 8) {
        drawLine(ctx, O, P, pal.coral, 2.6, [5, 4], pal.isLight ? 0 : 6);
        drawArrowHead(ctx, P, Math.atan2(P.y - O.y, P.x - O.x), 9, pal.coral);
        drawPulseRing(ctx, P, 12, pal.coral, phase, reducedMotion, 2.2);
      }
    } else if (k === 'perp_off_split' && sub === 'perp' && computed.offCentre) {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const F = toScreen(computed.F);
      const M = toScreen(computed.M);
      const P = toScreen(computed.P);
      const fA = reducedMotion ? 0.72 : (0.5 + 0.5 * Math.sin(phase * 6.5));
      const fB = reducedMotion ? 0.72 : (1 - fA);
      drawLine(ctx, O, M, hexAlpha(pal.mint, '88'), 2.0, [5, 4]);
      drawPulseRing(ctx, M, 8, pal.mint, phase, reducedMotion, 2.0);
      drawLine(ctx, A, F, pal.coral, 3.6 + 2.8 * fA, [], pal.isLight ? 0 : 6 + 10 * fA);
      drawLine(ctx, F, B, pal.amber, 3.6 + 2.8 * fB, [], pal.isLight ? 0 : 6 + 10 * fB);
      drawPulseRing(ctx, O, 10, pal.mint, phase, reducedMotion, 2.1);
      drawPulseRing(ctx, P, 12, pal.coral, phase + 0.35, reducedMotion, 2.3);
    } else if (k === 'equal_orbit_trail' && sub === 'equal') {
      drawRimTrail(ctx, cx, cy, R, computed.cDeg, prevP.chordC, 30, pal.mint, reducedMotion);
      drawRimTrail(ctx, cx, cy, R, computed.dDeg, prevP.chordC !== undefined ? prevP.chordC + (computed.effSpan || 100) : null, 30, pal.mint, reducedMotion);
    } else if (k === 'equal_dist_pulse' && sub === 'equal') {
      const A = toScreen(computed.A);
      const C = toScreen(computed.C);
      const M1 = toScreen(computed.M1);
      const M2 = toScreen(computed.M2);
      const flash = reducedMotion ? 0.68 : (0.5 + 0.5 * Math.sin(phase * 6.5));
      drawFlashingTriangle(ctx, O, M1, A, pal.pink, pal, flash, 2.8, reducedMotion);
      drawFlashingTriangle(ctx, O, M2, C, pal.mint, pal, flash, 2.8, reducedMotion);
      drawLine(ctx, O, A, pal.gold, 2.6 + 1.0 * flash, []);
      drawLine(ctx, O, C, pal.gold, 2.6 + 1.0 * flash, []);
      drawRightAngle(ctx, M1, O, A, isCompact ? 9 : 12, pal.pink, 2.4);
      drawRightAngle(ctx, M2, O, C, isCompact ? 9 : 12, pal.mint, 2.4);
      drawPulseRing(ctx, M1, 8, pal.mint, phase, reducedMotion, 2.2);
      drawPulseRing(ctx, M2, 8, pal.mint, phase + 0.25, reducedMotion, 2.2);
    } else if (k === 'closer_chord_glow' && sub === 'equal') {
      const C = toScreen(computed.C);
      const D = toScreen(computed.D);
      const M2 = toScreen(computed.M2);
      drawLine(ctx, C, D, pal.amber, 4.6, [], pal.isLight ? 0 : 10);
      drawPulseRing(ctx, M2, 8, pal.amber, phase, reducedMotion, 2.1);
    } else if (k === 'equal_diameter_glow' && sub === 'equal') {
      const C = toScreen(computed.C);
      const D = toScreen(computed.D);
      drawLine(ctx, C, D, pal.gold, 5.2, [], pal.isLight ? 0 : 14);
      drawPulseRing(ctx, O, 13, pal.gold, phase, reducedMotion, 2.6);
    } else if (k === 'bisect_build' && sub === 'bisect' && !computed.isParallel) {
      const b1 = computed.showBisect1 !== false;
      const b2 = computed.showBisect2 !== false;
      const M1 = toScreen(computed.M1);
      const M2 = toScreen(computed.M2);
      const end1 = { x: O.x + computed.L1.dir.x * R * 1.15, y: O.y - computed.L1.dir.y * R * 1.15 };
      const beg1 = { x: O.x - computed.L1.dir.x * R * 1.15, y: O.y + computed.L1.dir.y * R * 1.15 };
      const end2 = { x: O.x + computed.L2.dir.x * R * 1.15, y: O.y - computed.L2.dir.y * R * 1.15 };
      const beg2 = { x: O.x - computed.L2.dir.x * R * 1.15, y: O.y + computed.L2.dir.y * R * 1.15 };
      if (b1 && !b2) {
        drawLine(ctx, beg1, end1, pal.bisect1, 3.8, [7, 5], pal.isLight ? 0 : 10);
        drawPulseRing(ctx, M1, 8, pal.bisect1, phase, reducedMotion, 2.2);
      } else if (!b1 && b2) {
        drawLine(ctx, beg2, end2, pal.bisect2, 3.8, [7, 5], pal.isLight ? 0 : 10);
        drawPulseRing(ctx, M2, 8, pal.bisect2, phase, reducedMotion, 2.2);
      } else if (b1 && b2) {
        drawLine(ctx, beg1, end1, pal.bisect1, 3.0, [7, 5], pal.isLight ? 0 : 8);
        drawLine(ctx, beg2, end2, pal.bisect2, 3.0, [7, 5], pal.isLight ? 0 : 8);
        drawPulseRing(ctx, O, 13, pal.gold, phase, reducedMotion, 2.6);
      }
    } else if (k === 'bisect_lock_O' && sub === 'bisect' && !computed.isParallel && computed.showBisect1 !== false && computed.showBisect2 !== false) {
      const flash = reducedMotion ? 0.72 : (0.5 + 0.5 * Math.sin(phase * 6.0));
      drawPulseRing(ctx, O, 12 + 4 * flash, pal.gold, phase, reducedMotion, 2.6);
      drawPulseRing(ctx, O, 7, pal.bisect1, phase + 0.3, reducedMotion, 2.0);
    } else if (k === 'centre_arc_pulse' && sub === 'centre') {
      const pulseLw = reducedMotion ? 6.5 : (5.2 + 2.2 * Math.sin(phase * 5));
      drawArcStroke(ctx, cx, cy, R, computed.subtStart, computed.subtSweep, pal.gold, pulseLw, pal.isLight ? 0 : 12);
    } else if (k === 'centre_2x_pair' && sub === 'centre') {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const C = toScreen(computed.C);
      const f = reducedMotion ? 0.72 : (0.5 + 0.5 * Math.sin(phase * 6.5));
      const fCent = p < 0.45 ? f : f;
      const fInsc = p < 0.45 ? (reducedMotion ? 0.72 : 1 - f) : f;
      drawFlashingSector(ctx, O, isCompact ? 26 : 42, computed.subtStart, computed.subtSweep, pal.gold, pal, fCent, 2.6);
      const sC = shortArcCCW(screenAngleDeg(C, A), screenAngleDeg(C, B));
      drawFlashingSector(ctx, C, isCompact ? 22 : 34, sC.start, sC.sweep, pal.coral, pal, fInsc, 2.6);
    } else if (k === 'reflex_inner_x' && sub === 'centre') {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const sInner = shortArcCCW(screenAngleDeg(O, A), screenAngleDeg(O, B));
      const rIn = isCompact ? 26 : 44;
      const fWarn = reducedMotion ? 0.7 : (0.5 + 0.5 * Math.sin(phase * 7.0));
      drawFlashingSector(ctx, O, rIn, sInner.start, sInner.sweep, pal.coral, pal, fWarn, 2.2);
      const xPt = bisectPoint(O, A, B, isCompact ? 22 : 34);
      const fade = reducedMotion ? 0.92 : (p < 0.85 ? 1 : clamp01Local((1 - p) / 0.15));
      drawVectorCross(ctx, xPt, isCompact ? 8 : 11, pal.coral, pal, fade);
    } else if (k === 'reflex_outer_sweep' && sub === 'centre') {
      const sweepT = reducedMotion ? 1 : clamp01Local(p / 0.50);
      const flash = reducedMotion ? 0.74 : (0.5 + 0.5 * Math.sin(phase * 6.5));
      drawArcStroke(ctx, cx, cy, R + 7, computed.subtStart, computed.subtSweep * sweepT, pal.gold, 3.8 + 1.4 * flash, pal.isLight ? 0 : 12);
      drawFlashingSector(ctx, O, isCompact ? 24 : 44, computed.subtStart, computed.subtSweep * sweepT, pal.gold, pal, flash, 2.8);
    } else if (k === 'semi_diam_glow' && sub === 'semi') {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      drawLine(ctx, A, B, pal.gold, 4.8, [], pal.isLight ? 0 : 12);
      drawPulseRing(ctx, O, 10, pal.gold, phase, reducedMotion, 2.2);
    } else if (k === 'semi_tri_flash' && sub === 'semi') {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const C = toScreen(computed.C);
      const flash = reducedMotion ? 0.65 : (0.5 + 0.5 * Math.sin(phase * 6.0));
      drawFlashingTriangle(ctx, A, C, B, pal.cyan, pal, flash * 0.78, 2.8, reducedMotion);
      drawRightAngle(ctx, C, A, B, (isCompact ? 11 : 15) + (reducedMotion ? 0 : 2.0 * flash), pal.gold, 2.6 + (reducedMotion ? 0 : 0.8 * flash));
    } else if (k === 'semi_excl_pulse' && sub === 'semi') {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const flash = reducedMotion ? 0.72 : (0.5 + 0.5 * Math.sin(phase * 7.0));
      drawExcludedHollowDot(ctx, A, 7.5, pal.coral, pal, flash);
      drawExcludedHollowDot(ctx, B, 7.5, pal.coral, pal, flash);
      drawPulseRing(ctx, A, 12, pal.coral, phase, reducedMotion, 2.4);
      drawPulseRing(ctx, B, 12, pal.coral, phase + 0.35, reducedMotion, 2.4);
    } else if (k === 'same_twin_pulse' && sub === 'same') {
      const C = toScreen(computed.C);
      const D = toScreen(computed.D);
      drawPulseRing(ctx, C, 12, pal.mint, phase, reducedMotion, 2.1);
      drawPulseRing(ctx, D, 12, pal.cyan, phase, reducedMotion, 2.1);
    } else if (k === 'same_chord_cross' && sub === 'same') {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      drawLine(ctx, A, B, pal.coral, 4.4, [8, 5], pal.isLight ? 0 : 10);
      drawRimTrail(ctx, cx, cy, R, computed.dDeg, prevP.dDeg, 36, pal.coral, reducedMotion);
    } else if (k === 'same_opp_pulse' && sub === 'same') {
      const C = toScreen(computed.C);
      const D = toScreen(computed.D);
      drawPulseRing(ctx, C, 13, pal.mint, phase, reducedMotion, 2.2);
      drawPulseRing(ctx, D, 13, pal.coral, phase + 0.4, reducedMotion, 2.4);
    } else if (k === 'cyclic_4pts_pulse' && sub === 'opp' && !computed.trapOABC) {
      ['A', 'B', 'C', 'D'].forEach((id, idx) => {
        drawPulseRing(ctx, toScreen(computed[id]), 11, pal.amber, phase + idx * 0.2, reducedMotion, 2.0);
      });
    } else if (k === 'opp_pair_pulse' && sub === 'opp' && !computed.trapOABC) {
      const sPts = computed.orderedPts.map((pt) => toScreen(pt));
      const flash = reducedMotion ? 0.74 : (0.5 + 0.5 * Math.sin(phase * 6.5));
      const rSec = isCompact ? 24 : 38;
      const pairIdx = p < 0.5 ? [0, 2] : [1, 3];
      const pairCol = p < 0.5 ? pal.gold : pal.cyan;
      for (const idx of pairIdx) {
        const v = sPts[idx];
        const prevV = sPts[(idx + 3) % 4];
        const nextV = sPts[(idx + 1) % 4];
        const arc = shortArcCCW(screenAngleDeg(v, prevV), screenAngleDeg(v, nextV));
        drawFlashingSector(ctx, v, rSec, arc.start, arc.sweep, pairCol, pal, flash, 2.6);
        drawPulseRing(ctx, v, 13, pairCol, phase, reducedMotion, 2.3);
      }
    } else if (k === 'oabc_faux_link' && sub === 'opp' && computed.trapOABC) {
      const B = toScreen(computed.B);
      const fauxEnd = reducedMotion ? B : { x: O.x + (B.x - O.x) * Math.min(1, p * 1.4), y: O.y + (B.y - O.y) * Math.min(1, p * 1.4) };
      drawLine(ctx, O, fauxEnd, pal.coral, 2.6, [6, 5], pal.isLight ? 0 : 8);
    } else if (k === 'oabc_red_x' && sub === 'opp' && computed.trapOABC) {
      const B = toScreen(computed.B);
      drawLine(ctx, O, B, hexAlpha(pal.coral, 'aa'), 2.4, [6, 5]);
      const tX = isCompact ? 0.40 : 0.46;
      const midOB = { x: O.x + (B.x - O.x) * tX, y: O.y + (B.y - O.y) * tX };
      drawVectorCross(ctx, midOB, isCompact ? 7.5 : 11, pal.coral, pal, 0.96);
      drawPulseRing(ctx, O, 13, pal.coral, phase, reducedMotion, 2.8);
      // Dashed radial gap arrow from O toward the rim away from B
      const uGap = normVec(O.x - B.x, O.y - B.y, 0, 1);
      const rimPt = { x: O.x + uGap.x * (R - 4), y: O.y + uGap.y * (R - 4) };
      drawLine(ctx, O, rimPt, hexAlpha(pal.coral, 'cc'), 2.0, [4, 4]);
      drawArrowHead(ctx, rimPt, Math.atan2(uGap.y, uGap.x), 8, pal.coral);
    } else if (k === 'oabc_twice_glow' && sub === 'opp' && computed.trapOABC) {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const C = toScreen(computed.C);
      drawLine(ctx, O, A, pal.gold, 4.0, [], pal.isLight ? 0 : 10);
      drawLine(ctx, O, C, pal.gold, 4.0, [], pal.isLight ? 0 : 10);
      drawPulseRing(ctx, B, 13, pal.cyan, phase, reducedMotion, 2.3);
      drawPulseRing(ctx, O, 16, pal.gold, phase + 0.3, reducedMotion, 2.4);
      drawRimTrail(ctx, cx, cy, R, computed.bDeg, prevP.bDeg, 24, pal.cyan, reducedMotion);
    } else if (k === 'ext_ray_extend' && sub === 'ext') {
      const B = toScreen(computed.B);
      const C = toScreen(computed.C);
      const E = toScreen(computed.E);
      const E_d = clipRayToRect(C, E, layoutCtx.safeRect, 28);
      const tip = reducedMotion ? E_d : { x: C.x + (E_d.x - C.x) * p, y: C.y + (E_d.y - C.y) * p };
      drawLine(ctx, B, C, pal.orange, 3.6);
      drawLine(ctx, C, tip, pal.gold, 4.0, [], pal.isLight ? 0 : 10);
    } else if (k === 'ext_opp_link' && sub === 'ext') {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const C = toScreen(computed.C);
      const D = toScreen(computed.D);
      const E = toScreen(computed.E);
      const pA = bisectPoint(A, B, D, isCompact ? 20 : 34);
      const pC = bisectPoint(C, D, E, isCompact ? 20 : 34);
      const ctrl = { x: (pA.x + pC.x) * 0.5, y: (pA.y + pC.y) * 0.5 - 24 };
      drawAnimatedJumpComet(ctx, pC, ctrl, pA, pal.gold, p, reducedMotion, pal);
    } else if (k === 'ext_adj_bridge' && sub === 'ext') {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const C = toScreen(computed.C);
      const D = toScreen(computed.D);
      const E = toScreen(computed.E);
      const flash = reducedMotion ? 0.72 : (0.5 + 0.5 * Math.sin(phase * 6.5));
      const sAdj = shortArcCCW(screenAngleDeg(C, B), screenAngleDeg(C, D));
      drawFlashingSector(ctx, C, isCompact ? 24 : 38, sAdj.start, sAdj.sweep, pal.cyan, pal, flash, 2.5);
      if (p < 0.5) {
        const sIntOpp = shortArcCCW(screenAngleDeg(A, B), screenAngleDeg(A, D));
        drawFlashingSector(ctx, A, isCompact ? 22 : 36, sIntOpp.start, sIntOpp.sweep, pal.gold, pal, flash, 2.6);
      } else {
        const sExt = shortArcCCW(screenAngleDeg(C, D), screenAngleDeg(C, E));
        drawFlashingSector(ctx, C, isCompact ? 24 : 38, sExt.start, sExt.sweep, pal.gold, pal, flash, 2.6);
        const E_d = clipRayToRect(C, E, layoutCtx.safeRect, 28);
        drawLine(ctx, B, E_d, pal.gold, 3.8, [], pal.isLight ? 0 : 8);
      }
    } else if (k === 'concyclic_gap_warn' && sub === 'concyclic' && !computed.isConcyclic) {
      const D = toScreen(computed.D);
      const snapS = computed.snapD ? toScreen(computed.snapD) : null;
      drawPulseRing(ctx, D, 13, pal.coral, phase, reducedMotion, 2.4);
      if (snapS) {
        drawLine(ctx, D, snapS, pal.coral, 2.4, [4, 4]);
        drawArrowHead(ctx, snapS, Math.atan2(snapS.y - D.y, snapS.x - D.x), 8, pal.coral);
      }
    } else if (k === 'concyclic_shockwave' && sub === 'concyclic') {
      const rippleR = reducedMotion ? R + 8 : (R + p * 30);
      const rippleA = reducedMotion ? 0.55 : clamp01Local((1 - p) * 0.95);
      ctx.save();
      ctx.globalAlpha = rippleA;
      ctx.beginPath();
      ctx.arc(cx, cy, rippleR, 0, Math.PI * 2);
      ctx.strokeStyle = pal.gold;
      ctx.lineWidth = reducedMotion ? 3.0 : (5.0 * (1 - p * 0.55));
      ctx.stroke();
      ctx.restore();
      drawArcStroke(ctx, cx, cy, R, 0, 360 * (reducedMotion ? 1 : clamp01Local(p * 1.4)), pal.mint, 4.4, pal.isLight ? 0 : 12);
    } else if (k === 'concyclic_lock_glow' && sub === 'concyclic' && computed.isConcyclic) {
      const D = toScreen(computed.D);
      drawPulseRing(ctx, D, 13, pal.mint, phase, reducedMotion, 2.4);
    } else if (k === 'rad_contact_ping' && sub === 'rad') {
      drawPulseRing(ctx, toScreen(computed.P), 12, pal.violet, phase, reducedMotion, 2.6);
    } else if (k === 'rad_90_pulse' && sub === 'rad') {
      const P = toScreen(computed.P);
      const T2 = toScreen(computed.T2);
      drawRightAngle(ctx, P, O, T2, isCompact ? 13 : 18, pal.gold, 3.0);
    } else if (k === 'kite_equal_pulse' && sub === 'kite') {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const K = toScreen(computed.K);
      const flash = reducedMotion ? 0.72 : (0.5 + 0.5 * Math.sin(phase * 6.5));
      const fTop = flash;
      const fBot = p < 0.5 ? (reducedMotion ? 0.72 : 1 - flash) : flash;
      drawFlashingTriangle(ctx, O, A, K, pal.gold, pal, fTop, 2.8, reducedMotion);
      drawFlashingTriangle(ctx, O, B, K, pal.teal, pal, fBot, 2.8, reducedMotion);
      drawLine(ctx, O, K, pal.gold, 2.8, [6, 4], pal.isLight ? 0 : 8);
      drawLine(ctx, A, K, pal.gold, 4.6, [], pal.isLight ? 0 : 10);
      drawLine(ctx, B, K, pal.gold, 4.6, [], pal.isLight ? 0 : 10);
    } else if (k === 'kite_90_flash' && sub === 'kite') {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const K = toScreen(computed.K);
      drawRightAngle(ctx, A, O, K, isCompact ? 11 : 15, pal.gold, 3.0);
      drawRightAngle(ctx, B, O, K, isCompact ? 11 : 15, pal.gold, 3.0);
      drawPulseRing(ctx, A, 9, pal.gold, phase, reducedMotion, 2.0);
      drawPulseRing(ctx, B, 9, pal.gold, phase, reducedMotion, 2.0);
    } else if (k === 'kite_180_pulse' && sub === 'kite') {
      const K = toScreen(computed.K);
      drawPulseRing(ctx, O, 13, pal.gold, phase, reducedMotion, 2.4);
      drawPulseRing(ctx, K, 13, pal.teal, phase, reducedMotion, 2.4);
    } else if (k === 'alt_ext_callback' && sub === 'alt' && !computed.isAtLimit) {
      const P = toScreen(computed.P);
      const Q = toScreen(computed.Q);
      const Rpt = toScreen(computed.R);
      const S = toScreen(computed.S);
      const E = toScreen(computed.E);
      const flash = reducedMotion ? 0.7 : (0.5 + 0.5 * Math.sin(phase * 6.5));
      const sExt = shortArcCCW(screenAngleDeg(P, E), screenAngleDeg(P, Q));
      const sOpp = shortArcCCW(screenAngleDeg(Rpt, S), screenAngleDeg(Rpt, Q));
      drawFlashingSector(ctx, P, isCompact ? 22 : 34, sExt.start, sExt.sweep, pal.amber, pal, flash, 2.4);
      drawFlashingSector(ctx, Rpt, isCompact ? 22 : 34, sOpp.start, sOpp.sweep, pal.amber, pal, flash, 2.4);
      const p1 = bisectPoint(P, E, Q, isCompact ? 20 : 32);
      const p2 = bisectPoint(Rpt, S, Q, isCompact ? 20 : 32);
      drawLine(ctx, p1, p2, hexAlpha(pal.amber, 'aa'), 2.0, [5, 5]);
    } else if (k === 'alt_secant_trail' && sub === 'alt' && !computed.isAtLimit) {
      const S = toScreen(computed.S);
      const P = toScreen(computed.P);
      const aS = normDeg(radToDeg(Math.atan2(-(S.y - cy), S.x - cx)));
      const aP = normDeg(radToDeg(Math.atan2(-(P.y - cy), P.x - cx)));
      const arc = shortArcCCW(aS, aP);
      drawArcStroke(ctx, cx, cy, R, arc.start, arc.sweep, pal.cyan, 5.2, pal.isLight ? 0 : 12);
      drawPulseRing(ctx, S, 11, pal.cyan, phase, reducedMotion, 2.2);
    } else if (k === 'alt_tangent_lock' && sub === 'alt') {
      const P = toScreen(computed.P);
      drawPulseRing(ctx, P, 13, pal.gold, phase, reducedMotion, 2.8);
    } else if (k === 'alt_jump_arrow' && sub === 'alt' && computed.isAtLimit) {
      const P = toScreen(computed.P);
      const Q = toScreen(computed.Q);
      const Rpt = toScreen(computed.R);
      const T_L = toScreen(computed.T_L);
      const T_R = toScreen(computed.T_R);
      const isRight = computed.side === 'right';
      const tanIsRight = computed.activeTanSide === 'right';
      const chordEnd = isRight ? Q : Rpt;
      const tanRay = tanIsRight ? T_R : T_L;
      const oppVert = isRight ? Rpt : Q;
      const uOP = normVec(P.x - cx, P.y - cy, 0, 1);
      const uPT = normVec(tanRay.x - P.x, tanRay.y - P.y, tanIsRight ? 1 : -1, 0);
      const startPt = bisectPoint(P, tanRay, chordEnd, isCompact ? 20 : 36);
      const endPt = bisectPoint(oppVert, P, chordEnd, isCompact ? 22 : 42);
      const midPt = {
        x: (startPt.x + endPt.x) * 0.5 + uPT.x * 16 + uOP.x * 8,
        y: (startPt.y + endPt.y) * 0.5 + uPT.y * 16 + uOP.y * 8,
      };
      drawAnimatedJumpComet(ctx, startPt, midPt, endPt, pal.gold, p, reducedMotion, pal);
      drawPulseRing(ctx, oppVert, 13, pal.gold, phase, reducedMotion, 2.2);
    } else if (k === 'alt_wrong_adj_x' && sub === 'alt' && computed.isAtLimit) {
      const P = toScreen(computed.P);
      const Q = toScreen(computed.Q);
      const Rpt = toScreen(computed.R);
      const isRight = computed.side === 'right';
      const adjVert = isRight ? Q : Rpt;
      const oppVert = isRight ? Rpt : Q;
      const xPt = bisectPoint(adjVert, P, oppVert, isCompact ? 22 : 34);
      const fade = reducedMotion ? 0.90 : (p < 0.85 ? 1 : clamp01Local((1 - p) / 0.15));
      drawVectorCross(ctx, xPt, isCompact ? 7.5 : 10, pal.coral, pal, fade);
    } else if (k === 'tour_finale_halo') {
      const sweepT = reducedMotion ? 1 : clamp01Local(p / 0.85);
      drawArcStroke(ctx, cx, cy, R + 5, 90, 360 * sweepT, pal.gold, 3.6, pal.isLight ? 0 : 12);
    }
  }
}

export function renderMainCanvas(canvas, ctx, state, computed, opts = {}) {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(240, rect.width || 600);
  const h = Math.max(240, rect.height || 460);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const targetW = Math.round(w * dpr);
  const targetH = Math.round(h * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const pal = getPalette(state.theme);
  const lang = state.lang === 'en' ? 'en' : 'zh-HK';
  const activeHandle = opts.activeHandle || null;
  const pulse = opts.pulseTime || 0;
  const tourCue = opts.tourCue || null;
  const reducedMotion = Boolean(opts.reducedMotion);

  drawBackground(ctx, w, h, pal);

  // Strict equal aspect ratio (sx === sy) with Cinema Stage safe zones & zoom
  const rWorld = computed.r || 5;
  const sub = state.sub;
  const zoom = clamp(Number(opts.zoom) || 1, 0.7, 1.5);
  const hasFloatingTele = Boolean(opts.hasFloatingTele);
  const hasMascot = Boolean(opts.hasMascot);
  const hasTopBanner =
    (sub === 'perp' && computed.offCentre) ||
    sub === 'equal' ||
    sub === 'bisect' ||
    sub === 'same' ||
    sub === 'opp' ||
    sub === 'concyclic' ||
    (sub === 'alt' && !computed.isAtLimit);
  let topBanner = null;

  const domObstacles = Array.isArray(opts.domObstacles) ? opts.domObstacles : [];
  const annot = new AnnotationManager(ctx, w, h, domObstacles);

  const isNarrow = w < 760;
  const isShort = h < 260;
  const reasonObs = domObstacles.find((o) => o.sel === '#reason-bar');
  const topPad = isShort ? (hasTopBanner ? 38 : 26) : (hasTopBanner ? (isNarrow ? 94 : 60) : (isNarrow ? 54 : 44));
  const baseBotPad = isShort ? 48 : (isNarrow ? 56 : 62);
  const botPad = reasonObs ? Math.max(baseBotPad, Math.round(h - reasonObs.top + 8)) : baseBotPad;
  const leftPad = hasMascot ? 88 : 18;
  const rightPad = hasFloatingTele ? 256 : 18;
  const availW = Math.max(150, w - leftPad - rightPad);
  const availH = Math.max(110, h - topPad - botPad);
  const availMin = Math.min(availW, availH);

  let cx = leftPad + availW * 0.5;
  let cy = topPad + availH * 0.5;
  let baseR = availMin * 0.40;

  if (sub === 'kite') {
    baseR = availMin * 0.34;
    cx = leftPad + availW * (isNarrow ? 0.36 : 0.40);
  } else if (sub === 'concyclic') {
    baseR = availMin * 0.35;
  } else if (sub === 'ext') {
    baseR = availMin * 0.36;
    cx = leftPad + availW * 0.45;
  } else if (sub === 'alt') {
    baseR = availMin * (computed.isAtLimit ? 0.38 : 0.36);
  } else if (sub === 'rad') {
    baseR = availMin * 0.36;
  } else if (hasTopBanner) {
    baseR = availMin * 0.37;
  }

  let R = clamp(baseR * zoom, 36, Math.max(42, availMin * 0.54));

  if (sub === 'kite') {
    const kxn = (computed.kx || 0) / rWorld;
    const kyn = (computed.ky || 0) / rWorld;
    let maxR = R;
    if (kxn > 0.01) maxR = Math.min(maxR, ((w - rightPad - 28) - cx) / kxn);
    if (kxn < -0.01) maxR = Math.min(maxR, (cx - (leftPad + 28)) / (-kxn));
    if (kyn > 0.01) maxR = Math.min(maxR, (cy - (topPad + 24)) / kyn);
    if (kyn < -0.01) maxR = Math.min(maxR, ((h - botPad - 24) - cy) / (-kyn));
    R = Math.max(36, maxR);
  }

  const isCompact = R < 100 || isShort;
  const safeRect = {
    left: leftPad + 14,
    top: topPad + 10,
    right: w - rightPad - 14,
    bottom: reasonObs ? Math.min(h - 14, reasonObs.top - 14) : (h - botPad - 6),
  };
  const rotVec = (u, deg) => {
    const r = degToRad(deg);
    const c = Math.cos(r);
    const s = Math.sin(r);
    return { x: u.x * c - u.y * s, y: u.x * s + u.y * c };
  };
  const vFs = isCompact ? 12 : 14;
  const vGap = isCompact ? 13.5 : 14;
  const addRadVert = (id, pt, text, col = pal.ink, ownHandle = null, fs = vFs) => {
    const p0 = annot.radialLabelPos(pt, cx, cy, text, fs, vGap);
    const c1 = annot.radialLabelPos(pt, rotVec(p0.u, 22), 0, text, fs, vGap, true);
    const c2 = annot.radialLabelPos(pt, rotVec(p0.u, -22), 0, text, fs, vGap, true);
    const c3 = annot.radialLabelPos(pt, { x: -p0.u.x, y: -p0.u.y }, 0, text, fs, vGap + 2, true);
    annot.addVertexLabel({
      id,
      x: p0.x,
      y: p0.y,
      text,
      col,
      pal,
      fs,
      ownHandle,
      anchorPt: pt,
      candidates: [
        { x: c1.x, y: c1.y },
        { x: c2.x, y: c2.y },
        { x: c3.x, y: c3.y },
      ],
    });
  };

  const sx = R / rWorld;
  const sy = sx; // STRICT EQUAL ASPECT CONTRACT
  const toScreen = (pt) => ({ x: cx + pt.x * sx, y: cy - pt.y * sy });
  const handles = [];
  const pushHandle = (id, sPt, kind, hitR = 24) => {
    handles.push({ id, x: sPt.x, y: sPt.y, kind, hitR });
    annot.addPointObstacle(sPt.x, sPt.y, 13.5, id, true);
  };

  const O = toScreen(computed.O || { x: 0, y: 0 });
  const circleStroke = sub === 'concyclic' ? pal.circleSoft : pal.circle;
  const circleDash = sub === 'concyclic' && !computed.isConcyclic ? [7, 5] : [];
  drawCircle(ctx, cx, cy, R, circleStroke, sub === 'concyclic' ? 2.0 : 2.5, pal.circleGlow, circleDash);

  // Subtle origin marker (hidden during Two Perp. Bisectors blind test)
  if (!(sub === 'bisect' && computed.hideCentre)) {
    drawDot(ctx, O, 4.2, pal.gold, pal.bg, 1.4);
    annot.addPointObstacle(O.x, O.y, 6, 'O', false);
  }

  /* ------------ STATION 1: perp / equal ------------ */
  if (sub === 'perp') {
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const M = toScreen(computed.M);
    const P = toScreen(computed.P);
    const F = toScreen(computed.F);
    const col = pal.pink;
    const uAB = normVec(B.x - A.x, B.y - A.y, 1, 0);
    const distOMPx = Math.hypot(M.x - O.x, M.y - O.y);
    let uOut = distOMPx > 2 ? normVec(M.x - O.x, M.y - O.y, 0, 1) : { x: -uAB.y, y: uAB.x };
    if (distOMPx <= 2 && uOut.y < 0) uOut = { x: -uOut.x, y: -uOut.y };

    drawLine(ctx, O, A, hexAlpha(pal.gold, '55'), 1.5, [4, 4]);
    drawLine(ctx, O, B, hexAlpha(pal.gold, '55'), 1.5, [4, 4]);
    drawLine(ctx, A, B, pal.creamLine, 2.9);

    if (computed.offCentre) {
      drawLine(ctx, O, M, hexAlpha(pal.mint, '66'), 1.6, [4, 4]);
      drawRightAngle(ctx, M, O, A, 10, hexAlpha(pal.mint, '88'), 1.6);
      if (!computed.footOnSegment) {
        const extFrom = computed.footT < 0 ? A : B;
        drawLine(ctx, extFrom, F, hexAlpha(pal.coral, 'aa'), 1.9, [5, 4]);
      }
      const pfCol = computed.isThroughCentre ? pal.mint : computed.isBisected ? pal.amber : pal.coral;
      const refEnd = Math.hypot(A.x - F.x, A.y - F.y) >= Math.hypot(B.x - F.x, B.y - F.y) ? A : B;
      drawLine(ctx, P, F, pfCol, 2.8, [], pal.isLight ? 0 : 6);
      drawRightAngle(ctx, F, P, refEnd, 12, pfCol, 2.2);
      drawDot(ctx, F, 4.5, pfCol, pal.bg, 1.2);
      annot.addPointObstacle(F.x, F.y, 7, 'F', false);
      drawDragHandle(ctx, P, pfCol, pal, activeHandle === 'P', pulse);
      pushHandle('P', P, 'point');

      const uPF = normVec(P.x - F.x, P.y - F.y, 0, -1);
      const pLbl = annot.radialLabelPos(P, uPF, 0, 'P', isCompact ? 12 : 13.5, 12, true);
      annot.addVertexLabel({
        id: 'P',
        x: pLbl.x,
        y: pLbl.y,
        text: 'P',
        col: pfCol,
        pal,
        fs: isCompact ? 12 : 13.5,
        ownHandle: 'P',
        candidates: [
          { x: P.x, y: P.y - 22 },
          { x: P.x - 22, y: P.y },
          { x: P.x + 22, y: P.y },
        ],
      });

      const dp = computed.isBisected ? 2 : sepDp(computed.distAF, computed.distFB, 2);
      const pillFs = isCompact ? 10 : 11.2;
      const pillText = `AF=${formatNum(computed.distAF, dp)} ${computed.isBisected ? '=' : '≠'} FB=${formatNum(computed.distFB, dp)}`;
      const pillSz = measurePillSize(ctx, pillText, pillFs);
      const halfW = pillSz.w / 2;
      const halfH = pillSz.h / 2;
      let pillX = F.x + uOut.x * (halfH + 14);
      let pillY = F.y + uOut.y * (halfH + 14);
      let pillCands = [
        { x: F.x - uOut.x * (halfH + 16), y: F.y - uOut.y * (halfH + 16) },
        { x: M.x + uOut.x * (halfH + 16), y: M.y + uOut.y * (halfH + 16) },
      ];
      if (!computed.footOnSegment) {
        const uExt = normVec(F.x - M.x, F.y - M.y, uAB.x, uAB.y);
        const push = Math.abs(uExt.x) * (halfW + 14) + Math.abs(uExt.y) * (halfH + 18);
        pillX = F.x + uExt.x * push;
        pillY = F.y + uExt.y * push;
        pillCands = [
          { x: F.x + uOut.x * (halfH + 22) + uExt.x * 16, y: F.y + uOut.y * (halfH + 22) + uExt.y * 16 },
          { x: F.x - uOut.x * (halfH + 24), y: F.y - uOut.y * (halfH + 24) },
        ];
      }
      annot.addPill({
        id: 'perp-af-fb',
        x: pillX,
        y: pillY,
        text: pillText,
        fg: computed.isThroughCentre ? pal.okInk : computed.isBisected ? pal.ink : pal.warnInk,
        bg: computed.isThroughCentre ? pal.okBg : computed.isBisected ? pal.pillBg : pal.warnBg,
        bd: computed.isThroughCentre ? pal.okBd : computed.isBisected ? pal.amber : pal.warnBd,
        fs: pillFs,
        anchorPt: F,
        leaderCol: hexAlpha(pfCol, '88'),
        forceLeader: !computed.footOnSegment,
        leaderThreshold: 22,
        candidates: pillCands,
      });

      if (computed.isThroughCentre) {
        topBanner = {
          text: lang === 'en' ? 'P is at centre O: OM ⊥ AB bisects chord!' : 'P 回到圓心 O：OM ⊥ AB 平分弦！',
          ink: pal.okInk,
          bg: pal.okBg,
          bd: pal.okBd,
          font: 11.8,
        };
      } else if (computed.isBisected) {
        topBanner = {
          text: lang === 'en' ? 'Special case: P on perp. bisector (line PF passes through O) ⇒ AF = FB' : '特例：P 落在 AB 垂直平分線上（直線 PF 過 O）⇒ AF = FB',
          ink: pal.ink,
          bg: pal.pillBg,
          bd: pal.amber,
          font: 11.2,
        };
      } else {
        topBanner = {
          text: lang === 'en' ? 'Off centre: PF ⊥ AB does NOT bisect AB!' : '偏離圓心：PF ⊥ AB 唔會平分 AB！',
          ink: pal.warnInk,
          bg: pal.warnBg,
          bd: pal.warnBd,
          font: 11.8,
        };
      }
    } else {
      const perpBuildFx = tourCue && Array.isArray(tourCue.activeEffects)
        ? tourCue.activeEffects.find((fx) => fx.kind === 'perp_build')
        : null;
      const dimPerpBase = Boolean(perpBuildFx && !reducedMotion && (tourCue.localU || 0) < 0.34);
      const dimTicks = Boolean(perpBuildFx && !reducedMotion && (tourCue.localU || 0) < 0.54);
      if (dimPerpBase) {
        drawLine(ctx, O, M, hexAlpha(col, '28'), 1.8, [4, 4]);
      } else {
        drawLine(ctx, O, M, col, 2.8, [], pal.isLight ? 0 : 7);
        drawRightAngle(ctx, M, O, A, isCompact ? 10 : 13, col, 2.2);
      }
      if (!dimTicks) {
        drawTicks(ctx, A, M, 2, isCompact ? 10 : 13, col, 2.2);
        drawTicks(ctx, M, B, 2, isCompact ? 10 : 13, col, 2.2);
      }
      drawDot(ctx, M, 4.8, col, pal.bg, 1.4);
      annot.addPointObstacle(M.x, M.y, 7, 'M', false);

      const mLbl = annot.radialLabelPos(M, uOut, 0, 'M', isCompact ? 11.5 : 13, isCompact ? 9 : 11, true);
      annot.addVertexLabel({
        id: 'M',
        x: mLbl.x,
        y: mLbl.y,
        text: 'M',
        col,
        pal,
        fs: isCompact ? 11.5 : 13,
        candidates: [
          { x: M.x + uOut.x * 22 + uAB.x * 16, y: M.y + uOut.y * 22 + uAB.y * 16 },
          { x: M.x + uOut.x * 22 - uAB.x * 16, y: M.y + uOut.y * 22 - uAB.y * 16 },
        ],
      });

      const dFs = isCompact ? 9.8 : 11.5;
      const halfFs = isCompact ? 9.4 : 11;
      const dTxt = `d=${formatNum(computed.distOM)}`;
      const dSz = measurePillSize(ctx, dTxt, dFs, isCompact ? 5 : 7, isCompact ? 2.5 : 3.5);
      const halfOff = isCompact ? 15 : 20;
      const amMid = { x: (A.x + M.x) / 2, y: (A.y + M.y) / 2 };
      const mbMid = { x: (M.x + B.x) / 2, y: (M.y + B.y) / 2 };
      const dSide = Math.abs(uAB.x) * (dSz.w / 2 + 9) + Math.abs(uAB.y) * (dSz.h / 2 + 9);
      const dPos = distOMPx >= 22
        ? { x: (O.x + M.x) / 2 + uAB.x * dSide, y: (O.y + M.y) / 2 + uAB.y * dSide }
        : { x: M.x - uOut.x * (dSz.h / 2 + 16), y: M.y - uOut.y * (dSz.h / 2 + 16) };

      annot.addPill({
        id: 'perp-d',
        x: dPos.x,
        y: dPos.y,
        text: dTxt,
        fg: pal.ink,
        bg: pal.pillBg,
        bd: col,
        fs: dFs,
        padX: isCompact ? 5 : 7,
        padY: isCompact ? 2.5 : 3.5,
        anchorPt: distOMPx >= 22 ? { x: (O.x + M.x) / 2, y: (O.y + M.y) / 2 } : M,
        leaderCol: hexAlpha(col, '88'),
        leaderThreshold: 22,
        candidates: [
          { x: (O.x + M.x) / 2 - uAB.x * dSide, y: (O.y + M.y) / 2 - uAB.y * dSide },
          { x: M.x - uOut.x * (dSz.h + 18) + uAB.x * 24, y: M.y - uOut.y * (dSz.h + 18) + uAB.y * 24 },
          { x: O.x - uOut.x * 26, y: O.y - uOut.y * 26 },
        ],
      });
      annot.addPill({
        id: 'perp-am',
        x: amMid.x + uOut.x * halfOff,
        y: amMid.y + uOut.y * halfOff,
        text: formatNum(computed.distAM),
        fg: col,
        bg: pal.pillBg,
        bd: col,
        fs: halfFs,
        padX: isCompact ? 4.5 : 6.5,
        padY: isCompact ? 2 : 3,
        anchorPt: amMid,
        leaderCol: hexAlpha(col, '77'),
        candidates: [
          { x: amMid.x - uOut.x * (halfOff + 2), y: amMid.y - uOut.y * (halfOff + 2) },
          { x: amMid.x + uOut.x * (halfOff + 14), y: amMid.y + uOut.y * (halfOff + 14) },
        ],
      });
      annot.addPill({
        id: 'perp-mb',
        x: mbMid.x + uOut.x * halfOff,
        y: mbMid.y + uOut.y * halfOff,
        text: formatNum(computed.distMB),
        fg: col,
        bg: pal.pillBg,
        bd: col,
        fs: halfFs,
        padX: isCompact ? 4.5 : 6.5,
        padY: isCompact ? 2 : 3,
        anchorPt: mbMid,
        leaderCol: hexAlpha(col, '77'),
        candidates: [
          { x: mbMid.x - uOut.x * (halfOff + 2), y: mbMid.y - uOut.y * (halfOff + 2) },
          { x: mbMid.x + uOut.x * (halfOff + 14), y: mbMid.y + uOut.y * (halfOff + 14) },
        ],
      });
      const oaMid = { x: (O.x + A.x) / 2, y: (O.y + A.y) / 2 };
      let nOA = normVec(-(A.y - O.y), A.x - O.x, 0, -1);
      if ((M.x - oaMid.x) * nOA.x + (M.y - oaMid.y) * nOA.y > 0) nOA = { x: -nOA.x, y: -nOA.y };
      const rTxt = `r=${formatNum(computed.r)}`;
      const rOff = isCompact ? 15 : 20;
      annot.addPill({
        id: 'perp-r',
        x: oaMid.x + nOA.x * rOff,
        y: oaMid.y + nOA.y * rOff,
        text: rTxt,
        fg: pal.gold,
        bg: pal.pillBg,
        bd: pal.gold,
        fs: halfFs,
        padX: isCompact ? 4.5 : 6.5,
        padY: isCompact ? 2 : 3,
        anchorPt: oaMid,
        leaderCol: hexAlpha(pal.gold, '88'),
        leaderThreshold: 22,
        candidates: [
          { x: oaMid.x + nOA.x * (rOff + 12), y: oaMid.y + nOA.y * (rOff + 12) },
          { x: oaMid.x - nOA.x * (rOff + 2), y: oaMid.y - nOA.y * (rOff + 2) },
          { x: O.x + (A.x - O.x) * 0.36 + nOA.x * (rOff + 4), y: O.y + (A.y - O.y) * 0.36 + nOA.y * (rOff + 4) },
          { x: O.x + (A.x - O.x) * 0.66 + nOA.x * (rOff + 4), y: O.y + (A.y - O.y) * 0.66 + nOA.y * (rOff + 4) },
          { x: oaMid.x + nOA.x * (rOff + 24), y: oaMid.y + nOA.y * (rOff + 24) },
        ],
      });
    }

    const oLbl = annot.radialLabelPos(O, { x: -uOut.x, y: -uOut.y }, 0, 'O', isCompact ? 11 : 13, 9, true);
    annot.addVertexLabel({
      id: 'O',
      x: oLbl.x,
      y: oLbl.y,
      text: 'O',
      col: pal.gold,
      pal,
      fs: isCompact ? 11 : 13,
      candidates: [
        { x: O.x - uAB.x * 16, y: O.y - uAB.y * 16 },
        { x: O.x + uAB.x * 16, y: O.y + uAB.y * 16 },
      ],
    });
    drawDragHandle(ctx, A, col, pal, activeHandle === 'A', pulse);
    drawDragHandle(ctx, B, col, pal, activeHandle === 'B', pulse);
    pushHandle('A', A, 'circle');
    pushHandle('B', B, 'circle');
    addRadVert('A', A, 'A', pal.ink, 'A');
    addRadVert('B', B, 'B', pal.ink, 'B');
  } else if (sub === 'equal') {
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const C = toScreen(computed.C);
    const D = toScreen(computed.D);
    const M1 = toScreen(computed.M1);
    const M2 = toScreen(computed.M2);
    const c1 = pal.pink;
    const c2 = computed.chordsEqual ? pal.mint : pal.amber;
    const lenDp = computed.chordsEqual ? 2 : sepDp(computed.lenAB, computed.lenCD, 2);
    const dDp = computed.chordsEqual ? 2 : sepDp(computed.d1, computed.d2, 2);

    drawLine(ctx, A, B, c1, 2.9, [], pal.isLight ? 0 : 6);
    drawLine(ctx, C, D, c2, 2.9, [], pal.isLight ? 0 : 6);
    drawLine(ctx, O, M1, c1, 1.9, [5, 4]);
    drawLine(ctx, O, M2, c2, 1.9, [5, 4]);
    drawRightAngle(ctx, M1, O, A, isCompact ? 8 : 10, c1, 1.9);
    drawRightAngle(ctx, M2, O, C, isCompact ? 8 : 10, c2, 1.9);
    if (computed.chordsEqual) {
      drawTicks(ctx, A, B, 2, isCompact ? 9 : 12, pal.ink, 2.0);
      drawTicks(ctx, C, D, 2, isCompact ? 9 : 12, pal.ink, 2.0);
    }
    drawDot(ctx, M1, 3.8, c1);
    drawDot(ctx, M2, 3.8, c2);
    annot.addPointObstacle(M1.x, M1.y, 6, 'M1', false);
    annot.addPointObstacle(M2.x, M2.y, 6, 'M2', false);

    const d1Len = Math.hypot(M1.x - O.x, M1.y - O.y);
    const d2Len = Math.hypot(M2.x - O.x, M2.y - O.y);
    const uAB = normVec(B.x - A.x, B.y - A.y, 1, 0);
    const uCD = normVec(D.x - C.x, D.y - C.y, 0, 1);
    const uOM1 = d1Len > 2 ? normVec(M1.x - O.x, M1.y - O.y, -uAB.y, uAB.x) : { x: -uAB.y, y: uAB.x };
    const uOM2 = d2Len > 2 ? normVec(M2.x - O.x, M2.y - O.y, -uCD.y, uCD.x) : { x: -uCD.y, y: uCD.x };
    let p1 = { x: -uOM1.y, y: uOM1.x };
    if (p1.x * (M2.x - M1.x) + p1.y * (M2.y - M1.y) > 0) p1 = { x: -p1.x, y: -p1.y };
    let p2 = { x: -uOM2.y, y: uOM2.x };
    if (p2.x * (M1.x - M2.x) + p2.y * (M1.y - M2.y) > 0) p2 = { x: -p2.x, y: -p2.y };

    const eqFs = isCompact ? 9.5 : 11;
    const eqPadX = isCompact ? 4.5 : 6.5;
    const eqPadY = isCompact ? 2 : 3;
    const d1Txt = `d₁=${formatNum(computed.d1, dDp)}`;
    const d2Txt = `d₂=${formatNum(computed.d2, dDp)}`;
    const d1Sz = measurePillSize(ctx, d1Txt, eqFs, eqPadX, eqPadY);
    const d2Sz = measurePillSize(ctx, d2Txt, eqFs, eqPadX, eqPadY);

    const d1Mid = { x: (O.x + M1.x) / 2, y: (O.y + M1.y) / 2 };
    const d2Mid = { x: (O.x + M2.x) / 2, y: (O.y + M2.y) / 2 };
    const d1Off = Math.abs(p1.x) * (d1Sz.w / 2 + 6) + Math.abs(p1.y) * (d1Sz.h / 2 + 6);
    const d2Off = Math.abs(p2.x) * (d2Sz.w / 2 + 6) + Math.abs(p2.y) * (d2Sz.h / 2 + 6);
    const d1Pos = d1Len >= 26
      ? { x: d1Mid.x + p1.x * (isCompact ? d1Off * 0.45 : d1Off * 0.65), y: d1Mid.y + p1.y * (isCompact ? d1Off * 0.45 : d1Off * 0.65) }
      : { x: M1.x + uAB.x * 46, y: M1.y + uAB.y * 46 };
    const d2Pos = d2Len >= 26
      ? { x: d2Mid.x + p2.x * (isCompact ? d2Off * 0.45 : d2Off * 0.65), y: d2Mid.y + p2.y * (isCompact ? d2Off * 0.45 : d2Off * 0.65) }
      : { x: M2.x + uCD.x * 46, y: M2.y + uCD.y * 46 };

    const uO = normVec(-(uOM1.x + uOM2.x), -(uOM1.y + uOM2.y), -uOM1.y, uOM1.x);
    const oPos = annot.radialLabelPos(O, uO, 0, 'O', isCompact ? 10.5 : 12.5, 9, true);
    annot.addVertexLabel({
      id: 'O',
      x: oPos.x,
      y: oPos.y,
      text: 'O',
      col: pal.gold,
      pal,
      fs: isCompact ? 10.5 : 12.5,
      candidates: [
        { x: O.x + p1.x * 18, y: O.y + p1.y * 18 },
        { x: O.x + p2.x * 18, y: O.y + p2.y * 18 },
        { x: O.x - uO.x * 18, y: O.y - uO.y * 18 },
      ],
    });

    annot.addPill({
      id: 'eq-d1',
      x: d1Pos.x,
      y: d1Pos.y,
      text: d1Txt,
      fg: c1,
      bg: pal.pillBg,
      bd: c1,
      fs: eqFs,
      padX: eqPadX,
      padY: eqPadY,
      anchorPt: d1Mid,
      leaderCol: hexAlpha(c1, '88'),
      leaderThreshold: 18,
      candidates: [
        { x: d1Mid.x + p1.x * (d1Off + 8), y: d1Mid.y + p1.y * (d1Off + 8) },
        { x: d1Mid.x - p1.x * (d1Off + 8), y: d1Mid.y - p1.y * (d1Off + 8) },
        { x: M1.x + uOM1.x * 20, y: M1.y + uOM1.y * 20 },
        { x: M1.x + uAB.x * 52, y: M1.y + uAB.y * 52 },
        { x: M1.x - uAB.x * 52, y: M1.y - uAB.y * 52 },
      ],
    });
    annot.addPill({
      id: 'eq-d2',
      x: d2Pos.x,
      y: d2Pos.y,
      text: d2Txt,
      fg: c2,
      bg: pal.pillBg,
      bd: c2,
      fs: eqFs,
      padX: eqPadX,
      padY: eqPadY,
      anchorPt: d2Mid,
      leaderCol: hexAlpha(c2, '88'),
      leaderThreshold: 18,
      candidates: [
        { x: d2Mid.x + p2.x * (d2Off + 8), y: d2Mid.y + p2.y * (d2Off + 8) },
        { x: d2Mid.x - p2.x * (d2Off + 8), y: d2Mid.y - p2.y * (d2Off + 8) },
        { x: M2.x + uOM2.x * 20, y: M2.y + uOM2.y * 20 },
        { x: M2.x + uCD.x * 52, y: M2.y + uCD.y * 52 },
        { x: M2.x - uCD.x * 52, y: M2.y - uCD.y * 52 },
      ],
    });

    drawDragHandle(ctx, A, c1, pal, activeHandle === 'A', pulse);
    drawDragHandle(ctx, B, c1, pal, activeHandle === 'B', pulse);
    drawDragHandle(ctx, C, c2, pal, activeHandle === 'C', pulse);
    drawDragHandle(ctx, D, c2, pal, activeHandle === 'D', pulse);
    pushHandle('A', A, 'circle');
    pushHandle('B', B, 'circle');
    pushHandle('C', C, 'circle');
    pushHandle('D', D, 'circle');

    addRadVert('A', A, 'A', pal.ink, 'A');
    addRadVert('B', B, 'B', pal.ink, 'B');
    addRadVert('C', C, 'C', pal.ink, 'C');
    addRadVert('D', D, 'D', pal.ink, 'D');

    topBanner = {
      text: computed.chordsEqual
        ? (lang === 'en' ? `AB = CD (${formatNum(computed.lenAB, lenDp)}) ⇒ d₁ = d₂` : `等弦 AB = CD (${formatNum(computed.lenAB, lenDp)}) ⇒ d₁ = d₂`)
        : (lang === 'en' ? `AB=${formatNum(computed.lenAB, lenDp)} vs CD=${formatNum(computed.lenCD, lenDp)} (closer = longer!)` : `AB=${formatNum(computed.lenAB, lenDp)} ≠ CD=${formatNum(computed.lenCD, lenDp)}（愈近圓心愈長！）`),
      ink: computed.chordsEqual ? pal.okInk : pal.ink,
      bg: computed.chordsEqual ? pal.okBg : pal.pillBg,
      bd: computed.chordsEqual ? pal.okBd : pal.amber,
      font: 11.5,
    };
  } else if (sub === 'bisect') {
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const C = toScreen(computed.C);
    const D = toScreen(computed.D);
    const M1 = toScreen(computed.M1);
    const M2 = toScreen(computed.M2);
    const showCh1 = computed.showChord1 !== false;
    const showCh2 = computed.showChord2 !== false;
    const showL1 = computed.showBisect1 !== false;
    const showL2 = computed.showBisect2 !== false;
    const bothBisectors = showL1 && showL2;
    const c1 = pal.pink;
    const c2 = pal.mint;
    const l1Col = pal.bisect1;
    const l2Col = (bothBisectors && computed.isParallel) ? pal.coral : pal.bisect2;
    const lenDp = computed.chordsEqual ? 2 : sepDp(computed.lenAB, computed.lenCD, 2);
    const is3Pt = computed.threePtMode;
    const stageRect = { left: 18, top: hasTopBanner ? 50 : 22, right: w - 18, bottom: h - 22 };
    const n1 = is3Pt ? 'PQ' : 'AB';
    const n2 = is3Pt ? 'PR' : 'CD';

    // Chords (AB & CD, or PQ & PR)
    if (showCh1) drawLine(ctx, A, B, c1, 2.9, [], pal.isLight ? 0 : 6);
    if (showCh2) drawLine(ctx, C, D, c2, 2.9, [], pal.isLight ? 0 : 6);

    // Extended perpendicular bisector lines L1 & L2 (both dashed, paired hues) clipped cleanly inside stage
    const dir1 = { x: computed.L1.dir.x, y: -computed.L1.dir.y };
    const dir2 = { x: computed.L2.dir.x, y: -computed.L2.dir.y };
    const extLen = R * 1.38;
    const l1EndA = clipRayToRect(O, { x: O.x + dir1.x * extLen, y: O.y + dir1.y * extLen }, stageRect, 36);
    const l1EndB = clipRayToRect(O, { x: O.x - dir1.x * extLen, y: O.y - dir1.y * extLen }, stageRect, 36);
    const l2EndA = clipRayToRect(O, { x: O.x + dir2.x * extLen, y: O.y + dir2.y * extLen }, stageRect, 36);
    const l2EndB = clipRayToRect(O, { x: O.x - dir2.x * extLen, y: O.y - dir2.y * extLen }, stageRect, 36);
    const isParBoth = bothBisectors && computed.isParallel;

    if (showL1) drawLine(ctx, l1EndB, l1EndA, l1Col, isParBoth ? 3.1 : 2.4, [7, 5], pal.isLight ? 0 : 6);
    if (showL2) drawLine(ctx, l2EndB, l2EndA, l2Col, isParBoth ? 3.1 : 2.4, isParBoth ? [9, 5] : [7, 5], pal.isLight ? 0 : 6);

    // Right-angle symbols, bisection ticks, midpoints & pills
    const raSz = isCompact ? 8 : 10;
    const lpFs = isCompact ? 9.5 : 11;
    if (showL1) {
      if (showCh1) {
        const dir1Far = { x: M1.x + dir1.x * 26, y: M1.y + dir1.y * 26 };
        drawRightAngle(ctx, M1, dir1Far, A, raSz, l1Col, 1.9);
        drawTicks(ctx, A, M1, 1, isCompact ? 7 : 9, c1, 1.9);
        drawTicks(ctx, M1, B, 1, isCompact ? 7 : 9, c1, 1.9);
      }
      drawDot(ctx, M1, 3.8, l1Col);
      annot.addPointObstacle(M1.x, M1.y, 6, 'M1', false);
      const l1Anchor = { x: O.x + (l1EndA.x - O.x) * 0.72, y: O.y + (l1EndA.y - O.y) * 0.72 };
      annot.addPill({
        id: 'bisect-l1',
        x: l1Anchor.x + (-dir1.y) * 18,
        y: l1Anchor.y + (dir1.x) * 18,
        text: 'L₁',
        fg: l1Col,
        bg: pal.pillBg,
        bd: l1Col,
        fs: lpFs,
        padX: 6,
        padY: 2.5,
        anchorPt: l1Anchor,
        leaderCol: hexAlpha(l1Col, '88'),
        leaderThreshold: 22,
        candidates: [
          { x: l1Anchor.x - (-dir1.y) * 18, y: l1Anchor.y - (dir1.x) * 18 },
          { x: O.x + (l1EndB.x - O.x) * 0.72 + (-dir1.y) * 18, y: O.y + (l1EndB.y - O.y) * 0.72 + dir1.x * 18 },
          { x: O.x + (l1EndB.x - O.x) * 0.72 - (-dir1.y) * 18, y: O.y + (l1EndB.y - O.y) * 0.72 - dir1.x * 18 },
        ],
      });
    }
    if (showL2) {
      if (showCh2) {
        const dir2Far = { x: M2.x + dir2.x * 26, y: M2.y + dir2.y * 26 };
        drawRightAngle(ctx, M2, dir2Far, D, raSz, l2Col, 1.9);
        drawTicks(ctx, C, M2, 2, isCompact ? 7 : 9, c2, 1.9);
        drawTicks(ctx, M2, D, 2, isCompact ? 7 : 9, c2, 1.9);
      }
      drawDot(ctx, M2, 3.8, l2Col);
      annot.addPointObstacle(M2.x, M2.y, 6, 'M2', false);
      const l2Anchor = { x: O.x + (l2EndA.x - O.x) * 0.72, y: O.y + (l2EndA.y - O.y) * 0.72 };
      annot.addPill({
        id: 'bisect-l2',
        x: l2Anchor.x + (-dir2.y) * 18,
        y: l2Anchor.y + (dir2.x) * 18,
        text: 'L₂',
        fg: l2Col,
        bg: pal.pillBg,
        bd: l2Col,
        fs: lpFs,
        padX: 6,
        padY: 2.5,
        anchorPt: l2Anchor,
        leaderCol: hexAlpha(l2Col, '88'),
        leaderThreshold: 22,
        candidates: [
          { x: l2Anchor.x - (-dir2.y) * 18, y: l2Anchor.y - (dir2.x) * 18 },
          { x: O.x + (l2EndB.x - O.x) * 0.72 + (-dir2.y) * 18, y: O.y + (l2EndB.y - O.y) * 0.72 + dir2.x * 18 },
          { x: O.x + (l2EndB.x - O.x) * 0.72 - (-dir2.y) * 18, y: O.y + (l2EndB.y - O.y) * 0.72 - dir2.x * 18 },
        ],
      });
    }

    // Intersection crosshair at O (only when both non-parallel bisectors are visible)
    if (bothBisectors && !computed.isParallel) {
      ctx.save();
      ctx.strokeStyle = pal.gold;
      ctx.lineWidth = 1.9;
      const cr = isCompact ? 9 : 11;
      ctx.beginPath();
      ctx.arc(O.x, O.y, cr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(O.x - cr - 5, O.y); ctx.lineTo(O.x + cr + 5, O.y);
      ctx.moveTo(O.x, O.y - cr - 5); ctx.lineTo(O.x, O.y + cr + 5);
      ctx.stroke();
      ctx.restore();
      if (computed.hideCentre) {
        drawDot(ctx, O, 4.4, pal.gold, pal.bg, 1.4);
        annot.addPill({
          id: 'bisect-q',
          x: O.x + 36,
          y: O.y - 24,
          text: '? = L₁ ∩ L₂',
          fg: pal.gold,
          bg: pal.pillBg,
          bd: pal.gold,
          fs: isCompact ? 9.5 : 11,
          padX: 6,
          padY: 2.5,
          anchorPt: O,
          leaderCol: hexAlpha(pal.gold, '88'),
          leaderThreshold: 22,
          candidates: [
            { x: O.x - 42, y: O.y - 24 },
            { x: O.x + 42, y: O.y + 24 },
            { x: O.x - 42, y: O.y + 24 },
          ],
        });
      } else {
        annot.addVertexLabel({
          id: 'O',
          x: O.x + 17,
          y: O.y - 16,
          text: 'O',
          col: pal.gold,
          pal,
          fs: isCompact ? 11.5 : 13.5,
          candidates: [
            { x: O.x - 17, y: O.y - 16 },
            { x: O.x + 17, y: O.y + 17 },
            { x: O.x - 17, y: O.y + 17 },
          ],
        });
      }
    } else if (!computed.hideCentre) {
      annot.addVertexLabel({
        id: 'O',
        x: O.x + 17,
        y: O.y - 16,
        text: 'O',
        col: pal.gold,
        pal,
        fs: isCompact ? 11.5 : 13.5,
        candidates: [
          { x: O.x - 17, y: O.y - 16 },
          { x: O.x + 17, y: O.y + 17 },
          { x: O.x - 17, y: O.y + 17 },
        ],
      });
    }

    // Draggable handles & labels (3-point P, Q, R or 2-chord A, B, C, D)
    if (is3Pt) {
      if (showCh1 || showCh2) {
        drawDragHandle(ctx, A, pal.gold, pal, activeHandle === 'P', pulse);
        pushHandle('P', A, 'circle');
        addRadVert('P', A, 'P', pal.ink, 'P');
      }
      if (showCh1) {
        drawDragHandle(ctx, B, c1, pal, activeHandle === 'Q', pulse);
        pushHandle('Q', B, 'circle');
        addRadVert('Q', B, 'Q', pal.ink, 'Q');
      }
      if (showCh2) {
        drawDragHandle(ctx, D, c2, pal, activeHandle === 'R', pulse);
        pushHandle('R', D, 'circle');
        addRadVert('R', D, 'R', pal.ink, 'R');
      }
    } else {
      if (showCh1) {
        drawDragHandle(ctx, A, c1, pal, activeHandle === 'A', pulse);
        drawDragHandle(ctx, B, c1, pal, activeHandle === 'B', pulse);
        pushHandle('A', A, 'circle');
        pushHandle('B', B, 'circle');
        addRadVert('A', A, 'A', pal.ink, 'A');
        addRadVert('B', B, 'B', pal.ink, 'B');
      }
      if (showCh2) {
        drawDragHandle(ctx, C, c2, pal, activeHandle === 'C', pulse);
        drawDragHandle(ctx, D, c2, pal, activeHandle === 'D', pulse);
        pushHandle('C', C, 'circle');
        pushHandle('D', D, 'circle');
        addRadVert('C', C, 'C', pal.ink, 'C');
        addRadVert('D', D, 'D', pal.ink, 'D');
      }
    }

    if (!showCh1 && !showCh2 && !showL1 && !showL2) {
      topBanner = {
        text: lang === 'en'
          ? `All hidden — toggle chord or perp. bisector buttons below!`
          : `全部已隱藏——按下方按鈕逐步顯示 ${n1}、${n2} 或垂直平分線！`,
        ink: pal.ink,
        bg: pal.pillBg,
        bd: pal.gold,
        font: 11.3,
      };
    } else if (!showL1 && !showL2) {
      topBanner = {
        text: lang === 'en'
          ? `Perp. bisectors hidden — observe ${n1}, ${n2} first, then toggle L₁ / L₂!`
          : `垂直平分線已隱藏——先觀察 ${n1}、${n2}，再按下方開啟 L₁、L₂！`,
        ink: pal.ink,
        bg: pal.pillBg,
        bd: pal.gold,
        font: 11.2,
      };
    } else if (showL1 && !showL2) {
      topBanner = {
        text: lang === 'en'
          ? `Step 1: L₁ of ${n1} alone cannot fix O — toggle L₂ of ${n2} next!`
          : `步驟 1：單靠 ${n1} 垂直平分線 L₁，只知圓心落喺 L₁ 上——再顯示 ${n2} 垂直平分線 L₂！`,
        ink: pal.ink,
        bg: pal.pillBg,
        bd: l1Col,
        font: 11.1,
      };
    } else if (!showL1 && showL2) {
      topBanner = {
        text: lang === 'en'
          ? `Step 1: L₂ of ${n2} alone cannot fix O — toggle L₁ of ${n1} next!`
          : `步驟 1：單靠 ${n2} 垂直平分線 L₂，只知圓心落喺 L₂ 上——再顯示 ${n1} 垂直平分線 L₁！`,
        ink: pal.ink,
        bg: pal.pillBg,
        bd: l2Col,
        font: 11.1,
      };
    } else if (computed.isParallel) {
      topBanner = {
        text: lang === 'en'
          ? '⚠ AB ∥ CD: perp. bisectors coincide — no unique centre!'
          : '⚠ AB ∥ CD：兩條中垂線重疊成一條線，搵唔到唯一圓心！',
        ink: pal.dangerInk,
        bg: pal.dangerBg,
        bd: pal.dangerBd,
        font: 11.4,
      };
    } else if (is3Pt) {
      topBanner = {
        text: lang === 'en'
          ? `P, Q, R (PQ=${formatNum(computed.lenAB, lenDp)}, PR=${formatNum(computed.lenCD, lenDp)}) ⇒ L₁ ∩ L₂ = O`
          : `三點 P, Q, R（PQ=${formatNum(computed.lenAB, lenDp)}, PR=${formatNum(computed.lenCD, lenDp)}）⇒ 聯立 L₁, L₂ = 圓心 O`,
        ink: pal.okInk,
        bg: pal.okBg,
        bd: pal.okBd,
        font: 11.3,
      };
    } else {
      const sym = computed.chordsEqual ? '=' : '≠';
      topBanner = {
        text: lang === 'en'
          ? `AB=${formatNum(computed.lenAB, lenDp)} ${sym} CD=${formatNum(computed.lenCD, lenDp)} (unequal OK!) ⇒ L₁ ∩ L₂ = O`
          : `AB=${formatNum(computed.lenAB, lenDp)} ${sym} CD=${formatNum(computed.lenCD, lenDp)}（唔使等長！）⇒ L₁ ∩ L₂ = 圓心 O`,
        ink: pal.okInk,
        bg: pal.okBg,
        bd: pal.okBd,
        font: 11.3,
      };
    }
  } else if (sub === 'centre') {
    /* ------------ STATION 2a: ∠ at centre = 2 × ∠ at ⊙ce ------------ */
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const C = toScreen(computed.C);
    const col = pal.coral;

    drawArcStroke(ctx, cx, cy, R, computed.subtStart, computed.subtSweep, col, 4.4, pal.isLight ? 0 : 9);

    const scC = shortArcCCW(screenAngleDeg(C, A), screenAngleDeg(C, B));
    drawSectorScreen(ctx, C, isCompact ? 20 : 38, scC.start, scC.sweep, hexAlpha(col, '36'), col, 2.1);

    const sStartO = computed.subtStart;
    const sSweepO = computed.subtSweep;
    drawSectorScreen(ctx, O, isCompact ? (computed.isReflex ? 20 : 18) : (computed.isReflex ? 36 : 32), sStartO, sSweepO, hexAlpha(pal.gold, computed.isReflex ? '38' : '2c'), computed.isReflex ? pal.amber : col, 2.2);

    drawLine(ctx, C, A, col, 2.7, [], pal.isLight ? 0 : 6);
    drawLine(ctx, C, B, col, 2.7, [], pal.isLight ? 0 : 6);
    drawLine(ctx, O, A, pal.gold, 2.6, [], pal.isLight ? 0 : 5);
    drawLine(ctx, O, B, pal.gold, 2.6, [], pal.isLight ? 0 : 5);

    const dC = clamp(R * 0.29, 26, 54);
    const dO = clamp(R * 0.28, 24, 52);
    const lblCPos = bisectPoint(C, A, B, dC);
    const midORad = degToRad(sStartO + sSweepO / 2);
    const uMidO = { x: Math.cos(midORad), y: -Math.sin(midORad) };
    const lblOPos = { x: O.x + uMidO.x * dO, y: O.y + uMidO.y * dO };
    const pillFs = isCompact ? 9.8 : isNarrow ? 11.5 : 13.5;

    const uCA_bis = normVec(lblCPos.x - C.x, lblCPos.y - C.y, 0, 1);
    const pCA = { x: -uCA_bis.y, y: uCA_bis.x };
    annot.addPill({
      id: 'centre-c',
      x: lblCPos.x,
      y: lblCPos.y,
      text: formatAngle(computed.inscribedDeg),
      fg: pal.ink,
      bg: pal.pillBg,
      bd: col,
      fs: pillFs,
      padX: isCompact ? 4.5 : 7,
      padY: isCompact ? 2 : 3.5,
      anchorPt: C,
      leaderCol: hexAlpha(col, '77'),
      leaderThreshold: dC + 14,
      candidates: [
        bisectPoint(C, A, B, dC + 18),
        bisectPoint(C, A, B, Math.max(20, dC - 14)),
        { x: lblCPos.x + pCA.x * 20, y: lblCPos.y + pCA.y * 20 },
        { x: lblCPos.x - pCA.x * 20, y: lblCPos.y - pCA.y * 20 },
      ],
    });
    annot.addPill({
      id: 'centre-o',
      x: lblOPos.x,
      y: lblOPos.y,
      text: computed.isReflex ? `${lang === 'en' ? 'Refl. ' : '反角 '}${formatAngle(computed.centralDeg)}` : formatAngle(computed.centralDeg),
      fg: pal.ink,
      bg: pal.pillBg,
      bd: computed.isReflex ? pal.amber : col,
      fs: pillFs,
      padX: isCompact ? 4.5 : 7,
      padY: isCompact ? 2 : 3.5,
      anchorPt: O,
      leaderCol: hexAlpha(computed.isReflex ? pal.amber : col, '77'),
      leaderThreshold: dO + 14,
      candidates: [
        { x: O.x + uMidO.x * (dO + 18), y: O.y + uMidO.y * (dO + 18) },
        { x: O.x + uMidO.x * Math.max(20, dO - 14), y: O.y + uMidO.y * Math.max(20, dO - 14) },
      ],
    });

    drawDragHandle(ctx, A, pal.gold, pal, activeHandle === 'A', pulse);
    drawDragHandle(ctx, B, pal.gold, pal, activeHandle === 'B', pulse);
    drawDragHandle(ctx, C, col, pal, activeHandle === 'C', pulse);
    pushHandle('A', A, 'circle');
    pushHandle('B', B, 'circle');
    pushHandle('C', C, 'circle');

    const oPos = annot.radialLabelPos(O, { x: -uMidO.x, y: -uMidO.y }, 0, 'O', isCompact ? 11 : 12.5, 9, true);
    annot.addVertexLabel({
      id: 'O',
      x: oPos.x,
      y: oPos.y,
      text: 'O',
      col: pal.gold,
      pal,
      fs: isCompact ? 11 : 12.5,
      candidates: [
        { x: O.x - uMidO.y * 16, y: O.y + uMidO.x * 16 },
        { x: O.x + uMidO.y * 16, y: O.y - uMidO.x * 16 },
      ],
    });
    addRadVert('A', A, 'A', pal.ink, 'A');
    addRadVert('B', B, 'B', pal.ink, 'B');
    addRadVert('C', C, 'C', pal.ink, 'C');
  } else if (sub === 'semi') {
    /* ------------ STATION 2b: Semicircle 90° ------------ */
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const C = toScreen(computed.C);
    const col = pal.cyan;

    drawLine(ctx, A, B, pal.gold, 3.0, [], pal.isLight ? 0 : 6);
    drawLine(ctx, A, C, col, 2.7, [], pal.isLight ? 0 : 6);
    drawLine(ctx, B, C, col, 2.7, [], pal.isLight ? 0 : 6);
    drawRightAngle(ctx, C, A, B, isCompact ? 10 : 14, col, 2.4);

    drawExcludedRing(ctx, A, pal.coral, pal.bg);
    drawExcludedRing(ctx, B, pal.coral, pal.bg);
    annot.addPointObstacle(A.x, A.y, 10, 'A', false);
    annot.addPointObstacle(B.x, B.y, 10, 'B', false);
    drawDragHandle(ctx, C, col, pal, activeHandle === 'C', pulse);
    pushHandle('C', C, 'circle');

    const uAB = normVec(B.x - A.x, B.y - A.y, 1, 0);
    let uPerp = { x: -uAB.y, y: uAB.x };
    if (uPerp.x * (C.x - O.x) + uPerp.y * (C.y - O.y) > 0) uPerp = { x: -uPerp.x, y: -uPerp.y };

    const lblC = bisectPoint(C, A, B, clamp(R * 0.25, 24, 42));
    annot.addPill({
      id: 'semi-90',
      x: lblC.x,
      y: lblC.y,
      text: '90°',
      fg: pal.ink,
      bg: pal.pillBg,
      bd: col,
      fs: isCompact ? 10.5 : 13.5,
      padX: isCompact ? 5 : 7,
      padY: isCompact ? 2.5 : 3.5,
      anchorPt: C,
      leaderCol: hexAlpha(col, '77'),
      candidates: [
        bisectPoint(C, A, B, clamp(R * 0.36, 36, 58)),
        bisectPoint(C, A, B, clamp(R * 0.19, 20, 32)),
      ],
    });

    const oPos = annot.radialLabelPos(O, uPerp, 0, 'O', isCompact ? 11 : 12.5, 9, true);
    annot.addVertexLabel({
      id: 'O',
      x: oPos.x,
      y: oPos.y,
      text: 'O',
      col: pal.gold,
      pal,
      fs: isCompact ? 11 : 12.5,
      candidates: [
        { x: O.x - uPerp.x * 16, y: O.y - uPerp.y * 16 },
      ],
    });

    const exclTxtA = lang === 'en' ? 'A (excl.)' : 'A (除外)';
    const exclTxtB = lang === 'en' ? 'B (excl.)' : 'B (除外)';
    const exclFs = isCompact ? 10.2 : 11.5;
    const pA = annot.radialLabelPos(A, cx, cy, exclTxtA, exclFs, 11);
    const pB = annot.radialLabelPos(B, cx, cy, exclTxtB, exclFs, 11);
    const pAAway = annot.radialLabelPos(A, uPerp, 0, exclTxtA, exclFs, 12, true);
    const pBAway = annot.radialLabelPos(B, uPerp, 0, exclTxtB, exclFs, 12, true);
    annot.addVertexLabel({
      id: 'A',
      x: pA.x,
      y: pA.y,
      text: exclTxtA,
      col: pal.coral,
      pal,
      fs: exclFs,
      anchorPt: A,
      candidates: [
        { x: pAAway.x, y: pAAway.y },
        { x: A.x + uPerp.x * 26 - uAB.x * 12, y: A.y + uPerp.y * 26 - uAB.y * 12 },
        { x: A.x + uPerp.x * 26 + uAB.x * 18, y: A.y + uPerp.y * 26 + uAB.y * 18 },
      ],
    });
    annot.addVertexLabel({
      id: 'B',
      x: pB.x,
      y: pB.y,
      text: exclTxtB,
      col: pal.coral,
      pal,
      fs: exclFs,
      anchorPt: B,
      candidates: [
        { x: pBAway.x, y: pBAway.y },
        { x: B.x + uPerp.x * 26 + uAB.x * 12, y: B.y + uPerp.y * 26 + uAB.y * 12 },
        { x: B.x + uPerp.x * 26 - uAB.x * 18, y: B.y + uPerp.y * 26 - uAB.y * 18 },
      ],
    });
    addRadVert('C', C, 'C', pal.ink, 'C');
  } else if (sub === 'same') {
    /* ------------ STATION 2c: Same Segment ------------ */
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const C = toScreen(computed.C);
    const D = toScreen(computed.D);
    const cCol = pal.mint;
    const dCol = computed.sameArc ? pal.cyan : pal.coral;

    drawArcStroke(ctx, cx, cy, R, computed.subtStart, computed.subtSweep, computed.sameArc ? cCol : pal.amber, 4.0, pal.isLight ? 0 : 7);
    drawLine(ctx, A, B, pal.gold, 2.0, [6, 4]);
    drawLine(ctx, A, C, cCol, 2.5);
    drawLine(ctx, B, C, cCol, 2.5);
    drawLine(ctx, A, D, dCol, 2.5);
    drawLine(ctx, B, D, dCol, 2.5);

    const secR = isCompact ? 20 : 32;
    const scC = shortArcCCW(screenAngleDeg(C, A), screenAngleDeg(C, B));
    drawSectorScreen(ctx, C, secR, scC.start, scC.sweep, hexAlpha(cCol, '30'), cCol, 2.0);
    const scD = shortArcCCW(screenAngleDeg(D, A), screenAngleDeg(D, B));
    drawSectorScreen(ctx, D, secR, scD.start, scD.sweep, hexAlpha(dCol, '30'), dCol, 2.0);

    const distS = clamp(R * 0.27, 24, 48);
    const pillFs = isCompact ? 9.8 : isNarrow ? 11.2 : 12.8;
    const pC = bisectPoint(C, A, B, distS);
    const pD = bisectPoint(D, A, B, distS);
    const uCD = normVec(C.x - D.x, C.y - D.y, -1, 0);

    annot.addPill({
      id: 'same-c',
      x: pC.x,
      y: pC.y,
      text: formatAngle(computed.angleC),
      fg: pal.ink,
      bg: pal.pillBg,
      bd: cCol,
      fs: pillFs,
      padX: isCompact ? 4.5 : 7,
      padY: isCompact ? 2 : 3.5,
      anchorPt: C,
      leaderCol: hexAlpha(cCol, '77'),
      leaderThreshold: distS + 14,
      candidates: [
        { x: pC.x + uCD.x * 22, y: pC.y + uCD.y * 22 },
        bisectPoint(C, A, B, distS + 18),
        bisectPoint(C, A, B, Math.max(18, distS - 14)),
      ],
    });
    annot.addPill({
      id: 'same-d',
      x: pD.x,
      y: pD.y,
      text: formatAngle(computed.angleD),
      fg: pal.ink,
      bg: pal.pillBg,
      bd: dCol,
      fs: pillFs,
      padX: isCompact ? 4.5 : 7,
      padY: isCompact ? 2 : 3.5,
      anchorPt: D,
      leaderCol: hexAlpha(dCol, '77'),
      leaderThreshold: distS + 14,
      candidates: [
        { x: pD.x - uCD.x * 22, y: pD.y - uCD.y * 22 },
        bisectPoint(D, A, B, distS + 20),
        bisectPoint(D, A, B, Math.max(18, distS - 14)),
      ],
    });

    topBanner = {
      text: computed.sameArc
        ? (lang === 'en' ? `Same side: ∠C = ∠D = ${formatAngle(computed.angleC)}` : `同一側：∠C = ∠D = ${formatAngle(computed.angleC)}`)
        : (lang === 'en' ? `Opposite sides! ∠C + ∠D = ${formatAngle(computed.sumDeg)}` : `相反兩側！變咗對角互補：∠C + ∠D = ${formatAngle(computed.sumDeg)}`),
      ink: computed.sameArc ? pal.okInk : pal.warnInk,
      bg: computed.sameArc ? pal.okBg : pal.warnBg,
      bd: computed.sameArc ? pal.okBd : pal.warnBd,
      font: 11.6,
    };

    drawDragHandle(ctx, C, cCol, pal, activeHandle === 'C', pulse);
    drawDragHandle(ctx, D, dCol, pal, activeHandle === 'D', pulse);
    pushHandle('C', C, 'circle');
    pushHandle('D', D, 'circle');
    drawDot(ctx, A, 5, pal.gold, pal.bg, 1.3);
    drawDot(ctx, B, 5, pal.gold, pal.bg, 1.3);
    annot.addPointObstacle(A.x, A.y, 7, 'A', false);
    annot.addPointObstacle(B.x, B.y, 7, 'B', false);
    addRadVert('A', A, 'A', pal.ink, null);
    addRadVert('B', B, 'B', pal.ink, null);
    addRadVert('C', C, 'C', cCol, 'C');
    addRadVert('D', D, 'D', dCol, 'D');
  } else if (sub === 'opp') {
    /* ------------ STATION 3a: Cyclic Quad & OABC Fake Trap ------------ */
    if (computed.trapOABC) {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const C = toScreen(computed.C);
      const isRefl = computed.subtSweep > 180;

      drawArcStroke(ctx, cx, cy, R, computed.subtStart, computed.subtSweep, isRefl ? pal.amber : pal.coral, 4.0, pal.isLight ? 0 : 7);
      const sB = shortArcCCW(screenAngleDeg(B, A), screenAngleDeg(B, C));
      drawSectorScreen(ctx, B, isCompact ? 22 : 36, sB.start, sB.sweep, hexAlpha(pal.cyan, '34'), pal.cyan, 2.2);
      const sO = shortArcCCW(screenAngleDeg(O, A), screenAngleDeg(O, C));
      drawSectorScreen(ctx, O, isCompact ? 19 : 30, sO.start, sO.sweep, hexAlpha(pal.coral, isRefl ? '1c' : '38'), pal.coral, isRefl ? 1.5 : 2.2);
      if (isRefl) {
        drawSectorScreen(ctx, O, isCompact ? 23 : 36, computed.subtStart, computed.subtSweep, hexAlpha(pal.amber, '34'), pal.amber, 2.2);
      }

      drawLine(ctx, A, B, pal.cyan, 2.8);
      drawLine(ctx, B, C, pal.cyan, 2.8);
      drawLine(ctx, O, A, pal.coral, 2.8);
      drawLine(ctx, O, C, pal.coral, 2.8);

      const dB = clamp(R * 0.27, 22, 50);
      const dO = clamp(R * 0.23, 20, 44);
      const dRefl = clamp(R * 0.27, 24, 50);
      const pillFs = isCompact ? 9.8 : isNarrow ? 11.2 : 13.2;
      const pB = bisectPoint(B, A, C, dB);
      const pO = bisectPoint(O, A, C, dO);
      const uBO = normVec(pO.x - O.x, pO.y - O.y, 0, 1);

      annot.addPill({
        id: 'oabc-b',
        x: pB.x,
        y: pB.y,
        text: formatAngle(computed.angleB),
        fg: pal.ink,
        bg: pal.pillBg,
        bd: pal.cyan,
        fs: pillFs,
        padX: isCompact ? 4.5 : 7,
        padY: isCompact ? 2 : 3.5,
        anchorPt: B,
        leaderCol: hexAlpha(pal.cyan, '77'),
        leaderThreshold: dB + 14,
        candidates: [
          bisectPoint(B, A, C, Math.max(18, dB - 12)),
          bisectPoint(B, A, C, dB + 16),
        ],
      });

      if (isRefl) {
        const midReflRad = degToRad(computed.subtStart + computed.subtSweep / 2);
        const uRefl = { x: Math.cos(midReflRad), y: -Math.sin(midReflRad) };
        const pRefl = { x: O.x + uRefl.x * dRefl, y: O.y + uRefl.y * dRefl };
        annot.addPill({
          id: 'oabc-refl',
          x: pRefl.x,
          y: pRefl.y,
          text: `${lang === 'en' ? 'Refl. ' : '反角 '}${formatAngle(computed.reflexAOC)}`,
          fg: pal.ink,
          bg: pal.pillBg,
          bd: pal.amber,
          fs: isCompact ? 9.4 : isNarrow ? 10.6 : 12.6,
          padX: isCompact ? 4 : 6.5,
          padY: isCompact ? 2 : 3,
          anchorPt: O,
          leaderCol: hexAlpha(pal.amber, '88'),
          leaderThreshold: dRefl + 14,
          candidates: [
            { x: O.x + uRefl.x * (dRefl + 18), y: O.y + uRefl.y * (dRefl + 18) },
            { x: O.x + uRefl.x * Math.max(22, dRefl - 10), y: O.y + uRefl.y * Math.max(22, dRefl - 10) },
          ],
        });
        annot.addPill({
          id: 'oabc-int',
          x: pO.x,
          y: pO.y,
          text: formatAngle(computed.interiorAOC),
          fg: pal.dim,
          bg: pal.pillBg,
          bd: hexAlpha(pal.coral, 'aa'),
          fs: isCompact ? 9.2 : isNarrow ? 10 : 11.2,
          padX: isCompact ? 4 : 6,
          padY: isCompact ? 1.8 : 2.8,
          anchorPt: O,
          leaderCol: hexAlpha(pal.coral, '77'),
          leaderThreshold: dO + 12,
          candidates: [
            { x: O.x + uBO.x * (dO + 16), y: O.y + uBO.y * (dO + 16) },
            { x: O.x - uRefl.y * 28, y: O.y + uRefl.x * 28 },
            { x: O.x + uRefl.y * 28, y: O.y - uRefl.x * 28 },
          ],
        });
        const oLbl = annot.radialLabelPos(O, { x: -uRefl.x, y: -uRefl.y }, 0, 'O', isCompact ? 11 : 13, 8, true);
        annot.addVertexLabel({
          id: 'O',
          x: oLbl.x,
          y: oLbl.y,
          text: 'O',
          col: pal.gold,
          pal,
          fs: isCompact ? 11 : 13,
          candidates: [
            { x: O.x, y: O.y - 16 },
            { x: O.x - uBO.x * 16, y: O.y - uBO.y * 16 },
          ],
        });
      } else {
        annot.addPill({
          id: 'oabc-int',
          x: pO.x,
          y: pO.y,
          text: formatAngle(computed.interiorAOC),
          fg: pal.ink,
          bg: pal.pillBg,
          bd: pal.coral,
          fs: pillFs,
          padX: isCompact ? 4.5 : 7,
          padY: isCompact ? 2 : 3.5,
          anchorPt: O,
          leaderCol: hexAlpha(pal.coral, '77'),
          leaderThreshold: dO + 14,
          candidates: [
            bisectPoint(O, A, C, dO + 16),
            bisectPoint(O, A, C, Math.max(18, dO - 12)),
          ],
        });
        const oLbl = annot.radialLabelPos(O, { x: -uBO.x, y: -uBO.y }, 0, 'O', isCompact ? 11 : 13, 8, true);
        annot.addVertexLabel({
          id: 'O',
          x: oLbl.x,
          y: oLbl.y,
          text: 'O',
          col: pal.gold,
          pal,
          fs: isCompact ? 11 : 13,
          candidates: [{ x: O.x, y: O.y - 16 }],
        });
      }

      topBanner = {
        text: computed.isCoincident180
          ? (lang === 'en' ? '⚠ Coincidence 180° — O is STILL not on the circle!' : '⚠ 剛好加埋 180°，但 O 依然唔喺圓周上！')
          : (lang === 'en' ? `⚠ O is centre (NOT cyclic): ∠B+∠O = ${formatAngle(computed.sumOB)} ≠ 180°` : `⚠ O 唔喺圓周（假圓內接）：∠B+∠O = ${formatAngle(computed.sumOB)} ≠ 180°`),
        ink: pal.warnInk,
        bg: pal.warnBg,
        bd: pal.warnBd,
        font: 11.4,
      };

      drawDragHandle(ctx, A, pal.amber, pal, activeHandle === 'A', pulse);
      drawDragHandle(ctx, B, pal.cyan, pal, activeHandle === 'B', pulse);
      drawDragHandle(ctx, C, pal.amber, pal, activeHandle === 'C', pulse);
      pushHandle('A', A, 'circle');
      pushHandle('B', B, 'circle');
      pushHandle('C', C, 'circle');

      addRadVert('A', A, 'A', pal.ink, 'A');
      addRadVert('B', B, 'B', pal.ink, 'B');
      addRadVert('C', C, 'C', pal.ink, 'C');
    } else {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const C = toScreen(computed.C);
      const D = toScreen(computed.D);
      const col = pal.amber;

      const sPts = computed.orderedPts.map((pt) => toScreen(pt));
      for (let i = 0; i < 4; i++) {
        drawLine(ctx, sPts[i], sPts[(i + 1) % 4], col, 2.7, [], pal.isLight ? 0 : 4);
      }

      const [n1, n2] = computed.oppPair1.names;
      const mapPt = { A, B, C, D };
      const mapAng = { A: computed.angleA, B: computed.angleB, C: computed.angleC, D: computed.angleD };
      const dQ = clamp(R * 0.26, 22, 48);
      const pillFs = isCompact ? 9.8 : isNarrow ? 11.2 : 13;
      [0, 2].forEach((idx) => {
        const prev = sPts[(idx + 3) % 4];
        const curr = sPts[idx];
        const next = sPts[(idx + 1) % 4];
        const sc = shortArcCCW(screenAngleDeg(curr, prev), screenAngleDeg(curr, next));
        drawSectorScreen(ctx, curr, isCompact ? 20 : 32, sc.start, sc.sweep, hexAlpha(col, '36'), col, 2.1);
        const lp = bisectPoint(curr, prev, next, dQ);
        const name = computed.orderedPts[idx].name;
        annot.addPill({
          id: `opp-${name}`,
          x: lp.x,
          y: lp.y,
          text: formatAngle(mapAng[name]),
          fg: pal.ink,
          bg: pal.pillBg,
          bd: col,
          fs: pillFs,
          padX: isCompact ? 4.5 : 7,
          padY: isCompact ? 2 : 3.5,
          anchorPt: curr,
          leaderCol: hexAlpha(col, '77'),
          leaderThreshold: dQ + 14,
          candidates: [
            bisectPoint(curr, prev, next, Math.max(18, dQ - 10)),
            bisectPoint(curr, prev, next, dQ + 14),
          ],
        });
      });

      topBanner = {
        text: `∠${n1} + ∠${n2} = ${formatAngle(computed.oppPair1.a)} + ${formatAngle(computed.oppPair1.b)} = 180°`,
        ink: pal.okInk,
        bg: pal.okBg,
        bd: pal.okBd,
        font: 11.8,
      };

      for (const id of ['A', 'B', 'C', 'D']) {
        drawDragHandle(ctx, mapPt[id], col, pal, activeHandle === id, pulse);
        pushHandle(id, mapPt[id], 'circle');
        addRadVert(id, mapPt[id], id, pal.ink, id);
      }
      annot.addVertexLabel({
        id: 'O',
        x: O.x,
        y: O.y - 14,
        text: 'O',
        col: pal.dim,
        pal,
        fs: isCompact ? 10.5 : 12,
        candidates: [
          { x: O.x, y: O.y + 15 },
          { x: O.x - 16, y: O.y },
          { x: O.x + 16, y: O.y },
        ],
      });
    }
  } else if (sub === 'ext') {
    /* ------------ STATION 3b: Exterior Angle of Cyclic Quad ------------ */
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const C = toScreen(computed.C);
    const D = toScreen(computed.D);
    const E = toScreen(computed.E);
    const col = pal.orange;
    const E_draw = clipRayToRect(C, E, safeRect, 28);
    const uCE = normVec(E.x - C.x, E.y - C.y, 1, 0);
    const pCE = { x: -uCE.y, y: uCE.x };
    const perpAwayFromD = (pCE.x * (D.x - C.x) + pCE.y * (D.y - C.y)) > 0 ? { x: -pCE.x, y: -pCE.y } : pCE;

    const secR = isCompact ? 21 : 34;
    const sA = shortArcCCW(screenAngleDeg(A, B), screenAngleDeg(A, D));
    drawSectorScreen(ctx, A, secR, sA.start, sA.sweep, hexAlpha(col, '38'), col, 2.2);
    const sE = shortArcCCW(screenAngleDeg(C, D), screenAngleDeg(C, E));
    drawSectorScreen(ctx, C, secR, sE.start, sE.sweep, hexAlpha(col, '38'), col, 2.2);

    drawLine(ctx, A, B, col, 2.6);
    drawLine(ctx, B, E_draw, col, 2.8);
    drawLine(ctx, C, D, col, 2.6);
    drawLine(ctx, D, A, col, 2.6);

    const dExt = clamp(R * 0.28, 24, 50);
    const pillFs = isCompact ? 9.8 : isNarrow ? 11.2 : 13.5;
    const pA = bisectPoint(A, B, D, dExt);
    const pC = bisectPoint(C, D, E, dExt);
    annot.addPill({
      id: 'ext-a',
      x: pA.x,
      y: pA.y,
      text: formatAngle(computed.intOppAngleBAD),
      fg: pal.ink,
      bg: pal.pillBg,
      bd: col,
      fs: pillFs,
      padX: isCompact ? 4.5 : 7,
      padY: isCompact ? 2 : 3.5,
      anchorPt: A,
      leaderCol: hexAlpha(col, '77'),
      leaderThreshold: dExt + 14,
      candidates: [
        bisectPoint(A, B, D, dExt + 18),
        bisectPoint(A, B, D, Math.max(20, dExt - 14)),
      ],
    });
    annot.addPill({
      id: 'ext-c',
      x: pC.x,
      y: pC.y,
      text: formatAngle(computed.extAngleDCE),
      fg: pal.ink,
      bg: pal.pillBg,
      bd: col,
      fs: pillFs,
      padX: isCompact ? 4.5 : 7,
      padY: isCompact ? 2 : 3.5,
      anchorPt: C,
      leaderCol: hexAlpha(col, '88'),
      leaderThreshold: dExt + 14,
      candidates: [
        bisectPoint(C, D, E, dExt + 22),
        { x: C.x + uCE.x * (dExt + 8) + perpAwayFromD.x * 24, y: C.y + uCE.y * (dExt + 8) + perpAwayFromD.y * 24 },
        { x: C.x + perpAwayFromD.x * 36, y: C.y + perpAwayFromD.y * 36 },
        bisectPoint(C, D, E, Math.max(22, dExt - 14)),
        { x: C.x + uCE.x * (dExt * 0.65) - perpAwayFromD.x * 34, y: C.y + uCE.y * (dExt * 0.65) - perpAwayFromD.y * 34 },
      ],
    });

    const vk = computed.vertexKeys || ['A', 'B', 'C', 'D'];
    drawDragHandle(ctx, A, col, pal, activeHandle === vk[0], pulse);
    drawDragHandle(ctx, B, col, pal, activeHandle === vk[1], pulse);
    drawDragHandle(ctx, C, col, pal, activeHandle === vk[2], pulse);
    drawDragHandle(ctx, D, col, pal, activeHandle === vk[3], pulse);
    pushHandle(vk[0], A, 'circle');
    pushHandle(vk[1], B, 'circle');
    pushHandle(vk[2], C, 'circle');
    pushHandle(vk[3], D, 'circle');

    drawDot(ctx, E_draw, 4, col);
    annot.addPointObstacle(E_draw.x, E_draw.y, 6, 'E', false);
    addRadVert(vk[0], A, vk[0], pal.ink, vk[0]);
    addRadVert(vk[1], B, vk[1], pal.ink, vk[1]);
    addRadVert(vk[2], C, vk[2], pal.ink, vk[2]);
    addRadVert(vk[3], D, vk[3], pal.ink, vk[3]);

    const eLbl = annot.radialLabelPos(E_draw, uCE, 0, 'E', isCompact ? 11.5 : 13.5, 9, true);
    annot.addVertexLabel({
      id: 'E',
      x: eLbl.x,
      y: eLbl.y,
      text: 'E',
      col,
      pal,
      fs: isCompact ? 11.5 : 13.5,
      candidates: [
        { x: E_draw.x + perpAwayFromD.x * 16, y: E_draw.y + perpAwayFromD.y * 16 },
        { x: E_draw.x - perpAwayFromD.x * 16, y: E_draw.y - perpAwayFromD.y * 16 },
      ],
    });
  } else if (sub === 'concyclic') {
    /* ------------ STATION 3c: Converse Concyclic Lab ------------ */
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const C = toScreen(computed.C);
    const D = toScreen(computed.D);
    const activeCol = computed.isDegenerate ? pal.coral : computed.isConcyclic ? pal.mint : pal.amber;

    if (computed.isConcyclic) {
      drawCircle(ctx, cx, cy, R, pal.mint, 3.6, pal.isLight ? 0 : 14);
    }

    drawLine(ctx, A, B, pal.cyan, 2.4);
    drawLine(ctx, B, C, pal.cyan, 2.4);
    drawLine(ctx, C, D, activeCol, 2.5, computed.isConcyclic ? [] : [5, 4]);
    drawLine(ctx, D, A, activeCol, 2.5, computed.isConcyclic ? [] : [5, 4]);
    if (computed.isDegenerate) {
      drawLine(ctx, A, C, pal.coral, 2.2, [6, 4]);
    } else if (computed.testMode === 'same_segment') {
      drawLine(ctx, A, C, hexAlpha(pal.gold, '55'), 1.8, [4, 4]);
    }

    const dC = clamp(R * 0.26, 24, 46);
    const pillFs = isCompact ? 9.8 : isNarrow ? 11.2 : 12.2;
    const sB = shortArcCCW(screenAngleDeg(B, A), screenAngleDeg(B, C));
    drawSectorScreen(ctx, B, isCompact ? 19 : 30, sB.start, sB.sweep, hexAlpha(pal.cyan, '30'), pal.cyan, 2.0);
    const pB = bisectPoint(B, A, C, dC);
    annot.addPill({
      id: 'cc-b',
      x: pB.x,
      y: pB.y,
      text: formatAngle(computed.angleB),
      fg: pal.ink,
      bg: pal.pillBg,
      bd: pal.cyan,
      fs: pillFs,
      padX: isCompact ? 4.5 : 6.5,
      padY: isCompact ? 2 : 3,
      anchorPt: B,
      leaderCol: hexAlpha(pal.cyan, '77'),
      candidates: [
        bisectPoint(B, A, C, Math.max(18, dC - 10)),
        bisectPoint(B, A, C, dC + 14),
      ],
    });

    if (!computed.isDegenerate) {
      const sD = shortArcCCW(screenAngleDeg(D, A), screenAngleDeg(D, C));
      drawSectorScreen(ctx, D, isCompact ? 19 : 30, sD.start, sD.sweep, hexAlpha(activeCol, '32'), activeCol, 2.0);
      const pD = bisectPoint(D, A, C, dC);
      annot.addPill({
        id: 'cc-d',
        x: pD.x,
        y: pD.y,
        text: formatAngle(computed.angleD),
        fg: pal.ink,
        bg: pal.pillBg,
        bd: activeCol,
        fs: pillFs,
        padX: isCompact ? 4.5 : 6.5,
        padY: isCompact ? 2 : 3,
        anchorPt: D,
        leaderCol: hexAlpha(activeCol, '77'),
        candidates: [
          bisectPoint(D, A, C, dC + 16),
          bisectPoint(D, A, C, Math.max(18, dC - 10)),
        ],
      });
    }

    const bannerTxt = computed.isDegenerate
      ? (lang === 'en' ? '⚠ D lies on line AC (degenerate — not a quad)' : '⚠ D 落喺弦 AC 直線上（退化非四邊形）')
      : computed.isConcyclic
        ? (lang === 'en'
            ? (computed.testMode === 'opp_supp' ? '✓ CONCYCLIC! Opp. ∠s = 180° (Circle Unlocked)' : '✓ CONCYCLIC! Same-side ∠s equal')
            : (computed.testMode === 'opp_supp' ? '✓ 四點共圓！對角相加 180°（外接圓發光）' : '✓ 四點共圓！同側圓周角相等'))
        : (lang === 'en'
            ? (computed.testMode === 'opp_supp' ? `Not concyclic · ∠B+∠D = ${formatAngle(computed.oppSum)} ≠ 180°` : `Not concyclic · |∠D−∠B| = ${formatAngle(computed.sameSideDiff)}`)
            : (computed.testMode === 'opp_supp' ? `未共圓（D 喺圓${computed.position === 'inside' ? '內' : '外'}）· ∠B+∠D = ${formatAngle(computed.oppSum)}` : `未共圓 · 同側角差 ${formatAngle(computed.sameSideDiff)}`));

    topBanner = {
      text: bannerTxt,
      ink: computed.isConcyclic ? pal.okInk : pal.warnInk,
      bg: computed.isConcyclic ? pal.okBg : pal.warnBg,
      bd: computed.isConcyclic ? pal.okBd : pal.warnBd,
      font: 11.4,
    };

    drawDot(ctx, A, 5.2, pal.gold, pal.bg, 1.4);
    drawDot(ctx, B, 5.2, pal.gold, pal.bg, 1.4);
    drawDot(ctx, C, 5.2, pal.gold, pal.bg, 1.4);
    annot.addPointObstacle(A.x, A.y, 7.5, 'A', false);
    annot.addPointObstacle(B.x, B.y, 7.5, 'B', false);
    annot.addPointObstacle(C.x, C.y, 7.5, 'C', false);
    drawDragHandle(ctx, D, activeCol, pal, activeHandle === 'D', pulse);
    pushHandle('D', D, 'free', 26);

    addRadVert('A', A, 'A', pal.ink, null);
    addRadVert('B', B, 'B', pal.ink, null);
    addRadVert('C', C, 'C', pal.ink, null);
    const dDir = normVec(D.x - O.x, D.y - O.y, 0.7, -0.7);
    const dLbl = annot.radialLabelPos(D, dDir, 0, 'D', isCompact ? 12.5 : 14.5, 11, true);
    annot.addVertexLabel({
      id: 'D',
      x: dLbl.x,
      y: dLbl.y,
      text: 'D',
      col: activeCol,
      pal,
      fs: isCompact ? 12.5 : 14.5,
      ownHandle: 'D',
      candidates: [
        { x: D.x + 22, y: D.y },
        { x: D.x - 22, y: D.y },
        { x: D.x + 20, y: D.y + 18 },
        { x: D.x - 20, y: D.y + 18 },
      ],
    });
  } else if (sub === 'rad') {
    /* ------------ STATION 4a: Tangent ⊥ Radius ------------ */
    const P = toScreen(computed.P);
    const T1 = toScreen(computed.T1);
    const T2 = toScreen(computed.T2);
    const col = pal.violet;
    const T1_d = clipRayToRect(P, T1, safeRect, 24);
    const T2_d = clipRayToRect(P, T2, safeRect, 24);
    const uOP = normVec(P.x - O.x, P.y - O.y, 1, 0);
    const uTan = normVec(T2.x - P.x, T2.y - P.y, 0, -1);

    drawLine(ctx, T1_d, T2_d, col, 3.0, [], pal.isLight ? 0 : 7);
    drawLine(ctx, O, P, pal.gold, 2.8);
    drawRightAngle(ctx, P, O, T2, isCompact ? 11 : 15, col, 2.3);
    const d90 = clamp(R * 0.20, 22, 34);
    const lblP = bisectPoint(P, O, T2, d90);
    annot.addPill({
      id: 'rad-90',
      x: lblP.x,
      y: lblP.y,
      text: '90°',
      fg: pal.ink,
      bg: pal.pillBg,
      bd: col,
      fs: isCompact ? 10.5 : 13,
      padX: isCompact ? 4.5 : 7,
      padY: isCompact ? 2 : 3.5,
      anchorPt: P,
      leaderCol: hexAlpha(col, '77'),
      candidates: [
        bisectPoint(P, O, T2, d90 + 14),
        bisectPoint(P, O, T1, d90),
      ],
    });

    drawDragHandle(ctx, P, col, pal, activeHandle === 'P', pulse);
    pushHandle('P', P, 'circle');
    const oLbl = annot.radialLabelPos(O, { x: -uOP.x, y: -uOP.y }, 0, 'O', isCompact ? 11 : 13, 9, true);
    annot.addVertexLabel({
      id: 'O',
      x: oLbl.x,
      y: oLbl.y,
      text: 'O',
      col: pal.gold,
      pal,
      fs: isCompact ? 11 : 13,
      candidates: [
        { x: O.x - uOP.y * 16, y: O.y + uOP.x * 16 },
        { x: O.x + uOP.y * 16, y: O.y - uOP.x * 16 },
      ],
    });
    addRadVert('P', P, 'P', col, 'P');
    const tLbl = annot.radialLabelPos(T2_d, uTan, 0, 'T', isCompact ? 11 : 13, 8, true);
    annot.addVertexLabel({
      id: 'T',
      x: tLbl.x,
      y: tLbl.y,
      text: 'T',
      col,
      pal,
      fs: isCompact ? 11 : 13,
      candidates: [
        { x: T2_d.x + uOP.x * 16, y: T2_d.y + uOP.y * 16 },
        { x: T2_d.x - uOP.x * 16, y: T2_d.y - uOP.y * 16 },
      ],
    });
  } else if (sub === 'kite') {
    /* ------------ STATION 4b: Tangent Kite KA = KB ------------ */
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const K = toScreen(computed.K);
    const col = pal.teal;
    const okPx = Math.hypot(K.x - O.x, K.y - O.y);
    const uOK = normVec(K.x - O.x, K.y - O.y, 1, 0);
    const perpOK = { x: -uOK.y, y: uOK.x };

    const sO = shortArcCCW(screenAngleDeg(O, B), screenAngleDeg(O, A));
    drawSectorScreen(ctx, O, isCompact ? 19 : 32, sO.start, sO.sweep, hexAlpha(pal.gold, '2d'), pal.gold, 2.0);
    const sK = shortArcCCW(screenAngleDeg(K, A), screenAngleDeg(K, B));
    drawSectorScreen(ctx, K, isCompact ? 21 : 36, sK.start, sK.sweep, hexAlpha(col, '32'), col, 2.1);

    drawLine(ctx, O, K, hexAlpha(pal.dim, '55'), 1.3, [4, 5]);
    drawLine(ctx, O, A, pal.gold, 2.2, [6, 4]);
    drawLine(ctx, O, B, pal.gold, 2.2, [6, 4]);
    drawLine(ctx, A, K, col, 2.9, [], pal.isLight ? 0 : 7);
    drawLine(ctx, B, K, col, 2.9, [], pal.isLight ? 0 : 7);

    drawRightAngle(ctx, A, O, K, isCompact ? 9 : 12, col, 2.1);
    drawRightAngle(ctx, B, O, K, isCompact ? 9 : 12, col, 2.1);
    drawTicks(ctx, A, K, 2, isCompact ? 10 : 13, pal.ink, 2.2);
    drawTicks(ctx, B, K, 2, isCompact ? 10 : 13, pal.ink, 2.2);

    const kAngFs = isCompact ? 9.5 : isNarrow ? 11 : 12.8;
    const kLenFs = isCompact ? 9.2 : 11;
    const kPadX = isCompact ? 4.5 : 6.5;
    const kPadY = isCompact ? 2 : 3;
    const dO = clamp(Math.min(R * 0.27, okPx * 0.26), 18, 46);
    const dK = clamp(Math.min(R * 0.29, okPx * 0.26), 20, 50);
    const pO = bisectPoint(O, A, B, dO);
    const pK = bisectPoint(K, A, B, dK);
    const tightOK = okPx < 130;

    annot.addPill({
      id: 'kite-o',
      x: tightOK ? pO.x - perpOK.x * 16 : pO.x,
      y: tightOK ? pO.y - perpOK.y * 16 : pO.y,
      text: formatAngle(computed.angleAOB),
      fg: pal.ink,
      bg: pal.pillBg,
      bd: pal.gold,
      fs: kAngFs,
      padX: kPadX,
      padY: kPadY,
      anchorPt: O,
      leaderCol: hexAlpha(pal.gold, '88'),
      leaderThreshold: dO + 10,
      candidates: [
        { x: O.x - uOK.x * 32, y: O.y - uOK.y * 32 },
        { x: pO.x - perpOK.x * 26, y: pO.y - perpOK.y * 26 },
        { x: pO.x + perpOK.x * 26, y: pO.y + perpOK.y * 26 },
      ],
    });
    annot.addPill({
      id: 'kite-k',
      x: tightOK ? pK.x + perpOK.x * 16 : pK.x,
      y: tightOK ? pK.y + perpOK.y * 16 : pK.y,
      text: formatAngle(computed.angleAKB),
      fg: pal.ink,
      bg: pal.pillBg,
      bd: col,
      fs: kAngFs,
      padX: kPadX,
      padY: kPadY,
      anchorPt: K,
      leaderCol: hexAlpha(col, '88'),
      leaderThreshold: dK + 10,
      candidates: [
        { x: K.x + uOK.x * 34, y: K.y + uOK.y * 34 },
        { x: pK.x + perpOK.x * 26, y: pK.y + perpOK.y * 26 },
        { x: pK.x - perpOK.x * 26, y: pK.y - perpOK.y * 26 },
      ],
    });

    const kaTxt = `KA=${formatNum(computed.lenKA)}`;
    const kbTxt = `KB=${formatNum(computed.lenKB)}`;
    const kaSz = measurePillSize(ctx, kaTxt, kLenFs, kPadX, kPadY);
    const kbSz = measurePillSize(ctx, kbTxt, kLenFs, kPadX, kPadY);
    const midAK = { x: (A.x + K.x) / 2, y: (A.y + K.y) / 2 };
    const midBK = { x: (B.x + K.x) / 2, y: (B.y + K.y) / 2 };
    const uAK = normVec(K.x - A.x, K.y - A.y, 1, 0);
    let nAK = { x: -uAK.y, y: uAK.x };
    if (nAK.x * (A.x - O.x) + nAK.y * (A.y - O.y) < 0) nAK = { x: -nAK.x, y: -nAK.y };
    const uBK = normVec(K.x - B.x, K.y - B.y, 1, 0);
    let nBK = { x: -uBK.y, y: uBK.x };
    if (nBK.x * (B.x - O.x) + nBK.y * (B.y - O.y) < 0) nBK = { x: -nBK.x, y: -nBK.y };
    const offAK = (isCompact ? 9 : 13) + Math.abs(nAK.x) * (kaSz.w / 2) + Math.abs(nAK.y) * (kaSz.h / 2);
    const offBK = (isCompact ? 9 : 13) + Math.abs(nBK.x) * (kbSz.w / 2) + Math.abs(nBK.y) * (kbSz.h / 2);

    annot.addPill({
      id: 'kite-ka',
      x: midAK.x + nAK.x * offAK,
      y: midAK.y + nAK.y * offAK,
      text: kaTxt,
      fg: col,
      bg: pal.pillBg,
      bd: col,
      fs: kLenFs,
      padX: kPadX,
      padY: kPadY,
      anchorPt: midAK,
      leaderCol: hexAlpha(col, '77'),
      candidates: [
        { x: midAK.x + nAK.x * (offAK + 14), y: midAK.y + nAK.y * (offAK + 14) },
        { x: midAK.x + nAK.x * offAK + uAK.x * 18, y: midAK.y + nAK.y * offAK + uAK.y * 18 },
      ],
    });
    annot.addPill({
      id: 'kite-kb',
      x: midBK.x + nBK.x * offBK,
      y: midBK.y + nBK.y * offBK,
      text: kbTxt,
      fg: col,
      bg: pal.pillBg,
      bd: col,
      fs: kLenFs,
      padX: kPadX,
      padY: kPadY,
      anchorPt: midBK,
      leaderCol: hexAlpha(col, '77'),
      candidates: [
        { x: midBK.x + nBK.x * (offBK + 14), y: midBK.y + nBK.y * (offBK + 14) },
        { x: midBK.x + nBK.x * offBK + uBK.x * 18, y: midBK.y + nBK.y * offBK + uBK.y * 18 },
      ],
    });

    drawDot(ctx, A, 5, col, pal.bg, 1.4);
    drawDot(ctx, B, 5, col, pal.bg, 1.4);
    annot.addPointObstacle(A.x, A.y, 7, 'A', false);
    annot.addPointObstacle(B.x, B.y, 7, 'B', false);
    drawDragHandle(ctx, K, col, pal, activeHandle === 'K', pulse);
    pushHandle('K', K, 'free', 26);

    const oLbl = annot.radialLabelPos(O, { x: -uOK.x, y: -uOK.y }, 0, 'O', isCompact ? 11 : 13, 9, true);
    annot.addVertexLabel({
      id: 'O',
      x: oLbl.x,
      y: oLbl.y,
      text: 'O',
      col: pal.gold,
      pal,
      fs: isCompact ? 11 : 13,
      candidates: [
        { x: O.x + perpOK.x * 18, y: O.y + perpOK.y * 18 },
        { x: O.x - perpOK.x * 18, y: O.y - perpOK.y * 18 },
      ],
    });
    addRadVert('A', A, 'A', pal.ink, null);
    addRadVert('B', B, 'B', pal.ink, null);
    const kLbl = annot.radialLabelPos(K, uOK, 0, 'K', isCompact ? 12.5 : 14.5, 12, true);
    annot.addVertexLabel({
      id: 'K',
      x: kLbl.x,
      y: kLbl.y,
      text: 'K',
      col,
      pal,
      fs: isCompact ? 12.5 : 14.5,
      ownHandle: 'K',
      candidates: [
        { x: K.x + perpOK.x * 22, y: K.y + perpOK.y * 22 },
        { x: K.x - perpOK.x * 22, y: K.y - perpOK.y * 22 },
      ],
    });
  } else if (sub === 'alt') {
    /* ------------ STATION 4c: Alternate Segment + Limit Proof ------------ */
    const P = toScreen(computed.P);
    const Q = toScreen(computed.Q);
    const Rpt = toScreen(computed.R);
    const T_L = toScreen(computed.T_L);
    const T_R = toScreen(computed.T_R);
    const S = toScreen(computed.S);
    const S_back = toScreen(computed.S_back);
    const E = toScreen(computed.E);

    const hlCol = pal.coral;
    const gold = pal.gold;
    const isLimitMode = !computed.isAtLimit;
    const dTan = clamp(R * 0.30, 24, 58);
    const dAlt = clamp(R * 0.28, 24, 52);
    const pillFs = isCompact ? 9.8 : isNarrow ? 11.5 : 13.5;
    const uOP = normVec(P.x - cx, P.y - cy, 0, 1);
    const uTanP = { x: -uOP.y, y: uOP.x };

    const T_L_d = clipRayToRect(P, T_L, safeRect, 28);
    const T_R_d = clipRayToRect(P, T_R, safeRect, 28);
    drawLine(ctx, T_L_d, T_R_d, isLimitMode ? hexAlpha(gold, '55') : gold, isLimitMode ? 2.0 : 3.0, isLimitMode ? [6, 4] : [], !isLimitMode && !pal.isLight ? 6 : 0);

    if (isLimitMode) {
      const E_d = clipRayToRect(P, E, safeRect, 28);
      const S_back_d = clipRayToRect(P, S_back, safeRect, 28);
      drawLine(ctx, S_back_d, E_d, pal.cyan, 2.7, [], pal.isLight ? 0 : 6);
      drawLine(ctx, S, Rpt, pal.cyan, 2.1, [5, 4]);
      drawLine(ctx, P, Q, gold, 3.0);
      drawLine(ctx, Rpt, Q, pal.creamLine, 2.2);
      drawLine(ctx, P, Rpt, hexAlpha(pal.creamLine, '66'), 1.6, [4, 4]);

      const scExt = shortArcCCW(screenAngleDeg(P, E), screenAngleDeg(P, Q));
      drawSectorScreen(ctx, P, isCompact ? 22 : 40, scExt.start, scExt.sweep, hexAlpha(pal.cyan, '34'), pal.cyan, 2.2);
      const scOpp = shortArcCCW(screenAngleDeg(Rpt, S), screenAngleDeg(Rpt, Q));
      drawSectorScreen(ctx, Rpt, isCompact ? 21 : 38, scOpp.start, scOpp.sweep, hexAlpha(pal.cyan, '34'), pal.cyan, 2.2);

      const pExt = bisectPoint(P, E, Q, dTan);
      const pOpp = bisectPoint(Rpt, S, Q, dAlt);
      annot.addPill({
        id: 'alt-ext',
        x: pExt.x,
        y: pExt.y,
        text: formatAngle(computed.secantExtDeg),
        fg: pal.ink,
        bg: pal.pillBg,
        bd: pal.cyan,
        fs: pillFs,
        padX: isCompact ? 4.5 : 7,
        padY: isCompact ? 2 : 3.5,
        anchorPt: P,
        leaderCol: hexAlpha(pal.cyan, '77'),
        leaderThreshold: dTan + 14,
        candidates: [
          bisectPoint(P, E, Q, dTan + 18),
          bisectPoint(P, E, Q, Math.max(20, dTan - 12)),
        ],
      });
      annot.addPill({
        id: 'alt-opp',
        x: pOpp.x,
        y: pOpp.y,
        text: formatAngle(computed.oppCyclicDeg),
        fg: pal.ink,
        bg: pal.pillBg,
        bd: pal.cyan,
        fs: pillFs,
        padX: isCompact ? 4.5 : 7,
        padY: isCompact ? 2 : 3.5,
        anchorPt: Rpt,
        leaderCol: hexAlpha(pal.cyan, '77'),
        leaderThreshold: dAlt + 14,
        candidates: [
          bisectPoint(Rpt, S, Q, dAlt + 18),
          bisectPoint(Rpt, S, Q, Math.max(20, dAlt - 12)),
        ],
      });

      drawDot(ctx, S, 6.2, pal.cyan, pal.handleBg, 2.0, pal.isLight ? 0 : 9);
      annot.addPointObstacle(S.x, S.y, 8, 'S', false);
      const spClose = Math.hypot(S.x - P.x, S.y - P.y) < 58;
      const sTxt = 'S → P';
      const sFs = isCompact ? 10.2 : 11.5;
      const uOS = normVec(S.x - cx, S.y - cy, -1, 0);
      const uSP = normVec(S.x - P.x, S.y - P.y, -uTanP.x, -uTanP.y);
      const sDir = spClose ? normVec(uSP.x * 1.1 + uOS.x * 1.0, uSP.y * 1.1 + uOS.y * 1.0, -1, -0.5) : uOS;
      const sLbl = annot.radialLabelPos(S, sDir, 0, sTxt, sFs, spClose ? 17 : 11, true);
      annot.addVertexLabel({
        id: 'S',
        x: sLbl.x,
        y: sLbl.y,
        text: sTxt,
        col: pal.cyan,
        pal,
        fs: sFs,
        anchorPt: S,
        leaderCol: hexAlpha(pal.cyan, '99'),
        forceLeader: spClose,
        leaderThreshold: 22,
        candidates: [
          { x: S.x + uSP.x * 36 + uOS.x * 22, y: S.y + uSP.y * 36 + uOS.y * 22 },
          { x: S.x + uOS.x * 30 - uSP.x * 16, y: S.y + uOS.y * 30 - uSP.y * 16 },
          { x: S.x + uSP.x * 40 - uOS.x * 18, y: S.y + uSP.y * 40 - uOS.y * 18 },
        ],
      });

      const uPE = normVec(E_d.x - P.x, E_d.y - P.y, 1, 0);
      const eLbl = annot.radialLabelPos(E_d, uPE, 0, 'E', isCompact ? 11 : 12.5, 8, true);
      annot.addVertexLabel({
        id: 'E',
        x: eLbl.x,
        y: eLbl.y,
        text: 'E',
        col: pal.cyan,
        pal,
        fs: isCompact ? 11 : 12.5,
        candidates: [
          { x: E_d.x + uOP.x * 16, y: E_d.y + uOP.y * 16 },
          { x: E_d.x - uPE.y * 16, y: E_d.y + uPE.x * 16 },
        ],
      });

      topBanner = {
        text: lang === 'en'
          ? `Limit t=${computed.limitT.toFixed(2)}: ∠EPQ = ∠SRQ = ${formatAngle(computed.secantExtDeg)}`
          : `極限證明 t=${computed.limitT.toFixed(2)}：外角 ∠EPQ = ∠SRQ = ${formatAngle(computed.secantExtDeg)}`,
        ink: pal.ink,
        bg: pal.pillBg,
        bd: pal.cyan,
        font: 11.4,
      };
    } else {
      const isRight = computed.side === 'right';
      const tanIsRight = computed.activeTanSide === 'right';
      const chordEnd = isRight ? Q : Rpt;
      const tanRay = tanIsRight ? T_R : T_L;
      const oppVert = isRight ? Rpt : Q;
      const adjVert = isRight ? Q : Rpt;

      const sTan = shortArcCCW(screenAngleDeg(P, tanRay), screenAngleDeg(P, chordEnd));
      drawSectorScreen(ctx, P, isCompact ? 23 : 44, sTan.start, sTan.sweep, hexAlpha(hlCol, '38'), hlCol, 2.3);
      const sAlt = shortArcCCW(screenAngleDeg(oppVert, P), screenAngleDeg(oppVert, chordEnd));
      drawSectorScreen(ctx, oppVert, isCompact ? 22 : 40, sAlt.start, sAlt.sweep, hexAlpha(hlCol, '38'), hlCol, 2.3);

      drawLine(ctx, P, adjVert, pal.creamLine, 2.1);
      drawLine(ctx, Rpt, Q, pal.creamLine, 2.1);
      drawLine(ctx, P, oppVert, pal.creamLine, 2.1);
      drawLine(ctx, P, chordEnd, gold, 3.4, [], pal.isLight ? 0 : 8);

      const uPT = normVec(tanRay.x - P.x, tanRay.y - P.y, tanIsRight ? 1 : -1, 0);
      const startPt = bisectPoint(P, tanRay, chordEnd, isCompact ? 20 : 36);
      const endPt = bisectPoint(oppVert, P, chordEnd, isCompact ? 22 : 42);
      const midX = (startPt.x + endPt.x) * 0.5 + uPT.x * 16 + uOP.x * 8;
      const midY = (startPt.y + endPt.y) * 0.5 + uPT.y * 16 + uOP.y * 8;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([5, 4]);
      ctx.moveTo(startPt.x, startPt.y);
      ctx.quadraticCurveTo(midX, midY, endPt.x, endPt.y);
      ctx.strokeStyle = hlCol;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.setLineDash([]);
      const dir = Math.atan2(endPt.y - midY, endPt.x - midX);
      drawArrowHead(ctx, endPt, dir, 8, hlCol);
      ctx.restore();

      const pTan = bisectPoint(P, tanRay, chordEnd, dTan);
      const pAlt = bisectPoint(oppVert, P, chordEnd, dAlt);
      annot.addPill({
        id: 'alt-tan',
        x: pTan.x,
        y: pTan.y,
        text: formatAngle(computed.tanChordDeg),
        fg: pal.ink,
        bg: pal.pillBg,
        bd: hlCol,
        fs: pillFs,
        padX: isCompact ? 4.5 : 7,
        padY: isCompact ? 2 : 3.5,
        anchorPt: P,
        leaderCol: hexAlpha(hlCol, '88'),
        leaderThreshold: dTan + 10,
        candidates: [
          { x: pTan.x + uPT.x * 24 - uOP.x * 22, y: pTan.y + uPT.y * 24 - uOP.y * 22 },
          { x: P.x + uPT.x * 46 + uOP.x * 18, y: P.y + uPT.y * 46 + uOP.y * 18 },
          bisectPoint(P, tanRay, chordEnd, Math.max(20, dTan - 16)),
          { x: P.x + uPT.x * 36 - uOP.x * 34, y: P.y + uPT.y * 36 - uOP.y * 34 },
        ],
      });
      annot.addPill({
        id: 'alt-inscr',
        x: pAlt.x,
        y: pAlt.y,
        text: formatAngle(computed.altInscribedDeg),
        fg: pal.ink,
        bg: pal.pillBg,
        bd: hlCol,
        fs: pillFs,
        padX: isCompact ? 4.5 : 7,
        padY: isCompact ? 2 : 3.5,
        anchorPt: oppVert,
        leaderCol: hexAlpha(hlCol, '77'),
        leaderThreshold: dAlt + 14,
        candidates: [
          bisectPoint(oppVert, P, chordEnd, dAlt + 18),
          bisectPoint(oppVert, P, chordEnd, Math.max(20, dAlt - 14)),
        ],
      });
    }

    drawDragHandle(ctx, P, gold, pal, activeHandle === 'P', pulse);
    drawDragHandle(ctx, Q, pal.gold, pal, activeHandle === 'Q', pulse);
    drawDragHandle(ctx, Rpt, hlCol, pal, activeHandle === 'R', pulse);
    pushHandle('P', P, 'circle');
    pushHandle('Q', Q, 'circle');
    pushHandle('R', Rpt, 'circle');

    const pTxt = lang === 'en' ? 'P (touch)' : 'P (切點)';
    const pFs = isShort ? 10.2 : 12;
    const pGap = isShort ? 13 : 14;
    const pLbl = annot.radialLabelPos(P, uOP, 0, pTxt, pFs, pGap, true);
    const pSide1 = annot.radialLabelPos(P, normVec(uOP.x * 0.5 + uTanP.x, uOP.y * 0.5 + uTanP.y, 1, 0), 0, pTxt, pFs, pGap + 2, true);
    const pSide2 = annot.radialLabelPos(P, normVec(uOP.x * 0.5 - uTanP.x, uOP.y * 0.5 - uTanP.y, -1, 0), 0, pTxt, pFs, pGap + 2, true);
    const pAbove1 = { x: P.x - uTanP.x * 50 - uOP.x * 14, y: P.y - uTanP.y * 50 - uOP.y * 14 };
    const pAbove2 = { x: P.x + uTanP.x * 50 - uOP.x * 14, y: P.y + uTanP.y * 50 - uOP.y * 14 };
    annot.addVertexLabel({
      id: 'P',
      x: pLbl.x,
      y: pLbl.y,
      text: pTxt,
      col: gold,
      pal,
      fs: pFs,
      ownHandle: 'P',
      candidates: [
        { x: pSide1.x, y: pSide1.y },
        { x: pSide2.x, y: pSide2.y },
        pAbove1,
        pAbove2,
        { x: P.x - uOP.x * 26, y: P.y - uOP.y * 26 },
      ],
    });
    addRadVert('Q', Q, 'Q', pal.ink, 'Q');
    addRadVert('R', Rpt, 'R', pal.ink, 'R');
  }

  // Vector-only Tour Director Overlays (zero fillText; drawn cleanly below pills/labels)
  if (tourCue) {
    drawTourDirectorOverlays(ctx, sub, computed, { toScreen, cx, cy, R, pal, pulse, isCompact, safeRect }, tourCue, reducedMotion);
  }

  // Reserve top banner obstacle BEFORE resolving annotations so nothing ever touches it
  const bannerLayout = computeTopBannerLayout(ctx, topBanner, w, cx, isNarrow, isShort, domObstacles);
  if (bannerLayout) annot.addObstacleRect(bannerLayout.rect);

  // Resolve and draw all vertex labels + pills cleanly above handles
  const labelRects = annot.resolveAndDraw();

  // Draw top banner last
  if (bannerLayout) {
    drawPill(
      ctx,
      bannerLayout.x,
      bannerLayout.y,
      bannerLayout.text,
      bannerLayout.ink,
      bannerLayout.bg,
      bannerLayout.bd,
      bannerLayout.fs,
      bannerLayout.padX,
      bannerLayout.padY
    );
  }

  return {
    sx,
    sy,
    cx,
    cy,
    R,
    width: w,
    height: h,
    handles,
    labelRects,
    bannerRect: bannerLayout ? bannerLayout.rect : null,
    plotArea: { x: cx - R - 18, y: cy - R - 18, w: (R + 18) * 2, h: (R + 18) * 2 },
  };
}

/* =====================================================================
 * Mini Theorem Renderer (3x3 Cheat Sheet Modal)
 * ===================================================================== */
function drawMiniPill(ctx, x, y, txt, ink, bg, bd, fontPx = 6.8) {
  ctx.save();
  ctx.font = `800 ${fontPx}px ui-monospace, monospace`;
  const tw = ctx.measureText(txt).width;
  const pw = tw + 6.5;
  const ph = fontPx + 4.0;
  const rx = x - pw / 2;
  const ry = y - ph / 2;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(rx, ry, pw, ph, ph / 2);
  else ctx.rect(rx, ry, pw, ph);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = bd;
  ctx.lineWidth = 0.85;
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, x, y + 0.3);
  ctx.restore();
}

export function renderMiniTheorem(cv, n, col, theme = 'dark') {
  const ctx = cv.getContext('2d');
  const dpr = 2;
  const w = 136;
  const h = 100;
  cv.width = w * dpr;
  cv.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const pal = getPalette(theme);
  const cx = w / 2;
  const cy = h / 2;
  const R = 34;
  const O = { x: cx, y: cy };
  const sPt = (x0, y0, r0, deg) => ({ x: x0 + r0 * Math.cos(degToRad(deg)), y: y0 - r0 * Math.sin(degToRad(deg)) });

  drawCircle(ctx, cx, cy, R, pal.circleSoft, 1.5, 0);

  if (n === 1) {
    const A = sPt(cx, cy, R, 215), B = sPt(cx, cy, R, 325), C = sPt(cx, cy, R, 98);
    const ac = shortArcCCW(screenAngleDeg(C, A), screenAngleDeg(C, B));
    drawSectorScreen(ctx, C, 12, ac.start, ac.sweep, hexAlpha(col, '33'), col, 1.2);
    const ao = shortArcCCW(screenAngleDeg(O, A), screenAngleDeg(O, B));
    drawSectorScreen(ctx, O, 10, ao.start, ao.sweep, hexAlpha(col, '40'), col, 1.2);
    drawLine(ctx, C, A, col, 1.7); drawLine(ctx, C, B, col, 1.7);
    drawLine(ctx, O, A, col, 1.7); drawLine(ctx, O, B, col, 1.7);
    drawDot(ctx, O, 2.3, pal.gold);
    drawMiniPill(ctx, cx - 2, cy - 12, '55°', pal.ink, pal.pillBg, hexAlpha(col, '99'), 6.6);
    drawMiniPill(ctx, cx, cy + 21, '110°', pal.ink, pal.pillBg, hexAlpha(col, '99'), 6.6);
  } else if (n === 2) {
    const A = sPt(cx, cy, R, 180), B = sPt(cx, cy, R, 0), C = sPt(cx, cy, R, 124);
    drawRightAngle(ctx, C, A, B, 7.5, col, 1.5);
    drawLine(ctx, A, B, pal.gold, 1.6);
    drawLine(ctx, A, C, col, 1.8); drawLine(ctx, B, C, col, 1.8);
    drawDot(ctx, O, 2.3, pal.gold);
    drawMiniPill(ctx, C.x + 15, C.y + 18, '90°', col, pal.pillBg, hexAlpha(col, '99'), 6.6);
  } else if (n === 3) {
    const A = sPt(cx, cy, R, 224), B = sPt(cx, cy, R, 316), C = sPt(cx, cy, R, 130), D = sPt(cx, cy, R, 50);
    const ac = shortArcCCW(screenAngleDeg(C, A), screenAngleDeg(C, B));
    drawSectorScreen(ctx, C, 9.5, ac.start, ac.sweep, hexAlpha(col, '35'), col, 1.2);
    const ad = shortArcCCW(screenAngleDeg(D, A), screenAngleDeg(D, B));
    drawSectorScreen(ctx, D, 9.5, ad.start, ad.sweep, hexAlpha(col, '35'), col, 1.2);
    drawLine(ctx, A, B, pal.circleSoft, 1.2, [3, 2]);
    drawLine(ctx, A, C, col, 1.5); drawLine(ctx, B, C, col, 1.5);
    drawLine(ctx, A, D, pal.creamLine, 1.4); drawLine(ctx, B, D, pal.creamLine, 1.4);
    const pxC = bisectPoint(C, A, B, 21);
    const pxD = bisectPoint(D, A, B, 21);
    drawMiniPill(ctx, pxC.x, pxC.y, 'x', col, pal.pillBg, hexAlpha(col, '99'), 7.0);
    drawMiniPill(ctx, pxD.x, pxD.y, 'x', col, pal.pillBg, hexAlpha(col, '99'), 7.0);
  } else if (n === 4) {
    const A = sPt(cx, cy, R, 148), B = sPt(cx, cy, R, 222), C = sPt(cx, cy, R, 322), D = sPt(cx, cy, R, 52);
    const aa = shortArcCCW(screenAngleDeg(A, D), screenAngleDeg(A, B));
    drawSectorScreen(ctx, A, 10.5, aa.start, aa.sweep, hexAlpha(col, '40'), col, 1.3);
    const ac = shortArcCCW(screenAngleDeg(C, B), screenAngleDeg(C, D));
    drawSectorScreen(ctx, C, 10.5, ac.start, ac.sweep, hexAlpha(col, '40'), col, 1.3);
    drawLine(ctx, A, B, col, 1.6); drawLine(ctx, B, C, col, 1.6);
    drawLine(ctx, C, D, col, 1.6); drawLine(ctx, D, A, col, 1.6);
    const pA = bisectPoint(A, D, B, 21);
    const pC = bisectPoint(C, B, D, 21);
    drawMiniPill(ctx, pA.x, pA.y, '95°', pal.ink, pal.pillBg, hexAlpha(col, '99'), 6.6);
    drawMiniPill(ctx, pC.x, pC.y, '85°', pal.ink, pal.pillBg, hexAlpha(col, '99'), 6.6);
  } else if (n === 5) {
    ctx.clearRect(0, 0, w, h);
    const c2 = cx - 10;
    const r2 = R - 2;
    drawCircle(ctx, c2, cy, r2, pal.circleSoft, 1.5, 0);
    const A = sPt(c2, cy, r2, 130), B = sPt(c2, cy, r2, 220), C = sPt(c2, cy, r2, 325), D = sPt(c2, cy, r2, 42);
    const dx = C.x - B.x, dy = C.y - B.y, dl = Math.hypot(dx, dy) || 1;
    const E = { x: C.x + (dx / dl) * 24, y: C.y + (dy / dl) * 24 };
    const aa = shortArcCCW(screenAngleDeg(A, B), screenAngleDeg(A, D));
    drawSectorScreen(ctx, A, 10, aa.start, aa.sweep, hexAlpha(col, '40'), col, 1.3);
    const ae = shortArcCCW(screenAngleDeg(C, D), screenAngleDeg(C, E));
    drawSectorScreen(ctx, C, 10, ae.start, ae.sweep, hexAlpha(col, '40'), col, 1.3);
    drawLine(ctx, A, B, col, 1.5); drawLine(ctx, B, E, col, 1.5);
    drawLine(ctx, C, D, col, 1.5); drawLine(ctx, D, A, col, 1.5);
    const pA = bisectPoint(A, B, D, 20);
    const pC = bisectPoint(C, D, E, 20);
    drawMiniPill(ctx, pA.x, pA.y, 'θ', col, pal.pillBg, hexAlpha(col, '99'), 7.0);
    drawMiniPill(ctx, pC.x, pC.y, 'θ', col, pal.pillBg, hexAlpha(col, '99'), 7.0);
  } else if (n === 6) {
    const P = sPt(cx, cy, R, 0);
    drawLine(ctx, { x: P.x, y: 11 }, { x: P.x, y: h - 11 }, col, 1.9);
    drawLine(ctx, O, P, pal.gold, 1.6);
    drawRightAngle(ctx, P, O, { x: P.x, y: 11 }, 7.5, col, 1.5);
    drawDot(ctx, O, 2.5, pal.gold);
    drawMiniPill(ctx, P.x - 19, P.y - 14, '90°', col, pal.pillBg, hexAlpha(col, '99'), 6.6);
  } else if (n === 7) {
    ctx.clearRect(0, 0, w, h);
    const c2 = 46, r2 = 28;
    const o2 = { x: c2, y: cy };
    const A = sPt(c2, cy, r2, 58), B = sPt(c2, cy, r2, -58);
    const K = { x: c2 + r2 / Math.cos(degToRad(58)), y: cy };
    drawCircle(ctx, c2, cy, r2, pal.circleSoft, 1.5, 0);
    drawLine(ctx, o2, A, pal.gold, 1.2, [3, 2]); drawLine(ctx, o2, B, pal.gold, 1.2, [3, 2]);
    drawLine(ctx, A, K, col, 1.8); drawLine(ctx, B, K, col, 1.8);
    drawRightAngle(ctx, A, o2, K, 6, col, 1.3);
    drawRightAngle(ctx, B, o2, K, 6, col, 1.3);
    drawTicks(ctx, A, K, 2, 6.5, col, 1.35);
    drawTicks(ctx, B, K, 2, 6.5, col, 1.35);
    drawDot(ctx, o2, 2.4, pal.gold); drawDot(ctx, K, 2.8, col);
  } else if (n === 8) {
    const A = sPt(cx, cy, R, 218), B = sPt(cx, cy, R, 322);
    const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    drawLine(ctx, A, B, pal.creamLine, 1.7);
    drawLine(ctx, O, M, col, 1.8);
    drawRightAngle(ctx, M, O, A, 7, col, 1.4);
    drawTicks(ctx, A, M, 1, 7, col, 1.5);
    drawTicks(ctx, M, B, 1, 7, col, 1.5);
    drawDot(ctx, O, 2.4, pal.gold); drawDot(ctx, M, 2.3, col);
  } else if (n === 9) {
    ctx.clearRect(0, 0, w, h);
    const c2y = cy - 4, r2 = R - 2;
    drawCircle(ctx, cx, c2y, r2, pal.circleSoft, 1.5, 0);
    const P = sPt(cx, c2y, r2, 270), Q = sPt(cx, c2y, r2, 38), Rm = sPt(cx, c2y, r2, 148);
    drawLine(ctx, { x: 14, y: P.y }, { x: w - 14, y: P.y }, col, 1.7);
    const ap = shortArcCCW(0, screenAngleDeg(P, Q));
    drawSectorScreen(ctx, P, 13, ap.start, ap.sweep, hexAlpha(pal.coral, '44'), pal.coral, 1.3);
    const ar = shortArcCCW(screenAngleDeg(Rm, P), screenAngleDeg(Rm, Q));
    drawSectorScreen(ctx, Rm, 12, ar.start, ar.sweep, hexAlpha(pal.coral, '44'), pal.coral, 1.3);
    drawLine(ctx, P, Q, col, 1.7);
    drawLine(ctx, P, Rm, pal.creamLine, 1.3); drawLine(ctx, Rm, Q, pal.creamLine, 1.3);
    const pAlt = bisectPoint(Rm, P, Q, 22);
    drawMiniPill(ctx, P.x + 28, P.y - 10, '64°', pal.coral, pal.pillBg, hexAlpha(pal.coral, '99'), 6.6);
    drawMiniPill(ctx, pAlt.x, pAlt.y, '64°', pal.coral, pal.pillBg, hexAlpha(pal.coral, '99'), 6.6);
  }
}

/* =====================================================================
 * Speedrun Challenge Canvas (60s Quiz — Zero Spoiler)
 * ===================================================================== */
export function renderSpeedrunCanvas(cv, q, theme = 'dark') {
  const ctx = cv.getContext('2d');
  const dpr = 2;
  const w = 340;
  const h = 196;
  cv.width = w * dpr;
  cv.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const pal = getPalette(theme);
  drawBackground(ctx, w, h, pal);
  const cx = q.kind === 'tangent_kite' ? w * 0.31 : w * 0.5;
  const cy = h * 0.5;
  const R = q.kind === 'tangent_kite' ? 50 : 66;
  const sx = R / (q.data.r || 5);
  const ts = (pt) => ({ x: cx + pt.x * sx, y: cy - pt.y * sx });
  const O = { x: cx, y: cy };

  drawCircle(ctx, cx, cy, R, pal.circle, 2.0, pal.isLight ? 0 : 6);

  if (q.kind === 'oabc_trap') {
    const A = ts(q.data.A), B = ts(q.data.B), C = ts(q.data.C);
    const sB = shortArcCCW(screenAngleDeg(B, A), screenAngleDeg(B, C));
    drawSectorScreen(ctx, B, 22, sB.start, sB.sweep, hexAlpha(pal.cyan, '34'), pal.cyan, 1.7);
    const sO = shortArcCCW(screenAngleDeg(O, A), screenAngleDeg(O, C));
    drawSectorScreen(ctx, O, 20, sO.start, sO.sweep, hexAlpha(pal.coral, '38'), pal.coral, 1.8);
    drawLine(ctx, A, B, pal.cyan, 2.2); drawLine(ctx, B, C, pal.cyan, 2.2);
    drawLine(ctx, O, A, pal.coral, 2.2); drawLine(ctx, O, C, pal.coral, 2.2);
    drawDot(ctx, O, 3.8, pal.gold); drawDot(ctx, A, 3.8, pal.ink); drawDot(ctx, B, 3.8, pal.ink); drawDot(ctx, C, 3.8, pal.ink);
    drawVertexLabel(ctx, A, cx, cy, 'A', 13, pal.ink, pal, 11.5);
    drawVertexLabel(ctx, B, cx, cy, 'B', 13, pal.ink, pal, 11.5);
    drawVertexLabel(ctx, C, cx, cy, 'C', 13, pal.ink, pal, 11.5);
    drawVertexLabel(ctx, { x: O.x, y: O.y - 12 }, O.x, O.y, 'O', 2, pal.gold, pal, 11);
    const pB = bisectPoint(B, A, C, 32);
    const pO = bisectPoint(O, A, C, 30);
    drawPill(ctx, pB.x, pB.y, formatAngle(Math.round(q.data.angleB)), pal.ink, pal.pillBg, pal.cyan, 10.5, 5, 2);
    drawPill(ctx, pO.x, pO.y, '?', pal.coral, pal.pillBg, pal.coral, 11.5, 6, 2);
  } else if (q.kind === 'centre_to_inscribed') {
    const A = ts(q.data.A), B = ts(q.data.B), C = ts(q.data.C);
    const sC = shortArcCCW(screenAngleDeg(C, A), screenAngleDeg(C, B));
    drawSectorScreen(ctx, C, 22, sC.start, sC.sweep, hexAlpha(pal.coral, '32'), pal.coral, 1.7);
    const sO = shortArcCCW(screenAngleDeg(O, A), screenAngleDeg(O, B));
    drawSectorScreen(ctx, O, 20, sO.start, sO.sweep, hexAlpha(pal.gold, '32'), pal.gold, 1.7);
    drawLine(ctx, A, C, pal.coral, 2.1); drawLine(ctx, B, C, pal.coral, 2.1);
    drawLine(ctx, O, A, pal.gold, 2.1); drawLine(ctx, O, B, pal.gold, 2.1);
    drawDot(ctx, O, 3.8, pal.gold); drawDot(ctx, A, 3.8, pal.ink); drawDot(ctx, B, 3.8, pal.ink); drawDot(ctx, C, 3.8, pal.ink);
    drawVertexLabel(ctx, A, cx, cy, 'A', 13, pal.ink, pal, 11.5);
    drawVertexLabel(ctx, B, cx, cy, 'B', 13, pal.ink, pal, 11.5);
    drawVertexLabel(ctx, C, cx, cy, 'C', 13, pal.ink, pal, 11.5);
    const pC = bisectPoint(C, A, B, 31);
    const pO = bisectPoint(O, A, B, 30);
    drawPill(ctx, pO.x, pO.y, formatAngle(Math.round(q.data.centralDeg)), pal.ink, pal.pillBg, pal.gold, 10.5, 5, 2);
    drawPill(ctx, pC.x, pC.y, '?', pal.coral, pal.pillBg, pal.coral, 11.5, 6, 2);
  } else if (q.kind === 'tangent_kite') {
    const A = ts(q.data.A), B = ts(q.data.B), K = ts(q.data.K);
    const sO = shortArcCCW(screenAngleDeg(O, B), screenAngleDeg(O, A));
    drawSectorScreen(ctx, O, 18, sO.start, sO.sweep, hexAlpha(pal.gold, '32'), pal.gold, 1.7);
    const sK = shortArcCCW(screenAngleDeg(K, A), screenAngleDeg(K, B));
    drawSectorScreen(ctx, K, 20, sK.start, sK.sweep, hexAlpha(pal.teal, '34'), pal.teal, 1.7);
    drawLine(ctx, O, A, pal.gold, 1.9, [4, 3]); drawLine(ctx, O, B, pal.gold, 1.9, [4, 3]);
    drawLine(ctx, A, K, pal.teal, 2.3); drawLine(ctx, B, K, pal.teal, 2.3);
    drawRightAngle(ctx, A, O, K, 7.5, pal.teal, 1.5);
    drawRightAngle(ctx, B, O, K, 7.5, pal.teal, 1.5);
    drawDot(ctx, O, 3.6, pal.gold); drawDot(ctx, K, 4, pal.teal);
    drawVertexLabel(ctx, { x: O.x - 12, y: O.y }, O.x, O.y, 'O', 2, pal.gold, pal, 11);
    drawVertexLabel(ctx, { x: K.x + 12, y: K.y }, K.x, K.y, 'K', 2, pal.teal, pal, 11.5);
    const pO = bisectPoint(O, A, B, 29);
    const pK = bisectPoint(K, A, B, 32);
    const sep = Math.hypot(pK.x - pO.x, pK.y - pO.y);
    const ox = sep < 44 ? O.x - 26 : pO.x;
    const oy = sep < 44 ? O.y + 18 : pO.y;
    const kx = sep < 44 ? K.x + 22 : pK.x;
    const ky = sep < 44 ? K.y : pK.y;
    drawPill(ctx, ox, oy, formatAngle(Math.round(q.data.angleAOB)), pal.ink, pal.pillBg, pal.gold, 10, 4, 2);
    drawPill(ctx, kx, ky, '?', pal.teal, pal.pillBg, pal.teal, 11, 5, 2);
  } else {
    const P = ts(q.data.P), Q = ts(q.data.Q), Rpt = ts(q.data.R);
    const T_L = ts(q.data.T_L), T_R = ts(q.data.T_R);
    drawLine(ctx, T_L, T_R, pal.gold, 2.2);
    drawLine(ctx, P, Q, pal.gold, 2.6);
    drawLine(ctx, P, Rpt, pal.creamLine, 1.9); drawLine(ctx, Rpt, Q, pal.creamLine, 1.9);
    const sTan = shortArcCCW(screenAngleDeg(P, T_R), screenAngleDeg(P, Q));
    drawSectorScreen(ctx, P, 24, sTan.start, sTan.sweep, hexAlpha(pal.coral, '34'), pal.coral, 1.7);
    const sAlt = shortArcCCW(screenAngleDeg(Rpt, P), screenAngleDeg(Rpt, Q));
    drawSectorScreen(ctx, Rpt, 22, sAlt.start, sAlt.sweep, hexAlpha(pal.coral, '34'), pal.coral, 1.7);
    const pTan = bisectPoint(P, T_R, Q, 36);
    const pAlt = bisectPoint(Rpt, P, Q, 32);
    drawPill(ctx, pTan.x, pTan.y, formatAngle(Math.round(q.data.tanChordDeg)), pal.ink, pal.pillBg, pal.coral, 10.5, 4, 2);
    drawPill(ctx, pAlt.x, pAlt.y, '?', pal.coral, pal.pillBg, pal.coral, 11.5, 6, 2);
    drawDot(ctx, P, 3.8, pal.gold); drawDot(ctx, Q, 3.8, pal.ink); drawDot(ctx, Rpt, 3.8, pal.ink);
    drawVertexLabel(ctx, { x: P.x, y: P.y + 13 }, P.x, P.y, 'P', 2, pal.gold, pal, 11);
    drawVertexLabel(ctx, Q, cx, cy, 'Q', 12, pal.ink, pal, 11);
    drawVertexLabel(ctx, Rpt, cx, cy, 'R', 12, pal.ink, pal, 11);
  }
}

export { angleFromOriginDeg, normDeg };
