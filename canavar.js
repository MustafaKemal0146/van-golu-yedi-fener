/* Van Gölü: Yedi Fener — canavarın biçimi
   Bütün gövde tek bir uzaklık alanıdır (alan): parçalar yumuşak birleşir, ağ surface nets ile tek parça çıkar.
   Dinlenme duruşunda gövde düzdür: burun z = 0'da, kuyruk +z'de, sırt +y'de. Kıvrılmayı omurga verir.
   THREE ve sayfa burada yok; node'da da çalışır. */
'use strict';

const Canavar = (() => {
const BOY = 31;               // burundan kuyruk ucuna
const KAFA_BOYU = 4;          // buraya kadar omurga düz kalır, kafa bükülmez
const MENTESE = { y: -0.22, z: 2.2 };   // çenenin döndüğü yer
const CENE_ACIK = 0.44;       // ağ çıkarılırken çenenin açıklığı (radyan)
const GOZ = { x: 0.47, y: 0.3, z: 1.48, r: 0.165 };
const BURUN = { x: 0.22, y: 0.32, z: 0.34 };   // burun deliği

const { abs, min, max, sqrt, sin, cos, atan2, hypot, floor, PI } = Math;
const clamp = (v, az, cok) => v < az ? az : v > cok ? cok : v;
const yumusak = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// [konum, değer] noktalarından geçen, taşmayan yumuşak eğri
function egri(n) {
  const egim = n.map((_, i) => {
    if (i === 0 || i === n.length - 1) return 0;
    const a = (n[i][1] - n[i - 1][1]) / (n[i][0] - n[i - 1][0]);
    const b = (n[i + 1][1] - n[i][1]) / (n[i + 1][0] - n[i][0]);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  });
  return v => {
    if (v <= n[0][0]) return n[0][1];
    let i = 1;
    while (i < n.length && n[i][0] < v) i++;
    if (i === n.length) return n[i - 1][1];
    const h = n[i][0] - n[i - 1][0], t = (v - n[i - 1][0]) / h, t2 = t * t, t3 = t2 * t;
    return n[i - 1][1] * (2 * t3 - 3 * t2 + 1) + egim[i - 1] * h * (t3 - 2 * t2 + t) +
      n[i][1] * (3 * t2 - 2 * t3) + egim[i] * h * (t3 - t2);
  };
}
// eğriyi sık aralıkla önceden hesaplar; alan milyonlarca kez çağrılıyor
function cetvel(n) {
  const f = egri(n), SIK = 40, d = Float32Array.from({ length: (BOY + 4) * SIK }, (_, i) => f(i / SIK));
  return z => {
    const u = clamp(z * SIK, 0, d.length - 2), i = u | 0;
    return d[i] + (d[i + 1] - d[i]) * (u - i);
  };
}

// ---------- ölçüler ----------
// boyun başa doğru incelir, gövde ortada kalın, kuyruk sivri
const yaricap = cetvel([[2.4, 0.46], [3.4, 0.42], [5, 0.45], [7, 0.55], [9, 0.67], [11.5, 0.82], [14.5, 0.88],
  [18.5, 0.78], [23, 0.56], [27, 0.3], [30, 0.12], [31, 0.05]]);
// yelkenin sırttan yüksekliği
const yelken = cetvel([[3.2, 0], [4.4, 0.55], [6.5, 0.85], [9, 1.0], [12, 1.15], [15, 1.2], [19, 0.95], [23, 0.65],
  [26, 0.4], [28.5, 0.62], [30.4, 0.4], [31, 0]]);
const KILCIK_ARA = 0.66;      // iki kılçık arası
const YATIK = 0.55;           // kılçıkların kuyruğa yatıklığı

// ---------- uzaklık alanının yapı taşları ----------
const birles = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const kes = (a, b, k) => { const h = max(k - abs(a + b), 0) / k; return max(a, -b) + h * h * k * 0.25; };   // a'dan b'yi oyar
const kesisim = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };
function yumru(x, y, z, cx, cy, cz, rx, ry, rz) {   // elipsoit
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz;
  const k0 = sqrt(a * a + b * b + c * c), k1 = hypot3(a / rx, b / ry, c / rz);
  return k1 < 1e-6 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
}
const hypot3 = (a, b, c) => sqrt(a * a + b * b + c * c);
function cubuk(x, y, z, ax, ay, az, ar, bx, by, bz, br) {   // ucu incelen kapsül
  const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az;
  const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  return hypot3(px - dx * h, py - dy * h, pz - dz * h) - ar - (br - ar) * h;
}

// ---------- dişler ----------
// Üst ve alt çenede içe doğru üçer sıra. Alt sıra çenenin kapalı duruşuna göre dizilir.
function disDiz(ust) {
  const yon = ust ? -1 : 1, liste = [];
  [[1, 8, 0.066, 0.27], [0.74, 6, 0.054, 0.18], [0.5, 4, 0.046, 0.14]].forEach(([oran, adet, r, boy], sira) => {
    const en = 0.445 * oran, uzun = (ust ? 1.62 : 1.52) * (0.35 + 0.65 * oran), yaylar = [0];
    for (let j = 1; j <= 140; j++) yaylar.push(yaylar[j - 1] + 0.01 * hypot(en * cos(j / 100), uzun * sin(j / 100)));
    for (let i = 0; i < adet; i++) {
      const a = yaylar.findIndex(v => v >= (i + 0.5) / (adet + 0.3) * yaylar[140]) / 100;   // aralar eşit
      const x = en * sin(a), z = 1.92 - uzun * cos(a);
      const buyuk = sira === 0 ? (i === (ust ? 2 : 1) ? 1.55 : i === (ust ? 5 : 4) ? 1.25 : 0.88 + 0.15 * sin(i * 2.4)) : 1;
      const kisal = 1 - 0.45 * (i / adet), h = boy * buyuk * kisal;
      const y = ust ? -0.13 : -0.3;
      // uçları hafifçe içe ve geriye bakar
      liste.push([x, y, z, r * sqrt(buyuk), x * (sira ? 0.86 : 0.97), y + yon * h, z + 0.05 + sira * 0.03, 0.012]);
    }
  });
  return liste;
}
const UST_DIS = disDiz(true), ALT_DIS = disDiz(false);
function disler(liste, x, y, z) {
  let d = 9;
  for (const t of liste) {
    if (abs(z - t[2]) > 0.3 || abs(x - t[0]) > 0.3) continue;
    d = min(d, cubuk(x, y, z, t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7]));
  }
  return d;
}

