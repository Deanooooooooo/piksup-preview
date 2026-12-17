// The street is drawn in world units. The same geometry is used for both
// themes, for the moving street and for the six static views.
import * as T from './vendor/three.module.min.js';

const inks = [
  [
    '#122f5e',
    '#22406e',
    '#556c95',
    '#7086ac',
    '#8799ba',
    '#a2b3cf',
    '#b9c6dc',
    '#cdd8e9',
    '#dde4f0',
    '#e9eef6',
    '#f3f5fa',
    '#a2b3cf',
    '#b9c6dc', // window, reflection
    '#e1e7f1',
    '#ecf0f6', // near and far hills
    '#cdd8e9',
    '#b9c6dc',
    '#e9eef6',
    '#f3f5fa', // street, shadows, paving and dashes
  ],
  [
    '#091b3d',
    '#122f5e',
    '#203e72',
    '#2a4b8d',
    '#3c5989',
    '#4b6897',
    '#5e79a4',
    '#7089af',
    '#8299bd',
    '#9eb2d0',
    '#bdcde4',
    '#c9d8ee',
    '#dce7f7',
    '#20365b',
    '#192c50',
    '#20365b',
    '#263f68',
    '#38537e',
    '#7089af',
  ],
];
const spacing = 562;
const signHeight = 64;
// Coordinates include the outer frame. Lettering shares one atlas across lots.
const signs = [
  {
    title: 'Plumbing & Heating', name: 'RIVERSIDE', width: 304, y: 134, size: 28,
    icon: 'M12 1C9 5 3 10 3 14A9 9 0 0 0 21 14C21 10 15 5 12 1Z M12 7V20 M6.8 10.5L17.2 16.5 M6.8 16.5L17.2 10.5 M10 9L12 10.5L14 9 M10 18L12 16.5L14 18',
  },
  {
    title: 'Auto Sales & Service', width: 258, x: -28, y: 114, size: 26,
    icon: 'M3 11L5.5 5.5Q6 4.5 7.5 4.5H16.5Q18 4.5 18.5 5.5L21 11 M3 11H21L22 13V18H2V13Z M4 18V20 M20 18V20 M5.5 14.5H7 M17 14.5H18.5 M2 9H4 M20 9H22',
  },
  {
    title: 'Hotel', name: 'OAK STREET', width: 156, y: 222, size: 43,
    icon: 'M2 5V20 M22 20V14H2 M5 14V9H9Q11 9 11 11V14 M11 9H19Q22 9 22 12V14 M2 17H22',
  },
  {
    title: 'Insurance', name: 'MAIN STREET', width: 206, y: 141, z: 40, size: 32,
    icon: 'M12 2Q16 5 21 5V10Q21 17 12 22Q3 17 3 10V5Q8 5 12 2Z M8 11L11 14L16 9',
  },
  {
    title: 'Call Center', width: 282, y: 132, size: 39,
    icon: 'M3 14V11A9 9 0 0 1 21 11V16Q21 21 16 21H12 M3 11H7V17H5Q3 17 3 15Z M21 11H17V17H21',
  },
];

