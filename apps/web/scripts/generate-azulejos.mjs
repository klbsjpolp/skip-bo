// Draws the tiles of the Azulejos theme (`theme-azulejos`) into
// `src/themes/textures/azulejos/`: the wall of cobalt-on-white tiles behind the
// board, the card back, the painted ornament every card face is masked with,
// and the rosette and confetti of the victory.
// Pure geometry, no randomness: a run gives the same files byte for byte.
//   node apps/web/scripts/generate-azulejos.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

// A URL, not its `.pathname`: that keeps a space in the path as `%20`.
const OUT = new URL('../src/themes/textures/azulejos/', import.meta.url);

const n = (v) => Number(v.toFixed(2));

/** `count` elliptic petals around (cx, cy), their centres `radius` away. */
const petals = (cx, cy, count, radius, rx, ry, fill, rot0 = 0) =>
  Array.from({ length: count }, (_, i) => {
    const angle = rot0 + (i * 360) / count;
    return `<ellipse cx='${n(cx)}' cy='${n(cy - radius)}' rx='${rx}' ry='${ry}' fill='${fill}' transform='rotate(${n(angle)} ${n(cx)} ${n(cy)})'/>`;
  }).join('');

/** A star of `points` points between radii r1 (tips) and r2 (notches). */
const star = (cx, cy, r1, r2, points, fill, rot = 0) => {
  const pts = Array.from({ length: 2 * points }, (_, i) => {
    const r = i % 2 === 0 ? r1 : r2;
    const a = ((rot + (i * 180) / points - 90) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  });
  return `<polygon points='${pts.join(' ')}' fill='${fill}'/>`;
};

const svg = (attrs, body) => `<svg xmlns='http://www.w3.org/2000/svg' ${attrs}>${body}</svg>\n`;

// Cobalt on tin-white glaze, the Lisbon classic.
const tile = {
  glaze: '#f7f5ef',
  corner: '#2f5fae',
  cornerCore: '#173a7a',
  line: '#4a74b8',
  leaf: '#6f93cc',
  petal: '#2f5fae',
  star: '#173a7a',
  grout: '#d6d2c6',
};
const back = { ground: '#1d4594', ink: '#f3f1ea', ink2: '#9fb8e6', grout: '#0f2c66' };

/** One 96px wall tile: quarter rosettes on its corners join into whole rosettes across four tiles. */
const wall = () => {
  const s = 96;
  const c = s / 2;
  const g = [`<rect width='${s}' height='${s}' fill='${tile.glaze}'/>`];
  for (const [x, y] of [
    [0, 0],
    [s, 0],
    [0, s],
    [s, s],
  ]) {
    g.push(`<circle cx='${x}' cy='${y}' r='22' fill='${tile.corner}'/>`);
    g.push(petals(x, y, 8, 15, 4.2, 7.5, tile.glaze, 22.5));
    g.push(`<circle cx='${x}' cy='${y}' r='6' fill='${tile.cornerCore}'/>`);
  }
  // Half motifs on each edge, made whole by the neighbouring tile.
  for (const [x, y] of [
    [c, 0],
    [0, c],
    [c, s],
    [s, c],
  ]) {
    g.push(`<circle cx='${x}' cy='${y}' r='7' fill='none' stroke='${tile.line}' stroke-width='2'/>`);
    g.push(`<circle cx='${x}' cy='${y}' r='2.6' fill='${tile.line}'/>`);
  }
  for (const a of [45, 135, 225, 315]) {
    g.push(
      `<ellipse cx='${c}' cy='${c - 25}' rx='3.4' ry='7' fill='${tile.leaf}' transform='rotate(${a} ${c} ${c})'/>`,
    );
  }
  g.push(`<circle cx='${c}' cy='${c}' r='21' fill='none' stroke='${tile.line}' stroke-width='1.6'/>`);
  g.push(petals(c, c, 8, 11, 4.6, 8.5, tile.petal));
  g.push(star(c, c, 8, 4, 8, tile.star));
  g.push(`<circle cx='${c}' cy='${c}' r='2.8' fill='${tile.glaze}'/>`);
  // Grout on two edges is enough once tiled.
  g.push(`<path d='M0 0.5H${s}M0.5 0V${s}' stroke='${tile.grout}' stroke-width='1.4'/>`);
  return svg(`width='${s}' height='${s}' viewBox='0 0 ${s} ${s}'`, g.join(''));
};

/** Card back: 2 x 3 small tiles, white rosettes on cobalt. */
const cardBack = () => {
  const w = 80;
  const h = 120;
  const t = 40;
  const g = [`<rect width='${w}' height='${h}' fill='${back.ground}'/>`];
  for (let col = 0; col < 2; col++) {
    for (let row = 0; row < 3; row++) {
      const x0 = col * t;
      const y0 = row * t;
      const cx = x0 + t / 2;
      const cy = y0 + t / 2;
      g.push(`<circle cx='${cx}' cy='${cy}' r='13' fill='none' stroke='${back.ink2}' stroke-width='1'/>`);
      g.push(petals(cx, cy, 8, 7.5, 2.6, 5, back.ink));
      g.push(star(cx, cy, 5, 2.4, 8, back.ink2));
      g.push(`<circle cx='${cx}' cy='${cy}' r='1.6' fill='${back.ground}'/>`);
      for (const [x, y] of [
        [x0, y0],
        [x0 + t, y0],
        [x0, y0 + t],
        [x0 + t, y0 + t],
      ]) {
        g.push(`<circle cx='${x}' cy='${y}' r='6' fill='${back.ink}' opacity='.9'/>`);
        g.push(`<circle cx='${x}' cy='${y}' r='2.4' fill='${back.ground}'/>`);
      }
    }
  }
  g.push(`<path d='M${t} 0V${h}' stroke='${back.grout}' stroke-width='0.8'/>`);
  for (const k of [1, 2]) g.push(`<path d='M0 ${k * t}H${w}' stroke='${back.grout}' stroke-width='0.8'/>`);
  return svg(`width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'`, g.join(''));
};

/** Mask for a card face (white = painted): a double frame, corner quarter-rosettes, two edge dots. */
const cardOrnament = () => {
  const w = 100;
  const h = 140;
  const g = [
    `<rect x='5' y='5' width='${w - 10}' height='${h - 10}' rx='3' fill='none' stroke='#fff' stroke-width='1.6'/>`,
    `<rect x='8.5' y='8.5' width='${w - 17}' height='${h - 17}' rx='2' fill='none' stroke='#fff' stroke-width='0.7'/>`,
  ];
  for (const [x, y, a0] of [
    [5, 5, 90],
    [w - 5, 5, 180],
    [5, h - 5, 0],
    [w - 5, h - 5, 270],
  ]) {
    // A quarter rosette, its three petals turned towards the centre of the card.
    for (let i = 0; i < 3; i++) {
      g.push(
        `<ellipse cx='${x}' cy='${y - 10}' rx='2.6' ry='5.4' fill='#fff' transform='rotate(${a0 + 15 + i * 30} ${x} ${y})'/>`,
      );
    }
    g.push(`<circle cx='${x}' cy='${y}' r='3.2' fill='#fff'/>`);
  }
  for (const y of [5, h - 5]) g.push(`<circle cx='${w / 2}' cy='${y}' r='3.4' fill='#fff'/>`);
  return svg(`width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'`, g.join(''));
};

/** Victory emblem: one large rosette on a framed tile. */
const rosette = () => {
  const c = 100;
  const g = [
    `<rect x='14' y='14' width='172' height='172' rx='6' fill='${tile.glaze}' stroke='${tile.line}' stroke-width='4'/>`,
    `<rect x='24' y='24' width='152' height='152' rx='3' fill='none' stroke='${tile.line}' stroke-width='1.5'/>`,
    `<circle cx='${c}' cy='${c}' r='70' fill='${tile.corner}'/>`,
    petals(c, c, 16, 52, 9, 18, tile.glaze, 11.25),
    petals(c, c, 8, 38, 11, 22, tile.petal),
    star(c, c, 30, 14, 8, tile.star, 22.5),
    `<circle cx='${c}' cy='${c}' r='10' fill='${tile.glaze}'/>`,
    `<circle cx='${c}' cy='${c}' r='5' fill='${tile.cornerCore}'/>`,
  ];
  for (const [x, y] of [
    [24, 24],
    [176, 24],
    [24, 176],
    [176, 176],
  ]) {
    g.push(`<circle cx='${x}' cy='${y}' r='9' fill='${tile.leaf}'/>`);
  }
  return svg(`viewBox='0 0 200 200'`, g.join(''));
};

/** Victory pattern: small rosettes and lozenges. */
const confetti = () =>
  svg(
    `width='56' height='56' viewBox='0 0 56 56'`,
    [
      petals(14, 14, 6, 4.5, 1.8, 3.4, tile.petal),
      `<circle cx='14' cy='14' r='1.6' fill='${tile.star}'/>`,
      `<rect x='38' y='38' width='8' height='8' fill='${tile.corner}' transform='rotate(45 42 42)'/>`,
      `<circle cx='42' cy='14' r='1.6' fill='${tile.leaf}'/>`,
      `<circle cx='14' cy='42' r='1.6' fill='${tile.cornerCore}'/>`,
    ].join(''),
  );

mkdirSync(OUT, { recursive: true });
const files = {
  'azulejo-wall.svg': wall(),
  'azulejo-back.svg': cardBack(),
  'azulejo-card-ornament.svg': cardOrnament(),
  'azulejo-rosette.svg': rosette(),
  'azulejo-confetti.svg': confetti(),
};
for (const [name, content] of Object.entries(files)) {
  writeFileSync(new URL(name, OUT), content);
}
