/* Van Gölü: Yedi Fener — gölün çevresi: kıyı arazisi, köy, iskele, batık kale, kayalıklar, sazlar, fener ayakları
   Yerleşim ve yükseklik hesabı THREE ve sayfa istemez, node'da da çalışır; yalnızca kur() üç boyutlu parçaları yapar.
   Yönler: kuzey -z, doğu +x. Kıyı çizgisi gölün ortasından bakılan açıya göre tanımlıdır. */
'use strict';

const Cevre = (() => {
const K = typeof module !== 'undefined' ? require('./kurallar.js') : Kurallar;
const { sin, cos, abs, min, max, PI, hypot, floor, atan2 } = Math;
const sinirla = (v, a, b) => max(a, min(b, v));
const karistir = (a, b, t) => a + (b - a) * t;
const yumusak = (a, b, v) => { const t = sinirla((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const DERECE = PI / 180;

// Kendi tohumu olan sayılar: sahnenin Math.random sırasını bozmaz, her açılışta aynı yer çıkar
function tohumlu(t) { return () => (t = t * 16807 % 2147483647) / 2147483647; }
const karma = (i, j) => { const s = sin(i * 127.1 + j * 311.7) * 43758.5453; return s - floor(s); };
function gurultu(x, y) {
  const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return karistir(karistir(karma(i, j), karma(i + 1, j), u), karistir(karma(i, j + 1), karma(i + 1, j + 1), u), v);
}
const katli = (x, y) => gurultu(x, y) * 0.55 + gurultu(x * 2.1 + 7, y * 2.1) * 0.28 + gurultu(x * 4.3, y * 4.3 + 3) * 0.17;

// ---------- kıyı ----------
// kıyının oyun alanından uzaklığı: doğuda kalenin, batıda adanın durduğu koylar
const YARI_X = 160, KUZEY = -K.KIYI_Z, GUNEY = K.GUNEY + 12;
const duzluk = (d, a, b, c, e) => yumusak(a, b, d) * (1 - yumusak(c, e, d));   // a-b arası yükselir, c-e arası iner
function kiyiYaricapi(aci) {
  const s = abs(sin(aci)), c = cos(aci), d = atan2(sin(aci), c) / DERECE;
  const r = min(s > 1e-6 ? YARI_X / s : 1e9, abs(c) > 1e-6 ? (c > 0 ? KUZEY : GUNEY) / abs(c) : 1e9);
  const purtuk = katli(cos(aci) * 9 + 20, sin(aci) * 9 + 20) * 12 * (1 - 0.8 * duzluk(d, -46, -40, 2, 9));
  return r + purtuk * (1 - duzluk(d, -5, -3, 3, 5)) + 58 * duzluk(d, 40, 49, 84, 96) + 160 * duzluk(d, -128, -112, -68, -54);
}
const aciOf = (x, z) => atan2(x, -z);
const kiyiUzakligi = (x, z) => hypot(x, z) - kiyiYaricapi(aciOf(x, z));   // karada artı, suda eksi
const nokta = (aci, d) => { const r = kiyiYaricapi(aci) + d; return { x: sin(aci) * r, z: -cos(aci) * r }; };

function yukseklik(x, z) {
  const aci = aciOf(x, z), d = kiyiUzakligi(x, z), derece = aci / DERECE;
  if (d < 0) return max(-7, d * 0.42);
  const koy = duzluk(derece, -52, -40, -5, 3);
  const n = katli(x * 0.021 + 40, z * 0.021 + 40), ince = katli(x * 0.11, z * 0.11) - 0.5;
  const kumsal = 1.15 * yumusak(0, 5, d);
  const tepe = (6 + 30 * n) * yumusak(8, 150, d) * (0.35 + 0.65 * yumusak(4, 24, abs(derece)));
  // köyün sırtı düz bitmez: yer yer çöken, kayalı bir tepe çizgisi
  const sirt = katli(derece * 0.16 + 60, d * 0.012);
  const yamac = 42 * sinirla((d - 5) / 88, 0, 1) + (52 * (sirt - 0.36) - 4) * yumusak(78, 135, d);
  const kale = 1 - 0.8 * duzluk(derece, 38, 48, 86, 96);
  return kumsal + karistir(tepe * kale, yamac, koy) + ince * 2.2 * yumusak(3, 30, d) * (1 - 0.6 * koy);
}

// ---------- sığlıklar ----------
// Köyün ve kalenin önünde su sığdır; dipteki taş yol ve devrik sütunlar kayıktan görünür. Köyünkü kurallardaki KOY_ONU'dur: canavar giremez.
const SIGLIKLAR = [            // x0, x1, z0, z1: tam sığ olan yer; KENAR kadar dışarıda derinleşir
  [K.KOY_ONU[0], K.KOY_ONU[1], -190, K.KOY_ONU[2]],
  [126, 230, -142, -20],
];
const SIG_KENAR = 13, SIG_DIP = -2.35;
const sigPay = (x, z) => SIGLIKLAR.reduce((t, [a, b, c, d]) =>
  max(t, yumusak(SIG_KENAR, 0, hypot(max(a - x, 0, x - b), max(c - z, 0, z - d)))), 0);
// suyun gölgelendiricisi de aynı yeri saydamlaştırır (oyun.js)
const SIG_GLSL = `
  float sigPay(vec2 p) {
    float t = 0.0;
    ${SIGLIKLAR.map(([a, b, c, d]) => `t = max(t, 1.0 - smoothstep(0.0, ${SIG_KENAR.toFixed(1)}, length(max(max(vec2(${a.toFixed(1)}, ${c.toFixed(1)}) - p, p - vec2(${b.toFixed(1)}, ${d.toFixed(1)})), 0.0))));`).join('\n    ')}
    return t;
  }`;
const dipY = (x, z) => karistir(-7.2, SIG_DIP + (katli(x * 0.09 + 11, z * 0.09) - 0.5) * 1.1 + (katli(x * 0.42, z * 0.42 + 5) - 0.5) * 0.3, sigPay(x, z));

// Batık yol: kıyıdan ya da kalenin taç kapısından göle iner. Taşlar ve sütunlar { x, y, z, ... } listesidir.
const YOLLAR = [
  { tohum: 271, nokta: [[-37, -158], [-23, -147], [-10, -135], [-4, -120]] },
  { tohum: 577, nokta: [[164, -76.5], [151, -74.5], [138, -69], [127, -71]] },
];
const BATIK = (() => {
  const tas = [], govde = [], taban = [], baslik = [];
  for (const { tohum, nokta: n } of YOLLAR) {
    const r = tohumlu(tohum), P = i => n[sinirla(i, 0, n.length - 1)];
    const yer = u => {         // noktalardan geçen yumuşak eğri: x, z, yön
      const i = min(floor(u), n.length - 2), t = u - i, e = k => {
        const a = P(i - 1)[k], b = P(i)[k], c = P(i + 1)[k], d = P(i + 2)[k];
        return [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t),
          0.5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * t + 3 * (3 * b - a - 3 * c + d) * t * t)];
      }, [x, dx] = e(0), [z, dz] = e(1), h = hypot(dx, dz);
      return { x, z, tx: dx / h, tz: dz / h, hiz: h };
    };
    let sutun = 2.5, yol = 0;
    for (let u = 0; u < n.length - 1;) {
      const p = yer(u), boy = 0.95 + r() * 0.35, aci = atan2(-p.tz, p.tx), sonu = u / (n.length - 1);
      // enine bir sıra kaldırım taşı; uca doğru eksilir
      for (let v = -2.3 + r() * 0.3; v < 2.2;) {
        const en = 0.8 + r() * 0.55, w = v + en / 2, x = p.x - p.tz * w, z = p.z + p.tx * w;
        if (r() > 0.05 + 0.4 * sonu * sonu) tas.push({ x, y: dipY(x, z) + 0.02 + r() * 0.1, z, aci: aci + (r() - 0.5) * 0.09, boy: boy * 0.95, h: 0.42, en: en * 0.95, rx: (r() - 0.5) * 0.12, rz: (r() - 0.5) * 0.12 });
        v += en;
      }
      // yolun iki yanında karşılıklı sütunlar: kimi kırık dikilir, çoğu devrilip parçalara ayrılmış
      if (yol > sutun) {
        sutun += 6.2;
        for (const yan of [-1, 1]) {
          const x = p.x - p.tz * yan * 3.5, z = p.z + p.tx * yan * 3.5, y = dipY(x, z), R = 0.5 + r() * 0.06;
          taban.push({ x, y: y + 0.05, z, aci, R });
          const kutuk = r() < 0.55 ? 0.35 + r() * 0.55 : 0;
          if (kutuk) govde.push({ x, y: y + 0.3 + kutuk / 2, z, aci, R, boy: kutuk, dik: true });
          if (r() < 0.14) continue;
          // göle doğru, yolun dışına devrilmiş
          const d = atan2(p.tx * yan, -p.tz * yan) + (r() - 0.5) * 1.3, dx = cos(d), dz = sin(d);
          let s = 1.1 + r() * 0.5;
          for (let i = 0, adet = 2 + floor(r() * 3); i < adet; i++) {
            const L = 1.3 + r() * 1.1, q = s + L / 2, gx = x + dx * q + (r() - 0.5) * 0.3, gz = z + dz * q + (r() - 0.5) * 0.3, rr = R * (1 - 0.03 * i);
            govde.push({ x: gx, y: dipY(gx, gz) + rr * 0.62, z: gz, aci: -d + (r() - 0.5) * 0.25, R: rr, boy: L, dik: false, don: r() * 6.3 });
            s += L + 0.1 + r() * 0.4;
          }
          const bx = x + dx * (s + 0.5), bz = z + dz * (s + 0.5);
          baslik.push({ x: bx, y: dipY(bx, bz) + 0.4, z: bz, aci: r() * 6.3, R, rx: 1.2 + r() * 0.9, rz: (r() - 0.5) * 0.8 });
        }
      }
      u += boy / p.hiz; yol += boy;
    }
  }
  return { tas, govde, taban, baslik };
})();

// ---------- köy ----------
// yamaca sıra sıra dizilmiş evler; ön yüzleri göle bakar
const EVLER = (() => {
  const r = tohumlu(4211), evler = [];
  [9, 24, 39, 55, 72].forEach((d, sira) => {
    let a = (-39 + r() * 3) * DERECE;
    const son = (-3.2 - sira * 1.4) * DERECE;
    while (a < son) {
      const w = 7.5 + r() * 4.5, en = 6 + r() * 1.5, h = r() < 0.3 ? 6.9 + r() * 0.7 : 3.9 + r() * 0.6;
      const { x, z } = nokta(a, d + r() * 3.5);
      const R = hypot(x, z);
      if (r() > 0.14 + sira * 0.05 && a + w / 2 / R < son) {
        evler.push({ x, z, y: yukseklik(x, z) + 0.7, aci: -a * 0.75 + (r() - 0.5) * 0.22, w, h, d: en, sira, tohum: 1 + floor(r() * 1e6) });
      }
      a += (w + 2.2 + r() * r() * 11) / R;
    }
  });
  return evler;
})();

// ---------- kale ----------
// yerleri ve kemerleri kurallardadır: kayık onlardan geçer
const KULELER = [
  { h: 27, tohum: 11, kirik: 2.6, egik: [0.02, 0.03] },
  { h: 38, tohum: 23, kirik: 4.4, egik: [0, -0.015] },
  { h: 19, tohum: 37, kirik: 0.4, egik: [0.1, -0.13] },
].map((k, i) => ({ ...K.KULELER[i], ...k }));
const SURLAR = [
  { h: 17, tohum: 5, mazgal: true },
  { h: 14.5, tohum: 9, mazgal: true },
  { h: 18, tohum: 14, tek: true },     // önde tek başına kalmış taç kapı
  { h: 11, tohum: 21 },
].map((s, i) => ({ ...K.SURLAR[i], ...s }));

// ---------- sazlar ----------
const YOL_SAZLARI = K.SEVIYE.yolSazlari;
const SAZLAR = (() => {
  const r = tohumlu(907), sazlar = [];
  const kume = (x, z, n, yay) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 2 * PI, u = Math.sqrt(r()) * yay;
      sazlar.push({ x: x + cos(a) * u, z: z + sin(a) * u, boy: 0.75 + r() * 0.6, aci: r() * 6.3 });
    }
  };
  // kayaların bir yanında
  for (const [x, z, q] of K.KAYALAR) {
    const a = r() * 6.3;
    for (let i = 0; i < 2; i++) { const b = a + i * (0.7 + r()); kume(x + cos(b) * (q + 1.6), z + sin(b) * (q + 1.6), 5 + floor(r() * 5), 1.7); }
  }
  // fenerden fenere giden yolun iki yanında, kayığın sürtünerek geçeceği kadar yakın
  for (const [x, z] of YOL_SAZLARI) for (let i = 0; i < 3; i++) { const a = r() * 6.3; kume(x + cos(a) * 1.6, z + sin(a) * 1.6, 5 + floor(r() * 4), 1.5); }
  // kıyının sığlığında; iskelenin önü açık kalır
  for (let i = 0; i < 74; i++) {
    const a = (r() * 360 - 180) * DERECE, derece = a / DERECE;
    if (derece > -17 && derece < 5) continue;
    const p = nokta(a, -1 - r() * 3.5);
    kume(p.x, p.z, 6 + floor(r() * 8), 3.4);
  }
  // büyük sazlıklar: kayığın saklandığı yerler (kurallardaki SAZLIKLAR); kendi tohumu var ki öbürlerinin yeri değişmesin
  const q = tohumlu(3301);
  for (const [x, z, yaricap] of K.SAZLIKLAR) for (let i = 0, n = Math.round(yaricap * yaricap * 1.3); i < n; i++) {
    const a = q() * 2 * PI, u = Math.sqrt(q()) * (yaricap - 0.6);
    sazlar.push({ x: x + cos(a) * u, z: z + sin(a) * u, boy: 0.95 + q() * 0.55, aci: q() * 6.3 });
  }
  return sazlar;
})();

// ---------- üç boyutlu parçalar ----------
function kur(T, { haleDoku, uT, golge, uKayik = { value: new T.Vector4() } }) {      // uKayik: x, z, burnunun yönü (birim)
  const grup = new T.Group();
  const M = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => new T.Matrix4().compose(
    new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(sx, sy, sz));
  // aynı parçanın bütün kopyaları tek çizimde
  function cogalt(geo, malzeme, yerler, renkler) {
    const o = new T.InstancedMesh(geo, malzeme, yerler.length), c = new T.Color();
    yerler.forEach((m, i) => { o.setMatrixAt(i, m); if (renkler) o.setColorAt(i, c.set(renkler[i])); });
    o.computeBoundingSphere();
    grup.add(o);
    return o;
  }
  // göle yayılan parçalar kare kare ayrılır ki görüşe ve gölge haritalarına girmeyenler çizilmesin
  function yay(geo, malzeme, yerler, renkler) {
    const kareler = new Map();
    yerler.forEach((m, i) => {
      const e = m.elements, ad = floor(e[12] / 60) + ',' + floor(e[14] / 60);
      if (!kareler.has(ad)) kareler.set(ad, []);
      kareler.get(ad).push(i);
    });
    return [...kareler.values()].map(d => cogalt(geo, malzeme, d.map(i => yerler[i]), renkler && d.map(i => renkler[i])));
  }
  function geoYap(konum, normal, uv, dizin) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(konum, 3));
    if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    if (dizin) g.setIndex(dizin);
    if (normal) g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); else g.computeVertexNormals();
    return g;
  }
  function birlestir(parcalar) {
    const k = [], n = [], u = [];
    for (const p of parcalar) {
      const g = p.index ? p.toNonIndexed() : p;
      for (const v of g.attributes.position.array) k.push(v);
      for (const v of g.attributes.normal.array) n.push(v);
      for (const v of g.attributes.uv.array) u.push(v);
    }
    return geoYap(k, n, u);
  }

  // ---- malzemeler ----
  // moloz taş örgü: 8x8 birimlik, kenarları birbirini tutan doku
  function tasDoku() {
    const B = 512, r = tohumlu(77);
    const tuval = () => { const c = document.createElement('canvas'); c.width = c.height = B; return [c, c.getContext('2d')]; };
    const [c1, renk] = tuval(), [c2, kabart] = tuval();
    renk.fillStyle = '#4b4640'; renk.fillRect(0, 0, B, B);
    kabart.fillStyle = '#000'; kabart.fillRect(0, 0, B, B);
    for (let y = 0, sira = 0; sira < 11; sira++) {
      const h = sira === 10 ? B - y : B / 11 + (r() - 0.5) * 12, bas = r() * 60;
      for (let x = bas; x < bas + B - 1;) {
        let w = 34 + r() * 58;
        if (bas + B - x - w < 30) w = bas + B - x;
        const ton = 128 + r() * 92, sari = r() * 20, kay = [0, 0, 0, 0].map(() => 1.5 + r() * 3.5), yuk = 150 + r() * 90;
        const leke = Array.from({ length: 22 }, () => [r(), r(), 1 + r() * 5, r()]);
        for (const x0 of [x, x - B]) {
          const yol = g => { g.beginPath(); g.moveTo(x0 + kay[0] + 3, y + kay[1]); g.lineTo(x0 + w - kay[2] - 3, y + kay[3]);
            g.lineTo(x0 + w - kay[1], y + 5); g.lineTo(x0 + w - kay[3], y + h - 5); g.lineTo(x0 + w - 6, y + h - kay[0]);
            g.lineTo(x0 + 5, y + h - kay[2]); g.lineTo(x0 + kay[2], y + h - 6); g.lineTo(x0 + kay[1], y + 5); g.closePath(); };
          renk.fillStyle = `rgb(${ton + sari},${ton + sari * 0.6},${ton})`; yol(renk); renk.fill();
          kabart.fillStyle = `rgb(${yuk},${yuk},${yuk})`; yol(kabart); kabart.fill();
          for (const [a, b, q, t] of leke) {
            const lx = x0 + 5 + a * (w - 10), ly = y + 5 + b * (h - 10);
            renk.fillStyle = t < 0.6 ? 'rgba(40,36,30,.16)' : 'rgba(255,250,235,.12)';
            kabart.fillStyle = t < 0.6 ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.2)';
            for (const g of [renk, kabart]) { g.beginPath(); g.arc(lx, ly, q, 0, 2 * PI); g.fill(); }
          }
        }
        x += w;
      }
      y += h;
    }
    const nokta = kabart.getImageData(0, 0, B, B).data, gri = new Float32Array(B * B);
    for (let i = 0; i < gri.length; i++) gri[i] = nokta[i * 4];
    return [...[c1, c2].map((c, i) => {
      const d = new T.CanvasTexture(c);
      d.wrapS = d.wrapT = T.RepeatWrapping;
      d.anisotropy = 4;
      if (!i) d.colorSpace = T.SRGBColorSpace;
      return d;
    }), Doku.haritaDoku(T, Doku.tasHarita(gri, B, B))];
  }
  // dünya konumuna göre gürültülü renk; `renk` diffuseColor'ı, `ek` ışımayı değiştirir
  function malzeme(ayar, { renk = '', ek = '', kabart = '', egim = '', kutu = false, tepe = '', son = '', parlak = 0.42, uKayik = null }) {
    const m = new T.MeshStandardMaterial({ roughness: 0.95, ...ayar });
    m.customProgramCacheKey = () => 'cevre' + renk + ek + kabart + egim + kutu + tepe + son + parlak;
    m.onBeforeCompile = p => {
      p.uniforms.uAn = uT;
      if (uKayik) p.uniforms.uKayik = uKayik;
      p.vertexShader = p.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uAn; ${uKayik ? 'uniform vec4 uKayik; attribute vec4 aSap;' : ''} varying vec3 vYer, vYon, vDuz; varying vec2 vDamar;`)
        // ölçeklenmiş birim kutuda taşlar uzamasın diye doku yüzün gerçek boyuna göre serilir
        .replace('#include <uv_vertex>', `#include <uv_vertex>
          ${kutu ? `#ifdef USE_INSTANCING
          vec3 olc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) * position;
          vec2 kuv = abs(normal.x) > 0.5 ? olc.zy : abs(normal.y) > 0.5 ? olc.xz : olc.xy;
          kuv = kuv / ${kutu.toFixed(1)} + fract(instanceMatrix[3].xz * vec2(0.37, 0.53));
          vMapUv = kuv; vBumpMapUv = kuv;
          #ifdef USE_NORMALMAP
          vNormalMapUv = kuv;
          #endif
          #endif` : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 yer = vec4(transformed, 1.0); vec3 yonu = objectNormal; mat4 tam = modelMatrix;
          #ifdef USE_INSTANCING
            yer = instanceMatrix * yer; yonu = mat3(instanceMatrix) * yonu; tam = modelMatrix * instanceMatrix;
          #endif
          ${tepe}
          // damar parçanın en uzun kenarı boyunca gider; her parça tahtanın başka yerinden kesilmiştir
          vec3 boyu = vec3(length(tam[0].xyz), length(tam[1].xyz), length(tam[2].xyz)), dk = position*boyu;
          vDamar = boyu.x > max(boyu.y, boyu.z) ? vec2(dk.x, dk.y + dk.z) : boyu.y > boyu.z ? vec2(dk.y, dk.x + dk.z) : vec2(dk.z, dk.x + dk.y);
          vDamar += fract(tam[3].xz*vec2(0.37, 0.53) + tam[3].y*0.71)*vec2(17.0, 9.0);
          vDuz = position; vYer = (modelMatrix * yer).xyz; vYon = normalize(mat3(modelMatrix) * yonu);`);
      Doku.giydir(p, { bas: 'uniform float uAn; varying vec3 vYer, vYon, vDuz; varying vec2 vDamar;',
        renk: `float uzakta = length(cameraPosition - vYer);${renk}`, kabart, egim, ek, parlak });
      suAlti(p);
      if (son) p.fragmentShader = p.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
${son}`);
    };
    return m;
  }
  // su çizgisinin altı ve dalganın yetiştiği yer ıslak; sınırı düz değil, sızıntılıdır
  // Suyun altında kalan yer: ışık ağı ayın ve fenerin vurduğu yerde oynar, renk derine indikçe suya karışır
  function suAlti(p) {
    p.fragmentShader = p.fragmentShader
      .replace('#include <common>', `#include <common>
        // 0-1 parlak, sürekli değişen ağ; 6.28'de bir tekrarlanır
        float isikAgi(vec2 q, float t) {
          vec2 i = q; float c = 1.0;
          for (int n = 0; n < 4; n++) {
            float a = t*(1.0 - 3.5/float(n + 1));
            i = q + vec2(cos(a - i.x) + sin(a + i.y), sin(a - i.y) + cos(a + i.x));
            c += 1.0/length(vec2(q.x*0.005/sin(i.x + a), q.y*0.005/cos(i.y + a)));
          }
          return min(pow(abs(1.17 - pow(c*0.25, 1.4)), 8.0), 1.0);
        }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (vYer.y < 0.0) {
          vec2 aq = (vYer.xz + vYer.y*vec2(0.4, 1.0))*1.9;
          aq += 0.35*vec2(sin(aq.y*0.7 + uAn*0.4), sin(aq.x*0.6 - uAn*0.3));
          float ag = isikAgi(mod(aq, 6.28318) - 250.0, uAn*0.55 + 23.0)
            * smoothstep(0.0, -0.5, vYer.y)*smoothstep(-6.5, -2.5, vYer.y)*(1.0 - smoothstep(35.0, 90.0, length(cameraPosition - vYer)));
          float ust = 0.35 + 0.65*max(vYon.y, 0.0);
          reflectedLight.directDiffuse *= 0.7 + 10.0*ag*ust;
          totalEmissiveRadiance += diffuseColor.rgb*vec3(0.05, 0.13, 0.14)*(0.35 + 7.0*ag)*ust;
        }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        if (vYer.y < 0.0 && cameraPosition.y > 0.0) {
          float yolu = -vYer.y*(1.0 + 1.25);      // suya giren ve göze dönen ışığın yolu
          gl_FragColor.rgb = gl_FragColor.rgb*exp(-yolu*vec3(0.17, 0.05, 0.065)) + vec3(0.001, 0.016, 0.018)*(1.0 - exp(-yolu*0.2));
        }`);
  }
  const ISLAK = `
    float cizgi = vYer.y + (cgur(vYer*vec3(1.7, 0.5, 1.7))*0.65 + cgur(vYer*6.0)*0.35 - 0.5)*0.9;
    islak = 1.0 - smoothstep(0.35, 0.95, cizgi);`;
  // derz: taşların arası; harcı dökülmüş, yer yer yosun tutmuş
  const DERZ = `
    float tasY = texture2D(bumpMap, vBumpMapUv).r, derz = 1.0 - smoothstep(0.03, 0.34, tasY);
    cila = smoothstep(0.35, 0.6, tasY)*(1.0 - smoothstep(12.0, 40.0, uzakta));   // derzin dik kenarı ışıkta beyaz çizgi olmasın
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.108, 0.095)*(0.5 + cgur(vYer*5.0)), derz*smoothstep(0.35, 0.6, cgur(vYer*0.8 + 4.0))*0.8);`;
  const yosunlu = (derz, pay = 1) => `
    float yosun = ${pay.toFixed(2)}*yosunluk(vYer, vYon, ${derz});
    diffuseColor.rgb = mix(diffuseColor.rgb, yosunRengi(vYer), yosun*0.88);`;
  // taşın pürüzü ve yosunun kabarıklığı; uzakta söner
  const TAS_KABART = '(cgur(vYer*9.0)*0.022 + yosun*(0.03 + 0.05*cgur(vYer*13.0)))*(1.0 - smoothstep(15.0, 60.0, uzakta))';
  const [tasRenk, tasKabart, tasNormal] = tasDoku();
  const tasOrgu = (color, ek) => malzeme({ map: tasRenk, bumpMap: tasKabart, bumpScale: 3, color }, { kutu: 8, ...ek });
  const kaleTas = tasOrgu(0x9aa0aa, {
    renk: `diffuseColor.rgb *= 0.6 + 0.75*cgur(vYer*vec3(0.32, 0.13, 0.32))*(0.7 + 0.6*cgur(vYer*1.3));${DERZ}${yosunlu('derz')}${ISLAK}`,
    kabart: TAS_KABART,
    // ayın karşısında kalan yüzler de gece göğünden biraz ışık alır
    ek: `vec3 tasYon = (vec4(normal, 0.0)*viewMatrix).xyz;      // kabartmalı yüzün dünyadaki yönü
      totalEmissiveRadiance += diffuseColor.rgb*vec3(0.075, 0.105, 0.17)*max(0.3 + 0.6*tasYon.y + 1.15*max(dot(tasYon, vec3(-0.85, 0.0, -0.5)), 0.0), 0.0);`,
  });
  // ışık taşların kenarına ve keski izlerine takılır; bumpMap'i yalnızca derzin yeri için okunur
  kaleTas.normalMap = tasNormal;
  kaleTas.side = T.DoubleSide;
  const evTas = tasOrgu(0xc4b7a4, {
    kutu: 4.6,
    renk: `diffuseColor.rgb *= 0.6 + 0.5*cgur(vYer*0.5) + 0.3*cgur(vYer*3.0);${DERZ}${yosunlu('derz', 0.6)}`,
    kabart: TAS_KABART,
    ek: 'totalEmissiveRadiance += diffuseColor.rgb*vec3(0.12, 0.115, 0.13)*(0.35 + 0.65*max(vYon.z, 0.0));',
  });
  const toprakDam = malzeme({}, { // samanlı kerpiç sıva
    renk: `float kum = cgur(vYer*7.0)*0.6 + cgur(vYer*23.0)*0.4;
      diffuseColor.rgb *= (0.7 + 0.6*cgur(vYer*1.4))*(0.65 + 0.7*kum);
      diffuseColor.rgb *= 1.0 + 0.5*smoothstep(0.7, 0.8, cgur(vYer*vec3(4.0, 30.0, 26.0)));`,
    kabart: 'kum*0.05*(1.0 - smoothstep(20.0, 80.0, uzakta))', ek: 'totalEmissiveRadiance += diffuseColor.rgb*vec3(0.14, 0.15, 0.20);' });
  const ahsapYap = color => malzeme({ roughness: 0.8, color }, {
    renk: `
      vec4 dmr = ahsapEgim(vDamar);
      diffuseColor.rgb *= mix(vec3(0.22, 0.20, 0.18), vec3(1.5, 1.45, 1.35), smoothstep(0.12, 0.82, dmr.x))*(0.75 + 0.5*cgur(vYer*1.3));${ISLAK}
      diffuseColor.rgb = mix(diffuseColor.rgb, yosunRengi(vYer), 0.7*(1.0 - smoothstep(0.1, 0.6, cizgi)));
      islak = max(islak, 0.6*smoothstep(0.5, 0.68, cgur(vYer*vec3(0.9, 0.9, 0.9)))*(1.0 - smoothstep(1.2, 2.2, vYer.y)));`,   // iskeleye sıçrayan su
    egim: 'dmr.zw*0.008*(1.0 - 0.45*islak)',
  });
  const ahsap = ahsapYap(0xffffff);
  const demir = malzeme({ color: 0x17181b, roughness: 0.6, metalness: 0.4 }, {
    renk: `float pas = smoothstep(0.45, 0.7, cgur(vYer*7.0)*0.6 + cgur(vYer*25.0)*0.4);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.035, 0.015), pas*0.75);`,
    kabart: 'pas*0.006*(1.0 - smoothstep(10.0, 30.0, uzakta))',
  });
  const kayaMalzeme = malzeme({}, {
    renk: `
      float kn = cgur(vYer*0.9)*0.5 + cgur(vYer*2.7)*0.27 + cgur(vYer*7.0)*0.14 + cgur(vYer*21.0)*0.09;
      diffuseColor.rgb *= 0.5 + 1.0*kn;
      // eğik tabakalar, koyu çatlaklar, soluk liken lekeleri
      diffuseColor.rgb *= 0.82 + 0.36*cgur(vec3(vYer.x*0.5, vYer.y*5.0 + vYer.x*1.3, vYer.z*0.5));
      // Çatlak, gürültünün 0,5 olduğu ince çizgidir. Fark, yüzey boyunca eğime bölünüp metreye çevrilir;
      // bölünmezse eğimin azaldığı yerde çizgi boru gibi kalınlaşır
      float yarik = 0.0, ypx = uzakta*0.0016;      // bir pikselin yaklaşık eni; dFdx 2x2 bloklar bırakırdı
      if (uzakta < 90.0) {
        vec3 yo = vec3(0.8, 1.7, 0.8), yp = vYer*yo + 31.0
          + 0.22*(vec3(cgur(vYer*4.0), cgur(vYer*4.0 + 9.0), cgur(vYer*4.0 + 18.0)) - 0.5);      // kırık kırık gitsin
        vec4 y0 = cgurEgim(yp);
        vec3 yg = y0.yzw*yo;
        vec3 yn = normalize(vYon);
        yg -= yn*dot(yg, yn);
        float en = 0.008 + 0.016*cgur(vYer*1.9 + 70.0), cizgi = max(en, ypx);      // yarı eni, metre
        yarik = (1.0 - smoothstep(cizgi*0.4, cizgi*1.6, abs(y0.x - 0.5)/max(length(yg), 1e-3)))*min(1.0, en/ypx)
          * smoothstep(0.34, 0.5, cgur(vYer*1.3 + 90.0));      // yer yer kapanır
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.30, 0.22), 0.5*smoothstep(0.68, 0.76, cgur(vYer*3.3 + 50.0)));${yosunlu('0.0')}
      diffuseColor.rgb *= 1.0 - 0.75*yarik;
      // Pürüzün eğimi (metre/metre). Yandan bakınca bir piksel daha çok yer kaplar; ondan ince pürüz söner. Çatlak kabartılmaz
      vec3 kayaEgim = vec3(0.0);
      if (uzakta < 90.0) {
        float kpx = ypx/max(dot(normalize(vYon), normalize(cameraPosition - vYer)), 0.12);
        #define PURUZ(sik, boy) (boy)*(sik)*(1.0 - smoothstep(0.12, 0.4, kpx*(sik)))*cgurEgim(vYer*(sik)).yzw
        kayaEgim = (PURUZ(2.7, 0.12) + PURUZ(7.0, 0.05) + PURUZ(21.0, 0.015) + PURUZ(13.0, 0.05*yosun))*(1.0 - smoothstep(25.0, 90.0, uzakta));
      }${ISLAK}`,
    egim: 'vec2(dot(kayaEgim, dFdx(vYer)), dot(kayaEgim, dFdy(vYer)))',
  });
  const kutu = new T.BoxGeometry(1, 1, 1);

  // ---- arazi ----
  let arazi;
  {
    const N = 720, D = [-26, -14, -7, -3, -1, 0, 1, 2.2, 3.6, 5, 7, 10, 14, 19, 25, 32, 40, 49, 59, 70, 82, 95, 110, 130, 155, 185, 225];
    const k = [], dizin = [];
    for (let i = 0; i <= N; i++) for (const d of D) {
      const a = (i % N) / N * 2 * PI, r = min(kiyiYaricapi(a) + d, 480 + d * 0.05), x = sin(a) * r, z = -cos(a) * r;
      k.push(x, yukseklik(x, z), z);
    }
    const s = D.length;
    for (let i = 0; i < N; i++) for (let j = 0; j < s - 1; j++) { const a = i * s + j; dizin.push(a, a + s, a + 1, a + 1, a + s, a + s + 1); }
    const m = malzeme({ color: 0xffffff }, {
      renk: `
        float gn = cgur(vYer*0.12)*0.5 + cgur(vYer*0.5)*0.3 + cgur(vYer*2.2)*0.2;
        vec3 ot = mix(vec3(0.045, 0.055, 0.028), vec3(0.12, 0.105, 0.055), smoothstep(0.3, 0.7, gn));
        vec3 tasli = vec3(0.15, 0.145, 0.14)*(0.6 + 0.8*cgur(vYer*vec3(0.6, 1.8, 0.6)));
        diffuseColor.rgb = mix(tasli, ot, smoothstep(0.72, 0.92, vYon.y + (gn - 0.5)*0.25));
        diffuseColor.rgb = mix(vec3(0.17, 0.15, 0.12)*(0.7 + 0.6*gn), diffuseColor.rgb, smoothstep(0.7, 1.7, vYer.y + (gn - 0.5)));
        // kıyıda çakıl, yukarıda ot tutamları
        float cakil = 0.0, tutam = cgur(vYer*vec3(5.0, 2.0, 5.0))*0.6 + cgur(vYer*vec3(14.0, 4.0, 14.0))*0.4;
        if (uzakta < 60.0 && vYer.y < 2.6) {
          vec2 h = chucre(vYer*2.4);
          float pay = (1.0 - smoothstep(1.2, 2.4, vYer.y + gn))*(1.0 - smoothstep(18.0, 60.0, uzakta));
          cakil = smoothstep(0.0, 0.3, h.y)*pay;
          diffuseColor.rgb *= mix(1.0, (0.45 + 0.75*smoothstep(0.0, 0.25, h.y))*(0.6 + 0.8*cgur(floor(vYer*2.4 + 0.5)*7.3)), pay);
        }
        diffuseColor.rgb *= 0.65 + 0.7*tutam;${ISLAK}`,
      kabart: 'cgur(vYer*1.1)*0.25*(1.0 - smoothstep(40.0, 160.0, uzakta)) + (cakil*0.07 + tutam*0.08)*(1.0 - smoothstep(15.0, 45.0, uzakta))',
      parlak: 0.6,
    });
    arazi = new T.Mesh(geoYap(k, null, null, dizin), m);
    grup.add(arazi);
  }

  // ---- sığlığın dibi, batık yol, devrik sütunlar ----
  const sigDip = [];
  {
    const kum = malzeme({ color: 0xffffff }, {
      renk: `
        float gn = cgur(vYer*vec3(0.35, 0.0, 0.35))*0.6 + cgur(vYer*vec3(1.6, 0.0, 1.6))*0.4;
        diffuseColor.rgb = mix(vec3(0.115, 0.105, 0.07), vec3(0.23, 0.205, 0.14), gn)*(0.8 + 0.4*cgur(vYer*vec3(19.0, 3.0, 19.0)));
        float cakil = 0.0;
        if (uzakta < 50.0) {
          vec3 ck = vec3(vYer.x*2.7, 3.0, vYer.z*2.7); vec2 h = chucre(ck);
          cakil = smoothstep(0.02, 0.25, h.y)*smoothstep(0.50, 0.62, cgur(vYer*vec3(0.6, 0.0, 0.6) + 8.0))*(1.0 - smoothstep(22.0, 50.0, uzakta));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.26, 0.235)*(0.55 + 0.8*cgur(floor(ck)*3.7)), cakil*0.8);
        }
        // yosun ve çürümüş saz birikmiş koyu yerler
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.07, 0.03), 0.8*smoothstep(0.56, 0.72, cgur(vYer*vec3(0.23, 0.0, 0.23) + 30.0)*0.7 + cgur(vYer*vec3(1.9, 0.0, 1.9))*0.3));`,
      kabart: '(cakil*0.05 + sin(vYer.x*3.1 + vYer.z*5.3 + gn*7.0)*0.012)*(1.0 - smoothstep(15.0, 45.0, uzakta))',
    });
    for (const [a, b, c, d] of SIGLIKLAR) {
      const P = SIG_KENAR, ADIM = 1.25, nx = Math.ceil((b - a + 2 * P) / ADIM), nz = Math.ceil((d - c + 2 * P) / ADIM), k = [], dizin = [];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = a - P + i * ADIM, z = c - P + j * ADIM; k.push(x, dipY(x, z), z); }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const q = j * (nx + 1) + i, x = a - P + (i + 0.5) * ADIM, z = c - P + (j + 0.5) * ADIM;
        if (kiyiUzakligi(x, z) < 3) dizin.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2);     // karanın altında kalanı atla
      }
      const o = new T.Mesh(geoYap(k, null, null, dizin), kum);
      sigDip.push(o);
      grup.add(o);
    }

    // aşınmış, köşeleri yuvarlak taş
    const kaldirim = new T.BoxGeometry(1, 1, 1, 5, 3, 5), kp = kaldirim.attributes.position;
    for (let i = 0; i < kp.count; i++) {
      const v = [kp.getX(i), kp.getY(i), kp.getZ(i)], b = [0.12, 0.2, 0.12], c = v.map((q, j) => sinirla(q, b[j] - 0.5, 0.5 - b[j]));
      const f = v.map((q, j) => (q - c[j]) / b[j]), u = hypot(...f) || 1, m = max(...f.map(abs)) || 1;
      kp.setXYZ(i, ...c.map((q, j) => q + f[j] / u * m * b[j]));
    }
    kaldirim.computeVertexNormals();
    // yivli sütun parçası: boyu 1, yarıçapı 1
    const yivli = new T.CylinderGeometry(1, 1, 1, 80, 1), yp = yivli.attributes.position;
    for (let i = 0; i < yp.count; i++) {
      const x = yp.getX(i), z = yp.getZ(i), R = hypot(x, z);
      if (R > 0.5) { const q = 1 - 0.075 * Math.sqrt(abs(sin(atan2(z, x) * 10))); yp.setXYZ(i, x * q, yp.getY(i), z * q); }
    }
    yivli.computeVertexNormals();
    const tabanGeo = birlestir([new T.BoxGeometry(2.7, 0.3, 2.7), new T.CylinderGeometry(1.12, 1.3, 0.26, 28).translate(0, 0.28, 0)]);
    const baslikGeo = birlestir([new T.CylinderGeometry(1.4, 0.92, 0.55, 28), new T.BoxGeometry(2.9, 0.34, 2.9).translate(0, 0.44, 0)]);
    const mermer = malzeme({ color: 0xffffff }, {
      renk: `
        float kn = cgur(vYer*1.1)*0.5 + cgur(vYer*4.0)*0.3 + cgur(vYer*14.0)*0.2;
        diffuseColor.rgb *= vec3(0.80, 0.76, 0.66)*(0.6 + 0.8*kn);
        float ycat = 1.0 - smoothstep(0.01, 0.045, abs(cgur(vYer*vec3(1.6, 2.2, 1.6) + 12.0) - 0.5));
        diffuseColor.rgb *= 1.0 - 0.55*ycat;
        // üstüne çöken yosun ve mil
        float ortu = smoothstep(0.52, 0.72, kn*0.6 + cgur(vYer*0.7 + 3.0)*0.4 + 0.10*vYon.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.065, 0.095, 0.035), ortu*0.75);`,
      kabart: '(cgur(vYer*5.0)*0.04 + cgur(vYer*17.0)*0.012 - ycat*0.03 + ortu*0.02)*(1.0 - smoothstep(15.0, 50.0, uzakta))',
    });
    const r = tohumlu(88), ton = (l, ek) => l.map(() => new T.Color().setScalar(ek + r() * 0.4));
    const { tas, govde, taban, baslik } = BATIK;
    yay(kaldirim, mermer, tas.map(t => M(t.x, t.y, t.z, t.aci, t.boy, t.h, t.en, t.rx, t.rz)), ton(tas, 0.55));
    // devrik parçanın ekseni yatar: önce kendi çevresinde döner, sonra yana yatırılır
    yay(yivli, mermer, govde.map(g => g.dik ? M(g.x, g.y, g.z, g.aci, g.R, g.boy, g.R)
      : M(g.x, g.y, g.z, g.aci).multiply(M(0, 0, 0, 0, 1, 1, 1, 0, PI / 2)).multiply(M(0, 0, 0, g.don, g.R, g.boy, g.R))), ton(govde, 0.8));
    yay(tabanGeo, mermer, taban.map(t => M(t.x, t.y, t.z, t.aci, t.R, t.R, t.R)), ton(taban, 0.75));
    yay(baslikGeo, mermer, baslik.map(b => M(b.x, b.y, b.z, b.aci, b.R, b.R, b.R, b.rx, b.rz)), ton(baslik, 0.8));
  }

  // ---- kayalar ----
  // rastgele düzlemlerle kesilmiş küre: köşeli, yüzleri düz kaya
  function kayaGeo(tohum, ayrinti) {
    const r = tohumlu(tohum), duzlem = Array.from({ length: 17 }, () => {
      const y = r() * 2 - 1, a = r() * 2 * PI, q = Math.sqrt(1 - y * y);
      return [cos(a) * q, y, sin(a) * q, 0.68 + r() * 0.3];
    });
    const g = new T.IcosahedronGeometry(1, ayrinti), p = g.attributes.position, bul = new Map(), k = [], dizin = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ad = [x, y, z].map(v => Math.round(v * 1e4)).join();
      if (!bul.has(ad)) {
        let u = 1.12;
        for (const [a, b, c, h] of duzlem) { const n = x * a + y * b + z * c; if (n > 0.01) u = min(u, h / n); }
        u *= 0.97 + 0.09 * katli(x * 3 + 9 + z, y * 3 + 9 - z);
        bul.set(ad, k.length / 3);
        k.push(x * u, y * u, z * u);
      }
      dizin.push(bul.get(ad));
    }
    return geoYap(k, null, null, dizin);
  }
  {
    const r = tohumlu(31), renk = () => new T.Color().setHSL(0.08 + r() * 0.06, 0.07, 0.42 + r() * 0.14);
    // göldeki kayalıklar: suyun yüzündeki eni kurallardaki yarıçapı aşmaz
    const buyuk = [[], []], kucuk = [[], [], []], bR = [[], []], kR = [[], [], []];
    const ufak = (x, y, z, s, yassi = 0.75) => { const i = floor(r() * 3); kucuk[i].push(M(x, y, z, r() * 6.3, s, s * yassi * (0.8 + r() * 0.5), s * (0.8 + r() * 0.4), (r() - 0.5) * 0.7, (r() - 0.5) * 0.7)); kR[i].push(renk()); };
    K.KAYALAR.forEach(([x, z, q], i) => {
      buyuk[i % 2].push(M(x, q * 0.12, z, r() * 6.3, q * 1.08, q * (0.8 + r() * 0.55), q * 1.02, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3)); bR[i % 2].push(renk());
      for (let n = 0; n < 4; n++) { const a = r() * 6.3; ufak(x + cos(a) * q * 0.82, -0.1, z + sin(a) * q * 0.82, q * (0.2 + r() * 0.2)); }
    });
    // kıyı boyunca; iskelenin iki yanı açık
    for (let i = 0; i < 430; i++) {
      const a = r() * 2 * PI, derece = atan2(sin(a), cos(a)) / DERECE;
      if (derece > -15 && derece < 3.5) continue;
      const s = 0.5 + r() * r() * 2.6, p = nokta(a, s * 0.6 + r() * 5 - 0.5);
      ufak(p.x, yukseklik(p.x, p.z) + s * 0.15, p.z, s);
    }
    // yamaçlardan çıkan büyük kayalar
    for (let i = 0; i < 90; i++) {
      const a = r() * 2 * PI, derece = atan2(sin(a), cos(a)) / DERECE;
      if (derece > -46 && derece < 6) continue;
      const s = 2 + r() * 4.5, p = nokta(a, 14 + r() * 90);
      ufak(p.x, yukseklik(p.x, p.z) - s * 0.1, p.z, s, 0.9);
    }
    // kale diplerindeki kayalar
    for (const { x, z, r: q } of KULELER) for (let i = 0; i < 12; i++) {
      const a = r() * 6.3, s = 0.8 + r() * 1.1, px = x + cos(a) * (q + 0.4);
      const kx = max(px, 157 + s), kz = z + sin(a) * (q + 0.4), acik = !K.kemerYolunda(kx, kz, s * 1.3);
      ufak(kx, acik ? -0.3 : -9, kz, s);      // kemerin önü açık kalır
    }
    // Akdamar'ı andıran ada
    for (let i = 0; i < 46; i++) { const a = r() * 6.3, s = 2 + r() * 4.5; ufak(-240 + cos(a) * (33 + r() * 6), 0.5, -10 + sin(a) * (28 + r() * 5), s, 0.9); }
    buyuk.forEach((y, i) => yay(kayaGeo(101 + i * 7, 9), kayaMalzeme, y, bR[i]));
    kucuk.forEach((y, i) => yay(kayaGeo(211 + i * 13, 2), kayaMalzeme, y, kR[i]));
  }

  // ---- ada ve kümbetli kilise ----
  const karaBasi = grup.children.length;
  {
    const g = kayaGeo(501, 10);
    const ada = new T.Mesh(g, kayaMalzeme);
    ada.position.set(-240, -1, -10);
    ada.scale.set(42, 11, 36);
    grup.add(ada);
    const x = -240, z = -10, y = 7;
    cogalt(kutu, evTas, [M(x, y + 5, z, 0, 14, 10, 9), M(x, y + 4.5, z, 0, 7, 9, 15)]);
    const kasnak = new T.Mesh(new T.CylinderGeometry(3.4, 3.4, 6, 12), evTas), kulah = new T.Mesh(new T.ConeGeometry(4.2, 6, 12), evTas);
    kasnak.position.set(x, y + 12.5, z);
    kulah.position.set(x, y + 18.4, z);
    grup.add(kasnak, kulah);
  }

  // ---- köy ----
  {
    const govde = [], gR = [], dam = [], dR = [], kiris = [], cerceve = [], cam = [], cR = [], isik = [], iR = [], hatil = [], kapi = [], baca = [], log = [], set = [];
    for (const e of EVLER) {
      const r = tohumlu(e.tohum), ev = M(e.x, e.y, e.z, e.aci), koy = (liste, ...a) => liste.push(ev.clone().multiply(M(...a)));
      const on = e.d / 2, ikiKat = e.h > 6;
      koy(govde, 0, e.h / 2 - 3, 0, 0, e.w, e.h + 6, e.d);
      gR.push(new T.Color().setHSL(0.075 + r() * 0.03, 0.06 + r() * 0.1, 0.42 + r() * 0.3));
      // düz toprak dam: ahşap kirişlerin üstünde kalın toprak, kenarında saçak
      koy(dam, 0, e.h + 0.28, 0, 0, e.w + 1, 0.5, e.d + 1.1); dR.push(0x6b5a48);
      koy(dam, 0, e.h + 0.58, 0, 0, e.w + 0.3, 0.2, e.d + 0.4); dR.push(0xa8977e);
      for (let x = -e.w / 2 + 0.5; x < e.w / 2 - 0.2; x += 0.95) koy(kiris, x + (r() - 0.5) * 0.2, e.h - 0.1, on + 0.2, 0, 0.24, 0.24, 0.95);
      if (r() < 0.6) koy(baca, (r() - 0.5) * e.w * 0.7, e.h + 1.1, -on * 0.4, 0, 0.8, 1.5, 0.8);
      if (r() < 0.45) koy(log, (r() - 0.5) * e.w * 0.5, e.h + 0.98, (r() - 0.3) * 1.5, r() * 0.6, 1, 1, 1);
      if (e.sira) koy(set, (r() - 0.5) * 2, -2.9, on + 3.4 + r(), 0, e.w + r() * 3, 3.4, 0.8);
      // her katta ahşap hatıl
      if (ikiKat) koy(hatil, 0, e.h * 0.48, on + 0.02, 0, e.w + 0.06, 0.22, 0.12);
      const pencere = (x, y) => {
        const yanik = r() < 0.55, ton = [0xffb45c, 0xffc276, 0xff9c44][floor(r() * 3)];
        koy(cerceve, x, y, on, 0, 1.5, 1.85, 0.3);
        koy(hatil, x, y + 1.08, on + 0.05, 0, 2.1, 0.26, 0.3);
        koy(cam, x, y, on + 0.165, 0, 1.15, 1.5, 1); cR.push(yanik ? ton : 0x141c2a);
        if (!yanik) return;
        koy(isik, x, y - 0.2, on + 0.5, 0, 6.5, 6.5, 1); iR.push(ton);
      };
      const n = e.w > 10.5 ? 4 : 3, kapiYeri = floor(r() * n);
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * (e.w - 1.2);
        if (i === kapiYeri) { koy(kapi, x, 1.2, on + 0.03, 0, 1.4, 2.5, 0.2); koy(hatil, x, 2.6, on + 0.05, 0, 2.2, 0.3, 0.3); } else pencere(x, 2.1);
        if (ikiKat) pencere(x, 5.3);
      }
    }
    cogalt(kutu, evTas, govde, gR);
    cogalt(kutu, evTas, baca);
    cogalt(kutu, evTas, set);
    cogalt(kutu, toprakDam, dam, dR);
    cogalt(kutu, ahsap, kiris, kiris.map(() => 0x5a4028));
    cogalt(kutu, ahsap, cerceve, cerceve.map(() => 0x3a281a));
    cogalt(kutu, ahsap, hatil, hatil.map(() => 0x6a4c30));
    cogalt(kutu, ahsap, kapi, kapi.map(() => 0x4d321d));
    cogalt(new T.CylinderGeometry(0.32, 0.32, 1.7, 10).rotateZ(PI / 2), evTas, log);   // damı sıkıştıran loğ taşı
    // cam: ortası sıcak, kenarı koyu, haç biçimli kayıt
    const c = document.createElement('canvas');
    c.width = 64; c.height = 84;
    const g = c.getContext('2d'), d = g.createRadialGradient(32, 50, 4, 32, 44, 54);
    d.addColorStop(0, '#fff'); d.addColorStop(0.5, '#e8d2b8'); d.addColorStop(1, '#8a5c3a');
    g.fillStyle = d; g.fillRect(0, 0, 64, 84);
    g.fillStyle = '#2a1a0e';
    g.fillRect(29, 0, 6, 84); g.fillRect(0, 26, 64, 5); g.fillRect(0, 55, 64, 5);
    const camDoku = new T.CanvasTexture(c);
    camDoku.colorSpace = T.SRGBColorSpace;
    const duz = new T.PlaneGeometry(1, 1);
    cogalt(duz, new T.MeshBasicMaterial({ map: camDoku }), cam, cR);
    // duvara ve havaya yayılan pencere ışığı
    cogalt(duz, new T.MeshBasicMaterial({ map: haleDoku, transparent: true, opacity: 0.3, depthWrite: false, blending: T.AdditiveBlending }), isik, iR);
  }

  // kavaklar: ince uzun, yaprak kümeleri düzensiz
  {
    const r = tohumlu(613), g = new T.SphereGeometry(1, 10, 18), p = g.attributes.position, yer = [], renk = [], govde = [];
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), a = atan2(p.getZ(i), p.getX(i)), t = (y + 1) / 2;
      const q = Math.sqrt(max(0, 1 - y * y)) * (1.15 - 0.75 * t) * (0.6 + 0.75 * katli(cos(a) * 2.2 + 5, sin(a) * 2.2 + y * 9 + 20));
      p.setXYZ(i, cos(a) * q, t, sin(a) * q);
    }
    g.computeVertexNormals();
    const dik = (x, z, h) => {
      const y = yukseklik(x, z);
      yer.push(M(x, y + h * 0.12, z, r() * 6.3, h * 0.115, h, h * 0.115)); renk.push(new T.Color().setHSL(0.27 + r() * 0.06, 0.28, 0.13 + r() * 0.08));
      govde.push(M(x, y + h * 0.1, z, 0, 0.35, h * 0.35, 0.35));
    };
    for (let i = 0; i < 330; i++) {
      const a = r() * 2 * PI, derece = atan2(sin(a), cos(a)) / DERECE, { x, z } = nokta(a, 7 + r() * r() * 110);
      if (derece > -3 && derece < 2 || EVLER.some(e => hypot(e.x - x, e.z - z) < 8.5)) continue;
      // köyün içinde seyrek, başka yerde küme küme
      if (derece > -44 && derece < 0 ? r() > 0.4 : katli(x * 0.03, z * 0.03) < 0.5) continue;
      dik(x, z, 8 + r() * 9);
    }
    const yaprak = malzeme({}, { renk: 'float yp = cgur(vYer*1.9)*0.5 + cgur(vYer*vec3(6.0, 3.5, 6.0))*0.5; diffuseColor.rgb *= 0.2 + 1.6*yp;',
      kabart: 'yp*0.5*(1.0 - smoothstep(60.0, 200.0, uzakta))',
      tepe: 'yer.x += sin(uAn*0.9 + yer.x*0.2 + yer.z*0.13) * transformed.y*transformed.y * 0.3;' });
    yay(g, yaprak, yer, renk);
    yay(new T.CylinderGeometry(0.5, 0.7, 1, 6), ahsap, govde, govde.map(() => 0x4a4036));
  }

  const karaSonu = grup.children.length;

  // ---- iskele ----
  {
    const r = tohumlu(83), tahta = [], tR = [], direk = [], kusak = [];
    const ton = () => tR.push(new T.Color().setHSL(0.075, 0.2 + r() * 0.12, 0.3 + r() * 0.14));
    const UC = K.ISKELE_UCU, BAS = K.KIYI_Z - 7;
    for (let z = BAS; z <= UC; z += 0.62) { tahta.push(M((r() - 0.5) * 0.25, 1.05 + (r() - 0.5) * 0.04, z, (r() - 0.5) * 0.03, 5 + r() * 0.3, 0.13, 0.55, 0, (r() - 0.5) * 0.012)); ton(); }
    for (const x of [-2.1, 0, 2.1]) kusak.push(M(x, 0.86, (BAS + UC) / 2, 0, 0.24, 0.26, UC - BAS));
    for (let z = K.KIYI_Z + 2; z <= UC; z += 4) for (const x of [-2.45, 2.45]) {
      const h = 5.4 + r() * 0.5;
      direk.push(M(x, h / 2 - 3.6, z, r() * 6, 0.21, h, 0.21, (r() - 0.5) * 0.05, (r() - 0.5) * 0.05));
      if (x > 0) for (const y of [-1, 1]) kusak.push(M(0, 0.1, z, 0, 5.2, 0.16, 0.14, 0, y * 0.24));
    }
    // kıyı boyunca köye uzanan rıhtım
    for (let x = -42; x < -2.6; x += 0.62) { tahta.push(M(x, 1.0 + (r() - 0.5) * 0.05, -166.1 + (r() - 0.5) * 0.3, (r() - 0.5) * 0.03, 0.55, 0.13, 5.6)); ton(); }
    for (const z of [-168.4, -163.8]) kusak.push(M(-22.4, 0.82, z, 0, 39.6, 0.24, 0.24));
    for (let x = -41.5; x < -3; x += 4.2) { const h = 5.2 + r() * 0.8; direk.push(M(x, h / 2 - 3.6, -163.5, r() * 6, 0.21, h, 0.21, (r() - 0.5) * 0.06, (r() - 0.5) * 0.06)); }
    cogalt(kutu, ahsap, tahta, tR);
    cogalt(kutu, ahsap, kusak, kusak.map(() => 0x4b3826));
    cogalt(new T.CylinderGeometry(0.9, 1.1, 1, 9), ahsap, direk, direk.map(() => 0x57432f));
  }

  // ---- batık kale ----
  {
    const r = tohumlu(1453), blok = [], kemerTasi = [], mazgal = [], yuva = [];
    const yuzey = () => {
      const k = [], n = [], u = [];
      // a, b, c, d sırayla köşeler; na, nb sol ve sağ kenarın normali
      return { k, n, u, dort(a, b, c, d, na, nb, ua, ub) {
        const A = [a, na, ua], B = [b, nb, ub], C = [c, nb, ub], D = [d, na, ua], e = b.map((v, i) => v - a[i]), f = c.map((v, i) => v - a[i]);
        // üçgenler hep normalin baktığı yana dönük sarılır
        const yon = (e[1] * f[2] - e[2] * f[1]) * na[0] + (e[2] * f[0] - e[0] * f[2]) * na[1] + (e[0] * f[1] - e[1] * f[0]) * na[2];
        for (const [p, q, w] of yon > 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C]) { k.push(...p); n.push(...q); u.push(w / 8, p[1] / 8); }
      } };
    };
    for (const kule of KULELER) {
      const s = tohumlu(kule.tohum), N = 44, y = yuzey(), g = new T.Group(), IC = kule.r - 1.5, DIP = -7;
      // burcun tepesi: bir yanı yıkılmış, kırık kenarı taş sıralarına göre basamaklı
      const tepe = Array.from({ length: N }, (_, i) => {
        const a = i / N * 2 * PI, yikik = yumusak(-0.35, 0.95, cos(a - kule.kirik));
        return Math.round(kule.h * (1 - 0.62 * yikik * (0.75 + 0.5 * gurultu(i * 0.35 + kule.tohum, 3)) - 0.05 * s()) / 0.73) * 0.73;
      });
      const yer = (R, a, h) => { const q = R * (1.1 - 0.13 * (h - DIP) / (kule.h - DIP)); return [cos(a) * q, h, sin(a) * q]; };
      for (let i = 0; i < N; i++) {
        const a = i / N * 2 * PI, b = (i + 1) / N * 2 * PI, h = tepe[i], h2 = tepe[(i + 1) % N];
        const na = [cos(a), 0.05, sin(a)], nb = [cos(b), 0.05, sin(b)], ters = v => [-v[0], 0, -v[2]];
        y.dort(yer(kule.r, a, DIP), yer(kule.r, b, DIP), yer(kule.r, b, h), yer(kule.r, a, h), na, nb, a * kule.r, b * kule.r);
        y.dort(yer(IC, a, DIP), yer(IC, b, DIP), yer(IC, b, h), yer(IC, a, h), ters(na), ters(nb), a * IC, b * IC);
        y.dort(yer(kule.r, a, h), yer(kule.r, b, h), yer(IC, b, h), yer(IC, a, h), [0, 1, 0], [0, 1, 0], a * kule.r, b * kule.r);
        if (h !== h2) { const t = h > h2 ? [-sin(b), 0, cos(b)] : [sin(b), 0, -cos(b)]; y.dort(yer(kule.r, b, h), yer(IC, b, h), yer(IC, b, h2), yer(kule.r, b, h2), t, t, 0, 1.5); }
      }
      g.add(new T.Mesh(geoYap(y.k, y.n, y.u), kaleTas));
      g.position.set(kule.x, 0, kule.z);
      g.rotation.set(kule.egik[0], 0, kule.egik[1]);
      g.updateMatrix();
      const koy = (liste, a, R, h, ...o) => { const [x, , z] = yer(R, a, h); liste.push(g.matrix.clone().multiply(M(x, h, z, -a + PI / 2, ...o))); };
      const kusakY = kule.h * 0.8;
      for (let i = 0; i < N; i++) {
        const a = (i + 0.5) / N * 2 * PI;
        if (tepe[i] > kusakY + 1) { koy(blok, a, kule.r + 0.3, kusakY, 0.98 * 2 * PI * kule.r / N, 0.7, 1); if (i % 2) koy(blok, a, kule.r + 0.2, kusakY - 0.8, 0.5, 0.9, 0.7); }
        if (tepe[i] > kule.h * 0.93 && i % 4 < 2) koy(blok, a, kule.r - 0.75, tepe[i] + 0.8, 2 * PI * kule.r / N, 1.7, 1.4);
        if (i % 9 === 4) for (const h of [7 + s() * 2, 17 + s() * 3]) if (tepe[i] > h + 3) koy(yuva, a, kule.r + 0.02, h, 0.45, 2.6, 0.12);
      }
      grup.add(g);
    }
    for (const sur of SURLAR) {
      const s = tohumlu(sur.tohum), dx = sur.b[0] - sur.a[0], dz = sur.b[1] - sur.a[1], L = hypot(dx, dz), KALIN = 2.4;
      const w = sur.yari, omuz = sur.tek ? 5.5 : 3.2, tepeY = omuz + w * Math.sqrt(3);
      const yer = M(sur.a[0], 0, sur.a[1], atan2(-dz, dx)), sekil = new T.Shape(), ADIM = 1.15, n = floor(L / ADIM);
      const ust = Array.from({ length: n }, (_, i) => {
        const u = i / n, kirik = sur.tek ? yumusak(0.76, 1, u) * 0.8 + yumusak(0.2, 0, u) * 0.4 : yumusak(0.5, 0.85, gurultu(u * 5 + sur.tohum, 8)) * 0.6;
        const h = sur.h * (1 - kirik) - s() * 0.7 * (kirik > 0.03);
        // sur ne kadar yıkılırsa yıkılsın kemerlerin üstü durur
        const kemerde = sur.kemerler.some(k => abs((i + 0.5) * L / n - k) < w + 1.8);
        return Math.round((kemerde ? max(h, tepeY + 1.3) : h) / 0.73) * 0.73;
      });
      sekil.moveTo(0, -7);
      ust.forEach((h, i) => { sekil.lineTo(i * L / n, h); sekil.lineTo((i + 1) * L / n, h); });
      sekil.lineTo(L, -7);
      for (const x of sur.kemerler) {
        // sivri kemer: iki yanın yayları karşı ayağı merkez alır
        const h = new T.Path();
        h.moveTo(x - w, -6.5);
        h.lineTo(x + w, -6.5);
        for (let i = 0; i <= 10; i++) h.lineTo(x - w + 2 * w * cos(i / 10 * PI / 3), omuz + 2 * w * sin(i / 10 * PI / 3));
        for (let i = 9; i >= 0; i--) h.lineTo(x + w - 2 * w * cos(i / 10 * PI / 3), omuz + 2 * w * sin(i / 10 * PI / 3));
        sekil.holes.push(h);
        const KT = sur.tek ? 9 : 6;
        for (const yon of [-1, 1]) for (let i = 0; i < KT; i++) {
          const a = (i + 0.5) / KT * PI / 3, R = 2 * w + 0.32;
          kemerTasi.push(yer.clone().multiply(M(x - yon * w + yon * R * cos(a), omuz + R * sin(a), 0, 0, 0.75, 2 * w * PI / 3 / KT * 0.93, KALIN + 0.45, 0, yon * a)));
        }
        for (const yon of [-1, 1]) kemerTasi.push(yer.clone().multiply(M(x + yon * (w + 0.2), omuz - 0.2, 0, 0, 1, 0.5, KALIN + 0.6)));
      }
      const g = new T.ExtrudeGeometry(sekil, { depth: KALIN, bevelEnabled: false }).translate(0, 0, -KALIN / 2);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 8, uv.getY(i) / 8);
      const o = new T.Mesh(g, kaleTas);
      o.applyMatrix4(yer);
      grup.add(o);
      if (sur.mazgal) ust.forEach((h, i) => { if (h > sur.h * 0.94 && i % 3 === 0) mazgal.push(yer.clone().multiply(M((i + 0.7) * L / n, h + 0.75, 0.5, 0, 1.6, 1.6, 0.9))); });
    }
    // suya dökülmüş taş bloklar
    for (let i = 0; i < 95; i++) {
      // surların dibinde; kurallardaki duvar kalınlığının içinde kalır ki kayık taşa girmesin
      const { a, b } = SURLAR[i % 4], u = r(), s = 0.6 + r() * 0.8, yan = (r() < 0.5 ? -1 : 1) * (1.2 + r() * 0.3), L = hypot(b[0] - a[0], b[1] - a[1]);
      const x = a[0] + (b[0] - a[0]) * u - (b[1] - a[1]) / L * yan, z = a[1] + (b[1] - a[1]) * u + (b[0] - a[0]) / L * yan;
      if (K.kemerYolunda(x, z, 0.4)) continue;
      blok.push(M(x, -0.25 + r() * 0.5, z, r() * 6.3, s * 1.5, s, s * 1.1, (r() - 0.5) * 0.9, (r() - 0.5) * 0.9));
    }
    cogalt(kutu, kaleTas, [...blok, ...mazgal]);
    cogalt(kutu, kaleTas, kemerTasi, kemerTasi.map((_, i) => i % 2 ? 0xd8d2c6 : 0x9d9890));
    cogalt(kutu, new T.MeshStandardMaterial({ color: 0x050609 }), yuva);
  }

  // ---- sazlar ----
  let sazSoldur, solanSaz, sazSade, sazSec;
  {
   // S: sapın boğumu; YAN ve BOY: başağın çevresi ve halkaları (boydaki yeri, yarıçapı, normalin dikliği)
   const sazGeo = (S, YAN, BOY) => {
    const r = tohumlu(55), k = [], n = [], renk = [], sap = [];      // sap: köşenin sapın ortasındaki karşılığı ve sapın dibi (x, z)
    const ucgen = (p, c) => p.forEach((v, i) => { k.push(...v); n.push(0, 0.8, 0.6); renk.push(...c[i]); });
    const DIP = [0.05, 0.06, 0.025], UCU = [0.36, 0.33, 0.15], KOCAN = [0.13, 0.07, 0.035];
    for (let i = 0; i < 20; i++) {
      const a = r() * 6.3, u = Math.sqrt(r()) * 0.7, x = cos(a) * u, z = sin(a) * u, h = 1.6 + r() * 1.5, yat = 0.15 + r() * 0.6, b = r() * 6.3;
      const kocan = i % 5 === 0, en = kocan ? 0.022 : 0.05, ya = r() * 6.3, yatik = kocan ? 0.12 : yat;
      const orta = t => [x + cos(b) * yatik * t * t, -1.2 + (h + 1.2) * t - (kocan ? 0 : yatik * 0.35 * t ** 3), z + sin(b) * yatik * t * t];
      const kenar = (t, yon, e) => { const p = orta(t); return [p[0] + cos(ya) * e * yon, p[1], p[2] + sin(ya) * e * yon]; };
      const serit = (t0, t1, e0, e1, c0, c1) => {
        const A = kenar(t0, -1, e0), B = kenar(t0, 1, e0), C = kenar(t1, 1, e1), D = kenar(t1, -1, e1);
        ucgen([A, B, C], [c0, c0, c1]); ucgen([A, C, D], [c0, c1, c1]);
        for (const t of [t0, t0, t1, t0, t1, t1]) { const p = orta(t); sap.push(p[0], p[2], x, z); }
      };
      const ton = t => DIP.map((v, j) => karistir(v, UCU[j], t * t));
      for (let j = 0; j < S; j++) serit(j / S, (j + 1) / S, en * (1 - (j / S) ** 3), en * (1 - ((j + 1) / S) ** 3), ton(j / S), ton((j + 1) / S));
      if (!kocan) continue;
      // başak: iki ucu yuvarlak tüp
      const kose = (j, q) => {
        const [t, e, dik] = BOY[j], p = orta(t), a = q / YAN * 2 * PI, yatay = Math.sqrt(1 - dik * dik);
        k.push(p[0] + cos(a) * e, p[1], p[2] + sin(a) * e); n.push(cos(a) * yatay, dik, sin(a) * yatay); renk.push(...KOCAN); sap.push(p[0], p[2], x, z);
      };
      for (let j = 0; j < BOY.length - 1; j++) for (let q = 0; q < YAN; q++) for (const [dj, dq] of [[0, 0], [1, 1], [0, 1], [0, 0], [1, 0], [1, 1]]) kose(j + dj, q + dq);
    }
    const g = geoYap(k, n);
    g.setAttribute('color', new T.Float32BufferAttribute(renk, 3));
    g.setAttribute('aSap', new T.Float32BufferAttribute(sap, 4));
    return g;
   };
    const g = sazGeo(5, 7, [[0.855, 0.012, -0.9], [0.87, 0.038, -0.35], [0.9, 0.044, 0], [0.945, 0.042, 0.1], [0.965, 0.03, 0.5], [0.975, 0.006, 0.9]]);
    // rüzgâr göl üstünde dalga dalga ilerler; sapın ucu en çok sallanır
    const ruzgar = `
        float yuk = max(transformed.y + 0.4, 0.0), esinti = 0.55 + 0.45*sin(uAn*0.55 - yer.x*0.06 + yer.z*0.04);
        float sal = (0.09 + 0.13*esinti*(1.0 + 0.6*sin(uAn*2.1 + yer.x*0.5 + yer.z*0.35 + position.x*2.0))) * yuk*yuk*0.32;
        yer.xz += vec2(1.0, 0.35)*sal; yer.y -= sal*sal*0.25;
        // Kayık içlerinden geçerken saplar iki yana açılır, teknenin içinden çıkmaz. Yanı sapın dibi seçer ve iki kenarı
        // birlikte gider; köşe köşe seçilse orta çizgideki sapın kenarları ayrı yanlara gidip sapı levhaya çevirirdi
        mat2 kd = mat2(instanceMatrix[0].xz, instanceMatrix[2].xz);
        vec2 kf = instanceMatrix[3].xz + kd*aSap.xy - uKayik.xy;
        vec2 ky = vec2(-uKayik.w, uKayik.z);
        float yan_ = dot(instanceMatrix[3].xz + kd*aSap.zw - uKayik.xy, ky) < 0.0 ? -1.0 : 1.0;
        float yani = dot(kf, ky)*yan_, boyu_ = abs(dot(kf, uKayik.zw));
        float ac = (1.0 - smoothstep(2.4, 4.4, boyu_))*max(1.75 - yani, 0.0)*smoothstep(-0.9, 0.5, transformed.y);
        yer.xz += ky*yan_*ac; yer.y -= ac*0.35*max(transformed.y, 0.0);
        transformed = (inverse(instanceMatrix) * yer).xyz;`;
    const sapMalzeme = (ayar, son) => malzeme({ vertexColors: true, side: T.DoubleSide, ...ayar }, {
      tepe: ruzgar,
      renk: `
        // Kızıl kahverengi yalnızca başaktadır: ince tüylü, kadife gibi
        float kadife = step(1.5, vColor.r/max(vColor.g, 1e-4)), tuy = 1.0 - smoothstep(2.0, 9.0, uzakta);
        diffuseColor.rgb *= mix(0.7 + 0.6*cgur(vYer*vec3(14.0, 1.5, 14.0)), 1.0 + (cgur(vDuz*vec3(170.0, 110.0, 170.0)) + cgur(vDuz*60.0) - 1.0)*0.8*tuy, kadife);${ISLAK}cila = 0.12;`,      // ince saplar ayda beyaz parlamasın
      uKayik,
      // kadifenin tüyleri kenarda ışığı yakalar
      ek: `totalEmissiveRadiance += diffuseColor.rgb*(vec3(0.05, 0.06, 0.08)
        + kadife*vec3(0.42, 0.40, 0.46)*pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.0));`,
      son,
    });
    // Kameraya çok yaklaşan sap görüşü kapatmasın diye yavaşça saydamlaşır. SOLMA uzaklığına kadarı burada atılır,
    // yalnızca o kısmı ikinci bir ağ gerçek saydamlıkla çizer; sınırda ikisi de doludur, ek yeri görünmez
    const SOLMA = 5.2;
    const m = sapMalzeme({}, `if (uzakta < ${SOLMA.toFixed(1)}) discard;`);
    const yakinSaz = new T.InstancedMesh(g, sapMalzeme({ transparent: true, depthWrite: false, forceSinglePass: true }, `
        if (uzakta >= ${SOLMA.toFixed(1)} || kadife > 0.5 && !gl_FrontFacing) discard;
        gl_FragColor.a = smoothstep(1.6, ${SOLMA.toFixed(1)}, uzakta)*smoothstep(-0.12, 0.05, vYer.y);`), 256);
    yakinSaz.frustumCulled = false;
    yakinSaz.renderOrder = 2;      // sudan ve halelerden sonra
    yakinSaz.count = 0;
    grup.add(solanSaz = yakinSaz);
    const sazYerleri = SAZLAR.map(s => M(s.x, 0, s.z, s.aci, 1, s.boy, 1));
    // her karede: kameranın yakınındaki kümeler, uzaktan yakına. Pay, sapın kümenin ortasından en çok ne kadar açıldığıdır
    sazSoldur = ({ x, z }) => {
      sazSec({ x, z });
      const yakin = [];
      SAZLAR.forEach((s, i) => { const u = hypot(s.x - x, s.z - z); if (u < SOLMA + 3.3) yakin.push([u, i]); });
      yakin.sort((a, b) => b[0] - a[0]);
      const son = yakin.slice(-256);
      son.forEach(([, i], n) => yakinSaz.setMatrixAt(n, sazYerleri[i]));
      yakinSaz.count = son.length;
      yakinSaz.visible = son.length > 0;
      yakinSaz.instanceMatrix.needsUpdate = true;
    };
    // gölge de rüzgârla birlikte sallanır
    const sazlar = yay(g, m, sazYerleri);
    // sade grafik: aynı saplar daha az üçgenle, uzaktaki kümeler daha da az. İlk istendiğinde kurulur;
    // three.js her geometride Math.random çağırır, baştan kurulsa vitrinin rastgele sırası kayardı
    const UZAK_SAZ = 45;
    let sade = null, uzaktan = null, sadeMi = false;
    sazSade = evet => {
      sadeMi = evet;
      if (!evet) { for (const o of sazlar) o.geometry = g; return; }
      sade ||= sazGeo(3, 4, [[0.86, 0.02, -0.8], [0.9, 0.046, 0], [0.97, 0.018, 0.8]]);
      uzaktan ||= sazGeo(1, 3, [[0.86, 0.034, -0.5], [0.97, 0.034, 0.5]]);
    };
    sazSec = ({ x, z }) => {
      if (!sadeMi) return;
      for (const o of sazlar) {
        const { center: c, radius } = o.boundingSphere;
        o.geometry = hypot(c.x - x, c.z - z) - radius > UZAK_SAZ ? uzaktan : sade;
      }
    };
    for (const o of sazlar) golge.bukulen(T, o, 'saz', p => {
      Object.assign(p.uniforms, { uAn: uT, uKayik });
      p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nuniform float uAn; uniform vec4 uKayik; attribute vec4 aSap;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 yer = instanceMatrix * vec4(transformed, 1.0);${ruzgar}`);
    });
  }

  // ---- fenerlerin taş ayakları ----
  const FENER_Y = 1.42, fenerSayi = K.FENER_YERLERI.length;
  const yanik = new T.InstancedBufferAttribute(new Float32Array(fenerSayi).fill(1), 1);
  let camlar;
  // Camın ardında oynayan alev dili: camın ekseni ile bakılan nokta arasındaki yan uzaklıktan çizilir, her yönden aynı görünür
  function alevli(m) {
    m.onBeforeCompile = p => {
      p.uniforms.uAn = uT;
      p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAlev;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          mat4 camYeri = modelMatrix;
          #ifdef USE_INSTANCING
            camYeri = modelMatrix*instanceMatrix;
          #endif
          vAlev = vec3((viewMatrix*camYeri*vec4(position, 1.0)).x - (viewMatrix*camYeri*vec4(0.0, position.y, 0.0, 1.0)).x, position.y, camYeri[3].x*0.37);`);
      p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uAn; varying vec3 vAlev;')
        .replace('#include <opaque_fragment>', `
          float yk = clamp((vAlev.y - 0.2)/0.62, 0.0, 1.0), fz = vAlev.z;
          float yan = vAlev.x + yk*yk*(0.07*sin(uAn*5.3 + fz - yk*3.0) + 0.035*sin(uAn*11.7 + fz*2.0 - yk*6.0));
          float boyu = 0.86 + 0.10*sin(uAn*7.1 + fz) + 0.05*sin(uAn*12.9 + fz*3.0);
          float en = 0.15*sqrt(max(yk + 0.06, 0.0))*max(boyu - yk, 0.0)*1.9;
          float dil = smoothstep(-0.05, 0.035, en - abs(yan))*step(0.2, vAlev.y);
          #ifdef USE_COLOR
            dil *= smoothstep(0.1, 0.5, vColor.r);      // sönük camda alev dili yok
          #endif
          outgoingLight *= mix(vec3(0.80, 0.66, 0.50), vec3(1.12, 1.20, 1.45), dil);
          #include <opaque_fragment>`);
    };
    return m;
  }
  const fenerYeri = K.FENER_YERLERI.map(([x, z], i) => M(x, 0, z, i * 1.3));
  // fener: dört direkli demir kafes, sivri külah, tepede halka. Ölçüsü iskeledekiyle aynı
  const fenerKafes = birlestir([
    new T.CylinderGeometry(0.5, 0.56, 0.12, 8).translate(0, 0.06, 0),
    ...[0, 1, 2, 3].map(i => new T.CylinderGeometry(0.035, 0.035, 0.95, 6).translate(0.36, 0.58, 0).rotateY(PI / 4 + i * PI / 2)),
    ...[0.32, 0.84].map(y => new T.TorusGeometry(0.36, 0.022, 5, 4).rotateX(PI / 2).rotateY(PI / 4 + PI / 4).translate(0, y, 0)),
    new T.ConeGeometry(0.62, 0.42, 8).translate(0, 1.26, 0), new T.CylinderGeometry(0.1, 0.16, 0.14, 8).translate(0, 1.5, 0),
    new T.TorusGeometry(0.11, 0.025, 6, 14).translate(0, 1.67, 0),
  ]);
  const fenerCam = new T.CylinderGeometry(0.27, 0.23, 0.86, 10).translate(0, 0.57, 0);
  {
    // üst üste taş sıraları, araları derz; altta geniş kaide, üstte tabla
    const profil = [[1.25, -6], [1.1, -0.6], [1.08, 0.3], [0.98, 0.36], [0.78, 0.37], [0.8, 0.41], [0.79, 0.7], [0.74, 0.73], [0.78, 0.76], [0.76, 1.06], [0.71, 1.09], [0.93, 1.13], [0.96, 1.2], [0.95, 1.36], [0.9, FENER_Y], [0, FENER_Y]];
    const g = new T.LatheGeometry(profil.map(([x, y]) => new T.Vector2(x, y)), 14), p = g.attributes.position;
    const n = profil.length;
    for (let i = 0; i < p.count; i++) {
      const sutun = floor(i / n) % 14, j = i % n, q = 1 + (karma(sutun * 3 + 1, floor(j / 3)) - 0.5) * 0.09;
      p.setXYZ(i, p.getX(i) * q, p.getY(i), p.getZ(i) * q);
      g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * 0.75, p.getY(i) / 5 + (p.getY(i) > FENER_Y - 0.01 ? hypot(p.getX(i), p.getZ(i)) * 0.1 : 0));
    }
    const duz = g.toNonIndexed();
    duz.computeVertexNormals();
    duz.setAttribute('aYanik', yanik);
    const m = malzeme({ map: tasRenk, bumpMap: tasKabart, bumpScale: 2, color: 0xa8a39a }, {
      renk: `diffuseColor.rgb *= 0.7 + 0.6*cgur(vYer*1.8);${DERZ}${yosunlu('derz', 0.75)}${ISLAK}`,
      kabart: 'cgur(vYer*9.0)*0.02 + yosun*(0.015 + 0.03*cgur(vYer*16.0))',
      // üstündeki fenerin ışığı: tabla parlak, aşağı indikçe söner
      ek: `totalEmissiveRadiance += vYanik*diffuseColor.rgb*vec3(1.0, 0.5, 0.17)*(1.5*smoothstep(0.7, 1.0, vYon.y)*smoothstep(1.3, 1.4, vYer.y) + 0.55*smoothstep(-0.6, 1.4, vYer.y));`,
      tepe: 'vYanik = aYanik;',
    });
    const once = m.onBeforeCompile;
    m.onBeforeCompile = q => {
      once(q);
      q.vertexShader = 'attribute float aYanik; varying float vYanik;\n' + q.vertexShader;
      q.fragmentShader = 'varying float vYanik;\n' + q.fragmentShader;
    };
    cogalt(duz, m, fenerYeri);
    const ustte = fenerYeri.map(y => y.clone().multiply(M(0, FENER_Y, 0)));
    cogalt(fenerKafes, demir, ustte);
    camlar = cogalt(fenerCam, alevli(new T.MeshBasicMaterial({ color: 0xffc873 })), ustte, ustte.map(() => 0xffffff));
  }
  // alevin o anki parlaklığı (0 sönük, 1 çevresinde yanık) cama ve altındaki taşa vurur; sönük cam ay ışığında koyu seçilir
  const camRengi = new T.Color();
  function fenerTitret(i, parlaklik) {
    camlar.setColorAt(i, camRengi.setRGB(Math.max(parlaklik, 0.004), Math.max(parlaklik, 0.014), Math.max(parlaklik, 0.075)));
    camlar.instanceColor.needsUpdate = true;
    yanik.setX(i, parlaklik);
    yanik.needsUpdate = true;
  }

  golge.kat(grup);
  solanSaz.castShadow = false;      // gölgesini öbür ağ düşürür
  // Arazinin seyrek ağı kendi üstüne çizgi çizgi gölge düşürürdü. Tepe düşürmeyince üstündeki evler ve kavaklar da
  // düşürmez; yoksa alçak ay iskelenin önündeki suyu keskin kenarlı kara bloklarla kaplar.
  for (const o of [arazi, ...sigDip, ...grup.children.slice(karaBasi, karaSonu)]) o.castShadow = false;

  return { grup, sazSoldur, sazSade, fenerTitret, alevli, fenerKafes, fenerCam, demir, ahsapYap, FENER_ORTA: FENER_Y + 0.6 };
}

return { YARI_X, EVLER, KULELER, SURLAR, SAZLAR, SIG_GLSL, YOLLAR, BATIK, sigPay, dipY, kiyiYaricapi, kiyiUzakligi, yukseklik, kur };
})();

if (typeof module !== 'undefined') module.exports = Cevre;
