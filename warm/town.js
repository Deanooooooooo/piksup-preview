// The street is drawn in world units. Geometry is batched by lot, with
// separate meshes only for the sign atlas and the things that move.
import * as T from './vendor/three.module.min.js';

// Shared tone indices keep the day and night meshes identical. The first
// eleven steps also supply the lighter tops and darker sides of each box.
const inks = [
  [
    '#30343b', '#404954', '#515c68', '#66727e', '#828b91', '#a5aba9',
    '#c6beb1', '#d9d2c4', '#e9e3d7', '#f8f4e9', '#fffef9',
    '#f7e8b8', '#f3dfa2', // 11–12 window glass and lights
    '#657969', '#809381', '#99aa93', '#b4c1ab', '#cdd5c4', // 13–17 foliage
    '#c9cfbf', '#dbded0', '#e9e8dd', // 18–20 distant hills
    '#bdb9b2', '#b1aa9f', '#426abb', '#f3dfa2', '#495562', // road, shade, van, lights, signs
    '#89979c', '#b3bfc0', // unlit glass and reflections
  ],
  [
    '#111723', '#1b2331', '#2a3342', '#384454', '#4b5663', '#5a6470',
    '#736f6d', '#888581', '#a29e96', '#bbb7ae', '#e1ded4',
    '#fff0bd', '#f3d994',
    '#213633', '#344942', '#455e52', '#586e63', '#667e71',
    '#313d51', '#38455c', '#44516a',
    '#514f50', '#3e3d42', '#3356a5', '#e9d39b', '#283342',
    '#303c4d', '#435263',
  ],
];
const spacing = 562;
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
  const sheets = [],
    workers = [],
    batches = [];
  let seed = 68,
    root = 0,
    vertices = [],
    tones = [],
    uv = [],
    ink = inks[+night],
    signMode = false;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const atlas = document.createElement('canvas');
  atlas.width = 2048;
  atlas.height = 2048;
  const ctx = atlas.getContext('2d'),
    texture = new T.CanvasTexture(atlas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const letters = new T.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.1,
    side: T.DoubleSide,
  });
  const palette = inks.map((list) => list.map((x) => new T.Color(x).toArray()));
  function finish(mat = flat) {
    if (!vertices.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    if (mat === flat) {
      g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(tones.length * 3), 3));
      batches.push([g, new Uint8Array(tones)]);
    } else g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const mesh = new T.Mesh(g, mat);
    scene.add(mesh);
    vertices = [];
    tones = [];
    uv = [];
    return mesh;
  }
  function tri(c, a, b, d) {
    for (const p of [a, b, d]) vertices.push(p[0] + root, p[1], p[2]);
    tones.push(c, c, c);
  }
  function quad(c, a, b, d, e) {
    tri(c, a, b, d);
    tri(c, d, e, a);
  }
  // x centers, y starts at the bottom, z at the front face.
  function face(c, x, y, z, w, h) {
    const l = x - w / 2,
      r = x + w / 2;
    quad(c, [l, y, z], [r, y, z], [r, y + h, z], [l, y + h, z]);
  }
  function slab(c, x, y, z, w, d) {
    quad(c, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y, z - d], [x - w / 2, y, z - d]);
  }
  function box(c, x, y, z, w, h, d, side = Math.max(0, c - 2), top = Math.min(10, c + 1)) {
    face(c, x, y, z, w, h);
    slab(top, x, y + h, z, w, d);
    for (const l of [x - w / 2, x + w / 2])
      quad(side, [l, y, z], [l, y, z - d], [l, y + h, z - d], [l, y + h, z]);
  }
  function line(c, x, y, X, Y, z, w = 2) {
    const r = w / (2 * Math.hypot(X - x, Y - y)),
      u = (Y - y) * r,
      v = (x - X) * r;
    quad(c, [x + u, y + v, z], [X + u, Y + v, z], [X - u, Y - v, z], [x - u, y - v, z]);
  }
  function circle(c, x, y, z, rx, ry = rx, n = 18) {
    let prev = [x + rx, y, z];
    for (let i = 1; i <= n; i++) {
      const a = (i * Math.PI * 2) / n,
        next = [x + rx * Math.cos(a), y + ry * Math.sin(a), z];
      tri(c, [x, y, z], prev, next);
      prev = next;
    }
  }
  function sign(txt, x, y, z, w, h, c = 10) {
    sheets.push([txt, x + root, y, z, w, h, c]);
  }
  function print() {
    ctx.clearRect(0, 0, 2048, 1024);
    sheets.forEach(([txt, x, y, z, w, h, c], i) => {
      const X = (i % 4) * 512,
        Y = Math.floor(i / 4) * 112;
      ctx.save();
      ctx.translate(X + 256, Y + 56);
      ctx.fillStyle = ink[c];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '770 92px Geist, Arial';
      ctx.letterSpacing = '5px';
      ctx.scale(486 / ctx.measureText(txt).width, 1.06);
      ctx.fillText(txt, 0, 4);
      ctx.restore();
      if (!signMode) {
        face(0, x, y, z, w, h);
        let a = X / 2048,
          b = a + 0.25,
          v = 1 - Y / 2048,
          u = v - 112 / 2048;
        uv.push(a, u, b, u, b, v, b, v, a, v, a, u);
      }
    });
    if (!signMode) finish(letters);
    signMode = true;
    texture.needsUpdate = true;
  }
  function shadow(x, z, w, d, c = 5) {
    const a = x - w / 2,
      b = x + w / 2;
    quad(c, [a, 0.36, z], [b, 0.36, z], [b + d * 0.8, 0.36, z - d], [a + d * 0.8, 0.36, z - d]);
  }
  function pine(x, z, h, c = 13) {
    const w = h * (0.12 + rand() * 0.08);
    face(c, x, 0, z, w * 0.14, h * 0.62);
    for (let j = 0; j < 6; j++) {
      const a = h * (0.13 + 0.116 * j),
        b = w * (1 - 0.12 * j),
        p = a + h * 0.34;
      tri(c, [x - b, a, z], [x, p, z], [x + b, a, z]);
      tri(c + 1, [x - b, a, z + 0.2], [x, p, z + 0.2], [x - 2, a + h * 0.08, z + 0.2]);
      for (let k = 0; k < 6; k++) {
        let e = (rand() - 0.5) * b * 1.95;
        tri(
          c,
          [x + e, a + h * 0.13, z],
          [x + e - b * 0.18, a + h * (rand() - 0.5) * 0.11, z],
          [x + e + b * 0.1, a, z],
        );
      }
    }
  }
  function tree(x, z, h, c = 13) {
    const r = h * 0.24;
    if (z > 0) shadow(x, z + 6, r, 30, 22);
    else shrub(x, z + 10, 56, c);
    line(1, x, 0, x + 2, h * 0.67, z, h * 0.045);
    for (let i = -1; i <= 1; i++) line(1, x, h * 0.24, x + i * r * 0.78, h * 0.56, z, h * 0.023);
    for (const [a, b, d] of [
      [-0.58, 0.54, 0.73],
      [0.48, 0.57, 0.84],
      [0, 0.77, 0.94],
      [-0.68, 0.7, 0.54],
      [0.92, 0.68, 0.44],
    ]) {
      const X = x + a * r,
        Y = h * b,
        R = r * d;
      circle(c, X, Y, z + 1, R, R, 9);
      circle(c + 1, X - R * 0.11, Y + R * 0.18, z + 1.4, R * 0.92, R * 0.82, 9);
      circle(c + 2, X - R * 0.32, Y + R * 0.39, z + 1.6, R * 0.65, R * 0.55, 8);
      for (let i = 0; i < 15; i++) {
        const t = rand() * 6.28;
        circle(
          i % 3 === 0 ? c + 2 : c + 1,
          X + Math.cos(t) * R * 0.91,
          Y + Math.sin(t) * R * 0.85 + R * 0.1,
          z + 1.8,
          R * (0.08 + rand() * 0.17),
          R * 0.14,
          7,
        );
      }
    }
    for (let i = -1; i <= 1; i++)
      line(1, x, h * 0.32, x + i * r * 0.59, h * (i === 0 ? 0.68 : 0.51), z + 3, h * 0.014);
  }
  function shrub(x, z, w, c = 13) {
    for (let i = 0; i < 12; i++) {
      const r = (0.1 + rand() * 0.13) * w,
        a = x + (rand() - 0.5) * w;
      circle(c + (i % 2), a, r * 0.46, z + i * 0.1, r, r, 8);
      circle(c + 2, a - 2, r * 0.92, z + i * 0.1 + 0.2, r * 0.74, r * 0.64, 7);
    }
  }
  function tower(x, z) {
    const start = vertices.length;
    for (let i = -1; i <= 1; i++) {
      line(3, x + i * 61, 0, x + i * 41, 300, z, 6);
      if (i)
        for (let k = 0; k < 4; k++) {
          line(4, x + i * (60 - k * 4), k * 68, x, (k + 1) * 68, z, 2.4);
          line(4, x, k * 68, x + i * (56 - k * 4), (k + 1) * 68, z, 2.4);
          face(3, x, k * 68, z + 1, 116 - k * 8, 4);
        }
    }
    circle(3, x, 296, z + 2, 71, 45);
    face(5, x, 289, z + 3, 140, 79);
    for (const [a, w, c] of [
      [-13, 114, 7],
      [-24, 76, 9],
      [-39, 31, 10],
    ])
      face(c, x + a, 289, z + 4 + c * 0.1, w, 78);
    for (let i = 0; i < 12; i++) face(6, x - 66 + 11.5 * i, 290, z + 6, 1, 76);
    for (let i of [288, 296, 358, 366]) face(3, x, i, z + 7, 146, 4);
    tri(3, [x - 81, 370, z + 5], [x, 410, z + 5], [x + 81, 370, z + 5]);
    tri(5, [x - 81, 370, z + 6], [x, 410, z + 6], [x + 19, 370, z + 6]);
    face(2, x, 408, z, 4, 22);
    face(2, x, 282, z + 8, 160, 6);
    face(3, x, 301, z + 8, 160, 2);
    for (let i = -8; i <= 8; i++) face(3, x + i * 10, 285, z + 8, 1.7, 18);
    for (let i = -1; i <= 1; i++) face(3, x - 56 + i * 6, 45, z + 8, 1.8, 323);
    for (let i = 0; i < 32; i++) face(3, x - 56, 45 + i * 10, z + 8, 12, 1.5);
    for (let i = start; i < vertices.length; i += 3) {
      vertices[i + 1] *= 0.745;
      vertices[i] = root + x + (vertices[i] - root - x) * 0.82;
    }
    sign('PIKSUP', x, 231, z + 9, 92, 28, 2);
  }
  function gable(x, y, z, w, h, d, c, roof) {
    const a = x - w / 2,
      b = x + w / 2;
    tri(c, [a, y, z], [b, y, z], [x, y + h, z]);
    for (const s of [-1, 1]) {
      const l = x + s * (w / 2 + 8);
      quad(roof, [l, y - 5, z + 8], [x, y + h + 5, z + 8], [x, y + h + 5, z - d], [l, y - 5, z - d]);
      line(1, l, y - 6, x, y + h + 4, z + 8, 11);
      line(9, l, y - 4, x, y + h + 6, z + 9, 5);
    }
  }
  function bg() {
    for (let i = 0; i < 3; i++) {
      const z = -2100 + i * 540;
      const ridge = (x) => 122 - i * 52 + 51 * Math.cos(0.0032 * x + i * 2) + 42 * Math.sin(0.006 * x);
      for (let x = -4000; x < 7000; x += 32) {
        const y = ridge(x);
        quad(20 - i, [x, -400, z], [x + 32, -400, z], [x + 32, ridge(x + 32), z], [x, y, z]);
        for (let j = 0; j < 4; j++) circle(20 - i, x + j * 9, y, z, 13, rand() * 17 + 4, 7);
      }
      finish();
    }
    for (let i = -4; i < 10; i++) {
      root = spacing * i;
      for (let j = 0; j < 10; j++) {
        const x = -255 + j * 56,
          h = 40 + rand() * 105,
          z = -920 + rand() * 320;
        box(7, x, -50, z, 78, h + 50, 70, 6, 6);
        if (j % 2) gable(x, h, z + 1, 78, 32, 70, 7, 5);
        for (let k = -1; k <= 1; k++)
          for (let m = 0; m < 3; m++)
            face((k + m) % 3 === 0 ? 24 : 5, x + k * 23, h - m * 28 - 21, z + 2, 11, 14);
      }
      for (let j = 0; j < 20; j++) pine(-280 + j * 29, -470 + rand() * 60, 80 + rand() * 140, 15);
      if (i === 0 || i === 5) tower(-635, -410);
      for (let j = 0; j < 12; j++) pine(-280 + j * 50, -260 + rand() * 55, 68 + rand() * 155, 14);
      finish();
    }
    root = 0;
  }
  function road() {
    slab(21, 1400, -1, 700, 7800, 1500);
    slab(8, 1400, 0, 215, 7800, 650);
    slab(7, 1400, 0.2, 148, 7800, 240);
    face(22, 1400, -6, 215, 7800, 6);
    slab(10, 1400, 0.2, 215, 7800, 6);
    slab(22, 1400, -0.8, 219, 7800, 4);
    slab(7, 1400, -0.8, 237, 7800, 2);
    for (let x = -1800; x < 4800; x += 59) {
      slab(6, x, 0.3, 209, 1, 60);
      face(4, x, -5, 215.4, 1, 5);
      if (x % 2 === 0) slab(10, x, -0.8, 332, 61, 6);
    }
    finish();
  }
  function chimney(x, y, z) {
    box(4, x, y, z, 24, 44, 25);
    box(2, x, y + 41, z + 2, 28, 5, 29);
    for (let a of [-6, 6]) box(2, x + a, y + 46, z, 7, 9, 7);
  }
  function plant(x, y, z) {
    box(6, x, y, z, 53, 24, 48, 3, 8);
    face(2, x, y + 4, z + 0.3, 44, 15);
    for (let j = 0; j < 4; j++) face(5, x, y + 6 + j * 3, z + 0.6, 44, 1);
    for (let j of [-14, 14]) box(2, x + j, y + 24, z - 12, 10, 5, 10);
  }
  function floor(x, y, w, c = 3) {
    box(c, x, y, 7, w + 7, 6, 159);
    box(2, x, y - 4, 5, w + 4, 4, 157);
    box(9, x, y + 6, 8, w + 10, 3, 161);
  }
  function windowAt(x, y, w, h, lit = false, z = 2, mull = true) {
    face(3, x, y - 3, z, w + 8, h + 8);
    face(10, x, y - 1, z + 0.3, w + 5, h + 5);
    face(1, x, y, z + 0.7, w, h);
    face(lit ? 11 : 26, x, y + 1, z + 1, w - 4, h - 4);
    if (!lit) {
      tri(
        27,
        [x - w / 2 + 2, y + 2, z + 1.3],
        [x + w / 2 - 2, y + h - 4, z + 1.3],
        [x - w / 2 + 2, y + h - 4, z + 1.3],
      );
    } else face(12, x, y + 1, z + 1.4, w - 4, h * 0.3);
    if (mull) {
      face(1, x, y + h * 0.55, z + 1.7, w, 2);
      face(1, x, y, z + 1.8, 2, h);
    }
    box(10, x, y - 5, z + 4, w + 12, 4, 6, 6, 9);
  }
  function door(x, w = 32, z = 3) {
    box(10, x, 0, z, w + 8, 72, 5);
    face(2, x, 0, z + 1, w, 69);
    face(6, x, 18, z + 2, w - 7, 46);
    face(1, x, 39, z + 3, w - 7, 2);
    face(11, x + w * 0.31, 29, z + 4, 2, 9);
    box(5, x, 0, z + 9, w + 14, 4, 11);
  }
  function brick(x, w, h, c) {
    for (let i = 0; i < 175; i++) {
      let a = x + (rand() - 0.5) * (w - 14),
        b = Math.floor(rand() * (h / 6)) * 6;
      face(c, a, b, 0.3, 6 + rand() * 7, 2.8);
    }
  }
  function garage(x, w) {
    box(2, x, 0, 3, w + 9, 83, 4);
    face(8, x, 0, 4, w, 79);
    for (let i = 0; i < 9; i++) face(6, x, i * 9, 4.4, w, 1.2);
    for (let j = -1; j < 2; j++) windowAt(x + j * w * 0.29, 53, w * 0.226, 10, false, 5, false);
    face(5, x, 73, 4.4, w, 6);
  }
  function snow(x, y, z, r, c) {
    for (let i = 0; i < 6; i++) {
      const s = Math.sin((i * Math.PI) / 3),
        t = Math.cos((i * Math.PI) / 3);
      line(c, x, y, x + s * r, y + t * r, z, r * 0.13);
      for (let k of [-1, 1])
        line(
          c,
          x + s * r * 0.53,
          y + t * r * 0.53,
          x + s * r * 0.77 + k * t * r * 0.26,
          y + t * r * 0.77 - k * s * r * 0.26,
          z,
          r * 0.11,
        );
    }
  }
  function awning(x, y, w, n, c = 3) {
    const d = w / n;
    for (let j = 0; j < n; j++) {
      const l = x - w / 2 + j * d,
        b = j % 2 ? 10 : c;
      quad(b, [l, y, 4], [l + d, y, 4], [l + d, y - 17, 27], [l, y - 17, 27]);
      face(j % 2 ? 8 : c - 1, l + d / 2, y - 24, 27, d, 7);
      circle(j % 2 ? 8 : c - 1, l + d / 2, y - 24, 27, d / 2, 4, 10);
    }
  }
  function heating() {
    box(9, 0, 0, 0, 432, 169, 149, 5, 7);
    for (let i = 0; i < 20; i++) face(8, 0, 6 + i * 8, 0.35, 432, 1.4);
    face(7, 0, 157, 0.6, 431, 5);
    for (let x of [-200, 200]) face(10, x, 93, 0.7, 9, 66);
    for (const x of [-111, 124]) plant(x, 169, -30);
    chimney(-163, 151, -86);
    floor(0, 166, 432, 3);
    for (let x of [-173, -103, -32, 39, 110, 178]) windowAt(x, 106, 38, 47, x === -32);
    for (let x of [-151, -49, 53]) garage(x, 88);
    windowAt(142, 27, 42, 42);
    door(189);
    floor(0, 86, 432, 4);
    awning(157, 84, 118, 9);
    for (let x of [-209, -100, 1, 105, 209]) box(8, x, 0, 9, 8, 85, 11, 5, 9);
    face(5, 6, 157, 1, 286, 15);
    box(1, 0, 163, 10, 284, 54, 18);
    box(25, 0, 166, 12, 278, 48, 19, 2, 4);
    face(4, 0, 210, 12.4, 272, 1.8);
    snow(-112, 190, 13, 18, 10);
    sign('HEATING & AIR', 22, 171, 13, 216, 39);
    for (let x of [-149, -42, 65]) van(x, 105, 0);
    worker(134, 126);
  }
  function plumbing() {
    box(8, -55, 0, 0, 292, 177, 154, 6, 7);
    brick(-55, 290, 172, 7);
    floor(-55, 174, 292, 2);
    chimney(23, 177, -35);
    for (let i = -185; i < 84; i += 18) box(8, i, 165, 5, 8, 8, 9);
    for (let x of [-155, -98, -40, 18, 66]) windowAt(x, 120, 38, 46, x === 18);
    box(9, -55, 76, 7, 283, 34, 9);
    sign('PLUMBING', -58, 77, 8, 181, 33, 2);
    floor(-55, 110, 292, 4);
    garage(-138, 83);
    door(-65);
    for (let i = 0; i < 3; i++) windowAt(-18 + i * 39, 19, 33, 43, i === 1);
    awning(1, 75, 169, 13);
    for (let i = 0; i < 9; i++) box(9, 97 + i * 16, 0, 27, 14, 54, 6);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4 - j; i++) {
        const a = 123 + i * 21 + j * 10,
          b = 10 + j * 19;
        box(6, a, b - 10, 81, 20, 20, 110);
        circle(9, a, b, 82, 10);
        circle(2, a, b, 83, 7);
      }
    van(-98, 113, 1);
    worker(12, 107);
  }
  function inn() {
    box(9, -4, 0, 0, 346, 208, 156, 5, 7);
    for (let i = 0; i < 26; i++) face(8, -4, 4 + 8 * i, 0.2, 346, 1);
    for (let i of [-132, 121]) chimney(i, 212, -45);
    quad(3, [-190, 206, 8], [182, 206, 8], [149, 255, -52], [-157, 255, -52]);
    box(2, -4, 205, 9, 371, 9, 165);
    for (let j of [-120, -4, 112]) {
      box(9, j, 206, 7, 50, 37, 67);
      gable(j, 243, 9, 50, 19, 70, 9, 3);
      windowAt(j, 214, 24, 24, false, 8);
    }
    for (let x = -120; x <= 112; x += 58)
      for (let y of [86, 155]) {
        for (let s of [-1, 1]) face(3, x + s * 24, y, 2, 9, 45);
        windowAt(x, y, 38, 45, (x + y) % 3 !== 0);
      }
    door(-4, 47);
    for (let x of [-125, -65, 57, 117]) windowAt(x, 20, 34, 39, true);
    for (let i = -164; i <= 156; i += 40) box(10, i, 0, 36, 6, 71, 7);
    box(3, -4, 68, 42, 360, 9, 46);
    gable(-4, 77, 42, 94, 23, 42, 10, 3);
    for (let s of [-1, 1]) {
      box(7, -4 + s * 100, 23, 37, 128, 4, 4);
      for (let i = 0; i < 16; i++) face(10, -4 + s * (39 + i * 8), 1, 36, 3, 23);
    }
    for (let s of [-1, 1]) box(2, 197 + s * 13, 0, 80, 5, 213, 5);
    box(10, 197, 72, 84, 60, 144, 12);
    face(25, 197, 75, 85, 54, 138);
    for (let i = 0; i < 3; i++) sign('INN'[i], 197, 169 - i * 43, 86, i ? 31 : 10, 45);
    for (let x of [-191, 161]) shrub(x, 54, 57);
    auto(-115, 132);
  }
  function salon() {
    box(7, -28, 0, 0, 287, 145, 130, 4, 7);
    brick(-28, 285, 140, 6);
    floor(-28, 143, 287);
    floor(-28, 98, 287, 4);
    sign('SALON', -30, 107, 6, 141, 36, 1);
    for (let x of [-130, -77, 8, 62]) windowAt(x, 19, 43, 54, x === 8);
    door(-34);
    awning(-28, 96, 290, 21);
    for (let s of [-1, 1]) {
      box(3, -30 + s * 108, 0, 19, 44, 17, 18);
      shrub(-30 + s * 108, 17, 28);
    }
    tree(182, -10, 194);
    auto(125, 127);
  }
  function headset(x, y, z) {
    for (let i = 0; i < 20; i++) {
      let a = (i * Math.PI) / 20,
        b = ((i + 1) * Math.PI) / 20;
      line(
        10,
        x + 17 * Math.cos(a),
        y + 18 * Math.sin(a),
        x + 17 * Math.cos(b),
        y + 18 * Math.sin(b),
        z,
        3.8,
      );
    }
    for (let i of [-1, 1]) face(10, x + i * 16, y - 10, z, 8, 15);
    line(10, x + 16, y - 6, x + 8, y - 15, z, 2);
    face(10, x + 5, y - 17, z, 9, 4);
  }
  function office() {
    box(7, 0, 0, 0, 358, 271, 184, 6, 8);
    plant(-100, 271, -30);
    plant(84, 271, -42);
    floor(0, 270, 358);
    for (let y of [83, 149, 215]) {
      for (let i = -3; i <= 3; i++) windowAt(i * 48, y + 8, 42, 45, (i + y) % 4 === 1, 2, false);
      box(8, 0, y - 3, 8, 364, 8, 195);
    }
    for (let s of [-1, 1]) {
      door(s * 19);
      windowAt(s * 105, 12, 97, 54, false);
      face(2, s * 105, 14, 5, 94, 50);
      headset(s * 105, 39, 5.4);
      shrub(s * 151, 28, 49);
    }
    box(3, 0, 68, 33, 100, 7, 40);
    shrub(-186, 59, 64);
  }
  function house() {
    box(9, 0, 0, 0, 239, 100, 138, 5, 7);
    for (let i = 0; i < 12; i++) face(7, 0, 2 + i * 8, 0.2, 239, 1);
    chimney(79, 142, -50);
    gable(0, 100, 2, 240, 101, 142, 9, 3);
    for (let i = 0; i < 11; i++) face(7, 0, 105 + i * 8, 3, 205 - i * 19, 1);
    windowAt(-2, 124, 36, 43, true, 4);
    door(-2, 39);
    for (let a of [-76, 73]) windowAt(a, 22, 44, 45, true);
    box(3, 0, 76, 40, 257, 8, 43);
    for (let x of [-111, -37, 37, 111]) box(10, x, 0, 36, 7, 76, 7);
    box(6, 0, 0, 44, 235, 6, 49);
    tree(-169, -52, 205);
    pine(162, -48, 178);
    for (let x of [-90, 79]) shrub(x, 55, 62);
    for (let a of [-1, 1]) {
      box(9, a * 141, 23, 93, 169, 4, 4);
      for (let i = 0; i < 17; i++) box(10, a * (60 + i * 10), 0, 94, 7, 34, 5);
    }
    van(162, 119, 1);
    worker(78, 126);
  }
  function wheel(x, y, z, r) {
    circle(0, x, y, z, r);
    circle(7, x, y, z + 0.2, r * 0.62);
    circle(2, x, y, z + 0.4, r * 0.32);
  }
  function van(x, z, type) {
    shadow(x - 18, z + 13, 100, 92, 22);
    // Rotate the assembled van as one object so all three ladders and
    // wheel wells follow the same parking angle.
    const start = vertices.length,
      front = 20;
    box(1, 0, 4, 19, 104, 11, 38);
    box(10, 15, 11, front, 76, 41, 40, 7, 9);
    box(10, -38, 11, front, 30, 19, 40, 7, 9);
    box(10, -53, 11, front, 9, 15, 40, 7, 9);
    for (let s of [-1, 1]) {
      tri(9, [-46, 30, s * 20], [-22, 52, s * 20], [-22, 30, s * 20]);
      quad(1, [-41, 30.5, s * 20.2], [-23, 49, s * 20.2], [-14, 49, s * 20.2], [-14, 30.5, s * 20.2]);
    }
    quad(2, [-46, 30, 19], [-22, 52, 19], [-22, 52, -19], [-46, 30, -19]);
    quad(3, [-43, 32, 17], [-24, 49, 17], [-24, 49, -17], [-43, 32, -17]);
    quad(5, [-43, 32, 16], [-24, 49, 16], [-24, 49, 10], [-43, 32, 3]);
    face(3, -21, 32, 20.4, 11, 15);
    face(6, -11, 11, 20.5, 1, 39);
    face(2, -17, 26, 20.7, 6, 2);
    box(1, -37, 28, 25, 7, 6, 6);
    box(1, -57, 8, 21, 5, 6, 42);
    box(1, -57, 15, 14, 2, 9, 28);
    for (let i = 0; i < 3; i++) box(6, -58, 16 + i * 3, 11, 2, 1, 22);
    for (let i of [19, -12]) box(11, -57, 19, i, 3, 6, 7, 11);
    for (let i of [3, 39]) box(1, i, 52, 18, 4, 4, 36);
    for (let i = 0; i < 9; i++) box(5, -16 + i * 9, 56, 11, 2, 3, 22);
    for (let i of [-10, 12]) box(2, 20, 56, i, 87, 3, 2);
    face(4, 8, 15, 20.7, 90, 4);
    if (type === 0) snow(21, 35, 21, 12, 3);
    else {
      circle(23, 21, 33, 21, 9);
      tri(23, [12, 35, 21], [21, 47, 21], [30, 35, 21]);
      circle(9, 17, 31, 21.2, 2);
    }
    for (let i of [-34, 35]) {
      wheel(i, 10, 21, 10);
      wheel(i, 10, -18, 10);
    }
    for (let i = start; i < vertices.length; i += 3) {
      const X = vertices[i] - root,
        Z = vertices[i + 2];
      vertices[i] = root + x + X * 0.69 + Z * 0.59;
      vertices[i + 2] = z - X * 0.65 + Z * 0.76;
    }
  }
  function auto(x, z) {
    shadow(x - 12, z + 8, 110, 44, 22);
    box(3, x, 8, z, 107, 20, 42);
    box(2, x + 4, 28, z, 53, 18, 42);
    for (let s of [-1, 1]) {
      const a = x + 4 + s * 26,
        b = a + s * 17;
      tri(2, [a, 46, z], [b, 28, z], [a, 28, z]);
      tri(7, [a, 43, z + 1], [b - s * 4, 30, z + 1], [a, 30, z + 1]);
      quad(2, [a, 46, z], [b, 28, z], [b, 28, z - 42], [a, 46, z - 42]);
      quad(5, [a, 45, z - 3], [b, 29, z - 3], [b, 29, z - 39], [a, 45, z - 39]);
    }
    face(4, x, 25, z + 0.5, 107, 3);
    face(1, x + 1, 10, z + 0.5, 1.5, 35);
    for (let a of [-7, 24]) face(8, x + a, 24, z + 1, 6, 1.5);
    for (let a of [-1, 1]) {
      face(7, x + 4 + a * 13, 30, z + 1, 22, 13);
      wheel(x + 34 * a, 10, z + 2, 10);
      face(11, x + 49 * a, 20, z + 1, 9, 6);
    }
    box(1, x, 8, z + 1, 110, 5, 44);
  }
  function worker(x, z) {
    finish();
    line(1, x - 5, 0, x - 3, 23, z, 6);
    line(1, x + 6, 0, x + 2, 23, z, 6);
    face(4, x, 19, z, 14, 21);
    face(9, x, 26, z + 1, 3, 14);
    circle(9, x, 46, z, 7);
    face(1, x - 5, 44, z + 0.4, 4, 5);
    circle(2, x, 50, z + 1, 7, 5);
    face(1, x + 3, 48, z + 2, 18, 2);
    line(2, x + 4, 37, x + 11, 21, z, 5);
    line(3, x - 5, 37, x - 10, 23, z, 5);
    face(1, x + 6, 17, z + 1, 6, 10);
    face(10, x + 6, 19, z + 2, 4, 7);
    workers.push(finish());
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 1.6 - 0.8,
          b = a + 0.32,
          r = 9 + j * 5;
        line(
          2,
          x + 6 + r * Math.cos(a),
          22 + r * Math.sin(a),
          x + 6 + r * Math.cos(b),
          22 + r * Math.sin(b),
          z,
          1.5,
        );
      }
    const rings = finish();
    rings.userData.rings = true;
    workers.push(rings);
  }
  function lamp(x, z) {
    box(1, x, 0, z, 5, 130, 5);
    box(1, x, 0, z + 2, 11, 19, 9);
    box(1, x, 15, z + 1, 8, 21, 7);
    line(1, x, 114, x + 21, 135, z, 3);
    line(1, x - 4, 135, x + 28, 135, z, 4);
    circle(1, x + 26, 130, z, 12, 7);
    circle(11, x + 26, 127, z + 1, 9, 5);
    face(1, x + 26, 130, z + 2, 24, 2);
    circle(1, x, 139, z, 4);
  }
  function pole(x, z) {
    box(2, x, 0, z, 8, 239, 8);
    for (let y of [187, 213, 225]) {
      face(2, x, y, z + 1, 57, 4);
      for (let d of [-22, 22]) face(1, x + d, y + 4, z + 1, 5, 6);
      for (let i = 0; i < 32; i++) {
        const Y = (a) => y + 9 - 4 * (y === 187 ? 46 : 32) * a * (1 - a);
        line(
          2,
          x + (spacing * i) / 32 - 22,
          Y(i / 32),
          x + (spacing * (i + 1)) / 32 - 22,
          Y((i + 1) / 32),
          z,
          1.35,
        );
      }
    }
    box(5, x - 12, 156, z + 5, 18, 29, 18);
    face(2, x - 12, 181, z + 6, 21, 3);
    for (let i of [-1, 1]) line(1, x, 195, x + i * 21, 214, z, 2);
  }
  function curb(x, z) {
    box(3, x, 0, z, 12, 21, 11);
    circle(3, x, 21, z, 6);
    face(2, x, 19, z + 0.5, 16, 2);
    face(2, x, 10, z + 0.5, 20, 5);
    circle(6, x, 12, z + 1, 4);
  }
  function lot(index) {
    root = index * spacing;
    seed = (index + 6) * 53;
    const k = (index + 6) % 6;
    shadow(-28, 27, 389, 132, 6);
    pole(-245, -170);
    if (k !== 5) tree(-244, -24, 145 + rand() * 65);
    pine(250, -70, 160 + rand() * 89);
    shrub(-251, 74, 57);
    if (k === 0 || k === 4) shrub(221, 17, 61);
    [heating, plumbing, inn, salon, office, house][k]();
    lamp(-224, 176);
    curb(188, 190);
    if (k % 2 === 0) {
      box(2, -190, 14, 181, 4, 66, 4);
      box(10, -190, 47, 183, 22, 32, 4);
      face(25, -190, 49, 184, 19, 28);
      sign('P', -190, 51, 185, 15, 21);
    } else if (k === 1) {
      for (let a of [-25, 25]) box(1, 133 + a, 0, 175, 4, 23, 10);
      for (let j = 0; j < 3; j++) box(3, 133, 14 + j * 6, 174, 64, 5, 4);
      box(4, 133, 10, 185, 64, 4, 16);
    }
    finish();
  }
  bg();
  road();
  for (let i = -3; i < 9; i++) lot(i);
  function paint(dark) {
    const pal = palette[+dark];
    ink = inks[+dark];
    for (const [geo, index] of batches) {
      const attribute = geo.attributes.color;
      for (let i = 0; i < index.length; i++) attribute.array.set(pal[index[i]], i * 3);
      attribute.needsUpdate = true;
    }
    workers.forEach((m) => (m.visible = !dark));
    print();
  }
  root = 0;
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
