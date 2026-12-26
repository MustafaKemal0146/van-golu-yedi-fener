'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Nefes = require('../nefes.js');

const anlar = (son, adim = 1 / 60) => Array.from({ length: Math.round(son / adim) }, (_, i) => i * adim);

test('alev titrer ama ne söner ne patlar, kareden kareye sıçramaz', () => {
  for (const tohum of [0, 3, 7]) {
    const v = anlar(120).map(t => Nefes.titre(t, tohum));
    assert.ok(Math.min(...v) > 0.6 && Math.max(...v) < 1.2);
    assert.ok(Math.max(...v) - Math.min(...v) > 0.2);
    assert.ok(v.every((a, i) => !i || Math.abs(a - v[i - 1]) < 0.08));
  }
});

test('göz çoğunlukla açıktır, her aralıkta en az bir kez tam kapanır', () => {
  const v = anlar(Nefes.KIRP_ARA * 40).map(Nefes.kirp);
  assert.ok(v.filter(a => a > 0.05).length / v.length < 0.2);
  const n = Math.round(Nefes.KIRP_ARA * 60);
  for (let i = 0; i < 40; i++) assert.ok(Math.max(...v.slice(i * n, (i + 1) * n)) > 0.95, `${i}. aralık`);
});

test('baş hedefe gecikerek varır, boyun başı omuza doğru sırayla izler', () => {
  const b = Nefes.boyunYap(), varis = {};
  const yerler = [0, 7, 10];
  for (const t of anlar(5)) {
    Nefes.boyunAdim(b, 0.8, 1 / 60);
    for (const s of yerler) if (!(s in varis) && Nefes.boyunYon(b, s) > 0.4 * Nefes.boyunSon(s)) varis[s] = t;
  }
  assert.ok(varis[0] > 0.15 && varis[0] < 0.8, `baş ${varis[0]}`);
  assert.ok(varis[7] > varis[0] + 0.1 && varis[10] > varis[7] + 0.1, JSON.stringify(varis));
  assert.ok(Math.abs(b.aci - 0.8) < 0.01);
  assert.equal(Nefes.boyunYon(b, Nefes.BOYUN_SON), 0);
});

test('düşük kare hızı boynu bozmaz', () => {
  const a = Nefes.boyunYap(), b = Nefes.boyunYap();
  for (let i = 0; i < 60; i++) Nefes.boyunAdim(a, 0.8, 1 / 60);
  for (let i = 0; i < 20; i++) Nefes.boyunAdim(b, 0.8, 0.05);
  assert.ok(Math.abs(a.aci - b.aci) < 0.02);
});

test('boynun kıvrılması kafayı ve gövdeyi yerinden oynatmaz', () => {
  for (const t of anlar(10, 0.3)) for (const s of [0, 2, Nefes.BOYUN_BAS, 15, 25]) assert.equal(Math.abs(Nefes.kivrim(s, t, 1)), 0);
});

test('saçılan damlalar suya düşünce biter ve aynı tohum aynı damlaları verir', () => {
  const ver = { x: 1, y: 0.2, z: 2, adet: 30, guc: 3, yaricap: 0.3, tohum: 5 };
  const d = Nefes.sacilan(ver);
  assert.deepEqual(d, Nefes.sacilan(ver));
  for (const [, , , , hy, , , omur] of d) assert.ok(hy > 0 && Math.abs(hy * omur - Nefes.G / 2 * omur * omur) < 1e-9);
  assert.ok(Math.abs(2 - Nefes.G / 2 * Nefes.dusme(2, 0) ** 2) < 1e-9);
});

test('girdabın ortası çöker, kıyısı düz kalır, süresi bitince su kapanır', () => {
  assert.ok(Nefes.cukur(0, 1.5) > 1.5);
  for (const yas of anlar(Nefes.GIRDAP_SURE, 0.1)) {
    assert.ok(Nefes.cukur(Nefes.GIRDAP_R, yas) < 0.005);
    for (let u = 0; u < 7; u += 0.25) assert.ok(Nefes.cukur(u, yas) >= Nefes.cukur(u + 0.25, yas));
  }
  for (const yas of [-1, 0, Nefes.GIRDAP_SURE]) assert.equal(Nefes.cukur(0, yas), 0);
});

test('vedada baş önce eğilir, sonra ışığa kalkar, en son suya döner; duruş hiç sıçramaz', () => {
  const V = require('../kurallar.js').VEDA, son = V.bekle + V.egil + V.bak + V.don, poz = sn => Nefes.vedaPoz(sn, V);
  assert.deepEqual([poz(0).isik, poz(0).batis], [0, 0]);
  assert.ok(poz(V.bekle + V.egil - 0.5).egim > 0.35 && poz(V.bekle + V.egil - 0.5).isik === 0);
  const bakis = poz(V.bekle + V.egil + 3);
  assert.ok(bakis.egim < 0 && bakis.isik === 1 && bakis.batis === 0);
  assert.equal(poz(son).batis, 1);
  for (let t = 0; t < son; t += 1 / 60) for (const ad of ['egim', 'isik', 'batis']) assert.ok(Math.abs(poz(t + 1 / 60)[ad] - poz(t)[ad]) < 0.02);
});
