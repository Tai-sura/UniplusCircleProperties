/**
 * Uni+ Circle Universe — Interactive Darwin Bird (Uni+ Bird) Sprite & Motion Engine
 * Features free-drag canvas pinning (with normalized resize clamping & station auto-restore),
 * occupancy-aware zero-occlusion auto-staging, semantic entrance/relocation animations
 * (fly-in / hop / pop-in / land), smart drag-dodge, pointer beam, and speaking waves.
 *
 * Pure zero-DOM geometry & motion helpers exported for automated tests.
 * ZERO ctx.fillText() calls: text bubbles & chips render as crisp DOM overlays.
 */

function smoothstep(u) {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

function hexAlpha(hex, aHex) {
  if (typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex)) return `${hex}${aHex}`;
  return hex;
}

function rectOverlapArea(ax1, ay1, ax2, ay2, bx1, by1, bx2, by2) {
  const ox = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
  const oy = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));
  return ox * oy;
}

/**
 * Checks proximity between tutor anchor and draggable points/pointer so tutor smoothly
 * ghosts/steps aside whenever a student drags a math handle near the bird.
 */
export function computeSmartDodge(basePos, handles = [], dragPos = null, { radius = 78 } = {}) {
  if (!basePos || !Number.isFinite(basePos.x) || !Number.isFinite(basePos.y)) {
    return { offsetX: 0, offsetY: 0, opacity: 1 };
  }
  let minD = Infinity;
  if (dragPos && Number.isFinite(dragPos.x) && Number.isFinite(dragPos.y)) {
    minD = Math.min(minD, Math.hypot(dragPos.x - basePos.x, dragPos.y - (basePos.y - 36)));
  }
  if (Array.isArray(handles)) {
    for (const h of handles) {
      if (h && Number.isFinite(h.x) && Number.isFinite(h.y)) {
        minD = Math.min(minD, Math.hypot(h.x - basePos.x, h.y - (basePos.y - 36)));
      }
    }
  }
  if (minD < radius) {
    const k = Math.max(0, Math.min(1, 1 - minD / radius));
    return {
      offsetX: -10 * k,
      offsetY: 0,
      opacity: Math.max(0.28, 1 - 0.72 * k),
    };
  }
  return { offsetX: 0, offsetY: 0, opacity: 1 };
}

/**
 * Returns the outer visual bounding box of Darwin Bird sprite plus idle bobbing margin.
 */
export function getTutorVisualRect(x, y, s = 0.88, opts = {}) {
  const scale = Number.isFinite(s) && s > 0 ? s : 0.88;
  const birdSize = Math.round(86 * scale);
  const pad = opts.pad == null ? 4 : Number(opts.pad);
  const padY = Math.ceil(5 * scale) + pad;
  return {
    x: x - birdSize * 0.5 - pad,
    y: y - birdSize - padY,
    w: birdSize + pad * 2,
    h: birdSize + padY * 2,
  };
}

/**
 * Measures intersection area between Darwin Bird's visual rect and recorded avoidRects.
 */
export function measureAvoidOverlap(tutorRect, avoidRects = []) {
  const res = { labelArea: 0, tickArea: 0, dotArea: 0, uiArea: 0, totalArea: 0, hitCount: 0, hits: [] };
  if (!tutorRect || !Array.isArray(avoidRects) || !avoidRects.length) return res;
  const tx0 = tutorRect.x;
  const ty0 = tutorRect.y;
  const tx1 = tx0 + tutorRect.w;
  const ty1 = ty0 + tutorRect.h;
  for (const r of avoidRects) {
    if (!r || !Number.isFinite(r.x) || !Number.isFinite(r.y) || !Number.isFinite(r.w) || !Number.isFinite(r.h)) continue;
    const ox = Math.min(tx1, r.x + r.w) - Math.max(tx0, r.x);
    const oy = Math.min(ty1, r.y + r.h) - Math.max(ty0, r.y);
    if (ox > 0 && oy > 0) {
      const area = ox * oy;
      const kind = r.kind || 'label';
      if (kind === 'tick') res.tickArea += area;
      else if (kind === 'dot') res.dotArea += area;
      else if (
        kind === 'panel' ||
        kind === 'hud' ||
        kind === 'zoom' ||
        kind === 'subtitle' ||
        kind === 'ribbon' ||
        kind === 'scale' ||
        kind === 'ui'
      ) {
        res.uiArea += area;
      } else {
        res.labelArea += area;
      }
      res.totalArea += area;
      res.hitCount += 1;
      if (res.hits.length < 12) res.hits.push({ kind, area: Math.round(area) });
    }
  }
  return res;
}

/**
 * Computes safe foot-anchor bounds inside the visible canvas.
 * Manual drag covers the whole canvas (respecting HUD/subtitle/WhatsApp safe margins),
 * while auto-staging stays clear of desktop #stage-tele when open unless allowRightWing is set.
 */
export function getTutorSafeRect(
  W,
  H,
  { compact = false, theatreMode = false, showInfo = true, forManualDrag = false, tourMode = false, allowRightWing = false } = {}
) {
  const safeW = Math.max(120, Number(W) || 390);
  const safeH = Math.max(180, Number(H) || 400);
  const isCompact = Boolean(compact) || safeW < 860;
  const s = theatreMode ? 0.52 : (isCompact ? (tourMode ? 0.52 : 0.56) : (tourMode ? 0.72 : 0.88));
  const minX = Math.max(22, Math.round(28 * s));
  const fullMaxX = Math.max(minX + 20, safeW - Math.max(24, Math.round(28 * s)));
  const maxX = (forManualDrag || allowRightWing)
    ? fullMaxX
    : ((!isCompact && !theatreMode && showInfo !== false)
      ? Math.max(minX + 60, safeW - 278)
      : fullMaxX);
  const minY = forManualDrag
    ? Math.max(76, Math.round(92 * s))
    : Math.max(92, Math.round(100 * s));
  const bottomPad = forManualDrag
    ? (theatreMode ? 48 : isCompact ? 58 : 74)
    : (theatreMode ? 52 : isCompact ? 68 : 88);
  const maxY = Math.max(minY + 10, safeH - bottomPad);
  return { minX, maxX, minY, maxY, s };
}

/**
 * Clamps tutor feet position inside the safe visible rectangle and respects mobile
 * 76px bottom-right WhatsApp safe zone. Returns absolute and normalized coordinates.
 */
