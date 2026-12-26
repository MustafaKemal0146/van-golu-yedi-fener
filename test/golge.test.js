'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../golge.js');

const u = Math.hypot(0.35, 0.32, 0.88), AY = [-0.35 / u, 0.32 / u, -0.88 / u];
const nokta = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0);
const h = Math.hypot(AY[0], AY[2]), SAG = [AY[2] / h, 0, -AY[0] / h];
const UST = [AY[1] * SAG[2], AY[2] * SAG[0] - AY[0] * SAG[2], -AY[1] * SAG[0]];

test('ayın gölge haritası tam nokta kadar kayar, kenarlar titremez', () => {
  const a = G.orta(AY, [0, 6, 0], [0, -0.3, -1]);
  for (const [x, z, bx] of [[0.013, 0.4, 0], [7.77, -31.2, 0.4], [-120.5, 88.8, -2]]) {
    const b = G.orta(AY, [x, 6, z], [bx, -0.3, -1]), d = b.map((v, i) => v - a[i]);
    for (const [yon, adim] of [[SAG, 2 * G.YARI / G.EN], [UST, (G.UST - G.ALT) / G.BOY]]) {
      const n = nokta(d, yon) / adim;
      assert.ok(Math.abs(n - Math.round(n)) < 1e-6, `${n}`);
    }
  }
});

test('oyun kamerasında kayık ve önündeki su hangi yöne bakılırsa bakılsın haritanın içindedir', () => {
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a);
    const o = G.orta(AY, [s * 11, 6.2, c * 11], [-s, -0.3, -c]);
    for (const ileri of [-4, 0, 6, 20, 35]) for (const y of [0, 2.2]) {
      const d = [-s * ileri - o[0], y - o[1], -c * ileri - o[2]];
      assert.ok(Math.abs(nokta(d, SAG)) < G.YARI, `yan ${a} ${ileri}`);
      const v = nokta(d, UST);
      assert.ok(v > G.ALT && v < G.UST, `dik ${a} ${ileri} ${v}`);
    }
  }
});
