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
const signs = [
  [
    'Heating & Air',
    404,
    'M12 1V23 M9 4L12 6.5L15 4 M9 20L12 17.5L15 20 M2.5 6.5L21.5 17.5 M3.6 10.6L7.2 9.25L6.6 5.4 M17.4 18.6L16.8 14.75L20.4 13.4 M2.5 17.5L21.5 6.5 M3.6 13.4L7.2 14.75L6.6 18.6 M17.4 5.4L16.8 9.25L20.4 10.6',
  ],
  [
    'Plumbing',
    342,
    'M12 2C10 5 4.5 10 4.5 14.5A7.5 7.5 0 0 0 19.5 14.5C19.5 10 14 5 12 2Z M8.5 14.5Q8.8 17.4 11.5 18',
  ],
  ['Inn', 208, 'M2 5V20 M22 20V14H2 M5 14V9H9Q11 9 11 11V14 M11 9H19Q22 9 22 12V14 M2 17H22'],
  [
    'Salon',
    274,
    'M9 6A3.5 3.5 0 1 1 2 6A3.5 3.5 0 1 1 9 6 M9 18A3.5 3.5 0 1 1 2 18A3.5 3.5 0 1 1 9 18 M8 8.5L21 20 M8 15.5L21 4',
  ],
  [
    'Call Center',
    382,
    'M3 14V11A9 9 0 0 1 21 11V16Q21 21 16 21H12 M3 11H7V17H5Q3 17 3 15Z M21 11H17V17H21',
  ],
];
const signHeight = 86;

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

  function finish() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(tones.length * 3), 3));
    batches.push([g, new Uint8Array(tones)]);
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

  // One row per business, shared by every copy of the lot and both themes.
  // Size the letters in world units to keep their proportions on every sign.
  function lettering() {
    const atlas = document.createElement('canvas');
    atlas.width = atlas.height = 2048;
    const ctx = atlas.getContext('2d');
    ctx.scale(4, 4);
    ctx.fillStyle = ctx.strokeStyle = '#fff';
    ctx.lineJoin = ctx.lineCap = 'round';
    signs.forEach(([title, width, icon], i) => {
      ctx.save();
      ctx.translate(width / 2, i * 100 + signHeight / 2);
      const size = i === 0 ? 46 : 50;
      ctx.font = '700 ' + size + 'px Geist, Arial';
      ctx.letterSpacing = '-1.6px';
      const left = -(ctx.measureText(title).width + 62) / 2;
      ctx.fillText(title, left + 62, size * 0.34);
      ctx.translate(left, -24);
      ctx.scale(2, 2);
      ctx.lineWidth = i === 0 ? 1.8 : 2.1;
      ctx.stroke(new Path2D(icon));
      ctx.restore();
    });
    const map = new T.CanvasTexture(atlas);
    map.colorSpace = T.SRGBColorSpace;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(labels, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ map, transparent: true })));
  }
  function sign(i) {
    const w = signs[i][1],
      y = 122;
    panel(0, 0, y, 10, w, signHeight, 15, 11, 1, 2);
    const l = root - w / 2,
      r = l + w,
      t = y + signHeight;
    labels.push(l, y, 11, r, y, 11, r, t, 11, r, t, 11, l, t, 11, l, y, 11);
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
  function heating() {
    building(424, 185);
    pane(-115, 132);
    door(-2);
    pane(77);
    pane(157);
    van(-117);
  }
  function plumbing() {
    building(362, 176, 9);
    const arch = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i * Math.PI) / 40;
      arch.push([165 * Math.cos(a), 173 + 64 * Math.sin(a)]);
    }
    cutout(7, arch, 1, 73, 6, 7);
    pane(-113);
    door(-20);
    pane(91, 112);
  }
  function inn() {
    building(348, 182);
    cutout(
      3,
      [
        [-184, 164],
        [184, 164],
        [133, 265],
        [-133, 265],
      ],
      3,
      92,
      2,
      4,
    );
    panel(4, 0, 157, 5, 374, 14, 7);
    oval(9, 0, 237, 6, 20);
    oval(5, 0, 237, 7, 13);
    for (const x of [-119, 119]) {
      oval(10, x, 81, 3, 36);
      oval(11, x, 81, 4, 30);
      pane(x);
    }
    door(0, 68);
  }
  function salon() {
    building(290, 178, 9);
    pane(-98);
    door(0);
    pane(98);
    quad(5, [-150, 116, 22], [150, 116, 22], [137, 132, 1], [-137, 132, 1]);
    quad(4, [-150, 112, 23], [150, 112, 23], [150, 117, 23], [-150, 117, 23]);
    for (let x = -125; x <= 125; x += 50) oval(4, x, 112, 23, 25, 6);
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
    [heating, plumbing, inn, salon, office, house][k]();
    if (k < 5) sign(k);
    finish();
  }
  lettering();
  function paint(dark) {
    const pal = palette[+dark];
    for (const [geo, index] of batches) {
      const attribute = geo.attributes.color;
      for (let i = 0; i < index.length; i++) attribute.array.set(pal[index[i]], i * 3);
      attribute.needsUpdate = true;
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