export function makeTown(canvas, night) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera();
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  const flat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  const batches = [];
  let root = 0,
    vertices = [],
    tones = [];
  const labels = [],
    uv = [];
  const palette = inks.map((list) => list.map((x) => new T.Color(x).toArray()));

  function finish(evening) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(tones.length * 3), 3));
    batches.push({ colors: g.attributes.color, index: new Uint8Array(tones), evening });
    scene.add(new T.Mesh(g, flat));
    vertices = [];
    tones = [];
  }
  function tri(c, a, b, d) {
    for (const p of [a, b, d]) vertices.push(p[0] + root, p[1], p[2]);
    tones.push(c, c, c);
  }
  function quad(c, a, b, d, e) {
    tri(c, a, b, d);
    tri(c, d, e, a);
  }
  function slab(c, x, y, z, w, d) {
    quad(c, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y, z - d], [x - w / 2, y, z - d]);
  }

  // Extrude a convex paper cutout. Only the front, sides and top can be
  // seen from the street. Keep the edges a single flat shade each.
  function cutout(c, points, z, depth = 0, side = c - 2, top = c + 1) {
    const front = points.map(([x, y]) => [x, y, z]);
    for (let i = 2; i < front.length; i++) tri(c, front[0], front[i - 1], front[i]);
    if (!depth) return;
    for (let i = 0; i < front.length; i++) {
      const a = front[i],
        b = front[(i + 1) % front.length];
      const tone = a[0] - b[0] > Math.abs(a[1] - b[1]) ? top : side;
      quad(tone, a, b, [b[0], b[1], z - depth], [a[0], a[1], z - depth]);
    }
  }
  // x centers, y starts at the bottom, z at the front face.
  function panel(c, x, y, z, w, h, r, depth, side, top) {
    const points = [];
    for (let i = 0; i < 4; i++) {
      const cx = x + (i === 0 || i === 3 ? 1 : -1) * (w / 2 - r);
      const cy = y + (i < 2 ? h - r : r);
      for (let j = 0; j <= 6; j++) {
        const a = ((i + j / 6) * Math.PI) / 2;
        points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
      }
    }
    cutout(c, points, z, depth, side, top);
  }
  function oval(c, x, y, z, rx, ry = rx) {
    const points = [];
    for (let i = 0; i < 40; i++) {
      const a = (i * Math.PI) / 20;
      points.push([x + rx * Math.cos(a), y + ry * Math.sin(a)]);
    }
    cutout(c, points, z);
  }

  function lettering() {
    const atlas = document.createElement('canvas');
    atlas.width = atlas.height = 2048;
    const ctx = atlas.getContext('2d');
    ctx.scale(4, 4);
    ctx.fillStyle = ctx.strokeStyle = '#fff';
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    signs.forEach(({ title, name, width, size, icon }, i) => {
      const rooftop = i === 2;
      const pad = rooftop ? 0 : 11;
      const symbol = i === 0 ? 44 : 39;
      const start = pad + symbol + 7;
      const space = width - start - pad;
      const center = start + space / 2;
      ctx.save();
      ctx.translate(0, i * 100 + signHeight / 2);
      if (name) {
        ctx.font = '700 17px Geist, Arial';
        ctx.letterSpacing = i === 0 ? '3px' : '1px';
        ctx.fillText(name, center, rooftop ? -21 : -15, space);
      }
      ctx.font = '730 ' + size + 'px Geist, Arial';
      ctx.letterSpacing = '-0.8px';
      ctx.fillText(title, center, name ? 9 : 0, space);
      ctx.translate(pad, (rooftop ? 8 : 0) - symbol / 2);
      ctx.scale(symbol / 24, symbol / 24);
      ctx.lineWidth = i === 0 ? 1.5 : 2;
      ctx.stroke(new Path2D(icon));
      ctx.restore();
    });
    const map = new T.CanvasTexture(atlas);
    map.colorSpace = T.SRGBColorSpace;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(labels, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const colors = new T.Float32BufferAttribute(new Float32Array(labels.length).fill(1), 3);
    g.setAttribute('color', colors);
    scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ map, transparent: true, vertexColors: true })));
    return colors;
  }
  const roofLetters = [];
  function sign(i) {
    const { width: w, x = 0, y, z = 10 } = signs[i];
    if (i === 2) {
      // Freestanding letters above the cornice.
      roofLetters.push(labels.length / 3);
      panel(3, 0, y, z, w + 10, 5, 1, 16);
    } else {
      panel(5, x, y, z - 2, w, signHeight, 3, 10, 2, 6);
      panel(0, x, y + 3, z - 1, w - 6, signHeight - 6, 1);
    }
    const l = root + x - w / 2,
      r = l + w,
      t = y + signHeight;
    labels.push(l, y, z, r, y, z, r, t, z, r, t, z, l, t, z, l, y, z);
    const u = w / 512,
      v = 1 - (i * 100) / 512,
      b = v - signHeight / 512;
    uv.push(0, b, u, b, u, v, u, v, 0, v, 0, b);
  }

  function landscape() {
    for (const i of [0, 1]) {
      const z = -1750 + i * 780;
      const ridge = (x) => 87 - i * 56 + 48 * Math.cos(0.0042 * x + i * 2) + 22 * Math.sin(0.007 * x);
      for (let x = -4000; x < 7000; x += 24) {
        quad(14 - i, [x, -400, z], [x + 24, -400, z], [x + 24, ridge(x + 24), z], [x, ridge(x), z]);
      }
    }
    slab(15, 1400, -5, 700, 7800, 1500);
    slab(17, 1400, 0, 215, 7800, 1000);
    quad(16, [-2500, -5, 215], [5300, -5, 215], [5300, 0, 215], [-2500, 0, 215]);
    for (let x = -1800; x < 4800; x += 145) slab(18, x, -4.8, 332, 72, 8);
    finish();
  }
  function tree(x, h) {
    const z = -36;
    const r = h * 0.27;
    panel(6, x, h * 0.28, z, r * 2, h * 0.72, r);
    panel(5, x, 0, z + 1, 7, h * 0.6, 3);
    quad(
      5,
      [x, h * 0.36, z + 1],
      [x + 16, h * 0.49, z + 1],
      [x + 13, h * 0.52, z + 1],
      [x, h * 0.42, z + 1],
    );
  }
  function building(w, h, c = 8) {
    slab(16, 5, 0.3, 30, w + 14, 110);
    panel(c, 0, -6, 0, w, h + 6, 12, 62, c - 2, 9);
  }
  function pane(x, w = 60, y = 24, h = 72, z = 6) {
    panel(10, x, y - 6, z - 2, w + 12, h + 12, 12);
    panel(11, x, y, z, w, h, 7);
    // A single sliver of reflected sky, inset from the rounded corners.
    const left = x - w / 2 + Math.max(5, w * 0.15 - 5);
    const span = Math.min(w * 0.49, h * 0.6);
    quad(
      12,
      [left, y, z + 0.2],
      [left + 14, y, z + 0.2],
      [left + span + 14, y + h, z + 0.2],
      [left + span, y + h, z + 0.2],
    );
  }
  function door(x, w = 52, handle = 1) {
    panel(10, x, -6, 4, w + 12, 108, 11);
    panel(3, x, -6, 5, w, 102, 7);
    panel(6, x, 31, 6, w - 14, 58, 4);
    panel(10, x + handle * (w / 2 - 11), 34, 7, 4, 16, 2);
    panel(6, x, 0, 13, w + 24, 6, 3, 13, 5, 7);
  }
  function van(x, plumbing = false) {
    const z = 84;
    slab(16, x, 0.5, z + 6, 125, 53);
    const body = [
      [58, 14],
      [58, 52],
      [55, 58],
      [48, 61],
      [-28, 61],
      [-35, 59],
      [-40, 54],
      [-56, 32],
      [-60, 14],
    ];
    cutout(
      10,
      body.map(([a, y]) => [x + a, y]),
      z,
      37,
      7,
      9,
    );
    cutout(
      3,
      [
        [x - 48, 34],
        [x - 19, 34],
        [x - 19, 54],
        [x - 33, 54],
      ],
      z + 1,
    );
    panel(5, x, 11, z + 1, 122, 8, 4);
    panel(5, x - 24, 26, z + 1, 10, 4, 2);
    if (plumbing) {
      oval(5, x + 20, 35, z + 1, 10);
      tri(5, [x + 11, 39, z + 1], [x + 29, 39, z + 1], [x + 20, 53, z + 1]);
    }
    for (const a of [-37, 34]) {
      oval(2, x + a, 11, z + 2, 11);
      oval(7, x + a, 11, z + 3, 5);
    }
  }
  // After-hours glass stays dark in both themes. The light moves with the phone.
  function closedDoor(x) {
    panel(4, x, -4, 3, 54, 105, 3);
    panel(2, x, -4, 4, 46, 101, 2);
    panel(1, x, 20, 5, 36, 71, 2);
    panel(6, x + 14, 33, 6, 3, 14, 1);
    panel(5, x, 0, 10, 64, 5, 2, 10);
  }
  function bay(x, w, h) {
    panel(2, x, -4, 2, w, h + 4, 3);
    panel(4, x, 2, 3, w - 10, h - 7, 1);
    for (let j = 1; j < 5; j++) panel(3, x, h * j / 5, 4, w - 10, 2, 0);
    for (const column of [-1, 0, 1]) {
      panel(1, x + column * w * 0.27, h * 0.65, 5, w * 0.22, h * 0.12, 2);
    }
  }
  function plumbing() {
    building(424, 174, 6);
    // A raised, capped parapet above two roll-up doors and the office.
    panel(6, 0, 153, 1, 346, 55, 3, 64, 4, 7);
    panel(4, 0, 205, 5, 354, 7, 1, 70);
    panel(5, 0, 116, 5, 428, 7, 1, 14);
    for (const x of [-145, -30]) bay(x, 104, 106);
    panel(4, 77, 18, 4, 72, 84, 11);
    panel(1, 77, 24, 6, 60, 72, 7);
    closedDoor(159);
    van(-136, true);
  }
  function car(x, z, body) {
    slab(16, x, 0.5, z + 6, 136, 49);
    const shape = (c, points, offset, depth) =>
      cutout(c, points.map(([dx, y]) => [x + dx, y]), z + offset, depth, 5, 8);
    shape(body, [[-48, 23], [-23, 45], [-17, 47], [19, 47], [26, 45], [49, 23]], 0, 34);
    shape(2, [[-38, 25], [-20, 42], [-6, 42], [-6, 25]], 1);
    shape(2, [[-1, 25], [-1, 42], [20, 42], [38, 25]], 1);
    shape(body, [[-66, 10], [-65, 21], [-59, 25], [47, 25], [63, 20], [66, 10]], 2, 36);
    panel(4, x, 8, z + 3, 132, 5, 2);
    panel(10, x + 54, 17, z + 3, 13, 4, 2);
    for (const a of [-41, 40]) {
      oval(1, x + a, 11, z + 4, 11);
      oval(6, x + a, 11, z + 5, 5);
    }
  }
  function dealership() {
    building(458, 127, 6);
    panel(7, -37, 104, 1, 384, 80, 3, 65, 5, 8);
    panel(4, -37, 104, 15, 396, 7, 1, 28);
    // Continuous showroom glazing with narrow mullions and a side bay.
    panel(1, -48, 6, 2, 342, 96, 1);
    for (const x of [-152, -74, 44]) panel(4, x, 5, 3, 5, 98, 1);
    closedDoor(-34);
    bay(177, 82, 98);
    car(66, 86, 9);
  }
  function hotel() {
    building(348, 219, 6);
    panel(5, 0, 213, 6, 362, 9, 2, 78);
    panel(7, 0, 0, 1, 348, 104, 2);
    for (const y of [114, 167]) {
      for (const x of [-138, -69, 0, 69, 138]) {
        panel(7, x, y - 3, 2, 40, 43, 3);
        panel((x === -69 || x === 138) === (y === 114) ? 10 : 2, x, y, 3, 34, 37, 2);
      }
    }
    pane(-119);
    pane(119);
    for (const x of [-24, 24]) door(x, 44, -Math.sign(x));
    for (const x of [-62, 62]) panel(5, x, 0, 34, 6, 94, 1, 6);
    panel(3, 0, 91, 40, 146, 12, 2, 42, 2, 4);
  }
  function insurance() {
    building(278, 162, 6);
    cutout(4, [[-145, 153], [145, 153], [91, 226], [-91, 226]], 5, 76, 3, 5);
    panel(3, 0, 149, 7, 290, 7, 1, 9);
    // Project the sign from a pair of steel brackets over a slim awning.
    for (const x of [-78, 78]) {
      panel(2, x, 215, 43, 7, 6, 1, 44);
      panel(2, x, 199, 36, 5, 18, 1);
    }
    panel(5, -50, 15, 2, 140, 90, 4);
    panel(1, -50, 20, 3, 130, 80, 8);
    closedDoor(79);
    quad(4, [-141, 113, 24], [141, 113, 24], [134, 128, 1], [-134, 128, 1]);
    panel(3, 0, 107, 25, 282, 7, 1, 6);
  }
  function office() {
    building(400, 183, 7);
    panel(6, 0, 162, -14, 324, 119, 18, 83, 4, 7);
    pane(0, 280, 224, 36, -8);
    pane(-126);
    for (const x of [-31, 31]) door(x, 54, -Math.sign(x));
    pane(126);
  }
  function house() {
    building(262, 112, 9);
    tri(9, [-131, 109, 1], [131, 109, 1], [0, 224, 1]);
    for (const s of [-1, 1]) {
      const x = s * 139;
      quad(3, [0, 232, 10], [x, 111, 10], [x, 111, -90], [0, 232, -90]);
      quad(3, [0, 232, 10], [x, 111, 10], [x, 103, 10], [0, 217, 10]);
      pane(s * 86, 52, 27, 60);
    }
    panel(4, 0, 100, 14, 284, 12, 6, 16, 3, 5);
    pane(0, 48, 124, 54);
    door(0, 48);
    van(169, true);
  }
  landscape();
  for (let i = -3; i < 9; i++) {
    root = i * spacing;
    const k = (i + 6) % 6;
    if (k === 0 || k === 2 || k === 4) tree(k === 2 ? -266 : -spacing / 2, k === 2 ? 104 : 122);
    const first = tones.length;
    [plumbing, dealership, hotel, insurance, office, house][k]();
    const evening = k < 4 ? { lot: i, first, end: tones.length } : null;
    if (k < 5) sign(k);
    finish(evening);
  }
  const letterColors = lettering();
  function paint(dark) {
    night = dark;
    const pal = palette[+dark];
    // The hotel letters are silhouetted against the sky, reversed at night.
    for (const first of roofLetters) {
      for (let i = first; i < first + 6; i++) letterColors.setXYZ(i, ...(dark ? [1, 1, 1] : pal[0]));
    }
    letterColors.needsUpdate = true;
    for (const { colors, index, evening } of batches) {
      for (let i = 0; i < index.length; i++) colors.array.set(pal[index[i]], i * 3);
      colors.needsUpdate = true;
      if (evening) evening.amount = 0;
    }
  }
  // Fade the approaching evening facade one step down the daytime ramp.
  // Leave the sign, trees, street and night palette alone.
  function dusk(position) {
    const day = palette[0];
    for (const { colors, index, evening } of batches) {
      if (!evening) continue;
      const amount = Math.max(0, 1 - Math.abs(position - evening.lot));
      if (amount === evening.amount) continue;
      evening.amount = amount;
      for (let i = evening.first; i < evening.end; i++) {
        const c = index[i];
        if (c < 3 || c > 9) continue;
        for (let j = 0; j < 3; j++) {
          colors.array[i * 3 + j] = day[c][j] + amount * (day[c - 1][j] - day[c][j]);
        }
      }
      colors.needsUpdate = true;
    }
  }
  paint(night);
  let w, h;
  function size(width, height, dpr) {
    w = width;
    h = height;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
  }
  function draw(position, zoom = 1) {
    if (!night) dusk(position);
    const ratio = h / 440,
      f = 1340 * ratio * zoom;
    camera.position.set(position * spacing, 240, 1340);
    camera.near = 50;
    camera.far = 4600;
    camera.fov = (360 / Math.PI) * Math.atan(h / (2 * f));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9] = (2 * (312 - 240 * zoom)) / 440 - 1;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.render(scene, camera);
  }
  return { draw, size, paint };
}