// ---------- yanak yüzgeci ----------
const birim = v => { const u = hypot(...v); return v.map(a => a / u); };
const YZ = (() => {
  const dis = birim([0.78, 0.1, 0.72]), n0 = [0.62, 0.12, -0.72];
  const ic = dis[0] * n0[0] + dis[1] * n0[1] + dis[2] * n0[2];
  const n = birim(n0.map((v, i) => v - dis[i] * ic));
  const yukari = [n[1] * dis[2] - n[2] * dis[1], n[2] * dis[0] - n[0] * dis[2], n[0] * dis[1] - n[1] * dis[0]];
  if (yukari[1] < 0) yukari.forEach((v, i) => yukari[i] = -v);
  return { kok: [0.5, -0.02, 2.55], dis, yukari, n, alt: -0.95, ust: 1.0, isin: 6 };
})();
function yuzgec(x, y, z) {
  const px = x - YZ.kok[0], py = y - YZ.kok[1], pz = z - YZ.kok[2];
  const a = px * YZ.dis[0] + py * YZ.dis[1] + pz * YZ.dis[2];
  const b = px * YZ.yukari[0] + py * YZ.yukari[1] + pz * YZ.yukari[2];
  const r = hypot(a, b), c = px * YZ.n[0] + py * YZ.n[1] + pz * YZ.n[2] - 0.16 * r * r;   // öne doğru çukur
  if (r > 2.2 || abs(c) > 0.8) return max(r - 1.7, abs(c) - 0.1);
  const aci = atan2(b, a), aralik = (YZ.ust - YZ.alt) / (YZ.isin - 1);
  const s = clamp((aci - YZ.alt) / aralik, 0, YZ.isin - 1), k = floor(s + 0.5);
  const boy = 1.42 - 0.075 * (k - 3.2) * (k - 3.2);
  const girinti = 2 * abs(s - floor(s) - 0.5), kenar = boy * (0.84 + 0.14 * girinti * girinti);
  const yan = max(YZ.alt - aci, aci - YZ.ust) * r;
  const zar = kesisim(max(r - kenar, yan), abs(c) - 0.034 + 0.006 * r, 0.03);
  const ak = YZ.alt + k * aralik, boyunca = clamp(a * cos(ak) + b * sin(ak), 0, boy);
  const isin = hypot3(a - cos(ak) * boyunca, b - sin(ak) * boyunca, c) - 0.062 + 0.034 * boyunca / boy;
  parca.sira = (aci - YZ.alt) / aralik;
  parca.kenar = r / kenar;
  return birles(zar, isin, 0.05);
}

