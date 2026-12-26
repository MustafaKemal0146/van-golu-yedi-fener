/* Van Gölü: Yedi Fener — oyunun kuralları
   Çizim, ses ve sayfa burada yok; tarayıcıda da node'da da çalışır.
   Kullanım: const o = yeniOyun(); her karede adim(o, tus, dt) → o karede olanların listesi. */
'use strict';

const Kurallar = (() => {
const SINIR_X = 150;          // gölün doğu-batı sınırı
const GUNEY = 165;            // güney sınırı
const KIYI_Z = -165;          // kuzey kıyısı
const ISKELE_UCU = KIYI_Z + 18;
const BASLANGIC = { x: 0, z: 135 };
const KAYIK_HIZ = 9;          // normal kürek
const HIZLI_KUREK = 14;       // Shift basılıyken
const YAKALAMA = 4.2;
// ---------- seviyeler ----------
// Yerler sayfa açılırken bir kez kullanılır, bu yüzden seviye de o sırada seçilir: index.html?seviye=2
// firtina: bu kadar fener yanınca çıkar · zorluk: ZORLUK'tan değişenler
// kayalar (x, z, yarıçap) ve yolSazlari: fenerden fenere giden yolun hemen kıyısındakiler, kayık 3-4 birim açıktan geçer
const SEVIYELER = [
  {
    ad: 'Yedi Fener',
    firtina: 4,
    zorluk: {},
    fenerler: [
      [-35, 90], [70, 75], [-105, 25], [15, 10], [190, -74], [-70, -75], [40, -110],
    ],
    kayalar: [
      [-16, 125, 2.4], [-16, 71, 1.8], [-5, 28, 2.6], [20, 26, 1.8], [50, 61, 2.6], [83, 59, 2.6], [92, -4, 2.1], [93, -43, 2.2],
      [65, -93, 2.3], [22, -97, 2.6], [-35, -79, 2.2], [-83, -57, 1.7], [-102, -5, 2.5], [-79, -2, 2.5], [-22, -95, 2.2],
    ],
    yolSazlari: [
      [-6, 121], [-22, 100], [-25, 73], [-10, 47], [6, 23], [30, 33], [53, 51], [78, 57], [93, 21], [118, -86],
      [91, -58], [70, -76], [15, -99], [-10, -91], [-50, -84], [-76, -54], [-91, -26], [-94, 2], [-73, -20], [-38, -79],
    ],
  },
  {
    ad: 'Erken Fırtına',      // yol gölü çaprazlar: tek yönde dolanan yolda canavar hep geride kalıyor
    firtina: 1,
    zorluk: { sonHiz: 17 },      // 16'da son kovalama tehlikesizdi: iskele yolu açık, canavar yetişemiyordu
    fenerler: [
      [-70, 105], [15, 30], [75, -15], [190, -74], [-25, -80], [-115, -100], [-105, 25],
    ],
    kayalar: [
      [-33, 115, 2.4], [-82, 63, 2.1], [-45, 22, 2.6], [49, 12, 2.2], [-64, -83, 2.5],
    ],
    yolSazlari: [
      [-36, 122], [-90, 66], [26, -50],
    ],
  },
];
const SEVIYE_SIRA = SEVIYELER[globalThis.SEVIYE_NO - 1] ? globalThis.SEVIYE_NO : 1;      // sayfa ya da denetleyici seçer
const SEVIYE = SEVIYELER[SEVIYE_SIRA - 1];
const SONRAKI_SEVIYE = SEVIYE_SIRA < SEVIYELER.length ? SEVIYE_SIRA + 1 : 0;      // sonuncudaysa 0
// oyunun zorluğu: hazırlık ve yorulma arttıkça kaçmak kolaylaşır
const ZORLUK = {
  hazirlik: 1.1,      // kükreyip yavaşladığı süre (sn); bu sırada yakalayamaz
  hiz: 14,            // hazırlıktan sonraki hız
  fenerHizi: 0.1,     // her fenerle eklenen hız
  yorulma: 0.35,      // kovaladıkça saniyede kaybettiği hız
  enYavas: 7.5,
  nefes: 7,           // bu kadar koşup yakalayamazsa pes edip dibe dalar (sn)
  duyma: 3,           // sen sessizken duyduğu uzaklık
  kurekDuyma: 40,     // en gürültülü kürekte buna eklenen
  fenerDuyma: 0.06,   // yanan her fenerle duymasının artışı (oran)
  gorme: 16,          // fenerin açıkken seni sessizken de gördüğü uzaklık
  yemHak: 3,          // bir oyunda suya bırakılabilecek ışık
  yemSure: 12,        // suya bırakılan ışığın yandığı süre (sn)
  yemGorme: 60,       // canavarın o ışığı gördüğü uzaklık
  yemHizi: 11,        // ışığa giderkenki hızı
  acikHiz: 0.2,       // açık suda kayığın hızına eklenen pay
  acikSes: 0.4,       // açık suda sesin ulaştığı uzaklığa eklenen pay
  sazHiz: 0.5,        // sazlıkta kayığın hızı bu kadarına iner
  sazDokunma: 2.2,    // sazların içinde sessiz duran kayığı ancak bu kadar yakından geçerse bulur
  sazSes: 0.5,        // sazlar kürek sesini de bu kadarına indirir
  ruzgar: 1.8,        // fırtınanın kayığı en sert esintide sürüklediği hız
  sonAralik: 28,      // son kovalamada kayığın bu kadar arkasından yüzeye çıkar
  sonHiz: 16,       // son kovalamadaki hızı: hızlı kürekten biraz çabuk, açık sudaki hızlı kürekten yavaş
  ...SEVIYE.zorluk,
};
// ---------- fırtına ve son ----------
const FIRTINA_FENER = SEVIYE.firtina;      // bu kadar fener yanınca fırtına çıkar, hepsi yanınca diner
const SIMSEK_ARA = [14, 24];  // iki şimşeğin arası (sn)
const SIMSEK_BEKLE = 8;       // canavarın önüne düşmesini en çok bu kadar bekler
const SIPER = { sazlik: 0.3, koy: 0.5, kale: 0.2 };      // rüzgârın buralarda kalan payı
const SON_BEKLEME = { x: 125, z: -25 };     // kayık avludayken beklediği yer; iskele yolunu kapatmaz
const ISKELE_ISIGI = { x: 2.1, z: ISKELE_UCU - 0.4 };
const VEDA_YERI = { x: 11, z: -136 };       // iskelenin önünde durduğu yer
// vedanın bölümleri, canavar yerine varınca başlar (sn): kayığa bakar, başını eğer, ışığa bakar, suya döner
const VEDA = { bekle: 2.5, egil: 3.5, bak: 5.5, don: 6 };
const FENER_YERLERI = SEVIYE.fenerler;      // biri kale avlusundadır: ona yalnızca kemerlerden varılır
const YAKMA_UZAK = 8;         // fener bu kadar yakından yakılır; burun ayağa değmeden yetişir
const YAKMA_SURE = 2;         // bu kadar basılı tutulunca yanar (sn); tam hızla geçerken yetişmez
// sudaki katı şeyler: fenerlerin taş ayakları ve kayalıklar
const AYAK = 1.1;             // taş ayağın yarıçapı
const KAYALAR = [             // x, z, yarıçap; 3.5'tan büyük olursa canavar içindeki hedefe yetişemez
  // araları canavarın geçeceği kadar açık kalmalı, yoksa girintide sıkışır
  [-46, 38, 3.2], [-55, 44, 2], [-88, -28, 3.4], [-79, -35, 1.8], [44, -44, 3.4], [54, -39, 2.2],
  [-22, -58, 2.8], [92, -88, 3.5], [102, -82, 2], [98, 30, 3.3], [-110, 84, 3.2], [40, 112, 2.6],
  ...SEVIYE.kayalar,
];
const ENGELLER = [...FENER_YERLERI.map(([x, z]) => ({ x, z, r: AYAK })), ...KAYALAR.map(([x, z, r]) => ({ x, z, r }))];
// ---------- gölün bölgeleri ----------
// Sazlıklar: x, z, yarıçap. İçinde kayık yavaşlar ama canavar onu göremez, küreğini de yakından duyar
const SAZLIKLAR = [
  [-56, 90, 9], [-12, 90, 7], [70, 96, 9], [66, 52, 7], [-126, 24, 9], [-82, 24, 7], [-6, 10, 9],
  [38, 10, 7], [110, -56, 9], [114, -12, 7], [-70, -96, 9], [-94, -58, 7], [40, -88, 9], [2, -112, 7],
];
const KOY_ONU = [-88, 14, -126];   // x0, x1, güney kenarı: köyün önündeki sığlık. Canavar giremez, oradaki kayığı da sezmez
// Batık kale: doğu sınırının ötesine açılan koy. Kayık kemerlerden geçer, canavar geçemez
const KALE_KOYU = { x: 198, z0: -128, z1: -31 };
const KULELER = [             // eksenlerinin yeri ve yarıçap; kalan ölçüleri cevre.js'de
  { x: 173, z: -56, r: 6.5 }, { x: 182, z: -97, r: 8.5 }, { x: 171, z: -131, r: 6 },
];
const SURLAR = [              // a'dan b'ye; kemerler: a'dan uzaklıkları, yari: kemerin yarı eni
  { a: [173, -56], b: [182, -97], yari: 3.2, kemerler: [16, 26] },
  { a: [182, -97], b: [171, -131], yari: 3.2, kemerler: [14.6, 24.2] },
  { a: [162, -66], b: [164, -87], yari: 4.4, kemerler: [10.55] },      // önde tek başına kalmış taç kapı
  { a: [166, -28], b: [173, -56], yari: 3.2, kemerler: [7.4, 16.6] },
];
const DUVAR_YARI = 1.6;       // surun yarı kalınlığı, dibindeki döküntüyle
// a ile b arasını örten daireler
function daireler({ a, b }, s0, s1) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.min(DUVAR_YARI, (s1 - s0) / 2), n = Math.ceil((s1 - s0 - 2 * r) / 0.9);
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = (s0 + r + (n ? i / n : 0) * (s1 - s0 - 2 * r)) / L;
    return { x: a[0] + (b[0] - a[0]) * s, z: a[1] + (b[1] - a[1]) * s, r };
  });
}
// kayığa kapalı yerler (kulelerinki diplerindeki kayaları da içine alır) ve yalnızca canavara kapalı olan kemer ağızları
const KALE_DUVARI = [...KULELER.map(({ x, z, r }) => ({ x, z, r: r * 1.1 + 1.6 })), ...SURLAR.flatMap(s => {
  const uc = [0, ...s.kemerler.flatMap(k => [k - s.yari, k + s.yari]), Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1])];
  return uc.flatMap((u, i) => i % 2 ? [] : daireler(s, u, uc[i + 1]));
})];
const KEMERLER = SURLAR.flatMap(s => s.kemerler.flatMap(k => daireler(s, k - s.yari, k + s.yari)));
// doğu sınırının ötesindeki bütün katı şeyler: duvarlar ve avludaki fenerin ayağı; kemerler yalnızca canavara kapalıdır
const KALE_ENGELI = [...KALE_DUVARI, ...ENGELLER.filter(e => e.x > SINIR_X)];
const KALE_KAPALI = [...KALE_ENGELI, ...KEMERLER];
const KALE_ONU = { x: 150, z: -76.5 };      // taç kapının göle bakan yanı

