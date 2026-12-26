/* Van Gölü: Yedi Fener — kayığın ve kürekçinin biçimi, kürek çekişi
   Ölçüler ve duruş hesabı THREE ve sayfa istemez, node'da da çalışır; yalnızca kur(THREE) üç boyutlu parçaları yapar.
   Kayığın kendi ekseni: burun -z, kıç +z, yukarı +y, su yüzeyi y = 0. Kürekçi kıça dönük oturur. */
'use strict';

const Kayik = (() => {
const { sin, cos, abs, min, max, PI, sqrt, hypot } = Math;
const sinirla = (v, a, b) => max(a, min(b, v));
const karistir = (a, b, t) => a + (b - a) * t;
const yumusak = (a, b, v) => { const t = sinirla((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const topla = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const carp = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const birim = a => { const u = hypot(...a) || 1; return [a[0] / u, a[1] / u, a[2] / u]; };
const uzaklik = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ---------- teknenin biçimi ----------
// z: boy, t: 0 omurga … 1 küpeşte
const YARI_BOY = 3.15, YARI_EN = 1.04, YATIK = 0.5;   // YATIK: baş ve kıç bodoslamasının eğimi
const kupeste = z => 0.52 + 0.42 * (abs(z) / YARI_BOY) ** 2.6 + (z < 0 ? 0.1 * (-z / YARI_BOY) ** 3 : 0);
const omurga = z => -0.34 + 0.1 * (z / YARI_BOY) ** 2;
const boy = t => YARI_BOY - YATIK * (1 - t) ** 1.4;
// teknenin y yüksekliğinde ve z'de orta çizgiden kenara uzaklığı; dışarıda 0
function yariEn(y, z) {
  const t = sinirla((y - omurga(z)) / (kupeste(z) - omurga(z)), 0, 1), u = abs(z) / boy(t);
  return u >= 1 ? 0 : YARI_EN * (1 - u ** 2.2) * t ** karistir(0.42, 0.95, u ** 1.5);
}
// aynı hesap su gölgelendiricisinde: teknenin içine su çizilmez. q kayığın eksenindeki nokta, dolu 0-1 suyla dolma
const s = v => v.toFixed(4);
const GLSL = `
  bool tekneninIcinde(vec3 q, float dolu) {
    float e = abs(q.z) / ${s(YARI_BOY)};
    if (e >= 1.0 || dolu >= 1.0) return false;
    float alt = -0.34 + 0.1*e*e, ust = 0.52 + 0.42*pow(e, 2.6) + (q.z < 0.0 ? 0.1*e*e*e : 0.0);
    float t = (q.y - alt) / (ust - alt);
    if (t <= 0.0 || t >= 1.0) return false;
    float u = abs(q.z) / (${s(YARI_BOY)} - ${s(YATIK)}*pow(1.0 - t, 1.4));
    if (u >= 1.0) return false;
    return abs(q.x) < (${s(YARI_EN)}*(1.0 - pow(u, 2.2))*pow(t, mix(0.42, 0.95, pow(u, 1.5))) + 0.01)*(1.0 - dolu);
  }`;

// ---------- kürek çekişi ----------
const ISKARMOZ = { x: 1.05, y: 0.66, z: 0.3 };        // küreğin küpeşteye dayandığı yer
const TUTAMAK = 0.8, PALA = 2.05;                     // dayanaktan ele ve palanın ortasına uzaklık
const KALCA = [0, 0.47, -0.32], OMUZ = [0.23, 0.6, 0.02], KOL = 0.44;   // OMUZ kalçaya göre
const BILEK = [0.045, -0.125];                        // bileğin tutamağa göre yeri: yukarı, kürekçiye doğru
const ATILIS = 0.2;                                   // her çekişte kayığın öne kayması

// gövdenin öne eğilmesi (kıça doğru) kalça çevresinde döndürür
const egil = ([x, y, z], a) => [KALCA[0] + x, KALCA[1] + y * cos(a) - z * sin(a), KALCA[2] + y * sin(a) + z * cos(a)];

// Bir andaki duruş; yalnızca verilenlere bağlıdır.
// faz: 0 palalar öne uzanmış, 0…π suda çekiş, π…2π havada dönüş. guc: 0 kürekler dinlenir, 1 tam çekiş.
// yonler: [sol, sağ] küreğin itişi (-1 tersine … 1 ileri); suY(x, z): o noktada suyun kayığa göre yüksekliği
function durus({ faz, guc, yonler = [1, 1], suY = () => 0 }) {
  const acilma = cos(faz) * guc, egilme = 0.06 + 0.31 * acilma, sapma = 0.5 * acilma;
  const kurekler = [-1, 1].map((yon, i) => {
    const dal = yumusak(-0.25, 0.4, sin(faz) * yonler[i]) * guc;    // palanın suda olma oranı
    const p = [yon * ISKARMOZ.x, ISKARMOZ.y, ISKARMOZ.z];
    const px = p[0] + yon * PALA * cos(sapma) * 0.95, pz = p[2] - PALA * sin(sapma) * 0.95;
    const hedef = suY(px, pz) + karistir(karistir(0.14, 0.32, guc), -0.1, dal);
    const inis = Math.asin(sinirla((p[1] - hedef) / PALA, -0.05, 0.55));
    // küreğin eksenleri: x dışarı, y yukarı, z = x × y
    const X = [yon * cos(inis) * cos(sapma), -sin(inis), -cos(inis) * sin(sapma)];
    const Z = birim(carp(X, [0, 1, 0])), Y = carp(Z, X);
    const el = topla(p, X, -TUTAMAK);
    const bilek = topla(topla(el, Y, BILEK[0]), Z, BILEK[1] * yon);
    // uzanırken omuz da öne gelir
    const omuz = egil([yon * OMUZ[0], OMUZ[1], OMUZ[2] + 0.05 * acilma], egilme);
    return { yon, p, X, Y, Z, el, bilek, omuz, dirsek: dirsekBul(omuz, bilek, yon), dal,
      kanat: (1 - dal) * 1.35, pala: topla(p, X, PALA) };
  });
  const itis = (yonler[0] + yonler[1]) / 2;
  return { faz, guc, egilme, kurekler, atilis: -cos(faz) * guc * itis * ATILIS, kalkis: sin(faz) * guc * itis * 0.018 };
}
// iki eşit kemikli kolun dirseği aşağı ve biraz dışa bakar
function dirsekBul(omuz, bilek, yon) {
  const d = topla(bilek, omuz, -1), u = hypot(...d), n = birim(d);
  const kutup = [yon * 0.45, -1, -0.15], ic = kutup[0] * n[0] + kutup[1] * n[1] + kutup[2] * n[2];
  const yan = birim(topla(kutup, n, -ic));
  return topla(topla(omuz, d, 0.5), yan, sqrt(max(0, KOL * KOL - u * u / 4)));
}

// ---------- üç boyutlu parçalar ----------
// tablodaki [v, a, b, …] satırlarından geçen yumuşak eğri
function egri(tablo) {
  return v => {
    let i = 0;
    while (i < tablo.length - 2 && v > tablo[i + 1][0]) i++;
    const A = tablo[i], B = tablo[i + 1], O = tablo[i - 1] || A, S = tablo[i + 2] || B;
    const h = B[0] - A[0], t = sinirla((v - A[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
    return A.slice(1).map((a, k) => {
      const b = B[k + 1], m0 = (b - O[k + 1]) / (B[0] - O[0]) * h, m1 = (S[k + 1] - a) / (S[0] - A[0]) * h;
      return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b + (t3 - t2) * m1;
    });
  };
}
const ornekle = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

// Yüzeylerin toplandığı ağ. Her yüzey bir ızgaradır; f(u, v) → [x, y, z, dokuU, dokuV, ton]
// doku birimi: u 1.8 m, v 0.7 m. `dis`: 1 ise sonraki yüzeyler suya değen dış yüzdür
class Ag {
  constructor() { this.k = []; this.uv = []; this.r = []; this.d = []; this.dikis = []; this.dis = 0; this.su = []; }
  izgara(nu, nv, f, renk = [1, 1, 1], kapali = false) {
    const ilk = this.k.length / 3, en = nv + 1;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const [x, y, z, a = i / nu, b = j / nv, ton = 1] = f(i / nu, j / nv, i, j);
      this.k.push(x, y, z); this.uv.push(a, b); this.su.push(this.dis); this.r.push(renk[0] * ton, renk[1] * ton, renk[2] * ton);
      if (i < nu && j < nv) {
        const n = ilk + i * en + j;
        this.d.push(n, n + 1, n + en, n + 1, n + en + 1, n + en);
      }
    }
    // kapalı kesitte ilk ve son sütun aynı yerdedir, normalleri birleşmeli
    if (kapali) for (let i = 0; i <= nu; i++) this.dikis.push([ilk + i * en, ilk + i * en + nv]);
    return this;
  }
  // yol boyunca yuvarlatılmış kesit gezdirir. kesit(k) → [yan, üst, üs]: yarı ölçüler ve köşelilik (2 elips, 5 yuvarlak köşeli tahta)
  boru(yol, kesit, { ust = [0, 1, 0], renk, parca = 12, damar = () => 0 } = {}) {
    const h = halkalar(yol, kesit, ust, parca), oteleme = damar();
    return this.izgara(h.length - 1, parca, (_, v, i, j) => [...h[i].n[j], h[i].u * 0.55 + oteleme, v * h[i].cevre * 1.4 + oteleme * 3], renk, true);
  }
  // y ekseni çevresinde çevrilmiş profil: [[r, y], …]
  cevir(profil, renk, parca = 20, [ox, oy, oz] = [0, 0, 0]) {
    return this.izgara(profil.length - 1, parca, (_, v, i) => {
      const [r, y] = profil[i], a = v * 2 * PI;
      return [ox + sin(a) * r, oy + y, oz + cos(a) * r];
    }, renk, true);
  }
  geometri(T) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.k, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(this.r, 3));
    g.setAttribute('aDis', new T.Float32BufferAttribute(this.su, 1));
    g.setIndex(this.d);
    g.userData.dikis = this.dikis;
    normalle(g);
    return g;
  }
}
function halkalar(yol, kesit, ust, parca) {
  const n = yol.length, cikti = [];
  let u = 0;
  const halka = (m, yan, dik, [a, b, us = 2], k, yer) => {
    const nk = [];
    for (let j = 0; j <= parca; j++) {
      const q = j / parca * 2 * PI, c = cos(q), d = sin(q);
      const x = Math.sign(c) * abs(c) ** (2 / us) * a * k, y = Math.sign(d) * abs(d) ** (2 / us) * b * k;
      nk.push(topla(topla(m, yan, x), dik, y));
    }
    cikti.push({ n: nk, u: yer, cevre: 2 * (a + b) });
  };
  for (let i = 0; i < n; i++) {
    if (i) u += uzaklik(yol[i], yol[i - 1]);
    const T = birim(topla(yol[min(n - 1, i + 1)], yol[max(0, i - 1)], -1));
    const yan = birim(carp(ust, T)), dik = carp(T, yan), kes = kesit(i / (n - 1));
    const yuvar = min(kes[0], kes[1]) * 0.5;
    // uçlar kapalı ve yuvarlak
    if (i === 0) { halka(topla(yol[0], T, -yuvar), yan, dik, kes, 0, u); halka(topla(yol[0], T, -yuvar), yan, dik, kes, 0.7, u); }
    halka(yol[i], yan, dik, kes, 1, u);
    if (i === n - 1) { halka(topla(yol[i], T, yuvar), yan, dik, kes, 0.7, u); halka(topla(yol[i], T, yuvar), yan, dik, kes, 0, u); }
  }
  return cikti;
}
// Kumaşlarda her karede çalışır; three'nin genel hesabı nesne ürettiği için yavaş kalır, bu yalnızca sayılarla yapar
function normalle(g) {
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.normal.array, p = g.attributes.position.array, d = g.index.array;
  n.fill(0);
  for (let i = 0; i < d.length; i += 3) {
    const a = d[i] * 3, b = d[i + 1] * 3, c = d[i + 2] * 3;
    const ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2];
    const vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z;
    n[b] += x; n[b + 1] += y; n[b + 2] += z;
    n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  for (const [a, b] of g.userData.dikis) for (let k = 0; k < 3; k++) n[a * 3 + k] = n[b * 3 + k] = n[a * 3 + k] + n[b * 3 + k];
  for (let i = 0; i < n.length; i += 3) {
    const u = sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1;
    n[i] /= u; n[i + 1] /= u; n[i + 2] /= u;
  }
  g.attributes.normal.needsUpdate = true;
}

// Kendi tohumu olan sayılar: sahnenin Math.random sırasını bozmaz, her açılışta aynı tahtalar çıkar
function tohumlu(t) { return () => (t = t * 16807 % 2147483647) / 2147483647; }

const MESE = [0.36, 0.2, 0.1], KOYU = [0.19, 0.1, 0.05], ACIK = [0.5, 0.31, 0.16];   // doğrusal renkler
const KUMAS = [0.46, 0.14, 0.075], UST_KUMAS = [0.4, 0.115, 0.062], GOMLEK = [0.3, 0.23, 0.14], PANTOLON = [0.13, 0.1, 0.075],
  DERI = [0.09, 0.05, 0.03], TEN = [0.5, 0.28, 0.17], SAKAL = [0.3, 0.29, 0.27];
const X = [1, 0, 0], Z = [0, 0, 1];

// ---------- tekne ----------
const SIRA = [0, 0.06, 0.17, 0.33, 0.54, 0.77, 1];   // tahta sıralarının sınırları (t)
// teknenin yüzeyinden dışarı `kay` kadar uzaktaki nokta
function kabuk(u, t, yan, kay) {
  const nokta = q => {
    const z = u * boy(q);
    return [YARI_EN * (1 - abs(u) ** 2.2) * q ** karistir(0.42, 0.95, abs(u) ** 1.5), karistir(omurga(z), kupeste(z), q), z];
  };
  const p = nokta(t), a = nokta(max(0, t - 0.02)), b = nokta(min(1, t + 0.02));
  const dx = b[0] - a[0], dy = b[1] - a[1], n = hypot(dx, dy) || 1;
  return [yan * max(0, p[0] + dy / n * kay), p[1] - dx / n * kay, p[2]];
}
function tekneKur(ag, r) {
  const tahta = (renk, oynama = 0.3) => { const k = 1 - oynama / 2 + r() * oynama; return renk.map(v => v * k); };
  const boru = (yol, kesit, ek) => ag.boru(yol, kesit, { damar: r, ...ek });
  for (const yan of [-1, 1]) {
    // üst üste binen tahtalar: her sıranın alt kenarı alttakinin üstüne taşar
    for (let i = 0; i < SIRA.length - 1; i++) {
      const renk = tahta(i === SIRA.length - 2 ? KOYU.map(v => v * 1.35) : MESE), d = r();
      const t0 = SIRA[i], t1 = SIRA[i + 1], bin = i ? 0.016 : 0;
      const alt = 0.05, ust = 0.012, kalin = 0.028;
      // kesit: iç alt, dış alt, dış üst, iç üst; köşeleri keskin kalsın diye ayrı yüzeyler
      const yuz = (n, f) => ag.izgara(56, n, (a, v) => {
        const u = a * 2 - 1, [t, kay, ton] = f(v);
        return [...kabuk(u, t, yan, kay), u * 1.8 + d, (d * 7 + (t - t0) / (t1 - t0) * 0.3) % 9, ton];
      }, renk);
      ag.dis = 1;
      yuz(4, v => [karistir(t0 - bin, t1, v), karistir(alt, ust, v), karistir(0.7, 1.08, yumusak(0, 0.3, 1 - v))]);
      ag.dis = 0;
      yuz(4, v => [karistir(t0 - bin, t1, v), karistir(alt - kalin, ust - kalin, v), 0.85]);
      yuz(1, v => [t0 - bin, karistir(alt - kalin, alt, v), 0.45]);
    }
    // kalın küpeşte, altında dış çıta, içeride oturakları taşıyan kuşak
    const kenar = (t, kay, dy, k = 0.995) => ornekle(48, a => topla(kabuk((a * 2 - 1) * k, t, yan, kay), [0, dy, 0]));
    boru(kenar(1, 0.02, 0.02), () => [0.085, 0.05, 3.2], { renk: tahta(ACIK, 0.1), parca: 16 });
    boru(kenar(0.9, 0.05, 0), () => [0.026, 0.03, 3], { renk: tahta(KOYU, 0.1) });
    boru(kenar(0.72, -0.05, 0, 0.86), () => [0.022, 0.045, 3], { renk: tahta(MESE, 0.1) });
    // ıskarmoz: küpeştede takoz ve küreği tutan demir çatal ayrı eklenir
    const { x, y, z } = ISKARMOZ;
    boru([-0.2, -0.13, 0, 0.13, 0.2].map(k => [yan * (x - 0.02), y - 0.09 - k * k * 0.5, z + k]), k => [0.055, 0.035 * (0.6 + 0.4 * sin(PI * k)), 3], { renk: tahta(KOYU) });
  }
  // eğri kaburgalar: bir küpeşteden omurgaya inip öbürüne çıkar
  for (let i = -5; i <= 5; i++) {
    const u = i * 0.153;
    const yol = ornekle(36, a => {
      const q = a * 2 - 1;
      return kabuk(u, max(0.004, 0.97 * abs(q) ** 2.1), q < 0 ? -1 : 1, -0.03);
    });
    boru(yol, () => [0.022, 0.034, 3.5], { ust: Z, renk: tahta(ACIK, 0.25) });
  }
  // baş bodoslaması, omurga ve kıç bodoslaması tek parça; başlar dışa kıvrılır
  const bodoslama = yon => ornekle(12, a => { const z = yon * boy(1 - a); return [0, karistir(kupeste(z), omurga(z), a) - 0.02 * a, z + yon * 0.02]; });
  const yol = [[0, 1.36, -3.47], [0, 1.27, -3.34], [0, 1.16, -3.24], ...bodoslama(-1),
    ...ornekle(16, a => { const z = karistir(-2.5, 2.5, a); return [0, omurga(z) - 0.03, z]; }),
    ...bodoslama(1).reverse(), [0, 1.05, 3.23], [0, 1.14, 3.33], [0, 1.2, 3.45]];
  ag.dis = 1;
  boru(yol, k => [0.055 - 0.025 * yumusak(0.05, 0, min(k, 1 - k)), 0.048, 3], { ust: X, renk: tahta(KOYU, 0.1) });
  ag.dis = 0;
  // oturaklar: hafif çukur, kenarları yuvarlak
  for (const [z, y] of [[-1.75, 0.4], [KALCA[2] - 0.02, 0.34], [1.5, 0.38]]) {
    const w = yariEn(y, max(0, abs(z) - 0.17)), ilk = ag.k.length;
    boru(ornekle(12, a => { const x = karistir(-w, w, a); return [x, y - 0.025 * (1 - (x / w) ** 2), z + 0.01 * sin(x * 4)]; }),
      k => [0.155 + 0.012 * sin(k * 9 + z), 0.027, 5], { renk: tahta(ACIK), parca: 20 });
    // uçları bordanın eğimine göre kesilir
    for (let i = ilk; i < ag.k.length; i += 3) {
      const en = yariEn(ag.k[i + 1], ag.k[i + 2]);
      ag.k[i] = sinirla(ag.k[i], -en, en);
    }
    // oturağın altında eğri destek
    boru(ornekle(6, a => [0, karistir(y - 0.05, omurga(z) + 0.05, a), z + 0.03 * sin(a * PI)]), k => [0.035 + 0.02 * cos(k * 2 * PI), 0.035, 3], { ust: X, renk: tahta(MESE) });
  }
  // dip tahtaları
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.165, y = -0.12;
    let z = 0;
    while (yariEn(y - 0.02, z) > abs(x) + 0.09 && z < 2.2) z += 0.02;
    const bas = -z + r() * 0.12, son = z - r() * 0.12;
    boru(ornekle(20, a => [x + 0.006 * sin(a * 7 + i), y + 0.006 * sin(a * 11 + i * 2), karistir(bas, son, a)]), k => [0.072 + 0.006 * sin(k * 8 + i), 0.014, 4], { renk: tahta(MESE, 0.4) });
  }
  // fener dalı: baş bodoslamasına bağlı, öne eğilen budaklı ve incelen dal
  const dal = egri([[0, -0.02, -2.66], [0.2, 0.98, -3.0], [0.45, 1.62, -3.12], [0.7, 2.12, -3.5], [0.88, 2.27, -3.95], [1, 2.2, FENER_YERI[2]]]);
  boru(ornekle(40, a => { const [y, z] = dal(a); return [0.07 * (1 - a) + 0.035 * sin(a * 11) * sin(a * PI), y, z]; }),
    k => { const q = (0.05 - 0.03 * k) * (1 + 0.13 * sin(k * 37) * sin(k * 13)); return [q, q * 0.92]; }, { ust: X, renk: KOYU.map(v => v * 1.5) });
  for (const [k, dx, dy, dz] of [[0.42, 0.24, 0.22, 0.05], [0.63, -0.2, 0.2, -0.12], [0.8, 0.14, 0.2, -0.16]]) {
    const [y, z] = dal(k), x = 0.07 * (1 - k) + 0.035 * sin(k * 11) * sin(k * PI);
    boru(ornekle(8, a => [x + dx * a, y + dy * a ** 1.6, z + dz * a + 0.03 * sin(a * 6)]), a => [0.017 * (1 - 0.75 * a), 0.017 * (1 - 0.75 * a)], { ust: Z, parca: 7, renk: KOYU.map(v => v * 1.5) });
  }
}
const FENER_YERI = [0, 2.2, -4.2];        // dalın ucu; fener buradan sarkar

function ipKur(ag, r) {
  const ip = [0.42, 0.33, 0.2];
  // dalı bodoslamaya bağlayan sargı
  ag.boru(ornekle(110, a => { const q = a * 2 * PI * 6; return [0.035 + 0.105 * cos(q), 0.86 + a * 0.17 + 0.03 * sin(q), -2.99 - a * 0.06 + 0.13 * sin(q)]; }), () => [0.014, 0.014], { parca: 6, renk: ip, damar: r });
  // kıçta sarılı halat
  ag.boru(ornekle(150, a => {
    const q = a * 2 * PI * 5.6, m = 0.25 - 0.13 * a + 0.012 * sin(q * 2.3);
    return [m * cos(q), -0.07 + 0.075 * a + 0.008 * sin(q * 1.7), 1.02 + m * 0.9 * sin(q)];
  }), () => [0.021, 0.021], { parca: 7, renk: ip, damar: r });
}

// ---------- fener ----------
function fenerKur(demir, cam) {
  const D = [0.05, 0.05, 0.055];
  const halka = (m, R, k, ust) => demir.boru(ornekle(20, a => topla(m, ust === X ? [0, R * sin(a * 2 * PI), R * cos(a * 2 * PI)] : [R * cos(a * 2 * PI), R * sin(a * 2 * PI), 0])),
    () => [k, k], { ust, parca: 7, renk: D, damar: () => 0 });
  halka([0, -0.03, 0], 0.045, 0.01, X);
  halka([0, -0.12, 0], 0.055, 0.011, Z);
  const p = [0, -0.4, 0];
  // külah biçimli kapak, kafes ve ayak
  demir.cevir([[0, 0.24], [0.02, 0.235], [0.025, 0.2], [0.05, 0.185], [0.065, 0.15], [0.12, 0.115], [0.185, 0.075], [0.2, 0.05], [0.185, 0.045], [0.1, 0.075], [0, 0.08]], D, 24, p);
  demir.cevir([[0, -0.235], [0.09, -0.23], [0.135, -0.225], [0.145, -0.205], [0.125, -0.185], [0.13, -0.165], [0, -0.16]], D, 24, p);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 2 * PI;
    demir.boru(ornekle(10, v => { const R = 0.125 + 0.045 * sin(v * PI); return topla(p, [R * cos(a), karistir(-0.18, 0.07, v), R * sin(a)]); }),
      () => [0.009, 0.012], { ust: [-sin(a), 0, cos(a)], parca: 6, renk: D, damar: () => 0 });
  }
  demir.boru(ornekle(30, v => { const a = v * 2 * PI; return topla(p, [0.17 * cos(a), -0.055, 0.17 * sin(a)]); }), () => [0.009, 0.009], { parca: 6, renk: D, damar: () => 0 });
  cam.cevir(ornekle(10, v => [0.105 + 0.045 * sin(v * PI), karistir(-0.17, 0.06, v)]), [1, 1, 1], 20, p);
}

// ---------- kürekçinin sabit parçaları ----------
function kurekKur(ag, yon, r) {
  // sap yuvarlak başlar, palada yassılır; ucu ovaldir
  const kes = egri([[-0.93, 0.024, 0.024], [-0.66, 0.026, 0.026], [-0.6, 0.036, 0.036], [0.2, 0.036, 0.036], [1.45, 0.027, 0.027],
    [1.7, 0.018, 0.075], [1.95, 0.013, 0.125], [2.3, 0.011, 0.14], [2.42, 0.009, 0.115], [2.47, 0.005, 0.05]]);
  const yol = ornekle(60, a => { const x = karistir(-0.93, 2.47, a); return [x, 0, 0.05 * yumusak(1.6, 2.5, x) * yon]; });
  ag.boru(yol, a => kes(karistir(-0.93, 2.47, a)), { renk: ACIK, parca: 14, damar: r });
  // ıskarmoza gelen yerde deri sargı
  ag.boru(ornekle(24, a => [karistir(-0.13, 0.13, a), 0, 0]), a => { const q = 0.043 + 0.004 * abs(sin(a * 25)); return [q, q]; }, { renk: DERI, parca: 14, damar: r });
}
// tutamağı kavrayan el: x sapın ekseni, bilek kürekçi tarafında (-z)
function elKur(ag) {
  const ek = { renk: TEN, damar: () => 0, parca: 10 };
  // elin sırtı bilekten parmak köklerine
  ag.boru([[0, BILEK[0], BILEK[1]], [0, 0.052, -0.09], [0, 0.056, -0.05], [0, 0.05, -0.015]], k => [0.034 + 0.024 * yumusak(0, 0.6, k), 0.026 - 0.006 * k, 2.6], { ...ek, ust: [0, 1, 0] });
  // dört parmak sapın üstünden dolanıp altına kıvrılır
  for (let i = 0; i < 4; i++) {
    const x = -0.043 + i * 0.029, son = -2.3 + 0.18 * abs(i - 1.4);
    ag.boru(ornekle(12, a => { const q = karistir(2.0, son, a), R = 0.041; return [x, R * sin(q), R * cos(q)]; }),
      k => { const w = 0.0155 * (1 - 0.18 * k) * (1 + 0.09 * cos(k * 14)); return [w, w]; }, { ...ek, ust: X, parca: 8 });
  }
  // baş parmak alttan karşılar
  ag.boru(ornekle(9, a => { const q = karistir(2.7, 4.6, a); return [0.062 - 0.03 * a, 0.043 * sin(q), 0.043 * cos(q) - 0.01 * (1 - a)]; }), k => [0.018 - 0.004 * k, 0.018 - 0.004 * k], { ...ek, ust: X, parca: 8 });
}
// kalçaya göre: bacaklar ve çizmeler
function bacakKur(ag) {
  const ek = { damar: () => 0, ust: X, parca: 14 };
  for (const y of [-1, 1]) {
    const bacak = egri([[0, 0.08, -0.02, 0.02], [0.25, 0.125, 0.04, 0.2], [0.5, 0.155, 0.06, 0.4], [0.62, 0.155, 0.0, 0.47], [0.85, 0.145, -0.26, 0.56], [1, 0.14, -0.46, 0.62]]);
    ag.boru(ornekle(24, a => { const [x, b, z] = bacak(a); return [x * y, b, z]; }), k => {
      const q = (0.098 - 0.034 * k) * (1 + 0.05 * sin(k * 40) * yumusak(0.3, 0.6, k)); return [q, q];
    }, { ...ek, renk: PANTOLON });
    const cizme = egri([[0, -0.2, 0.545], [0.35, -0.38, 0.6], [0.55, -0.475, 0.64], [0.75, -0.505, 0.74], [1, -0.515, 0.87]]);
    ag.boru(ornekle(18, a => { const [b, z] = cizme(a); return [0.142 * y, b, z]; }), k => [0.082 - 0.022 * yumusak(0.05, 0.4, k) + 0.008 * sin(k * PI), 0.084 - 0.026 * yumusak(0.1, 1, k)], { ...ek, renk: DERI });
  }
}
// gövdeyle eğilen parçalar: gömlek ve kuşak, kalçaya göre
function govdeKur(ag) {
  const kes = egri([[0, 0.17, 0.13], [0.3, 0.165, 0.125], [0.7, 0.215, 0.14], [0.88, 0.2, 0.12], [1, 0.07, 0.07]]);
  ag.boru(ornekle(20, a => [0, karistir(-0.06, 0.74, a), 0.015 * sin(a * PI)]), k => { const [a, b] = kes(k); return [b, a, 2.3]; }, { ust: X, renk: GOMLEK, parca: 24, damar: () => 0 });
  ag.boru(ornekle(6, a => [0, karistir(0.1, 0.17, a), 0.008]), k => { const q = 0.012 * sin(PI * k); return [0.133 + q, 0.176 + q, 2.3]; }, { ust: X, renk: DERI, parca: 24, damar: () => 0 });
}
// başa göre (başın ortası 0,0,0; yüz +z): yüz, sakal ve kukuleta
function basKur(ten, kumas) {
  const ek = { damar: () => 0 };
  // yüz tek yüzey: burun, kaş ve göz çukurları kabartma; yukarısı kukuletanın gölgesinde kalır
  ten.izgara(40, 56, (u, v) => {
    const p = u * PI, q = v * 2 * PI, x = 0.118 * sin(p) * cos(q), y = 0.158 * cos(p), on = max(0, sin(q)) * sin(p);
    const tumsek = (mx, my, ex, ey) => Math.exp(-(((abs(x) - mx) / ex) ** 2) - ((y - my) / ey) ** 2) * yumusak(0.2, 0.7, on);
    const cukur = tumsek(0.043, 0.022, 0.024, 0.017);
    const z = 0.13 * sin(p) * sin(q) + 0.034 * tumsek(0, -0.028, 0.019, 0.02) + 0.017 * tumsek(0, 0.005, 0.014, 0.034)
      + 0.012 * tumsek(0.036, 0.052, 0.034, 0.012) - 0.017 * cukur;
    return [x, y, z + 0.005, 0, 0, karistir(1, 0.4, yumusak(-0.06, 0.09, y)) * (1 - 0.6 * cukur)];
  }, TEN, true);
  // kısa kır sakal, ağzın çevresinden çeneye
  ten.izgara(8, 20, (u, v) => {
    const q = (v - 0.5) * 2.5, y = karistir(-0.045 - 0.03 * cos(q * 1.4) + 0.05 * abs(q) / 1.25, -0.235 + 0.12 * abs(q) / 1.25, u), d = 0.13 + 0.022 * sin(u * PI) - 0.055 * u * u;
    return [0.93 * d * sin(q), y, d * cos(q) + 0.008 + 0.004 * sin(q * 26 + u * 3)];
  }, SAKAL);
  const kes = egri([[0, 0.142, 0.125, 0.182, 0], [0.07, 0.16, 0.146, 0.206, 0], [0.16, 0.135, 0.163, 0.212, 0], [0.4, 0.03, 0.18, 0.215, 0], [0.65, -0.1, 0.158, 0.185, -0.005],
    [0.85, -0.215, 0.095, 0.115, -0.02], [0.95, -0.28, 0.045, 0.055, -0.055], [1, -0.315, 0.004, 0.006, -0.085]]);
  kumas.izgara(26, 40, (u, v) => {
    const q = v * 2 * PI, c = cos(q), d = sin(q), [z, rx, ry, y] = kes(u);
    const kat = 1 + (0.028 * sin(q * 5 + u * 7) + 0.02 * sin(q * 9 - u * 5)) * yumusak(0.05, 0.4, u) * (1 - u * 0.5);
    const tepe = max(0, d), alt = max(0, -d);
    return [rx * c * kat, y + ry * d * kat * (1 + 0.08 * tepe * tepe) - 0.03 * alt, z + 0.055 * tepe * tepe * (1 - yumusak(0, 0.4, u)) - 0.05 * alt * (1 - yumusak(0, 0.4, u)),
      u * 0.35, v * 1.6, 0.85 + (kat - 1) * 6];
  }, UST_KUMAS, true);
}

// ---------- her karede kıvrılan kumaşlar ----------
// kumaşın derin kıvrımları: a açı, sonuç -1 … 1; sırtı yuvarlak, dibi keskin
const kivrim = (a, k) => 1 - 1.7 * abs(sin(a * 5.5 + 0.5 * sin(a * 2 + k) + k)) ** 0.8 * 0.75 - 0.35 * abs(sin(a * 9.5 + 1.1 + k * 2)) ;
const pelerinKes = egri([[0, 0.7, 0.1, 0.1, 0], [0.1, 0.67, 0.2, 0.14, -0.005], [0.22, 0.6, 0.29, 0.175, -0.01], [0.45, 0.39, 0.335, 0.22, -0.02], [0.75, 0.13, 0.4, 0.29, -0.05], [1, 0, 0.5, 0.4, -0.08]]);
// v: 0 boyun … 1 etek; a: arkadan ölçülen açı. Kalça çevresinde üst yanı gövdeyle eğilir, eteği yerinde kalır.
function pelerin(u, v, { egilme, t, faz, guc }) {
  const acik = karistir(0.12, 0.98, yumusak(0.05, 0.5, v)), a = (u * 2 - 1) * (PI - acik);
  let [y, rx, rz, z0] = pelerinKes(v);
  // etek yanlarda oturağa serilir, arkada dibe doğru sarkar
  y -= yumusak(0.72, 1, v) * karistir(0.09, 0.42, yumusak(0.45, 0.85, cos(a)));
  const k = kivrim(a, 0.3 * sin(v * 2)), g = yumusak(0.12, 0.85, v);
  const esinti = 0.012 * sin(a * 3 + v * 4 - t * 2.1) + 0.02 * guc * sin(faz - v * 1.8) * cos(a);
  const r = 1 + g * (0.13 * k + esinti * 3);
  const p = egil([sin(a) * rx * r, y, z0 - cos(a) * rz * r], egilme * (1 - yumusak(0.35, 1, v)));
  p.push(u * 1.4, v * 1.2, 0.78 + 0.32 * k * g);
  return p;
}
// omuzlara inen kukuleta yakası; önü ve arkası sivri biter
const yakaKes = egri([[0, 0.8, 0.13, 0.13, 0.03], [0.2, 0.75, 0.125, 0.125, 0.025], [0.45, 0.7, 0.21, 0.165, 0.01], [0.72, 0.615, 0.315, 0.205, 0], [1, 0.5, 0.35, 0.235, 0]]);
function yaka(u, v, { egilme }) {
  const a = u * 2 * PI, [y, rx, rz, z0] = yakaKes(v), k = sin(a * 7 + 0.7 * sin(a * 3)), g = yumusak(0.3, 1, v);
  const r = 1 + 0.045 * k * g + 0.02 * sin(a * 4 + v * 9) * (1 - g), uc = 0.13 * yumusak(0.6, 1, abs(cos(a))) * g;
  return [...egil([sin(a) * rx * r, y - uc * v, z0 - cos(a) * rz * r], egilme), u, v, 0.92 + 0.22 * k * g];
}
// omuzdan bileğe geniş kol; bilekte ağzı açılır
function kolYolu({ omuz, dirsek, bilek }, a) {
  // dirseğin köşesi yuvarlansın diye iki kemik arası eğriyle geçilir
  const q = 0.32, e = (b, c, t) => b.map((v, i) => karistir(v, c[i], t));
  const son = e(dirsek, bilek, 0.9);
  if (a < 0.5 - q / 2) return e(omuz, dirsek, a * 2);
  if (a > 0.5 + q / 2) return e(dirsek, son, a * 2 - 1);
  const t = (a - 0.5 + q / 2) / q, A = e(omuz, dirsek, 1 - q), B = e(dirsek, son, q);
  return e(e(A, dirsek, t), e(dirsek, B, t), t);
}
const kolKes = egri([[0, 0.085], [0.25, 0.082], [0.5, 0.074], [0.75, 0.068], [0.92, 0.066], [1, 0.064]]);
const KOL_N = 20, KOL_P = 12;
function kolNoktalari(k) {
  const yol = ornekle(KOL_N, a => kolYolu(k, a));
  return halkalar(yol, a => {
    const q = kolKes(a)[0] * (1 + 0.055 * sin(a * 34) * yumusak(0.2, 0.5, a));
    return [q, q * (1 + 0.12 * yumusak(0.75, 1, a))];
  }, X, KOL_P).slice(1, -2);     // bilek ucu açık kalır, el oradan çıkar
}

// ---------- malzemeler ----------
// vDamar: doku yeri, vKonum: parçanın kendi eksenindeki nokta, vDis: suya değen dış yüz
// harita: tahtanın normal haritası; uTahta adıyla bağlanır
function malzeme(T, ayar, renk, kabart, egim = '', harita = null) {
  const m = new T.MeshStandardMaterial(ayar);
  m.customProgramCacheKey = () => 'kayik' + renk + kabart + egim + !!harita;
  m.onBeforeCompile = p => {
    if (harita) p.uniforms.uTahta = { value: harita };
    p.vertexShader = p.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDis; varying vec2 vDamar; varying vec3 vKonum; varying float vDis;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDamar = uv; vKonum = position; vDis = aDis;');
    Doku.giydir(p, { bas: `varying vec2 vDamar; varying vec3 vKonum; varying float vDis;${harita ? 'uniform sampler2D uTahta;' : ''}`, renk, kabart, egim,
      harita: harita ? 'tahtaYer, tahta, 1.0' : '' });
  };
  return m;
}
const ahsapRenk = () => `
  vec4 dmr = ahsapEgim(vDamar*vec2(1.8, 0.7));
  diffuseColor.rgb *= mix(vec3(0.13, 0.10, 0.085), vec3(1.5, 1.38, 1.22), smoothstep(0.12, 0.74, dmr.x));
  vec2 tahtaYer = vDamar*vec2(1.8, 0.7)/vec2(${Doku.AHSAP_BOY.map(v => v.toFixed(2))});
  vec4 tahta = texture2D(uTahta, tahtaYer);
  diffuseColor.rgb *= 0.5 + 0.75*smoothstep(0.2, 0.75, tahta.a);      // çukurda kir kalır
  float benek = cgur(vKonum*3.1)*0.6 + cgur(vKonum*8.0)*0.4;
  // eskiyen yerler griye çalar
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.4)))*vec3(0.95, 1.0, 1.02), 0.3*smoothstep(0.4, 0.75, benek));`;
// su kesimi y = 0: dışarıda koyu ıslak kuşak ve ince yosun, içeride sintine suyu, her yerde serpinti
const TEKNE_ISLAK = `
  float cizgi = vKonum.y + (benek - 0.5)*0.22;
  float kusak = vDis*(1.0 - smoothstep(0.08, 0.3, cizgi)), sintine = (1.0 - vDis)*(1.0 - smoothstep(-0.13, 0.1, cizgi));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.075, 0.03), vDis*0.55*(1.0 - smoothstep(0.0, 0.14, cizgi)));
  islak = max(max(kusak, sintine*0.85), 0.55*smoothstep(0.46, 0.66, benek));`;
// palası suya girip çıkan küreğin ucu hep ıslak
const KUREK_ISLAK = 'islak = max(smoothstep(0.9, 1.5, vKonum.x + (benek - 0.5)*0.7), 0.4*smoothstep(0.5, 0.7, benek));';
const AHSAP_EGIM = 'dmr.zw*0.0045*(1.0 - 0.45*islak)';

// ---------- hepsini kurar ----------
// Dönen `grup` kayığın eksenindedir; poz(durus, t, yatis) her karede çağrılır. `fener` ışık ve hale için bağlanma yeri.
function kur(T) {
  const r = tohumlu(41), grup = new T.Group(), iki = { side: T.DoubleSide, vertexColors: true };
  const tahta = Doku.haritaDoku(T, Doku.ahsapHarita());
  const ahsap = malzeme(T, { ...iki, roughness: 0.62 }, ahsapRenk() + TEKNE_ISLAK, '', AHSAP_EGIM, tahta);
  const kurekAhsap = malzeme(T, { ...iki, roughness: 0.62 }, ahsapRenk() + KUREK_ISLAK, '', AHSAP_EGIM, tahta);
  const ipM = malzeme(T, { ...iki, roughness: 1 }, `
    // üç kolun burulması: kollar arası koyu
    float kol = abs(sin(3.14159*(vDamar.y*25.5 + vDamar.x*30.0)));
    diffuseColor.rgb *= (0.35 + 0.8*kol)*(0.75 + 0.5*cgur(vKonum*60.0));
    islak = 0.6*(1.0 - smoothstep(0.0, 0.2, vKonum.y));`, 'kol*0.006');
  const tenM = malzeme(T, { ...iki, roughness: 0.8 }, 'diffuseColor.rgb *= 0.72 + 0.3*cgur(vKonum*45.0) + 0.26*cgur(vKonum*130.0);', '(cgur(vKonum*45.0) + cgur(vKonum*130.0)*0.5)*0.003');
  const demirM = malzeme(T, { ...iki, roughness: 0.45, metalness: 0.55 }, `
    float pas = smoothstep(0.42, 0.68, cgur(vKonum*16.0)*0.6 + cgur(vKonum*55.0)*0.4);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.045, 0.018), pas*0.8);`, 'pas*0.003');
  // kalın yün: tüylü yüzey, seçilebildiği yakınlıkta çapraz dokuma
  const kumasM = malzeme(T, { ...iki, roughness: 0.95, emissive: 0x100805 }, `   // ışıma: fener arkadayken de seçilsin
    vec2 kp = vDamar*vec2(1.8, 0.7);
    float tuy = cgur(vec3(kp*34.0, 1.0))*0.5 + cgur(vec3(kp*95.0, 2.0))*0.5;
    float ip = 0.5 + 0.5*sin((kp.x + kp.y)*420.0)*sin((kp.x - kp.y)*420.0);
    ip = mix(0.5, ip, 1.0 - smoothstep(0.002, 0.006, length(fwidth(kp))));
    diffuseColor.rgb *= (0.6 + 0.5*tuy + 0.3*ip)*(0.8 + 0.4*cgur(vec3(kp*6.0, 4.0)));`, 'tuy*0.006 + ip*0.002');
  const parca = (ag, m, ust = grup) => { const o = new T.Mesh(ag.geometri(T), m); ust.add(o); return o; };
  const yap = f => { const ag = new Ag(); f(ag); return ag; };

  parca(yap(a => tekneKur(a, r)), ahsap);
  parca(yap(a => ipKur(a, r)), ipM);
  parca(yap(a => {
    // küreğin oturduğu demir çatallar
    for (const y of [-1, 1]) a.boru(ornekle(18, k => { const q = karistir(-0.25, PI + 0.25, k); return [y * ISKARMOZ.x, ISKARMOZ.y - 0.052 * sin(q) * (sin(q) > 0 ? 1 : 1.6), ISKARMOZ.z + 0.056 * cos(q)]; }),
      () => [0.011, 0.02], { ust: X, parca: 8, renk: [0.09, 0.085, 0.08], damar: r });
  }), demirM);

  const fener = new T.Group();
  fener.position.set(...FENER_YERI);
  grup.add(fener);
  const demir = new Ag(), cam = new Ag();
  fenerKur(demir, cam);
  parca(demir, demirM, fener);
  const camM = new T.MeshBasicMaterial({ color: 0xff9a35, transparent: true, opacity: 0.42, depthWrite: false, side: T.DoubleSide });
  parca(cam, camM, fener);
  const alev = parca(yap(a => a.cevir(ornekle(12, v => [0.045 * sin(PI * v ** 0.65), v * 0.17]), [1, 1, 1], 14)), new T.MeshBasicMaterial({ color: 0xffe2a0 }), fener);
  alev.position.y = -0.55;

  // kürekler ve onları tutan eller
  const kurekler = [-1, 1].map(yon => {
    const k = new T.Group(), kendi = parca(yap(a => kurekKur(a, yon, r)), kurekAhsap, k), el = parca(yap(elKur), tenM, k);
    el.position.x = -TUTAMAK;
    el.scale.z = yon;
    grup.add(k);
    return { k, kendi };
  });

  // kürekçi
  const oturan = new T.Group(), beden = new T.Group(), bas = new T.Group();
  oturan.position.set(...KALCA);
  grup.add(oturan);
  oturan.add(beden);
  beden.add(bas);
  bas.position.set(0, 0.93, 0.045);
  parca(yap(bacakKur), kumasM, oturan);
  parca(yap(govdeKur), kumasM, beden);
  const yuz = new Ag(), kukuleta = new Ag();
  basKur(yuz, kukuleta);
  parca(yuz, tenM, bas);
  parca(kukuleta, kumasM, bas);

  // biçimi her karede değişen kumaşlar
  const ilk = durus({ faz: 0, guc: 0 });
  const kumas = (nu, nv, f, renk, kapali) => {
    const o = parca(yap(a => a.izgara(nu, nv, (u, v, i, j) => f({ ...ilk, t: 0 }, u, v, i, j), renk, kapali)), kumasM);
    o.frustumCulled = false;
    return d => {
      const p = o.geometry.attributes.position, c = p.array;
      let n = 0;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const q = f(d, i / nu, j / nv, i, j);
        c[n++] = q[0]; c[n++] = q[1]; c[n++] = q[2];
      }
      p.needsUpdate = true;
      normalle(o.geometry);
    };
  };
  const kumaslar = [
    kumas(88, 14, (d, u, v) => pelerin(u, v, d), KUMAS, false),
    // açı v'de: dikiş birleştirme son sütuna göre yapılır
    kumas(10, 48, (d, u, v) => yaka(v, u, d), UST_KUMAS, true),
    ...[0, 1].map(n => {
      let h = null;
      return kumas(KOL_N + 1, KOL_P, (d, u, v, i, j) => {
        if (i === 0 && j === 0) h = kolNoktalari(d.kurekler[n]);
        return h[i].n[j];
      }, GOMLEK.map(v => v * 1.25), true);
    }),
  ];

  const M = new T.Matrix4(), v = a => new T.Vector3(...a);
  function poz(d, t, yatis = 0, titreme = 1, acik = 1) {      // acik: 0 fener örtülü
    d.kurekler.forEach((q, i) => {
      const { k, kendi } = kurekler[i];
      k.position.set(...q.p);
      k.quaternion.setFromRotationMatrix(M.makeBasis(v(q.X), v(q.Y), v(q.Z)));
      kendi.rotation.x = q.kanat * q.yon;
    });
    beden.rotation.x = d.egilme;
    bas.rotation.x = -d.egilme * 0.75 + 0.06;     // gövde eğilse de bakışı ufukta kalır
    bas.rotation.y = 0.05 * sin(t * 0.7);
    kumaslar.forEach(f => f({ ...d, t }));
    fener.rotation.set(0.05 * sin(t * 1.9) + 0.13 * d.guc * sin(d.faz + 0.8), 0.2 * sin(t * 0.5), 0.05 * sin(t * 1.5 + 1) - yatis);
    camM.opacity = 0.42 * acik;
    // kısılan alev alçalıp yayılır, dili yana yatar
    alev.scale.set(1.3 - 0.3 * titreme, 0.15 + 0.95 * titreme + 0.05 * sin(t * 13 + 1), 1.3 - 0.3 * titreme);
    alev.rotation.set(0.10 * sin(t * 7.3) + 0.06 * sin(t * 12.1), 0, 0.12 * sin(t * 5.9 + 1) + 0.05 * sin(t * 14.3));
  }
  poz(ilk, 0);
  return { grup, fener, poz };
}

return { YARI_BOY, YARI_EN, ISKARMOZ, KOL, KALCA, FENER_YERI, GLSL, kupeste, omurga, boy, yariEn, durus, pelerin, kur };
})();

if (typeof module !== 'undefined') module.exports = Kayik;
