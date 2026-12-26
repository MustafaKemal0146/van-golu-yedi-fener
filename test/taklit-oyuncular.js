/* Acemi, orta ve usta oyuncu taklitleri. Yalnızca gerçek oyuncunun görebildiğini
   (haritadaki nokta, canavarın hali, önündeki kayalar) kullanırlar ve onu da `tepki` saniye geç fark ederler. */
'use strict';
const { yeniOyun, adim, mesafe, fark, SINIR_X, GUNEY, KIYI_Z, ISKELE_UCU, ENGELLER, YAKMA_UZAK, SAZLIKLAR, KOY_ONU, sazlikta, koyOnunde, avluda, KALE_ONU } = require('../kurallar.js');

const OYUNCULAR = {
  // tepki: gecikme (sn) · dikkat: tehlikede durma olasılığı · acele: fenere hızlı kürekle gitme olasılığı
  // dur: kaçarken küreği bıraktığı uzaklık · sapma: dümen hatası (radyan)
  // ort: saklanırken fenerini örtme olasılığı · yem: kovalanınca ya da canavar dibine gelince suya ışık bırakma olasılığı · saz: kovalanınca yakındaki sazlığa ya da köyün önüne sığınma olasılığı
  acemi: { tepki: 1.4, dikkat: 0.25, acele: 0.3, dur: [10, 40], sapma: 0.5, ort: 0.3, yem: 0.2, saz: 0.25 },
  orta: { tepki: 0.8, dikkat: 0.6, acele: 0.12, dur: [15, 32], sapma: 0.3, ort: 0.6, yem: 0.35, saz: 0.55 },
  usta: { tepki: 0.4, dikkat: 0.95, acele: 0.02, dur: [19, 25], sapma: 0.12, ort: 0.95, yem: 0.6, saz: 0.9 },
};

// aynı tohum hep aynı oyunu verir
function tohumlu(tohum) {
  let s = (tohum * 7919 + 13) % 2147483647;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}

// yolu kesen en yakın kayanın ya da taş ayağın kenarından geçen yön; oyuncu onları karşısında görür
function etrafindan(oyuncu, yon, uzak) {
  for (let tur = 0; tur < 3; tur++) {
    let kesen = null;
    for (const e of ENGELLER) {
      const u = mesafe(e, oyuncu), f = fark(Math.atan2(-(e.x - oyuncu.x), -(e.z - oyuncu.z)) - yon);
      const pay = Math.asin(Math.min(1, (e.r + 2.6) / u));
      if (u < Math.min(26, uzak) && Math.abs(f) < pay - 0.01 && (!kesen || u < kesen.u)) kesen = { u, f, pay };
    }
    if (!kesen) break;
    yon += kesen.f - (Math.sign(kesen.f) || 1) * kesen.pay;
  }
  return yon;
}

function sur(oyuncu, hedef, hizli, sapma = 0) {
  const yon = Math.atan2(-(hedef.x - oyuncu.x), -(hedef.z - oyuncu.z)) + sapma;
  const f = fark(etrafindan(oyuncu, yon, mesafe(hedef, oyuncu) - 1) - oyuncu.aci);
  return { sol: f > 0.08, sag: f < -0.08, ileri: Math.abs(f) < 1.2, hizli };
}

// fenere yanaşır, süzülerek yavaşlar ve yanana kadar Boşluk'u basılı tutar
function yanasYak(oyuncu, fener, hizli, sapma) {
  const uzak = mesafe(fener, oyuncu), yak = uzak < YAKMA_UZAK - 0.3;
  const varir = uzak - 3 < oyuncu.hiz / 0.8;      // küreği şimdi bıraksa fenere kadar süzülür
  if (yak || (varir && oyuncu.hiz > 1.5)) return { yak, geri: yak && oyuncu.hiz > 3 };
  return sur(oyuncu, fener, hizli, sapma);
}

// canavardan uzağa; göl kenarına gelince kıyı boyunca döner
function kacisYonu(oyuncu, c) {
  const a = Math.atan2(oyuncu.x - c.x, oyuncu.z - c.z);
  let enIyi = null, enPuan = -Infinity;
  for (let i = -8; i <= 8; i++) {
    const b = a + i * 0.2, x = oyuncu.x + Math.sin(b) * 25, z = oyuncu.z + Math.cos(b) * 25;
    const tasma = Math.max(0, Math.abs(x) - SINIR_X) + Math.max(0, z - GUNEY) + Math.max(0, KIYI_Z + 14 - z);
    const puan = -Math.abs(i) - tasma * 2;
    if (puan > enPuan) { enPuan = puan; enIyi = { x, z }; }
  }
  return enIyi;
}

// kaçarken sığınılacak en yakın yer: canavarın üstünden geçmeden varılan bir sazlık ya da köyün önü; yoksa null
function siginak(oyuncu, c) {
  const [x0, x1, z1] = KOY_ONU, yerler = SAZLIKLAR.map(([x, z]) => ({ x, z }));
  yerler.push({ x: Math.max(x0 + 8, Math.min(x1 - 8, oyuncu.x)), z: z1 - 6 });
  const kac = Math.atan2(-(oyuncu.x - c.x), -(oyuncu.z - c.z));
  return yerler.filter(y => mesafe(y, oyuncu) < 45 && Math.abs(fark(Math.atan2(-(y.x - oyuncu.x), -(y.z - oyuncu.z)) - kac)) < 1.5)
    .sort((a, b) => mesafe(a, oyuncu) - mesafe(b, oyuncu))[0] || null;
}

