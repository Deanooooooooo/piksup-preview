// The same street in two inks. All dimensions below are in illustration units.
// Anchor each end of the street to its edge when the window narrows.
(() => {
  // Night: deep blue, after hours. Lit windows are pale cream; the one orange light is Pik.
  const dark = [
    '#0b1340',
    '#101b52',
    '#172667',
    '#1f327d',
    '#283f93',
    '#2f48a3',
    '#4560bb',
    '#7489d2',
    '#b6c2ec',
    '#f4efdf',
    '#e9e0c6',
  ];
  const PIK = '#ff5a1f';
  const light = [
    '#203974',
    '#3051a6',
    '#4467bb',
    '#658bd3',
    '#8fb1ed',
    '#b5d8ff',
    '#d6eaff',
    '#f4f9ff',
    '#fff',
    '#fbf8ee',
    '#f1ead6',
  ];
  let seed, c, colors, day, pikOn, pikNext, pikRect, noMoon;
  const rand = (max = 1) => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296) * max;
  const rgba = (id) => (typeof id === 'string' ? id : colors[id]);
  function rect(id, x, y, w, h) {
    c.fillStyle = rgba(id);
    c.fillRect(x, y, w, h);
  }
  function dot(id, x, y, r) {
    c.fillStyle = rgba(id);
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function shape(id, xy) {
    c.fillStyle = rgba(id);
    c.beginPath();
    for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
    c.closePath();
    c.fill();
  }
  function line(id, w, ...xy) {
    c.strokeStyle = rgba(id);
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(...xy.slice(0, 2));
    for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
    c.stroke();
  }
  function at(x, y, s, fn, flip = false) {
    c.save();
    c.translate(x, y);
    c.scale(flip ? -s : s, s);
    fn();
    c.restore();
  }
  // Wisps and ridges are made of broken strokes like a cut paper edge.
  function cloud(x, y, w, h, id) {
    let points = [x - w, y, x + w, y];
    const fields = Array.from({ length: 10 }, () => [
      rand(1.7) - 0.85,
      0.09 + rand(0.26),
      0.25 + rand(0.8),
    ]);
    for (let i = 1; i >= -1; i -= 0.012) {
      let z = 0;
      for (const [p, r, a] of fields) z = Math.max(z, a * Math.sqrt(Math.max(0, 1 - ((i - p) / r) ** 2)));
      points.push(x + w * i, y - (z * h + rand(2)) * (1 - i * i));
    }
    shape(id, points);
    for (let i = 0; i < 25; i++)
      rect(id, x - w * 1.1 + rand(w * 1.9), y + rand(5), rand(w * 0.34), rand(1.2));
  }
  function pine(x, y, h, id) {
    let w = h * (0.11 + rand(0.095));
    rect(id, x - h * 0.009, y - h, h * 0.018, h);
    const xy = [x, y - h * 1.04];
    for (let i = 0; i < 37; i++) {
      const l = i / 38,
        z = w * l ** 0.9 * (0.46 + rand(0.62)),
        m = y - h + h * l * 0.94;
      for (const k of [-1, 1]) {
        const b = z * (0.72 + rand(0.4)),
          v = rand(0.07) * h;
        shape(id, [
          x,
          m - h * 0.12,
          x + k * b * 0.55,
          m - h * 0.038,
          x + k * b,
          m + v * 0.45,
          x + k * b * 0.54,
          m + v * 0.27,
          x + k * b * 0.81,
          m + v * 0.81,
          x,
          m + v * 0.2,
        ]);
        if (h > 40)
          for (let f = 0; f < 7; f++) {
            const a = rand(),
              xx = x + k * b * a,
              yy = m + v * a * 0.5;
            line(id, 0.4 + h / 215, xx, yy, xx + k * h * rand(0.038), yy + h * (rand(0.045) - 0.027));
          }
      }
    }
  }
  function bush(x, y, w, id) {
    for (let j = 0; j < 20; j++) {
      const dx = rand(2) - 1,
        px = x + dx * w,
        py = y - rand(w * 0.76) * Math.sqrt(1 - dx * dx);
      dot(id, px, py, 0.24 * w);
      for (let i = 0; i < 52; i++) {
        const a = rand(6.283),
          r = w * (0.19 + rand(0.16));
        dot(id, px + Math.cos(a) * r, py + Math.sin(a) * r, w * (0.016 + rand(0.052)));
      }
    }
  }
  function ridge(y, h, id, w, trees) {
    let xy = [-30, 520],
      z = 0;
    for (let i = -30; i <= w + 30; i += 2) {
      z = (z + rand(3) - 1.5) * 0.95;
      const yy =
        y +
        h * (Math.sin(i * 0.012 + id) + 0.55 * Math.cos(i * 0.021 + id) + 0.35 * Math.sin(i * 0.04)) +
        z;
      xy.push(i, yy);
      if (trees && rand() < 0.6) pine(i, yy + 5, rand(trees) + 7, id);
    }
    shape(id, [...xy, w + 30, 520]);
  }
  function windowPane(x, y, w, h, lit, shade) {
    const glow = lit && !day,
      pik = pikNext && pikOn;
    if (pikNext) {
      // Remember where Pik's window lands on the canvas (QA and overlays read it).
      const m = c.getTransform(),
        d = Math.min(2, window.devicePixelRatio || 1);
      const x1 = m.a * x + m.e,
        x2 = m.a * (x + w) + m.e;
      pikRect = { x: Math.min(x1, x2) / d, y: (m.d * y + m.f) / d, w: Math.abs(x2 - x1) / d, h: (m.d * h) / d };
    }
    pikNext = false;
    rect(shade, x - 3, y - 3, w + 6, h + 6);
    rect(pik ? PIK : glow ? 10 : 1, x, y, w, h);
    rect(pik ? PIK : glow ? 9 : 2, x, y + h * 0.38, w, h * 0.62);
    rect(glow ? 2 : 0, x + w * 0.46, y, 1.8, h);
    rect(glow ? 2 : 0, x, y + h * 0.42, w, 1.6);
    rect(4, x - 2, y + h + 1, w + 5, 2);
    if (glow) {
      rect(pik ? PIK : 10, x, y, w * 0.13, h);
      rect(pik ? PIK : 10, x + w * 0.87, y, w * 0.13, h);
      for (let i = 0; i < 6; i++) rect(pik ? 'rgba(0,0,0,0)' : 'rgba(244,239,223,.06)', x - 1 - rand(3), y - 1, w + 4, h + 1);
    } else for (let j = 0; j < 6; j++) rand(3);
  }
  function cottage(scale, pik) {
    pikNext = !!pik;
    // Main gable, side elevation, and connected lower wing
    rect(2, -105, -131, 210, 131);
    rect(1, 28, -128, 100, 128);
    rect(2, 65, -215, 20, 78);
    rect(0, 62, -217, 26, 6);
    rect(4, 65, -210, 4, 36);
    shape(3, [-111, -115, -43, -202, 28, -114, 28, 0, -111, 0]);
    for (let y = -115; y < 0; y += 5) rect(2, -109, y, 137, 0.95);
    shape(0, [-126, -115, -43, -211, 92, -211, 148, -115, 30, -115, -43, -201, -114, -115]);
    shape(1, [-43, -209, 92, -209, 147, -117, 30, -117]);
    for (let i = 0; i < 17; i++)
      line(2, 0.6, -40 + i * 4.25, -207 + i * 5.45, 91 + i * 3.25, -207 + i * 5.45);
    line(5, 3, -125, -116, -43, -211, 93, -211, 147, -117);
    line(4, 4, -117, -115, -43, -201, 32, -114);
    line(1, 3, -117, -111, -43, -196, 31, -110);
    line(4, 2, -109, -110, -109, -3);
    windowPane(-58, -152, 27, 34, true, 1);
    windowPane(-87, -97, 22, 32, false, 1);
    windowPane(-28, -97, 22, 32, true, 1);
    windowPane(53, -96, 18, 30, false, 0);
    windowPane(88, -96, 18, 30, false, 0);
    rect(1, -111, -54, 140, 54);
    windowPane(-88, -47, 34, 32, true, 0);
    rect(0, -29, -51, 28, 51);
    windowPane(-24, -46, 17, 23, true, 0);
    for (let i = 0; i < 3; i++) rect(3, -39 - i * 4, -9 + i * 4, 50 + i * 8, 2);
    shape(0, [-135, -51, -109, -72, 30, -72, 52, -51]);
    line(4, 2, -135, -51, 52, -51);
    for (let x of [-120, -48, 32]) {
      rect(1, x, -51, 6, 51);
      rect(3, x, -51, 2, 51);
      rect(0, x - 3, -51, 12, 4);
    }
    for (let i = 0; i < 12; i++) rect(0, -116 + i * 6, -20, 2, 20);
    rect(0, -120, -21, 77, 3);
    rect(1, 51, -60, 148, 60);
    rect(2, 91, -49, 92, 48);
    for (let i = 0; i < 6; i++) rect(1, 91, -46 + i * 8, 92, 1);
    for (let i = 0; i < 5; i++) rect(0, 96 + i * 17, -43, 12, 7);
    shape(0, [42, -56, 64, -84, 174, -84, 209, -56]);
    line(4, 2, 44, -56, 209, -56);
    rect(10, 77, -48, 4, 7);
    if (scale > 0.5) {
      bush(-120, 0, 21, 0);
      bush(38, 1, 29, 0);
      bush(78, 2, 12, 0);
    }
  }
  // A low ranch house and the owner's work van at the other end of the road.
  function ranch() {
    rect(2, -136, -105, 268, 105);
    rect(1, -120, -182, 19, 64);
    rect(0, -123, -184, 25, 5);
    rect(4, -119, -179, 4, 36);
    rect(0, -113, -214, 1.4, 32);
    rect(0, -131, -208, 40, 1.3);
    for (let i = 0; i < 4; i++) line(0, 1.7, -131 + i * 9, -212, -128 + i * 9, -204);
    shape(0, [-157, -99, -108, -168, 100, -168, 157, -99]);
    line(4, 2, -157, -99, -108, -168, 100, -168, 157, -99);
    for (let i = 1; i < 13; i++) rect(1, -106 - i * 3.7, -166 + i * 5, 200 + 7.7 * i, 0.85);
    for (let j = 0; j < 2; j++) {
      at(-64 + j * 104, -125, 0.9, () => {
        rect(2, -28, -29, 56, 29);
        shape(3, [-28, -29, 0, -55, 28, -29]);
        shape(1, [0, -55, 25, -55, 54, 0, 29, 0]);
        line(4, 2, -36, -26, 0, -56, 33, -26);
        windowPane(-15, -32, 29, 28, false, 0);
      });
    }
    for (let i = 0; i < 15; i++) rect(3, -136, -93 + i * 6, 268, 1);
    rect(1, -9, -92, 141, 92);
    rect(0, -140, -102, 280, 8);
    line(4, 1, -152, -99, 155, -99);
    windowPane(-111, -73, 34, 41, false, 0);
    windowPane(-64, -73, 34, 41, false, 0);
    rect(0, 27, -62, 32, 62);
    windowPane(32, -55, 22, 32, false, 1);
    windowPane(79, -61, 30, 38, false, 0);
    shape(0, [-26, -69, 0, -95, 131, -95, 157, -69]);
    rect(3, -25, -68, 179, 2);
    for (let x of [-15, 64, 140]) {
      rect(0, x, -68, 5, 68);
      rect(3, x, -66, 2, 68);
    }
    for (let x = 69; x < 140; x += 6) rect(0, x, -26, 2, 26);
    rect(0, 65, -28, 75, 4);
    rect(9, 12, -58, 5, 9);
    for (let i = 0; i < 4; i++) rect(3, 12 - i * 4, -12 + i * 4, 50 + 8 * i, 1);
    bush(-117, 0, 26, 0);
    bush(-34, 0, 39, 0);
  }
  function van() {
    rect(0, -90, -8, 174, 9);
    shape(3, [-93, -11, -93, -70, -90, -74, 24, -74, 34, -70, 67, -37, 90, -32, 95, -23, 95, -10]);
    rect(4, -88, -74, 114, 2);
    shape(1, [17, -65, 30, -65, 57, -36, 17, -36]);
    shape(0, [35, -67, 64, -37, 59, -37]);
    rect(1, -5, -66, 2, 54);
    rect(1, 11, -66, 1, 55);
    rect(0, 11, -32, 8, 2);
    rect(0, 0, -32, 7, 2);
    rect(2, -92, -21, 184, 6);
    rect(0, 48, -39, 12, 8);
    rect(0, 84, -13, 15, 7);
    rect(7, 84, -29, 9, 5);
    rect(2, -92, -34, 5, 9);
    rect(2, -85, -65, 71, 29);
    rect(3, -84, -64, 70, 27);
    for (let x of [-59, 57]) {
      dot(0, x, -11, 16);
      dot(2, x, -11, 8);
      dot(0, x, -11, 4);
    }
    for (let x of [-66, -4]) rect(0, x, -82, 6, 9);
    for (let i = 0; i < 13; i++) rect(1, -81 + i * 9, -88, 2, 7);
    for (let y of [-88, -83]) rect(0, -92, y, 130, 2.4);
  }
  function wallpaper(paper) {
    paper.width = 720;
    paper.height = 960;
    c = paper.getContext('2d');
    c.scale(2, 2);
    seed = 166;
    colors = ['#142254', '#172967', '#203686', '#2843a1', '#3150b2'];
    rect('#223a8c', 0, 0, 360, 480);
    for (let i = 0; i < 155; i++) {
      const x = rand(360),
        y = rand(377),
        r = rand(0.96) + 0.25;
      if (x < 88 || x > 273 || y > 213) dot('rgba(222,232,255,.52)', x, y, r);
    }
    ridge(284, 18, 3, 360, 0);
    ridge(336, 24, 2, 360, 12);
    ridge(374, 24, 1, 360, 20);
    ridge(442, 22, 0, 360, 46);
    pine(7, 430, 119, 0);
    pine(314, 438, 134, 0);
    pine(346, 446, 161, 0);
    grain(paper, 0.076);
  }
  function pole(x, y, s) {
    at(x, y, s, () => {
      shape(0, [-4, 0, -2, -285, 3, -285, 6, 0]);
      rect(0, -30, -269, 60, 4);
      rect(0, -22, -248, 44, 3);
      rect(1, -13, -222, 11, 24);
      rect(0, -15, -223, 14, 4);
      line(0, 2, -21, -269, 0, -246, 21, -269);
      for (let [a, b] of [
        [-25, -276],
        [17, -276],
        [9, -256],
      ]) {
        rect(0, a - 2, b, 4, 8);
        c.strokeStyle = rgba(0);
        c.lineWidth = 1.18;
        c.beginPath();
        c.moveTo(a, b);
        c.quadraticCurveTo(-146, b + 62 + rand(14), -371, b - 45);
        c.moveTo(a, b);
        c.quadraticCurveTo(224, b + 148 + rand(30), 558, b + 100);
        c.stroke();
      }
      line(0, 1, -1, -236, 117, -93);
    });
  }
  function street() {
    // Side street in silhouette
    rect(1, -85, -27, 170, 24);
    shape(0, [-82, -27, -60, -49, 0, -49, 34, -26]);
    for (let i = 0; i < 8; i++) rect(rand() > 0.7 && !day ? 9 : 0, -75 + i * 19, -22, 8, 11);
  }
  function paint(canvas, width, height, mode, pik) {
    seed = 4067;
    day = mode;
    pikOn = !!pik;
    colors = day ? light : dark;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    c = canvas.getContext('2d', { alpha: false });
    const unit = height / 480,
      w = width / unit;
    c.scale(unit * dpr, unit * dpr);
    rect(5, 0, 0, w, 480);
    if (!day) {
      for (let i = 0; i < w / 3; i++) {
        const x = rand(w),
          y = rand(278),
          a = rand();
        dot(a > 0.87 ? 9 : 7, x, y, 0.25 + rand(0.97));
        if (a > 0.973) {
          line(9, 0.88, x - 3, y, x + 3, y);
          line(9, 0.88, x, y - 3, x, y + 3);
        }
      }
    } else {
      for (let i = 0; i < 7; i++) {
        const x = w * 0.72 + rand(144),
          y = 67 + rand(53);
        line(3, 1.4, x - 7, y - 3, x, y, x + 5, y - 5);
      }
    }
    seed = 546;
    const narrow = w < 780;
    const moonX = narrow ? w * 0.094 : w * 0.204;
    const moonY = narrow ? 57 : 96;
    if (!noMoon) {
      dot(9, moonX, moonY, narrow ? 20 : 32);
      if (!day) dot(5, moonX + 12, moonY - 10, narrow ? 18 : 30);
    }
    cloud(w * 0.83, 125, 179, 20, 6);
    cloud(w * 0.91, 108, 71, 7, 6);
    cloud(w * 0.13, 172, 212, 29, 6);
    cloud(0, 153, 95, 24, 6);
    cloud(w * 0.29, 204, 154, 11, 6);
    cloud(w * 0.75, 206, 290, 22, 6);
    cloud(w * 0.9, 229, 170, 12, 7);
    cloud(w * 0.23, 234, 130, 16, 7);
    ridge(263, 13, 4, w, 0);
    ridge(303, 26, 3, w, 13);
    for (let x = 0; x < w; x += rand(10) + 5) {
      rect(2, x, 321 - rand(8), 7 + rand(36), 38);
      if (rand() > 0.42) rect(day ? 3 : 9, x, 328, rand(6), 2);
    }
    ridge(357, 14, 2, w, 25);
    for (let x = 0; x < w + 80; x += 93 + rand(74)) at(x, 377 + rand(10), 0.5 + rand(0.45), street);
    ridge(404, 14, 1, w, 32);
    const s = Math.min(1.04, w / 1150 + 0.07),
      e = Math.max(0.6, s);
    at(w < 600 ? -66 : 0, 456, e, () => {
      pine(305, -55, 157, 1);
      pine(336, -42, 123, 1);
      pine(377, -33, 90, 1);
      pine(41, -65, 264, 1);
      pine(107, -57, 194, 1);
      at(325, -34, 0.43, cottage.bind(null, 0.43), true);
      pole(w < 600 ? 154 : 92, -8, 1.19);
      if (w < 600) at(148, -9, 0.82, cottage.bind(null, 0.82, true), true);
      else at(154, -19, 0.98, ranch);
      pine(8, -6, 286, 0);
      pine(44, 11, 181, 0);
      pine(280, 4, 122, 0);
    });
    at(
      w < 600 ? w + 71 : w,
      459,
      e,
      () => {
        pine(186, -35, 259, 1);
        pine(225, -19, 240, 1);
        pine(311, -22, 169, 1);
        pine(354, -16, 206, 1);
        pine(376, -16, 149, 1);
        at(359, -26, 0.52, cottage.bind(null, 0.52), true);
        at(129, -5, 1.05, cottage.bind(null, 1.05, w >= 600), true);
        pine(56, -3, 302, 0);
        pine(13, -6, 385, 0);
        pine(87, 0, 197, 0);
        pine(278, 15, 140, 0);
      },
      true,
    );
    for (let x = 0; x < w + 50; x += 22 + rand(30)) bush(x, 466 + rand(12), 14 + rand(31), 0);
    rect(0, 0, 465, w, 15);
    if (w > 820) at(e * 196, 449, e * 0.63, van);
    grain(canvas, 0.145);
  }
  function grain(canvas, amount) {
    // Fine grain in the ink, seeded so the night and morning align.
    const data = c.getImageData(0, 0, canvas.width, canvas.height),
      p = data.data;
    let noise = 987;
    for (let i = 0; i < p.length; i += 4) {
      noise = Math.imul(noise, 16807) >>> 0;
      const a = ((noise >>> 24) - 128) * amount;
      p[i] += a;
      p[i + 1] += a;
      p[i + 2] += a;
    }
    c.putImageData(data, 0, 0);
  }
  // Small scenes for the audience cards, cut from the same street in the morning ink.
  function headset(x, y, s) {
    at(x, y, s, () => {
      c.lineCap = 'round';
      c.strokeStyle = rgba(0);
      c.lineWidth = 3.2;
      c.beginPath();
      c.arc(0, 0, 13, Math.PI * 1.05, Math.PI * 1.95);
      c.stroke();
      rect(0, -16, -2, 7, 12);
      rect(0, 9, -2, 7, 12);
      line(1, 1.6, 12, 9, 12, 16, 3, 18);
      dot(1, 2, 18, 2.2);
      rect(1, -6, 22, 12, 4);
      rect(1, -1.5, 9, 3, 13);
    });
  }
  function office(x, y) {
    // A one-storey office and depot front with a sign band. After hours the office is dark
    // except one window: Pik, answering.
    rect(2, x - 150, y - 82, 300, 82);
    rect(1, x - 156, y - 90, 312, 10);
    rect(4, x - 64, y - 76, 128, 15);
    for (let i = 0; i < 4; i++) {
      const wx = x - 136 + i * 30;
      rect(day ? 5 : i === 2 ? PIK : 0, wx, y - 52, 20, 22);
      rect(day ? 4 : 1, wx + 9.3, y - 52, 1.4, 22);
    }
    rect(1, x - 10, y - 46, 30, 46);
    rect(day ? 5 : 0, x - 6, y - 42, 22, 18);
    for (const gx of [x + 40, x + 92]) {
      rect(3, gx, y - 56, 46, 56);
      for (let j = 1; j < 6; j++) rect(2, gx, y - 56 + j * 9.5, 46, 1.2);
    }
  }
  function vignette(canvas, kind) {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    seed = { owners: 71, companies: 72, partners: 73 }[kind] || 70;
    // Owners and companies: 7:40 p.m., after hours (night). Partners: a working call center (day).
    day = kind === 'partners';
    colors = day ? light : dark;
    pikOn = !day;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    c = canvas.getContext('2d', { alpha: false });
    const unit = height / 200,
      full = width / unit;
    c.scale(unit * dpr, unit * dpr);
    rect(kind === 'partners' ? 7 : 5, 0, 0, full, 200);
    // Narrow cards (phones) get the same scene, scaled down from the bottom centre.
    const k = Math.max(0.72, Math.min(1, full / 380)),
      w = full / k,
      mid = w / 2;
    // Lift a scaled-down scene off the bottom edge; its ground runs on below.
    c.translate(full / 2, 200 - (1 - k) * 60);
    c.scale(k, k);
    c.translate(-mid, -200);
    if (kind === 'partners') {
      // A quiet desk with headsets, seen from the front, the street through the window behind.
      rect(6, 0, 0, w, 200);
      c.save();
      c.beginPath();
      c.rect(mid - 120, 22, 240, 92);
      c.clip();
      rect(5, mid - 120, 22, 240, 92);
      cloud(mid - 60, 52, 90, 8, 6);
      ridge(92, 10, 4, w, 0);
      ridge(106, 10, 3, w, 10);
      c.restore();
      rect(4, 0, 18, w, 4);
      rect(4, mid - 3, 22, 6, 92);
      rect(4, 0, 112, w, 4);
      rect(7, 0, 116, w, 400);
      rect(3, 0, 148, w, 9);
      rect(2, 0, 157, w, 4);
      for (const dx of [-96, 0, 96]) {
        // The middle screen is the client line Pik is taking.
        const pik = dx === 0;
        rect(1, mid + dx - 32, 104, 64, 40);
        rect(pik ? PIK : 6, mid + dx - 29, 107, 58, 33);
        rect(pik ? '#fff' : 4, mid + dx - 25, 112, 30, 3);
        rect(pik ? '#fff' : 4, mid + dx - 25, 119, 44, 3);
        rect(pik ? '#fff' : 4, mid + dx - 25, 126, 22, 3);
        rect(1, mid + dx - 4, 144, 8, 4);
        headset(mid + dx + 47, 126, 1.05);
      }
      rect(3, 0, 196, w, 6);
    } else {
      rect(day ? 6 : 5, 0, 0, w, 200);
      if (!day)
        for (let i = 0; i < w / 4; i++) dot(rand() > 0.85 ? 9 : 7, rand(w), rand(110), 0.3 + rand(0.8));
      dot(9, w * 0.18, 44, 15);
      if (!day) dot(5, w * 0.18 + 6, 39, 13);
      cloud(w * 0.62, 50, 110, 9, 7);
      cloud(w * 0.08, 74, 90, 7, 7);
      ridge(110, 12, 4, w, 0);
      ridge(132, 14, 3, w, 8);
      if (kind === 'owners') {
        at(mid + 50, 170, 0.5, cottage.bind(null, 0.5, true), true);
        pine(mid + 122, 172, 90, 1);
        pine(mid - 132, 172, 80, 1);
        for (let x = 0; x < w + 30; x += 18 + rand(22)) bush(x, 178 + rand(5), 8 + rand(12), 1);
        rect(0, 0, 186, w, 400);
        at(mid - 46, 190, 0.6, van);
      } else {
        office(mid, 172);
        pine(mid - 150, 168, 84, 1);
        pine(mid + 150, 168, 78, 1);
        for (let x = 0; x < w + 30; x += 18 + rand(22)) bush(x, 172 + rand(5), 8 + rand(12), 1);
        rect(0, 0, 180, w, 400);
        at(mid - 104, 192, 0.46, van);
        at(mid, 192, 0.46, van);
        at(mid + 104, 192, 0.46, van);
      }
    }
    grain(canvas, 0.12);
  }
  function vignettes() {
    document.querySelectorAll('canvas.vignette').forEach((cv) => vignette(cv, cv.dataset.kind));
  }
  if (document.querySelector('canvas.vignette')) {
    // Redraw when a card changes size for any reason (resize, font swap, text wrap).
    const seen = new WeakMap();
    const ro = new ResizeObserver((entries) =>
      entries.forEach(({ target }) => {
        const key = target.clientWidth + 'x' + target.clientHeight;
        if (seen.get(target) !== key) {
          seen.set(target, key);
          vignette(target, target.dataset.kind);
        }
      }),
    );
    document.querySelectorAll('canvas.vignette').forEach((cv) => ro.observe(cv));
  }
  // Paint one story (the page may swap the story in place for another audience).
  let watcher;
  function paintStory(root = document) {
    const stage = root.querySelector('.scene');
    if (!stage) return;
    watcher?.disconnect();
    let last = '';
    function draw() {
      const w = stage.clientWidth,
        h = stage.clientHeight,
        key = w + '-' + h;
      if (last === key || !w || !h) return;
      last = key;
      root.querySelectorAll('.scene .art').forEach((el, i) => {
        const mode = el.classList.contains('pik') ? 'pik' : el.classList.contains('morning') || i === 1 ? 'day' : 'night';
        paint(el, w, h, mode === 'day', mode === 'pik');
        if (mode === 'pik') stage.style.setProperty('--pik-x', pikRect ? pikRect.x + 'px' : '50%');
      });
    }
    const wp = root.querySelector('.wallpaper');
    if (wp) wallpaper(wp);
    draw();
    watcher = new ResizeObserver(draw);
    watcher.observe(stage);
  }
  // Scene panels below the story: one canvas each, day or night, with or without Pik's window.
  const panels = new WeakMap();
  const panelWatch = new ResizeObserver((entries) => entries.forEach(({ target }) => paintPanel(target)));
  function paintPanel(cv) {
    const w = cv.clientWidth,
      h = cv.clientHeight,
      key = w + 'x' + h;
    if (!w || !h || panels.get(cv) === key) return;
    panels.set(cv, key);
    noMoon = cv.dataset.moon === 'off';
    paint(cv, w, h, cv.dataset.mode === 'day', cv.dataset.pik === 'on');
    noMoon = false;
  }
  function paintPanels(root = document) {
    root.querySelectorAll('canvas.panel-art').forEach((cv) => {
      panelWatch.observe(cv);
      paintPanel(cv);
    });
  }
  window.pikStreet = (root) => {
    paintStory(root);
    paintPanels(root);
  };
  window.pikWindow = () => pikRect;
  paintStory();
  paintPanels();
})();
