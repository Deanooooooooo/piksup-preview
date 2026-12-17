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
const corner = 12;
// A common mounting height and depth keep the fascias aligned in perspective.
const signY = 120, signZ = 10, signHeight = 60;
const navy = '#122f5e';
// Coordinates include the outer frame. Repeated lots share the same sign textures.
const signs = [
  {
    title: 'Plumbing & Heating', width: 326,
    icon: 'M12 1C9 5 3 10 3 14A9 9 0 0 0 21 14C21 10 15 5 12 1Z M12 7V20 M6.8 10.5L17.2 16.5 M6.8 16.5L17.2 10.5 M10 9L12 10.5L14 9 M10 18L12 16.5L14 18',
  },
  {
    title: 'Auto Sales & Service', width: 342,
    icon: 'M3 11L5.5 5.5Q6 4.5 7.5 4.5H16.5Q18 4.5 18.5 5.5L21 11 M3 11H21L22 13V18H2V13Z M4 18V20 M20 18V20 M5.5 14.5H7 M17 14.5H18.5 M2 9H4 M20 9H22',
  },
  {
    title: 'Hotel', width: 140,
    icon: 'M2 5V20 M22 20V14H2 M5 14V9H9Q11 9 11 11V14 M11 9H19Q22 9 22 12V14 M2 17H22',
  },
  {
    title: 'Insurance', width: 198,
    icon: 'M12 2Q16 5 21 5V10Q21 17 12 22Q3 17 3 10V5Q8 5 12 2Z M8 11L11 14L16 9',
  },
  {
    title: 'Call Center', width: 216,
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
  const palette = inks.map((list) => list.map((x) => new T.Color(x).toArray()));

  // Day glass and painted trim use the lighter end of the ramp. The
  // same meshes keep their original dark glass and frames at night.
  function shades(day, night) {
    palette[1].push(palette[1][night]);
    return palette[0].push(palette[0][day]) - 1;
  }
  const glass = shades(11, 1),
    reflection = shades(12, 1),
    frame = shades(10, 4),
    doorPaint = shades(3, 2),
    doorGlass = shades(6, 1),
    doorHandle = shades(10, 6),
    bayFrame = shades(4, 2),
    bayDoor = shades(7, 4),
    bayLine = shades(5, 3),
    bayGlass = shades(5, 1);
  const closedDoors = new Map();

  function finish() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(tones.length * 3), 3));
    batches.push({ colors: g.attributes.color, index: new Uint8Array(tones) });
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
    const l = x - w / 2, r = x + w / 2;
    const points = rounded([[l, z], [r, z], [r, z - d], [l, z - d]]);
    face(c, points.map(([u, v]) => [u, y, v]));
  }
  function face(c, points) {
    for (let i = 2; i < points.length; i++) tri(c, points[0], points[i - 1], points[i]);
  }

  // Extrude a convex paper cutout. Only the front, sides and top can be
  // seen from the street. Keep the edges a single flat shade each.
  function cutout(c, points, z, depth = 0, side = c - 2, top = c + 1) {
    const front = points.map(([x, y]) => [x, y, z]);
    face(c, front);
    if (!depth) return;
    for (let i = 0; i < front.length; i++) {
      const a = front[i],
        b = front[(i + 1) % front.length];
      const tone = a[0] - b[0] > Math.abs(a[1] - b[1]) ? top : side;
      quad(tone, a, b, [b[0], b[1], z - depth], [a[0], a[1], z - depth]);
    }
  }
  // Round each corner of a convex outline. Limit the inset on thin
  // details to leave a straight edge between the curves.
  function rounded(points) {
    const outline = [];
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i];
      const inset = ([u, v]) => {
        const d = Math.min(0.25, corner / Math.hypot(u - x, v - y));
        return [x + (u - x) * d, y + (v - y) * d];
      };
      const a = inset(points[(i + points.length - 1) % points.length]);
      const b = inset(points[(i + 1) % points.length]);
      for (let j = 0; j <= 4; j++) {
        const t = j / 4, u = 1 - t;
        outline.push([
          u * u * a[0] + 2 * t * u * x + t * t * b[0],
          u * u * a[1] + 2 * t * u * y + t * t * b[1],
        ]);
      }
    }
    return outline;
  }
  // x centers, y starts at the bottom, z at the front face.
  function panel(c, x, y, z, w, h, depth, side, top) {
    const l = x - w / 2, r = x + w / 2;
    cutout(c, rounded([[r, y + h], [l, y + h], [l, y], [r, y]]), z, depth, side, top);
  }

  // Draw at four times world size, including the frame, so all signs
  // keep the same stroke weight and the type never needs to stretch.
  function board(width, height, hanger = 0) {
    const canvas = document.createElement('canvas');
    canvas.width = width * 4;
    canvas.height = (height + hanger) * 4;
    const ctx = canvas.getContext('2d');
    ctx.scale(4, 4);
    ctx.translate(width / 2, hanger);
    ctx.strokeStyle = navy;
    ctx.lineWidth = 2;
    if (hanger) {
      ctx.beginPath();
      ctx.moveTo(-20, 1);
      ctx.lineTo(0, 1 - hanger);
      ctx.lineTo(20, 1);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.roundRect(1 - width / 2, 1, width - 2, height - 2, corner - 1);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = navy;
    ctx.textAlign = 'center';
    ctx.translate(0, height / 2);
    return ctx;
  }
  function placard(ctx) {
    const map = new T.CanvasTexture(ctx.canvas);
    map.colorSpace = T.SRGBColorSpace;
    const geometry = new T.PlaneGeometry(ctx.canvas.width / 4, ctx.canvas.height / 4);
    return new T.Mesh(geometry, new T.MeshBasicMaterial({ map, transparent: true }));
  }
  const boards = signs.map(({ title, width, icon }, i) => {
    const ctx = board(width, signHeight);
    const symbol = 38;
    ctx.font = '730 28px Geist, Arial';
    ctx.letterSpacing = '-0.8px';
    ctx.fillText(title, (symbol + 7) / 2, 10);
    ctx.translate(12 - width / 2, -symbol / 2);
    ctx.scale(symbol / 24, symbol / 24);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.lineWidth = i === 0 ? 1.5 : 2;
    ctx.stroke(new Path2D(icon));
    return placard(ctx);
  });
  const tag = board(68, 24, 14);
  tag.font = '800 14px Geist, Arial';
  tag.fillText('CLOSED', 0, 5);
  const closed = placard(tag);
  scene.add(closed);

  function sign(i) {
    const { width } = signs[i];
    panel(3, 0, signY + 1, signZ - 1, width - 2, signHeight - 2, 10, 3, 5);
    const face = boards[i].clone();
    face.position.set(root, signY + signHeight / 2, signZ);
    scene.add(face);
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
    const w = h * 0.24;
    cutout(6, rounded([
      [x - w, h * 0.28], [x + w, h * 0.28], [x + w, h * 0.68],
      [x + w * 0.45, h], [x - w * 0.45, h], [x - w, h * 0.68],
    ]), z);
    panel(5, x, 0, z + 1, 7, h * 0.6);
    cutout(5, rounded([
      [x, h * 0.36], [x + 16, h * 0.49], [x + 13, h * 0.52], [x, h * 0.42],
    ]), z + 1);
  }
  function building(w, h, c = 8) {
    slab(16, 5, 0.3, 30, w + 14, 110);
    panel(c, 0, -6, 0, w, h + 6, 62, c - 2, 9);
  }
  function pane(x, w = 60, y = 24, h = 72, z = 6) {
    panel(10, x, y - 6, z - 2, w + 12, h + 12);
    panel(11, x, y, z, w, h);
    glint(12, x, y, z, w, h);
  }
  function glint(color, x, y, z, w, h) {
    // A single sliver of reflected sky, inset from the rounded corners.
    const left = x - w / 2 + Math.max(5, w * 0.15 - 5);
    const span = Math.min(w * 0.49, h * 0.6);
    cutout(color, rounded([
      [left, y], [left + 14, y], [left + span + 14, y + h], [left + span, y + h],
    ]), z + 0.2);
  }
  function door(x, w = 52, handle = 1) {
    panel(10, x, -6, 4, w + 12, 108);
    panel(3, x, -6, 5, w, 102);
    panel(6, x, 31, 6, w - 14, 58);
    panel(10, x + handle * (w / 2 - 11), 34, 7, 4, 16);
    panel(6, x, 0, 13, w + 24, 6, 13, 5, 7);
  }
  function van(x, plumbing = false) {
    const z = 84;
    slab(16, x, 0.5, z + 6, 125, 53);
    cutout(10, rounded([
      [x + 58, 14], [x + 58, 61], [x - 35, 61], [x - 56, 32], [x - 60, 14],
    ]), z, 37, 7, 9);
    cutout(3, rounded([
      [x - 48, 34], [x - 19, 34], [x - 19, 54], [x - 33, 54],
    ]), z + 1);
    panel(5, x, 11, z + 1, 122, 8);
    panel(5, x - 24, 26, z + 1, 10, 4);
    if (plumbing) {
      cutout(5, rounded([
        [x + 20, 54], [x + 9, 36], [x + 13, 26], [x + 27, 26], [x + 31, 36],
      ]), z + 1);
    }
    for (const a of [-37, 34]) wheel(x + a, z + 2, 2, 7);
  }
  function wheel(x, z, tire, hub) {
    cutout(tire, rounded([
      [x - 5, 0], [x + 5, 0], [x + 11, 6], [x + 11, 16],
      [x + 5, 22], [x - 5, 22], [x - 11, 16], [x - 11, 6],
    ]), z);
    panel(hub, x, 6, z + 1, 10, 10);
  }
  function closedDoor(x) {
    closedDoors.set(root / spacing, root + x);
    panel(frame, x, -4, 3, 76, 105);
    panel(doorPaint, x, -4, 4, 66, 101);
    panel(doorGlass, x, 20, 5, 54, 71);
    panel(doorHandle, x + 22, 27, 6, 4, 15);
    panel(5, x, 0, 10, 84, 5, 10, 3, 6);
  }
  function bay(x, w, h) {
    panel(bayFrame, x, -4, 2, w, h + 4);
    panel(bayDoor, x, 2, 3, w - 10, h - 7);
    for (let j = 1; j < 5; j++) panel(bayLine, x, h * j / 5, 4, w - 10, 2);
    for (const column of [-1, 0, 1]) {
      panel(bayGlass, x + column * w * 0.27, h * 0.65, 5, w * 0.22, h * 0.12);
    }
  }
  function plumbing() {
    building(424, 174, 6);
    // A raised, capped parapet above two roll-up doors and the office.
    panel(6, 0, 153, 1, 358, 38, 64, 4, 7);
    panel(4, 0, 188, 5, 366, 7, 70);
    panel(5, 0, 109, 5, 428, 6, 14);
    for (const x of [-145, -30]) bay(x, 104, 106);
    panel(frame, 77, 18, 4, 72, 84);
    panel(glass, 77, 24, 6, 60, 72);
    glint(reflection, 77, 24, 6, 60, 72);
    closedDoor(162);
    van(-136, true);
  }
  function car(x, z, body) {
    slab(16, x, 0.5, z + 6, 136, 49);
    const shape = (c, points, offset, depth) =>
      cutout(c, rounded(points.map(([dx, y]) => [x + dx, y])), z + offset, depth, 5, 8);
    shape(body, [[-48, 23], [-21, 47], [23, 47], [49, 23]], 0, 34);
    shape(2, [[-38, 25], [-20, 42], [-6, 42], [-6, 25]], 1);
    shape(2, [[-1, 25], [-1, 42], [20, 42], [38, 25]], 1);
    shape(body, [[-66, 10], [-65, 21], [-59, 25], [47, 25], [63, 20], [66, 10]], 2, 36);
    panel(4, x, 8, z + 3, 132, 5);
    panel(10, x + 54, 17, z + 3, 13, 4);
    for (const a of [-41, 40]) wheel(x + a, z + 4, 1, 6);
  }
  function dealership() {
    building(458, 127, 6);
    panel(7, 0, 104, 1, 384, 85, 65, 5, 8);
    panel(4, 0, 104, 15, 396, 7, 28);
    // Continuous showroom glazing with narrow mullions and a side bay.
    panel(glass, -48, 6, 2, 342, 96);
    for (const x of [-185, -113, 84]) glint(reflection, x, 6, 2, 60, 96);
    for (const x of [-152, 44]) panel(4, x, 5, 3, 5, 98);
    closedDoor(-34);
    bay(177, 82, 98);
    car(66, 86, 9);
  }
  function hotel() {
    building(348, 278, 6);
    panel(5, 0, 274, 6, 362, 8, 78);
    // The lobby fascia sits between the projecting canopy and two floors of rooms.
    panel(7, 0, 0, 1, 348, 109);
    panel(5, 0, 108, 3, 348, 78, 6);
    for (const y of [195, 237]) {
      for (const x of [-138, -69, 0, 69, 138]) {
        panel(7, x, y - 3, 2, 40, 37);
        const lit = y === 195 ? x === -69 || x === 138 : x === 69;
        panel(lit ? 10 : 8, x, y, 3, 34, 31);
      }
    }
    pane(-119);
    pane(119);
    for (const x of [-24, 24]) door(x, 44, -Math.sign(x));
    for (const x of [-62, 62]) panel(5, x, 0, 34, 6, 104, 6);
    panel(3, 0, 101, 40, 158, 12, 42, 2, 4);
  }
  function insurance() {
    building(278, 195, 6);
    cutout(4, rounded([[-145, 190], [145, 190], [91, 244], [-91, 244]]), 5, 76, 3, 5);
    panel(3, 0, 187, 7, 290, 7, 9);
    panel(frame, -50, 18, 2, 132, 84);
    panel(glass, -50, 24, 3, 120, 72);
    glint(reflection, -50, 24, 3, 120, 72);
    closedDoor(79);
    const awning = rounded([[-141, 108], [141, 108], [134, 115], [-134, 115]]);
    face(4, awning.map(([x, y]) => [x, y, 24 - (y - 108) * 23 / 7]));
    panel(3, 0, 103, 25, 282, 6, 6);
  }
  function office() {
    building(400, 189, 7);
    panel(5, 0, 105, 8, 400, 7, 18);
    // A recessed upper storey above the full-width office frontage.
    panel(6, 0, 170, -14, 324, 71, 83, 4, 7);
    for (const x of [-116, -58, 0, 58, 116]) panel(8, x, 200, -12, 49, 29);
    pane(-126);
    for (const x of [-31, 31]) door(x, 54, -Math.sign(x));
    pane(126);
  }
  function house() {
    building(262, 112, 9);
    cutout(3, rounded([[-144, 107], [144, 107], [0, 232]]), 1, 91, 3, 3);
    cutout(9, rounded([[-131, 107], [131, 107], [0, 217]]), 2);
    for (const s of [-1, 1]) pane(s * 86, 52, 27, 60);
    panel(4, 0, 100, 14, 284, 12, 16, 3, 5);
    pane(0, 48, 124, 54);
    door(0, 48);
    van(169, true);
  }
  landscape();
  for (let i = -3; i < 9; i++) {
    root = i * spacing;
    const k = (i + 6) % 6;
    if (k === 0 || k === 2 || k === 4) tree(k === 2 ? -266 : -spacing / 2, k === 2 ? 104 : 122);
    [plumbing, dealership, hotel, insurance, office, house][k]();
    if (k < 5) sign(k);
    finish();
  }
  function paint(dark) {
    night = dark;
    const pal = palette[+dark];
    for (const { colors, index } of batches) {
      for (let i = 0; i < index.length; i++) colors.array.set(pal[index[i]], i * 3);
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
    const stop = Math.round(position);
    const doorX = closedDoors.get(stop);
    // Doors are right of the ringing panes. Fade the tag before the pane
    // reaches it on departure, and bring it back on the reverse trip.
    const fade = (position - stop) / (position > stop ? 0.01 : -0.12);
    closed.visible = !night && doorX !== undefined && fade < 1;
    if (closed.visible) {
      closed.material.opacity = 1 - fade;
      closed.position.set(doorX, 65, 9);
    }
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
