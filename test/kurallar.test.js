'use strict';
// Çalıştırmak için proje klasöründe: node --test
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const K = require('../kurallar.js');
const { OYUNCULAR, tohumlu, turOyna } = require('./taklit-oyuncular.js');

const DT = 1 / 60;
// Göl ortasında, başlangıç koruması bitmiş oyun; canavar `uzak` birim doğuda.
function kur(uzak, { canavar, oyuncu, tohum = 1, ...durum } = {}) {
  const o = K.yeniOyun(tohumlu(tohum));
  Object.assign(o, { sure: 10 }, durum);
  Object.assign(o.oyuncu, { x: 0, z: 60 }, oyuncu);
  Object.assign(o.canavar, { x: uzak, z: 60, hedef: { x: uzak, z: -100 }, gecisBekle: 99 }, canavar);
  return o;
}
// tus: sabit tuşlar ya da (oyun) => tuşlar. Olayları sırayla döndürür.
function oynat(o, sn, tus = {}, herAdim = () => {}) {
  const olaylar = [];
  for (let i = 0; i < Math.round(sn / DT) && !o.sonuc; i++) {
    const yeni = K.adim(o, typeof tus === 'function' ? tus(o) : tus, DT).filter(ad => ad !== 'bolge');
    olaylar.push(...yeni);
    herAdim(o, yeni);
  }
  return olaylar;
}
const uzaklik = o => K.mesafe(o.oyuncu, o.canavar);
const topla = (o, n) => { for (let i = 0; i < n; i++) o.fenerler[i].yanik = true; o.adet = n; };

describe('kayık', () => {
  // sınırın dibi: ne açık su ne sazlık, kürek hızları burada olduğu gibidir
  const kiyida = () => kur(-140, { oyuncu: { x: 143, z: 150 } });
  test('normal kürek 9, hızlı kürek 14 hıza çıkar', () => {
    const o = kiyida();
    oynat(o, 4, { ileri: true });
    assert.equal(o.oyuncu.hiz, K.KAYIK_HIZ);
    oynat(o, 3, { ileri: true, hizli: true });
    assert.equal(o.oyuncu.hiz, K.HIZLI_KUREK);
  });
  test('Shift bırakılınca hız birden değil yavaşça düşer', () => {
    const o = kiyida();
    oynat(o, 3, { ileri: true, hizli: true });
    oynat(o, DT, { ileri: true });
    assert.ok(o.oyuncu.hiz > 13.8 && o.oyuncu.hiz < 14);
    oynat(o, 2, { ileri: true });
    assert.equal(o.oyuncu.hiz, K.KAYIK_HIZ);
  });
  test('ileri kuzeye götürür, sol tuş sola döndürür', () => {
    const o = kur(140);
    oynat(o, 1, { ileri: true });
    assert.ok(o.oyuncu.z < 60 && o.oyuncu.x === 0);
    oynat(o, 1, { ileri: true, sol: true });
    assert.ok(o.oyuncu.x < 0);
  });
  test('gölün sınırından çıkamaz', () => {
    const o = kur(0, { oyuncu: { x: 149, z: 164, aci: -Math.PI * 0.75 }, canavar: { x: -140 } });
    assert.ok(oynat(o, 3, { ileri: true }).includes('akinti'));
    assert.ok(o.oyuncu.x <= K.SINIR_X && o.oyuncu.z <= K.GUNEY);
  });
});

