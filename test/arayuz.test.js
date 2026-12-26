'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Arayuz = require('../arayuz.js');
const Kurallar = require('../kurallar.js');
const { OYUNCULAR, turOyna } = require('./taklit-oyuncular.js');

const oyun = (ek = {}, oyuncu = {}) => {
  const o = Object.assign(Kurallar.yeniOyun(() => 0.5), ek);
  Object.assign(o.oyuncu, oyuncu);
  return o;
};
const FENER0 = { x: Kurallar.FENER_YERLERI[0][0] + 5, z: Kurallar.FENER_YERLERI[0][1] };

test('hedef oyun boyunca hep tek kısa cümledir, vedada susar', () => {
  const cumleler = new Set();
  for (const p of Object.values(OYUNCULAR)) for (let tohum = 1; tohum <= 20; tohum++) turOyna(p, tohum, o => {
    if (o.vardi) assert.equal(Arayuz.hedefYazi(o), '');
    else cumleler.add(Arayuz.hedefYazi(o));
  });
  assert.ok(cumleler.size >= 8, `yalnızca ${cumleler.size} cümle görüldü`);
  for (const c of cumleler) assert.ok(/^[^.!?]+\.$/.test(c) && c.length <= 55, c);
});

test('tehlike hedefte fenerden önce gelir', () => {
  const o = oyun({}, FENER0);
  assert.match(Arayuz.hedefYazi(o), /Boşluk/);
  o.canavar.mod = 'kovala';
  assert.match(Arayuz.hedefYazi(o), /uzaklaş/);
});

test('yalnızca o anda işe yarayan tuşlar görünür', () => {
  const o = oyun();
  assert.deepEqual(Object.keys(Arayuz.tuslar(o)), ['kurek', 'hizli', 'ort', 'yem']);
  Object.assign(o.oyuncu, FENER0);
  assert.ok('yak' in Arayuz.tuslar(o));
  o.ortulu = true;
  assert.ok(!('yak' in Arayuz.tuslar(o)));
  assert.equal(Arayuz.tuslar(o).ort, 'Fenerini aç');
  o.yem.kalan = 5;
  assert.ok(!('yem' in Arayuz.tuslar(o)), 'suda ışık varken');
  Object.assign(o, { yemHak: 0 }).yem.kalan = 0;
  assert.ok(!('yem' in Arayuz.tuslar(o)), 'hak bitince');
  assert.deepEqual(Arayuz.tuslar(oyun({ vardi: true })), {});
});

test('pusulada doğu kuzeyin sağındadır, sola dönünce işaretler sağa kayar', () => {
  const yer = (aci, ad) => Arayuz.cizgiler(aci).find(c => c.ad === ad);
  assert.equal(yer(0, 'K').u, 0);
  assert.ok(yer(0, 'D').u > 0 && yer(0, 'B').u < 0);
  assert.ok(Math.abs(yer(Math.PI / 2, 'B').u) < 1e-9, 'sola çeyrek dönüş batıya bakar');
  assert.ok(yer(0.3, 'K').u > 0);
  assert.equal(yer(0, 'G'), undefined);
});

test('pusula yanan feneri göstermez, sonunda iskeleyi, yakındaysa canavarı gösterir', () => {
  const o = oyun(), turler = g => Arayuz.isaretler(o, g).map(i => i.tur);
  assert.deepEqual(turler(1), [...Array(6).fill('sonuk'), 'hedef']);
  Object.assign(o.canavar, { x: o.oyuncu.x + 10, z: o.oyuncu.z + 1 });
  const c = Arayuz.isaretler(o, 1).pop();
  assert.ok(c.tur === 'canavar' && c.u > 0.9 * Math.PI / 2 / Arayuz.PUSULA_YARI);
  assert.ok(!turler(0).includes('canavar'), 'dipteyken');
  Object.assign(o.canavar, { x: o.oyuncu.x + 0.1, z: o.oyuncu.z + 20 });
  assert.ok(Arayuz.isaretler(o, 1).pop().kenar, 'arkadaki uca yapışır');
  o.fenerler.forEach(f => f.yanik = true);
  assert.deepEqual(turler(0), ['iskele']);
});

test('bitiş yazısı süreyi ve yanan fenerleri söyler', () => {
  assert.equal(Arayuz.bitisYazi({ sonuc: 'kazandi', adet: 7, sure: 402.7 }), '7 fener yandı, yolculuk 6 dakika 42 saniye sürdü.');
  assert.equal(Arayuz.bitisYazi({ sonuc: 'yakalandi', adet: 0, sure: 60 }), 'Hiç fener yanmadı, gölde 1 dakika kaldın.');
  assert.equal(Arayuz.sureYaz(0), '0 saniye');
});

test('kazanınca sonraki seviye, son seviyede yeniden oynama önerilir', () => {
  assert.equal(Arayuz.bitisDugmesi({ sonuc: 'kazandi' }), 'Sonraki seviye');      // 1. seviyeden sonra 2. var
  assert.equal(Arayuz.bitisDugmesi({ sonuc: 'kazandi' }, 0), 'Yeniden oyna');
  assert.equal(Arayuz.bitisDugmesi({ sonuc: 'yakalandi' }), 'Tekrar dene');
  assert.equal(Arayuz.seviyeYazi(1), '');
  assert.equal(Arayuz.seviyeYazi(2), `2. seviye: ${Kurallar.SEVIYELER[1].ad}`);
});

test('açılışta fenerler sırayla ve açılış bitmeden söner', () => {
  for (let i = 0; i < 7; i++) {
    assert.equal(Arayuz.sonus(0, i), 1);
    assert.equal(Arayuz.sonus(Arayuz.ACILIS - 1, i), 0);
    if (i) assert.ok(Arayuz.SONME(i) > Arayuz.SONME(i - 1));
  }
});
