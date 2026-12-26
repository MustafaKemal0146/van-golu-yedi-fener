'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Sis = require('../sis.js');

test('sis yarım çözünürlükte hesaplanır ve her ekran noktasını örter', () => {
  for (const [en, boy] of [[960, 540], [1921, 1081], [391, 845], [1, 1]]) {
    const [e, b] = Sis.boyut(en, boy);
    assert.deepEqual([e, b], [Math.ceil(en / 2), Math.ceil(boy / 2)]);
  }
});

test('sis su yüzeyinde yoğundur, yükseldikçe seyrelir', () => {
  for (let y = 0; y < 60; y++) assert.ok(Sis.yogunluk(y + 1) < Sis.yogunluk(y));
  assert.ok(Sis.yogunluk(10) < Sis.yogunluk(0) * 0.1);
});

test('en kalın sis bile dağları bütünüyle örtmez', () => {
  assert.ok(Sis.gecen(1e6) >= 0.25);
  assert.equal(Sis.gecen(0), 1);
});

test('sis gürültüsü her açılışta aynıdır', () => {
  assert.deepEqual(Sis.gurultu(), Sis.gurultu());
});