describe('kayalar ve taş ayaklar', () => {
  // kayığın burnundan kıçına kadar hiçbir yeri engelin içinde değil
  const disarida = ({ oyuncu: { x, z, aci } }) => K.ENGELLER.every(e => [-2.3, 0, 2.3].every(k =>
    Math.hypot(x - Math.sin(aci) * k - e.x, z - Math.cos(aci) * k - e.z) > e.r + 0.85));
  test('kayık hangi yönden gelirse gelsin içinden geçemez', () => {
    for (const e of K.ENGELLER) for (let a = 0; a < 6.2; a += 0.7) {
      const o = kur(0, { sure: 0, oyuncu: { x: e.x + Math.sin(a) * 9, z: e.z + Math.cos(a) * 9, aci: a } });
      oynat(o, 4, { ileri: true, hizli: true }, () => assert.ok(disarida(o)));
    }
  });
  test('burundan vurunca haber verir ve durur, yandan sıyırınca geçer', () => {
    const [x, z, r] = K.KAYALAR[0];
    const kafadan = kur(140, { oyuncu: { x, z: z + 12 } });
    assert.ok(oynat(kafadan, 4, { ileri: true }).includes('carpma'));
    assert.ok(kafadan.oyuncu.hiz < 2);
    const yandan = kur(140, { oyuncu: { x: x + r + 0.7, z: z + 12 } });
    oynat(yandan, 5, { ileri: true });
    assert.ok(yandan.oyuncu.z < z - 5);
  });
  test('fener, burun taş ayağa değmeden yakılabilir', () => {
    assert.ok(K.YAKMA_UZAK > K.AYAK + 2.3 + 0.9 + 2);
    for (const f of K.yeniOyun().fenerler) {
      const o = kur(140, { oyuncu: { x: f.x, z: f.z + 7 } });
      assert.deepEqual(oynat(o, 2.1, { yak: true }), ['fener']);
    }
  });
  test('kayalar fenerlerden, başlangıçtan ve iskeleden uzaktır', () => {
    for (const [x, z, r] of K.KAYALAR) {
      assert.ok(r <= 3.5);
      for (const [a, b] of [...K.FENER_YERLERI, [K.BASLANGIC.x, K.BASLANGIC.z], [0, K.ISKELE_UCU]])
        assert.ok(Math.hypot(x - a, z - b) > r + 10, `${x},${z}`);
    }
  });
  test('iki engelin arası canavarın geçeceği kadar açıktır', () => {
    K.ENGELLER.forEach((a, i) => K.ENGELLER.slice(i + 1).forEach(b =>
      assert.ok(K.mesafe(a, b) > a.r + b.r + 5, `${a.x},${a.z} ile ${b.x},${b.z}`)));
  });
});

describe('kürek sesi', () => {
  test('hızlı kürek normalden, normal kürek durmaktan gürültülü', () => {
    const ses = tus => { const o = kur(140); oynat(o, 3, tus); return o.gurultu; };
    const dur = ses({}), normal = ses({ ileri: true }), hizli = ses({ ileri: true, hizli: true });
    assert.ok(dur < 0.05 && dur < normal && normal < 0.5 && hizli > 0.95);
  });
  test('kürek bırakılınca 2 saniyede söner', () => {
    const o = kur(140);
    oynat(o, 3, { ileri: true, hizli: true });
    oynat(o, 2);
    assert.ok(o.gurultu < 0.08);
  });
});

