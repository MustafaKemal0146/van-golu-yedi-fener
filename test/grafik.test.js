'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Grafik = require('../grafik.js');
const Yansima = require('../yansima.js');
const Golge = require('../golge.js');
const Canavar = require('../canavar.js');

const { dusuk, orta, yuksek } = Grafik.KADEMELER;
const depo = ilk => { const d = { grafik: ilk }; return { d, ac: () => ({ getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } }) }; };

test('yüksek kademe oyunun asıl görüntüsüdür', () => {
  assert.deepEqual(yuksek, { ad: 'Yüksek', enCok: Infinity, ornek: 4, ayna: Yansima.ORAN, sis: [26, 16],
    ayGolge: [Golge.EN, Golge.BOY], fenerGolge: 768, sade: false, su: 2 });
  assert.equal(Grafik.oran('yuksek', 3840, 2160, 1), 1);
  assert.equal(Grafik.oran('yuksek', 1920, 1080, 2), 1.75);
});

test('kademe düştükçe hiçbir yük artmaz', () => {
  const yuk = k => [k.enCok, k.ornek, k.ayna, ...k.sis, ...k.ayGolge, k.fenerGolge, k.su, k.sade ? 0 : 1];
  for (const [az, cok] of [[dusuk, orta], [orta, yuksek]]) yuk(az).forEach((v, i) => assert.ok(v <= yuk(cok)[i], `${az.ad} ${i}`));
});

test('düşükte çizilen nokta sınırı aşılmaz, küçük pencere küçülmez', () => {
  for (const [en, boy, nokta] of [[1920, 1080, 1], [3840, 2160, 1], [1536, 864, 1.25]]) {
    const o = Grafik.oran('dusuk', en, boy, nokta);
    assert.ok(en * boy * o * o <= dusuk.enCok * 1.0001);
  }
  assert.equal(Grafik.oran('dusuk', 960, 540, 1), 1);
});

test('seçim saklanır; adres önce gelir, bozuk ya da kapalı depo oyunu durdurmaz', () => {
  const { d, ac } = depo('orta');
  assert.equal(Grafik.oku(null, ac), 'orta');
  assert.equal(Grafik.oku('dusuk', ac), 'dusuk');
  assert.equal(Grafik.oku('toString', ac), 'orta');
  Grafik.yaz('dusuk', ac);
  assert.equal(d.grafik, 'dusuk');
  assert.equal(Grafik.oku(null, depo('eski').ac), Grafik.ILK);
  const kapali = () => { throw new Error('kapalı'); };
  assert.equal(Grafik.oku(null, kapali), Grafik.ILK);
  assert.doesNotThrow(() => Grafik.yaz('orta', kapali));
});

test('ayın gölgesi küçük haritada da tam nokta kadar kayar', () => {
  const u = Math.hypot(0.35, 0.32, 0.88), AY = [-0.35 / u, 0.32 / u, -0.88 / u], h = Math.hypot(AY[0], AY[2]), SAG = [AY[2] / h, 0, -AY[0] / h];
  const a = Golge.orta(AY, [0, 6, 0], [0, -0.3, -1], ...dusuk.ayGolge), b = Golge.orta(AY, [7.77, 6, -31.2], [0.4, -0.3, -1], ...dusuk.ayGolge);
  const n = b.reduce((t, v, i) => t + (v - a[i]) * SAG[i], 0) / (2 * Golge.YARI / dusuk.ayGolge[0]);
  assert.ok(Math.abs(n - Math.round(n)) < 1e-6, `${n}`);
});

test('seyrek canavar aynı köşeleri kullanır, üçgenleri en az üçte ikisi kadar azalır', () => {
  const ag = Canavar.agCikar(), az = Canavar.seyrelt(ag), adet = ag.konum.length / 3;
  assert.ok(az.length % 3 === 0 && az.length < ag.dizin.length / 3 && az.length > ag.dizin.length / 10);
  let uc = [Infinity, -Infinity];
  for (const i of az) { assert.ok(i < adet); const z = ag.konum[i * 3 + 2]; uc = [Math.min(uc[0], z), Math.max(uc[1], z)]; }
  assert.ok(uc[0] < 0.3 && uc[1] > Canavar.BOY - 0.6, `${uc}`);
});
