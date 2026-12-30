/**
 * Uni+ Circle Universe — HKDSE Curriculum Data, HKEAA Reasons, Presets, Traps, Quiz & Speedrun Generator
 * All practice items are original Uni+ HKDSE-style questions (zero fabricated past-paper years/numbers).
 */

import {
  formatAngle,
  solveCentreAngle,
  solveCyclicQuad,
  solveTangentKite,
  solveAltSegment,
} from './circleEngine.js';

export const THEOREMS_9 = [
  {
    n: 1,
    col: '#ff7a6b',
    lightCol: '#C2410C',
    zh: '圓心角兩倍',
    en: 'Angle at centre = 2× ∠ at ⊙ce',
    reasonEn: '∠ at centre twice ∠ at ⊙ce',
    reasonZh: '圓心角兩倍於圓周角',
    station: 1,
    sub: 'centre',
    patch: { aDeg: 215, bDeg: 325, cDeg: 102 },
  },
  {
    n: 2,
    col: '#6ee7ff',
    lightCol: '#0369A1',
    zh: '半圓圓周角 90°',
    en: 'Angle in a semicircle = 90°',
    reasonEn: '∠ in semi-circle',
    reasonZh: '半圓上的圓周角',
    station: 1,
    sub: 'semi',
    patch: { diamDeg: 180, cDeg: 120 },
  },
  {
    n: 3,
    col: '#8ce2b0',
    lightCol: '#047857',
    zh: '同弓圓周角',
    en: 'Angles in the same segment',
    reasonEn: '∠s in same segment',
    reasonZh: '同弓形內的圓周角',
    station: 1,
    sub: 'same',
    patch: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 52 },
  },
  {
    n: 4,
    col: '#ffb454',
    lightCol: '#B45309',
    zh: '圓內接對角 180°',
    en: 'Opp. angles of cyclic quad.',
    reasonEn: 'opp. ∠s, cyclic quad.',
    reasonZh: '圓內接四邊形對角',
    station: 2,
    sub: 'opp',
    patch: { trapOABC: false, aDeg: 148, bDeg: 222, cDeg: 322, dDeg: 52 },
  },
  {
    n: 5,
    col: '#fb923c',
    lightCol: '#C2410C',
    zh: '圓內接外角',
    en: 'Ext. angle of cyclic quad.',
    reasonEn: 'ext. ∠, cyclic quad.',
    reasonZh: '圓內接四邊形外角',
    station: 2,
    sub: 'ext',
    patch: { aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 42 },
  },
  {
    n: 6,
    col: '#c084fc',
    lightCol: '#6D28D9',
    zh: '切線 ⊥ 半徑',
    en: 'Tangent ⊥ radius',
    reasonEn: 'tangent ⊥ radius',
    reasonZh: '切線⊥半徑',
    station: 3,
    sub: 'rad',
    patch: { pDeg: 0 },
  },
  {
    n: 7,
    col: '#4ce0d2',
    lightCol: '#0F766E',
    zh: '切線風箏等長',
    en: 'Two tangents from ext. pt.',
    reasonEn: 'tangent properties',
    reasonZh: '切線性質',
    station: 3,
    sub: 'kite',
    patch: { kx: 9.435, ky: 0 },
  },
  {
    n: 8,
    col: '#f472b6',
    lightCol: '#BE185D',
    zh: '垂徑平分弦',
    en: 'Perp. from centre bisects chord',
    reasonEn: 'line from centre ⊥ chord',
    reasonZh: '圓心至弦的垂線',
    station: 0,
    sub: 'perp',
    patch: { chordA: 208, chordB: 332, offCentre: false },
  },
  {
    n: 9,
    col: '#ffd58a',
    lightCol: '#B45309',
    zh: '交錯弓形角',
    en: 'Angle in alternate segment',
    reasonEn: '∠ in alt. segment',
    reasonZh: '交錯弓形的圓周角',
    station: 3,
    sub: 'alt',
    patch: { pDeg: 270, qDeg: 38, rDeg: 148, side: 'right', limitT: 1 },
  },
];

export const PRESETS_P1_P8 = [
  {
    id: 'P1',
    tag: 'P1 Baseline',
    title: { zh: '經典圓心角 2:1 (110° vs 55°)', en: 'Baseline Centre Angle (110° vs 55°)' },
    desc: { zh: '拖動 C 點睇實箭頭型與重疊型點樣鎖死 2:1', en: 'Drag C to see arrow & overlap cases lock 2:1' },
    station: 1,
    sub: 'centre',
    patch: { aDeg: 215, bDeg: 325, cDeg: 102 },
  },
  {
    id: 'P2',
    tag: 'P2 Contrast',
    title: { zh: '反角圓心角 > 180° (250° vs 125°)', en: 'Reflex Centre Angle > 180°' },
    desc: { zh: '將 C 拉入劣弧，睇清係反角先等於 2 × 圓周角', en: 'Move C into the minor arc to reveal the reflex angle' },
    station: 1,
    sub: 'centre',
    patch: { aDeg: 215, bDeg: 325, cDeg: 270 },
  },
  {
    id: 'P3',
    tag: 'P3 Misconception',
    title: { zh: 'OABC 假圓內接拆伏！', en: 'Fake Cyclic Quad OABC Trap' },
    desc: { zh: 'O 係圓心唔喺圓周，∠O + ∠B = 210° ≠ 180°', en: 'O is the centre, not on the circle: sum ≠ 180°' },
    station: 2,
    sub: 'opp',
    patch: { trapOABC: true, aDeg: 205, bDeg: 75, cDeg: 345 },
  },
  {
    id: 'P4',
    tag: 'P4 Boundary',
    title: { zh: '半圓 90°（端點 A, B 除外）', en: 'Semicircle 90° Boundary' },
    desc: { zh: '直徑 AB 上任何 C 點都鎖死直角 90°', en: 'Every C on the semicircle locks ∠ACB = 90°' },
    station: 1,
    sub: 'semi',
    patch: { diamDeg: 180, cDeg: 120 },
  },
  {
    id: 'P5',
    tag: 'P5 Reverse',
    title: { zh: '四點共圓判別實驗', en: 'Concyclic Converse Lab' },
    desc: { zh: '自由拖動 D 貼近圓周，對角互補即浮現發光圓', en: 'Drag D onto the circle until opposite angles sum to 180°' },
    station: 2,
    sub: 'concyclic',
    patch: { aDeg: 148, bDeg: 224, cDeg: 326, dx: 4.5, dy: 4.9 },
  },
  {
    id: 'P6',
    tag: 'P6 Exam App',
    title: { zh: '切線風箏 KA = KB', en: 'Tangent Kite KA = KB' },
    desc: { zh: '雙切線等長＋雙直角＋∠O + ∠K = 180°', en: 'Equal tangents, dual 90° corners, ∠O + ∠K = 180°' },
    station: 3,
    sub: 'kite',
    patch: { kx: 9.435, ky: 0 },
  },
  {
    id: 'P7',
    tag: 'P7 Limit Proof',
    title: { zh: '交錯弓形極限證明 (割線 → 切線)', en: 'Alt-Segment Limit Proof' },
    desc: { zh: '將割線端點 S 滑向切點 P，親眼證 ∠EPQ = ∠PRQ', en: 'Slide S into P to watch secant become tangent cleanly' },
    station: 3,
    sub: 'alt',
    patch: { pDeg: 270, qDeg: 38, rDeg: 148, side: 'right', limitT: 0.25 },
  },
  {
    id: 'P8',
    tag: 'P8 Overview',
    title: { zh: '等弦等距 & 垂徑反例', en: 'Equal Chords Equidistant' },
    desc: { zh: '鎖定等弦比較 d₁ = d₂，再解鎖拉長 chord 睇距離縮短', en: 'Compare d₁ and d₂ when chords match vs differ' },
    station: 0,
    sub: 'equal',
    patch: { chordA: 205, chordB: 305, chordC: 35, spanDeg: 100, lockEqual: true },
  },
];

