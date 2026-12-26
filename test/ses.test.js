'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Ses = require('../ses.js');
const Kurallar = require('../kurallar.js');

const HZ = 22050;
const tepe = (v, a = 0, b = v.length) => { let t = 0; for (let i = Math.floor(a); i < b; i++) t = Math.max(t, Math.abs(v[i])); return t; };
const durum = (ek = {}) => {
  const oyun = Kurallar.yeniOyun(() => 0.5);
  Object.assign(oyun.canavar, { x: oyun.oyuncu.x + 10, z: oyun.oyuncu.z, derinlik: 0 });
  return { oynuyor: true, oyun, gorunur: 1, huzur: 0, alev: null, ...ek };
};

test('ses hangi yandaysa oradan gelir, kamera dönünce yeri de döner', () => {
  const d = { x: 10, z: 20, sapma: 0 };
  assert.ok(Ses.yon(d, { x: 40, z: 20 }).pan > 0.9);        // kuzeye bakınca doğu sağdadır
  assert.ok(Ses.yon(d, { x: -20, z: 20 }).pan < -0.9);
  assert.ok(Math.abs(Ses.yon(d, { x: 10, z: -30 }).pan) < 1e-9 && Ses.yon(d, { x: 10, z: -30 }).arka === 0);
  assert.ok(Ses.yon(d, { x: 10, z: 60 }).arka > 0.9);
  assert.ok(Ses.yon({ ...d, sapma: Math.PI / 2 }, { x: 10, z: -30 }).pan > 0.9);      // batıya bakınca kuzey sağdadır
  assert.ok(Ses.yon(d, { dx: 1, dz: 0 }).pan > 0.9);
});

test('kayığın altından geçen ses bir kulaktan ötekine sıçramaz', () => {
  let once = null;
  for (let x = -20; x <= 20; x += 0.25) {
    const { pan } = Ses.yon({ x: 0, z: 0, sapma: 0 }, { x, z: 0 });
    if (once !== null) assert.ok(Math.abs(pan - once) < 0.06);
    once = pan;
  }
});

test('uğultu canavar yaklaştıkça yükselir, dipteyken ve uzaktayken susar', () => {
  const d = durum(), dizi = [80, 60, 40, 20, 5].map(u => { d.oyun.canavar.x = d.oyun.oyuncu.x + u; return Ses.seviyeler(d).ugultu; });
  assert.equal(dizi[0], 0);
  for (let i = 1; i < dizi.length; i++) assert.ok(dizi[i] > dizi[i - 1]);
  assert.equal(Ses.seviyeler({ ...d, gorunur: 0 }).ugultu, 0);
  assert.equal(Ses.seviyeler({ ...d, oynuyor: false }).ugultu, 0);
});

test('yağmur fırtınayla gelir, alev yalnızca yanan fenerin yakınında duyulur', () => {
  const d = durum(), { x, z } = d.oyun.oyuncu;
  assert.equal(Ses.seviyeler(d).yagmur, 0);
  d.oyun.firtina = 1;
  assert.equal(Ses.seviyeler(d).yagmur, 1);
  assert.equal(Ses.seviyeler(d).alev, 0);
  assert.ok(Ses.seviyeler({ ...d, alev: { x: x + 5, z, yan: 1 } }).alev > 0.5);
  assert.equal(Ses.seviyeler({ ...d, alev: { x: x + 40, z, yan: 1 } }).alev, 0);
});

test('hiçbir ses ani girmez', () => {
  for (const g of [undefined, 0, 0.001]) assert.equal(Ses.girisSuresi(g), Ses.GIRIS);
  assert.equal(Ses.girisSuresi(0.4), 0.4);
  for (let n = 1; n <= 4; n++) {
    const v = Ses.kurekGiris(HZ, n);
    assert.ok(tepe(v, 0, 0.01 * HZ) < 0.1 * tepe(v), 'kürek suya girerken patladı');
  }
});

test('kalp atışı ağır ağır kabarır, korkuyla yükselir', () => {
  for (const korku of [0.05, 0.5, 1]) for (const v of Ses.kalp(korku)) {
    assert.ok(v.giris >= 0.2, `giriş ${v.giris}`);
    assert.ok(v.giris <= v.sure / 2, 'ton girişi sürenin yarısında keser');
  }
  Ses.kalp(1).forEach((v, i) => assert.ok(v.guc > Ses.kalp(0)[i].guc));
});

test('üretilen sesler her seferinde aynı, sonlu ve sonunda sessiz', () => {
  for (const yap of [Ses.kurekGiris, Ses.kurekCikis]) {
    const v = yap(HZ, 5);
    assert.ok(v.every(Number.isFinite));
    assert.deepEqual(v, yap(HZ, 5));
    assert.ok(tepe(v, v.length - 0.005 * HZ) < 0.02 * tepe(v));
  }
});

test('döngülerin birleştiği yer sıçramaz', () => {
  const v = Ses.suDongusu(HZ, 11, 5);
  let adim = 0;
  for (let i = 1; i < v.length; i++) adim = Math.max(adim, Math.abs(v[i] - v[i - 1]));
  assert.ok(Math.abs(v[0] - v[v.length - 1]) <= adim);
});

test('düzlenen kaydın yüksekliği baştan sona birbirine yakındır', () => {
  const v = Float32Array.from({ length: HZ * 8 }, (_, i) => (0.02 + 0.3 * Math.sin(Math.PI * i / HZ / 8) ** 2) * Math.sin(i * 0.05));
  const d = Ses.duzle(v, HZ), t = Array.from({ length: 14 }, (_, k) => tepe(d, (0.5 + k * 0.5) * HZ, (1 + k * 0.5) * HZ));
  assert.ok(Math.max(...t) / Math.min(...t) < 1.6);
});

test('sesler.js mp3 dosyalarıyla aynı (değilse: node ses/paketle.js)', () => {
  const kayit = fs.readFileSync(path.join(__dirname, '../ses/sesler.js'), 'utf8');
  assert.ok(kayit === require('../ses/paketle.js')());
});
