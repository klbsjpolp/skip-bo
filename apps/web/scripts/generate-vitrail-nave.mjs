// Draws `src/themes/textures/vitrail-nave.svg`, the nave behind the Vitrail
// board (`theme-glass`): a basilica of old sandstone whose columns rise like
// trunks and branch under the vault, parabolic arches receding to a great
// leaded window, and the coloured light of the windows falling on the stone —
// cool greens and blues on the left, reds and ambers on the right.
// The drawing is seeded, so a run gives the same file byte for byte.
//   node apps/web/scripts/generate-vitrail-nave.mjs
import { writeFileSync } from 'node:fs';
// A URL, not its `.pathname`: that keeps a space in the path as `%20`.
const OUT = new URL('../src/themes/textures/vitrail-nave.svg', import.meta.url);
const W = 1600,
  H = 1000;
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const f = (n) => Math.round(n);
const o = (n) => Number(n.toFixed(2));

const palettes = {
  dusk: {
    wallTop: '#3d3129',
    wallMid: '#2e251f',
    wallBot: '#120e0c',
    joint: '#000000',
    jointOp: 0.35,
    jointHi: '#ffdcb0',
    jointHiOp: 0.07,
    col: '#5c493a',
    colShade: '#33281f',
    colHi: '#8c7058',
    colBack: '#46382d',
    colBackShade: '#2a211a',
    node: '#6f5845',
    arch: '#5e4b3b',
    archShade: '#33281f',
    archDeep: '#221a15',
    archDeeper: '#15100d',
    ceil: '#c9a57a',
    glowOp: 0.6,
    shaftOp: 0.2,
    vignette: '#000000',
    vignetteOp: 0.6,
    floorOp: 0.5,
  },
};

function ashlar(p) {
  // Courses of sandstone blocks of irregular length, each joint cut with a
  // shadow under it and a lit lip above it. Four courses make a tile of 520 by
  // 96 units, repeated: the irregularity is wider than any screen shows of it.
  const TW = 520,
    TH = 96;
  let dark = '',
    lite = '';
  for (let y = 0; y < TH; y += 24) {
    dark += `M0 ${y + 0.5}H${TW}`;
    lite += `M0 ${y + 1.5}H${TW}`;
    let x = rnd() * 40;
    while (x < TW - 50) {
      dark += `M${f(x)} ${y}v24`;
      lite += `M${f(x + 1)} ${y}v24`;
      x += 46 + rnd() * 70;
    }
  }
  const tile = `<pattern id="ashlar" width="${TW}" height="${TH}" patternUnits="userSpaceOnUse"><path d="${dark}" stroke="${p.joint}" stroke-opacity="${p.jointOp}" fill="none"/><path d="${lite}" stroke="${p.jointHi}" stroke-opacity="${p.jointHiOp}" fill="none"/></pattern>`;
  // Some weathered blocks, darker or lighter than their neighbours.
  let patches = '';
  for (let i = 0; i < 70; i++) {
    const y = Math.floor(rnd() * (H / 24)) * 24;
    const x = rnd() * W;
    const w = 46 + rnd() * 60;
    const light = rnd() > 0.5;
    patches += `<rect x="${f(x)}" y="${y + 1}" width="${f(w)}" height="23" fill="${light ? p.jointHi : p.joint}" opacity="${((light ? 0.05 : 0.08) + rnd() * 0.06).toFixed(2)}"/>`;
  }
  return { tile, body: `${patches}<rect width="${W}" height="${H}" fill="url(#ashlar)"/>` };
}

