'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Kamera = require('../kamera.js');
const { avluda } = require('../kurallar.js');
const { OYUNCULAR, turOyna } = require('./taklit-oyuncular.js');

const ORAN = 16 / 9, DT = 1 / 60;
const kare = (ek = {}) => ({ x: 0, z: 0, aci: 0, canavar: { x: 0, z: -500 }, gorunur: 1, sarsinti: 0, t: 0, oran: ORAN, ...ek });
const icinde = (k, p) => { const x = Kamera.ekranda(k, p.x, p.z, ORAN); return x !== null && Math.abs(x) < 0.95; };

test('sakinken kamera kayığın tam arkasındadır, canavar yaklaşınca açı genişler', () => {
  const k = Kamera.yap();
  Kamera.otur(k, kare());
  assert.deepEqual([k.konum[0], k.konum[2], k.fov, k.yatis], [0, Kamera.UZAK[0], Kamera.ACI[0], 0]);
  Kamera.otur(k, kare({ canavar: { x: 5, z: -15 } }));
  assert.equal(k.fov, Kamera.ACI[1]);
  // dipteki canavar kamerayı oynatmaz
  Kamera.otur(k, kare({ canavar: { x: 5, z: 15 }, gorunur: 0 }));
  assert.equal(k.fov, Kamera.ACI[0]);
});

test('canavar hangi yandan gelirse gelsin ikisi de kadraja sığar', () => {
  for (let u = 5; u <= 26; u += 1.5) for (let a = 0; a < 6.28; a += 0.1) {
    const k = Kamera.yap(), canavar = { x: Math.sin(a) * u, z: Math.cos(a) * u };
    Kamera.otur(k, kare({ canavar }));
    assert.ok(icinde(k, { x: 0, z: 0 }) && icinde(k, canavar), `uzaklık ${u}, yön ${a.toFixed(1)}`);
  }
});

test('gerçek kovalamacalarda ikisi de çoğunlukla kadrajdadır, son kovalamada yol görünür, kamera sıçramaz', () => {
  let toplam = 0, tam = 0, sonda = 0, yolYok = 0, enSapma = 0, kayikYok = 0, enDonus = 0;
  for (const p of Object.values(OYUNCULAR)) for (let tohum = 1; tohum <= 60; tohum++) {
    const k = Kamera.yap();
    let sure = 0, eski = null;
    turOyna(p, tohum, ({ oyuncu, canavar }, dt) => {
      if (canavar.mod === 'veda') return;      // vedanın kamerası ayrı
      const gorunur = Math.max(0, Math.min(1, (1 - canavar.derinlik) / 0.4));
      Kamera.adim(k, kare({ ...oyuncu, canavar, gorunur }), dt);
      if (eski !== null) enDonus = Math.max(enDonus, Math.abs(Math.atan2(Math.sin(k.sapma - eski), Math.cos(k.sapma - eski))) / dt);
      eski = k.sapma;
      if (!icinde(k, oyuncu)) kayikYok++;
      // son kovalamada canavar arkada kalabilir ama gidilen yol hep görünür
      if (canavar.mod === 'son' && canavar.ardinda) {
        sonda++;
        if (!icinde(k, { x: oyuncu.x - Math.sin(oyuncu.aci) * 20, z: oyuncu.z - Math.cos(oyuncu.aci) * 20 })) yolYok++;
        enSapma = Math.max(enSapma, Math.abs(Math.atan2(Math.sin(k.sapma - oyuncu.aci), Math.cos(k.sapma - oyuncu.aci))));
      }
      // surun ardındaki canavar zaten görünmez, sayılmaz
      const yakin = canavar.mod === 'kovala' && !avluda(oyuncu.x, oyuncu.z) && Math.hypot(canavar.x - oyuncu.x, canavar.z - oyuncu.z) < 28;
      sure = yakin ? sure + dt : 0;
      if (sure < 1) return;      // kamera yerine varsın
      toplam++;
      if (icinde(k, canavar)) tam++;
    });
  }
  assert.ok(toplam > 1000, `${toplam} kare`);
  assert.equal(kayikYok, 0);
  assert.ok(tam / toplam > 0.78, `kadrajda: ${(tam / toplam).toFixed(3)}`);
  assert.ok(sonda > 1000, `${sonda} son kovalama karesi`);
  assert.ok(yolYok / sonda < 0.01, `yol görünmüyor: ${(yolYok / sonda).toFixed(3)}`);
  assert.ok(enSapma < Kamera.SAPMA_SON + 0.2, `en çok sapma ${enSapma.toFixed(2)}`);      // dönüşte yay biraz geride kalır
  assert.ok(enDonus < 5, `en hızlı dönüş ${enDonus.toFixed(2)}`);
});