export const STATION_NOTES = [
  {
    station: 0,
    title: { zh: '站 1｜弦與圓心', en: 'Station 1 | Chords & Centre' },
    summary: {
      zh: '圓心垂直於弦必平分弦（可配畢氏定理 r² = d² + (AB/2)² 計長度）。切記：一定要同時滿足「過圓心」同「垂直」；反過來，任意兩條唔平行嘅弦（唔使一樣長！），佢哋嘅垂直平分線交點永遠就係圓心 O。',
      en: 'A perpendicular from the centre to a chord bisects it (pair with Pythagoras r² = d² + (AB/2)²). Both "from centre" and "perpendicular" are strictly required; conversely, the perpendicular bisectors of any two non-parallel chords (equal length NOT needed!) always intersect at centre O.',
    },
    bullets: {
      zh: [
        '垂徑三選二：過圓心、⊥ 弦、平分弦，知其中兩個即可推第三個。',
        '反例開關：點 P 偏離圓心時，AF ≠ FB，唔可以寫平分弦。',
        '等弦等距：同圓／等圓內，弦愈接近圓心愈長，最大弦就係直徑。',
        '兩弦定圓心（銜接圓方程）：唔使等長！只要兩條弦唔平行，聯立兩條垂直平分線即可求出圓心 O（常見於三點 P, Q, R 定圓長題）。',
      ],
      en: [
        'Two-of-three rule: through centre, perpendicular to chord, and bisecting chord.',
        'Counterexample toggle: if P moves off O, AF ≠ FB so bisection fails.',
        'Equal chords are equidistant from O; closer chords are strictly longer (diameter is max).',
        'Two perp. bisectors locate O (Circle Eq. bridge): equal length is NOT required — for any 3 non-collinear points P, Q, R, solve the perp. bisectors of PQ and PR simultaneously.',
      ],
    },
  },
  {
    station: 1,
    title: { zh: '站 2｜圓心角・半圓・同弓', en: 'Station 2 | Centre, Semicircle & Same Segment' },
    summary: {
      zh: '圓心角同圓周角必須「對應同一條弧 AB」。當 C 點拖入劣弧時，對應嘅圓心角係超過 180° 嘅反角（Reflex angle）！',
      en: 'The angle at centre and angle at circumference must subtend the SAME arc AB. When C sits on the minor arc, the central angle is a reflex angle (> 180°).',
    },
    bullets: {
      zh: [
        '箭頭型、重疊邊型、反角型都符合「圓心角 = 2 × 圓周角」。',
        '半圓圓周角 = 90° 只適用喺 C ≠ A、B（直徑兩端點無三角形）。',
        '同弓圓周角必須位於弦 AB 同一側；一旦跨過去另一側就變對角互補 180°。',
      ],
      en: [
        'Arrow, overlap, and reflex shapes all obey ∠ at centre = 2 × ∠ at circumference.',
        'Angle in a semicircle is 90° strictly for C distinct from endpoints A and B.',
        'Equal angles require C and D on the same arc; opposite arcs sum to 180° instead.',
      ],
    },
  },
  {
    station: 2,
    title: { zh: '站 3｜圓內接四邊形與四點共圓', en: 'Station 3 | Cyclic Quad & Concyclic Lab' },
    summary: {
      zh: '只有四個頂點全部踩喺圓周上，先可用對角互補 180° 同外角 = 內對角。證明四點共圓必須引用逆定理（converse）。',
      en: 'All four vertices MUST lie on the circle before citing opp. ∠s = 180° or ext. ∠ = int. opp. ∠. To prove concyclicity, cite the converse reason explicitly.',
    },
    bullets: {
      zh: [
        '頭號陷阱：OABC（O 係圓心）唔係圓內接四邊形！∠B = 70° 時 ∠AOC = 140°。',
        '外角 = 內對角：必須先延伸一條邊至直線上先成外角。',
        '四點共圓三招：① 對角互補 180° ② 外角 = 內對角 ③ 同側兩角相等。',
      ],
      en: [
        'Top trap: OABC (with O as centre) is NOT cyclic! If ∠B = 70°, ∠AOC = 140°.',
        'Exterior angle equals interior opposite angle only when a side is extended straight.',
        'Concyclic tests: opp. ∠s sum to 180°, ext. ∠ = int. opp. ∠, or same-side ∠s equal.',
      ],
    },
  },
  {
    station: 3,
    title: { zh: '站 4｜切線與交錯弓形角', en: 'Station 4 | Tangents & Alternate Segment' },
    summary: {
      zh: '切線同過切點嘅半徑永遠成 90°。由圓外點 K 引兩條切線，形成對稱風箏圖形（KA = KB、∠O + ∠K = 180°）。交錯弓形角就係割線變切線嘅極限情況！',
      en: 'A tangent is perpendicular to the radius at contact. Two tangents from K form a symmetric kite (KA = KB, ∠O + ∠K = 180°). Alternate segment theorem is the limit as a secant turns tangent.',
    },
    bullets: {
      zh: [
        '認切線風箏：OA = OB、∠OAK = ∠OBK = 90°、KA = KB、OK 平分 ∠AOB 同 ∠AKB。',
        '交錯弓形角三步認：搵切點 → 搵夾住嘅弦 → 睇弦對面弓形嘅圓周角。',
        '極限動畫證明：由圓內接四邊形外角 ∠EPQ = ∠SRQ 連續滑去 t = 1，直接變出切弦角！',
      ],
      en: [
        'Tangent kite: OA = OB, ∠OAK = ∠OBK = 90°, KA = KB, and OK bisects ∠AOB & ∠AKB.',
        'Alt-segment 3-step scan: spot contact point → trace the chord → read opposite inscribed ∠.',
        'Limit proof: cyclic quad ext. ∠EPQ = ∠SRQ glides continuously into tangent-chord equality at t = 1.',
      ],
    },
  },
];