// surların ardındaki avlu: her z'de ön surun doğusu
const ON_SUR = [[166, -28], [173, -56], [182, -97], [171, -131]];
function avluda(x, z) {
  for (let i = 1; i < ON_SUR.length; i++) {
    const [ax, az] = ON_SUR[i - 1], [bx, bz] = ON_SUR[i];
    if (z <= az && z >= bz) return x > ax + (bx - ax) * (z - az) / (bz - az);
  }
  return false;
}
// kemerlerden geçen yolun üstü mü? cevre.js oraya taş koymaz
const kemerYolunda = (x, z, pay = 0) => SURLAR.some(({ a, b, yari, kemerler }) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
  const boyunca = (x - a[0]) * dx + (z - a[1]) * dz, enine = (z - a[1]) * dx - (x - a[0]) * dz;
  return Math.abs(enine) < 9 && kemerler.some(k => Math.abs(boyunca - k) < yari + pay);
});
const koyOnunde = (x, z) => x > KOY_ONU[0] && x < KOY_ONU[1] && z < KOY_ONU[2];
const sazlikta = (x, z) => SAZLIKLAR.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r);
// 1 açık su, 0 kıyıya, kayaya, sazlığa yakın; arası yumuşak
function aciklik(x, z) {
  let u = Math.min(SINIR_X - Math.abs(x), GUNEY - z, z - KIYI_Z);
  u = Math.min(u, Math.hypot(Math.max(KOY_ONU[0] - x, 0, x - KOY_ONU[1]), Math.max(z - KOY_ONU[2], 0)));
  for (const e of ENGELLER) u = Math.min(u, Math.hypot(e.x - x, e.z - z) - e.r);
  for (const [a, b, r] of SAZLIKLAR) u = Math.min(u, Math.hypot(a - x, b - z) - r);
  const t = Math.max(0, Math.min(1, (u - 8) / 7));
  return t * t * (3 - 2 * t);
}
const KAYIK_YARI = 2.3, KAYIK_EN = 0.9;   // kayık, ucu yuvarlak bir çubuk sayılır
const CANAVAR_EN = 2;