// A tapered limb from (x1,y1) to (x2,y2), w1 wide at its foot and w2 at its head,
// lit on its left, in shade on its right, with fluting along it.
function limb(x1, y1, x2, y2, w1, w2, fill, shade, hi, flutes = 3) {
  const dx = x2 - x1,
    dy = y2 - y1,
    len = Math.hypot(dx, dy);
  const nx = -dy / len,
    ny = dx / len;
  const P = (x, y, w, s) => `${f(x + nx * w * s)} ${f(y + ny * w * s)}`;
  let g = `<path d="M${P(x1, y1, w1, -0.5)}L${P(x2, y2, w2, -0.5)}L${P(x2, y2, w2, 0.5)}L${P(x1, y1, w1, 0.5)}Z" fill="${fill}"/>`;
  // shade: the half facing away from the light (light comes from upper left)
  const sSide = nx > 0 ? 0.5 : -0.5;
  g += `<path d="M${P(x1, y1, w1, 0)}L${P(x2, y2, w2, 0)}L${P(x2, y2, w2, sSide)}L${P(x1, y1, w1, sSide)}Z" fill="${shade}" opacity="0.75"/>`;
  let fl = '';
  for (let i = 1; i <= flutes; i++) {
    const s = -0.5 + i / (flutes + 1);
    fl += `M${P(x1, y1, w1, s)}L${P(x2, y2, w2, s)}`;
  }
  g += `<path d="${fl}" stroke="${shade}" stroke-opacity="0.55" stroke-width="${f(Math.max(1, w2 * 0.06))}" fill="none"/>`;
  g += `<path d="M${P(x1, y1, w1, -sSide * 0.92)}L${P(x2, y2, w2, -sSide * 0.92)}" stroke="${hi}" stroke-opacity="0.6" stroke-width="${f(Math.max(1, w2 * 0.08))}"/>`;
  return g;
}
const knot = (x, y, r, p, fill) =>
  `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r)}" ry="${f(r * 0.62)}" fill="${fill}"/>` +
  `<ellipse cx="${f(x + r * 0.15)}" cy="${f(y + r * 0.12)}" rx="${f(r * 0.85)}" ry="${f(r * 0.45)}" fill="${p.colShade}" opacity="0.55"/>` +
  `<ellipse cx="${f(x - r * 0.25)}" cy="${f(y - r * 0.2)}" rx="${f(r * 0.45)}" ry="${f(r * 0.2)}" fill="${p.colHi}" opacity="0.55"/>`;

// A column that rises like a trunk and branches under the vault.
function treeColumn(cx, base, top, branchY, spread, p, back = false) {
  const fill = back ? p.colBack : p.col,
    shade = back ? p.colBackShade : p.colShade;
  let g = '';
  // plinth
  g += `<path d="M${f(cx - base * 0.75)} ${H}L${f(cx - base * 0.62)} ${H - 46}L${f(cx + base * 0.62)} ${H - 46}L${f(cx + base * 0.75)} ${H}Z" fill="${shade}"/>`;
  g += limb(cx, H - 40, cx, branchY, base, top, fill, shade, p.colHi, 5);
  // branches: two outer limbs and a central one, each with a second knot
  const kids = [
    [cx - spread, -40, 0.62],
    [cx - spread * 0.18, -40, 0.7],
    [cx + spread, -40, 0.62],
  ];
  for (const [tx, ty, k] of kids) {
    const mx = cx + (tx - cx) * 0.48,
      my = branchY + (ty - branchY) * 0.48;
    g += limb(cx, branchY, mx, my, top * k, top * k * 0.82, fill, shade, p.colHi, 3);
    g += limb(mx, my, tx, ty, top * k * 0.82, top * k * 0.62, fill, shade, p.colHi, 3);
    // the limb forks once more at its knot
    const side = tx < cx ? -1 : 1;
    g += limb(mx, my, mx + side * spread * 0.55, -40, top * k * 0.55, top * k * 0.4, fill, shade, p.colHi, 2);
    g += knot(mx, my, top * k * 0.75, p, back ? p.colBack : p.node);
  }
  g += knot(cx, branchY, top * 1.05, p, back ? p.colBack : p.node);
  return g;
}