// ---------- bütün canavar ----------
// son çağrılan noktanın hangi parçaya yakın olduğu; renkler buradan çıkar
const parca = { dis: 9, zar: 9, ten: 9, sira: 0, kenar: 0 };   // sira: kaçıncı kılçığa denk geldiği; tam sayılar kılçığın üstü. kenar: zarın dibinde 0, ucunda 1

function kafaAlani(x, y, z) {
  // çenenin kapalı duruşundaki karşılığı
  const cy = y - MENTESE.y, cz = z - MENTESE.z, c = cos(CENE_ACIK), s = sin(CENE_ACIK);
  const jy = MENTESE.y + cy * c - cz * s, jz = MENTESE.z + cy * s + cz * c;

  // üst çene ve burun: altı düz kesik
  let ust = yumru(x, y, z, 0, 0.06, 1.9, 0.6, 0.42, 1.78);
  ust = birles(ust, yumru(x, y, z, 0, 0.09, 0.56, 0.35, 0.25, 0.42), 0.2);
  ust = birles(ust, cubuk(x, y, z, 0, 0.44, 1.5, 0.09, 0, 0.27, 0.62, 0.05), 0.22);    // burun sırtı
  ust = birles(ust, cubuk(x, y, z, 0.24, -0.08, 0.5, 0.1, 0.52, -0.1, 1.7, 0.1), 0.12);   // üst dudak
  ust = kesisim(ust, -0.15 - y, 0.1);

  // alt çene: ucunda çıkıntı, arkada köşeli kemik
  let alt = yumru(x, jy, jz, 0, -0.24, 1.95, 0.55, 0.32, 1.68);
  alt = birles(alt, yumru(x, jy, jz, 0, -0.44, 0.6, 0.24, 0.2, 0.32), 0.18);
  alt = birles(alt, cubuk(x, jy, jz, 0.2, -0.36, 0.55, 0.1, 0.5, -0.36, 1.8, 0.12), 0.12);
  alt = kesisim(alt, jy + 0.27, 0.09);
  alt = birles(alt, cubuk(x, jy, jz, 0.42, -0.5, 1.85, 0.13, 0.5, -0.3, 2.45, 0.2), 0.2);

  let d = birles(ust, yumru(x, y, z, 0, 0.12, 2.4, 0.64, 0.52, 0.92), 0.3);
  d = birles(d, alt, 0.14);
  d = birles(d, yumru(x, y, z, 0.54, -0.16, 2.3, 0.27, 0.35, 0.42), 0.16);                    // yanak
  d = birles(d, cubuk(x, y, z, 0.42, 0.0, 1.05, 0.06, 0.66, 0.05, 2.0, 0.13), 0.13);        // elmacık kemiği
  // kaş: burna doğru alçalır, arkada boynuza dönüşür
  let kas = cubuk(x, y, z, 0.24, 0.35, 0.92, 0.07, 0.55, 0.53, 1.45, 0.125);
  kas = birles(kas, cubuk(x, y, z, 0.55, 0.53, 1.45, 0.125, 0.62, 0.63, 2.1, 0.14), 0.06);
  kas = birles(kas, cubuk(x, y, z, 0.62, 0.63, 2.1, 0.14, 0.76, 1.0, 3.15, 0.024), 0.1);
  // burun deliği: çevresi kabarık, içi oyuk
  d = birles(d, yumru(x, y, z, 0.19, 0.27, 0.44, 0.15, 0.12, 0.2), 0.1);
  d = kes(d, yumru(x, y, z, BURUN.x, BURUN.y, BURUN.z, 0.075, 0.13, 0.13), 0.04);
  // göz çukuru ve göz
  d = kes(d, yumru(x, y, z, GOZ.x + 0.13, GOZ.y, GOZ.z - 0.03, 0.17, 0.15, 0.24), 0.08);
  d = birles(d, hypot3(x - GOZ.x, y - GOZ.y, z - GOZ.z) - GOZ.r, 0.02);
  d = birles(d, kas, 0.09);
  d = birles(d, cubuk(x, y, z, 0.47, 0.17, 1.22, 0.05, 0.58, 0.13, 1.72, 0.07), 0.07);     // alt göz kapağı
  // ağzın içi: iki çenenin ortasında, boğaza inen oyuk
  const oc = cos(CENE_ACIK / 2), os = sin(CENE_ACIK / 2);
  const oy = MENTESE.y + cy * oc - cz * os, oz = MENTESE.z + cy * os + cz * oc;
  d = kes(d, yumru(x, oy, oz, 0, -0.24, 1.5, 0.36, 0.27, 1.12), 0.08);
  // dil
  d = birles(d, max(cubuk(x, jy, jz, 0, -0.36, 2.0, 0.17, 0, -0.27, 0.95, 0.1), jy + 0.2), 0.06);
  return { d, dis: min(disler(UST_DIS, x, y, z), disler(ALT_DIS, x, jy, jz)) };
}