const clamp = (v, az, cok) => Math.max(az, Math.min(cok, v));
const fark = a => Math.atan2(Math.sin(a), Math.cos(a));   // açıyı -π..π arasına alır
const mesafe = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- oyunun durumu ----------
// rastgele: 0-1 arası sayı üreten işlev; testte tohumlu olanı verilir
function yeniOyun(rastgele = () => Math.random()) {
  return sifirla({ rastgele, oyuncu: {}, canavar: {}, yem: {}, basili: {}, ruzgar: {}, fenerler: FENER_YERLERI.map(([x, z]) => ({ x, z })) });
}
// nesneleri yenilemez, içlerini doldurur; çizim tarafı aynı nesneleri tutar
function sifirla(o) {
  Object.assign(o, {
    sonuc: null,       // null | 'kazandi' | 'yakalandi'
    sure: 0,
    adet: 0,           // yanan fener
    yakma: 0,          // yakılmakta olan fenerin 0-1 ilerlemesi
    yakilan: -1,       // o fenerin sırası; yoksa -1
    ortulu: false,     // kayığın feneri örtülü: canavar göremez, fener yakılamaz
    yemHak: ZORLUK.yemHak,
    gurultu: 0,        // 0 sessiz, 1 hızlı kürek
    bolge: '',         // kayığın yeri: '' | 'acik' | 'sazlik' | 'koy' | 'kale'
    acik: 0,           // orası ne kadar açık su (0-1)
    firtina: 0,        // 0 dingin, 1 fırtınanın ortası
    ruzgarYon: 0,      // fırtına çıkarken belirlenir, sonra ağır ağır döner
    simsekKalan: 0,    // sıradaki şimşeğe kalan süre; eksiyse canavarın öne düşmesini bekliyor
    siluet: false,     // son şimşek canavarı gösterdi mi
    vardi: false,      // yedi fenerle iskeleye varıldı, veda sürüyor
    veda: 0,           // canavar iskelenin önünde duralı geçen süre
  });
  Object.assign(o.ruzgar, { x: 0, z: 0 });       // kayığı sürükleyen hız
  Object.assign(o.oyuncu, { x: BASLANGIC.x, z: BASLANGIC.z, aci: 0, hiz: 0 });   // aci = 0 → kuzeye (-z) bakar
  Object.assign(o.yem, { x: 0, z: 0, kalan: 0 });   // suya bırakılan ışık; kalan 0 ise yanmıyor
  Object.assign(o.basili, { ort: false, yem: false, yak: false });   // bir önceki adımın tuşları: basılı tutmak tek basış sayılır
  // mod: gez → suphelen → kovala → ara → dal → gez; suphelenirken bazen 'gecis' (kayığın altından),
  // suda ışık varsa 'oyalan' (ona gider, sonra ara). Yedinci fenerden sonra 'son', iskeleye varılınca 'veda'
  Object.assign(o.canavar, {
    x: 90, z: -20, aci: 0, hiz: 0, mod: 'gez', hedef: { x: 20, z: 40 },
    derinlik: 0,       // 0 yüzeye yakın, 1 dipte ve görünmez
    modSure: 0,        // bu halde geçen süre
    bitis: 0,          // ara ve dal hallerinin ne kadar süreceği
    duyulan: { x: 0, z: 0 },   // sesi en son nerede duydu
    suphe: 0,          // kuşkulandığından beri geçen süre
    sessiz: 0,         // en son duyduğundan beri geçen süre
    gecisBekle: 12, gecisNiyeti: false, altinda: false,
    ardinda: false,    // son kovalamada kayığın arkasından yüzeye çıktı
  });
  o.fenerler.forEach(f => f.yanik = false);
  return o;
}