export const TRAP_CARDS = [
  {
    id: 'trap_oabc',
    title: { zh: '伏位 1｜假圓內接四邊形 OABC', en: 'Trap 1 | Fake Cyclic Quad OABC' },
    why: {
      zh: '學生見到 4 隻角就寫 ∠O + ∠B = 180°（opp. ∠s, cyclic quad.）。但圓心 O 根本唔喺圓周上面！',
      en: 'Students blindly write ∠O + ∠B = 180° for OABC, forgetting that centre O is NOT on the circumference.',
    },
    fix: {
      zh: '先數 4 個頂點係咪全在圓周。OABC 應該用「圓心角兩倍於圓周角」求 ∠AOC = 2∠B。',
      en: 'Check all 4 vertices lie on the circle first. For OABC use ∠ at centre twice ∠ at ⊙ce.',
    },
    jump: { station: 2, sub: 'opp', patch: { trapOABC: true, aDeg: 205, bDeg: 75, cDeg: 345 } },
  },
  {
    id: 'trap_reflex',
    title: { zh: '伏位 2｜反角圓心角撈錯咗', en: 'Trap 2 | Ignoring Reflex Central Angle' },
    why: {
      zh: '當 C 點喺劣弧上面（∠ACB > 90°），對應嘅圓心角唔係細嗰隻，而係外圍 > 180° 嘅反角！',
      en: 'When C lies on the minor arc (∠ACB > 90°), it corresponds to the REFLEX angle at O (> 180°).',
    },
    fix: {
      zh: '先塗亮所對嘅弧 AB，確認邊隻圓心角面向同一條弧；需要時用 360° − 細角。',
      en: 'Trace the subtended arc AB first; compute reflex ∠AOB = 360° − acute/obtuse ∠AOB.',
    },
    jump: { station: 1, sub: 'centre', patch: { aDeg: 215, bDeg: 325, cDeg: 270 } },
  },
  {
    id: 'trap_perp',
    title: { zh: '伏位 3｜穿過圓心就當平分弦', en: 'Trap 3 | Line Through O Without ⊥' },
    why: {
      zh: '條線就算過圓心或者垂直弦，只要唔齊「過圓心＋垂直」兩個條件，就唔會平分條弦。',
      en: 'Passing through O alone (without ⊥) or being ⊥ alone (without passing through O) never bisects the chord.',
    },
    fix: {
      zh: '喺站 1 開「故意偏離圓心」開關，一眼記住 AF ≠ FB！',
      en: 'Toggle "Shift Off-Centre" in Station 1 to verify AF ≠ FB visually.',
    },
    jump: { station: 0, sub: 'perp', patch: { chordA: 208, chordB: 332, offCentre: true, refX: 2.0, refY: 0.6 } },
  },
  {
    id: 'trap_alt',
    title: { zh: '伏位 4｜交錯弓形睇錯同一邊角', en: 'Trap 4 | Wrong Side of Alt. Segment' },
    why: {
      zh: '好多考生將切線同弦 PQ 嘅夾角，誤當成夾角隔離嗰隻圓周角 ∠PQR 而唔係對面隻 ∠PRQ。',
      en: 'Many candidates equate the tangent-chord angle to the adjacent angle ∠PQR instead of opposite ∠PRQ.',
    },
    fix: {
      zh: '喺站 4 切換左右側高亮，記住「切弦夾住條弦，飛過條弦去對面隻角」！',
      en: 'Toggle Left/Right highlight in Station 4: always jump ACROSS the chord to the opposite angle.',
    },
    jump: { station: 3, sub: 'alt', patch: { pDeg: 270, qDeg: 38, rDeg: 148, side: 'right', limitT: 1 } },
  },
  {
    id: 'trap_converse',
    title: { zh: '伏位 5｜未證四點共圓就引用外角', en: 'Trap 5 | Citing Cyclic Reason Prematurely' },
    why: {
      zh: 'Paper 1 證明題未寫「A、B、C、D 四點共圓 (concyclic)」就直接寫 ext. ∠, cyclic quad. 會失步驟分。',
      en: 'In Paper 1 proofs, writing ext. ∠, cyclic quad. before proving the 4 points are concyclic loses method marks.',
    },
    fix: {
      zh: '先證其中一個判別條件（例如 opp. ∠s supp.），寫明 concyclic，再引性質。',
      en: 'Establish a converse condition first (e.g. opp. ∠s supp.), state concyclic, then apply cyclic properties.',
    },
    jump: { station: 2, sub: 'concyclic', patch: { aDeg: 148, bDeg: 224, cDeg: 326, dx: 3.35, dy: 3.7 } },
  },
  {
    id: 'trap_bisect_len',
    title: { zh: '伏位 6｜以為等弦先搵到圓心', en: 'Trap 6 | Thinking Chords Must Be Equal' },
    why: {
      zh: '學生常將「等弦等距」同「弦的垂直平分線」撈亂，誤以為兩條弦要一樣長，中垂線先會交喺圓心 O；另一盲點係揀咗兩條平行弦，結果兩線重疊搵唔到唯一點。',
      en: 'Students confuse equal chords with perp. bisectors, wrongly assuming AB = CD is required for their bisectors to meet at O — or pick parallel chords whose bisectors coincide.',
    },
    fix: {
      zh: '3 步解圓方程求圓心：① 揀兩條唔平行嘅弦（唔使等長！）PQ, PR ② 寫兩條中垂線方程 ③ 聯立求解交點即圓心 O。',
      en: '3-step Circle Eq. method: (1) pick two non-parallel chords PQ, PR (unequal length is fine!), (2) write both perp. bisectors, (3) solve simultaneously for centre O.',
    },
    jump: { station: 0, sub: 'bisect', patch: { threePtMode: true, hideCentre: false, showChord1: true, showChord2: true, showBisect1: true, showBisect2: true, chordA: 142, chordB: 208, chordD: 48 } },
  },
];