function alan(x, y, z) {
  x = abs(x);
  // boyun, gövde, kuyruk
  const r = yaricap(z), uc = max(2.4 - z, z - BOY, 0), karin = clamp(-y / r, 0, 1);
  const kesit = hypot(x, y * 0.92);
  let d = hypot(kesit, uc) - r;
  // karın halkaları: başa yakın sık ve ince
  if (z > 2.8) d += 0.05 * r * karin * karin * abs(sin(z * 6.2)) * yumusak(2.8, 4, z);

  let dis = 9, zar = 9;
  parca.sira = parca.kenar = 0;
  if (z < 4.6) {
    const k = kafaAlani(x, y, z);
    d = birles(d, k.d, 0.3);
    dis = k.dis;
    if (z > 1.6) zar = yuzgec(x, y, z);
  }
  // kılçıklı sırt yelkeni
  const h = yelken(z);
  if (h > 0.01 || z > 27) {
    const boy = max(y - r * 0.8, 0), z2 = z - boy * YATIK, hy = yelken(z2);
    const f = z2 / KILCIK_ARA, k = floor(f + 0.5) * KILCIK_ARA, ara = 2 * abs(f - floor(f) - 0.5);
    const zirve = r * 0.9 + yelken(k) * 0.92;
    const zarBoyu = hy * (0.64 + 0.26 * ara * ara), ust = (y - (r * 0.9 + zarBoyu)) * 0.8;
    const perde = kesisim(max(ust, r * 0.3 - y), x - 0.03 - 0.05 * r * max(0, 1 - boy / (hy + 0.01)), 0.03);
    // kılçık yelkenin kenarını biraz aşar ve sivrilir
    const oran = clamp(boy / (yelken(k) + 0.01), 0, 1);
    const kilcik = max(hypot(x, (z2 - k) * 0.88) - (0.1 - 0.05 * oran) * (0.6 + 0.45 * r), (y - zirve) * 0.8, r * 0.3 - y);
    const sirt = max(birles(perde, kilcik, 0.05), z - BOY - 0.2);
    if (sirt < zar) { zar = sirt; parca.sira = f; parca.kenar = (y - r * 0.9) / (zarBoyu + 0.02); }
  }
  parca.dis = dis; parca.zar = zar; parca.ten = d;
  return birles(birles(d, zar, 0.12), dis, 0.035);
}