// Oyunu dt saniye ilerletir. tus: ileri, geri, sol, sag, hizli, yak (basılı tutulur), ort ve yem (tek basış)
// Olaylar: bolge, firtina, simsek, peste, vardi, egildi, bakti, dondu, ortuldu, acildi, ortuluYakma, yem, yemYok, yemSondu, oyalandi, carpma, fener, akinti, kuzey, suphe, saldiri, arama, dalis, altindan, kazandi, yakalandi
function adim(o, tus, dt) {
  const olaylar = [], olay = ad => olaylar.push(ad);
  if (o.sonuc) return olaylar;
  firtinaGuncelle(o, dt, olay);
  if (o.vardi) {
    vedaGuncelle(o, dt, olay);
    return olaylar;
  }
  o.sure += dt;
  bolgeGuncelle(o, olay);
  isikGuncelle(o, tus, dt, olay);
  kayikGuncelle(o, tus, dt, olay);
  if (!o.vardi) fenerYak(o, tus, dt, olay);
  if (!o.vardi) canavarGuncelle(o, dt, olay);
  return olaylar;
}
function bitir(o, kazandi, olay) {
  o.sonuc = kazandi ? 'kazandi' : 'yakalandi';
  olay(o.sonuc);
}

// ---------- fırtına ----------
// şimşek onu gösterebilir mi: yüzeye yakın, kayığın önünde, ne dibinde ne çok uzakta
function onde({ oyuncu, canavar: c }) {
  const u = mesafe(oyuncu, c), yon = Math.atan2(-(c.x - oyuncu.x), -(c.z - oyuncu.z));
  return ['gez', 'suphelen', 'ara'].includes(c.mod) && c.derinlik < 0.2 && u > 25 && u < 90 && Math.abs(fark(yon - oyuncu.aci)) < 0.55;
}
function firtinaGuncelle(o, dt, olay) {
  const esiyor = o.adet >= FIRTINA_FENER && o.adet < o.fenerler.length;
  if (esiyor && o.firtina === 0) {
    o.ruzgarYon = o.rastgele() * Math.PI * 2;
    o.simsekKalan = 12;
    olay('firtina');
  }
  o.firtina = clamp(o.firtina + (esiyor ? dt / 12 : -dt / 7), 0, 1);
  // esinti kabarıp dinerken yönü de ağır ağır döner
  const t = o.sure, a = o.ruzgarYon + 0.8 * Math.sin(t * 0.06);
  const guc = ZORLUK.ruzgar * o.firtina * (0.7 + 0.2 * Math.sin(t * 0.55) + 0.1 * Math.sin(t * 1.3)) * (SIPER[o.bolge] || 1)
    * (o.yakma > 0 ? 0.25 : 1);      // fener yakarken kürekçi kayığı tutar, yoksa iki saniye dolmadan menzilden çıkardı
  o.ruzgar.x = Math.sin(a) * guc;
  o.ruzgar.z = Math.cos(a) * guc;
  if (o.firtina < 0.6 || !esiyor) return;
  o.simsekKalan -= dt;
  if (o.simsekKalan > 0) return;
  o.siluet = onde(o);
  if (!o.siluet && o.simsekKalan > -SIMSEK_BEKLE) return;
  o.simsekKalan = SIMSEK_ARA[0] + o.rastgele() * (SIMSEK_ARA[1] - SIMSEK_ARA[0]);
  olay('simsek');
}

// ---------- bölgeler ----------
function bolgeGuncelle(o, olay) {
  const { x, z } = o.oyuncu;
  o.acik = aciklik(x, z);
  const yeni = koyOnunde(x, z) ? 'koy' : avluda(x, z) ? 'kale' : sazlikta(x, z) ? 'sazlik'
    : o.acik > (o.bolge === 'acik' ? 0.35 : 0.65) ? 'acik' : '';      // sınırda gidip gelmesin
  if (yeni === o.bolge) return;
  o.bolge = yeni;
  olay('bolge');
}
// kürek sesinin bulunduğun yerde ulaştığı uzaklığın payı
const sesPayi = o => o.bolge === 'sazlik' ? ZORLUK.sazSes : 1 + ZORLUK.acikSes * o.acik;

// Doğu ve batı sınırı; doğuda kalenin koyu açıktır. Dışarı çıkanı en yakın kenara alır, çıktıysa true döndürür
function sinirdaTut(c) {
  if (c.x < -SINIR_X) { c.x = -SINIR_X; return true; }
  if (c.x <= SINIR_X) return false;
  const { x, z0, z1 } = KALE_KOYU, tasma = Math.max(z0 - c.z, c.z - z1);
  if (tasma <= 0) { if (c.x <= x) return false; c.x = x; return true; }
  if (c.x - SINIR_X < tasma) c.x = SINIR_X;
  else c.z = clamp(c.z, z0, z1);
  return true;
}

// ---------- engeller ----------
// Boyu 2*yari, yarı eni `en` olan cismi engellerin dışına iter; ilk değdiği engelin itme yönünü döndürür
function engeldenIt(c, yari, en, kale = KALE_ENGELI) {
  let ilk = null;
  for (const e of c.x > SINIR_X ? kale : ENGELLER) {      // göl ile kalenin engelleri sınırda ayrılır
    if (Math.hypot(e.x - c.x, e.z - c.z) > e.r + en + yari) continue;
    const bx = -Math.sin(c.aci), bz = -Math.cos(c.aci);
    const k = clamp((e.x - c.x) * bx + (e.z - c.z) * bz, -yari, yari);   // gövdenin engele en yakın yeri
    let nx = c.x + bx * k - e.x, nz = c.z + bz * k - e.z, u = Math.hypot(nx, nz);
    const girme = e.r + en - u;
    if (girme <= 0) continue;
    if (u < 1e-6) { nx = -bz; nz = bx; u = 1; }   // tam ortasındaysa yana
    nx /= u; nz /= u;
    c.x += nx * girme;
    c.z += nz * girme;
    ilk = ilk || { x: nx, z: nz };
  }
  return ilk;
}

