/* Van Gölü: Yedi Fener — oyunun kamerası: kayığı arkasından yayla izler, dönüşte yatar, canavar yaklaşınca
   geri çekilip açısını genişletir ve ikisini birden kadraja alacak kadar yana kayar.
   Yalnızca sayılar; THREE ve sayfa yok, node'da da çalışır. Açılar kayığınki gibidir: 0 iken -z'ye bakar. */
'use strict';

const Kamera = (() => {
const { sin, cos, atan, atan2, tan, abs, hypot, min, max, sqrt, exp, sign, PI } = Math;
const sinirla = (v, az, cok) => max(az, min(cok, v));
const yumusak = (a, b, v) => { const t = sinirla((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const karistir = (a, b, t) => a + (b - a) * t;
const fark = a => atan2(sin(a), cos(a));

const UZAK = [6, 13], BOY = [2.7, 5.2], ACI = [62, 72];    // [sakin, canavar yakında]; sakinken kayık ekranın alt ortasını doldurur
const ILERI = 6;                    // sakinken kayığın bu kadar önüne bakar
const GOR = [44, 28];               // canavar bu uzaklıklar arasında yavaş yavaş kadraja alınır
const YAY = 6.5, SONUM = 0.82;      // kameranın kayığa bağlı olduğu yay
const YAN_COK = 1.3;                // en çok bu kadar yana kayar; daha fazlasında sol ile sağ karışırdı
const YAN_YAY = 4.2;
// son kovalamada canavar hep arkadadır: ikisini de almaya çalışmak yerine gidilen yol görünür kalsın diye
// yana kayma ve bakışın kayığın burnundan toplam sapması sınırlanır (radyan). Kadraj dışındaki canavarı pusula ve kalp atışı bildirir
const YAN_SON = 0.7, SAPMA_SON = 0.7;
const sonda = g => g.canavar.mod === 'son' || g.canavar.mod === 'veda';
const KENAR = 0.68;                 // ikisi de yarı genişliğin bu payı içinde kalsın
const KAY_HIZ = 1.6;                // bakışın yana kayma hızının sınırı (radyan/sn)
const BOSLUK = 9;                   // canavarın başı kameraya bundan fazla yaklaşmasın
const USTTEN = 4.5;                 // yine de yaklaşırsa kamera bu kadar yükselir
const KAYA_PAY = [0.4, 3.2];         // kayanın kenarına bu kadar yaklaşınca kamera onun üstüne yükselir, içinden geçmez
const YATIS = 0.028, YATIS_COK = 0.05;     // dönüş hızı başına yatış ve en çoğu (radyan)
const SARSINTI = 0.005;             // en güçlü darbede bile yarım derecenin altında

// yarı yatay görüşün tanjantı
const yariEn = (fov, oran) => tan(fov * PI / 360) * oran;

// Canavar, kayığın burnuna göre `yon` açısında ve `u` uzaktayken `yan` kadar kaymış kamera ikisini de iyi görür mü?
function sigar(yan, yon, u, D, H) {
  // kayık başlangıçta, burnu -z'ye bakar
  const kx = D * sin(yan), kz = D * cos(yan), cx = -u * sin(yon) - kx, cz = -u * cos(yon) - kz, m = hypot(cx, cz);
  const ara = abs(fark(atan2(-cx, -cz) - yan));
  return ara <= 2 * H && m >= BOSLUK && (m > D || ara >= 0.28);      // boynu kayığın önünü de kapatmasın
}
// o yana doğru gereken en küçük kayma
function gereken(taraf, yon, u, D, H) {
  for (let a = 0; a < YAN_COK; a += 0.04) if (sigar(taraf * a, yon, u, D, H)) return a;
  return YAN_COK;
}

const yap = () => ({ x: 0, z: 0, vx: 0, vz: 0, yakin: 0, yan: 0, vyan: 0, taraf: 1, kay: 0, aci: null, donus: 0,
  konum: [0, 0, 0], sapma: 0, egim: 0, yatis: 0, fov: ACI[0] });

// kayanın tepesinin biraz üstü
const kayaUstu = r => r * 1.45 + 1.1;
// (x, z)'deki kameranın, alttaki kayaya girmemek için çıkması gereken yükseklik
const kayadan = (engeller, x, z, y) => engeller.reduce((en, e) =>
  max(en, karistir(y, max(y, kayaUstu(e.r)), 1 - yumusak(e.r + KAYA_PAY[0], e.r + KAYA_PAY[1], hypot(e.x - x, e.z - z)))), y);

// g: { x, z, aci: kayık; canavar: { x, z }; engeller: [{ x, z, r }]; gorunur: 0-1; sarsinti: 0-1; t; oran: ekranın eni / boyu }
function hedefler(k, g) {
  const cx = g.canavar.x - g.x, cz = g.canavar.z - g.z, u = hypot(cx, cz);
  const yakinHedef = yumusak(GOR[0], GOR[1], u) * g.gorunur;
  const D = karistir(UZAK[0], UZAK[1], k.yakin), H = atan(yariEn(karistir(ACI[0], ACI[1], k.yakin), g.oran) * KENAR);
  let yan = 0;
  if (yakinHedef > 0) {
    const yon = fark(atan2(-cx, -cz) - g.aci), bu = gereken(k.taraf, yon, u, D, H), oteki = gereken(-k.taraf, yon, u, D, H);
    // öbür yana ancak orası belirgin daha kısaysa geçer; yoksa canavar tam arkadayken gidip gelirdi
    if (oteki < bu - 0.3) k.taraf = -k.taraf;
    yan = k.taraf * min(bu, oteki < bu - 0.3 ? oteki : bu, sonda(g) ? YAN_SON : YAN_COK) * yakinHedef;
  }
  return { yakinHedef, D, H, yan };
}
const yer = (g, D, yan) => [g.x + sin(g.aci + yan) * D, g.z + cos(g.aci + yan) * D];
// kale duvarı araya girerse kamera onun önünde kalır; g.duvar: [{ x, z, r }]
function duvarOnu(g, D, yan) {
  if (!g.duvar) return D;
  for (let u = 2; u <= D; u += 0.5) {
    const [x, z] = yer(g, u, yan);
    if (g.duvar.some(e => hypot(e.x - x, e.z - z) < e.r + 0.6)) return max(2, u - 0.5);
  }
  return D;
}

// bakış: yayların o anki yerinden konumu, açıları ve görüşü çıkarır. dt = 0 ise kayma hemen yerine oturur
function bak(k, g, D, H, dt) {
  const yon = (x, z) => atan2(k.x - x, k.z - z);
  const ox = g.x - sin(g.aci) * ILERI, oz = g.z - cos(g.aci) * ILERI, on = yon(ox, oz);
  // ileriye bakan yön, ikisini de alacak aralığa en az değişiklikle çekilir
  const kayik = fark(yon(g.x, g.z) - on), c = kayik + sinirla(fark(yon(g.canavar.x, g.canavar.z) - on - kayik), -2 * H, 2 * H);
  const az = max(kayik, c) - H, cok = min(kayik, c) + H;
  let kayHedef = sinirla(0, az, cok) * k.yakin;
  if (sonda(g)) {
    const sapan = fark(on - g.aci);
    kayHedef = sinirla(sinirla(kayHedef, -SAPMA_SON - sapan, SAPMA_SON - sapan), kayik - H, kayik + H);      // kayık yine kadrajda kalır
  }
  // canavar kameranın yanından geçerken bakış savrulmasın
  k.kay = dt > 0 ? k.kay + sinirla((kayHedef - k.kay) * (1 - exp(-dt * 5)), -KAY_HIZ * dt, KAY_HIZ * dt) : kayHedef;
  // canavar kameranın dibinden geçerken kamera başının üstüne yükselir, içinden geçmez
  const dip = 1 - yumusak(3, 11, hypot(g.canavar.x - k.x, g.canavar.z - k.z));
  const y = kayadan(g.engeller || [], k.x, k.z, karistir(BOY[0], BOY[1], k.yakin) + USTTEN * dip * k.yakin), s = SARSINTI * sinirla(g.sarsinti, 0, 1), t = g.t;
  k.konum = [k.x, y, k.z];
  k.sapma = on + k.kay + s * 0.5 * sin(t * 13.7);
  k.egim = atan2(1.2 - y, hypot(k.x - ox, k.z - oz)) + s * 0.6 * sin(t * 17.3 + 1);
  k.yatis = sinirla(k.donus * YATIS, -YATIS_COK, YATIS_COK) + s * 0.6 * sin(t * 11.1 + 2);
  k.fov = karistir(ACI[0], ACI[1], k.yakin);
}

function adim(k, g, dt) {
  if (dt <= 0) return;
  if (k.aci === null) return otur(k, g);
  const donus = fark(g.aci - k.aci) / dt;
  k.aci = g.aci;
  const { yakinHedef, D, H, yan } = hedefler(k, g), [hx, hz] = yer(g, duvarOnu(g, D, k.yan), k.yan);
  for (let kalan = dt; kalan > 1e-6; kalan -= 1 / 120) {       // kare hızı düşse de aynı hareket
    const d = min(kalan, 1 / 120);
    k.vx += (YAY * YAY * (hx - k.x) - 2 * SONUM * YAY * k.vx) * d;
    k.vz += (YAY * YAY * (hz - k.z) - 2 * SONUM * YAY * k.vz) * d;
    k.x += k.vx * d;
    k.z += k.vz * d;
    k.vyan += (YAN_YAY * YAN_YAY * (yan - k.yan) - 2 * YAN_YAY * k.vyan) * d;
    k.yan += k.vyan * d;
    k.yakin += (yakinHedef - k.yakin) * (1 - exp(-d * 1.6));
    k.donus += (donus - k.donus) * (1 - exp(-d * 3));
  }
  bak(k, g, D, H, dt);
}

// yayları bekletmeden yerine oturtur: oyunun başı ve donmuş vitrin
function otur(k, g) {
  Object.assign(k, yap(), { aci: g.aci });
  k.yakin = hedefler(k, g).yakinHedef;
  const { D, H, yan } = hedefler(k, g);
  k.yan = yan;
  [k.x, k.z] = yer(g, duvarOnu(g, D, yan), yan);
  bak(k, g, D, H, 0);
}

// Vedanın kamerası: kayığın sol arkasından, kayığı, iskelenin ışığını ve canavarı birlikte görür.
// pay: 0 oyun kamerası, 1 bütünüyle bu; g: { x, z: kayık; isik: { x, z }; yer: { x, z }: canavarın durduğu yer; oran }. Yayları değiştirmez
function veda(k, g, pay) {
  if (pay <= 0) return;
  const goz = [g.x - 6.5, 3.4, g.z + 11], yon = p => atan2(goz[0] - p.x, goz[2] - p.z);
  const a = yon(g.isik), acilar = [0, fark(yon(g.yer) - a), fark(yon(g) - a)], az = min(...acilar), cok = max(...acilar), orta = a + (az + cok) / 2;
  // dar ekranda hepsi sığsın diye görüş açılır
  const fov = min(110, max(56, atan(tan((cok - az) / 2 + 0.12) / g.oran) * 360 / PI));
  k.konum = k.konum.map((v, i) => karistir(v, goz[i], pay));
  k.sapma += fark(orta - k.sapma) * pay;
  k.egim = karistir(k.egim, -0.02, pay);
  k.yatis *= 1 - pay;
  k.fov = karistir(k.fov, fov, pay);
}

// k'nin çıktısını pay kadar p'ye çeker; yaylara dokunmaz
function cek(k, p, pay) {
  k.konum = k.konum.map((v, i) => karistir(v, p.konum[i], pay));
  k.sapma += fark(p.sapma - k.sapma) * pay;
  k.egim = karistir(k.egim, p.egim, pay);
  k.yatis *= 1 - pay;
  k.fov = karistir(k.fov, p.fov, pay);
}
// Başlangıç ekranının kamerası: kayığın çevresinde ağır ağır süzülür. Kayık ve ay sağda kalır, sol taraf yazınındır
function suzulPoz(g, t) {
  const a = g.aci + 0.3 + 0.2 * sin(t * 0.09), u = 9.5 + 1.2 * sin(t * 0.06 + 1);
  return { konum: [g.x + sin(a) * u, 2.6 + 0.6 * sin(t * 0.075), g.z + cos(a) * u],
    sapma: a + 0.36 * min(1, g.oran / 1.6), egim: -0.03, fov: 54 };
}
const suzul = (k, g, t) => cek(k, suzulPoz(g, t), 1);
// Açılış: süzülen kameradan göle yükselir, sönen fenerleri görür, kayığın arkasına iner.
// t0: başladığı an; s: 0 başlangıç ekranının, 1 oyunun kamerası
function acilis(k, g, t0, s) {
  cek(k, suzulPoz(g, t0), 1 - yumusak(0, 1, s));
  const tepe = { konum: [g.x + 3, 17, g.z + 15], sapma: g.aci + 0.04, egim: -0.15, fov: 64 };
  cek(k, tepe, 0.94 * sin(PI * sinirla(s, 0, 1)) ** 2);
}

// noktanın ekrandaki yatay yeri: -1 sol kenar, 1 sağ kenar; arkadaysa null
function ekranda(k, x, z, oran) {
  const a = fark(atan2(k.konum[0] - x, k.konum[2] - z) - k.sapma);
  return cos(a) <= 0.05 ? null : -tan(a) / yariEn(k.fov, oran);
}

return { UZAK, BOY, ACI, YAN_COK, SAPMA_SON, YATIS_COK, SARSINTI, kayaUstu, yap, adim, otur, veda, suzul, acilis, ekranda };
})();

if (typeof module !== 'undefined') module.exports = Kamera;