describe('fenerler ve kazanmak', () => {
  // birinci fenerin yanında duran kayık
  const yaninda = ek => { const [x, z] = K.FENER_YERLERI[0]; return kur(140, { oyuncu: { x, z: z + 6 }, ...ek }); };
  test('fener 2 saniye basılı tutunca bir kez yanar, yanık kalır ve gezen canavarı çeker', () => {
    const o = yaninda(), f = o.fenerler[0];
    assert.deepEqual(oynat(o, 1.9, { yak: true }), []);
    assert.ok(o.yakma > 0.9 && o.yakilan === 0 && !f.yanik);
    assert.deepEqual(oynat(o, 0.2, { yak: true }), ['fener']);
    assert.deepEqual(oynat(o, 3, { yak: true }), []);
    assert.ok(f.yanik);
    assert.equal(o.adet, 1);
    assert.deepEqual(o.canavar.hedef, { x: f.x, z: f.z });
  });
  test('basmadan yanmaz; tuş bırakılınca süre baştan başlar', () => {
    const o = yaninda();
    assert.deepEqual(oynat(o, 3), []);
    oynat(o, 1.5, { yak: true });
    oynat(o, DT);
    assert.equal(o.yakma, 0);
    assert.deepEqual(oynat(o, 1.5, { yak: true }), []);
  });
  test('uzaklaşınca süre sıfırlanır', () => {
    const o = yaninda();
    oynat(o, 1.5, { yak: true });
    o.oyuncu.z += 5;
    oynat(o, DT, { yak: true });
    assert.deepEqual([o.yakma, o.yakilan], [0, -1]);
  });
  test('tam hızla yanından geçerken yetişmez', () => {
    const [x, z] = K.FENER_YERLERI[0];
    const o = kur(140, { oyuncu: { x: x + 3.5, z: z + 20, hiz: K.HIZLI_KUREK } });
    assert.ok(!oynat(o, 4, { ileri: true, hizli: true, yak: true }).includes('fener'));
  });
  test('kayığın feneri örtülüyken yakılmaz, bir kez haber verilir', () => {
    const o = yaninda({ ortulu: true });
    assert.deepEqual(oynat(o, 3, { yak: true }), ['ortuluYakma']);
    assert.equal(o.adet, 0);
  });
  test('yedi fenerle iskeleye varınca veda başlar, bitince kazanılır', () => {
    const o = kur(0, { oyuncu: { x: 0, z: K.ISKELE_UCU + 12 }, canavar: { x: 140, z: 150 } });
    topla(o, 7);
    assert.equal(oynat(o, 4, { ileri: true }).at(-1), 'vardi');
    assert.equal(oynat(o, 40).at(-1), 'kazandi');
    assert.equal(o.sonuc, 'kazandi');
  });
  test('altı fenerle iskele oyunu bitirmez', () => {
    const o = kur(0, { oyuncu: { x: 0, z: K.ISKELE_UCU + 12 }, canavar: { x: 140, z: 150 } });
    topla(o, 6);
    assert.ok(oynat(o, 4, { ileri: true }).includes('kuzey'));
    assert.equal(o.sonuc, null);
  });
  test('biten oyun ilerlemez, sifirla baştan başlatır', () => {
    const o = kur(3, { canavar: { mod: 'kovala', modSure: 5 } });
    oynat(o, 1);
    assert.equal(o.sonuc, 'yakalandi');
    const sure = o.sure, { oyuncu, canavar } = o;
    assert.deepEqual(K.adim(o, { ileri: true }, DT), []);
    assert.equal(o.sure, sure);
    topla(o, 3);
    const { yem } = o;
    Object.assign(o, { ortulu: true, yemHak: 0, yakma: 0.5, yakilan: 2 });
    yem.kalan = 5;
    K.sifirla(o);
    assert.deepEqual([o.ortulu, o.yemHak, o.yakma, o.yakilan, o.yem.kalan], [false, 3, 0, -1, 0]);
    assert.ok(o.yem === yem);
    assert.deepEqual([o.sonuc, o.sure, o.adet, o.gurultu, canavar.mod], [null, 0, 0, 0, 'gez']);
    assert.ok(o.fenerler.every(f => !f.yanik));
    assert.ok(o.oyuncu === oyuncu && o.canavar === canavar, 'çizimin tuttuğu nesneler değişmemeli');
  });
});

describe('canavarın duyması', () => {
  const duyar = (uzak, tus, ek) => oynat(kur(uzak, ek), 1.5, tus).some(ad => ad === 'suphe' || ad === 'saldiri');
  test('20 birimden normal küreği duyar, duranı duymaz', () => {
    assert.equal(duyar(20, { ileri: true }), true);
    assert.equal(duyar(20, {}), false);
  });
  test('35 birimden yalnızca hızlı küreği duyar', () => {
    assert.equal(duyar(35, { ileri: true }), false);
    assert.equal(duyar(35, { ileri: true, hizli: true }), true);
  });
  test('fener toplandıkça daha uzaktan duyar', () => {
    const uzak = 27;
    assert.equal(duyar(uzak, { ileri: true }), false);
    const o = kur(uzak);
    topla(o, 7);
    assert.ok(oynat(o, 1.5, { ileri: true }).includes('suphe'));
  });
  test('kuşkusu sonsuza dek sürmez: 12 saniye sonra saldırır ya da arar', () => {
    for (const ortulu of [false, true]) {
      const o = kur(12, { ortulu });
      o.canavar.mod = 'suphelen';
      const olaylar = oynat(o, 12.5, {}, o => {      // hep 12 birim ötede dönüyor
        if (o.canavar.mod === 'suphelen') { Object.assign(o.canavar, { x: 12, z: 60 }); o.canavar.hedef = { x: 60, z: 60 }; }
      });
      assert.ok(olaylar.includes(ortulu ? 'arama' : 'saldiri'));
    }
  });
  test('ilk 6 saniyede ve kıyının sığlığında saldırmaz', () => {
    const basta = kur(3, { sure: 0 });
    assert.deepEqual(oynat(basta, 5, { ileri: true, hizli: true }), []);
    const kiyida = kur(0, { oyuncu: { x: 40, z: -154 }, canavar: { x: 40, z: -151, mod: 'kovala', modSure: 2 } });
    oynat(kiyida, 4, { sol: true });
    assert.equal(kiyida.sonuc, null);
  });
});