export function clampTutorPosition(pos, W, H, opts = {}) {
  const safeW = Math.max(1, Number(W) || 390);
  const safeH = Math.max(1, Number(H) || 400);
  const isCompact = Boolean(opts.compact) || safeW < 860;
  const rect = getTutorSafeRect(safeW, safeH, { ...opts, compact: isCompact });
  const rawX = pos && Number.isFinite(pos.x) ? pos.x : rect.minX;
  const rawY = pos && Number.isFinite(pos.y) ? pos.y : rect.maxY;
  const x = Math.max(rect.minX, Math.min(rect.maxX, rawX));
  let y = Math.max(rect.minY, Math.min(rect.maxY, rawY));
  if (isCompact && x > safeW - 82 && y > safeH - 86) {
    y = Math.max(rect.minY, Math.min(y, safeH - 88));
  }
  return {
    x,
    y,
    nx: x / safeW,
    ny: y / safeH,
  };
}

/**
 * Scores candidate staging positions around the circle and screen margins
 * to achieve zero occlusion over labels, pills, handles, .hud, #reason-bar, and #stage-tele.
 */
export function chooseOptimalTutorSpot(target, handles = [], W = 900, H = 450, opts = {}) {
  const safeW = Math.max(120, Number(W) || 900);
  const safeH = Math.max(180, Number(H) || 450);
  const isCompact = Boolean(opts.compact) || safeW < 860;
  const avoidRects = Array.isArray(opts.avoidRects) ? opts.avoidRects : [];
  const hasTarget = Boolean(target && Number.isFinite(target.x) && Number.isFinite(target.y));

  const allowRightWing = Boolean(!isCompact && !opts.theatreMode && (opts.panelRect || opts.plotArea));
  const clampOpts = {
    ...opts,
    compact: isCompact,
    forManualDrag: false,
    allowRightWing,
  };
  const rect = getTutorSafeRect(safeW, safeH, clampOpts);
  const s = rect.s;
  const birdSize = Math.round(86 * s);
  const birdHalf = Math.ceil(birdSize * 0.5) + 6;
  const plotArea = opts.plotArea || null;
  const panelRect = (opts.panelRect && opts.panelRect.w > 0 && opts.panelRect.h > 0) ? opts.panelRect : null;

  const rawCandidates = [];
  const topPillReserve = opts.tourMode ? 0 : 24;

  // 1) Priority #1: Dedicated Left Presenter Wing (outside circle plot, facing right)
  if (!isCompact && !opts.theatreMode) {
    const plotLeft = plotArea ? plotArea.x : 148;
    const leftMinX = Math.max(Math.ceil(birdSize * 0.5) + 4, 16);
    const leftMaxX = Math.max(leftMinX, Math.min(safeW * 0.30, plotLeft - Math.ceil(birdSize * 0.5) - 6));
    const leftMinY = Math.max(birdSize + 72 + topPillReserve, 162);
    const leftMaxY = Math.max(leftMinY, safeH - 64);
    for (let ix = 0; ix < 3; ix++) {
      const fx = ix / 2;
      for (let iy = 0; iy < 5; iy++) {
        const fy = iy / 4;
        rawCandidates.push({
          x: leftMinX + (leftMaxX - leftMinX) * fx,
          y: leftMinY + (leftMaxY - leftMinY) * fy,
          inLeftWing: true,
        });
      }
    }
    for (let iy = 0; iy < 5; iy++) {
      rawCandidates.push({
        x: leftMinX,
        y: leftMinY + (leftMaxY - leftMinY) * (iy / 4),
        inLeftWing: true,
      });
    }
  }

  // 2) Fallback: Desktop Right Wing below #stage-tele
  if (!isCompact && !opts.theatreMode && allowRightWing) {
    const plotRight = plotArea ? (plotArea.x + plotArea.w) : (safeW - 280);
    const wingMinX = Math.min(
      safeW - birdHalf - 8,
      Math.max(plotRight + birdHalf + 4, panelRect ? panelRect.x + birdHalf : safeW - 246)
    );
    const wingMaxX = Math.max(wingMinX, safeW - birdHalf - 12);
    const panelBottom = panelRect ? (panelRect.y + panelRect.h) : 64;
    const wingMinY = Math.min(safeH - 22, panelBottom + birdSize + 14 + topPillReserve);
    const wingMaxY = Math.max(wingMinY, safeH - 22);
    for (let ix = 0; ix < 3; ix++) {
      const fx = ix / 2;
      for (let iy = 0; iy < 3; iy++) {
        const fy = iy / 2;
        rawCandidates.push({
          x: wingMinX + (wingMaxX - wingMinX) * fx,
          y: wingMinY + (wingMaxY - wingMinY) * fy,
          inRightWing: true,
        });
      }
    }
  }

  // 3) Corner margin docks & mobile left-preferred clear pockets
  const dockL = {
    x: isCompact ? birdHalf + 2 : Math.max(birdHalf + 4, 48),
    y: isCompact ? Math.max(birdSize + 72, Math.min(safeH - 86, safeH * 0.62)) : safeH - 72,
    inLeftWing: !isCompact,
  };
  const dockR = {
    x: safeW - birdHalf - (isCompact ? 6 : 16),
    y: isCompact ? Math.max(birdSize + 72, safeH - 102) : safeH - 28,
    inRightWing: !isCompact,
  };
  rawCandidates.push(dockL, dockR);

  if (isCompact) {
    const leftEdgeX = Math.max(birdHalf, 28);
    const rightEdgeX = Math.max(leftEdgeX, safeW - birdHalf - 4);
    const ySlots = [0.34, 0.48, 0.62, 0.72];
    for (const fy of ySlots) {
      const ry = Math.max(birdSize + 58, Math.min(safeH - 76, safeH * fy));
      rawCandidates.push({ x: leftEdgeX, y: ry });
      rawCandidates.push({ x: rightEdgeX, y: Math.min(ry, safeH - 92) });
    }
    rawCandidates.push({ x: leftEdgeX + 26, y: Math.max(birdSize + 64, safeH * 0.56) });
  }

  // 4) Stability candidate (current position) & target-adjacent flanks
  if (opts.currentPos && Number.isFinite(opts.currentPos.x) && Number.isFinite(opts.currentPos.y)) {
    rawCandidates.push({ x: opts.currentPos.x, y: opts.currentPos.y });
  }
  if (!isCompact && hasTarget) {
    const dSide = 128;
    rawCandidates.push(
      { x: target.x - dSide, y: target.y + 38 * s },
      { x: target.x + dSide, y: target.y + 38 * s }
    );
  }

  // 5) Coarse full-canvas search grid fallback
  const gridMinX = Math.max(birdHalf, rect.minX);
  const gridMaxX = Math.max(gridMinX, safeW - birdHalf - 6);
  const gridMinY = Math.max(birdSize + 10, rect.minY);
  const gridMaxY = Math.max(gridMinY, safeH - (isCompact ? 56 : 24));
  const cols = isCompact ? 6 : 9;
  const rows = isCompact ? 5 : 6;
  for (let ix = 0; ix < cols; ix++) {
    const gx = gridMinX + ((gridMaxX - gridMinX) * ix) / Math.max(1, cols - 1);
    for (let iy = 0; iy < rows; iy++) {
      const gy = gridMinY + ((gridMaxY - gridMinY) * iy) / Math.max(1, rows - 1);
      rawCandidates.push({ x: gx, y: gy, inRightWing: !isCompact && gx > safeW * 0.72 });
    }
  }

  let best = { x: dockL.x, y: dockL.y, score: -Infinity, overlapArea: Infinity };

  for (const raw of rawCandidates) {
    const maxAllowedY = (!isCompact && allowRightWing && raw.inRightWing)
      ? Math.max(rect.minY + 10, safeH - 18)
      : (isCompact ? Math.max(rect.minY + 10, safeH - 54) : Math.max(rect.minY + 10, safeH - 28));
    let cx = Math.max(rect.minX, Math.min(allowRightWing ? (safeW - Math.max(20, Math.round(birdHalf * 0.85))) : rect.maxX, raw.x));
    let cy = Math.max(Math.max(birdSize + 4, rect.minY - 8), Math.min(maxAllowedY, raw.y));
    if (isCompact && cx > safeW - 82 && cy > safeH - 86) {
      cy = Math.max(rect.minY, Math.min(cy, safeH - 88));
    }

    const tRect = getTutorVisualRect(cx, cy, s, { pad: 6 });
    if (tRect.x < 2) cx += (2 - tRect.x);
    if (tRect.x + tRect.w > safeW - 2) cx -= (tRect.x + tRect.w - (safeW - 2));
    if (tRect.y < 2) cy += (2 - tRect.y);
    if (tRect.y + tRect.h > safeH - 2) cy -= (tRect.y + tRect.h - (safeH - 2));

    const finalRect = getTutorVisualRect(cx, cy, s, { pad: 6 });
    const ov = measureAvoidOverlap(finalRect, avoidRects);
    const torsoY = cy - birdSize * 0.5;
    let score = 0;

    if (ov.labelArea > 0) score -= 14000 + ov.labelArea * 30;
    if (ov.uiArea > 0) score -= 12000 + ov.uiArea * 30;
    if (ov.tickArea > 0) score -= 9000 + ov.tickArea * 25;
    if (ov.dotArea > 0) score -= 7000 + ov.dotArea * 20;

    if (topPillReserve > 0) {
      const pillCheckRect = { x: finalRect.x, y: finalRect.y - topPillReserve, w: finalRect.w, h: finalRect.h + topPillReserve };
      const pOv = measureAvoidOverlap(
        pillCheckRect,
        avoidRects.filter((r) => r.kind === 'hud' || r.kind === 'ribbon' || r.kind === 'panel')
      );
      if (pOv.uiArea > 0) score -= 10000 + pOv.uiArea * 20;
    }

    if (Array.isArray(handles)) {
      for (const h of handles) {
        if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y)) continue;
        const dh = Math.hypot(h.x - cx, h.y - torsoY);
        const minHD = birdSize * (isCompact ? 0.65 : 0.72);
        if (dh < minHD) score -= 4000 + (minHD - dh) * 40;
      }
    }
    if (hasTarget) {
      const dist = Math.hypot(cx - target.x, torsoY - target.y);
      const minTD = birdSize * (isCompact ? 0.65 : 0.75);
      if (dist < minTD) score -= 3500 + (minTD - dist) * 35;
      score -= Math.min(90, Math.abs(torsoY - target.y) * 0.2);
    }

    const outOfPlot = Boolean(
      plotArea && (
        finalRect.x >= plotArea.x + plotArea.w + 2 ||
        finalRect.x + finalRect.w <= plotArea.x - 2 ||
        finalRect.y >= plotArea.y + plotArea.h + 2 ||
        finalRect.y + finalRect.h <= plotArea.y - 2
      )
    );
    const inLeftWing = Boolean(
      plotArea ? (finalRect.x + finalRect.w <= plotArea.x + 2) : (cx < safeW * 0.16)
    );

    if (!isCompact && inLeftWing) {
      score += 560;
      if (plotArea) {
        const prefX = Math.max(birdHalf, plotArea.x * 0.45);
        score -= Math.min(40, Math.abs(cx - prefX) * 0.4);
      }
    } else if (outOfPlot) {
      score += 180;
    }

    if (isCompact) {
      if (cx <= safeW * 0.30) score += 140;
      const edgeDist = Math.min(cx - rect.minX, safeW - cx);
      score += edgeDist < 38 ? 40 : -edgeDist * 0.20;
    }

    if (cx < Math.min(340, safeW * 0.45) && cy - birdSize - topPillReserve < 70) score -= 1200;
    if (
      cy > safeH - (isCompact ? 96 : 86) &&
      cx > safeW * 0.16 &&
      cx < safeW * 0.84 &&
      !avoidRects.some((r) => r.kind === 'subtitle')
    ) {
      score -= 800;
    }

    if (opts.currentPos && ov.totalArea === 0 && Number.isFinite(opts.currentPos.x) && Number.isFinite(opts.currentPos.y)) {
      if (Math.hypot(cx - opts.currentPos.x, cy - opts.currentPos.y) < 42) score += 45;
    }

    if (score > best.score) {
      best = { x: cx, y: cy, score, overlapArea: ov.totalArea };
    }
  }

  const leftWingBest = Boolean(!isCompact && plotArea && best.x < plotArea.x);
  const facing = leftWingBest
    ? ((!hasTarget || target.x >= best.x - 12) ? 1 : -1)
    : (hasTarget && target.x < best.x - 12 ? -1 : 1);
  return { x: best.x, y: best.y, facing, score: best.score, overlapArea: best.overlapArea };
}

