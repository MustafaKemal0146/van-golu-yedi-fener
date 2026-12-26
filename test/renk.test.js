'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Renk = require('../renk.js');

test('film eğrisi karanlığı açar, sırayı bozmaz, parlakları kırpmaz', () => {
  for (let i = 0; i < 100; i++) assert.ok(Renk.egri((i + 1) / 100) > Renk.egri(i / 100));
  for (const v of [0.1, 0.2, 0.3]) assert.ok(Renk.egri(v) > v * 1.1);
  assert.equal(Renk.egri(0), 0);
  assert.ok(Renk.egri(1) < 0.97);
});

test('ışıltı ekran boyuna göre hep aynı genişlikte yayılır', () => {
  for (const [en, boy] of [[960, 540], [1920, 1080], [3840, 2160], [390, 844]]) {
    const son = Renk.basamaklar(en, boy).at(-1);
    assert.ok(son[1] >= 12 && son[1] <= 25, `${boy} → ${son[1]}`);
  }
  assert.ok(Renk.basamaklar(1, 1).every(b => b.every(v => v >= 1)));
});