describe('fenerini örtmek', () => {
  const fark = (uzak, ortulu, tus = {}) => oynat(kur(uzak, { ortulu }), 1, tus).some(ad => ad === 'suphe' || ad === 'saldiri');
  test('açık feneri sessizken de görür, örtülüyü görmez', () => {
    assert.equal(fark(13, false), true);
    assert.equal(fark(13, true), false);
  });
  test('örtülüyken de küreği duyar, dibine girince fark eder', () => {
    assert.equal(fark(13, true, { ileri: true }), true);
    assert.equal(fark(4, true), true);
  });
  test('kovalarken örtüp susunca kaybeder, açık kalınca kaybetmez', () => {
    const son = ortulu => oynat(kur(14, { ortulu, canavar: { mod: 'kovala', duyulan: { x: 40, z: 60 }, hedef: { x: 40, z: 60 } } }), 2).includes('arama');
    assert.deepEqual([son(true), son(false)], [true, false]);
  });
  test('tuş basılı kalsa da bir kez değişir', () => {
    const o = kur(140);
    assert.deepEqual(oynat(o, 1, { ort: true }), ['ortuldu']);
    oynat(o, DT);
    assert.deepEqual(oynat(o, 1, { ort: true }), ['acildi']);
  });
});

describe('suya bırakılan ışık', () => {
  const birak = o => { const ilk = oynat(o, DT, { yem: true }); return [...ilk, ...oynat(o, DT)]; };
  test('üç hakkı vardır; yanarken basmak hak harcamaz', () => {
    const o = kur(140, { canavar: { mod: 'dal', bitis: 99, derinlik: 1 } });
    for (let kalan = 2; kalan >= 0; kalan--) {
      assert.deepEqual(birak(o), ['yem']);
      assert.deepEqual(birak(o), []);
      assert.equal(o.yemHak, kalan);
      o.yem.kalan = 0;
    }
    assert.deepEqual(birak(o), ['yemYok']);
  });
  test('kendiliğinden söner', () => {
    const o = kur(0, { canavar: { x: 140, z: -140, hedef: { x: 140, z: 150 } } });
    birak(o);
    assert.ok(!oynat(o, K.ZORLUK.yemSure - 0.5).includes('yemSondu'));
    assert.ok(oynat(o, 1).includes('yemSondu'));
  });
  test('kovalayan canavar ışığa gider, yakalamaz, varınca söndürüp arar', () => {
    const o = kur(12, { canavar: { mod: 'kovala', modSure: 2, aci: Math.PI / 2 } });
    assert.ok(birak(o).includes('oyalandi'));
    assert.equal(o.canavar.mod, 'oyalan');
    const olaylar = oynat(o, 4, { ileri: true });
    assert.deepEqual(olaylar.slice(0, 2), ['yemSondu', 'arama']);
    assert.equal(o.sonuc, null);
  });
  test('uzaktaki, dipteki ve alttan geçen canavar ışığı fark etmez', () => {
    for (const canavar of [{ x: K.ZORLUK.yemGorme + 10 }, { mod: 'dal', bitis: 9 }, { mod: 'gecis' }]) {
      const o = kur(30, { canavar });
      assert.ok(!birak(o).includes('oyalandi'));
    }
  });
});

describe('saldırı', () => {
  test('uyarıdan sonra hazırlık süresi dolmadan yakalamaz, dolunca yakalar', () => {
    const o = kur(2);
    let uyari = null;
    oynat(o, 5, {}, (o, yeni) => { if (yeni.includes('saldiri')) uyari = o.sure; });
    assert.notEqual(uyari, null);
    assert.equal(o.sonuc, 'yakalandi');
    assert.ok(o.sure - uyari >= K.ZORLUK.hazirlik);
  });
  test('nefesi bitince dibe dalar', () => {
    const o = kur(12, { canavar: { mod: 'kovala' } });
    // kayığı hep canavardan 20 birim ötede ve gürültülü tut
    oynat(o, K.ZORLUK.hazirlik + K.ZORLUK.nefes + 0.1, {}, o => {
      Object.assign(o.oyuncu, { x: o.canavar.x - 20, z: o.canavar.z });
      o.gurultu = 1;
    });
    assert.equal(o.canavar.mod, 'dal');
  });
  test('sesin kesilince önce arar, bulamazsa dalar', () => {
    const o = kur(24, { canavar: { mod: 'kovala', hedef: { x: 24, z: 60 }, duyulan: { x: 60, z: 60 } } });
    const olaylar = oynat(o, 12);
    assert.deepEqual(olaylar.slice(0, 2), ['arama', 'dalis']);
  });
});