test('dönüşte içe doğru hafif yatar, durunca doğrulur', () => {
  const k = Kamera.yap();
  let aci = 0;
  Kamera.otur(k, kare());
  for (let i = 0; i < 90; i++) Kamera.adim(k, kare({ aci: aci += 1.8 * DT }), DT);
  assert.ok(k.yatis > 0.03 && k.yatis <= Kamera.YATIS_COK, `${k.yatis}`);
  for (let i = 0; i < 180; i++) Kamera.adim(k, kare({ aci }), DT);
  assert.ok(Math.abs(k.yatis) < 0.001);
  assert.ok(Math.abs(k.konum[0] - Math.sin(aci) * Kamera.UZAK[0]) < 0.05);
});

test('sarsıntı en güçlü anında bile yarım dereceyi geçmez', () => {
  const sakin = Kamera.yap(), k = Kamera.yap(), sinir = Math.PI / 360;
  for (let t = 0; t < 5; t += DT) {
    Kamera.otur(sakin, kare({ t }));
    Kamera.otur(k, kare({ t, sarsinti: 3 }));
    for (const ad of ['sapma', 'egim', 'yatis']) assert.ok(Math.abs(k[ad] - sakin[ad]) < sinir);
  }
});

test('kare hızı kameranın yolunu değiştirmez', () => {
  const son = adet => {
    const k = Kamera.yap(), dt = 2 / adet;
    Kamera.otur(k, kare());
    for (let i = 1; i <= adet; i++) Kamera.adim(k, kare({ z: -10 * i * dt }), dt);
    return k.konum[2];
  };
  assert.ok(Math.abs(son(120) - son(40)) < 0.4);
});

test('sakinken kamera kayığa yakın ve alçaktır; kayanın üstünden geçerken içine girmez', () => {
  const k = Kamera.yap();
  Kamera.otur(k, kare());
  assert.ok(Kamera.UZAK[0] < 7 && k.konum[1] < 3);
  for (const r of [1.5, 2.5, 3.5]) for (let u = 0; u < 9; u += 0.05) {
    Kamera.otur(k, kare({ engeller: [{ x: u, z: Kamera.UZAK[0], r }] }));
    if (u < r + 0.4) assert.ok(k.konum[1] >= Kamera.kayaUstu(r) - 1e-9);
    if (u > r + 3.3) assert.ok(k.konum[1] < 3);
  }
});

test('vedada kayık, iskelenin ışığı ve canavar her ekran oranında kadrajdadır', () => {
  const { ISKELE_ISIGI, VEDA_YERI, ISKELE_UCU } = require('../kurallar.js');
  for (const oran of [0.75, 4 / 3, 16 / 9, 21 / 9]) for (const x of [-6, 0, 6]) {
    const k = Kamera.yap(), kayik = { x, z: ISKELE_UCU + 3 };
    Kamera.otur(k, kare({ ...kayik, oran }));
    Kamera.veda(k, { ...kayik, isik: ISKELE_ISIGI, yer: VEDA_YERI, oran }, 1);
    for (const p of [kayik, ISKELE_ISIGI, VEDA_YERI]) {
      const e = Kamera.ekranda(k, p.x, p.z, oran);
      assert.ok(e !== null && Math.abs(e) < 1, `oran ${oran.toFixed(2)}, kayık ${x}: ${e}`);
    }
  }
});

test('açılış başlangıç ekranının kamerasından oyununkine sıçramadan iner', () => {
  const g = kare({ z: 135 }), poz = s => { const k = Kamera.yap(); Kamera.otur(k, g); s === null ? 0 : Kamera.acilis(k, g, 12, s); return k; };
  const menu = Kamera.yap(), oyunun = poz(null);
  Kamera.otur(menu, g);
  Kamera.suzul(menu, g, 12);
  const yakin = (a, b) => [...a.konum, a.sapma, a.egim, a.yatis, a.fov].forEach((v, i) => assert.ok(Math.abs(v - [...b.konum, b.sapma, b.egim, b.yatis, b.fov][i]) < 1e-9));
  yakin(poz(0), menu);
  yakin(poz(1), oyunun);
  let eski = poz(0), tepe = 0;
  for (let i = 1; i <= 360; i++) {
    const k = poz(i / 360), yol = Math.hypot(...k.konum.map((v, j) => v - eski.konum[j]));
    assert.ok(yol < 0.25 && Math.abs(k.sapma - eski.sapma) < 0.012, `kare ${i}: ${yol.toFixed(2)}`);
    tepe = Math.max(tepe, k.konum[1]);
    eski = k;
  }
  assert.ok(tepe > 12);
});

test('başlangıç ekranında kamera yavaş süzülür, kayık hep sağda kalır', () => {
  const g = kare({ z: 135 });
  let eski = null;
  for (let t = 0; t < 240; t += 0.5) {
    const k = Kamera.yap();
    Kamera.otur(k, g);
    Kamera.suzul(k, g, t);
    const x = Kamera.ekranda(k, 0, 135, ORAN);
    assert.ok(x > 0.25 && x < 0.75, `t=${t}: ${x}`);
    if (eski) assert.ok(Math.hypot(...k.konum.map((v, j) => v - eski[j])) / 0.5 < 0.6);
    eski = k.konum;
  }
});