// Kaleye girip çıkarken sıradaki durak: taç kapı, surun ilk kemeri, avlu. Yol kaleden geçmiyorsa hedefin kendisi
const KEMER = { x: 176.4, z: -71.6 }, KEMER_ONU = { x: 169.5, z: -73.3 }, KEMER_ARDI = { x: 183.5, z: -70 }, AVLU = { x: 190, z: -66 };
function durak(oyuncu, hedef) {
  const { x, z } = oyuncu, icte = avluda(x, z);
  if (avluda(hedef.x, hedef.z)) {
    if (icte) return hedef;
    if (x < 152 || (x < 167 && Math.abs(z - KALE_ONU.z) > 4)) return mesafe(KALE_ONU, oyuncu) < 5 ? KEMER_ONU : KALE_ONU;
    return x < 168 ? KEMER_ONU : KEMER_ARDI;
  }
  if (icte) {
    const eksen = Math.abs((z - KEMER.z) * 0.977 - (x - KEMER.x) * 0.214);      // kemerin ortasından geçen doğruya uzaklık
    return x < 185 && eksen < 1.6 ? KEMER_ONU : KEMER_ARDI;
  }
  return x > 152 ? { x: 146, z: Math.abs(z - KALE_ONU.z) < 9 ? KALE_ONU.z : z } : hedef;
}

// bir oyunu sonuna kadar oynar; 10 dakikada bitmezse sonuc null kalır. izle(o, dt) her adımdan sonra çağrılır
function turOyna(p, tohum, izle = null) {
  const rastgele = tohumlu(tohum), DT = 1 / 30;
  const o = yeniOyun(rastgele), { oyuncu, canavar } = o, arasi = ([a, b]) => a + rastgele() * (b - a);
  const gecmis = [];
  let mod = '', dikkatli = false, dur = 20, sapma = 0, durdu = false, hedef = null, acele = false, ortecek = false, yemAtacak = false, siginacak = false;
  while (!o.sonuc && o.sure < 600) {
    gecmis.push({ mod: canavar.mod, x: canavar.x, z: canavar.z,
      gorunur: canavar.derinlik < 1 && mesafe(canavar, oyuncu) < 55 });
    if (gecmis.length > p.tepki / DT + 1) gecmis.shift();
    const g = gecmis[0], uzak = mesafe(g, oyuncu);
    if (g.mod !== mod) {
      mod = g.mod;
      dikkatli = rastgele() < p.dikkat;
      dur = arasi(p.dur);
      sapma = arasi([-1, 1]) * p.sapma;
      durdu = false;
      ortecek = rastgele() < p.ort;
      yemAtacak = rastgele() < p.yem;
      siginacak = rastgele() < p.saz;
    }
    let tus = {}, sakli = false;
    if (mod === 'kovala') {
      if (uzak > dur) durdu = true;
      else if (uzak < dur * 0.5) durdu = false;
      // sazlıkta bekler; canavar yine de dibine geldiyse oradan çıkar
      const saz = sazlikta(oyuncu.x, oyuncu.z), icte = avluda(oyuncu.x, oyuncu.z);
      const sigindi = icte || siginacak && (koyOnunde(oyuncu.x, oyuncu.z) || saz && uzak > 6);
      if (oyuncu.x > 152 && !sigindi) tus = sur(oyuncu, durak(oyuncu, siginacak ? AVLU : { x: 0, z: 0 }), true);      // kalenin önünde: içeri ya da göle
      else if (!durdu && !sigindi) tus = sur(oyuncu, siginacak && !saz && siginak(oyuncu, g) || kacisYonu(oyuncu, g), true, sapma);
      sakli = (durdu || sigindi) && ortecek;
      if (yemAtacak) { tus.yem = true; yemAtacak = false; }
    } else {
      const bekle = { ara: 32, suphelen: 40, gez: 26 }[mod] || 0;
      const avluIsi = hedef && avluda(oyuncu.x, oyuncu.z) && avluda(hedef.x, hedef.z);      // avluda rahatça yakar, çıkarken bekler
      if (dikkatli && g.gorunur && uzak < bekle && !avluIsi) {
        sakli = ortecek;
        if (yemAtacak && uzak < 14) { tus.yem = true; yemAtacak = false; }
      }
      else {
        const yeni = o.fenerler.filter(f => !f.yanik).sort((a, b) => mesafe(a, oyuncu) - mesafe(b, oyuncu))[0] || null;
        if (yeni !== hedef) { hedef = yeni; acele = rastgele() < p.acele; }
        const varis = hedef || { x: 0, z: ISKELE_UCU }, ara = durak(oyuncu, varis);
        if (mod === 'son') {      // son kovalamada herkes asılır; panikle dümeni şaşar, sıkışınca ışık bırakır
          tus = sur(oyuncu, ara, true, ara === varis && mesafe(varis, oyuncu) > 20 ? sapma : 0);
          if (yemAtacak && uzak < 16) { tus.yem = true; yemAtacak = false; }
        } else tus = ara === hedef ? yanasYak(oyuncu, hedef, acele) : sur(oyuncu, ara, acele && ara === varis);
      }
    }
    tus.ort = sakli !== o.ortulu && !o.basili.ort;   // arka arkaya basmak için tuş önce bırakılır
    adim(o, tus, DT);
    if (izle) izle(o, DT);
  }
  return o;
}

module.exports = { OYUNCULAR, tohumlu, turOyna };