describe('dalış ve alttan geçiş', () => {
  test('dibe inip 6-10 saniye sonra uzakta geziye döner', () => {
    for (let tohum = 1; tohum <= 50; tohum++) {
      const o = kur(12, { tohum, ortulu: true, canavar: { mod: 'ara', modSure: 9, bitis: 5 } });
      assert.ok(oynat(o, DT).includes('dalis'));
      oynat(o, 2);
      assert.equal(o.canavar.derinlik, 1, 'görünmez olmalı');
      let sure = 2;
      while (o.canavar.mod === 'dal') { oynat(o, DT); sure += DT; }
      assert.ok(sure >= 6 && sure <= 10.1, `süre ${sure}`);
      assert.equal(o.canavar.mod, 'gez');
      assert.ok(uzaklik(o) > 45, `uzaklık ${uzaklik(o)}`);
    }
  });
  test('kayığın altından geçer ama yakalamaz', () => {
    for (let tohum = 1; tohum <= 50; tohum++) {
      const o = kur(20, { tohum, gurultu: 0.4, canavar: { mod: 'suphelen', gecisNiyeti: true, hedef: { x: 0, z: 60 } } });
      let enYakin = Infinity;
      const olaylar = [];
      while (!o.sonuc && o.canavar.mod !== 'dal') {
        olaylar.push(...oynat(o, DT, { ileri: true }));
        enYakin = Math.min(enYakin, uzaklik(o));
        assert.ok(o.sure < 40, 'geçiş bitmedi');
      }
      assert.ok(olaylar.includes('altindan'));
      assert.ok(enYakin < K.YAKALAMA);
      assert.equal(o.sonuc, null);
      assert.ok(o.canavar.gecisBekle > 0, 'hemen ardından yeniden geçmemeli');
    }
  });
});

