#!/usr/bin/env node
/*
 * Gera a skin "Tarantula 8K" para o GamePad Viewer (overlay.gamepadviewer.com).
 *   node build.js            -> assets/*.svg  +  tarantula-8k.css
 *
 * Tela da skin: 800 x 600 px. As medidas vêm da foto frontal do controle
 * (escala 1.7 na horizontal e 1.78 na vertical, eixo de simetria em x = 400).
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const ASSETS = path.join(ROOT, 'assets');
const DIST = ROOT; // o CSS final fica na raiz (link curto no GitHub Pages)
const W = 800, H = 600;

// ---------------------------------------------------------------- utilidades
const r2 = (v) => Math.round(v * 100) / 100;
const pt = (p) => `${r2(p[0])},${r2(p[1])}`;
const mirror = (pts) => pts.map(([x, y]) => [W - x, y]);

function catmull(points, closed, tension = 1) {
  const len = points.length;
  const get = (i) => (closed ? points[(i + len) % len] : points[Math.max(0, Math.min(len - 1, i))]);
  let d = `M${pt(points[0])}`;
  const segs = closed ? len : len - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const c1 = [p1[0] + ((p2[0] - p0[0]) * tension) / 6, p1[1] + ((p2[1] - p0[1]) * tension) / 6];
    const c2 = [p2[0] - ((p3[0] - p1[0]) * tension) / 6, p2[1] - ((p3[1] - p1[1]) * tension) / 6];
    d += `C${pt(c1)} ${pt(c2)} ${pt(p2)}`;
  }
  return closed ? d + 'Z' : d;
}
const continuePath = (d) => d.replace(/^M/, 'L');

function svg(viewBox, content, defs = '') {
  const [, , w, h] = viewBox.split(' ').map(Number);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}">` +
    (defs ? `<defs>${defs}</defs>` : '') + content + '</svg>';
}
const blur = (id, sd, pad = 30) =>
  `<filter id="${id}" x="-${pad}%" y="-${pad}%" width="${100 + 2 * pad}%" height="${100 + 2 * pad}%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;
const lin = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1, extra = '') =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${extra}>` +
  stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('') + '</linearGradient>';
const rad = (id, stops, cx = '50%', cy = '50%', r = '50%', extra = '') =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"${extra}>` +
  stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('') + '</radialGradient>';
const arcPath = (cx, cy, r, a0, a1) => {
  const p = (a) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${pt(p(a0))}A${r2(r)},${r2(r)} 0 ${large} ${a1 > a0 ? 1 : 0} ${pt(p(a1))}`;
};

// ---------------------------------------------------------------- fonte de traço (letras do controle)
// Altura de caixa alta = 10 unidades. "A" estilizado sem travessão (como no "TARANTULA" e "GAMESIR").
const GLYPHS = {
  A: [7, 'M0,10 L3.5,0 L7,10'],
  Ab: [7.4, 'M0,10 L3.7,0 L7.4,10 M1.35,6.4 H6.05'],
  B: [6.6, 'M0,10 V0 H3.7 C5.5,0 6.3,1 6.3,2.5 C6.3,4 5.4,4.85 3.7,4.85 H0 M3.7,4.85 C5.7,4.85 6.6,6 6.6,7.4 C6.6,9 5.6,10 3.7,10 H0'],
  X: [7, 'M0,0 L7,10 M7,0 L0,10'],
  Y: [7.2, 'M0,0 L3.6,5.2 L7.2,0 M3.6,5.2 V10'],
  T: [7, 'M0,0 H7 M3.5,0 V10'],
  R: [7, 'M0,10 V0 H5.6 L7,1.4 V3.6 L5.6,5 H0 M3.9,5 L7,10'],
  N: [7, 'M0,10 V0 L7,10 V0'],
  U: [7, 'M0,0 V8.4 L1.6,10 H5.4 L7,8.4 V0'],
  L: [6, 'M0,0 V10 H6'],
  8: [7, 'M1.4,0 H5.6 L7,1.4 V3.6 L5.6,5 H1.4 L0,3.6 V1.4 Z M1.4,5 H5.6 L7,6.4 V8.6 L5.6,10 H1.4 L0,8.6 V6.4 Z'],
  K: [7, 'M0,0 V10 M7,0 L1.1,5 L7,10'],
  G: [7, 'M7,1.4 L5.6,0 H1.4 L0,1.4 V8.6 L1.4,10 H5.6 L7,8.6 V5.2 H4'],
  M: [8.4, 'M0,10 V0 L4.2,6 L8.4,0 V10'],
  E: [7, 'M0,0 H7 M0.7,5 H6.3 M0,10 H7'],
  S: [7, 'M7,0 H1.4 L0,1.4 V3.6 L1.4,5 H5.6 L7,6.4 V8.6 L5.6,10 H0'],
  I: [0, 'M0,0 V10'],
  ' ': [3.5, ''],
};
// devolve {d, width} em unidades da fonte; chars "Ab" usa o A com travessão
function strokeText(str, spacing, glyphMap = {}) {
  let x = 0, d = '';
  const chars = [...str];
  chars.forEach((ch, i) => {
    const key = glyphMap[ch] || ch;
    const [w, path] = GLYPHS[key];
    if (path) d += path.replace(/([MLHVCZ])([^MLHVCZ]*)/g, (m, cmd, args) => {
      if (cmd === 'Z') return 'Z';
      const nums = args.trim().split(/[ ,]+/).filter(Boolean).map(Number);
      if (cmd === 'H') return 'H' + r2(nums[0] + x);
      if (cmd === 'V') return 'V' + r2(nums[0]);
      const out = [];
      for (let k = 0; k < nums.length; k += 2) out.push(`${r2(nums[k] + x)},${r2(nums[k + 1])}`);
      return cmd + out.join(' ');
    });
    x += w + (i < chars.length - 1 ? spacing : 0);
  });
  return { d, width: x };
}
// texto de traço centralizado em (cx, cy), com altura capH (px)
function textGroup(str, { cx, cy, capH, spacing = 2.2, sw = 1.5, color = '#000', opacity = 1, rotate = 0, skew = 0, glyphMap, extra = '' }) {
  const s = capH / 10;
  const { d, width } = strokeText(str, spacing, glyphMap);
  const tx = -width / 2, ty = -5;
  return `<g transform="translate(${r2(cx)},${r2(cy)}) rotate(${rotate}) skewX(${skew}) scale(${r2(s)}) translate(${r2(tx)},${ty})" ${extra}>` +
    `<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${r2(sw / s)}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}

// ---------------------------------------------------------------- geometria
// Metade esquerda do corpo (contorno traçado da foto, suavizado): topo-centro -> lado esquerdo -> fundo-centro
const BODY_LEFT = [
  [400, 90], [338, 90], [282, 89.5], [270, 92], [259, 94], [240, 92], [206, 92], [180, 93.5], [160, 96],
  [148, 99], [140, 102.5], [132, 107.5], [124, 113.5], [114, 121], [107, 128], [100, 135], [95, 142],
  [91.5, 149], [88, 156.5], [85, 164.5], [82, 175], [79, 192], [68, 232], [57, 270], [48, 306], [40, 342],
  [33, 377], [27, 413], [23.5, 448], [22, 484], [24.5, 516], [30, 541], [39, 559], [53, 575], [68, 585],
  [84, 589.5], [106, 588.5], [124, 583], [139, 573], [154, 557], [166, 539], [178, 515], [189, 488],
  [200, 456], [209, 431], [218, 413], [230, 401], [248, 393], [272, 388.5], [302, 386.5], [350, 385.8], [400, 385.5],
];
const BODY_PTS = BODY_LEFT.concat(mirror(BODY_LEFT).reverse().slice(1, -1));
const BODY = catmull(BODY_PTS, true);

// costura da placa frontal pontilhada (sai da borda esquerda, passa sob o analógico e volta pela direita)
const SEAM_LEFT = [
  [88, 146], [87.5, 172], [89.5, 199], [96, 221], [113, 240], [135, 259], [158, 279], [190, 301], [222, 321],
  [243, 333], [264, 339], [288, 339.5], [311, 333.5], [334, 324], [359, 316], [383, 312], [400, 311.3],
];
const SEAM_PTS = SEAM_LEFT.concat(mirror(SEAM_LEFT).reverse().slice(1));
const SEAM = catmull(SEAM_PTS, false);
const FACE_REGION = `M0,0 L0,146 L${pt(SEAM_PTS[0])} ${continuePath(SEAM)} L800,146 L800,0 Z`;
const LOWER_REGION = `M0,600 L0,146 L${pt(SEAM_PTS[0])} ${continuePath(SEAM)} L800,146 L800,600 Z`;

// posições (centros)
const P = {
  dpad: [171, 182],
  abxy: { y: [630, 140], x: [585, 185], b: [675, 185], a: [630, 230] },
  stickL: [279, 266], stickR: [521, 266],
  home: [400, 258],
  back: [360.5, 173.5], mid: [400, 173.5], start: [439.5, 173.5],
  leds: [343, 382, 400, 418, 457], ledY: 208.5,
  jack: [400, 379],
};

// gatilho esquerdo (vista frontal, atrás do bumper)
const TRIGGER_L = 'M150,98 C149,72 150,46 156.5,29.5 C161.5,17.5 173,12 191,11 L233,10 C247,10 255,16 258,29 C262,48 264,72 265,98 Z';
// bumper esquerdo (tira escura sobre o ombro)
const BUMPER_L_TOP = [[141, 108], [150, 97.5], [164, 89], [182, 82.5], [205, 78.2], [229, 76.6], [247, 77.4], [257.5, 81.5]];
const BUMPER_L = `M${pt(BUMPER_L_TOP[0])}` + continuePath(catmull(BUMPER_L_TOP, false)).replace(/^L[^C]*/, '') +
  'C261.5,83 263,87 261,90.5 C258,94 251,93.8 245,92.6 C232,90.8 214,91.2 196,93.6 C180,96 166,101 154,108.5 C149,112 145,115.5 141.5,115 C137.5,114.3 138,111 141,108 Z';