// ---------- pullar ----------
// Çevrede hep aynı sayıda pul vardır, bu yüzden gövde kalınlaştıkça pullar büyür; sıra aralığı da eniyle orantılıdır.
const PUL_ADET = 30, PUL_BOYU = 0.8;     // boy: sıra aralığının pul enine oranı
const pulSirasi = (() => {
  const ADIM = 0.05, t = [0];
  for (let i = 0; i < 700; i++) t.push(t[i] + ADIM / (2 * PI * max(yaricap(i * ADIM), 0.12) / PUL_ADET * PUL_BOYU));
  return z => { const u = clamp(z / ADIM, 0, 699), i = floor(u); return t[i] + (t[i + 1] - t[i]) * (u - i); };
})();

// ---------- ağ: surface nets ----------
// Izgara omurga boyunca esner: kafada sık, gövdede seyrek. Kesitte de payı artırarak gövdeyi seyreltir.
const EN = cetvel([[0, 0.72], [1.6, 0.86], [2.2, 1.3], [2.8, 1.95], [4.2, 1.95], [5, 1.5], [9, 2.1], [14, 2.6], [23, 2.2], [30, 1.4]]);
const ALT_SINIR = cetvel([[0, -1.55], [1.2, -1.45], [2.4, -1.35], [4.2, -1.45], [5, -1.5], [9, -2.2], [14, -2.8], [23, -2.4], [30, -1.3]]);
const UST_SINIR = cetvel([[0, 0.6], [1.6, 0.95], [2.6, 1.6], [4.2, 1.6], [9, 2.5], [14, 3], [23, 2.5], [28, 1.6], [31, 1.2]]);
const NX = 88, NY = 112;       // kesitteki hücre sayısı (NX çift olmalı: x = 0 düzlemi ızgarada)