describe('gölün bölgeleri', () => {
  const [sx, sz] = K.SAZLIKLAR[0];
  const bolgede = (x, z, ek = {}) => kur(0, { ...ek, oyuncu: { x, z }, canavar: { x: x + 140 * (x > 0 ? -1 : 1), z: 150, ...ek.canavar } });
  test('her bölge tanınır ve girişte bir kez haber verilir', () => {
    for (const [x, z, ad] of [[sx, sz, 'sazlik'], [-30, -140, 'koy'], [190, -78, 'kale'], [20, 75, 'acik'], [143, 150, '']]) {
      const o = bolgede(x, z), olaylar = [...K.adim(o, {}, DT), ...K.adim(o, {}, DT)];
      assert.equal(o.bolge, ad);
      assert.equal(olaylar.filter(e => e === 'bolge').length, ad ? 1 : 0);
    }
  });
  test('açık suda kayık hızlanır, ses uzağa gider; sazlıkta ikisi de azalır', () => {
    const ol = (x, z) => {
      const o = bolgede(x, z);
      for (let i = 0; i < 300; i++) { K.adim(o, { ileri: true }, DT); Object.assign(o.oyuncu, { x, z }); }
      return [o.oyuncu.hiz, K.sesPayi(o)];
    };
    const [hizA, sesA] = ol(20, 75), [hizS, sesS] = ol(sx, sz), [hiz, ses] = ol(143, 150);
    assert.ok(hizA > hiz * 1.15 && hizS < hiz * 0.6, `${hizA} ${hiz} ${hizS}`);
    assert.ok(sesA > ses * 1.3 && sesS < ses * 0.6);
  });
  test('sazların içinde açık fenerle duranı görmez, yanından geçse de bulmaz', () => {
    for (const canavar of [{ x: sx + 11, z: sz }, { x: sx + 3.5, z: sz }]) {
      const o = bolgede(sx, sz, { canavar: { ...canavar, hedef: { x: sx + 11, z: -160 } } });
      assert.deepEqual(oynat(o, 1), []);
    }
  });
  test('kovalanırken sazlığa girip susunca izini yitirir', () => {
    const o = bolgede(sx, sz, { gurultu: 0.4, canavar: { x: sx + 16, z: sz, mod: 'kovala', modSure: 2, duyulan: { x: sx + 10, z: sz } } });
    assert.ok(oynat(o, 3).includes('arama'));
    assert.equal(o.sonuc, null);
  });
  test('köyün önünde gürültü bile saldırı getirmez, canavar içeri giremez', () => {
    const [x0, x1, z1] = K.KOY_ONU;
    const o = bolgede(-30, z1 - 6, { canavar: { x: -30, z: z1 + 6, mod: 'kovala', modSure: 2, duyulan: { x: -30, z: z1 - 6 } } });
    oynat(o, 20, { sol: true, ileri: true, hizli: true }, o => {
      Object.assign(o.oyuncu, { x: -30, z: z1 - 6 });
      assert.ok(o.canavar.x < x0 || o.canavar.x > x1 || o.canavar.z > z1);
    });
    assert.equal(o.sonuc, null);
  });
  // her kemerin ortası ve içinden geçen yön
  const gecitler = K.SURLAR.flatMap(({ a, b, kemerler }) => kemerler.map(k => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
    return { x: a[0] + dx * k, z: a[1] + dz * k, nx: -dz, nz: dx };      // n: gölden avluya
  }));
  test('kayık bütün kemerlerden çarpmadan geçer', () => {
    assert.equal(gecitler.length, 7);
    for (const g of gecitler) {
      const o = bolgede(g.x - g.nx * 7, g.z - g.nz * 7);
      o.oyuncu.aci = Math.atan2(-g.nx, -g.nz);
      const gecti = () => (o.oyuncu.x - g.x) * g.nx + (o.oyuncu.z - g.z) * g.nz > 4, olaylar = [];
      for (let i = 0; i < 240 && !gecti(); i++) olaylar.push(...oynat(o, DT, { ileri: true }));
      assert.ok(gecti() && !olaylar.includes('carpma'), `${g.x},${g.z}`);
    }
  });
  test('canavar hiçbir kemerden geçemez ve duvarın ardındaki kayığı yakalayamaz', () => {
    for (const g of gecitler.filter(g => K.avluda(g.x + g.nx * 5, g.z + g.nz * 5))) {
      const kayik = { x: g.x + g.nx * 5, z: g.z + g.nz * 5 };
      const o = bolgede(kayik.x, kayik.z, { canavar: { x: g.x - g.nx * 9, z: g.z - g.nz * 9 } });
      oynat(o, 40, { sol: true }, o => {
        Object.assign(o.oyuncu, kayik);
        o.gurultu = 1;
        assert.ok(!K.avluda(o.canavar.x, o.canavar.z), `${o.canavar.x},${o.canavar.z}`);
      });
      assert.equal(o.sonuc, null);
    }
  });
  test('avludaki fener surların ardındadır; yanınca canavar kalenin önüne gelir, içeri giremez', () => {
    const i = K.FENER_YERLERI.findIndex(([x, z]) => K.avluda(x, z)), [x, z] = K.FENER_YERLERI[i];
    assert.equal(K.FENER_YERLERI.filter(([a, b]) => K.avluda(a, b)).length, 1);
    const o = bolgede(x, z + 6);
    assert.deepEqual(oynat(o, 2.1, { yak: true }), ['fener']);
    assert.ok(o.fenerler[i].yanik);
    assert.deepEqual(o.canavar.hedef, K.KALE_ONU);
  });
  test('avludaki fenerin ayağı katıdır', () => {
    const [x, z] = K.FENER_YERLERI.find(([a, b]) => K.avluda(a, b)), o = bolgede(x, z + 12);
    oynat(o, 4, { ileri: true }, o => assert.ok(K.mesafe(o.oyuncu, { x, z }) > K.AYAK + 0.8));
    assert.ok(o.oyuncu.z > z);
  });
  test('taklit oyuncular avluya girip feneri yakar ve çıkıp kazanır', () => {
    let kazanan = 0;
    for (let tohum = 1; tohum <= 20; tohum++) if (turOyna(OYUNCULAR.usta, tohum).sonuc === 'kazandi') kazanan++;
    assert.ok(kazanan >= 8, `${kazanan}`);      // kazanmak için avludaki fener de yanmış olmalı
  });
  test('surlardan başka yerden avluya girilmez', () => {
    // kayık her noktadan surun dolu yerine sürülür
    for (const c of K.KALE_DUVARI) {
      const o = bolgede(154, Math.max(-126, Math.min(-33, c.z)));
      let onceki = K.avluda(o.oyuncu.x, o.oyuncu.z);
      oynat(o, 5, o => ({ ileri: true, hizli: true }), o => {
        o.oyuncu.aci = Math.atan2(-(c.x - o.oyuncu.x), -(c.z - o.oyuncu.z));
        const simdi = K.avluda(o.oyuncu.x, o.oyuncu.z);
        if (simdi && !onceki) assert.ok(K.kemerYolunda(o.oyuncu.x, o.oyuncu.z, 0.5), `${o.oyuncu.x},${o.oyuncu.z}`);
        onceki = simdi;
      });
    }
  });
  test('sazlıklar kayalardan, fenerlerden ve köyün önünden ayrıdır', () => {
    for (const [x, z, r] of K.SAZLIKLAR) {
      for (const e of K.ENGELLER) assert.ok(Math.hypot(e.x - x, e.z - z) > r + e.r + 1, `${x},${z}`);
      for (const [a, b] of K.FENER_YERLERI) assert.ok(Math.hypot(a - x, b - z) > r + K.YAKMA_UZAK);
      assert.ok(Math.abs(x) + r < K.SINIR_X && !K.koyOnunde(x, z - r));
    }
  });
});