// área acima do bumper (onde o gatilho aparece) — usada para recortar o gatilho aceso
const ABOVE_BUMPER_L = 'M120,0 H300 V86 L262,86 ' +
  BUMPER_L_TOP.slice().reverse().map((p) => `L${pt([p[0], p[1] - 0.6])}`).join(' ') + ' L141,108 L120,112 Z';

// painel preto do topo
const PANEL = 'M277,82 H523 C531,82 533,87 527,91.5 L458,142.5 C454.5,145.3 451,146.5 446,146.5 H354 C349,146.5 345.5,145.3 342,142.5 L273,91.5 C267,87 269,82 277,82 Z';
const PANEL_GLOW = 'M276.5,93.5 L343.5,143 C346.5,145.2 349.5,146 354,146 H446 C450.5,146 453.5,145.2 456.5,143 L523.5,93.5';

// d-pad (cruz) centrada em 0,0
function crossPath(a, b, r) {
  return `M${-b},${-a + r} Q${-b},${-a} ${-b + r},${-a} H${b - r} Q${b},${-a} ${b},${-a + r} V${-b} H${a - r} Q${a},${-b} ${a},${-b + r} ` +
    `V${b - r} Q${a},${b} ${a - r},${b} H${b} V${a - r} Q${b},${a} ${b - r},${a} H${-b + r} Q${-b},${a} ${-b},${a - r} V${b} ` +
    `H${-a + r} Q${-a},${b} ${-a},${b - r} V${-b + r} Q${-a},${-b} ${-a + r},${-b} H${-b} Z`;
}
const DPAD_A = 59, DPAD_B = 20.5;

// ---------------------------------------------------------------- peças reutilizáveis
const ORANGE = { hi: '#FF8552', top: '#FF6C34', mid: '#FA5A22', low: '#E94A16', deep: '#C93A0C', line: '#7E2400', light: '#FFC6A6' };

function pillGroup(cx, cy, angle) {
  return `<g transform="translate(${cx},${cy}) rotate(${angle})">` +
    `<rect x="-22.5" y="-10.5" width="45" height="21" rx="10.5" fill="#7A2300" fill-opacity=".42"/>` +
    `<rect x="-20.5" y="-8.6" width="41" height="17.2" rx="8.6" fill="url(#gPill)"/>` +
    `<rect x="-20.5" y="-8.6" width="41" height="17.2" rx="8.6" fill="none" stroke="#9C3208" stroke-opacity=".45" stroke-width="1"/>` +
    `<path d="M-14,-6.2 H14" stroke="#FFD2B8" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>` +
    `</g>`;
}