function agCikar() {
  // ---- ızgara
  const Z = [-0.12];
  while (Z[Z.length - 1] < BOY + 0.7) {
    const z = Z[Z.length - 1];
    Z.push(z + 0.024 + 0.006 * yumusak(2, 2.6, z) + 0.058 * yumusak(3.4, 6.5, z));
  }
  const nx = NX + 1, ny = NY + 1, nz = Z.length, kat = nx * ny;
  // yelken ince olduğu için gövdede ortadaki sütunlar sıklaşır
  const xi = (i, k) => {
    const u = i / NX * 2 - 1, a = 1 - 0.6 * yumusak(3, 5, Z[k]);
    return EN(Z[k]) * (a * u + (1 - a) * u * u * u);
  };
  const yj = (j, k) => ALT_SINIR(Z[k]) + (UST_SINIR(Z[k]) - ALT_SINIR(Z[k])) * j / NY;
  const D = new Float32Array(kat * nz).fill(1);

  // ---- örnekleme: yüzeyden uzak bloklar tek değerle doldurulur, x < 0 yarısı aynadır
  const orta = NX / 2, dolu = [];
  const blok = (i0, i1, j0, j1, k0, k1, boy) => {
    const io = (i0 + i1) >> 1, jo = (j0 + j1) >> 1, ko = (k0 + k1) >> 1;
    const x = xi(io, ko), y = yj(jo, ko), z = Z[ko];
    let R = 0;
    for (const i of [i0, i1]) for (const j of [j0, j1]) for (const k of [k0, k1])
      R = max(R, hypot3(xi(i, k) - x, yj(j, k) - y, Z[k] - z));
    const d = alan(x, y, z);
    if (abs(d) * 0.6 > R + 0.02) {     // pay geniş: yüzgecin girintili ucunda alan uzaklığı olduğundan büyük gösterir
      if (d < 0) for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++)
        D[k * kat + j * nx + i] = D[k * kat + j * nx + NX - i] = -1;
      return;
    }
    if (boy > 4) {
      const y2 = boy / 2;
      for (let k = k0; k < k1; k += y2) for (let j = j0; j < j1; j += y2) for (let i = i0; i < i1; i += y2)
        blok(i, min(i + y2, i1), j, min(j + y2, j1), k, min(k + y2, k1), y2);
      return;
    }
    dolu.push(i0, i1, j0, j1, k0, k1);
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) {
      const yy = yj(j, k);
      for (let i = i0; i <= i1; i++) D[k * kat + j * nx + i] = D[k * kat + j * nx + NX - i] = alan(xi(i, k), yy, Z[k]);
    }
  };
  for (let k = 0; k < nz - 1; k += 16) for (let j = 0; j < NY; j += 16) for (let i = orta; i < NX; i += 16)
    blok(i, min(i + 16, NX), j, min(j + 16, NY), k, min(k + 16, nz - 1), 16);

  // ---- her sınır hücresine bir köşe: kenar kesişimlerinin ortalaması
  const no = new Int32Array(kat * nz).fill(-1), K = [], hucre = [];
  const kx = new Float64Array(8), ky = new Float64Array(8), kz = new Float64Array(8), kd = new Float64Array(8);
  const KENAR = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  const hucreKose = (i, j, k) => {
    const h = k * kat + j * nx + i;
    if (no[h] >= 0) return;
    let eksi = 0;
    for (let c = 0; c < 8; c++) {
      kd[c] = D[h + (c & 1) + (c >> 1 & 1) * nx + (c >> 2) * kat];
      if (kd[c] < 0) eksi++;
    }
    if (eksi === 0 || eksi === 8) return;
    for (let c = 0; c < 8; c++) {
      const kk = k + (c >> 2);
      kx[c] = xi(i + (c & 1), kk); ky[c] = yj(j + (c >> 1 & 1), kk); kz[c] = Z[kk];
    }
    let x = 0, y = 0, z = 0, n = 0;
    for (let e = 0; e < 24; e += 2) {
      const a = KENAR[e], b = KENAR[e + 1];
      if (kd[a] < 0 === kd[b] < 0) continue;
      const t = kd[a] / (kd[a] - kd[b]);
      x += kx[a] + (kx[b] - kx[a]) * t; y += ky[a] + (ky[b] - ky[a]) * t; z += kz[a] + (kz[b] - kz[a]) * t;
      n++;
    }
    no[h] = K.length / 3;
    K.push(x / n, y / n, z / n);
    hucre.push(i, j, k);
  };
  for (let b = 0; b < dolu.length; b += 6)
    for (let k = dolu[b + 4]; k < dolu[b + 5]; k++) for (let j = dolu[b + 2]; j < dolu[b + 3]; j++)
      for (let i = dolu[b]; i < dolu[b + 1]; i++) { hucreKose(i, j, k); hucreKose(NX - 1 - i, j, k); }

  // ---- işaret değiştiren her ızgara kenarını çevreleyen dört köşe bir yüz olur
  const yuz = [];
  const uzak2 = (a, b) => (K[a * 3] - K[b * 3]) ** 2 + (K[a * 3 + 1] - K[b * 3 + 1]) ** 2 + (K[a * 3 + 2] - K[b * 3 + 2]) ** 2;
  const dortgen = (a, b, c, d, ters) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (ters) [b, d] = [d, b];
    if (uzak2(a, c) < uzak2(b, d)) yuz.push(a, b, c, a, c, d); else yuz.push(a, b, d, b, c, d);
  };
  for (let v = 0; v < hucre.length; v += 3) {
    const i = hucre[v], j = hucre[v + 1], k = hucre[v + 2], h = k * kat + j * nx + i, ic = D[h] < 0;
    if (!i || !j || !k) continue;
    if (ic !== D[h + 1] < 0) dortgen(no[h], no[h - nx], no[h - nx - kat], no[h - kat], !ic);
    if (ic !== D[h + nx] < 0) dortgen(no[h], no[h - kat], no[h - kat - 1], no[h - 1], !ic);
    if (ic !== D[h + kat] < 0) dortgen(no[h], no[h - 1], no[h - 1 - nx], no[h - nx], !ic);
  }

  // ---- yalnızca en büyük parça kalır; havada asılı kırıntı olmaz
  const ata = Int32Array.from({ length: K.length / 3 }, (_, i) => i);
  const bul = a => { while (ata[a] !== a) a = ata[a] = ata[ata[a]]; return a; };
  for (let i = 0; i < yuz.length; i += 3) { ata[bul(yuz[i])] = bul(yuz[i + 1]); ata[bul(yuz[i + 1])] = bul(yuz[i + 2]); }
  const sayi = new Int32Array(ata.length);
  for (let i = 0; i < ata.length; i++) sayi[bul(i)]++;
  const buyuk = sayi.indexOf(sayi.reduce((a, b) => max(a, b), 0));
  const yeni = new Int32Array(ata.length).fill(-1);
  let n = 0;
  for (let i = 0; i < ata.length; i++) if (bul(i) === buyuk) yeni[i] = n++;
  const dizin = new Uint32Array(yuz.filter(a => yeni[a] >= 0).map(a => yeni[a]));

  // ---- köşeler alanın sıfırına oturtulur; normal ve parça bilgisi de alandan gelir
  const konum = new Float32Array(n * 3), normal = new Float32Array(n * 3);
  const tur = new Float32Array(n * 4), cene = new Float32Array(n), pul = new Float32Array(n), kenar = new Float32Array(n);   // tur: diş (0 = diş eti sınırı), ağız içi, zar, kılçık sırası
  const g = [0, 0, 0];
  const egimBul = (x, y, z, e) => {
    const a = alan(x + e, y - e, z - e), b = alan(x - e, y - e, z + e), c = alan(x - e, y + e, z - e), d = alan(x + e, y + e, z + e);
    g[0] = a - b - c + d; g[1] = -a - b + c + d; g[2] = -a + b - c + d;
    const u = hypot3(g[0], g[1], g[2]) || 1;
    g[0] /= u; g[1] /= u; g[2] /= u;
    return u / (4 * e);          // eğimin büyüklüğü
  };
  for (let i = 0; i < ata.length; i++) {
    const v = yeni[i] * 3;
    if (v < 0) continue;
    let x = K[i * 3], y = K[i * 3 + 1], z = K[i * 3 + 2];
    const pay = z < 4 ? 0.02 : 0.05;
    for (let tekrar = 0; tekrar < 2; tekrar++) {
      const d = alan(x, y, z);
      if (abs(d) < 0.001) break;
      const adim = clamp(d / max(egimBul(x, y, z, 0.004), 0.5), -pay, pay);
      x -= g[0] * adim; y -= g[1] * adim; z -= g[2] * adim;
    }
    egimBul(x, y, z, z < 4 ? 0.008 : 0.02);
    konum[v] = x; konum[v + 1] = y; konum[v + 2] = z;
    normal[v] = g[0]; normal[v + 1] = g[1]; normal[v + 2] = g[2];
    alan(x, y, z);
    const w = yeni[i], q = w * 4;
    tur[q] = clamp((parca.ten - parca.dis) * 10, -1, 1);
    tur[q + 1] = agizIci(x, y, z);
    tur[q + 2] = yumusak(-0.03, 0.06, parca.ten - parca.zar);
    tur[q + 3] = parca.sira;
    kenar[w] = clamp(parca.kenar, 0, 1.5);
    cene[w] = ceneAgirligi(y, z);
    pul[w] = pulSirasi(z);
  }
  return { konum, normal, tur, cene, pul, kenar, dizin };
}

