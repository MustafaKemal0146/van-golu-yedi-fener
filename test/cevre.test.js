'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../kurallar.js');
const Cevre = require('../cevre.js');

test('kayığın gidebildiği her yer sudur', () => {
  for (let x = -K.SINIR_X; x <= K.SINIR_X; x += 5) for (let z = K.KIYI_Z + 6; z <= K.GUNEY; z += 5)
    assert.ok(Cevre.kiyiUzakligi(x, z) < -2, `${x},${z}`);
  const { x: dogu, z0, z1 } = K.KALE_KOYU;
  for (let x = K.SINIR_X; x <= dogu; x += 4) for (let z = z0; z <= z1; z += 4) assert.ok(Cevre.kiyiUzakligi(x, z) < -2, `${x},${z}`);
});

test('evler karada, köy iskelenin solundadır ve sıralar yamaçta yükselir', () => {
  assert.ok(Cevre.EVLER.length > 25);
  const ort = Array.from({ length: 5 }, (_, s) => Cevre.EVLER.filter(e => e.sira === s)).map(l => l.reduce((t, e) => t + e.y, 0) / l.length);
  for (const e of Cevre.EVLER) assert.ok(Cevre.kiyiUzakligi(e.x, e.z) > 5 && e.x < -5);
  for (let i = 1; i < 5; i++) assert.ok(ort[i] > ort[i - 1] + 3);
});

test('kale suyun içinde, gölün doğu sınırının ötesindedir', () => {
  for (const { x, z, r } of Cevre.KULELER) {
    assert.ok(Cevre.kiyiUzakligi(x, z) < 0);
    assert.ok(x - r * 1.1 > K.SINIR_X + 1);
  }
  for (const s of Cevre.SURLAR) for (const [x] of [s.a, s.b]) assert.ok(x > K.SINIR_X + 8);
});

test('her sazlık sık sazla dolu, kemerlerin yolu saz ve taştan boştur', () => {
  for (const [x, z, r] of K.SAZLIKLAR) assert.ok(Cevre.SAZLAR.filter(s => Math.hypot(s.x - x, s.z - z) < r).length > r * r, `${x},${z}`);
  assert.ok(Cevre.SAZLAR.every(s => s.x < K.SINIR_X || !K.kemerYolunda(s.x, s.z)));
});

test('iskelenin önünde saz yoktur', () => {
  assert.ok(Cevre.SAZLAR.every(s => Math.abs(s.x) > 6 || s.z > K.ISKELE_UCU + 20));
});

test('batık yol ve sütunlar sığlıkta durur, kayığın altından geçecek kadar derindedir', () => {
  const { tas, govde, taban, baslik } = Cevre.BATIK;
  assert.ok(tas.length > 200 && govde.length > 25 && baslik.length > 10, `${tas.length} taş, ${govde.length} parça, ${baslik.length} başlık`);
  const ust = [...tas.map(t => [t, t.h / 2]), ...govde.map(g => [g, g.dik ? g.boy / 2 : g.R]), ...taban.map(t => [t, t.R * 0.45]), ...baslik.map(b => [b, b.R * 1.5])];
  for (const [p, h] of ust) {
    assert.ok(Cevre.sigPay(p.x, p.z) > 0.1, `${p.x},${p.z} sığlığın dışında`);
    assert.ok(p.y + h < -0.55, `${p.x},${p.z} yüzeye çok yakın: ${p.y + h}`);
  }
});

test('köyün ve kalenin önü sığ, gölün ortası derindir', () => {
  assert.ok(Cevre.dipY(-20, -140) > -3.2 && Cevre.dipY(145, -70) > -3.2);
  assert.equal(Cevre.sigPay(0, 0), 0);
  assert.ok(Cevre.dipY(0, 40) < -7);
});

test('fenerden fenere giden yolun her parçasında yakından geçilen bir kaya ve saz vardır', () => {
  let p = [K.BASLANGIC.x, K.BASLANGIC.z];
  const kalan = [...K.FENER_YERLERI];
  while (kalan.length) {
    kalan.sort((a, b) => Math.hypot(a[0] - p[0], a[1] - p[1]) - Math.hypot(b[0] - p[0], b[1] - p[1]));
    // avludaki fenere taç kapıdan gidilir
    const f = kalan.shift(), q = K.avluda(...f) ? [K.KALE_ONU.x, K.KALE_ONU.z] : f, u = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / u, dz = (q[1] - p[1]) / u;
    const aciklik = (x, z) => { const k = Math.max(0, Math.min(u, (x - p[0]) * dx + (z - p[1]) * dz)); return Math.hypot(x - p[0] - dx * k, z - p[1] - dz * k); };
    assert.ok(K.KAYALAR.some(([x, z, r]) => aciklik(x, z) < r + 5.5), `${p} → ${q} kaya`);
    assert.ok(Cevre.SAZLAR.some(s => aciklik(s.x, s.z) < 3), `${p} → ${q} saz`);
    p = q;
  }
});