function roundCap(cx, cy, icon, pressed = false) {
  const g = pressed ? 'url(#gCapW)' : 'url(#gCap)';
  const ic = pressed ? '#6B2E18' : '#A93A0D';
  let iconSvg = '';
  if (icon === 'view') iconSvg = `<rect x="${cx - 5}" y="${cy - 4.2}" width="6.4" height="5.2" rx="1" fill="none" stroke="${ic}" stroke-width="1.25"/><rect x="${cx - 1.6}" y="${cy - 1}" width="6.4" height="5.2" rx="1" fill="none" stroke="${ic}" stroke-width="1.25"/>`;
  if (icon === 'menu') iconSvg = `<path d="M${cx - 4.6},${cy - 3.2} H${cx + 4.6} M${cx - 4.6},${cy} H${cx + 4.6} M${cx - 4.6},${cy + 3.2} H${cx + 4.6}" stroke="${ic}" stroke-width="1.3" stroke-linecap="round"/>`;
  if (icon === 'share') iconSvg = `<circle cx="${cx}" cy="${cy}" r="4.6" fill="none" stroke="${ic}" stroke-width="1.25"/><circle cx="${cx}" cy="${cy}" r="1.6" fill="${ic}"/>`;
  return `<circle cx="${cx}" cy="${cy + 1}" r="11.6" fill="#000" fill-opacity="${pressed ? 0 : 0.28}" filter="url(#fBlur1)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="11.3" fill="${g}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="11.3" fill="none" stroke="${pressed ? '#FFFFFF' : '#A53A0E'}" stroke-opacity=".55" stroke-width="1"/>` +
    `<path d="${arcPath(cx, cy, 9, 200, 290)}" fill="none" stroke="#FFFFFF" stroke-opacity="${pressed ? 0.9 : 0.4}" stroke-width="1.4" stroke-linecap="round"/>` +
    iconSvg;
}

const COMMON_DEFS =
  blur('fBlur1', 1.1) + blur('fBlur2', 2) + blur('fBlur3', 3) + blur('fBlur5', 5) + blur('fBlur8', 8, 20) +
  lin('gPill', [[0, '#FF8A58'], [0.55, '#FA6630'], [1, '#E2501C']]) +
  rad('gCap', [[0, '#FF8D5D'], [0.6, '#F7612A'], [1, '#DE4C18']], '42%', '35%', '70%') +
  rad('gCapW', [[0, '#FFFFFF'], [0.7, '#F4EEEA'], [1, '#D9D2CE']], '42%', '35%', '70%');