/**
 * Evaluates semantic tutor entrance / relocation transitions:
 * - 'fly-in': swooping arc from outside canvas edge with tilt and golden trail ghosts
 * - 'hop': crouch anticipation -> parabolic jump -> landing squash + ripple
 * - 'pop-in': elastic scale overshoot + ripple for traps / eureka moments
 * - 'land': micro landing squash after manual drag drop
 */
export function computeTutorMotion(transition, elapsed, reducedMotion = false) {
  if (!transition || transition.type === 'none') {
    const to = transition && transition.to ? transition.to : { x: 0, y: 0 };
    return {
      x: to.x,
      y: to.y,
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      tiltDeg: 0,
      airborne: 0,
      ringProgress: -1,
      ghosts: [],
      done: true,
    };
  }

  const to = transition.to || { x: 0, y: 0 };
  const from = transition.from || to;
  const t = Math.max(0, Number(elapsed) || 0);

  if (reducedMotion) {
    const dur = 0.18;
    const u = Math.max(0, Math.min(1, t / dur));
    return {
      x: to.x,
      y: to.y,
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      opacity: u,
      tiltDeg: 0,
      airborne: 0,
      ringProgress: -1,
      ghosts: [],
      done: t >= dur,
    };
  }

  if (transition.type === 'land') {
    const dur = transition.duration || 0.18;
    const u = Math.max(0, Math.min(1, t / dur));
    const bounce = Math.sin(u * Math.PI) * (1 - u * 0.4);
    return {
      x: to.x,
      y: to.y,
      scale: 1,
      scaleX: 1 + 0.14 * bounce,
      scaleY: 1 - 0.14 * bounce,
      opacity: 1,
      tiltDeg: 0,
      airborne: 0,
      ringProgress: u,
      ghosts: [],
      done: t >= dur,
    };
  }

  if (transition.type === 'fly-in') {
    const dur = transition.duration || 0.50;
    const u = Math.max(0, Math.min(1, t / dur));
    const e = 1 - Math.pow(1 - u, 3);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const arcH = Math.max(24, Math.min(64, Math.hypot(dx, dy) * 0.18));
    const x = from.x + dx * e;
    const y = from.y + dy * e - Math.sin(e * Math.PI) * arcH;
    const tiltDir = dx >= 0 ? 1 : -1;
    const tiltDeg = tiltDir * 14 * (1 - e);
    const ghosts = [];
    for (let k = 1; k <= 4; k++) {
      const gu = Math.max(0, u - k * 0.055);
      const ge = 1 - Math.pow(1 - gu, 3);
      ghosts.push({
        x: from.x + dx * ge,
        y: from.y + dy * ge - Math.sin(ge * Math.PI) * arcH,
        alpha: Math.max(0, (1 - u) * (0.34 - k * 0.065)),
      });
    }
    return {
      x,
      y,
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      opacity: Math.min(1, 0.3 + u * 0.9),
      tiltDeg,
      airborne: Math.sin(e * Math.PI),
      ringProgress: u > 0.72 ? (u - 0.72) / 0.28 : -1,
      ghosts,
      done: t >= dur,
    };
  }

  if (transition.type === 'hop') {
    const dur = transition.duration || 0.48;
    const u = Math.max(0, Math.min(1, t / dur));
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    if (u < 0.16) {
      const cu = u / 0.16;
      const sq = Math.sin(cu * Math.PI * 0.5);
      return {
        x: from.x,
        y: from.y,
        scale: 1,
        scaleX: 1 + 0.14 * sq,
        scaleY: 1 - 0.16 * sq,
        opacity: 1,
        tiltDeg: 0,
        airborne: 0,
        ringProgress: -1,
        ghosts: [],
        done: false,
      };
    }
    if (u < 0.84) {
      const ju = (u - 0.16) / 0.68;
      const je = smoothstep(ju);
      const arcH = Math.max(28, Math.min(72, dist * 0.32 + 18));
      const x = from.x + (to.x - from.x) * je;
      const y = from.y + (to.y - from.y) * je - 4 * ju * (1 - ju) * arcH;
      const stretch = 0.08 * Math.sin(ju * Math.PI);
      const tiltDeg = (to.x >= from.x ? 1 : -1) * 9 * (0.5 - ju) * 2;
      return {
        x,
        y,
        scale: 1,
        scaleX: 1 - stretch,
        scaleY: 1 + stretch,
        opacity: 1,
        tiltDeg,
        airborne: 4 * ju * (1 - ju),
        ringProgress: -1,
        ghosts: [],
        done: false,
      };
    }
    const lu = (u - 0.84) / 0.16;
    const sq = Math.sin(lu * Math.PI);
    return {
      x: to.x,
      y: to.y,
      scale: 1,
      scaleX: 1 + 0.16 * sq,
      scaleY: 1 - 0.15 * sq,
      opacity: 1,
      tiltDeg: 0,
      airborne: 0,
      ringProgress: lu,
      ghosts: [],
      done: t >= dur,
    };
  }

  // Elastic 'pop-in'
  const dur = transition.duration || 0.34;
  const u = Math.max(0, Math.min(1, t / dur));
  let scale = 1;
  if (u < 0.58) {
    scale = 0.22 + (1.14 - 0.22) * smoothstep(u / 0.58);
  } else if (u < 0.82) {
    scale = 1.14 + (0.96 - 1.14) * smoothstep((u - 0.58) / 0.24);
  } else {
    scale = 0.96 + (1.0 - 0.96) * smoothstep((u - 0.82) / 0.18);
  }
  return {
    x: to.x,
    y: to.y,
    scale,
    scaleX: scale,
    scaleY: scale,
    opacity: Math.min(1, 0.35 + u * 2.1),
    tiltDeg: 0,
    airborne: 0,
    ringProgress: u,
    ghosts: [],
    done: t >= dur,
  };
}

