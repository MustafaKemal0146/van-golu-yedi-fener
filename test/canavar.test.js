'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Canavar = require('../canavar.js');

const ag = Canavar.agCikar();
const adet = ag.konum.length / 3;

test('ağ kapalıdır: her kenarı çift sayıda üçgen paylaşır', () => {
  const kenar = new Map();
  for (let i = 0; i < ag.dizin.length; i += 3) for (let e = 0; e < 3; e++) {
    const a = ag.dizin[i + e], b = ag.dizin[i + (e + 1) % 3];
    const ad = Math.min(a, b) * adet + Math.max(a, b);
    kenar.set(ad, (kenar.get(ad) || 0) + 1);
  }
  assert.equal([...kenar.values()].filter(n => n % 2).length, 0);
});

test('canavar tek parçadır', () => {
  const ata = Int32Array.from({ length: adet }, (_, i) => i);
  const bul = a => { while (ata[a] !== a) a = ata[a] = ata[ata[a]]; return a; };
  for (let i = 0; i < ag.dizin.length; i += 3) {
    ata[bul(ag.dizin[i])] = bul(ag.dizin[i + 1]);
    ata[bul(ag.dizin[i + 1])] = bul(ag.dizin[i + 2]);
  }
  const ilk = bul(0);
  assert.ok(ata.every((_, i) => bul(i) === ilk));
});

test('ağ burundan kuyruğa uzanır; köşeler yüzeyin üstünde, normaller birim boydadır', () => {
  let bas = Infinity, son = -Infinity, uzak = 0;
  for (let i = 0; i < ag.konum.length; i += 3) {
    const [x, y, z] = ag.konum.subarray(i, i + 3);
    bas = Math.min(bas, z);
    son = Math.max(son, z);
    if (Math.abs(Canavar.alan(x, y, z)) > 0.02) uzak++;
    assert.ok(Math.abs(Math.hypot(...ag.normal.subarray(i, i + 3)) - 1) < 1e-3);
  }
  assert.ok(bas < 0.3 && son > Canavar.BOY - 0.5, `${bas} … ${son}`);
  assert.ok(uzak < adet * 0.002, `${uzak} köşe yüzeyden uzak`);
});

test('ağzın içinde diş, başın iki yanında zar vardır', () => {
  let dis = 0, zar = 0;
  for (let i = 0; i < adet; i++) {
    const z = ag.konum[i * 3 + 2];
    if (ag.tur[i * 4] > 0 && z < 2.5) dis++;
    if (ag.tur[i * 4 + 2] > 0.9 && z < 4 && Math.abs(ag.konum[i * 3]) > 1) zar++;
  }
  assert.ok(dis > 1000 && zar > 1000, `${dis} diş, ${zar} zar köşesi`);
});

test('düz omurga ağı yerinde bırakır', () => {
  const o = { konum: new Float32Array(Canavar.EKLEM * 3), ust: new Float32Array(Canavar.EKLEM * 3) };
  Canavar.omurgaKur(o, () => 0, () => 0, 1);
  assert.deepEqual([...o.ust.subarray(0, 3)].map(Math.abs), [0, 1, 0]);
  const son = Canavar.EKLEM - 1;
  assert.ok(Math.abs(o.konum[son * 3 + 2] - son * Canavar.EKLEM_ARA) < 1e-3);
  assert.equal(o.konum[son * 3 + 1], 0);
});

test('pul sıraları burundan kuyruğa hep artar, kalın yerde seyrekleşir', () => {
  const ara = z => Canavar.pulSirasi(z + 0.5) - Canavar.pulSirasi(z);
  for (let z = 0; z < Canavar.BOY; z += 0.5) assert.ok(ara(z) > 0, `z ${z}`);
  assert.ok(ara(3.5) > ara(14) * 1.5);
  assert.equal(ag.pul.length, adet);
  assert.ok(ag.pul.every(Number.isFinite));
});

test('zarın dibi ile ucu ayırt edilir, zar dışında kenar bilgisi gerekmez', () => {
  assert.equal(ag.kenar.length, adet);
  let dip = 0, uc = 0;
  for (let i = 0; i < adet; i++) {
    assert.ok(ag.kenar[i] >= 0 && ag.kenar[i] <= 1.5);
    if (ag.tur[i * 4 + 2] < 0.9) continue;
    if (ag.kenar[i] < 0.4) dip++;
    if (ag.kenar[i] > 0.8) uc++;
  }
  assert.ok(dip > 1000 && uc > 1000, `${dip} dip, ${uc} uç`);
});