// ---------------------------------------------------------------- BASE (fundo da skin)
function buildBase() {
  const defs = COMMON_DEFS +
    `<clipPath id="cBody"><path d="${BODY}"/></clipPath>` +
    `<clipPath id="cFace"><path d="${FACE_REGION}"/></clipPath>` +
    `<clipPath id="cLower"><path d="${LOWER_REGION}"/></clipPath>` +
    `<clipPath id="cTrigL"><path d="${TRIGGER_L}"/></clipPath>` +
    `<clipPath id="cPanel"><path d="${PANEL}"/></clipPath>` +
    lin('gBody', [[0, ORANGE.top], [0.33, '#FD6129'], [0.7, ORANGE.mid], [1, '#DD4512']], 0, 80, 0, 590, ' gradientUnits="userSpaceOnUse"') +
    lin('gTrig', [[0, '#504E55'], [0.35, '#34333A'], [1, '#1C1B1F']], 0, 10, 0, 98, ' gradientUnits="userSpaceOnUse"') +
    lin('gTrigSide', [[0, '#000', 0.35], [0.22, '#000', 0], [0.78, '#000', 0], [1, '#000', 0.35]], 150, 0, 265, 0, ' gradientUnits="userSpaceOnUse"') +
    lin('gBumper', [[0, '#57555C'], [0.45, '#302F35'], [1, '#1A191D']], 0, 76, 0, 116, ' gradientUnits="userSpaceOnUse"') +
    lin('gPanel', [[0, '#3E3D43'], [0.6, '#2C2B30'], [1, '#232227']], 0, 82, 0, 147, ' gradientUnits="userSpaceOnUse"') +
    lin('gRgb', [[0, '#C13BFF'], [0.45, '#7A4DFF'], [1, '#2F7BFF']], 276, 0, 524, 0, ' gradientUnits="userSpaceOnUse"') +
    lin('gCollar', [[0, '#FF8A57'], [0.5, '#FA6229'], [1, '#DA4612']]) +
    rad('gSocket', [[0, '#0B0A0A'], [0.75, '#191616'], [1, '#2E2725']]) +
    lin('gDpad', [[0, '#4A4443'], [0.5, '#2F2A29'], [1, '#1D1A19']], 0, 0, 0, 1) +
    rad('gDpadCenter', [[0, '#1E1B1A'], [1, '#3A3433']], '50%', '40%', '60%') +
    rad('gGripHi', [[0, '#FFB08C', 0.38], [1, '#FFB08C', 0]]) +
    rad('gChinShade', [[0, '#5A1800', 0.32], [1, '#5A1800', 0]]) +
    rad('gTopHi', [[0, '#FFC3A3', 0.32], [1, '#FFC3A3', 0]]) +
    `<pattern id="pDots" width="12.4" height="12.6" patternUnits="userSpaceOnUse" x="1" y="2"><circle cx="6.2" cy="6.3" r="1.15" fill="#FFE4D4" fill-opacity=".42"/></pattern>` +
    `<pattern id="pKnurl" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0,3 L3,0 L6,3 L3,6 Z" fill="none" stroke="#FFFFFF" stroke-opacity=".07" stroke-width=".8"/></pattern>`;

  const trigger = (mirrored) => {
    const g = `<g>` +
      `<path d="${TRIGGER_L}" fill="url(#gTrig)"/>` +
      `<path d="${TRIGGER_L}" fill="url(#pKnurl)"/>` +
      `<path d="${TRIGGER_L}" fill="url(#gTrigSide)"/>` +
      `<path d="M157,30 C162,18 173,13 191,12 L233,11 C246,11 253.5,16.5 256.5,28" fill="none" stroke="#FFFFFF" stroke-opacity=".22" stroke-width="2" stroke-linecap="round"/>` +
      `<path d="${TRIGGER_L}" fill="none" stroke="#0E0E10" stroke-opacity=".7" stroke-width="1.2"/>` +
      `</g>`;
    return mirrored ? `<g transform="translate(800,0) scale(-1,1)">${g}</g>` : g;
  };

  const bumper = (mirrored) => {
    const g = `<g>` +
      `<path d="${BUMPER_L}" fill="#3A0F00" fill-opacity=".45" transform="translate(0,3)" filter="url(#fBlur2)"/>` +
      `<path d="${BUMPER_L}" fill="url(#gBumper)"/>` +
      `<path d="M147,101 C158,90.5 175,83.5 196,79.6 C214,77 236,76.6 252,79" fill="none" stroke="#FFFFFF" stroke-opacity=".28" stroke-width="1.6" stroke-linecap="round"/>` +
      `<path d="${BUMPER_L}" fill="none" stroke="#0C0B0D" stroke-opacity=".75" stroke-width="1"/>` +
      `</g>`;
    return mirrored ? `<g transform="translate(800,0) scale(-1,1)">${g}</g>` : g;
  };

  const collar = ([cx, cy]) =>
    `<circle cx="${cx}" cy="${cy + 2.5}" r="66.5" fill="#6A1D00" fill-opacity=".38" filter="url(#fBlur3)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="65" fill="url(#gCollar)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="65" fill="none" stroke="#4E2A20" stroke-opacity=".5" stroke-width="1.4"/>` +
    `<circle cx="${cx}" cy="${cy}" r="61.2" fill="none" stroke="#9A2E06" stroke-opacity=".3" stroke-width="1"/>` +
    `<path d="${arcPath(cx, cy, 63, 200, 330)}" fill="none" stroke="#FFD0B4" stroke-opacity=".5" stroke-width="1.3"/>` +
    `<circle cx="${cx}" cy="${cy}" r="55.6" fill="#3B1205"/>` +
    `<circle cx="${cx}" cy="${cy}" r="53.4" fill="url(#gSocket)"/>` +
    `<path d="${arcPath(cx, cy, 55.4, 30, 150)}" fill="none" stroke="#FFB792" stroke-opacity=".45" stroke-width="1.2"/>` +
    `<path id="magres${cx}" d="${arcPath(cx, cy, 57.4, 236, 304)}" fill="none"/>` +
    `<text font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="6.6" font-weight="700" letter-spacing="1" fill="#5E1F08" fill-opacity=".85">` +
    `<textPath href="#magres${cx}" startOffset="50%" text-anchor="middle">MAG-RES</textPath></text>`;

  const dpadArrow = (dx, dy, rot) => `<path d="M0,-3.6 L4.2,2.4 H-4.2 Z" transform="translate(${P.dpad[0] + dx},${P.dpad[1] + dy}) rotate(${rot})" fill="#121010" fill-opacity=".55"/>` +
    `<path d="M-4.2,2.9 H4.2" transform="translate(${P.dpad[0] + dx},${P.dpad[1] + dy}) rotate(${rot})" stroke="#FFFFFF" stroke-opacity=".12" stroke-width=".9"/>`;

  // decoração do grip esquerdo (duas lâminas com um losango no meio) e texto TARANTULA 8K à direita
  const deco = (() => {
    const a = [98, 256], b = [184, 320];
    const ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const half = len / 2;
    const blade = (x0, x1) => `M${x0},0 L${x0 + 5},-2.6 H${x1 - 5} L${x1},0 L${x1 - 5},2.6 H${x0 + 5} Z M${x0 + 6},0 H${x1 - 6}`;
    const d = blade(-half, -7) + ' ' + blade(7, half) + ' M-3.4,0 L0,-3.4 L3.4,0 L0,3.4 Z';
    const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    return `<g transform="translate(${r2(cx)},${r2(cy)}) rotate(${r2(ang)})">` +
      `<path d="${d}" fill="none" stroke="#FFC4A2" stroke-opacity=".45" stroke-width="1.1" transform="translate(0,1)"/>` +
      `<path d="${d}" fill="none" stroke="#8E2B04" stroke-opacity=".7" stroke-width="1.1" stroke-linejoin="round"/></g>`;
  })();
  const tarantula = (() => {
    const a = [608, 323], b = [709, 260];
    const ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    return textGroup('TARANTULA 8K', { cx: cx + 0.8, cy: cy + 1.2, capH: 10.5, spacing: 2.6, sw: 1.7, color: '#FFC09C', opacity: 0.35, rotate: r2(ang), skew: -12 }) +
      textGroup('TARANTULA 8K', { cx, cy, capH: 10.5, spacing: 2.6, sw: 1.7, color: '#24100A', opacity: 0.9, rotate: r2(ang), skew: -12 });
  })();

  const leds = P.leds.map((x, i) => {
    const w = 11.5;
    return `<rect x="${x - w / 2 - 1.5}" y="${P.ledY - 3.6}" width="${w + 3}" height="7.2" rx="3.6" fill="#FF9A1F" fill-opacity=".75" filter="url(#fBlur2)"/>` +
      `<rect x="${x - w / 2}" y="${P.ledY - 2.25}" width="${w}" height="4.5" rx="2.25" fill="#FFC23A"/>` +
      `<rect x="${x - w / 2 + 2}" y="${P.ledY - 1.4}" width="${w - 4}" height="1.4" rx=".7" fill="#FFF2C4" fill-opacity=".85"/>`;
  }).join('');

  const abxySockets = Object.values(P.abxy).map(([x, y]) =>
    `<circle cx="${x}" cy="${y}" r="27" fill="#FFC7A8" fill-opacity=".35"/>` +
    `<circle cx="${x}" cy="${y - 0.6}" r="26.2" fill="#5E1A02" fill-opacity=".55"/>` +
    `<circle cx="${x}" cy="${y}" r="24.6" fill="#1E1110"/>`).join('');

  const content =
    // gatilhos (atrás de tudo)
    trigger(false) + trigger(true) +
    // corpo
    `<path d="${BODY}" fill="url(#gBody)"/>` +
    `<g clip-path="url(#cBody)">` +
    // parte de baixo (grips e queixo) um pouco mais escura
    `<path d="${LOWER_REGION}" fill="#8A2800" fill-opacity=".1"/>` +
    `<ellipse cx="400" cy="392" rx="190" ry="60" fill="url(#gChinShade)"/>` +
    // brilho dos grips e da parte de cima
    `<ellipse cx="88" cy="430" rx="70" ry="150" fill="url(#gGripHi)"/>` +
    `<ellipse cx="712" cy="430" rx="70" ry="150" fill="url(#gGripHi)"/>` +
    `<ellipse cx="225" cy="150" rx="170" ry="70" fill="url(#gTopHi)"/>` +
    `<ellipse cx="575" cy="150" rx="170" ry="70" fill="url(#gTopHi)"/>` +
    // placa frontal com pontinhos
    `<g clip-path="url(#cFace)"><path d="${FACE_REGION}" fill="#FF9367" fill-opacity=".09"/><rect x="0" y="80" width="800" height="270" fill="url(#pDots)"/></g>` +
    // sombra que a placa frontal faz na parte de baixo
    `<g clip-path="url(#cLower)"><path d="${SEAM}" fill="none" stroke="#5A1800" stroke-opacity=".35" stroke-width="7" filter="url(#fBlur3)" transform="translate(0,4)"/></g>` +
    // sombra interna nas bordas do corpo + brilho no topo
    `<path d="${BODY}" fill="none" stroke="#6E1E00" stroke-opacity=".5" stroke-width="26" filter="url(#fBlur8)"/>` +
    `<path d="${BODY}" fill="none" stroke="#FFC1A0" stroke-opacity=".45" stroke-width="5" filter="url(#fBlur2)" transform="translate(0,5)"/>` +
    `</g>` +
    // costuras
    `<path d="${SEAM}" fill="none" stroke="${ORANGE.light}" stroke-opacity=".45" stroke-width="1.3" transform="translate(0,2.2)"/>` +
    `<path d="${SEAM}" fill="none" stroke="${ORANGE.line}" stroke-opacity=".42" stroke-width="2"/>` +
    `<circle cx="${P.dpad[0]}" cy="${P.dpad[1] + 1.2}" r="69" fill="none" stroke="${ORANGE.light}" stroke-opacity=".38" stroke-width="1.1"/>` +
    `<circle cx="${P.dpad[0]}" cy="${P.dpad[1]}" r="69" fill="none" stroke="${ORANGE.line}" stroke-opacity=".38" stroke-width="1.7"/>` +
    // contorno fino do corpo
    `<path d="${BODY}" fill="none" stroke="#7A2200" stroke-opacity=".55" stroke-width="1.2"/>` +
    // decoração e nome
    deco + tarantula +
    // painel do topo
    `<path d="${PANEL}" fill="#2A0C00" fill-opacity=".5" transform="translate(0,3)" filter="url(#fBlur3)"/>` +
    `<path d="${PANEL}" fill="url(#gPanel)"/>` +
    `<path d="${PANEL_GLOW}" fill="none" stroke="url(#gRgb)" stroke-width="5" stroke-opacity=".55" filter="url(#fBlur2)"/>` +
    `<path d="${PANEL_GLOW}" fill="none" stroke="url(#gRgb)" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M280,84.2 H520" stroke="#FFFFFF" stroke-opacity=".16" stroke-width="1.2" stroke-linecap="round"/>` +
    textGroup('GAMESIR', { cx: 400, cy: 105.5, capH: 8.4, spacing: 3.6, sw: 1.35, color: '#141316', opacity: 0.8 }) +
    textGroup('GAMESIR', { cx: 400, cy: 104.6, capH: 8.4, spacing: 3.6, sw: 1.35, color: '#5C5B62', opacity: 0.95 }) +
    // bumpers
    bumper(false) + bumper(true) +
    // botões pequenos (pílulas e redondos)
    pillGroup(263, 121, 16) + pillGroup(307, 152, 16) + pillGroup(537, 121, -16) + pillGroup(493, 152, -16) +
    [P.back, P.mid, P.start].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13.8" fill="#7A2300" fill-opacity=".45"/><circle cx="${x}" cy="${y + 0.8}" r="13.8" fill="none" stroke="#FFC7A8" stroke-opacity=".35" stroke-width="1"/>`).join('') +
    roundCap(P.mid[0], P.mid[1], 'share') +
    // LEDs
    leds +
    // aros dos analógicos
    collar(P.stickL) + collar(P.stickR) +
    // aro do home
    `<circle cx="${P.home[0]}" cy="${P.home[1] + 2}" r="31" fill="#6A1D00" fill-opacity=".35" filter="url(#fBlur2)"/>` +
    `<circle cx="${P.home[0]}" cy="${P.home[1]}" r="29.6" fill="url(#gCollar)"/>` +
    `<circle cx="${P.home[0]}" cy="${P.home[1]}" r="29.6" fill="none" stroke="#4E2A20" stroke-opacity=".45" stroke-width="1.2"/>` +
    `<circle cx="${P.home[0]}" cy="${P.home[1]}" r="24.4" fill="#4A1604"/>` +
    // d-pad
    `<path d="${crossPath(DPAD_A + 2.5, DPAD_B + 2.5, 7)}" transform="translate(${P.dpad[0]},${P.dpad[1]})" fill="#5A1800" fill-opacity=".55"/>` +
    `<path d="${crossPath(DPAD_A, DPAD_B, 5.5)}" transform="translate(${P.dpad[0] + 1.5},${P.dpad[1] + 3})" fill="#000" fill-opacity=".45" filter="url(#fBlur2)"/>` +
    `<path d="${crossPath(DPAD_A, DPAD_B, 5.5)}" transform="translate(${P.dpad[0]},${P.dpad[1]})" fill="url(#gDpad)"/>` +
    `<path d="${crossPath(DPAD_A - 1.2, DPAD_B - 1.2, 4.6)}" transform="translate(${P.dpad[0]},${P.dpad[1]})" fill="none" stroke="#FFFFFF" stroke-opacity=".1" stroke-width="1.2"/>` +
    `<circle cx="${P.dpad[0]}" cy="${P.dpad[1]}" r="13" fill="url(#gDpadCenter)" fill-opacity=".85"/>` +
    dpadArrow(0, -46, 0) + dpadArrow(0, 46, 180) + dpadArrow(-46, 0, -90) + dpadArrow(46, 0, 90) +
    // cavidades dos ABXY
    abxySockets +
    // entrada P2
    `<circle cx="${P.jack[0]}" cy="${P.jack[1]}" r="8" fill="#FFC09E" fill-opacity=".25"/>` +
    `<circle cx="${P.jack[0]}" cy="${P.jack[1] - 0.6}" r="7.4" fill="#3B2019"/>` +
    `<circle cx="${P.jack[0]}" cy="${P.jack[1] - 0.6}" r="4.4" fill="#0E0908"/>`;

  return svg(`0 0 ${W} ${H}`, content, defs);
}