/**
 * Picks the clearest quadrant for the DOM coaching bubble without overflowing canvas edges,
 * intruding into desktop #stage-tele, covering Darwin Bird, or burying the focal point / #reason-bar.
 */
export function computeBubblePlacement(
  tutorPos,
  bubbleSize,
  target,
  W,
  H,
  { compact = false, showInfo = true, scale = 0.88, bottomSafeY = null } = {}
) {
  const safeW = Math.max(120, Number(W) || 900);
  const safeH = Math.max(180, Number(H) || 450);
  const isCompact = Boolean(compact) || safeW < 860;
  const bw = Math.max(120, bubbleSize?.w || 228);
  const bh = Math.max(54, bubbleSize?.h || 96);
  const sx = tutorPos && Number.isFinite(tutorPos.x) ? tutorPos.x : 48;
  const sy = tutorPos && Number.isFinite(tutorPos.y) ? tutorPos.y : safeH - 84;
  const maxRight = (!isCompact && showInfo !== false) ? Math.max(bw + 16, safeW - 268) : safeW - 8;
  const minX = 8;
  const maxX = Math.max(minX, maxRight - bw);
  const minY = isCompact ? 48 : 56;
  const effBottom = Number.isFinite(bottomSafeY) ? Math.min(safeH - 8, bottomSafeY - 8) : (safeH - (isCompact ? 82 : 66));
  const maxY = Math.max(minY, effBottom - bh);

  const birdSize = Math.round(86 * scale);
  const candidates = [
    { side: 'right', x: sx + birdSize * 0.5 + 10, y: sy - bh - 6, prefBonus: 8 },
    { side: 'left', x: sx - birdSize * 0.5 - bw - 10, y: sy - bh - 6, prefBonus: 8 },
    { side: 'above', x: sx - bw / 2, y: sy - birdSize - bh - 12, prefBonus: 4 },
    { side: 'left', x: 10, y: minY + 6, prefBonus: -6 },
    { side: 'right', x: maxX, y: minY + 6, prefBonus: -6 },
  ];

  const tx1 = sx - birdSize * 0.52;
  const ty1 = sy - birdSize;
  const tx2 = sx + birdSize * 0.52;
  const ty2 = sy;

  let best = {
    x: Math.max(minX, Math.min(maxX, candidates[0].x)),
    y: Math.max(minY, Math.min(maxY, candidates[0].y)),
    side: 'right',
    score: -Infinity,
  };

  for (const cand of candidates) {
    const bx = Math.max(minX, Math.min(maxX, cand.x));
    const by = Math.max(minY, Math.min(maxY, cand.y));
    let score = cand.prefBonus;
    score -= Math.hypot(bx - cand.x, by - cand.y) * 0.25;

    const ovTutor = rectOverlapArea(bx, by, bx + bw, by + bh, tx1, ty1, tx2, ty2);
    score -= ovTutor * 0.16;

    if (target && Number.isFinite(target.x) && Number.isFinite(target.y)) {
      const ovTarget = rectOverlapArea(bx, by, bx + bw, by + bh, target.x - 30, target.y - 30, target.x + 30, target.y + 30);
      score -= ovTarget * 0.08;
      const bcx = bx + bw / 2;
      if ((sx <= target.x && bcx < target.x) || (sx > target.x && bcx > target.x)) score += 10;
    }

    if (score > best.score) {
      best = { x: bx, y: by, side: cand.side, score };
    }
  }

  return { x: best.x, y: best.y, side: best.side };
}