describe('fırtına', () => {
  test('dördüncü fenerle çıkar, yedincide diner', () => {
    const o = kur(140, { ortulu: true });
    topla(o, 3);
    oynat(o, 20);
    assert.equal(o.firtina, 0);
    topla(o, 4);
    assert.equal(oynat(o, 13).filter(ad => ad === 'firtina').length, 1);
    assert.equal(o.firtina, 1);
    topla(o, 7);
    oynat(o, 8);
    assert.deepEqual([o.firtina, Math.hypot(o.ruzgar.x, o.ruzgar.z)], [0, 0]);
  });
  test('rüzgâr duran kayığı sürükler ama küreği yenemez; sazlık siperdir', () => {
    const suruklenme = (x, z) => {
      const o = kur(0, { firtina: 1, oyuncu: { x, z }, canavar: { x: 140, z: 150, mod: 'dal', bitis: 99 } });
      topla(o, 4);
      oynat(o, 3);
      return Math.hypot(o.oyuncu.x - x, o.oyuncu.z - z);
    };
    const acikta = suruklenme(0, 60);
    assert.ok(acikta > 2 && acikta < 3 * K.ZORLUK.ruzgar + 0.01, `${acikta}`);
    assert.ok(suruklenme(...K.SAZLIKLAR[0]) < acikta * 0.5);
    assert.ok(K.ZORLUK.ruzgar < K.KAYIK_HIZ * K.ZORLUK.sazHiz);
  });
  test('menzilin kıyısından bile rüzgârda fener yakılır', () => {
    for (let yon = 0; yon < 6.28; yon += 0.5) {
      const [x, z] = K.FENER_YERLERI[0], o = kur(0, { firtina: 1, ruzgarYon: yon, oyuncu: { x, z: z + K.YAKMA_UZAK - 0.9 }, canavar: { x: 140, z: 150 } });
      topla(o, 5);
      o.fenerler[0].yanik = false;
      assert.ok(oynat(o, 2.1, { yak: true }).includes('fener'), `yön ${yon}`);
    }
  });
  test('şimşekler seyrektir ve canavarı ancak kayığın önündeyken gösterir', () => {
    const o = kur(0, { firtina: 1, canavar: { x: 5, z: 5 } }), anlar = [];
    topla(o, 5);
    let siluet = 0;
    oynat(o, 200, {}, (o, yeni) => {
      Object.assign(o.oyuncu, { x: 0, z: 60 });
      Object.assign(o.canavar, { x: o.sure < 100 ? 5 : 140, z: 5, mod: 'gez', derinlik: 0 });
      if (!yeni.includes('simsek')) return;
      anlar.push(o.sure);
      if (o.siluet) siluet++;
      assert.equal(o.siluet, o.sure < 100);
    });
    assert.ok(anlar.length >= 6 && siluet >= 3);
    for (let i = 1; i < anlar.length; i++) assert.ok(anlar[i] - anlar[i - 1] >= K.SIMSEK_ARA[0] - 0.1);
  });
});