// ---------------------------------------------------------------- GATILHOS acesos
function buildTriggerLit(right) {
  const vb = right ? '530 5 125 95' : '145 5 125 95';
  const defs = blur('fGlow', 3, 25) +
    lin('gLit', [[0, '#FFFFFF'], [0.55, '#FFE2CC'], [1, '#FFB27E']], 0, 10, 0, 98, ' gradientUnits="userSpaceOnUse"') +
    `<clipPath id="cAbove"><path d="${ABOVE_BUMPER_L}"/></clipPath>` +
    `<pattern id="pKnurl" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0,3 L3,0 L6,3 L3,6 Z" fill="none" stroke="#E0B090" stroke-opacity=".35" stroke-width=".8"/></pattern>`;
  const inner = `<g clip-path="url(#cAbove)">` +
    `<path d="${TRIGGER_L}" fill="#FFFFFF" fill-opacity=".85" filter="url(#fGlow)"/>` +
    `<path d="${TRIGGER_L}" fill="url(#gLit)"/>` +
    `<path d="${TRIGGER_L}" fill="url(#pKnurl)"/>` +
    `<path d="${TRIGGER_L}" fill="none" stroke="#FFFFFF" stroke-width="1.5"/></g>`;
  const content = right ? `<g transform="translate(800,0) scale(-1,1)">${inner}</g>` : inner;
  return svg(vb, content, defs);
}