export class TutorController {
  constructor() {
    this.bubbleLevel = 0; // 0 = closed, 1 = hint / teacher prompt, 2 = theorem/trap tip
    this.cueKey = '';
    this.lastCueId = '';
    this.gestureElapsed = 0;
    this.dodgeOpacity = 1;
    this.dodgeX = 0;
    this.eurekaTimer = 0;
    this.hitBox = null;
    this.speaking = false;
    this.lastDt = 0.016;
    this.clock = 0;

    this.mode = 'auto'; // 'auto' | 'pinned'
    this.pinnedNorm = null; // { nx, ny }
    this.pos = null; // { x, y }
    this.facing = 1; // 1 = facing right, -1 = facing left
    this.dragging = false;
    this.dragOffset = { x: 0, y: 0 };
    this.transition = null;
    this.queuedStage = null; // 'auto' | 'fly-in' | 'hop' | 'pop-in'
    this.pendingStage = null;
    this.sceneJustEntered = true;
    this.lastMotionType = 'none';
    this.lastW = 900;
    this.lastH = 450;

    this.lastSnapshot = {
      bubbleLevel: 0,
      mood: 'idle',
      mascot: 'darwin_idle',
      trap: false,
      hasTarget: false,
      cueId: 'init',
      mode: 'auto',
      x: 48,
      y: 360,
      nx: 0.05,
      ny: 0.80,
      facing: 1,
      dragging: false,
      motionType: 'none',
      scale: 0.88,
      visualRect: null,
      hitBox: null,
      screenTarget: null,
    };
  }

  resetBubble() {
    this.bubbleLevel = 0;
  }

  resetScene({ autoFlyIn = true } = {}) {
    this.bubbleLevel = 0;
    this.eurekaTimer = 0;
    this.cueKey = '';
    this.lastCueId = '';
    this.gestureElapsed = 0;
    this.mode = 'auto';
    this.pinnedNorm = null;
    this.dragging = false;
    this.transition = null;
    this.pendingStage = null;
    this.queuedStage = autoFlyIn ? 'fly-in' : null;
    this.sceneJustEntered = Boolean(autoFlyIn);
    this.lastMotionType = 'none';
  }

  isBubbleOpen() {
    return this.bubbleLevel > 0;
  }

  isAnimating() {
    return Boolean(this.transition || this.pendingStage || this.eurekaTimer > 0 || this.dragging);
  }

  cycleBubble(teacherMode = false) {
    if (teacherMode) {
      this.bubbleLevel = this.bubbleLevel === 0 ? 1 : 0;
    } else {
      this.bubbleLevel = (this.bubbleLevel + 1) % 3;
    }
    if (this.bubbleLevel > 0) this.gestureElapsed = 0;
    return this.bubbleLevel;
  }

  triggerEureka(duration = 2.4) {
    this.eurekaTimer = Math.max(this.eurekaTimer, duration);
    this.gestureElapsed = 0;
    if (this.mode === 'auto') {
      this.queuedStage = 'pop-in';
    }
  }

  beginDrag(px, py) {
    this.dragging = true;
    this.mode = 'pinned';
    this.transition = null;
    this.pendingStage = null;
    this.queuedStage = null;
    this.sceneJustEntered = false;
    this.lastMotionType = 'none';
    const cx = this.pos && Number.isFinite(this.pos.x) ? this.pos.x : px;
    const cy = this.pos && Number.isFinite(this.pos.y) ? this.pos.y : py;
    this.dragOffset = { x: cx - px, y: cy - py };
    this.pinnedNorm = {
      nx: cx / Math.max(1, this.lastW),
      ny: cy / Math.max(1, this.lastH),
    };
  }

  moveDrag(px, py, W, H, opts = {}) {
    const raw = {
      x: px + this.dragOffset.x,
      y: py + this.dragOffset.y,
    };
    const clamped = clampTutorPosition(raw, W, H, { ...opts, forManualDrag: true });
    this.pos = { x: clamped.x, y: clamped.y };
    this.pinnedNorm = { nx: clamped.nx, ny: clamped.ny };
    this.mode = 'pinned';
    return clamped;
  }

  endDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    if (this.pos) {
      this.transition = {
        type: 'land',
        from: { ...this.pos },
        to: { ...this.pos },
        elapsed: 0,
        duration: 0.18,
      };
      this.lastMotionType = 'land';
    }
  }

  setManualPosition(px, py, W, H, opts = {}) {
    const clamped = clampTutorPosition({ x: px, y: py }, W, H, { ...opts, forManualDrag: true });
    this.dragging = false;
    this.mode = 'pinned';
    this.transition = null;
    this.pendingStage = null;
    this.queuedStage = null;
    this.sceneJustEntered = false;
    this.lastMotionType = 'none';
    this.pos = { x: clamped.x, y: clamped.y };
    this.pinnedNorm = { nx: clamped.nx, ny: clamped.ny };
    return clamped;
  }

  unpinToAuto(motionType = 'fly-in') {
    this.mode = 'auto';
    this.pinnedNorm = null;
    this.dragging = false;
    this.pendingStage = null;
    this.queuedStage = motionType;
    this.sceneJustEntered = false;
    this.lastMotionType = motionType;
  }

  requestStage(kind = 'auto', { forceAuto = false } = {}) {
    if (forceAuto) {
      this.mode = 'auto';
      this.pinnedNorm = null;
      this.dragging = false;
    }
    this.pendingStage = null;
    this.queuedStage = kind;
  }

  step(dt, { speaking = false } = {}) {
    const safeDt = Math.max(0, Math.min(0.25, Number(dt) || 0.016));
    this.lastDt = safeDt;
    this.clock += safeDt;
    this.gestureElapsed += safeDt;
    this.eurekaTimer = Math.max(0, this.eurekaTimer - safeDt);
    this.speaking = Boolean(speaking);

    if (this.transition) {
      this.transition.elapsed += safeDt;
      if (this.transition.elapsed >= (this.transition.duration || 0.4)) {
        if (this.transition.to) this.pos = { ...this.transition.to };
        this.transition = null;
      }
    }

    if (this.pendingStage) {
      this.pendingStage.delay -= safeDt;
      if (this.pendingStage.delay <= 0) {
        this.queuedStage = this.pendingStage.kind;
        this.pendingStage = null;
      }
    }
  }

  hit(px, py) {
    if (this.hitBox) {
      const hb = this.hitBox;
      if (px >= hb.x && px <= hb.x + hb.w && py >= hb.y && py <= hb.y + hb.h) {
        return 'tutor';
      }
    }
    return null;
  }

  getSnapshot() {
    return {
      ...this.lastSnapshot,
      bubbleLevel: this.bubbleLevel,
      mode: this.mode,
      dragging: this.dragging,
      facing: this.facing,
      motionType: this.lastMotionType,
      x: this.pos ? Math.round(this.pos.x * 10) / 10 : this.lastSnapshot.x,
      y: this.pos ? Math.round(this.pos.y * 10) / 10 : this.lastSnapshot.y,
      nx: this.pos ? this.pos.x / Math.max(1, this.lastW) : this.lastSnapshot.nx,
      ny: this.pos ? this.pos.y / Math.max(1, this.lastH) : this.lastSnapshot.ny,
      hitBox: this.hitBox ? { ...this.hitBox } : null,
    };
  }

  _startTransition(type, fromPos, toPos, durationOverride = null) {
    const durMap = { 'fly-in': 0.50, hop: 0.48, 'pop-in': 0.34, land: 0.18 };
    this.transition = {
      type,
      from: { x: fromPos.x, y: fromPos.y },
      to: { x: toPos.x, y: toPos.y },
      elapsed: 0,
      duration: durationOverride || durMap[type] || 0.4,
    };
    this.lastMotionType = type;
  }

  render(c, opts = {}) {
    const {
      W,
      H,
      time = 0,
      pal = null,
      cue,
      handles = [],
      dragPos = null,
      theatreMode = false,
      showInfo = true,
      isUserDraggingMath = false,
      reducedMotion = false,
      avoidRects = [],
      plotArea = null,
      panelRect = null,
      tourMode = false,
    } = opts;
    if (!c || !W || !H || !cue) return;

    this.lastW = W;
    this.lastH = H;

    const isLight = Boolean(pal && pal.isLight);
    const goldCol = (pal && pal.gold) || (isLight ? '#B45309' : '#ffd58a');
    const warnCol = (pal && pal.coral) || (isLight ? '#C2410C' : '#ff7a6b');

    const compact = W < 860;
    const s = theatreMode ? 0.52 : (compact ? (tourMode ? 0.52 : 0.56) : (tourMode ? 0.72 : 0.88));
    const screenTarget = cue.screenTarget && Number.isFinite(cue.screenTarget.x) && Number.isFinite(cue.screenTarget.y)
      ? cue.screenTarget
      : null;

    const effMood = this.eurekaTimer > 0 ? 'eureka' : (cue.mood || 'idle');
    const fingerKey = `${cue.cueId}|${effMood}|${cue.trap ? 1 : 0}`;
    const cueChanged = fingerKey !== this.cueKey;
    const cueIdChanged = cue.cueId !== this.lastCueId;
    if (cueChanged) {
      this.cueKey = fingerKey;
      if (effMood === 'warn' || effMood === 'point' || effMood === 'eureka') {
        this.gestureElapsed = 0;
      }
    }

    let baseX = compact ? 28 : 48;
    let baseY = H - (theatreMode ? 52 : compact ? 64 : 84);
    let motion = {
      x: baseX,
      y: baseY,
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      tiltDeg: 0,
      airborne: 0,
      ringProgress: -1,
      ghosts: [],
      done: true,
    };

    if (theatreMode) {
      this.transition = null;
      this.pendingStage = null;
      this.queuedStage = null;
      this.sceneJustEntered = false;
      this.facing = screenTarget && screenTarget.x < baseX - 12 ? -1 : 1;
      motion.x = baseX;
      motion.y = baseY;
    } else if (this.dragging && this.pos) {
      baseX = this.pos.x;
      baseY = this.pos.y;
      motion.x = baseX;
      motion.y = baseY;
      this.facing = screenTarget && screenTarget.x < baseX - 12 ? -1 : 1;
    } else if (this.mode === 'pinned' && this.pinnedNorm) {
      const clamped = clampTutorPosition(
        { x: this.pinnedNorm.nx * W, y: this.pinnedNorm.ny * H },
        W,
        H,
        { compact, theatreMode, showInfo, forManualDrag: true, tourMode }
      );
      baseX = clamped.x;
      baseY = clamped.y;
      this.pos = { x: baseX, y: baseY };
      this.pinnedNorm = { nx: clamped.nx, ny: clamped.ny };
      this.facing = screenTarget && screenTarget.x < baseX - 12 ? -1 : 1;
      if (this.transition) {
        this.transition.to = { x: baseX, y: baseY };
        motion = computeTutorMotion(this.transition, this.transition.elapsed, reducedMotion);
        if (motion.done) this.transition = null;
      } else {
        motion.x = baseX;
        motion.y = baseY;
      }
      this.lastCueId = cue.cueId || '';
    } else {
      const spot = chooseOptimalTutorSpot(screenTarget, handles, W, H, {
        compact,
        theatreMode,
        showInfo,
        currentPos: this.pos,
        avoidRects,
        plotArea,
        panelRect,
        tourMode,
      });
      const curOv = (this.pos && avoidRects.length)
        ? measureAvoidOverlap(getTutorVisualRect(this.pos.x, this.pos.y, s, { pad: 4 }), avoidRects)
        : { totalArea: 0 };

      if (!this.pos || this.sceneJustEntered) {
        this.pos = { x: spot.x, y: spot.y };
        this.facing = spot.facing;
        this.sceneJustEntered = false;
        this.queuedStage = null;
        this.pendingStage = null;
        this.lastCueId = cue.cueId || '';
        const edgeX = spot.x < W / 2 ? -34 : W + 34;
        this._startTransition('fly-in', { x: edgeX, y: Math.max(88, spot.y - 14) }, { x: spot.x, y: spot.y });
      } else if (isUserDraggingMath) {
        if (cueIdChanged || this.queuedStage) {
          const desired = this.queuedStage || ((cue.trap || effMood === 'eureka') ? 'pop-in' : 'hop');
          this.pendingStage = { kind: desired, delay: 0.35 };
          this.queuedStage = null;
        }
        this.lastCueId = cue.cueId || '';
      } else if (curOv.totalArea > 0 && (spot.overlapArea == null ? 0 : spot.overlapArea) < curOv.totalArea) {
        const prevPos = { ...this.pos };
        this.pos = { x: spot.x, y: spot.y };
        this.facing = spot.facing;
        this.queuedStage = null;
        this.lastCueId = cue.cueId || '';
        if (this.transition) {
          this.transition.to = { x: spot.x, y: spot.y };
        } else {
          this._startTransition('hop', prevPos, { x: spot.x, y: spot.y }, 0.32);
        }
      } else if (this.queuedStage || cueIdChanged) {
        const prevPos = { ...this.pos };
        const reqKind = this.queuedStage;
        this.queuedStage = null;
        this.lastCueId = cue.cueId || '';
        const moveDist = Math.hypot(spot.x - prevPos.x, spot.y - prevPos.y);

        let chosenKind = null;
        if (reqKind === 'fly-in') chosenKind = 'fly-in';
        else if (reqKind === 'pop-in' || cue.trap || effMood === 'eureka') chosenKind = 'pop-in';
        else if (reqKind === 'hop' || moveDist >= 42) chosenKind = 'hop';

        if (chosenKind === 'fly-in') {
          const edgeX = spot.x < W / 2 ? -34 : W + 34;
          this.pos = { x: spot.x, y: spot.y };
          this.facing = spot.facing;
          this._startTransition('fly-in', { x: edgeX, y: Math.max(88, spot.y - 14) }, { x: spot.x, y: spot.y });
        } else if (chosenKind === 'pop-in') {
          this.pos = { x: spot.x, y: spot.y };
          this.facing = spot.facing;
          this._startTransition('pop-in', { x: spot.x, y: spot.y }, { x: spot.x, y: spot.y });
        } else if (chosenKind === 'hop') {
          this.pos = { x: spot.x, y: spot.y };
          this.facing = spot.facing;
          this._startTransition('hop', prevPos, { x: spot.x, y: spot.y });
        } else {
          this.facing = screenTarget && screenTarget.x < this.pos.x - 12 ? -1 : 1;
        }
      }

      baseX = this.pos.x;
      baseY = this.pos.y;
      if (this.transition) {
        motion = computeTutorMotion(this.transition, this.transition.elapsed, reducedMotion);
        if (motion.done) this.transition = null;
      } else {
        motion.x = baseX;
        motion.y = baseY;
      }
    }

    const dodge = (this.dragging || this.transition || reducedMotion)
      ? { offsetX: 0, offsetY: 0, opacity: 1 }
      : computeSmartDodge({ x: motion.x, y: motion.y }, handles, dragPos, { radius: compact ? 64 : 78 });
    this.dodgeX += (dodge.offsetX - this.dodgeX) * 0.25;
    this.dodgeOpacity += (dodge.opacity - this.dodgeOpacity) * 0.22;

    const sx = motion.x + this.dodgeX;
    const sy = motion.y;
    const facing = this.facing < 0 ? -1 : 1;
    const totalAlpha = Math.max(0, Math.min(1, this.dodgeOpacity * motion.opacity));

    const birdSize = Math.round(86 * s);
    this.hitBox = {
      x: sx - Math.max(32, birdSize * 0.5),
      y: sy - Math.max(68, birdSize),
      w: Math.max(64, birdSize),
      h: Math.max(72, birdSize + 6),
    };

    if (!this._darwinSprites && typeof Image !== 'undefined') {
      const keys = ['idle', 'fly', 'happy', 'think', 'victory', 'warn'];
      this._darwinSprites = {};
      for (const k of keys) {
        const img = new Image();
        img.decoding = 'async';
        img.src = `./assets/mascot/darwin_${k}.webp`;
        this._darwinSprites[k] = img;
      }
    }

    const isAirborne = motion.airborne > 0.08;
    const spriteKey = isAirborne
      ? 'fly'
      : effMood === 'warn'
        ? 'warn'
        : effMood === 'eureka'
          ? 'victory'
          : effMood === 'happy'
            ? 'happy'
            : effMood === 'think'
              ? 'think'
              : 'idle';
    const spriteImg = this._darwinSprites && this._darwinSprites[spriteKey];
    const spriteReady = Boolean(spriteImg && spriteImg.complete && spriteImg.naturalWidth > 0);
    const drawBob = (!reducedMotion && !this.dragging && !isAirborne)
      ? Math.sin(time * ((Math.PI * 2) / 3.4)) * 4.5 * s
      : 0;
    const byAnchor = sy + drawBob;

    // 1. Warm-gold motion trail ghosts (fly-in)
    if (motion.ghosts && motion.ghosts.length) {
      for (const g of motion.ghosts) {
        if (g.alpha <= 0.02) continue;
        c.save();
        c.globalAlpha = g.alpha * 0.44;
        const grad = c.createRadialGradient(g.x, g.y - birdSize * 0.48, 2, g.x, g.y - birdSize * 0.48, birdSize * 0.42);
        grad.addColorStop(0, isLight ? 'rgba(180, 83, 9, 0.36)' : 'rgba(255, 213, 138, 0.72)');
        grad.addColorStop(1, isLight ? 'rgba(180, 83, 9, 0)' : 'rgba(255, 213, 138, 0)');
        c.fillStyle = grad;
        c.beginPath();
        c.arc(g.x, g.y - birdSize * 0.48, birdSize * 0.42, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    // 2. Landing / pop-in shockwave ripple ellipse
    if (motion.ringProgress >= 0 && motion.ringProgress <= 1) {
      const rp = motion.ringProgress;
      c.save();
      c.globalAlpha = (1 - rp) * 0.68;
      c.strokeStyle = effMood === 'warn' ? warnCol : goldCol;
      c.lineWidth = 2 * (1 - rp * 0.5);
      c.beginPath();
      c.ellipse(sx, sy - 2 * s, (14 + 38 * rp) * s, (5 + 13 * rp) * s, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // 3. Dashed golden grab halo while dragging
    if (this.dragging) {
      c.save();
      c.strokeStyle = isLight ? 'rgba(180, 83, 9, 0.70)' : 'rgba(255, 213, 138, 0.85)';
      c.lineWidth = 1.8;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.arc(sx, byAnchor - birdSize * 0.48, birdSize * 0.54, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.restore();
    }

    // 4. Desktop dashed pointer beam & subtle target ring (point/warn/eureka only)
    const activePointing = !this.dragging && !theatreMode && !compact && (effMood === 'warn' || effMood === 'eureka' || effMood === 'point');
    if (screenTarget && activePointing && !isUserDraggingMath && !tourMode) {
      const pointerCol = effMood === 'warn' ? warnCol : goldCol;
      const pulseR = reducedMotion ? 13 : 12 + Math.sin(time * 4.5) * 2.2;
      c.save();
      const originX = sx + facing * birdSize * 0.26;
      const originY = byAnchor - birdSize * 0.46;
      const grad = c.createLinearGradient(originX, originY, screenTarget.x, screenTarget.y);
      grad.addColorStop(0, hexAlpha(pointerCol, isLight ? '66' : '7a'));
      grad.addColorStop(1, hexAlpha(pointerCol, '14'));
      c.strokeStyle = grad;
      c.lineWidth = 1.5;
      c.globalAlpha = 0.48 * totalAlpha;
      c.setLineDash([5, 6]);
      c.beginPath();
      c.moveTo(originX, originY);
      c.lineTo(screenTarget.x, screenTarget.y);
      c.stroke();
      c.setLineDash([]);
      c.globalAlpha = 0.65 * totalAlpha;
      c.strokeStyle = pointerCol;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(screenTarget.x, screenTarget.y, pulseR, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // 5. Ambient aura + mirrored Uni+ Darwin Bird sprite (source art faces LEFT -> flip when facing > 0)
    c.save();
    c.globalAlpha = totalAlpha;
    c.translate(sx, byAnchor);

    const auraR = birdSize * 0.62;
    const aura = c.createRadialGradient(0, -birdSize * 0.48, birdSize * 0.08, 0, -birdSize * 0.48, auraR);
    if (effMood === 'warn') {
      aura.addColorStop(0, isLight ? 'rgba(194, 65, 12, 0.16)' : 'rgba(255, 122, 107, 0.34)');
      aura.addColorStop(1, 'rgba(255, 122, 107, 0)');
    } else if (effMood === 'eureka') {
      aura.addColorStop(0, isLight ? 'rgba(180, 83, 9, 0.20)' : 'rgba(255, 213, 138, 0.38)');
      aura.addColorStop(1, 'rgba(255, 213, 138, 0)');
    } else {
      aura.addColorStop(0, isLight ? 'rgba(180, 83, 9, 0.13)' : 'rgba(255, 213, 138, 0.22)');
      aura.addColorStop(1, 'rgba(255, 213, 138, 0)');
    }
    c.fillStyle = aura;
    c.beginPath();
    c.arc(0, -birdSize * 0.48, auraR, 0, Math.PI * 2);
    c.fill();

    if (motion.tiltDeg) c.rotate((motion.tiltDeg * Math.PI) / 180);
    const flipX = facing > 0 ? -1 : 1;
    c.scale(motion.scaleX * flipX, motion.scaleY);

    if (spriteReady) {
      if (isLight) {
        c.shadowColor = 'rgba(38, 28, 18, 0.18)';
        c.shadowBlur = 6;
      } else {
        c.shadowColor = effMood === 'warn' ? 'rgba(255, 122, 107, 0.55)' : 'rgba(255, 205, 120, 0.38)';
        c.shadowBlur = effMood === 'warn' ? 14 : 10;
      }
      c.drawImage(spriteImg, -birdSize * 0.5, -birdSize, birdSize, birdSize);
    } else {
      c.strokeStyle = effMood === 'warn' ? warnCol : goldCol;
      c.fillStyle = isLight ? 'rgba(180, 83, 9, 0.14)' : 'rgba(255, 213, 138, 0.14)';
      c.lineWidth = 2.6 * s;
      c.beginPath();
      c.arc(0, -birdSize * 0.46, birdSize * 0.30, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = goldCol;
      c.beginPath();
      c.arc(-7 * s, -birdSize * 0.50, 2.5 * s, 0, Math.PI * 2);
      c.fill();
    }

    if (effMood === 'eureka' && !reducedMotion) {
      c.shadowBlur = 0;
      c.fillStyle = goldCol;
      for (let i = 0; i < 4; i++) {
        const ang = time * 2.2 + (i * Math.PI) / 2;
        const rx = Math.cos(ang) * birdSize * 0.52;
        const ry = -birdSize * 0.56 + Math.sin(ang) * birdSize * 0.28;
        const r = (1.6 + 0.9 * Math.sin(time * 6 + i)) * s;
        c.beginPath();
        c.arc(rx, ry, r, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();

    // 6. Animated speaking sound-wave arcs next to beak when tour audio plays
    if (this.speaking && !reducedMotion) {
      c.save();
      c.strokeStyle = goldCol;
      c.lineWidth = 1.6 * s;
      const waveOff = Math.sin(time * 10) * 1.4 * s;
      const wx = sx + facing * birdSize * 0.42;
      const wy = byAnchor - birdSize * 0.56;
      const aStart = facing > 0 ? -0.55 : Math.PI - 0.55;
      const aEnd = facing > 0 ? 0.55 : Math.PI + 0.55;
      c.beginPath();
      c.arc(wx, wy, 5 * s + waveOff * 0.3, aStart, aEnd);
      c.stroke();
      c.beginPath();
      c.arc(wx, wy, 9.5 * s + waveOff * 0.6, aStart, aEnd);
      c.stroke();
      c.restore();
    }

    const visualRect = getTutorVisualRect(sx, sy, s, { pad: 2 });
    this.lastSnapshot = {
      bubbleLevel: this.bubbleLevel,
      mood: effMood,
      mascot: `darwin_${spriteKey}`,
      trap: Boolean(cue.trap),
      hasTarget: Boolean(screenTarget),
      cueId: cue.cueId || 'idle',
      mode: this.mode,
      x: Math.round(sx * 10) / 10,
      y: Math.round(sy * 10) / 10,
      nx: sx / Math.max(1, W),
      ny: sy / Math.max(1, H),
      facing,
      dragging: this.dragging,
      motionType: this.lastMotionType,
      scale: s,
      visualRect,
      hitBox: this.hitBox ? { ...this.hitBox } : null,
      screenTarget: screenTarget ? { x: Math.round(screenTarget.x), y: Math.round(screenTarget.y) } : null,
    };
  }
}