export const GLOSSARY_TERMS = [
  { zh: '弦', en: 'Chord', desc: { zh: '連接圓周上兩點的線段', en: 'Line segment joining two points on a circle' } },
  { zh: '弦的垂直平分線', en: '⊥ bisector of chord passes through centre', desc: { zh: '任意兩條唔平行嘅弦（唔使等長），垂直平分線交點必為圓心 O', en: 'The perp. bisectors of any two non-parallel chords (need not be equal) intersect at centre O' } },
  { zh: '圓心角兩倍於圓周角', en: '∠ at centre twice ∠ at ⊙ce', desc: { zh: '對應同一段弧時圓心角為圓周角兩倍', en: 'Central angle is twice inscribed angle on same arc' } },
  { zh: '半圓上的圓周角', en: '∠ in semi-circle', desc: { zh: '直徑所對之圓周角必為 90°（端點除外）', en: 'Angle subtended by a diameter equals 90° (endpoints excluded)' } },
  { zh: '同弓形內的圓周角', en: '∠s in same segment', desc: { zh: '同一條弦同側的圓周角相等', en: 'Inscribed angles on the same side of a chord are equal' } },
  { zh: '圓內接四邊形對角', en: 'opp. ∠s, cyclic quad.', desc: { zh: '四頂點在圓周上時對角相加為 180°', en: 'Opposite angles of a cyclic quadrilateral sum to 180°' } },
  { zh: '圓內接四邊形外角', en: 'ext. ∠, cyclic quad.', desc: { zh: '延伸一邊所得外角等於內對角', en: 'Exterior angle equals interior opposite angle' } },
  { zh: '四點共圓', en: 'Concyclic', desc: { zh: '四點同時位於同一個圓周之上', en: 'Four points lying on the same circle' } },
  { zh: '切線', en: 'Tangent', desc: { zh: '與圓周只相交於一點（切點）的直線', en: 'Line touching a circle at exactly one point' } },
  { zh: '切線⊥半徑', en: 'tangent ⊥ radius', desc: { zh: '過切點的半徑必垂直於該切線', en: 'Radius drawn to point of contact is perpendicular to tangent' } },
  { zh: '切線性質', en: 'tangent properties', desc: { zh: '圓外一點引兩條切線，長度相等且角度對稱', en: 'Two tangents from an external point are equal in length' } },
  { zh: '圓心至弦的垂線', en: 'line from centre ⊥ chord', desc: { zh: '由圓心向弦作垂線必平分該弦', en: 'Perpendicular from centre to chord bisects the chord' } },
  { zh: '交錯弓形的圓周角', en: '∠ in alt. segment', desc: { zh: '切線與弦夾角等於對面弓形的圓周角', en: 'Angle between tangent and chord equals opposite inscribed angle' } },
];