// Aynı köşelerle daha az üçgen (grafik.js): aynı küçük kutuya düşen ve aynı yana bakan köşeler birleşir.
// Yön ayrı tutulur ki ince zarın iki yüzü birbirine yapışmasın. Yalnızca yeni dizin döner
function seyrelt({ konum, normal, dizin }, kafa = 0.055, govde = 0.13) {
  const temsil = new Map(), yeni = new Uint32Array(konum.length / 3), cikti = [];
  for (let i = 0; i < yeni.length; i++) {
    const x = konum[i * 3], y = konum[i * 3 + 1], z = konum[i * 3 + 2], b = z < 3.4 ? kafa : govde;
    const yon = (normal[i * 3] > 0) + (normal[i * 3 + 1] > 0) * 2 + (normal[i * 3 + 2] > 0) * 4;
    const ad = [Math.floor(x / b), Math.floor(y / b), Math.floor(z / b), yon].join();
    if (!temsil.has(ad)) temsil.set(ad, i);
    yeni[i] = temsil.get(ad);
  }
  for (let i = 0; i < dizin.length; i += 3) {
    const a = yeni[dizin[i]], b = yeni[dizin[i + 1]], c = yeni[dizin[i + 2]];
    if (a !== b && b !== c && a !== c) cikti.push(a, b, c);
  }
  return new Uint32Array(cikti);
}