// A parabolic arch: a quadratic curve is a parabola, so its control point is
// set from the apex wanted.
const para = (x0, x1, apex, base = H) => `M${x0} ${base}Q${(x0 + x1) / 2} ${2 * apex - base} ${x1} ${base}`;

function build(name) {
  const p = palettes[name];
  seed = 7;
  const glowA = [
    ['#1f8f6a', 18, 52, 30, 46],
    ['#2c5fd0', 8, 30, 26, 30], // east: cool greens and blues
    ['#c4223f', 84, 46, 28, 42],
    ['#e08a20', 94, 70, 24, 34], // west: reds and ambers
    ['#f2c94c', 50, 14, 22, 16],
  ];
  let defs = `<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.wallTop}"/><stop offset="0.55" stop-color="${p.wallMid}"/><stop offset="1" stop-color="${p.wallBot}"/></linearGradient>`;
  defs += `<radialGradient id="vig" cx="0.5" cy="0.42" r="0.75"><stop offset="0.45" stop-color="${p.vignette}" stop-opacity="0"/><stop offset="1" stop-color="${p.vignette}" stop-opacity="${p.vignetteOp}"/></radialGradient>`;
  glowA.forEach(([c], i) => {
    defs += `<radialGradient id="g${i}"><stop offset="0" stop-color="${c}" stop-opacity="1"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  });
  defs += `<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.wallBot}" stop-opacity="0"/><stop offset="1" stop-color="${p.wallBot}" stop-opacity="${p.floorOp + 0.25}"/></linearGradient>`;
  // the great window seen through the arch: bands of coloured glass
  defs += `<linearGradient id="win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6d77a"/><stop offset="0.3" stop-color="#e08a20"/><stop offset="0.55" stop-color="#2c8a6a"/><stop offset="0.8" stop-color="#2c5fd0"/><stop offset="1" stop-color="#1b2f6e"/></linearGradient>`;
  ['#2c9a72', '#3a6fe0', '#d4364f', '#e8a030'].forEach((c, i) => {
    defs += `<linearGradient id="s${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="${p.shaftOp}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`;
  });

  let body = `<rect width="${W}" height="${H}" fill="url(#wall)"/>`;
  const stone = ashlar(p);
  defs += stone.tile;
  body += stone.body;

  // Receding parabolic arches in the middle, the deepest one glazed.
  body += `<path d="${para(430, 1170, 40)}Z" fill="${p.archShade}"/>`;
  body += `<path d="${para(470, 1130, 70)}Z" fill="${p.arch}"/>`;
  body += `<path d="${para(530, 1070, 120)}Z" fill="${p.archShade}"/>`;
  body += `<path d="${para(560, 1040, 150)}Z" fill="${p.archDeep}"/>`;
  body += `<path d="${para(620, 980, 220)}Z" fill="${p.archDeeper}"/>`;
  // the window: a narrower parabola of glass, cut by stone mullions
  body += `<path d="${para(680, 920, 270, 760)}Z" fill="url(#win)" opacity="0.85"/>`;
  let mull = '';
  for (const x of [740, 800, 860]) mull += `M${x} 760V${f(270 + ((x - 800) / 120) ** 2 * 490)}`;
  for (const y of [400, 520, 640]) mull += `M660 ${y}H940`;
  let lead = '';
  for (let k = -12; k <= 12; k++) lead += `M${680 + k * 30} 260l300 500M${920 - k * 30} 260l-300 500`;
  let panes = '';
  const cols = ['#d4364f', '#3a6fe0', '#e8a030', '#2c9a72', '#f6d77a', '#6b2f8f'];
  for (let i = 0; i < 90; i++) {
    const x = 680 + rnd() * 240,
      y = 270 + rnd() * 490;
    panes += `<rect x="${f(x)}" y="${f(y)}" width="18" height="26" fill="${cols[i % cols.length]}" opacity="${o(0.25 + rnd() * 0.35)}"/>`;
  }
  body += `<clipPath id="wc"><path d="${para(680, 920, 270, 760)}Z"/></clipPath>`;
  body += `<g clip-path="url(#wc)">${panes}<path d="${lead}" stroke="${p.archDeeper}" stroke-opacity="0.7" stroke-width="2"/><path d="${mull}" stroke="${p.archDeeper}" stroke-width="7"/></g>`;
  body += `<path d="${para(680, 920, 270, 760)}" fill="none" stroke="${p.arch}" stroke-width="9"/>`;
  // a rose of glass above the arch, in the vault
  body += `<circle cx="800" cy="120" r="46" fill="${p.archDeeper}"/>`;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const c = ['#d4364f', '#3a6fe0', '#e8a030', '#2c9a72'][i % 4];
    body += `<circle cx="${f(800 + Math.cos(a) * 30)}" cy="${f(120 + Math.sin(a) * 30)}" r="11" fill="${c}" opacity="0.9"/>`;
  }
  body += `<circle cx="800" cy="120" r="13" fill="#f6d77a"/><circle cx="800" cy="120" r="46" fill="none" stroke="${p.arch}" stroke-width="6"/>`;

  // Back columns, smaller and dimmer, then the great front columns.
  for (const [x, s] of [
    [600, 1],
    [1000, -1],
    [250, 1],
    [1350, -1],
  ]) {
    body += treeColumn(x, 46, 30, 430, 150 * s, p, true);
  }
  for (const [x, sp] of [
    [90, 230],
    [420, 210],
    [1180, 210],
    [1510, 230],
  ]) {
    body += treeColumn(x, 96, 62, 330, sp, p);
  }

  // The vault: hyperboloid openings with ribs radiating from each, lit gold.
  for (const [x, y, r] of [
    [240, 46, 30],
    [500, 30, 26],
    [1100, 30, 26],
    [1360, 46, 30],
    [800, 10, 22],
  ]) {
    let rib = '';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      rib += `M${f(x + Math.cos(a) * r)} ${f(y + Math.sin(a) * r * 0.7)}L${f(x + Math.cos(a) * r * 3)} ${f(y + Math.sin(a) * r * 2.1)}`;
    }
    body += `<path d="${rib}" stroke="${p.colHi}" stroke-opacity="0.35" stroke-width="2"/>`;
    body += `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f(r * 0.7)}" fill="${p.ceil}" opacity="0.85"/>`;
    body += `<ellipse cx="${x}" cy="${y}" rx="${f(r * 0.5)}" ry="${f(r * 0.35)}" fill="#fff6e0"/>`;
  }

  // Coloured light from the windows: shafts falling from the vault, then
  // pools where they land on the stone.
  const shafts = [
    [0, 200, 0, 330, 0, -80, 1000, 160, 1000],
    [1, 330, 0, 420, 0, 60, 1000, 300, 1000],
    [2, 1270, 0, 1380, 0, 1520, 1000, 1290, 1000],
    [3, 1170, 0, 1250, 0, 1360, 1000, 1150, 1000],
  ];
  for (const [i, ...pts] of shafts) {
    body += `<path d="M${pts[0]} ${pts[1]}L${pts[2]} ${pts[3]}L${pts[4]} ${pts[5]}L${pts[6]} ${pts[7]}Z" fill="url(#s${i})"/>`;
  }
  glowA.forEach(([, cx, cy, rx, ry], i) => {
    body += `<ellipse cx="${f((cx / 100) * W)}" cy="${f((cy / 100) * H)}" rx="${f((rx / 100) * W)}" ry="${f((ry / 100) * H)}" fill="url(#g${i})" opacity="${o(p.glowOp * (i === 4 ? 0.7 : 0.55))}"/>`;
  });
  // the floor, and the vignette that keeps the edges quiet
  body += `<rect y="${H - 260}" width="${W}" height="260" fill="url(#floor)"/>`;
  body += `<rect width="${W}" height="${H}" fill="url(#vig)"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>\n`;
  writeFileSync(OUT, svg);
}
build('dusk');