// ---------------------------------------------------------------- BUMPERS acesos
function buildBumperLit(right) {
  const vb = right ? '534 68 130 54' : '136 68 130 54';
  const defs = blur('fGlow', 2.2, 25) + lin('gLit', [[0, '#FFFFFF'], [1, '#FFD0AE']], 0, 76, 0, 116, ' gradientUnits="userSpaceOnUse"');
  const inner = `<path d="${BUMPER_L}" fill="#FFFFFF" fill-opacity=".9" filter="url(#fGlow)"/>` +
    `<path d="${BUMPER_L}" fill="url(#gLit)"/>` +
    `<path d="M147,101 C158,90.5 175,83.5 196,79.6 C214,77 236,76.6 252,79" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round"/>`;
  const content = right ? `<g transform="translate(800,0) scale(-1,1)">${inner}</g>` : inner;
  return svg(vb, content, defs);
}

// ---------------------------------------------------------------- ABXY
function buildFaceButton(letter, pressed) {
  const defs = blur('fBlur2', 2) + blur('fGlow', 4, 40) +
    (pressed
      ? rad('gFace', [[0, '#FFFFFF'], [0.6, '#F3EFEC'], [1, '#D3CBC7']], '42%', '34%', '70%') + lin('gRim', [[0, '#FFFFFF'], [1, '#B9B0AB']])
      : rad('gFace', [[0, '#5A5250'], [0.55, '#363130'], [1, '#1E1B1A']], '42%', '34%', '70%') + lin('gRim', [[0, '#6E6765'], [1, '#121010']]));
  const glyph = letter === 'A' ? 'Ab' : letter;
  const content =
    (pressed ? `<circle cx="32" cy="32" r="26.5" fill="#FFFFFF" fill-opacity=".9" filter="url(#fGlow)"/>` : `<circle cx="32" cy="34" r="23.6" fill="#000" fill-opacity=".45" filter="url(#fBlur2)"/>`) +
    `<circle cx="32" cy="32" r="23" fill="url(#gRim)"/>` +
    `<circle cx="32" cy="32" r="21.5" fill="url(#gFace)"/>` +
    `<path d="${arcPath(32, 32, 19.2, 205, 300)}" fill="none" stroke="#FFFFFF" stroke-opacity="${pressed ? 0.9 : 0.16}" stroke-width="2" stroke-linecap="round"/>` +
    textGroup(letter, { cx: 32, cy: 32.4, capH: 16.5, sw: 2.9, color: pressed ? '#2C2523' : '#F4F2F1', glyphMap: { [letter]: glyph } });
  return svg('0 0 64 64', content, defs);
}

// ---------------------------------------------------------------- ANALÓGICO
function buildStick(pressed) {
  const defs = blur('fBlur2', 2.2) + blur('fGlow', 3.5, 30) +
    lin('gRim', [[0, '#625C5A'], [0.5, '#322E2D'], [1, '#161313']]) +
    rad('gTop', [[0, pressed ? '#2E2A29' : '#1D1A1A'], [0.7, pressed ? '#3F3A38' : '#2B2726'], [1, pressed ? '#58534F' : '#46403E']], '52%', '56%', '62%');
  const ticks = Array.from({ length: 64 }, (_, i) => {
    const a = (i / 64) * Math.PI * 2;
    const p1 = [56 + Math.cos(a) * 37.5, 56 + Math.sin(a) * 37.5], p2 = [56 + Math.cos(a) * 42.6, 56 + Math.sin(a) * 42.6];
    return `M${pt(p1)}L${pt(p2)}`;
  }).join('');
  const content =
    (pressed ? `<circle cx="56" cy="56" r="49" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-opacity=".9" filter="url(#fGlow)"/>` : '') +
    `<circle cx="56" cy="59" r="44.5" fill="#000" fill-opacity=".55" filter="url(#fBlur2)"/>` +
    `<circle cx="56" cy="56" r="44" fill="url(#gRim)"/>` +
    `<path d="${ticks}" stroke="#8A8381" stroke-opacity=".42" stroke-width="1.1"/>` +
    `<circle cx="56" cy="56" r="35.5" fill="#0C0A0A"/>` +
    `<circle cx="56" cy="56" r="34" fill="url(#gTop)"/>` +
    `<path d="${arcPath(56, 56, 31.5, 20, 160)}" fill="none" stroke="#FFFFFF" stroke-opacity=".14" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="${arcPath(56, 56, 42.6, 200, 320)}" fill="none" stroke="#FFFFFF" stroke-opacity=".22" stroke-width="1.6" stroke-linecap="round"/>` +
    (pressed ? `<circle cx="56" cy="56" r="44.3" fill="none" stroke="#FFFFFF" stroke-width="2.2"/>` : '');
  return svg('0 0 112 112', content, defs);
}