export const QUIZ_MC = [
  {
    id: 'MC01',
    station: 0,
    sub: 'perp',
    patch: { chordA: 210, chordB: 330, offCentre: false },
    prompt: {
      zh: '圓半徑為 5 cm，弦 AB 長 8 cm。由圓心 O 作垂線 OM ⊥ AB，求 OM 長度。',
      en: 'A circle has radius 5 cm and chord AB = 8 cm. If OM ⊥ AB from centre O, find OM.',
    },
    options: ['2 cm', '3 cm', '4 cm', '5 cm'],
    answer: 1,
    reason: 'line from centre ⊥ chord',
    explain: {
      zh: 'AM = MB = 8 ÷ 2 = 4 cm，再用畢氏定理 OM = √(5² − 4²) = 3 cm。',
      en: 'AM = MB = 4 cm by perp. bisector. By Pythagoras, OM = √(5² − 4²) = 3 cm.',
    },
  },
  {
    id: 'MC02',
    station: 0,
    sub: 'equal',
    patch: { chordA: 205, chordB: 305, chordC: 35, spanDeg: 145, lockEqual: false },
    prompt: {
      zh: '同圓內弦 AB 距圓心 3 cm、弦 CD 距圓心 2 cm，邊條弦較長？',
      en: 'In the same circle, chord AB is 3 cm from O and chord CD is 2 cm from O. Which chord is longer?',
    },
    options: ['AB', 'CD', '兩者相等', '無法比較'],
    answer: 1,
    reason: 'chords closer to centre are longer',
    explain: {
      zh: '弦愈近圓心愈長，因為 (L/2)² = r² − d²，d 愈細 L 愈大，所以 CD > AB。',
      en: 'Since (L/2)² = r² − d², a smaller distance d from O gives a longer chord: CD > AB.',
    },
  },
  {
    id: 'MC03',
    station: 0,
    sub: 'perp',
    patch: { chordA: 208, chordB: 332, offCentre: true, refX: 2.0, refY: 0.6 },
    prompt: {
      zh: '已知點 P 喺圓內但唔係圓心 O，PF ⊥ AB。AF = FB 係咪必然成立？',
      en: 'Point P is inside a circle (P ≠ O) and PF ⊥ AB. Must AF = FB?',
    },
    options: ['必然成立', '唔一定成立', '只有 AB 為直徑', '只有 ∠AOB = 90°'],
    answer: 1,
    reason: 'line from centre ⊥ chord',
    explain: {
      zh: '垂徑定理必須同時「過圓心」同「垂直」。P 唔喺圓心上，所以通常 AF ≠ FB（除非 P 剛巧落喺 AB 垂直平分線上）。',
      en: 'Bisection requires passing through O AND perpendicularity. For arbitrary P ≠ O, AF ≠ FB in general.',
    },
  },
  {
    id: 'MC04',
    station: 1,
    sub: 'centre',
    patch: { aDeg: 215, bDeg: 325, cDeg: 102 },
    prompt: {
      zh: 'A、B、C 在圓周上，O 為圓心。若劣弧 AB 所對 ∠AOB = 110°，求優弧上 ∠ACB。',
      en: 'A, B, C lie on a circle with centre O. If ∠AOB = 110° on minor arc AB, find ∠ACB on the major arc.',
    },
    options: ['55°', '70°', '110°', '220°'],
    answer: 0,
    reason: '∠ at centre twice ∠ at ⊙ce',
    explain: {
      zh: '∠ACB = 110° ÷ 2 = 55°（∠ at centre twice ∠ at ⊙ce）。',
      en: '∠ACB = 110° / 2 = 55° (∠ at centre twice ∠ at ⊙ce).',
    },
  },
  {
    id: 'MC05',
    station: 1,
    sub: 'centre',
    patch: { aDeg: 215, bDeg: 325, cDeg: 270 },
    prompt: {
      zh: 'C 落喺劣弧 AB 上，若 ∠ACB = 125°，求對應優弧嘅反角 ∠AOB。',
      en: 'C lies on minor arc AB with ∠ACB = 125°. Find the reflex angle ∠AOB.',
    },
    options: ['110°', '125°', '250°', '235°'],
    answer: 2,
    reason: '∠ at centre twice ∠ at ⊙ce',
    explain: {
      zh: 'C 對應優弧 AB，所以反角 ∠AOB = 2 × 125° = 250°（而內角 ∠AOB 先係 360° − 250° = 110°）。',
      en: 'Reflex ∠AOB subtends the same major arc as C: reflex ∠AOB = 2 × 125° = 250°.',
    },
  },
  {
    id: 'MC06',
    station: 1,
    sub: 'semi',
    patch: { diamDeg: 180, cDeg: 120 },
    prompt: {
      zh: 'AB 為直徑，C 在圓周上（C ≠ A、B），且 ∠CAB = 34°。求 ∠ABC。',
      en: 'AB is a diameter, C is on the circle (C ≠ A, B), and ∠CAB = 34°. Find ∠ABC.',
    },
    options: ['34°', '46°', '56°', '68°'],
    answer: 2,
    reason: '∠ in semi-circle',
    explain: {
      zh: '∠ACB = 90°（∠ in semi-circle），所以 ∠ABC = 180° − 90° − 34° = 56°。',
      en: '∠ACB = 90° (∠ in semi-circle), hence ∠ABC = 90° − 34° = 56°.',
    },
  },
  {
    id: 'MC07',
    station: 1,
    sub: 'same',
    patch: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 52 },
    prompt: {
      zh: 'C 同 D 喺弦 AB 同一側嘅圓周上，若 ∠ACB = 52°，求 ∠ADB。',
      en: 'C and D lie on the same side of chord AB on the circle. If ∠ACB = 52°, find ∠ADB.',
    },
    options: ['26°', '52°', '104°', '128°'],
    answer: 1,
    reason: '∠s in same segment',
    explain: {
      zh: '同弓形內的圓周角相等，因此 ∠ADB = ∠ACB = 52°。',
      en: 'Angles in the same segment are equal: ∠ADB = ∠ACB = 52°.',
    },
  },
  {
    id: 'MC08',
    station: 1,
    sub: 'same',
    patch: { aDeg: 218, bDeg: 322, cDeg: 128, dDeg: 270 },
    prompt: {
      zh: '今次 C 同 D 喺弦 AB 「相反兩側」 嘅圓周上，若 ∠ACB = 52°，求 ∠ADB。',
      en: 'Now C and D lie on OPPOSITE sides of chord AB. If ∠ACB = 52°, find ∠ADB.',
    },
    options: ['52°', '104°', '128°', '138°'],
    answer: 2,
    reason: 'opp. ∠s, cyclic quad.',
    explain: {
      zh: '唔係同弓形！A、C、B、D 組成圓內接四邊形，對角互補：∠ADB = 180° − 52° = 128°。',
      en: 'Opposite arcs form a cyclic quad ACBD, so ∠ADB = 180° − 52° = 128°.',
    },
  },
  {
    id: 'MC09',
    station: 2,
    sub: 'opp',
    patch: { trapOABC: false, aDeg: 148, bDeg: 222, cDeg: 322, dDeg: 52 },
    prompt: {
      zh: 'ABCD 為圓內接四邊形，若 ∠A = 95°，求對角 ∠C。',
      en: 'ABCD is a cyclic quadrilateral. If ∠A = 95°, find opposite angle ∠C.',
    },
    options: ['85°', '90°', '95°', '190°'],
    answer: 0,
    reason: 'opp. ∠s, cyclic quad.',
    explain: {
      zh: '∠A + ∠C = 180°（opp. ∠s, cyclic quad.），所以 ∠C = 85°。',
      en: '∠C = 180° − 95° = 85° (opp. ∠s, cyclic quad.).',
    },
  },
  {
    id: 'MC10',
    station: 2,
    sub: 'opp',
    patch: { trapOABC: true, aDeg: 205, bDeg: 75, cDeg: 345 },
    prompt: {
      zh: '🔥【伏位王】O 為圓心，A、B、C 在圓周上，∠ABC = 70°。求內角 ∠AOC。',
      en: '🔥 [Trap] O is the centre and A, B, C lie on the circle with ∠ABC = 70°. Find interior ∠AOC.',
    },
    options: ['70°', '110°', '140°', '220°'],
    answer: 2,
    reason: '∠ at centre twice ∠ at ⊙ce',
    explain: {
      zh: '千祈唔好用 180° − 70° = 110°！O 唔喺圓周，應該係 ∠AOC = 2 × 70° = 140°。',
      en: 'Do NOT use 180° − 70° = 110°! O is not on the circle: ∠AOC = 2 × 70° = 140°.',
    },
  },
  {
    id: 'MC11',
    station: 2,
    sub: 'ext',
    patch: { aDeg: 132, bDeg: 220, cDeg: 324, dDeg: 42 },
    prompt: {
      zh: '圓內接四邊形 ABCD，邊 BC 延長至 E。若 ∠BAD = 84°，求外角 ∠DCE。',
      en: 'In cyclic quad ABCD, BC is extended to E. If ∠BAD = 84°, find exterior ∠DCE.',
    },
    options: ['42°', '84°', '96°', '104°'],
    answer: 1,
    reason: 'ext. ∠, cyclic quad.',
    explain: {
      zh: '外角等於內對角（ext. ∠, cyclic quad.），所以 ∠DCE = ∠BAD = 84°。',
      en: 'Exterior angle equals interior opposite angle: ∠DCE = ∠BAD = 84°.',
    },
  },
  {
    id: 'MC12',
    station: 2,
    sub: 'concyclic',
    patch: { aDeg: 148, bDeg: 224, cDeg: 326, dx: 4.5, dy: 4.9 },
    prompt: {
      zh: '四邊形 ABCD 中，∠B = 80°、∠D = 96°。A、B、C、D 係咪四點共圓？',
      en: 'In quadrilateral ABCD, ∠B = 80° and ∠D = 96°. Are A, B, C, D concyclic?',
    },
    options: ['係，對角相近', '唔係（80°+96°=176°≠180°）', '要知半徑先答到', '必然共圓'],
    answer: 1,
    reason: 'opp. ∠s supp. (converse)',
    explain: {
      zh: '80° + 96° = 176° ≠ 180°，唔符合「對角互補」，所以四點唔共圓（D 喺外接圓之外）。',
      en: '80° + 96° = 176° ≠ 180°, so the points are NOT concyclic (D lies outside the circle).',
    },
  },
  {
    id: 'MC13',
    station: 3,
    sub: 'rad',
    patch: { pDeg: 0 },
    prompt: {
      zh: 'PT 為圓於 P 點的切線，半徑 OP = 6，OT = 10。求切線段 PT 長度。',
      en: 'PT is tangent at P with radius OP = 6 and OT = 10. Find length PT.',
    },
    options: ['4', '6', '8', '√136'],
    answer: 2,
    reason: 'tangent ⊥ radius',
    explain: {
      zh: '∠OPT = 90°（tangent ⊥ radius），故 PT = √(10² − 6²) = 8。',
      en: '∠OPT = 90° (tangent ⊥ radius), so PT = √(10² − 6²) = 8.',
    },
  },
  {
    id: 'MC14',
    station: 3,
    sub: 'kite',
    patch: { kx: 9.435, ky: 0 },
    prompt: {
      zh: 'KA、KB 為圓外點 K 引出的兩條切線（A、B 為切點）。若 ∠AOB = 130°，求 ∠AKB。',
      en: 'KA and KB are tangents from external point K. If ∠AOB = 130°, find ∠AKB.',
    },
    options: ['50°', '65°', '115°', '130°'],
    answer: 0,
    reason: 'tangent properties',
    explain: {
      zh: '∠OAK = ∠OBK = 90°，四邊形內角和 360°，故 ∠AKB = 180° − 130° = 50°。',
      en: 'Since ∠OAK = ∠OBK = 90°, ∠O + ∠K = 180°, giving ∠AKB = 50°.',
    },
  },
  {
    id: 'MC15',
    station: 3,
    sub: 'alt',
    patch: { pDeg: 270, qDeg: 38, rDeg: 148, side: 'right', limitT: 1 },
    prompt: {
      zh: '直線為圓於 P 點的切線，右切弦角 ∠T_R PQ = 64°。求對面弓形的 ∠PRQ。',
      en: 'Tangent at P makes ∠T_R PQ = 64° with chord PQ. Find ∠PRQ in the alternate segment.',
    },
    options: ['26°', '32°', '64°', '116°'],
    answer: 2,
    reason: '∠ in alt. segment',
    explain: {
      zh: '由交錯弓形角定理（∠ in alt. segment），∠PRQ = 64°。',
      en: 'By ∠ in alt. segment, ∠PRQ equals the tangent-chord angle 64°.',
    },
  },
  {
    id: 'MC16',
    station: 3,
    sub: 'alt',
    patch: { pDeg: 270, qDeg: 38, rDeg: 148, side: 'left', limitT: 1 },
    prompt: {
      zh: '延續上題：若 ∠PRQ = 64° 且 ∠RPQ = 55°，求左切弦角 ∠T_L PR。',
      en: 'Continuing above: if ∠PRQ = 64° and ∠RPQ = 55°, find the left tangent-chord angle ∠T_L PR.',
    },
    options: ['55°', '61°', '64°', '119°'],
    answer: 1,
    reason: '∠ in alt. segment',
    explain: {
      zh: '先用 △PQR 內角和：∠PQR = 180° − 64° − 55° = 61°，再由 ∠ in alt. segment 得 ∠T_L PR = 61°。',
      en: 'In △PQR, ∠PQR = 180° − 64° − 55° = 61°. By ∠ in alt. segment, ∠T_L PR = 61°.',
    },
  },
  {
    id: 'MC17',
    station: 0,
    sub: 'bisect',
    patch: { threePtMode: false, hideCentre: false, showChord1: true, showChord2: true, showBisect1: true, showBisect2: true, chordA: 142, chordB: 208, chordC: 290, chordD: 48 },
    prompt: {
      zh: '同一個圓入面有兩條唔平行嘅弦，長度分別為 6 cm 同 10 cm（唔等長）。佢哋兩條垂直平分線嘅交點喺邊度？',
      en: 'Two non-parallel chords of lengths 6 cm and 10 cm lie in the same circle (unequal lengths). Where do their perpendicular bisectors intersect?',
    },
    options: ['較長弦的中點', '較短弦的中點', '圓心 O', '無法確定（要等長先得）'],
    answer: 2,
    reason: '⊥ bisector of chord passes through centre',
    explain: {
      zh: '任意一條弦（唔理長度）嘅垂直平分線都必過圓心 O。只要兩條弦唔平行，交點一定鎖死圓心 O，完全唔使等長！',
      en: 'The perpendicular bisector of ANY chord passes through centre O regardless of chord length. As long as the two chords are non-parallel, they intersect at O.',
    },
  },
  {
    id: 'MC18',
    station: 0,
    sub: 'bisect',
    patch: { threePtMode: true, hideCentre: false, showChord1: true, showChord2: true, showBisect1: true, showBisect2: true, chordA: 142, chordB: 208, chordD: 48 },
    prompt: {
      zh: '【原創圓方程題】已知圓 C 通過 P(0, 6)、Q(6, 6) 及 R(8, 2)。求弦 PQ 及 QR 垂直平分線的交點（即圓 C 圓心）。',
      en: '[Original Circle Eq.] Circle C passes through P(0, 6), Q(6, 6) and R(8, 2). Find the intersection of the perp. bisectors of PQ and QR (the centre of C).',
    },
    options: ['(3, 2)', '(3, 4)', '(4, 2)', '(4, 3)'],
    answer: 0,
    reason: '⊥ bisector of chord passes through centre',
    explain: {
      zh: 'PQ 為水平線，中點 (3, 6)，中垂線係 x = 3；QR 中點 (7, 4)、斜率 −2，中垂線斜率 1/2 ⇒ x − 2y + 1 = 0。聯立得 x = 3, y = 2，即圓心 (3, 2)，半徑 r = 5。',
      en: 'PQ is horizontal with midpoint (3, 6) ⇒ perp. bisector x = 3. QR has midpoint (7, 4) and slope −2 ⇒ perp. slope 1/2 ⇒ x − 2y + 1 = 0. Solving simultaneously yields centre (3, 2) with r = 5.',
    },
  },
];

