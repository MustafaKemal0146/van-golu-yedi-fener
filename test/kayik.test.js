'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Kayik = require('../kayik.js');

const uzaklik = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const fazlar = Array.from({ length: 48 }, (_, i) => i / 48 * Math.PI * 2);

test('kayığın iki ucu sivri, ortası geniştir; küpeşte suyun üstünde kalır', () => {
  assert.ok(Kayik.yariEn(0.5, 0) > 0.95);
  for (const yon of [-1, 1]) {
    assert.ok(Kayik.yariEn(1, yon * Kayik.YARI_BOY * 0.97) < 0.1);
    assert.equal(Kayik.yariEn(0.5, yon * (Kayik.YARI_BOY + 0.01)), 0);
  }
  for (let z = -3; z <= 3; z += 0.25) assert.ok(Kayik.kupeste(z) > 0.45 && Kayik.omurga(z) < -0.2);
});

test('kollar her anda küreğe yetişir', () => {
  for (const suY of [() => 0, x => x * 0.12, (x, z) => 0.2 - z * 0.05]) for (const guc of [0, 0.5, 1]) for (const faz of fazlar) {
    for (const { omuz, dirsek, bilek } of Kayik.durus({ faz, guc, suY }).kurekler) {
      assert.ok(Math.abs(uzaklik(omuz, dirsek) - Kayik.KOL) < 1e-6, `üst kol, faz ${faz}`);
      assert.ok(Math.abs(uzaklik(dirsek, bilek) - Kayik.KOL) < 1e-6, `ön kol, faz ${faz}`);
    }
  }
});

test('palalar çekişte suda, dönüşte havadadır; dinlenirken suya değmez', () => {
  const y = (faz, guc, yonler) => Kayik.durus({ faz, guc, yonler }).kurekler.map(k => k.pala[1]);
  assert.ok(y(Math.PI / 2, 1).every(v => v < 0));
  assert.ok(y(Math.PI * 1.5, 1).every(v => v > 0.2));
  assert.ok(y(1, 0).every(v => v > 0.05));
  // yerinde sola dönerken sağ kürek çekerken sol kürek havadadır
  const [sol, sag] = y(Math.PI / 2, 1, [-1, 1]);
  assert.ok(sol > 0.2 && sag < 0);
});

test('çekişte palalar kıça gider, kayık öne atılır, gövde geriye yaslanır', () => {
  const a = Kayik.durus({ faz: 0.3, guc: 1 }), b = Kayik.durus({ faz: Math.PI - 0.3, guc: 1 });
  assert.ok(b.kurekler[0].pala[2] > a.kurekler[0].pala[2] + 1);
  assert.ok(b.atilis > a.atilis + 0.2);
  assert.ok(b.egilme < a.egilme - 0.3);
});