// ---------- kayık ----------
function kayikGuncelle(o, tus, dt, olay) {
  const { oyuncu, canavar } = o;
  const gaz = (tus.ileri ? 1 : 0) - (tus.geri ? 0.55 : 0);
  const sazda = o.bolge === 'sazlik', yerPayi = sazda ? ZORLUK.sazHiz : 1 + ZORLUK.acikHiz * o.acik;
  const hizli = tus.hizli && gaz > 0, ust = (hizli ? HIZLI_KUREK : KAYIK_HIZ) * yerPayi, eskiHiz = oyuncu.hiz;
  oyuncu.hiz += gaz * 13 * dt;
  oyuncu.hiz *= Math.exp(-(gaz ? 0.35 : 0.8) * dt);
  // Shift bırakılınca hız birden değil, yavaşça normale iner
  oyuncu.hiz = clamp(oyuncu.hiz, sazda ? -3.5 : -6.3, Math.max(ust, eskiHiz - (sazda ? 14 : 5) * dt));      // sazlar kayığı çabuk tutar
  const don = (tus.sol ? 1 : 0) - (tus.sag ? 1 : 0);
  // kürek sesi çabuk yükselir, bırakınca 1-2 saniyede söner
  const sesHedef = hizli ? 1 : gaz ? 0.4 : don ? 0.2 : 0.03;
  o.gurultu += (sesHedef - o.gurultu) * (1 - Math.exp(-dt * (sesHedef > o.gurultu ? 4 : 1.8)));
  oyuncu.aci += don * 1.8 * dt;
  oyuncu.x += (o.ruzgar.x - Math.sin(oyuncu.aci) * oyuncu.hiz) * dt;
  oyuncu.z += (o.ruzgar.z - Math.cos(oyuncu.aci) * oyuncu.hiz) * dt;

  const it = engeldenIt(oyuncu, KAYIK_YARI, KAYIK_EN);
  if (it) {
    // hızın yalnızca engele doğru olan payı kesilir; sıyırınca kayıp geçer
    const karsi = (Math.sin(oyuncu.aci) * it.x + Math.cos(oyuncu.aci) * it.z) * Math.sign(oyuncu.hiz);
    if (karsi > 0) {
      if (karsi * Math.abs(oyuncu.hiz) > 2.5) olay('carpma');
      oyuncu.hiz *= 1 - karsi * Math.min(1, dt * 14);
    }
  }
  const disari = sinirdaTut(oyuncu);
  if (disari || oyuncu.z > GUNEY) {
    oyuncu.z = Math.min(oyuncu.z, GUNEY);
    oyuncu.hiz *= 0.9;
    olay('akinti');
  }
  const iskelede = Math.abs(oyuncu.x) < 6 && oyuncu.z < ISKELE_UCU + 5;
  if (iskelede && o.adet === o.fenerler.length) {
    o.vardi = true;
    o.ortulu = false;
    o.yakma = 0;
    o.yakilan = -1;
    modGec(canavar, 'veda');
    return olay('vardi');
  }
  const enKuzey = Math.abs(oyuncu.x) < 5 ? ISKELE_UCU + 3 : KIYI_Z + 6;
  if (oyuncu.z < enKuzey) {
    oyuncu.z = enKuzey;
    oyuncu.hiz = 0;
    olay('kuzey');
  }
}

// ---------- ışıklar ----------
// kayığın fenerini örtmek ve suya ışık bırakmak
function isikGuncelle(o, tus, dt, olay) {
  const { oyuncu, yem, basili } = o;
  const basti = ad => { const yeni = !!tus[ad] && !basili[ad]; basili[ad] = !!tus[ad]; return yeni; };
  if (basti('ort')) {
    o.ortulu = !o.ortulu;
    olay(o.ortulu ? 'ortuldu' : 'acildi');
  }
  if (yem.kalan > 0 && (yem.kalan = Math.max(0, yem.kalan - dt)) === 0) olay('yemSondu');
  if (basti('yem') && yem.kalan === 0) {     // suda tek ışık yanar; yanarken basmak hak harcamaz
    if (o.yemHak > 0) {
      o.yemHak--;
      const yer = { x: oyuncu.x + Math.sin(oyuncu.aci) * 3.5, z: oyuncu.z + Math.cos(oyuncu.aci) * 3.5, aci: 0 };
      engeldenIt(yer, 0, 0.5);               // kayanın içine düşmesin
      Object.assign(yem, { x: yer.x, z: yer.z, kalan: ZORLUK.yemSure });
      olay('yem');
    } else olay('yemYok');
  }
  if (basti('yak') && o.ortulu && yakindakiFener(o) >= 0) olay('ortuluYakma');
}
// yakılabilecek en yakın sönük fenerin sırası; yoksa -1
function yakindakiFener({ oyuncu, fenerler }) {
  let en = -1;
  fenerler.forEach((f, i) => {
    if (!f.yanik && mesafe(f, oyuncu) < YAKMA_UZAK && (en < 0 || mesafe(f, oyuncu) < mesafe(fenerler[en], oyuncu))) en = i;
  });
  return en;
}
// tuş bırakılınca, uzaklaşınca ya da kayığın feneri örtülünce süre baştan başlar
function fenerYak(o, tus, dt, olay) {
  const i = tus.yak && !o.ortulu ? yakindakiFener(o) : -1;
  if (i !== o.yakilan) o.yakma = 0;
  o.yakilan = i;
  if (i < 0) return;
  o.yakma += dt / YAKMA_SURE;
  if (o.yakma < 1 - 1e-9) return;
  const f = o.fenerler[i];
  f.yanik = true;
  o.adet++;
  o.yakma = 0;
  o.yakilan = -1;
  olay('fener');
  if (o.adet === o.fenerler.length) {
    modGec(o.canavar, 'son');
    o.canavar.ardinda = o.canavar.gecisNiyeti = false;
    return;
  }
  // ışık yanınca canavar o noktayı merak eder
  // avludakine varamaz, kalenin önüne gelir
  if (o.canavar.mod === 'gez') o.canavar.hedef = avluda(f.x, f.z) ? { ...KALE_ONU } : { x: f.x, z: f.z };
}