// ---------------------------------------------------------------- D-PAD aceso (braço de cima; os outros giram no CSS)
function buildDpadLit() {
  const a = DPAD_A, b = DPAD_B, c = 70;
  const arm = `M${c - b},${c - a + 5.5} Q${c - b},${c - a} ${c - b + 5.5},${c - a} H${c + b - 5.5} Q${c + b},${c - a} ${c + b},${c - a + 5.5} V${c - b + 2} L${c},${c - 4} L${c - b},${c - b + 2} Z`;
  const defs = blur('fGlow', 3.2, 40) + lin('gLit', [[0, '#FFFFFF'], [1, '#FFE3CF']]);
  const content = `<path d="${arm}" fill="#FFFFFF" fill-opacity=".85" filter="url(#fGlow)"/>` +
    `<path d="${arm}" fill="url(#gLit)"/>` +
    `<path d="M0,-3.6 L4.2,2.4 H-4.2 Z" transform="translate(${c},${c - 46})" fill="#3A2A24" fill-opacity=".65"/>`;
  return svg('0 0 140 140', content, defs);
}

// ---------------------------------------------------------------- HOME (logo)
function buildHome(pressed) {
  const ink = pressed ? '#FF5A1F' : '#262626';
  const defs = blur('fBlur1', 1.2) + blur('fGlow', 4, 40) +
    rad('gDisc', [[0, '#FFFFFF'], [0.75, '#F2F0EF'], [1, '#CFCAC7']], '45%', '38%', '65%');
  const eagle = `<g transform="translate(32,32)">` +
    `<path d="M-1.5,-10.2 C-8.6,-8.6 -12.4,-1.8 -10.8,4.8 C-9.5,10 -4.6,12.6 0.8,12.2 C-4.8,9.8 -7.2,4.4 -5.8,-0.6 C-4.8,-4.4 -1.6,-6.6 2.2,-6.9 Z" fill="${ink}"/>` +
    `<path d="M-6.4,-8.2 C-2.2,-12.4 6.4,-12.2 10.4,-6.8" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>` +
    `<circle cx="-4.4" cy="-10.6" r="1.1" fill="${ink}"/><circle cx="1.2" cy="-12.1" r="1.1" fill="${ink}"/>` +
    `<path d="M1,-3.8 C6,-6.2 10.4,-4.2 12.6,-0.6 C9,-0.1 6.2,1.5 4.6,4.2" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<path d="M3.8,-3.4 L7.2,-2.4 L4.6,-0.8 Z" fill="${ink}"/>` +
    `</g>`;
  const content =
    (pressed ? `<circle cx="32" cy="32" r="27" fill="#FFD7B0" fill-opacity=".95" filter="url(#fGlow)"/>` : `<circle cx="32" cy="33.5" r="22.6" fill="#000" fill-opacity=".35" filter="url(#fBlur1)"/>`) +
    `<circle cx="32" cy="32" r="22.4" fill="url(#gDisc)"/>` +
    `<circle cx="32" cy="32" r="22.4" fill="none" stroke="${pressed ? '#FFFFFF' : '#B9B2AE'}" stroke-width="1"/>` +
    `<circle cx="32" cy="32" r="18.4" fill="none" stroke="${ink}" stroke-width="3"/>` +
    eagle +
    `<path d="${arcPath(32, 32, 20.6, 205, 290)}" fill="none" stroke="#FFFFFF" stroke-opacity=".9" stroke-width="1.4" stroke-linecap="round"/>`;
  return svg('0 0 64 64', content, defs);
}

// ---------------------------------------------------------------- faixa RGB do painel (anima no CSS)
function buildRgb() {
  const defs = blur('fBlur2', 2, 20) +
    lin('gRgb', [[0, '#C13BFF'], [0.45, '#7A4DFF'], [1, '#2F7BFF']], 276, 0, 524, 0, ' gradientUnits="userSpaceOnUse"');
  const content = `<path d="${PANEL_GLOW}" fill="none" stroke="url(#gRgb)" stroke-width="5" stroke-opacity=".6" filter="url(#fBlur2)"/>` +
    `<path d="${PANEL_GLOW}" fill="none" stroke="url(#gRgb)" stroke-width="1.8" stroke-linecap="round"/>`;
  return svg('268 82 264 70', content, defs);
}

// ---------------------------------------------------------------- SELECT / START (botões redondos)
function buildSmall(icon, pressed) {
  const defs = COMMON_DEFS + blur('fGlow', 3, 50);
  const content = (pressed ? `<circle cx="18" cy="18" r="14.5" fill="#FFFFFF" fill-opacity=".95" filter="url(#fGlow)"/>` : '') + roundCap(18, 18, icon, pressed);
  return svg('0 0 36 36', content, defs);
}

// ---------------------------------------------------------------- monta tudo
fs.mkdirSync(ASSETS, { recursive: true });
fs.mkdirSync(DIST, { recursive: true });
const files = {
  'base.svg': buildBase(),
  'trigger-left.svg': buildTriggerLit(false),
  'trigger-right.svg': buildTriggerLit(true),
  'bumper-left.svg': buildBumperLit(false),
  'bumper-right.svg': buildBumperLit(true),
  'stick.svg': buildStick(false),
  'stick-pressed.svg': buildStick(true),
  'dpad-lit.svg': buildDpadLit(),
  'rgb.svg': buildRgb(),
  'home.svg': buildHome(false),
  'home-pressed.svg': buildHome(true),
  'select.svg': buildSmall('view', false),
  'select-pressed.svg': buildSmall('view', true),
  'start.svg': buildSmall('menu', false),
  'start-pressed.svg': buildSmall('menu', true),
};
for (const L of ['A', 'B', 'X', 'Y']) {
  files[`button-${L.toLowerCase()}.svg`] = buildFaceButton(L, false);
  files[`button-${L.toLowerCase()}-pressed.svg`] = buildFaceButton(L, true);
}
for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(ASSETS, name), content);

