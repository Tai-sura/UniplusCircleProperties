/**
 * Uni+ Circle Universe — Zero-DOM Bilingual Tutor Cue Resolver
 * Maps all 12 circle-property sub-modes, exam traps, and 17 tour beats to
 * coaching prompts, target focal points, moods, and teacher questions.
 */

function toScreen(pt, layout) {
  if (!pt || !layout || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return null;
  if (!Number.isFinite(layout.cx) || !Number.isFinite(layout.cy) || !Number.isFinite(layout.sx)) return null;
  return {
    x: layout.cx + pt.x * layout.sx,
    y: layout.cy - pt.y * layout.sy,
  };
}

const TOUR_MOOD_MAP = {
  victory: 'eureka',
  warn: 'warn',
  happy: 'happy',
  think: 'think',
  fly: 'point',
  idle: 'idle',
};

const TOUR_TRAP_BEATS = new Set(['c0-2', 'c1-2', 'c2-2']);

export function resolveCircleTutorCue(sub, computed, lang = 'zh-HK', layout = null, opts = {}) {
  const c = computed || {};
  const isTour = Boolean(opts.tourMode && opts.tourFrame && opts.tourFrame.beat);

  let mood = 'idle';
  let trap = false;
  let tutorStage = 'hop';
  let cueId = `lab:${sub}`;
  let targetWorld = c.O || { x: 0, y: 0 };
  let title = { zh: 'Uni+ 小老師', en: 'Uni+ Tutor' };
  let hints = [
    { zh: '試下拖動圓周上嘅白芯圓點，睇住數值點變化！', en: 'Drag the white-core handles on the circle to see the live proof!' },
    { zh: '記住睇底部 HKEAA 官方 Reason，卷一證明必寫。', en: 'Check the official HKEAA reason below for Paper 1 proofs.' },
  ];
  let teacherQuestion = {
    zh: '改變圓點位置後，邊個幾何量保持不變？',
    en: 'Which geometric quantity stays invariant when you drag the points?',
  };

  if (sub === 'perp') {
    if (c.offCentre) {
      if (c.isThroughCentre) {
        mood = 'happy';
        cueId = 'lab:perp:centre_restored';
        targetWorld = c.F || c.O;
        title = { zh: '回到圓心 O', en: 'Back at Centre O' };
        hints = [
          { zh: '而家 P 踩正圓心 O，垂直線即刻平分弦 AB！', en: 'With P at centre O, the perpendicular bisects chord AB!' },
          { zh: '「過圓心」同「垂直」兩個條件同時成立先可以寫平分。', en: 'Both passing through centre and perpendicularity are required.' },
        ];
        teacherQuestion = {
          zh: '如果 P 唔喺圓心，但依然喺 AB 垂直平分線上，會點樣？',
          en: 'What happens if P leaves O but stays on the perpendicular bisector of AB?',
        };
      } else {
        mood = c.isBisected ? 'think' : 'warn';
        trap = !c.isBisected;
        tutorStage = trap ? 'pop-in' : 'hop';
        cueId = trap ? 'lab:perp:off_trap' : 'lab:perp:off_special';
        targetWorld = c.F || c.P;
        title = trap
          ? { zh: '伏位：偏離圓心', en: 'Trap: Off-Centre' }
          : { zh: '特例：過圓心直線', en: 'Special Case: Line Passes O' };
        hints = trap
          ? [
            { zh: '雖然 PF 依然垂直弦 AB，但 AF 同 FB 唔一樣長！', en: 'PF is still perpendicular to AB, yet AF ≠ FB!' },
            { zh: '只有「過圓心」加「垂直弦」，先會平分弦。', en: 'Only a line from the centre ⊥ chord bisects the chord.' },
          ]
          : [
            { zh: '直線 PF 剛好延伸經過圓心 O，所以仍然平分 AB。', en: 'Line PF happens to extend through O, so it still bisects AB.' },
            { zh: '試下橫向拖開 P，即刻見到 AF ≠ FB！', en: 'Drag P sideways off the midline to watch AF ≠ FB!' },
          ];
        teacherQuestion = {
          zh: '單靠「垂直於弦」足夠證明平分嗎？欠缺邊個條件？',
          en: 'Is perpendicularity alone enough to prove bisection? What is missing?',
        };
      }
    } else {
      mood = 'idle';
      cueId = 'lab:perp:ok';
      targetWorld = c.M || c.O;
      title = { zh: '垂徑定理', en: 'Perp. from Centre' };
      hints = [
        { zh: '由圓心 O 畫垂線到弦 AB，即砌出直角三角形 △OMA！', en: 'Dropping OM ⊥ AB forms the right triangle △OMA!' },
        { zh: '用畢氏定理：r² = d² + (AB/2)²，常見考 3-4-5。', en: 'Use Pythagoras: r² = d² + (AB/2)² (often 3-4-5).' },
      ];
      teacherQuestion = {
        zh: '如果弦 AB 愈長，圓心距 OM 會變大定變細？',
        en: 'If chord AB becomes longer, does distance OM increase or decrease?',
      };
    }
  } else if (sub === 'equal') {
    if (c.chordsEqual) {
      mood = 'happy';
      cueId = 'lab:equal:locked';
      targetWorld = c.M2 || c.O;
      title = { zh: '等弦等距', en: 'Equal Chords' };
      hints = [
        { zh: '鎖實 AB = CD 之後，點轉動 d₁ 同 d₂ 都完全相等！', en: 'With AB = CD locked, rotating CD keeps d₁ = d₂!' },
        { zh: '解鎖試下拉長 CD，觀察距離圓心點樣縮短。', en: 'Unlock equal length and stretch CD to watch d₂ shrink.' },
      ];
      teacherQuestion = {
        zh: '點解兩條一樣長嘅弦，距圓心一定等距？',
        en: 'Why must two equal chords lie at the exact same distance from O?',
      };
    } else {
      mood = 'think';
      cueId = 'lab:equal:unlocked';
      targetWorld = c.M2 || c.O;
      title = { zh: '弦愈近圓心愈長', en: 'Closer = Longer' };
      hints = [
        { zh: '弦 CD 愈拉長，垂足 M₂ 就愈貼近圓心 O！', en: 'As chord CD grows wider, foot M₂ slides closer to O!' },
        { zh: '成隻圓最長嘅弦就係距離 d = 0 嘅直徑。', en: 'The longest chord is the diameter, where d = 0.' },
      ];
      teacherQuestion = {
        zh: '當弦 CD 變成直徑嗰一刻，距離 d₂ 等於幾多？',
        en: 'What is distance d₂ when chord CD becomes a diameter?',
      };
    }
  } else if (sub === 'bisect') {
    const showCh1 = c.showChord1 !== false;
    const showCh2 = c.showChord2 !== false;
    const showL1 = c.showBisect1 !== false;
    const showL2 = c.showBisect2 !== false;
    const n1 = c.threePtMode ? 'PQ' : 'AB';
    const n2 = c.threePtMode ? 'PR' : 'CD';
    if (!showCh1 && !showCh2 && !showL1 && !showL2) {
      mood = 'idle';
      tutorStage = 'hop';
      cueId = 'lab:bisect:step0';
      targetWorld = c.O;
      title = { zh: '逐步講解：準備顯示', en: 'Step-by-Step: Ready' };
      hints = [
        { zh: `先按下方「弦 ${n1}」同「${n1} 垂直平分線 L₁」逐步顯示！`, en: `Tap "Chord ${n1}" and "L₁ ⊥ ${n1}" below to reveal step by step!` },
        { zh: '逐步開出兩條弦同垂直平分線，更容易睇清交點點樣鎖死圓心 O。', en: 'Revealing chords and bisectors one by one makes the intersection crystal clear.' },
      ];
      teacherQuestion = {
        zh: '如果淨係知一條弦，夠唔夠唯一決定圓心位置？',
        en: 'Is a single chord enough to uniquely determine the centre?',
      };
    } else if (!showL1 && !showL2) {
      mood = 'idle';
      tutorStage = 'hop';
      cueId = 'lab:bisect:chords_only';
      targetWorld = c.O;
      title = { zh: '已顯示弦：準備開垂直平分線', en: 'Chords Shown: Bisectors Hidden' };
      hints = [
        { zh: `先觀察兩條弦 ${n1}、${n2}，再按下方開啟「${n1} 垂直平分線 L₁」！`, en: `Observe chords ${n1} and ${n2}, then toggle "L₁ ⊥ ${n1}" below!` },
        { zh: '兩條垂直平分線未開出之前，試下先搵圓心 O 喺邊度！', en: 'Before revealing both bisectors, try predicting where centre O sits!' },
      ];
      teacherQuestion = {
        zh: `如果未畫垂直平分線，淨靠 ${n1} 同 ${n2} 你會點搵圓心 O？`,
        en: `Before drawing the bisectors, how would you locate O from ${n1} and ${n2}?`,
      };
    } else if (!showL1 || !showL2) {
      const onlyFirst = showL1 && !showL2;
      const nShown = onlyFirst ? n1 : n2;
      const nHidden = onlyFirst ? n2 : n1;
      const lShown = onlyFirst ? 'L₁' : 'L₂';
      const lHidden = onlyFirst ? 'L₂' : 'L₁';
      mood = 'point';
      tutorStage = 'hop';
      cueId = onlyFirst ? 'lab:bisect:step1_l1' : 'lab:bisect:step1_l2';
      targetWorld = onlyFirst ? (c.M1 || c.O) : (c.M2 || c.O);
      title = { zh: `步驟 1：${nShown} 嘅中垂線 ${lShown}`, en: `Step 1: Bisector ${lShown} of ${nShown}` };
      hints = [
        { zh: `單靠 ${lShown} 只知道圓心落喺呢條虛線上，仲可以上下滑動。`, en: `${lShown} alone only tells us O lies somewhere on this dashed line.` },
        { zh: `再開「${nHidden} 垂直平分線 ${lHidden}」，兩條虛線一交即鎖實唯一圓心！`, en: `Toggle "L₂/L₁ ⊥ ${nHidden}" next — where the two dashed lines cross is O!` },
      ];
      teacherQuestion = {
        zh: `點解圓心一定喺 ${lShown} 上面？仲爭邊個條件先鎖死一點？`,
        en: `Why must O lie on ${lShown}, and what else is needed to pin down O?`,
      };
    } else if (!showCh1 || !showCh2) {
      const nHidden = !showCh1 && !showCh2 ? `${n1}、${n2}` : (!showCh1 ? n1 : n2);
      mood = 'point';
      tutorStage = 'hop';
      cueId = 'lab:bisect:chord_hidden';
      targetWorld = c.O;
      title = { zh: '已顯示 L₁、L₂（弦已隱藏）', en: 'Bisectors Shown (Chord Hidden)' };
      hints = [
        { zh: `兩條垂直平分線已顯示！可按下方再顯示弦 ${nHidden}。`, en: `Both bisectors are visible — tap below to show chord ${nHidden} again.` },
        { zh: '交點 L₁ ∩ L₂ 依然鎖實圓心 O。', en: 'Intersection L₁ ∩ L₂ still pins down centre O.' },
      ];
      teacherQuestion = {
        zh: `隱藏弦 ${nHidden} 之後，交點 L₁ ∩ L₂ 有冇郁過？`,
        en: `After hiding chord ${nHidden}, does L₁ ∩ L₂ move at all?`,
      };
    } else if (c.isParallel) {
      mood = 'warn';
      trap = true;
      tutorStage = 'pop-in';
      cueId = 'lab:bisect:parallel';
      targetWorld = c.O;
      title = { zh: '退化陷阱：兩弦平行', en: 'Trap: Parallel Chords' };
      hints = [
        { zh: 'AB ∥ CD 時，L₁ 同 L₂ 重疊成同一條直徑線！', en: 'When AB ∥ CD, L₁ and L₂ coincide into one single diameter line!' },
        { zh: '一條線定唔到圓心喺邊一點，必須揀兩條唔平行嘅弦。', en: 'One line cannot pin down O — pick two non-parallel chords.' },
      ];
      teacherQuestion = {
        zh: '平行弦嘅垂直平分線仲係咪過圓心？點解仍然搵唔到唯一圓心？',
        en: 'Does the shared bisector still pass through O? Why is O not unique?',
      };
    } else if (c.hideCentre) {
      mood = 'think';
      cueId = 'lab:bisect:blind';
      targetWorld = c.O;
      title = { zh: '隱藏圓心盲測', en: 'Blind Test: Find O' };
      hints = [
        { zh: '望住 L₁ 同 L₂ 兩條垂線相交嘅十字準星——嗰點就係圓心！', en: 'Track where L₁ and L₂ cross — that crosshair is the hidden centre!' },
        { zh: '試下拖動白芯點改弦長，交點依然紋風不動。', en: 'Drag the endpoints to change chord lengths; the crossing stays locked.' },
      ];
      teacherQuestion = {
        zh: '兩條弦唔一樣長，會唔會令交點偏離圓心？',
        en: 'Does making the two chords unequal shift the intersection off O?',
      };
    } else if (c.threePtMode) {
      mood = 'happy';
      cueId = 'lab:bisect:threept';
      targetWorld = c.O;
      title = { zh: '三點定圓（圓方程橋接）', en: '3-Point Circle Eq. Bridge' };
      hints = [
        { zh: '已知圓周三點 P, Q, R：求弦 PQ 同 PR 嘅垂直平分線方程。', en: 'Given P, Q, R on a circle: find the perp. bisectors of PQ and PR.' },
        { zh: '聯立解出 L₁ ∩ L₂，就直接拎到圓心 O 同半徑 r = OP！', en: 'Solving L₁ and L₂ simultaneously gives centre O and radius r = OP!' },
      ];
      teacherQuestion = {
        zh: '點解近年 DSE 圓方程長題目最愛考呢兩條垂直平分線？',
        en: 'Why do DSE circle-equation long questions rely on two perp. bisectors?',
      };
    } else {
      mood = 'happy';
      cueId = 'lab:bisect:ok';
      targetWorld = c.O;
      title = { zh: '兩弦定圓心（唔使等長）', en: 'Two Perp. Bisectors' };
      hints = [
        { zh: '千祈唔好撈亂等弦等距：AB ≠ CD 照樣交正圓心 O！', en: 'Unlike equal chords, AB ≠ CD still intersects dead-centre at O!' },
        { zh: '試下開「三點定圓」切換，即睇圓方程聯立解法。', en: 'Toggle 3-Point Mode to see the equation-of-circle coordinate bridge.' },
      ];
      teacherQuestion = {
        zh: '點解任意一條弦嘅垂直平分線一定會經過圓心 O？',
        en: 'Why must the perpendicular bisector of any chord pass through O?',
      };
    }
  } else if (sub === 'centre') {
    if (c.isReflex) {
      mood = 'warn';
      trap = true;
      tutorStage = 'pop-in';
      cueId = 'lab:centre:reflex';
      targetWorld = c.O;
      title = { zh: '頭號伏位：反角', en: 'Trap: Reflex Angle' };
      hints = [
        { zh: 'C 落咗劣弧！唔好配入面隻細角，要睇外圍反角！', en: 'C is on the minor arc — pair ∠ACB with the outer reflex angle!' },
        { zh: '反角 ∠AOB > 180°，先係 2 × ∠ACB。', en: 'Reflex ∠AOB > 180° is the true 2 × ∠ACB.' },
      ];
      teacherQuestion = {
        zh: '呢個圖入面，應該邊一隻圓心角配 ∠ACB？點解？',
        en: 'Which central angle pairs with ∠ACB here, and why?',
      };
    } else {
      mood = 'point';
      cueId = 'lab:centre:normal';
      targetWorld = c.C || c.O;
      title = { zh: '圓心角兩倍', en: '∠ at Centre = 2×' };
      hints = [
        { zh: '望實底部同一條弧 AB，圓心角永遠係圓周角兩倍！', en: 'On the same arc AB, central angle is always 2 × inscribed angle!' },
        { zh: '試將 C 拖去重疊形或者下方劣弧，睇下反角點出現。', en: 'Drag C into the overlap shape or down onto the minor arc.' },
      ];
      teacherQuestion = {
        zh: '當頂點 C 滑去重疊形，2 倍關係有冇改變？',
        en: 'When C slides into the overlap shape, does the 2:1 ratio change?',
      };
    }
  } else if (sub === 'semi') {
    mood = 'happy';
    cueId = 'lab:semi';
    targetWorld = c.C || c.O;
    title = { zh: '半圓直角', en: 'Angle in Semicircle' };
    hints = [
      { zh: '直徑 AB 嘅圓心角係 180°，所以 ∠ACB 鎖死 90°！', en: 'Diameter AB gives a 180° central angle, locking ∠ACB = 90°!' },
      { zh: '寫定義時記得：端點 A、B 除外先可砌成三角形。', en: 'Remember: endpoints A and B are excluded.' },
    ];
    teacherQuestion = {
      zh: '點解點 C 唔可以落喺直徑端點 A 或 B？',
      en: 'Why must point C exclude diameter endpoints A and B?',
    };
  } else if (sub === 'same') {
    if (c.sameArc) {
      mood = 'happy';
      cueId = 'lab:same:ok';
      targetWorld = c.D || c.C;
      title = { zh: '同弓形圓周角', en: 'Same Segment' };
      hints = [
        { zh: '只要 C 同 D 喺弦 AB 同一側，兩隻角就永遠相等！', en: 'While C and D stay on the same side of AB, ∠C = ∠D!' },
        { zh: '試將 D 跨過弦 AB 拉去對面，睇下會變咩關係！', en: 'Drag D across chord AB to the opposite arc and check the sum!' },
      ];
      teacherQuestion = {
        zh: '如果點 D 跨過條弦去到對面弧，∠C 同 ∠D 會點？',
        en: 'What happens to ∠C and ∠D if D crosses chord AB?',
      };
    } else {
      mood = 'warn';
      trap = true;
      tutorStage = 'pop-in';
      cueId = 'lab:same:cross';
      targetWorld = c.D || c.O;
      title = { zh: '伏位：已跨弦！', en: 'Trap: Crossed Chord' };
      hints = [
        { zh: 'D 已經過咗弦 AB 對面！唔係相等，係對角互補 180°！', en: 'D crossed chord AB — they are now supplementary (180°), not equal!' },
        { zh: '考場必先睇清楚兩隻角係咪喺同一弓形入面。', en: 'Always verify both vertices lie on the same side of the chord.' },
      ];
      teacherQuestion = {
        zh: '而家 ∠ACB + ∠ADB 等於幾多？要用邊個 HKEAA Reason？',
        en: 'What is ∠ACB + ∠ADB now, and which HKEAA reason applies?',
      };
    }
  } else if (sub === 'opp') {
    if (c.trapOABC) {
      mood = 'warn';
      trap = true;
      tutorStage = 'pop-in';
      cueId = 'lab:opp:oabc_trap';
      targetWorld = c.O;
      title = { zh: '頭號伏位：OABC', en: 'Trap: OABC' };
      hints = [
        { zh: '圓心 O 根本唔喺圓周上！千祈唔好寫 ∠B + ∠O = 180°！', en: 'Centre O is NOT on the circle — never write ∠B + ∠O = 180°!' },
        { zh: '要用圓心角兩倍：∠AOC = 2 × ∠ABC。', en: 'Use angle at centre twice circumference: ∠AOC = 2 × ∠ABC.' },
      ];
      teacherQuestion = {
        zh: '點解 OABC 唔可以用「圓內接四邊形對角」？',
        en: 'Why can you NOT cite opp. ∠s, cyclic quad. for OABC?',
      };
    } else {
      mood = 'idle';
      cueId = 'lab:opp:cyclic';
      targetWorld = c.D || c.O;
      title = { zh: '圓內接四邊形對角', en: 'Opposite Angles 180°' };
      hints = [
        { zh: '四個頂點全部踩正喺圓周上，兩對對角各加埋 180°！', en: 'With all four vertices on the circle, both opposite pairs sum to 180°!' },
        { zh: '開「OABC 假圓內接拆伏」睇下全卷最多人中嘅陷阱。', en: 'Toggle the OABC trap below to see the #1 exam pitfall.' },
      ];
      teacherQuestion = {
        zh: '將頂點沿圓周拖動，對角和會唔會受影響？',
        en: 'Does dragging a vertex along the rim alter the opposite-angle sum?',
      };
    }
  } else if (sub === 'ext') {
    mood = 'happy';
    cueId = 'lab:ext';
    targetWorld = c.C || c.O;
    title = { zh: '外角 = 內對角', en: 'Exterior Angle' };
    hints = [
      { zh: '外面隻外角剛好等於斜對面隻內對角！', en: 'The exterior angle equals the interior opposite angle!' },
      { zh: '因為兩隻角都同隔離隻鄰角互補 180°。', en: 'Both supplement the very same adjacent interior angle.' },
    ];
    teacherQuestion = {
      zh: '呢條定理點樣用「鄰補角」同「對角 180°」兩步推出？',
      en: 'How can you prove ext. ∠ = int. opp. ∠ in two lines?',
    };
  } else if (sub === 'concyclic') {
    if (c.isDegenerate) {
      mood = 'warn';
      trap = true;
      cueId = 'lab:concyclic:deg';
      targetWorld = c.D || c.O;
      title = { zh: '三點共線（退化）', en: 'Degenerate Case' };
      hints = [
        { zh: 'D 跌咗喺直線 AC 上，砌唔成四邊形。', en: 'D lies on line AC, so no quadrilateral is formed.' },
        { zh: '拉開 D 或者按「吸附 D 上圓周」繼續測試。', en: 'Drag D off line AC or tap Snap D to continue.' },
      ];
      teacherQuestion = {
        zh: '點解三點共線就唔可以討論四點共圓？',
        en: 'Why does collinearity invalidate a concyclic quad test?',
      };
    } else if (c.isConcyclic) {
      mood = 'eureka';
      tutorStage = 'pop-in';
      cueId = 'lab:concyclic:yes';
      targetWorld = c.D || c.O;
      title = { zh: '四點共圓成立！', en: 'Concyclic Verified!' };
      hints = [
        { zh: 'OD = 5.00，對角和剛好 180°，外接圓即時發光！', en: 'OD = 5.00 and opposite angles sum to 180° — circle unlocked!' },
        { zh: '卷一證明題一定要先證四點共圓，再引用圓內接性質。', en: 'In Paper 1, prove concyclicity first before citing cyclic reasons.' },
      ];
      teacherQuestion = {
        zh: '逆定理有邊兩種常見證法（對角和 / 同弓形角）？',
        en: 'What are the two main ways to prove four points are concyclic?',
      };
    } else {
      mood = 'think';
      cueId = 'lab:concyclic:no';
      targetWorld = c.D || c.O;
      title = { zh: '未共圓測試', en: 'Not Concyclic Yet' };
      hints = [
        { zh: '點 D 喺圓外／圓內時，對角和唔會等於 180°。', en: 'While D sits off the circle, opposite angles do not sum to 180°.' },
        { zh: '試下按「吸附 D 上圓周」親眼睇對角變 180°！', en: 'Tap Snap D to watch the sum lock to 180°!' },
      ];
      teacherQuestion = {
        zh: '當 D 喺圓外面時，對角和會大過定細過 180°？',
        en: 'When D lies outside the circle, is ∠B + ∠D greater or less than 180°?',
      };
    }
  } else if (sub === 'rad') {
    mood = 'idle';
    cueId = 'lab:rad';
    targetWorld = c.P || c.O;
    title = { zh: '切線 ⊥ 半徑', en: 'Tangent ⊥ Radius' };
    hints = [
      { zh: '切線只喺唯一切點 P 接觸圓周，OP 永遠垂直切線！', en: 'A tangent meets the circle at one point P, always ⊥ radius OP!' },
      { zh: '轉動 P 去任何象限，∠OPT 依然係 90°。', en: 'Rotate P anywhere around the rim — ∠OPT stays 90°.' },
    ];
    teacherQuestion = {
      zh: '呢個直角條件喺圓外點切線風箏入面會出現幾多次？',
      en: 'How many right angles appear in a two-tangent kite from external K?',
    };
  } else if (sub === 'kite') {
    mood = 'happy';
    cueId = 'lab:kite';
    targetWorld = c.K || c.O;
    title = { zh: '切線風箏', en: 'Tangent Kite' };
    hints = [
      { zh: '由 K 引兩條切線：KA = KB，而且上下兩隻角都係 90°！', en: 'From K, KA = KB with dual 90° contact corners!' },
      { zh: '四邊形內角和 360° 減兩個 90°，即得 ∠O + ∠K = 180°。', en: 'Subtract two 90° angles from 360° to get ∠O + ∠K = 180°.' },
    ];
    teacherQuestion = {
      zh: '△OAK 同 △OBK 係咪全等三角形？用邊個全等條件？',
      en: 'Are △OAK and △OBK congruent? By which test?',
    };
  } else if (sub === 'alt') {
    if (!c.isAtLimit) {
      mood = 'point';
      cueId = 'lab:alt:limit';
      targetWorld = c.S || c.P;
      title = { zh: '割線 → 切線極限', en: 'Secant Limit Proof' };
      hints = [
        { zh: '睇住點 S 滑向 P：外角 ∠EPQ 一直等於內對角 ∠SRQ！', en: 'As S glides into P, ext. ∠EPQ stays equal to opp. ∠SRQ!' },
        { zh: '拉滿 t = 1.00，割線就重合變切線，證明交錯弓形角。', en: 'Slide t to 1.00 to turn the secant into the tangent.' },
      ];
      teacherQuestion = {
        zh: '點解 S 未重合 P 之前，外角都一定等於 ∠SRQ？',
        en: 'Before S meets P, why does ∠EPQ always equal ∠SRQ?',
      };
    } else {
      mood = 'eureka';
      cueId = 'lab:alt:tangent';
      targetWorld = c.side === 'left' ? (c.Q || c.P) : (c.R || c.P);
      title = { zh: '交錯弓形角口訣', en: 'Alt. Segment Rule' };
      hints = [
        { zh: '口訣：由切弦角「飛過條弦」搵對面弓形隻圓周角！', en: 'Jump across the chord from the tangent-chord angle to the opposite angle!' },
        { zh: '試下自由拖拉切點 P，或者切換弦 PQ / PR 兩邊練習。', en: 'Drag tangent point P freely or toggle chords PQ / PR.' },
      ];
      teacherQuestion = {
        zh: '切線同弦 PQ 夾住隻角，點解唔會等於隔離隻 ∠Q？',
        en: 'Why does the angle with chord PQ NOT equal adjacent ∠Q?',
      };
    }
  }

  if (isTour) {
    const tf = opts.tourFrame;
    const b = tf.beat;
    const mappedMood = TOUR_MOOD_MAP[tf.mascotMood || b.mascot] || mood;
    mood = mappedMood;
    if (TOUR_TRAP_BEATS.has(b.id)) trap = true;
    if (b.id === 'c1-4' && c.sameArc === false) trap = true;
    cueId = `tour:${b.id}:${mood}`;
    if (b.id === 'c2-4' && c.isConcyclic) tutorStage = 'pop-in';
    else if (trap) tutorStage = 'pop-in';
  }

  return {
    cueId,
    mood,
    trap,
    tutorStage,
    screenTarget: toScreen(targetWorld, layout),
    title,
    hints,
    teacherQuestion,
  };
}