// ---------- canavar ----------
function modGec(c, mod) {
  c.mod = mod;
  c.modSure = 0;
}
const golNoktasi = o => ({
  x: (o.rastgele() * 2 - 1) * SINIR_X,
  z: KIYI_Z + 30 + o.rastgele() * (GUNEY - KIYI_Z - 30),
});

function dinle({ oyuncu, canavar, rastgele, bolge }, hata) {
  if (bolge === 'sazlik') hata += 9;
  // uzaktan gelen sesin yerini tam kestiremez
  const a = rastgele() * Math.PI * 2, r = rastgele() * hata;
  canavar.duyulan = { x: oyuncu.x + Math.cos(a) * r, z: oyuncu.z + Math.sin(a) * r };
  canavar.hedef = { ...canavar.duyulan };
}
function supheyeDus(o, uzaklik, olay) {
  modGec(o.canavar, 'suphelen');
  o.canavar.suphe = 0;
  dinle(o, uzaklik * 0.35);
  o.canavar.gecisNiyeti = o.canavar.gecisBekle <= 0 && o.rastgele() < 0.5;
  olay('suphe');
}
function kovalamayaBasla({ oyuncu, canavar }, olay) {
  modGec(canavar, 'kovala');
  // yerini şimdi öğrendi; eski sessizlik süresi saldırıyı hemen bitirmesin
  canavar.sessiz = 0;
  canavar.duyulan = { x: oyuncu.x, z: oyuncu.z };
  canavar.hedef = { ...canavar.duyulan };
  olay('saldiri');
}
function aramayaBasla({ canavar, rastgele }, olay) {
  modGec(canavar, 'ara');
  canavar.bitis = 5 + rastgele() * 3;
  canavar.hedef = { ...canavar.duyulan };
  olay('arama');
}
function oyalanmayaBasla({ canavar, yem }, olay) {
  modGec(canavar, 'oyalan');
  canavar.gecisNiyeti = false;
  canavar.hedef = { x: yem.x, z: yem.z };
  olay('oyalandi');
}
function dibeDal(o, olay) {
  modGec(o.canavar, 'dal');
  o.canavar.bitis = 6 + o.rastgele() * 2;
  // oyuncudan en uzak düşen birkaç noktadan birinde yüzeye döner
  o.canavar.hedef = Array.from({ length: 6 }, () => golNoktasi(o))
    .reduce((a, b) => mesafe(b, o.oyuncu) > mesafe(a, o.oyuncu) ? b : a);
  olay('dalis');
}

// köyün önündeki sığlığa giren canavarı en yakın kenarından dışarı iter
function koydenIt(c) {
  const [x0, x1, z1] = KOY_ONU, bati = c.x - (x0 - CANAVAR_EN), dogu = x1 + CANAVAR_EN - c.x, guney = z1 + CANAVAR_EN - c.z;
  if (bati <= 0 || dogu <= 0 || guney <= 0) return;
  if (guney <= bati && guney <= dogu) c.z += guney;
  else if (bati < dogu) c.x -= bati;
  else c.x += dogu;
}