export const QUIZ_LQ = [
  {
    id: 'LQ01',
    station: 2,
    sub: 'opp',
    patch: { trapOABC: true, aDeg: 205, bDeg: 75, cDeg: 345 },
    marks: '4 marks',
    title: { zh: '長題 1｜拆解 OABC 假圓內接四邊形', en: 'LQ 1 | Dissecting the OABC Trap' },
    prompt: {
      zh: '圓心 O 位於 △ABC 內，A、B、C 在圓周上，且 ∠ABC = 70°。求 (a) 內角 ∠AOC；(b) 反角 ∠AOC；(c) ∠BAO + ∠BCO。',
      en: 'Centre O lies inside △ABC with A, B, C on the circle and ∠ABC = 70°. Find (a) interior ∠AOC, (b) reflex ∠AOC, and (c) ∠BAO + ∠BCO.',
    },
    steps: {
      zh: [
        '(a) ∠AOC = 2∠ABC = 2(70°) = 140°   [1M+1A | ∠ at centre twice ∠ at ⊙ce]',
        '(b) 反角 ∠AOC = 360° − 140° = 220°   [1A | ∠s at a pt.]',
        '(c) 由於 OABC 內角和 360°，∠BAO + ∠BCO = 360° − 70° − 220° = 70°   [1A | ∠ sum of polygon]（留意並無引用圓內接！）',
      ],
      en: [
        '(a) ∠AOC = 2∠ABC = 2(70°) = 140°   [1M+1A | ∠ at centre twice ∠ at ⊙ce]',
        '(b) Reflex ∠AOC = 360° − 140° = 220°   [1A | ∠s at a pt.]',
        '(c) In non-cyclic quad OABC, ∠BAO + ∠BCO = 360° − 70° − 220° = 70°   [1A | ∠ sum of polygon]',
      ],
    },
  },
  {
    id: 'LQ02',
    station: 3,
    sub: 'kite',
    patch: { kx: 9.435, ky: 0 },
    marks: '4 marks',
    title: { zh: '長題 2｜切線風箏全等與互補證明', en: 'LQ 2 | Tangent Kite Proof' },
    prompt: {
      zh: '由圓外一點 K 引兩條切線 KA、KB 切圓 O 於 A、B。證明 (a) KA = KB；(b) ∠AOB + ∠AKB = 180°。',
      en: 'Tangents KA and KB from external point K touch circle O at A and B. Prove (a) KA = KB and (b) ∠AOB + ∠AKB = 180°.',
    },
    steps: {
      zh: [
        '(a) ∠OAK = ∠OBK = 90°   [1M | tangent ⊥ radius]',
        '    OA = OB（半徑），OK = OK（公共邊）⇒ △OAK ≅ △OBK (RHS)，故 KA = KB   [1A | corr. sides, ≅ △s]',
        '(b) 四邊形 OAKB 內角和 = 360°   [1M | ∠ sum of polygon]',
        '    ∠AOB + ∠AKB = 360° − 90° − 90° = 180°   [1A]',
      ],
      en: [
        '(a) ∠OAK = ∠OBK = 90°   [1M | tangent ⊥ radius]',
        '    OA = OB (radii) & OK = OK (common) ⇒ △OAK ≅ △OBK (RHS), so KA = KB   [1A]',
        '(b) ∠ sum of quad OAKB = 360°   [1M | ∠ sum of polygon]',
        '    ∠AOB + ∠AKB = 360° − 90° − 90° = 180°   [1A]',
      ],
    },
  },
  {
    id: 'LQ03',
    station: 3,
    sub: 'alt',
    patch: { pDeg: 270, qDeg: 38, rDeg: 148, side: 'right', limitT: 0.45 },
    marks: '4 marks',
    title: { zh: '長題 3｜由割線極限證明交錯弓形角', en: 'LQ 3 | Secant-to-Tangent Limit Derivation' },
    prompt: {
      zh: '解釋為何圓於 P 的切線 T_R 與弦 PQ 夾角 ∠T_R PQ 恆等於對面弓形的圓周角 ∠PRQ（提示：在弧 RP 上取一點 S 組成圓內接四邊形 SPQR）。',
      en: 'Explain why ∠T_R PQ between tangent at P and chord PQ equals ∠PRQ in the alternate segment (hint: take S on arc RP to form cyclic quad SPQR).',
    },
    steps: {
      zh: [
        '將 SP 延長至 E，形成圓內接四邊形 SPQR 之外角 ∠EPQ   [1M]',
        '∠EPQ = ∠SRQ   [1M | ext. ∠, cyclic quad.]',
        '令 S 沿圓周滑向 P（t → 1）：割線 SPE 趨近切線 T_R，而 ∠SRQ 趨近 ∠PRQ   [1M]',
        '故 ∠T_R PQ = ∠PRQ   [1A | ∠ in alt. segment]',
      ],
      en: [
        'Extend SP past P to E to form exterior angle ∠EPQ of cyclic quad SPQR   [1M]',
        '∠EPQ = ∠SRQ   [1M | ext. ∠, cyclic quad.]',
        'As S slides along the circle into P (t → 1), secant SPE → tangent T_R and ∠SRQ → ∠PRQ   [1M]',
        'Hence ∠T_R PQ = ∠PRQ   [1A | ∠ in alt. segment]',
      ],
    },
  },
  {
    id: 'LQ04',
    station: 2,
    sub: 'concyclic',
    patch: { aDeg: 148, bDeg: 224, cDeg: 326, dx: 3.35, dy: 3.7 },
    marks: '3 marks',
    title: { zh: '長題 4｜嚴謹四點共圓步驟', en: 'LQ 4 | Rigorous Concyclic Proof' },
    prompt: {
      zh: '已知 △ABC 中，D 在 AC 另一側且 ∠ABC = 82°、∠ADC = 98°。先證 A、B、C、D 四點共圓，再寫出點 D 至外接圓圓心 O 嘅距離關係。',
      en: 'In △ABC, D lies on the opposite side of AC with ∠ABC = 82° and ∠ADC = 98°. Prove A, B, C, D are concyclic and state OD relative to radius R.',
    },
    steps: {
      zh: [
        '∠ABC + ∠ADC = 82° + 98° = 180°   [1M]',
        '∴ A、B、C、D 四點共圓   [1A | opp. ∠s supp.]',
        '故 D 必落在 △ABC 的外接圓上，即 OD = R   [1A]',
      ],
      en: [
        '∠ABC + ∠ADC = 82° + 98° = 180°   [1M]',
        '∴ A, B, C, D are concyclic   [1A | opp. ∠s supp.]',
        'Hence D lies on the circumcircle of △ABC, so OD = R   [1A]',
      ],
    },
  },
];