describe('son kovalama ve veda', () => {
  // yedinci feneri şimdi yakan kayık
  const sonFener = (i, canavar) => {
    const [x, z] = K.FENER_YERLERI[i], o = kur(0, { oyuncu: { x, z: z + 6 }, canavar });
    topla(o, 7);
    o.fenerler[i].yanik = false;
    o.adet = 6;
    assert.ok(oynat(o, 2.1, { yak: true }).includes('fener'));
    return o;
  };
  test('hangi fener sona kalırsa kalsın canavar kayığın arkasından çıkar, iskele yolunu kesmez', () => {
    K.FENER_YERLERI.forEach((_, i) => {
      const o = sonFener(i, { x: 0, z: -100 });
      assert.equal(o.canavar.mod, 'son');
      assert.ok(oynat(o, 12).includes('peste'), `fener ${i}`);
      const iskele = { x: 0, z: K.ISKELE_UCU };
      if (o.bolge === 'kale') assert.ok(uzaklik(o) > 50);
      else if (!o.sonuc) assert.ok(K.mesafe(o.canavar, iskele) > K.mesafe(o.oyuncu, iskele));
    });
  });
  test('duranı yakalar, hızlı kürek ondan epey yol kazanır', () => {
    const duran = sonFener(0);
    oynat(duran, 20);
    assert.equal(duran.sonuc, 'yakalandi');
    const kacan = sonFener(0);
    oynat(kacan, 12, o => ({ ileri: true, hizli: true, sag: o.oyuncu.aci > -0.14 }), o => assert.ok(uzaklik(o) > 8));
    assert.equal(kacan.sonuc, null);
  });
  test('köyün önüne kadar gelir ama orada yakalamaz', () => {
    const o = kur(0, { oyuncu: { x: 0, z: -135 }, canavar: { x: 4, z: -105, mod: 'son', ardinda: true } });
    topla(o, 7);
    oynat(o, 20);
    assert.equal(o.sonuc, null);
    assert.ok(o.canavar.z < K.KOY_ONU[2] + 3 && uzaklik(o) > K.YAKALAMA);
  });
  test('sazların içindeki kayığa son kovalamada da dokunmaz', () => {
    const [x, z] = K.SAZLIKLAR[0], o = kur(0, { oyuncu: { x, z }, canavar: { x, z: z + 28, mod: 'son', ardinda: true } });
    topla(o, 7);
    oynat(o, 20, {}, o => assert.ok(uzaklik(o) > K.YAKALAMA));
    assert.equal(o.sonuc, null);
  });
  test('suya bırakılan ışık onu oyalar, sonra yeniden peşe düşer', () => {
    const o = kur(0, { oyuncu: { x: 0, z: 40 }, canavar: { x: 0, z: 70, mod: 'son', ardinda: true } });
    topla(o, 7);
    const olaylar = oynat(o, 6, { yem: true, ileri: true });
    assert.ok(olaylar.includes('oyalandi') && olaylar.includes('yemSondu'));
    assert.equal(o.canavar.mod, 'son');
  });
  test('canavar nereden gelirse gelsin veda sırayla oynar ve yarım dakikada biter', () => {
    for (const [x, z, ardinda] of [[140, 150, false], [-140, -60, false], [0, -112, true], [-30, -120, true], [160, -58, false], [11, -140, true], [20, -40, true]]) {
      const o = kur(0, { oyuncu: { x: -5, z: K.ISKELE_UCU + 6, hiz: 9 }, canavar: { x, z, ardinda, mod: 'son' } });
      topla(o, 7);
      const olaylar = oynat(o, 32, { ileri: true, yem: true, ort: true }, o => { if (o.vardi && !o.sonuc) assert.ok(uzaklik(o) > 5); });
      assert.deepEqual(olaylar.filter(ad => !['yem', 'ortuldu', 'acildi', 'peste', 'oyalandi', 'yemSondu'].includes(ad)), ['vardi', 'egildi', 'bakti', 'dondu', 'kazandi'], `${x},${z}`);
    }
  });
});

describe('denge', () => {
  test('aynı tohum aynı oyunu verir', () => {
    const a = turOyna(OYUNCULAR.orta, 42), b = turOyna(OYUNCULAR.orta, 42);
    assert.deepEqual([a.sonuc, a.sure, a.oyuncu, a.canavar], [b.sonuc, b.sure, b.oyuncu, b.canavar]);
  });
  // ZORLUK değişince bu aralıklar tutmazsa oyun fazla kolay ya da zor olmuştur
  for (const [ad, az, cok] of [['acemi', 20, 40], ['orta', 42, 60], ['usta', 72, 92]]) {
    test(`${ad} 500 turun %${az}-${cok} kadarını kazanır`, t => {
      let kazandi = 0;
      for (let i = 1; i <= 500; i++) if (turOyna(OYUNCULAR[ad], i).sonuc === 'kazandi') kazandi++;
      const oran = kazandi / 5;
      t.diagnostic(`${ad}: %${oran}`);
      assert.ok(oran >= az && oran <= cok, `%${oran} kazandı`);
    });
  }
});