function canavarGuncelle(o, dt, olay) {
  const { oyuncu, canavar: c, yem, sure, adet, gurultu } = o;
  const uzaklik = mesafe(oyuncu, c);
  const siginak = oyuncu.z < KIYI_Z + 12;   // kıyının sığlığına giremez
  const guvende = sure < 6 || siginak || o.bolge === 'koy';
  // ne kadar gürültü yaparsan o kadar uzaktan duyar
  const duyma = (ZORLUK.duyma + gurultu * ZORLUK.kurekDuyma * sesPayi(o)) * (1 + adet * ZORLUK.fenerDuyma);
  // feneri açık kayığı sessizken de görür; örtülüyse, sazların içinde ya da surun ardındaysa yalnızca duyar
  const gorme = o.ortulu || o.bolge === 'sazlik' || o.bolge === 'kale' ? 0 : ZORLUK.gorme, sezme = Math.max(duyma, gorme);
  const seziyor = !guvende && uzaklik < sezme;
  const net = seziyor && uzaklik < sezme * 0.5;
  // sessizce burnunun dibine girersen de önce saldırıya hazırlanır, uyarısız yakalamaz
  const sazda = o.bolge === 'sazlik';
  const degdi = !guvende && c.derinlik < 0.3 && uzaklik < (sazda ? ZORLUK.sazDokunma : YAKALAMA + 1);
  c.modSure += dt;
  c.gecisBekle -= dt;
  c.sessiz = seziyor && !(sazda && c.mod === 'kovala') ? 0 : c.sessiz + dt;

  // suda yanan ışığı görünce kayığı bırakır; dipteyken ve altından geçerken fark etmez
  if (yem.kalan > 0 && (c.mod !== 'son' || c.ardinda) && ['son', 'gez', 'suphelen', 'kovala', 'ara'].includes(c.mod) && mesafe(yem, c) < ZORLUK.yemGorme) oyalanmayaBasla(o, olay);

  let hedefHiz, donus, derin = 0;
  if (c.mod === 'gez') {
    if (net || degdi) kovalamayaBasla(o, olay);
    else if (seziyor) supheyeDus(o, uzaklik, olay);
    else if (mesafe(c.hedef, c) < 8) c.hedef = golNoktasi(o);
    hedefHiz = 7 + adet * 0.4; donus = 0.9;
  } else if (c.mod === 'suphelen') {
    if (c.gecisNiyeti && seziyor && uzaklik > 12 && uzaklik < 30) {
      c.gecisNiyeti = c.altinda = false;
      c.gecisBekle = 25;
      modGec(c, 'gecis');
    } else if (degdi || (net && !c.gecisNiyeti)) kovalamayaBasla(o, olay);
    else if ((c.suphe += dt) > 12) seziyor ? kovalamayaBasla(o, olay) : aramayaBasla(o, olay);   // hedefin çevresinde dönüp kalmasın
    else if (seziyor && c.modSure > 1.2) { c.modSure = 0; dinle(o, uzaklik * 0.35); }
    else if (!seziyor && mesafe(c.hedef, c) < 6) aramayaBasla(o, olay);
    hedefHiz = 8 + adet * 0.4; donus = 1.1;
  } else if (c.mod === 'kovala') {
    if (seziyor && (!sazda || degdi)) {      // sazların içinde hışırtıyı duyar ama yerini seçemez; izini sazların ağzında yitirir
      // kayığın gideceği yeri hesaplayıp önünü keser
      const pay = Math.min(0.7, uzaklik / 14);
      c.duyulan = { x: oyuncu.x, z: oyuncu.z };
      c.hedef = {
        x: oyuncu.x - Math.sin(oyuncu.aci) * oyuncu.hiz * pay,
        z: oyuncu.z - Math.cos(oyuncu.aci) * oyuncu.hiz * pay,
      };
    } else if (c.sessiz > 1.5) aramayaBasla(o, olay);
    else c.hedef = { ...c.duyulan };   // ses kesilince önünü kesemez, son duyduğu yere gider
    const kosu = c.modSure - ZORLUK.hazirlik;
    if (c.mod === 'kovala' && kosu > ZORLUK.nefes) dibeDal(o, olay);
    if (kosu < 0) {
      hedefHiz = 1.5;
      c.hiz *= Math.exp(-dt * 3);   // hemen yavaşlar
    } else hedefHiz = Math.max(ZORLUK.enYavas, ZORLUK.hiz - kosu * ZORLUK.yorulma) + adet * ZORLUK.fenerHizi;
    donus = 1.35;
  } else if (c.mod === 'ara') {
    if (net || degdi) kovalamayaBasla(o, olay);
    else if (seziyor && c.modSure > 1) supheyeDus(o, uzaklik, olay);
    else if (c.modSure > c.bitis) dibeDal(o, olay);
    else if (mesafe(c.hedef, c) < 5) {
      const a = o.rastgele() * Math.PI * 2, r = 7 + o.rastgele() * 8;
      c.hedef = { x: c.duyulan.x + Math.cos(a) * r, z: c.duyulan.z + Math.sin(a) * r };
    }
    hedefHiz = 6 + adet * 0.3; donus = 1.5;
  } else if (c.mod === 'oyalan') {
    const vardi = yem.kalan > 0 && mesafe(yem, c) < 5.5;
    if (vardi) {
      yem.kalan = 0;
      olay('yemSondu');
    }
    if (yem.kalan === 0) {      // ışık söndü: kayığı değil, ışığın çevresini arar
      c.duyulan = { x: yem.x, z: yem.z };
      if (adet === o.fenerler.length) modGec(c, 'son');
      else aramayaBasla(o, olay);
    }
    hedefHiz = ZORLUK.yemHizi; donus = 2;
  } else if (c.mod === 'son') {
    if (!c.ardinda) {
      // dipten dolanıp kayığın arkasına geçer ki iskele yolunu kesmesin
      const bekle = o.bolge === 'kale' || oyuncu.x > SINIR_X - 20;
      const dx = oyuncu.x, dz = oyuncu.z - ISKELE_UCU, u = Math.hypot(dx, dz) || 1;
      c.hedef = bekle ? { ...SON_BEKLEME }
        : { x: clamp(oyuncu.x + dx / u * ZORLUK.sonAralik, 5 - SINIR_X, SINIR_X - 5), z: clamp(oyuncu.z + dz / u * ZORLUK.sonAralik, KIYI_Z + 30, GUNEY - 5) };
      derin = 1;
      const kalan = mesafe(c.hedef, c);
      if (kalan < 8 && c.derinlik > 0.9 && uzaklik > 20) {
        c.ardinda = true;
        c.modSure = 0;
        c.hiz = 6;      // dipteki hızıyla savrulup geçmesin
        c.aci = Math.atan2(c.x - oyuncu.x, c.z - oyuncu.z);
        olay('peste');
      }
      hedefHiz = c.derinlik > 0.9 ? Math.max(14, kalan * 1.2) : 7; donus = 4;
    } else {
      c.hedef = o.bolge === 'kale' ? { ...SON_BEKLEME } : { x: oyuncu.x, z: oyuncu.z };
      // çok geride kalmaz; kayık güvendeyse ya da sazların içindeyse yanaşmaz, bekler
      hedefHiz = uzaklik > 26 ? Math.min(20, ZORLUK.sonHiz + (uzaklik - 26) * 0.5) : ZORLUK.sonHiz;
      if (guvende || sazda) hedefHiz = clamp(uzaklik - 12, -4, hedefHiz);      // fazla sokulursa geri çekilir
      if (o.bolge === 'kale') hedefHiz = clamp(mesafe(c.hedef, c), 1.5, 14);
      donus = 1.5;
    }
  } else if (c.mod === 'dal') {
    derin = 1;
    // oyuncunun dibinde yüzeye çıkmasın; yine de en geç 10 saniyede döner
    if ((c.modSure > c.bitis && uzaklik > 45) || c.modSure > 10) {
      modGec(c, 'gez');
      c.hedef = golNoktasi(o);
    }
    hedefHiz = 14; donus = 1.6;
  } else {   // gecis
    derin = 0.6;
    if (!c.altinda) {
      c.hedef = { x: oyuncu.x, z: oyuncu.z };
      if (uzaklik < 5 && c.derinlik > 0.45) {
        // tam altında: düz devam edip öbür yandan çıkar
        c.altinda = true;
        c.modSure = 0;
        c.hedef = { x: c.x - Math.sin(c.aci) * 60, z: c.z - Math.cos(c.aci) * 60 };
        olay('altindan');
      } else if (c.modSure > 9) dibeDal(o, olay);
    } else if (c.modSure > 3) dibeDal(o, olay);
    hedefHiz = 15; donus = c.altinda ? 0.3 : 2.4;
  }

  const istenen = Math.atan2(-(c.hedef.x - c.x), -(c.hedef.z - c.z));
  c.aci += clamp(fark(istenen - c.aci), -donus * dt, donus * dt);
  c.hiz += (hedefHiz - c.hiz) * Math.min(1, dt * 1.2);
  c.derinlik += clamp(derin - c.derinlik, -dt * 0.5, dt * 0.6);
  c.x += -Math.sin(c.aci) * c.hiz * dt;
  c.z += -Math.cos(c.aci) * c.hiz * dt;
  engeldenIt(c, 0, CANAVAR_EN, KALE_KAPALI);
  c.z = Math.max(c.z, KIYI_Z + 14);
  sinirdaTut(c);
  if (c.mod !== 'son') koydenIt(c);      // son kovalamada iskeleye kadar gelir, ama köyün önünde yakalamaz

  // yalnızca hazırlığı bitmiş bir saldırıda yakalar
  if ((c.mod === 'kovala' || c.mod === 'son' && c.ardinda) && c.modSure > ZORLUK.hazirlik && !guvende && c.derinlik < 0.3 &&
      mesafe(oyuncu, c) < (sazda ? ZORLUK.sazDokunma : YAKALAMA)) bitir(o, false, olay);
}