function makeDistractors(ans, candidates) {
  const seen = new Set([ans]);
  const out = [ans];
  for (const c of candidates) {
    const r = Math.round(c);
    if (r > 0 && r < 355 && !seen.has(r)) {
      seen.add(r);
      out.push(r);
    }
    if (out.length === 4) break;
  }
  let bump = 12;
  while (out.length < 4) {
    const v = Math.max(10, Math.min(340, ans + bump));
    if (!seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
    bump = bump > 0 ? -bump : -bump + 8;
  }
  // deterministic shuffle based on ans
  const rot = ans % 4;
  return out.slice(rot).concat(out.slice(0, rot));
}

export function generateSpeedrunQuestion(idx = 0) {
  const kindIdx = idx % 4;
  if (kindIdx === 0) {
    // OABC Fake Cyclic Trap / Centre angle
    const arc = 100 + ((idx * 17 + 40) % 60); // 100..158 even
    const evenArc = arc % 2 === 0 ? arc : arc + 1;
    const bDeg = 75;
    const aDeg = 270 - evenArc / 2;
    const cDeg = 270 + evenArc / 2;
    const s = solveCyclicQuad({ aDeg, bDeg, cDeg, trapOABC: true });
    const ans = Math.round(s.interiorAOC);
    const bRounded = Math.round(s.angleB);
    const optsNum = makeDistractors(ans, [180 - bRounded, 360 - ans, bRounded, ans - 20]);
    return {
      id: `SR-${idx}`,
      kind: 'oabc_trap',
      data: s,
      givenText: `${formatAngle(bRounded)}`,
      prompt: {
        zh: `O 為圓心，∠ABC = ${bRounded}°。求內角 ∠AOC（小心假圓內接！）`,
        en: `O is the centre, ∠ABC = ${bRounded}°. Find interior ∠AOC (watch the trap!)`,
      },
      options: optsNum.map((v) => `${v}°`),
      answer: optsNum.indexOf(ans),
      reason: '∠ at centre twice ∠ at ⊙ce',
      jump: { station: 2, sub: 'opp', patch: { trapOABC: true, aDeg, bDeg, cDeg } },
    };
  }
  if (kindIdx === 1) {
    // Centre angle -> find inscribed angle
    const arc = 96 + ((idx * 23) % 72);
    const evenArc = arc % 2 === 0 ? arc : arc + 1;
    const aDeg = 270 - evenArc / 2;
    const bDeg = 270 + evenArc / 2;
    const cDeg = 92 + ((idx * 19) % 36);
    const s = solveCentreAngle({ aDeg, bDeg, cDeg });
    const ans = Math.round(s.inscribedDeg);
    const central = Math.round(s.centralDeg);
    const optsNum = makeDistractors(ans, [180 - central, central, ans + 15, ans - 12]);
    return {
      id: `SR-${idx}`,
      kind: 'centre_to_inscribed',
      data: s,
      givenText: `${central}°`,
      prompt: {
        zh: `圓心角 ∠AOB = ${central}°，求圓周角 ∠ACB`,
        en: `Central angle ∠AOB = ${central}°. Find inscribed ∠ACB`,
      },
      options: optsNum.map((v) => `${v}°`),
      answer: optsNum.indexOf(ans),
      reason: '∠ at centre twice ∠ at ⊙ce',
      jump: { station: 1, sub: 'centre', patch: { aDeg, bDeg, cDeg } },
    };
  }
  if (kindIdx === 2) {
    // Tangent Kite
    const dists = [8.2, 9.435, 10.6, 7.6, 11.8];
    const kx = dists[idx % dists.length];
    const s = solveTangentKite({ kx, ky: 0, r: 5 });
    const ans = Math.round(s.angleAKB);
    const angO = Math.round(s.angleAOB);
    const optsNum = makeDistractors(ans, [angO, Math.round(angO / 2), 90 - ans, ans + 18]);
    return {
      id: `SR-${idx}`,
      kind: 'tangent_kite',
      data: s,
      givenText: `${angO}°`,
      prompt: {
        zh: `KA、KB 為切線，∠AOB = ${angO}°。求 ∠AKB`,
        en: `KA, KB are tangents and ∠AOB = ${angO}°. Find ∠AKB`,
      },
      options: optsNum.map((v) => `${v}°`),
      answer: optsNum.indexOf(ans),
      reason: 'tangent properties',
      jump: { station: 3, sub: 'kite', patch: { kx, ky: 0 } },
    };
  }
  // Alternate Segment
  const qDeg = 28 + ((idx * 17) % 34);
  const rDeg = 128 + ((idx * 13) % 36);
  const s = solveAltSegment({ pDeg: 270, qDeg, rDeg, side: 'right', limitT: 1 });
  const ans = Math.round(s.altInscribedDeg);
  const optsNum = makeDistractors(ans, [180 - ans, 90 - Math.min(80, ans), Math.round(s.tanChordLeft), ans + 16]);
  return {
    id: `SR-${idx}`,
    kind: 'alt_seg',
    data: s,
    givenText: `${Math.round(s.tanChordDeg)}°`,
    prompt: {
      zh: `切弦夾角 = ${Math.round(s.tanChordDeg)}°，求對面弓形角 ∠PRQ`,
      en: `Tangent-chord angle = ${Math.round(s.tanChordDeg)}°. Find opposite ∠PRQ`,
    },
    options: optsNum.map((v) => `${v}°`),
    answer: optsNum.indexOf(ans),
    reason: '∠ in alt. segment',
    jump: { station: 3, sub: 'alt', patch: { pDeg: 270, qDeg, rDeg, side: 'right', limitT: 1 } },
  };
}
