'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Doku = require('../doku.js');

test('düz yüzeyin normal haritası dümdüzdür, yokuşunki yokuş aşağı bakar', () => {
  const duz = Doku.normalHarita(new Float32Array(16).fill(3), 4, 4, 1, 1);
  for (let i = 0; i < 64; i += 4) assert.deepEqual([...duz.veri.slice(i, i + 3)], [128, 128, 255]);
  const { veri } = Doku.normalHarita(Float32Array.from({ length: 64 }, (_, i) => i % 8), 8, 8, 1, 1);
  assert.ok(veri[3 * 4] < 60 && veri[3 * 4 + 1] === 128);     // sağa yükselir: normal sola yatar
});

const HARITALAR = {
  pul: Doku.pulHarita, tahta: Doku.ahsapHarita,
  taş: () => Doku.tasHarita(Float32Array.from({ length: 128 * 128 }, (_, i) => i % 32 < 3 || (i >> 7) % 32 < 3 ? 0 : 200), 128, 128),
};
for (const [ad, yap] of Object.entries(HARITALAR)) test(`${ad} haritası kabartmalıdır, kenarları birbirini tutar ve hep aynı çıkar`, () => {
  const { en, boy, veri } = yap(), n = (x, y) => veri.subarray((y * en + x) * 4, (y * en + x) * 4 + 4);
  assert.equal(veri.length, en * boy * 4);
  let egik = 0;
  for (let i = 0; i < veri.length; i += 4) {
    assert.ok(Math.abs(Math.hypot(veri[i] - 127.5, veri[i + 1] - 127.5, veri[i + 2] - 127.5) - 127.5) < 2);
    if (veri[i + 2] < 245) egik++;
  }
  assert.ok(egik > en * boy * 0.1, `eğik yer az: ${egik / en / boy}`);
  // komşu sütunlar arasındaki yükseklik farkı kenarda da içeridekinden büyük değildir
  const fark = (x0, x1) => { let t = 0; for (let y = 0; y < boy; y++) t += Math.abs(n(x0, y)[3] - n(x1, y)[3]); return t / boy; };
  let enCok = 0;
  for (let x = 1; x < en; x++) enCok = Math.max(enCok, fark(x - 1, x));
  assert.ok(fark(en - 1, 0) <= enCok * 1.05 + 1);
  assert.deepEqual(yap().veri, veri);
});

test('su dalgacıklarının haritası dengelidir, kenarları bağlanır ve her açılışta aynıdır', () => {
  const { en, boy, veri } = Doku.dalgacikHarita(), al = (x, y, j) => veri[((y % boy) * en + x % en) * 4 + j];
  let kenar = 0, ic = 0;
  for (const j of [0, 1]) {
    let t = 0;
    for (let i = j; i < veri.length; i += 4) t += veri[i];
    assert.ok(Math.abs(t / (en * boy) - 127.5) < 2, `ortalama ${t / (en * boy)}`);
    for (let y = 0; y < boy; y++) { kenar += Math.abs(al(en - 1, y, j) - al(en, y, j)); ic += Math.abs(al(99, y, j) - al(100, y, j)); }
  }
  assert.ok(kenar < ic * 1.6, `kenar ${kenar}, iç ${ic}`);
  assert.deepEqual(veri, Doku.dalgacikHarita().veri);
});
