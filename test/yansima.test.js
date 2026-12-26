'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Yansima = require('../yansima.js');

test('yansıma ekranın en çok dörtte üçü çözünürlükte çizilir', () => {
  for (const [en, boy] of [[960, 540], [1921, 1081], [3360, 1890], [391, 845], [1, 1]]) {
    const [e, b] = Yansima.boyut(en, boy);
    assert.ok(Number.isInteger(e) && Number.isInteger(b) && e >= 1 && b >= 1);
    if (en > 1) assert.ok(e <= en * 0.75 && b <= boy * 0.75, `${en}x${boy} → ${e}x${b}`);
  }
});