// ---------- veda ----------
// Kayık iskelede, tuşlar işlemez. Canavar gelir, durur, başını eğer, ışığa bakar, suya döner; sonra oyun kazanılır
function vedaGuncelle(o, dt, olay) {
  const { oyuncu, canavar: c } = o, yavas = Math.exp(-dt * 1.6);
  isikGuncelle(o, {}, dt, olay);
  o.gurultu *= yavas;
  oyuncu.hiz *= yavas;
  oyuncu.x = clamp(oyuncu.x - Math.sin(oyuncu.aci) * oyuncu.hiz * dt, -6, 6);
  oyuncu.z = Math.max(oyuncu.z - Math.cos(oyuncu.aci) * oyuncu.hiz * dt, ISKELE_UCU + 3);

  const uzak = mesafe(VEDA_YERI, c), don = (yon, hiz) => { const f = fark(yon - c.aci); c.aci += clamp(f, -hiz * dt, hiz * dt); };
  c.modSure += dt;
  c.hedef = { ...VEDA_YERI };
  if (o.veda === 0) {
    // arkasındaysa yüzerek, uzaktaysa dipten gelip iskelenin açığında yüzeye çıkar
    const derin = uzak > 26 && (!c.ardinda || uzak > 50) ? 1 : 0;
    c.derinlik += clamp(derin - c.derinlik, -dt * 0.5, dt * 0.6);
    if (uzak > 4) {
      const hedefHiz = derin && c.derinlik > 0.9 ? Math.max(14, uzak * 1.2) : clamp(uzak * 0.7, 1.5, 11);
      c.hiz += (hedefHiz - c.hiz) * Math.min(1, dt * 4);
      don(Math.atan2(c.x - VEDA_YERI.x, c.z - VEDA_YERI.z), 3);
      c.x -= Math.sin(c.aci) * c.hiz * dt;
      c.z -= Math.cos(c.aci) * c.hiz * dt;
      engeldenIt(c, 0, CANAVAR_EN, KALE_KAPALI);
      c.z = Math.max(c.z, KIYI_Z + 14);
      sinirdaTut(c);
      return;
    }
    // son adımları süzülerek: yerine oturur, ışığa döner
    const pay = 1 - Math.exp(-dt * 1.4);
    c.hiz *= yavas;
    c.x += (VEDA_YERI.x - c.x) * pay;
    c.z += (VEDA_YERI.z - c.z) * pay;
    const yon = Math.atan2(c.x - ISKELE_ISIGI.x, c.z - ISKELE_ISIGI.z);
    don(yon, 0.8);
    if (uzak > 0.5 || c.derinlik > 0.02 || Math.abs(fark(yon - c.aci)) > 0.1) return;
  }
  c.hiz = 0;
  const once = o.veda, { bekle, egil, bak } = VEDA, gecti = sn => once < sn && o.veda >= sn;
  o.veda += dt;
  if (gecti(bekle)) olay('egildi');
  if (gecti(bekle + egil)) olay('bakti');
  if (gecti(bekle + egil + bak)) olay('dondu');
  const batis = (o.veda - bekle - egil - bak) / VEDA.don;
  c.derinlik = clamp(batis, 0, 1);
  if (batis >= 1) bitir(o, true, olay);
}

return { SEVIYELER, SEVIYE, SEVIYE_SIRA, SONRAKI_SEVIYE, FIRTINA_FENER, SIMSEK_ARA, SON_BEKLEME, ISKELE_ISIGI, VEDA_YERI, VEDA, SINIR_X, GUNEY, KIYI_Z, ISKELE_UCU, BASLANGIC, KAYIK_HIZ, HIZLI_KUREK, YAKALAMA, ZORLUK, FENER_YERLERI, YAKMA_UZAK, YAKMA_SURE, AYAK, KAYALAR, ENGELLER,
  SAZLIKLAR, KOY_ONU, KALE_KOYU, KULELER, SURLAR, KALE_DUVARI, KEMERLER, KALE_ONU, kemerYolunda, avluda, koyOnunde, sazlikta, aciklik, sesPayi,
  clamp, fark, mesafe, yeniOyun, sifirla, adim, yakindakiFener };
})();

if (typeof module !== 'undefined') module.exports = Kurallar;