// diş sırasının içinde ve iki çenenin arasında kalan yer
function agizIci(x, y, z) {
  if (z > 2.7) return 0;
  const cy = y - MENTESE.y, cz = z - MENTESE.z, jy = MENTESE.y + cy * cos(CENE_ACIK) - cz * sin(CENE_ACIK);
  const kemer = hypot(x / 0.47, max(1.92 - z, 0) / 1.68);
  return yumusak(1.06, 0.96, kemer) * yumusak(-0.06, -0.12, y) * yumusak(-0.42, -0.34, jy);
}
// köşe çeneyle ne kadar döner: 0 kafaya, 1 alt çeneye bağlı
function ceneAgirligi(y, z) {
  const aci = atan2(y - MENTESE.y, MENTESE.z + 0.25 - z);
  return yumusak(-0.08, -0.36, aci) * yumusak(MENTESE.z + 0.45, MENTESE.z - 0.45, z);
}

// ---------- omurga ----------
const EKLEM = 68, EKLEM_ARA = 0.5, EKLEM_BASI = -1;   // omurga noktaları; ilki burnun önünde
// Eğim ve yön açılarından omurgayı kurar. egim(s): kuyruğa giderken yükselme açısı, yon(s): bakış yönü.
// cikti: { konum, ust } — her eklem için x,y,z. Uzunluklar `olcek` ile büyür; ilk eklem (0, 0, 0)'dadır, yerine çağıran taşır.
function omurgaKur(cikti, egim, yon, olcek) {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < EKLEM; i++) {
    const s = EKLEM_BASI + i * EKLEM_ARA, e = egim(s), a = yon(s);
    cikti.konum.set([x, y, z], i * 3);
    cikti.ust.set([-sin(a) * sin(e), cos(e), -cos(a) * sin(e)], i * 3);
    const em = egim(s + EKLEM_ARA / 2), am = yon(s + EKLEM_ARA / 2), u = EKLEM_ARA * olcek;
    x += sin(am) * cos(em) * u; y += sin(em) * u; z += cos(am) * cos(em) * u;
  }
  return cikti;
}

return { BOY, KAFA_BOYU, MENTESE, CENE_ACIK, GOZ, EKLEM, EKLEM_ARA, EKLEM_BASI, BURUN, PUL_ADET, pulSirasi, alan, agCikar, seyrelt, yaricap, egri, yumusak, omurgaKur };
})();

if (typeof module !== 'undefined') module.exports = Canavar;