const uri = (name) => `url("data:image/svg+xml;base64,${Buffer.from(files[name]).toString('base64')}")`;
const box = (l, t, w, h) => `left: ${l}px; top: ${t}px; width: ${w}px; height: ${h}px;`;
const c64 = ([x, y]) => box(x - 32, y - 32, 64, 64);

const css = `/*
 * GamePad Viewer — skin "Tarantula 8K" (laranja)
 * Uso: https://overlay.gamepadviewer.com/?p=1&css=<link deste arquivo>
 * Tamanho da skin: 800 x 600 px (no OBS, use uma fonte de navegador 800x600 ou ajuste com &sc=0.5 etc.)
 * Gerado por build.js — edite lá e rode "node build.js" de novo.
 */

.controller.custom {
  width: 800px;
  height: 600px;
  background: ${uri('base.svg')} no-repeat 0 0 / 800px 600px;
}
.controller.custom.disconnected { filter: grayscale(1) brightness(.9); opacity: .5; }
.controller.custom.disconnected div { display: none; }

.custom .triggers, .custom .bumpers, .custom .arrows, .custom .abxy, .custom .sticks, .custom .dpad {
  position: absolute; left: 0; top: 0; width: 0; height: 0;
}
.custom .touchpad, .custom .wheels, .custom .fstick, .custom .clear, .custom .trigger-button { display: none; }

/* Faixa RGB embaixo do painel preto: troca de cor devagar, como a luz do controle.
   Para deixar parada, acrescente no CSS personalizado do OBS:  .quadrant { animation: none !important; } */
.custom .quadrant {
  position: absolute; display: block;
  ${box(268, 82, 264, 70)}
  background: ${uri('rgb.svg')} no-repeat center / 100% 100%;
  animation: tarantula8k-rgb 9s linear infinite;
}
@keyframes tarantula8k-rgb { from { filter: hue-rotate(0deg); } to { filter: hue-rotate(360deg); } }

.custom .trigger, .custom .bumper, .custom .button, .custom .stick, .custom .face, .custom .meta, .custom .back, .custom .start {
  position: absolute;
  display: block;
  background-repeat: no-repeat;
  background-position: center;
  background-size: 100% 100%;
}

/* Gatilhos (LT/RT): a opacidade acompanha a força do gatilho */
.custom .trigger { opacity: 0; }
.custom .trigger.left  { ${box(145, 5, 125, 95)} background-image: ${uri('trigger-left.svg')}; }
.custom .trigger.right { ${box(530, 5, 125, 95)} background-image: ${uri('trigger-right.svg')}; }

/* Bumpers (LB/RB) */
.custom .bumper { opacity: 0; }
.custom .bumper.pressed { opacity: 1; }
.custom .bumper.left  { ${box(136, 68, 130, 54)} background-image: ${uri('bumper-left.svg')}; }
.custom .bumper.right { ${box(534, 68, 130, 54)} background-image: ${uri('bumper-right.svg')}; }

/* ABXY */
.custom .button { transition: transform .05s ease-out; }
.custom .button.pressed { transform: translateY(1.5px) scale(.93); }
.custom .button.a { ${c64(P.abxy.a)} background-image: ${uri('button-a.svg')}; }
.custom .button.b { ${c64(P.abxy.b)} background-image: ${uri('button-b.svg')}; }
.custom .button.x { ${c64(P.abxy.x)} background-image: ${uri('button-x.svg')}; }
.custom .button.y { ${c64(P.abxy.y)} background-image: ${uri('button-y.svg')}; }
.custom .button.a.pressed { background-image: ${uri('button-a-pressed.svg')}; }
.custom .button.b.pressed { background-image: ${uri('button-b-pressed.svg')}; }
.custom .button.x.pressed { background-image: ${uri('button-x-pressed.svg')}; }
.custom .button.y.pressed { background-image: ${uri('button-y-pressed.svg')}; }

/* Analógicos: o GPV move com margin e inclina com transform; L3/R3 acendem o anel */
.custom .stick { width: 112px; height: 112px; background-image: ${uri('stick.svg')}; }
.custom .stick.left  { left: ${P.stickL[0] - 56}px; top: ${P.stickL[1] - 56}px; }
.custom .stick.right { left: ${P.stickR[0] - 56}px; top: ${P.stickR[1] - 56}px; }
.custom .stick.pressed { background-image: ${uri('stick-pressed.svg')}; }

/* D-pad: uma imagem do braço de cima, girada para cada direção */
.custom .face { ${box(P.dpad[0] - 70, P.dpad[1] - 70, 140, 140)} opacity: 0; background-image: ${uri('dpad-lit.svg')}; }
.custom .face.pressed { opacity: 1; }
.custom .face.right { transform: rotate(90deg); }
.custom .face.down  { transform: rotate(180deg); }
.custom .face.left  { transform: rotate(270deg); }

/* Home (logo) */
.custom .meta { ${c64(P.home)} background-image: ${uri('home.svg')}; transition: transform .05s ease-out; }
.custom .meta.pressed { background-image: ${uri('home-pressed.svg')}; transform: scale(.95); }

/* Select (View) e Start (Menu) */
.custom .back, .custom .start { width: 36px; height: 36px; transition: transform .05s ease-out; }
.custom .back  { left: ${P.back[0] - 18}px; top: ${P.back[1] - 18}px; background-image: ${uri('select.svg')}; }
.custom .start { left: ${P.start[0] - 18}px; top: ${P.start[1] - 18}px; background-image: ${uri('start.svg')}; }
.custom .back.pressed  { background-image: ${uri('select-pressed.svg')}; transform: scale(.92); }
.custom .start.pressed { background-image: ${uri('start-pressed.svg')}; transform: scale(.92); }
`;
fs.writeFileSync(path.join(DIST, 'tarantula-8k.css'), css);
console.log('OK:', Object.keys(files).length, 'SVGs em assets/, CSS com', (css.length / 1024).toFixed(1), 'KB em tarantula-8k.css');
