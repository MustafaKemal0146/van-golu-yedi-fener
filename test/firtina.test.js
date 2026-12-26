'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Firtina = require('../firtina.js');

test('şimşek bir kez yumuşakça kabarıp söner, ekran yanıp sönmez', () => {
  const ADIM = 1 / 60;
  let tepe = 0, onceki = 0, inis = false;
  for (let yas = 0; yas <= Firtina.SIMSEK_SURE + 0.1; yas += ADIM) {
    const v = Firtina.simsek(yas);
    assert.ok(Math.abs(v - onceki) < 0.04, `${yas.toFixed(2)}: sıçradı`);      // kareden kareye en çok %4
    if (v < onceki - 1e-9) inis = true;
    else if (inis) assert.ok(v <= onceki + 1e-9, 'ikinci kez parladı');
    tepe = Math.max(tepe, v);
    onceki = v;
  }
  assert.ok(tepe > 0.95);
  assert.deepEqual([Firtina.simsek(0), Firtina.simsek(-1), Firtina.simsek(Firtina.SIMSEK_SURE), Firtina.simsek(99)], [0, 0, 0, 0]);
});

test('yağmurun kayması kutunun içinde sarılır, rüzgâr değişince damlalar sıçramaz', () => {
  let kay = [0, 0, 0];
  for (let i = 0; i < 2000; i++) {
    const yeni = Firtina.kaydir(kay, [Math.sin(i / 50) * 5, -15, 3], 1 / 60);
    yeni.forEach((v, k) => {
      const boy = Firtina.KUTU[k], f = Math.abs(v - kay[k]);
      assert.ok(v >= 0 && v < boy);
      assert.ok(Math.min(f, boy - f) < 0.3);
    });
    kay = yeni;
  }
});
