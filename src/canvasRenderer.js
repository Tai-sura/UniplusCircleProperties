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
  ctx.font = `800 ${fs}px "PingFang HK", "Noto Sans HK", ui-monospace, Menlo, monospace`;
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
  ctx.font = `900 ${fs}px "PingFang HK", "Noto Sans HK", system-ui, sans-serif`;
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
    sub === 'same' ||
    sub === 'opp' ||
    sub === 'concyclic' ||
    (sub === 'alt' && !computed.isAtLimit);
  let topBanner = null;

  const isNarrow = w < 760;
  const isShort = h < 260;
  const topPad = isShort ? 28 : (hasTopBanner ? (isNarrow ? 80 : 60) : (isNarrow ? 50 : 44));
  const botPad = isShort ? 30 : (isNarrow ? 56 : 62);
  const leftPad = hasMascot ? 78 : 18;
  const rightPad = hasFloatingTele ? 256 : 18;
  const availW = Math.max(150, w - leftPad - rightPad);
  const availH = Math.max(110, h - topPad - botPad);
  const availMin = Math.min(availW, availH);

  let cx = leftPad + availW * 0.5;
  let cy = topPad + availH * 0.5;
  let baseR = availMin * 0.40;

  if (sub === 'kite') {
    baseR = availMin * 0.34;
    cx = leftPad + availW * 0.34;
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

  let R = clamp(baseR * zoom, 38, Math.max(42, availMin * 0.54));

  if (sub === 'kite') {
    const maxReach = Math.max(1.5, Math.hypot(computed.kx, computed.ky) / rWorld);
    const availRight = (w - rightPad - 20) - cx;
    if (availRight > 40 && maxReach * R > availRight) {
      R = Math.max(38, availRight / maxReach);
    }
  }

  const sx = R / rWorld;
  const sy = sx; // STRICT EQUAL ASPECT CONTRACT
  const toScreen = (pt) => ({ x: cx + pt.x * sx, y: cy - pt.y * sy });
  const handles = [];
  const pushHandle = (id, sPt, kind, hitR = 24) => handles.push({ id, x: sPt.x, y: sPt.y, kind, hitR });

  const O = toScreen(computed.O || { x: 0, y: 0 });
  const circleStroke = sub === 'concyclic' ? pal.circleSoft : pal.circle;
  const circleDash = sub === 'concyclic' && !computed.isConcyclic ? [7, 5] : [];
  drawCircle(ctx, cx, cy, R, circleStroke, sub === 'concyclic' ? 2.0 : 2.5, pal.circleGlow, circleDash);

  // Subtle origin marker
  drawDot(ctx, O, 4.2, pal.gold, pal.bg, 1.4);

  /* ------------ STATION 1: perp / equal ------------ */
  if (sub === 'perp') {
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const M = toScreen(computed.M);
    const P = toScreen(computed.P);
    const F = toScreen(computed.F);
    const col = pal.pink;
    let deferredPerpPill = null;

    drawLine(ctx, O, A, hexAlpha(pal.gold, '55'), 1.5, [4, 4]);
    drawLine(ctx, O, B, hexAlpha(pal.gold, '55'), 1.5, [4, 4]);
    drawLine(ctx, A, B, pal.creamLine, 2.9);

    if (computed.offCentre) {
      // Draw true O->M faint vs P->F warning / special case / centre return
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
      drawDragHandle(ctx, P, pfCol, pal, activeHandle === 'P', pulse);
      pushHandle('P', P, 'point');
      drawVertexLabel(ctx, { x: P.x, y: P.y - 18 }, P.x, P.y, 'P', 2, pfCol, pal, 13.5);
      const dp = computed.isBisected ? 2 : sepDp(computed.distAF, computed.distFB, 2);
      const pillFs = 11.2;
      const pillText = `AF=${formatNum(computed.distAF, dp)} ${computed.isBisected ? '=' : '≠'} FB=${formatNum(computed.distFB, dp)}`;
      ctx.save();
      ctx.font = `800 ${pillFs}px "PingFang HK", "Noto Sans HK", ui-monospace, Menlo, monospace`;
      const halfW = ctx.measureText(pillText).width / 2 + 7;
      ctx.restore();
      const halfH = pillFs / 2 + 3.5;
      let pillX = F.x;
      let pillY = F.y + 26;
      if (!computed.footOnSegment) {
        const extDx = F.x - M.x;
        const extDy = F.y - M.y;
        const extLen = Math.hypot(extDx, extDy) || 1;
        const ex = extDx / extLen;
        const ey = extDy / extLen;
        const push = Math.abs(ex) * (halfW + 14) + Math.abs(ey) * (halfH + 18);
        pillX = F.x + ex * push;
        pillY = F.y + ey * push;
      }
      pillX = clamp(pillX, leftPad + halfW + 8, w - rightPad - halfW - 8);
      pillY = clamp(pillY, topPad + halfH + 10, h - botPad - halfH - 10);
      deferredPerpPill = {
        x: pillX,
        y: pillY,
        text: pillText,
        fg: computed.isThroughCentre ? pal.okInk : computed.isBisected ? pal.ink : pal.warnInk,
        bg: computed.isThroughCentre ? pal.okBg : computed.isBisected ? pal.pillBg : pal.warnBg,
        bd: computed.isThroughCentre ? pal.okBd : computed.isBisected ? pal.amber : pal.warnBd,
        fs: pillFs,
        leaderCol: !computed.footOnSegment ? hexAlpha(pfCol, '88') : null,
      };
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
      drawLine(ctx, O, M, col, 2.8, [], pal.isLight ? 0 : 7);
      drawRightAngle(ctx, M, O, A, 13, col, 2.2);
      drawTicks(ctx, A, M, 2, 13, col, 2.2);
      drawTicks(ctx, M, B, 2, 13, col, 2.2);
      drawDot(ctx, M, 4.8, col, pal.bg, 1.4);
      drawVertexLabel(ctx, { x: M.x, y: M.y + 21 }, M.x, M.y, 'M', 2, col, pal, 13);
      drawPill(ctx, (O.x + M.x) / 2 + 34, (O.y + M.y) / 2, `d=${formatNum(computed.distOM)}`, pal.ink, pal.pillBg, col, 11.8);
      drawPill(ctx, (A.x + M.x) / 2, (A.y + M.y) / 2 - 20, `${formatNum(computed.distAM)}`, col, pal.pillBg, col, 11);
      drawPill(ctx, (M.x + B.x) / 2, (M.y + B.y) / 2 - 20, `${formatNum(computed.distMB)}`, col, pal.pillBg, col, 11);
    }

    drawVertexLabel(ctx, { x: O.x - 16, y: O.y - 12 }, O.x, O.y, 'O', 2, pal.gold, pal, 13);
    drawDragHandle(ctx, A, col, pal, activeHandle === 'A', pulse);
    drawDragHandle(ctx, B, col, pal, activeHandle === 'B', pulse);
    pushHandle('A', A, 'circle');
    pushHandle('B', B, 'circle');
    drawVertexLabel(ctx, A, cx, cy, 'A', 21, pal.ink, pal);
    drawVertexLabel(ctx, B, cx, cy, 'B', 21, pal.ink, pal);
    if (deferredPerpPill) {
      if (deferredPerpPill.leaderCol) {
        drawLine(ctx, F, { x: deferredPerpPill.x, y: deferredPerpPill.y }, deferredPerpPill.leaderCol, 1.1, [3, 3]);
      }
      drawPill(
        ctx,
        deferredPerpPill.x,
        deferredPerpPill.y,
        deferredPerpPill.text,
        deferredPerpPill.fg,
        deferredPerpPill.bg,
        deferredPerpPill.bd,
        deferredPerpPill.fs
      );
    }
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
    drawRightAngle(ctx, M1, O, A, 10, c1, 1.9);
    drawRightAngle(ctx, M2, O, C, 10, c2, 1.9);
    if (computed.chordsEqual) {
      drawTicks(ctx, A, B, 2, 12, pal.ink, 2.0);
      drawTicks(ctx, C, D, 2, 12, pal.ink, 2.0);
    }
    drawDot(ctx, M1, 3.8, c1);
    drawDot(ctx, M2, 3.8, c2);
    drawPill(ctx, (O.x + M1.x) / 2, (O.y + M1.y) / 2, `d₁=${formatNum(computed.d1, dDp)}`, c1, pal.pillBg, c1, 11);
    drawPill(ctx, (O.x + M2.x) / 2, (O.y + M2.y) / 2, `d₂=${formatNum(computed.d2, dDp)}`, c2, pal.pillBg, c2, 11);

    drawDragHandle(ctx, A, c1, pal, activeHandle === 'A', pulse);
    drawDragHandle(ctx, B, c1, pal, activeHandle === 'B', pulse);
    drawDragHandle(ctx, C, c2, pal, activeHandle === 'C', pulse);
    drawDot(ctx, D, 5.2, c2, pal.bg, 1.4);
    pushHandle('A', A, 'circle');
    pushHandle('B', B, 'circle');
    pushHandle('C', C, 'circle');

    drawVertexLabel(ctx, { x: O.x - 14, y: O.y - 12 }, O.x, O.y, 'O', 2, pal.gold, pal, 12.5);
    drawVertexLabel(ctx, A, cx, cy, 'A', 20, pal.ink, pal);
    drawVertexLabel(ctx, B, cx, cy, 'B', 20, pal.ink, pal);
    drawVertexLabel(ctx, C, cx, cy, 'C', 20, pal.ink, pal);
    drawVertexLabel(ctx, D, cx, cy, 'D', 20, pal.ink, pal);

    topBanner = {
      text: computed.chordsEqual
        ? (lang === 'en' ? `AB = CD (${formatNum(computed.lenAB, lenDp)}) ⇒ d₁ = d₂` : `等弦 AB = CD (${formatNum(computed.lenAB, lenDp)}) ⇒ d₁ = d₂`)
        : (lang === 'en' ? `AB=${formatNum(computed.lenAB, lenDp)} vs CD=${formatNum(computed.lenCD, lenDp)} (closer = longer!)` : `AB=${formatNum(computed.lenAB, lenDp)} ≠ CD=${formatNum(computed.lenCD, lenDp)}（愈近圓心愈長！）`),
      ink: computed.chordsEqual ? pal.okInk : pal.ink,
      bg: computed.chordsEqual ? pal.okBg : pal.pillBg,
      bd: computed.chordsEqual ? pal.okBd : pal.amber,
      font: 11.5,
    };
  } else if (sub === 'centre') {
    /* ------------ STATION 2a: ∠ at centre = 2 × ∠ at ⊙ce ------------ */
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const C = toScreen(computed.C);
    const col = pal.coral;

    // Highlight exact subtended arc
    drawArcStroke(ctx, cx, cy, R, computed.subtStart, computed.subtSweep, col, 4.4, pal.isLight ? 0 : 9);

    // Draw angle sectors (supporting REFLEX > 180° accurately!)
    const isCompact = R < 100;
    const scC = shortArcCCW(screenAngleDeg(C, A), screenAngleDeg(C, B));
    drawSectorScreen(ctx, C, isCompact ? 20 : 38, scC.start, scC.sweep, hexAlpha(col, '36'), col, 2.1);

    // Central sector matches the subtended arc directly
    const sStartO = computed.subtStart;
    const sSweepO = computed.subtSweep;
    drawSectorScreen(ctx, O, isCompact ? (computed.isReflex ? 20 : 18) : (computed.isReflex ? 36 : 32), sStartO, sSweepO, hexAlpha(pal.gold, computed.isReflex ? '38' : '2c'), computed.isReflex ? pal.amber : col, 2.2);

    drawLine(ctx, C, A, col, 2.7, [], pal.isLight ? 0 : 6);
    drawLine(ctx, C, B, col, 2.7, [], pal.isLight ? 0 : 6);
    drawLine(ctx, O, A, pal.gold, 2.6, [], pal.isLight ? 0 : 5);
    drawLine(ctx, O, B, pal.gold, 2.6, [], pal.isLight ? 0 : 5);

    const lblCPos = bisectPoint(C, A, B, isCompact ? Math.min(34, R * 0.42) : 56);
    const midORad = degToRad(sStartO + sSweepO / 2);
    const lblODist = isCompact ? Math.min(34, R * 0.50) : 52;
    const lblOPos = { x: O.x + Math.cos(midORad) * lblODist, y: O.y - Math.sin(midORad) * lblODist };
    const pillFs = isCompact ? 9.8 : 13.5;

    drawPill(ctx, lblCPos.x, lblCPos.y, formatAngle(computed.inscribedDeg), pal.ink, pal.pillBg, col, pillFs, isCompact ? 4.5 : 7, isCompact ? 2 : 3.5);
    drawPill(
      ctx,
      lblOPos.x,
      lblOPos.y,
      computed.isReflex ? `${lang === 'en' ? 'Refl. ' : '反角 '}${formatAngle(computed.centralDeg)}` : formatAngle(computed.centralDeg),
      pal.ink,
      pal.pillBg,
      computed.isReflex ? pal.amber : col,
      pillFs,
      isCompact ? 4.5 : 7,
      isCompact ? 2 : 3.5
    );

    drawDragHandle(ctx, A, pal.gold, pal, activeHandle === 'A', pulse);
    drawDragHandle(ctx, B, pal.gold, pal, activeHandle === 'B', pulse);
    drawDragHandle(ctx, C, col, pal, activeHandle === 'C', pulse);
    pushHandle('A', A, 'circle');
    pushHandle('B', B, 'circle');
    pushHandle('C', C, 'circle');

    drawVertexLabel(ctx, { x: O.x + (isCompact ? 11 : 0), y: O.y - (isCompact ? 12 : 16) }, O.x, O.y, 'O', 2, pal.gold, pal, isCompact ? 11 : 12.5);
    drawVertexLabel(ctx, A, cx, cy, 'A', isCompact ? 16 : 21, pal.ink, pal, isCompact ? 12 : 14);
    drawVertexLabel(ctx, B, cx, cy, 'B', isCompact ? 16 : 21, pal.ink, pal, isCompact ? 12 : 14);
    drawVertexLabel(ctx, C, cx, cy, 'C', isCompact ? 15 : 21, pal.ink, pal, isCompact ? 12 : 14);
  } else if (sub === 'semi') {
    /* ------------ STATION 2b: Semicircle 90° ------------ */
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const C = toScreen(computed.C);
    const col = pal.cyan;

    drawLine(ctx, A, B, pal.gold, 3.0, [], pal.isLight ? 0 : 6);
    drawLine(ctx, A, C, col, 2.7, [], pal.isLight ? 0 : 6);
    drawLine(ctx, B, C, col, 2.7, [], pal.isLight ? 0 : 6);
    drawRightAngle(ctx, C, A, B, 14, col, 2.4);

    // Excluded endpoints A, B hollow rings
    drawExcludedRing(ctx, A, pal.coral, pal.bg);
    drawExcludedRing(ctx, B, pal.coral, pal.bg);
    drawDragHandle(ctx, C, col, pal, activeHandle === 'C', pulse);
    pushHandle('C', C, 'circle');

    const lblC = bisectPoint(C, A, B, 42);
    drawPill(ctx, lblC.x, lblC.y, '90°', pal.ink, pal.pillBg, col, 13.5);
    drawVertexLabel(ctx, { x: O.x, y: O.y + 16 }, O.x, O.y, 'O', 2, pal.gold, pal, 12.5);
    drawVertexLabel(ctx, A, cx, cy, lang === 'en' ? 'A (excl.)' : 'A (除外)', 28, pal.coral, pal, 11.5);
    drawVertexLabel(ctx, B, cx, cy, lang === 'en' ? 'B (excl.)' : 'B (除外)', 28, pal.coral, pal, 11.5);
    drawVertexLabel(ctx, C, cx, cy, 'C', 21, pal.ink, pal);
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

    const scC = shortArcCCW(screenAngleDeg(C, A), screenAngleDeg(C, B));
    drawSectorScreen(ctx, C, 32, scC.start, scC.sweep, hexAlpha(cCol, '30'), cCol, 2.0);
    const scD = shortArcCCW(screenAngleDeg(D, A), screenAngleDeg(D, B));
    drawSectorScreen(ctx, D, 32, scD.start, scD.sweep, hexAlpha(dCol, '30'), dCol, 2.0);

    const pC = bisectPoint(C, A, B, 49);
    const pD = bisectPoint(D, A, B, 49);
    drawPill(ctx, pC.x, pC.y, formatAngle(computed.angleC), pal.ink, pal.pillBg, cCol, 12.8);
    drawPill(ctx, pD.x, pD.y, formatAngle(computed.angleD), pal.ink, pal.pillBg, dCol, 12.8);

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
    drawVertexLabel(ctx, A, cx, cy, 'A', 20, pal.ink, pal);
    drawVertexLabel(ctx, B, cx, cy, 'B', 20, pal.ink, pal);
    drawVertexLabel(ctx, C, cx, cy, 'C', 20, cCol, pal);
    drawVertexLabel(ctx, D, cx, cy, 'D', 20, dCol, pal);
  } else if (sub === 'opp') {
    /* ------------ STATION 3a: Cyclic Quad & OABC Fake Trap ------------ */
    if (computed.trapOABC) {
      const A = toScreen(computed.A);
      const B = toScreen(computed.B);
      const C = toScreen(computed.C);
      const isRefl = computed.subtSweep > 180;

      drawArcStroke(ctx, cx, cy, R, computed.subtStart, computed.subtSweep, isRefl ? pal.amber : pal.coral, 4.0, pal.isLight ? 0 : 7);
      const sB = shortArcCCW(screenAngleDeg(B, A), screenAngleDeg(B, C));
      drawSectorScreen(ctx, B, 36, sB.start, sB.sweep, hexAlpha(pal.cyan, '34'), pal.cyan, 2.2);
      const sO = shortArcCCW(screenAngleDeg(O, A), screenAngleDeg(O, C));
      drawSectorScreen(ctx, O, 30, sO.start, sO.sweep, hexAlpha(pal.coral, isRefl ? '1c' : '38'), pal.coral, isRefl ? 1.5 : 2.2);
      if (isRefl) {
        drawSectorScreen(ctx, O, 36, computed.subtStart, computed.subtSweep, hexAlpha(pal.amber, '34'), pal.amber, 2.2);
      }

      drawLine(ctx, A, B, pal.cyan, 2.8);
      drawLine(ctx, B, C, pal.cyan, 2.8);
      drawLine(ctx, O, A, pal.coral, 2.8);
      drawLine(ctx, O, C, pal.coral, 2.8);

      const pB = bisectPoint(B, A, C, 54);
      const pO = bisectPoint(O, A, C, 48);
      drawPill(ctx, pB.x, pB.y, formatAngle(computed.angleB), pal.ink, pal.pillBg, pal.cyan, 13.5);
      if (isRefl) {
        const midReflRad = degToRad(computed.subtStart + computed.subtSweep / 2);
        const pRefl = { x: O.x + Math.cos(midReflRad) * 52, y: O.y - Math.sin(midReflRad) * 52 };
        drawPill(ctx, pRefl.x, pRefl.y, `${lang === 'en' ? 'Refl. ' : '反角 '}${formatAngle(computed.reflexAOC)}`, pal.ink, pal.pillBg, pal.amber, 12.6);
        drawPill(ctx, pO.x, pO.y, formatAngle(computed.interiorAOC), pal.dim, pal.pillBg, hexAlpha(pal.coral, 'aa'), 11.2);
      } else {
        drawPill(ctx, pO.x, pO.y, formatAngle(computed.interiorAOC), pal.ink, pal.pillBg, pal.coral, 13.5);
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

      drawVertexLabel(ctx, { x: O.x, y: O.y - 16 }, O.x, O.y, 'O', 2, pal.gold, pal, 13);
      drawVertexLabel(ctx, A, cx, cy, 'A', 21, pal.ink, pal);
      drawVertexLabel(ctx, B, cx, cy, 'B', 21, pal.ink, pal);
      drawVertexLabel(ctx, C, cx, cy, 'C', 21, pal.ink, pal);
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

      // Highlight opposite pair 1 (ordered index 0 and 2)
      const [n1, n2] = computed.oppPair1.names;
      const mapPt = { A, B, C, D };
      const mapAng = { A: computed.angleA, B: computed.angleB, C: computed.angleC, D: computed.angleD };
      [0, 2].forEach((idx) => {
        const prev = sPts[(idx + 3) % 4];
        const curr = sPts[idx];
        const next = sPts[(idx + 1) % 4];
        const sc = shortArcCCW(screenAngleDeg(curr, prev), screenAngleDeg(curr, next));
        drawSectorScreen(ctx, curr, 32, sc.start, sc.sweep, hexAlpha(col, '36'), col, 2.1);
        const lp = bisectPoint(curr, prev, next, 50);
        drawPill(ctx, lp.x, lp.y, formatAngle(mapAng[computed.orderedPts[idx].name]), pal.ink, pal.pillBg, col, 13);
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
        drawVertexLabel(ctx, mapPt[id], cx, cy, id, 21, pal.ink, pal);
      }
      drawVertexLabel(ctx, { x: O.x, y: O.y - 13 }, O.x, O.y, 'O', 2, pal.dim, pal, 12);
    }
  } else if (sub === 'ext') {
    /* ------------ STATION 3b: Exterior Angle of Cyclic Quad ------------ */
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const C = toScreen(computed.C);
    const D = toScreen(computed.D);
    const E = toScreen(computed.E);
    const col = pal.orange;

    const sA = shortArcCCW(screenAngleDeg(A, B), screenAngleDeg(A, D));
    drawSectorScreen(ctx, A, 34, sA.start, sA.sweep, hexAlpha(col, '38'), col, 2.2);
    const sE = shortArcCCW(screenAngleDeg(C, D), screenAngleDeg(C, E));
    drawSectorScreen(ctx, C, 34, sE.start, sE.sweep, hexAlpha(col, '38'), col, 2.2);

    drawLine(ctx, A, B, col, 2.6);
    drawLine(ctx, B, E, col, 2.8);
    drawLine(ctx, C, D, col, 2.6);
    drawLine(ctx, D, A, col, 2.6);

    const pA = bisectPoint(A, B, D, 52);
    const pC = bisectPoint(C, D, E, 52);
    drawPill(ctx, pA.x, pA.y, formatAngle(computed.intOppAngleBAD), pal.ink, pal.pillBg, col, 13.5);
    drawPill(ctx, pC.x, pC.y, formatAngle(computed.extAngleDCE), pal.ink, pal.pillBg, col, 13.5);

    const vk = computed.vertexKeys || ['A', 'B', 'C', 'D'];
    drawDragHandle(ctx, A, col, pal, activeHandle === vk[0], pulse);
    drawDragHandle(ctx, B, col, pal, activeHandle === vk[1], pulse);
    drawDragHandle(ctx, C, col, pal, activeHandle === vk[2], pulse);
    drawDragHandle(ctx, D, col, pal, activeHandle === vk[3], pulse);
    pushHandle(vk[0], A, 'circle');
    pushHandle(vk[1], B, 'circle');
    pushHandle(vk[2], C, 'circle');
    pushHandle(vk[3], D, 'circle');

    drawDot(ctx, E, 4, col);
    drawVertexLabel(ctx, A, cx, cy, vk[0], 21, pal.ink, pal);
    drawVertexLabel(ctx, B, cx, cy, vk[1], 21, pal.ink, pal);
    drawVertexLabel(ctx, C, cx, cy, vk[2], 21, pal.ink, pal);
    drawVertexLabel(ctx, D, cx, cy, vk[3], 21, pal.ink, pal);
    drawVertexLabel(ctx, { x: E.x + 12, y: E.y + 4 }, C.x, C.y, 'E', 2, col, pal, 13.5);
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

    const sB = shortArcCCW(screenAngleDeg(B, A), screenAngleDeg(B, C));
    drawSectorScreen(ctx, B, 30, sB.start, sB.sweep, hexAlpha(pal.cyan, '30'), pal.cyan, 2.0);
    const pB = bisectPoint(B, A, C, 46);
    drawPill(ctx, pB.x, pB.y, formatAngle(computed.angleB), pal.ink, pal.pillBg, pal.cyan, 12.2);

    if (!computed.isDegenerate) {
      const sD = shortArcCCW(screenAngleDeg(D, A), screenAngleDeg(D, C));
      drawSectorScreen(ctx, D, 30, sD.start, sD.sweep, hexAlpha(activeCol, '32'), activeCol, 2.0);
      const pD = bisectPoint(D, A, C, 46);
      drawPill(ctx, pD.x, pD.y, formatAngle(computed.angleD), pal.ink, pal.pillBg, activeCol, 12.2);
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
    drawDragHandle(ctx, D, activeCol, pal, activeHandle === 'D', pulse);
    pushHandle('D', D, 'free', 26);

    drawVertexLabel(ctx, A, cx, cy, 'A', 20, pal.ink, pal);
    drawVertexLabel(ctx, B, cx, cy, 'B', 20, pal.ink, pal);
    drawVertexLabel(ctx, C, cx, cy, 'C', 20, pal.ink, pal);
    drawVertexLabel(ctx, { x: D.x + 18, y: D.y - 16 }, D.x, D.y, 'D', 2, activeCol, pal, 14.5);
  } else if (sub === 'rad') {
    /* ------------ STATION 4a: Tangent ⊥ Radius ------------ */
    const P = toScreen(computed.P);
    const T1 = toScreen(computed.T1);
    const T2 = toScreen(computed.T2);
    const col = pal.violet;

    drawLine(ctx, T1, T2, col, 3.0, [], pal.isLight ? 0 : 7);
    drawLine(ctx, O, P, pal.gold, 2.8);
    drawRightAngle(ctx, P, O, T2, 15, col, 2.3);
    const lblP = bisectPoint(P, O, T2, 34);
    drawPill(ctx, lblP.x, lblP.y, '90°', pal.ink, pal.pillBg, col, 13);

    drawDragHandle(ctx, P, col, pal, activeHandle === 'P', pulse);
    pushHandle('P', P, 'circle');
    drawVertexLabel(ctx, { x: O.x - 16, y: O.y + 12 }, O.x, O.y, 'O', 2, pal.gold, pal, 13);
    drawVertexLabel(ctx, P, cx, cy, 'P', 24, col, pal);
    drawVertexLabel(ctx, { x: T2.x, y: T2.y }, P.x, P.y, 'T', 16, col, pal, 13);
  } else if (sub === 'kite') {
    /* ------------ STATION 4b: Tangent Kite KA = KB ------------ */
    const A = toScreen(computed.A);
    const B = toScreen(computed.B);
    const K = toScreen(computed.K);
    const col = pal.teal;

    const sO = shortArcCCW(screenAngleDeg(O, B), screenAngleDeg(O, A));
    drawSectorScreen(ctx, O, 32, sO.start, sO.sweep, hexAlpha(pal.gold, '2d'), pal.gold, 2.0);
    const sK = shortArcCCW(screenAngleDeg(K, A), screenAngleDeg(K, B));
    drawSectorScreen(ctx, K, 36, sK.start, sK.sweep, hexAlpha(col, '32'), col, 2.1);

    drawLine(ctx, O, K, hexAlpha(pal.dim, '55'), 1.3, [4, 5]);
    drawLine(ctx, O, A, pal.gold, 2.2, [6, 4]);
    drawLine(ctx, O, B, pal.gold, 2.2, [6, 4]);
    drawLine(ctx, A, K, col, 2.9, [], pal.isLight ? 0 : 7);
    drawLine(ctx, B, K, col, 2.9, [], pal.isLight ? 0 : 7);

    drawRightAngle(ctx, A, O, K, 12, col, 2.1);
    drawRightAngle(ctx, B, O, K, 12, col, 2.1);
    drawTicks(ctx, A, K, 2, 13, pal.ink, 2.2);
    drawTicks(ctx, B, K, 2, 13, pal.ink, 2.2);

    const pO = bisectPoint(O, A, B, 49);
    const pK = bisectPoint(K, A, B, 53);
    drawPill(ctx, pO.x, pO.y, formatAngle(computed.angleAOB), pal.ink, pal.pillBg, pal.gold, 12.8);
    drawPill(ctx, pK.x, pK.y, formatAngle(computed.angleAKB), pal.ink, pal.pillBg, col, 12.8);
    drawPill(ctx, (A.x + K.x) / 2 + 12, (A.y + K.y) / 2 - 22, `KA=${formatNum(computed.lenKA)}`, col, pal.pillBg, col, 11);
    drawPill(ctx, (B.x + K.x) / 2 + 12, (B.y + K.y) / 2 + 22, `KB=${formatNum(computed.lenKB)}`, col, pal.pillBg, col, 11);

    drawDot(ctx, A, 5, col, pal.bg, 1.4);
    drawDot(ctx, B, 5, col, pal.bg, 1.4);
    drawDragHandle(ctx, K, col, pal, activeHandle === 'K', pulse);
    pushHandle('K', K, 'free', 26);

    drawVertexLabel(ctx, { x: O.x - 16, y: O.y }, O.x, O.y, 'O', 2, pal.gold, pal, 13);
    drawVertexLabel(ctx, A, cx, cy, 'A', 20, pal.ink, pal);
    drawVertexLabel(ctx, B, cx, cy, 'B', 20, pal.ink, pal);
    drawVertexLabel(ctx, { x: K.x + 18, y: K.y - 14 }, K.x, K.y, 'K', 2, col, pal, 14.5);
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

    // Base tangent always shown softly when limitT < 1
    drawLine(ctx, T_L, T_R, isLimitMode ? hexAlpha(gold, '55') : gold, isLimitMode ? 2.0 : 3.0, isLimitMode ? [6, 4] : [], !isLimitMode && !pal.isLight ? 6 : 0);

    if (isLimitMode) {
      // Secant SPE gliding toward tangent + cyclic quad SPQR
      drawLine(ctx, S_back, E, pal.cyan, 2.7, [], pal.isLight ? 0 : 6);
      drawLine(ctx, S, Rpt, pal.cyan, 2.1, [5, 4]);
      drawLine(ctx, P, Q, gold, 3.0);
      drawLine(ctx, Rpt, Q, pal.creamLine, 2.2);
      drawLine(ctx, P, Rpt, hexAlpha(pal.creamLine, '66'), 1.6, [4, 4]);

      const scExt = shortArcCCW(screenAngleDeg(P, E), screenAngleDeg(P, Q));
      drawSectorScreen(ctx, P, 40, scExt.start, scExt.sweep, hexAlpha(pal.cyan, '34'), pal.cyan, 2.2);
      const scOpp = shortArcCCW(screenAngleDeg(Rpt, S), screenAngleDeg(Rpt, Q));
      drawSectorScreen(ctx, Rpt, 38, scOpp.start, scOpp.sweep, hexAlpha(pal.cyan, '34'), pal.cyan, 2.2);

      const pExt = bisectPoint(P, E, Q, 66);
      const pOpp = bisectPoint(Rpt, S, Q, 56);
      drawPill(ctx, pExt.x, pExt.y, formatAngle(computed.secantExtDeg), pal.ink, pal.pillBg, pal.cyan, 13);
      drawPill(ctx, pOpp.x, pOpp.y, formatAngle(computed.oppCyclicDeg), pal.ink, pal.pillBg, pal.cyan, 13);

      drawDot(ctx, S, 6.2, pal.cyan, pal.handleBg, 2.0, pal.isLight ? 0 : 9);
      drawVertexLabel(ctx, S, cx, cy, 'S → P', 24, pal.cyan, pal, 11.5);
      drawVertexLabel(ctx, E, P.x, P.y, 'E', 14, pal.cyan, pal, 12.5);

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
      // Orientation-adaptive Alternate Segment Theorem (Chord PQ vs ∠R, or Chord PR vs ∠Q)
      const isRight = computed.side === 'right';
      const tanIsRight = computed.activeTanSide === 'right';
      const chordEnd = isRight ? Q : Rpt;
      const tanRay = tanIsRight ? T_R : T_L;
      const oppVert = isRight ? Rpt : Q;
      const adjVert = isRight ? Q : Rpt;

      const sTan = shortArcCCW(screenAngleDeg(P, tanRay), screenAngleDeg(P, chordEnd));
      drawSectorScreen(ctx, P, 44, sTan.start, sTan.sweep, hexAlpha(hlCol, '38'), hlCol, 2.3);
      const sAlt = shortArcCCW(screenAngleDeg(oppVert, P), screenAngleDeg(oppVert, chordEnd));
      drawSectorScreen(ctx, oppVert, 40, sAlt.start, sAlt.sweep, hexAlpha(hlCol, '38'), hlCol, 2.3);

      drawLine(ctx, P, adjVert, pal.creamLine, 2.1);
      drawLine(ctx, Rpt, Q, pal.creamLine, 2.1);
      drawLine(ctx, P, oppVert, pal.creamLine, 2.1);
      drawLine(ctx, P, chordEnd, gold, 3.4, [], pal.isLight ? 0 : 8);

      // Curved dashed jump arrow across chord toward alternate angle
      const startPt = bisectPoint(P, tanRay, chordEnd, 36);
      const endPt = bisectPoint(oppVert, P, chordEnd, 42);
      const midX = (startPt.x + endPt.x) * 0.5 + (tanIsRight ? 18 : -18);
      const midY = (startPt.y + endPt.y) * 0.5 + 8;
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

      const pTan = bisectPoint(P, tanRay, chordEnd, 63);
      const pAlt = bisectPoint(oppVert, P, chordEnd, 58);
      drawPill(ctx, pTan.x, pTan.y, formatAngle(computed.tanChordDeg), pal.ink, pal.pillBg, hlCol, 13.5);
      drawPill(ctx, pAlt.x, pAlt.y, formatAngle(computed.altInscribedDeg), pal.ink, pal.pillBg, hlCol, 13.5);
    }

    drawDot(ctx, P, 5.5, gold, pal.bg, 1.5);
    drawDragHandle(ctx, Q, pal.gold, pal, activeHandle === 'Q', pulse);
    drawDragHandle(ctx, Rpt, hlCol, pal, activeHandle === 'R', pulse);
    pushHandle('Q', Q, 'circle');
    pushHandle('R', Rpt, 'circle');

    drawVertexLabel(ctx, { x: P.x, y: P.y + 21 }, P.x, P.y, lang === 'en' ? 'P (touch)' : 'P (切點)', 2, gold, pal, 12);
    drawVertexLabel(ctx, Q, cx, cy, 'Q', 20, pal.ink, pal);
    drawVertexLabel(ctx, Rpt, cx, cy, 'R', 20, pal.ink, pal);
  }

  // Draw top banner last so vertices/labels can never obscure or collide with it
  if (topBanner) {
    const bx = isNarrow ? w * 0.5 : cx;
    const by = isNarrow ? 56 : 26;
    drawPill(ctx, bx, by, topBanner.text, topBanner.ink, topBanner.bg, topBanner.bd, isNarrow ? Math.min(10.5, topBanner.font) : topBanner.font);
  }

  return { sx, sy, cx, cy, R, width: w, height: h, handles };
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
