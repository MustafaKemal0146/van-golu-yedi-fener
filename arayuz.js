/* Van Gölü: Yedi Fener — ekrandaki yazılar ve göstergeler: pusula, fener simgeleri, hedef cümlesi, tuşlar
   Ne yazılacağı oyunun durumundan çıkar; bu bölüm sayfa istemez, node'da da çalışır. Yalnızca kur() sayfaya dokunur.
   Ekranda aynı anda tek cümle durur: oyunda sol alttaki hedef, açılışta ve vedada alt ortadaki söz. */
'use strict';

const Arayuz = (() => {
const K = typeof module !== 'undefined' ? require('./kurallar.js') : Kurallar;
const { abs, atan2, PI, hypot, min, max, round, floor } = Math;

const PUSULA_YARI = 100 * PI / 180;     // pusulanın ortasından bir ucuna kadar gösterdiği açı
const CANAVAR_UZAK = 55;                // canavar pusulada bu uzaklıktan sonra görünmez
const YONLER = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];

// ---------- ne gösterilecek ----------
const enYakinSonuk = ({ oyuncu, fenerler }) => fenerler.reduce((en, f) =>
  f.yanik || en && K.mesafe(en, oyuncu) <= K.mesafe(f, oyuncu) ? en : f, null);

// Oyuncunun şimdi yapması gereken tek şey. Tehlike fenerden önce gelir
function hedefYazi(o) {
  const c = o.canavar;
  if (o.vardi) return '';
  if (c.mod === 'son') return c.ardinda ? 'Arkandan geliyor, iskeleye kadar durma.' : 'Yedi fener de yandı, kuzeydeki iskeleye kürek çek.';
  if (c.mod === 'kovala') return 'Seni buldu, hemen uzaklaş.';
  if (c.mod === 'ara') return 'Seni arıyor, küreği bırak ve sessiz kal.';
  if (c.mod === 'suphelen') return 'Bir şey seni fark etti, sessizce uzaklaş.';
  if (K.yakindakiFener(o) >= 0) return o.ortulu ? 'Bu feneri yakmak için önce kendi fenerini aç.' : "Feneri yakmak için Boşluk'u basılı tut.";
  const f = enYakinSonuk(o), avluda = o.bolge === 'kale';
  if (f && K.avluda(f.x, f.z) && !avluda) return 'Kemerlerden geç, kale avlusundaki feneri yak.';
  if (f && avluda && !K.avluda(f.x, f.z)) return 'Kemerlerden çık, göldeki fenerlere dön.';
  return 'En yakın sönük feneri bul ve yak.';
}

// o anda işe yarayan tuşlar: { satırın adı: yazısı }
function tuslar(o) {
  if (o.vardi) return {};
  const t = { kurek: 'Kürek çek', hizli: 'Hızlı ama gürültülü', ort: o.ortulu ? 'Fenerini aç' : 'Fenerini ört' };
  if (o.yemHak > 0 && o.yem.kalan === 0) t.yem = `Suya ışık bırak, ${o.yemHak} tane`;
  if (!o.ortulu && K.yakindakiFener(o) >= 0) t.yak = 'Feneri yak';
  return t;
}

// aci: pusulanın ortasından sağa doğru açı. u: şeritteki yeri, -1 sol uç, 1 sağ uç; kenar: şeride sığmadı, uca yapıştı
const seritte = aci => ({ u: max(-1, min(1, aci / PUSULA_YARI)), kenar: abs(aci) > PUSULA_YARI });
const yonu = (oyuncu, p) => -K.fark(atan2(oyuncu.x - p.x, oyuncu.z - p.z) - oyuncu.aci);
// Şeritteki işaretler, önemsizden önemliye. Yanan fenerin işi bitmiştir, gösterilmez
function isaretler(o, gorunur) {
  const { oyuncu, canavar } = o, hedef = enYakinSonuk(o), liste = [];
  const ekle = (tur, p, guc = 1) => liste.push({ tur, guc, uzak: K.mesafe(p, oyuncu), ...seritte(yonu(oyuncu, p)) });
  for (const f of o.fenerler) if (!f.yanik && f !== hedef) ekle('sonuk', f);
  if (hedef) ekle('hedef', hedef);
  else ekle('iskele', K.ISKELE_ISIGI);
  const u = K.mesafe(canavar, oyuncu);
  if (u < CANAVAR_UZAK && gorunur > 0) ekle('canavar', canavar, max(0.25, min(1, 1.4 - u / 50)) * gorunur);
  return liste;
}
// 15 derecede bir çizgi, 45 derecede bir harf
function cizgiler(aci) {
  return Array.from({ length: 24 }, (_, i) => ({ ad: i % 3 ? '' : YONLER[i / 3], ...seritte(K.fark(i * PI / 12 + aci)) })).filter(c => !c.kenar);
}

function sureYaz(sn) {
  const dk = floor(sn / 60), kalan = floor(sn % 60);
  return [dk && `${dk} dakika`, (kalan || !dk) && `${kalan} saniye`].filter(Boolean).join(' ');
}
const bitisYazi = o => `${o.adet ? `${o.adet} fener yandı` : 'Hiç fener yanmadı'}, ${o.sonuc === 'kazandi' ? 'yolculuk' : 'gölde'} ${sureYaz(o.sure)} ${o.sonuc === 'kazandi' ? 'sürdü' : 'kaldın'}.`;

// Kazanınca sıradaki seviyeye geçilir; son seviyede ve yakalanınca aynı seviye yeniden oynanır
const bitisDugmesi = (o, sonraki = K.SONRAKI_SEVIYE) => o.sonuc !== 'kazandi' ? 'Tekrar dene' : sonraki ? 'Sonraki seviye' : 'Yeniden oyna';
// başlangıç ekranında seviyenin adı; ilk seviyenin adı zaten başlıktadır
const seviyeYazi = (sira = K.SEVIYE_SIRA) => sira > 1 ? `${sira}. seviye: ${K.SEVIYELER[sira - 1].ad}` : '';

// ---------- açılış ----------
const ACILIS = 6;        // saniye
// fenerler uzaktakinden başlayıp sırayla söner; 1 yanıyor, 0 söndü
const SONME = sira => 0.8 + sira * 0.42;
function sonus(s, sira) {
  const t = max(0, min(1, (s - SONME(sira)) / 0.8));
  return 1 - t * t * (3 - 2 * t);
}
const SOZLER = [[0.3, 2.9, 'Göldeki yedi fener bir bir söndü.'], [3.2, 5.6, 'Suyun altında bir şey bunu bekliyordu.']];
const acilisSozu = s => (SOZLER.find(([a, b]) => s >= a && s < b) || [0, 0, ''])[2];

// ---------- sayfa ----------
const RENK = { yazi: '#e9edf2', soluk: '#a9b6c6', isik: '#ffc15e', tehlike: '#ff6a4f' };
const FENER = '<svg viewBox="0 0 20 32" aria-hidden="true"><path class="kulp" d="M6 9a4 5 0 0 1 8 0"/>'
  + '<path class="alev" d="M5 12h10l-1 14H6z"/><path class="cam" d="M5 12h10l-1 14H6z"/><path class="demir" d="M3.5 12 6 9h8l2.5 3zM4.5 26h11v2.500h-11z"/></svg>';

function kur(belge) {
  const $ = id => belge.getElementById(id), kok = belge.body;
  const tuval = $('pusula'), k = tuval.getContext('2d');
  const satirlar = [...belge.querySelectorAll('#tuslar [data-ad]')];
  for (const el of [$('fenerler'), $('sonFenerler')]) el.innerHTML = FENER.repeat(K.FENER_YERLERI.length);

  // aynı yazıyı yeniden yazmak sayfayı boşuna yorar
  const yaz = (el, yazi) => { if (el.textContent !== yazi) el.textContent = yazi; };
  let soz = '', sozSure = 0;      // hedefin yerine kısa süre duran söz

  function fenerleriYaz(el, adet, yakma) {
    [...el.children].forEach((s, i) => s.style.setProperty('--pay', i < adet ? 1 : i === adet ? yakma.toFixed(2) : 0));
  }
  function tuslariYaz(liste, yakma = 0) {
    for (const s of satirlar) {
      const yazi = liste[s.dataset.ad];
      s.hidden = yazi === undefined;
      if (yazi !== undefined) yaz(s.firstElementChild, yazi);
      if (s.dataset.ad === 'yak') s.style.setProperty('--pay', yakma.toFixed(2));
    }
  }

  // genişlik ve yükseklik CSS'ten gelir
  let W = 0, H = 0, oran = 0;      // W ve H 16 piksellik yazıya göre; oran büyütmeyi de içerir
  function boyutla() {
    const nokta = min(devicePixelRatio || 1, 2), buyuk = parseFloat(getComputedStyle(tuval).fontSize) / 16;
    oran = nokta * buyuk;
    W = tuval.clientWidth / buyuk;
    H = tuval.clientHeight / buyuk;
    tuval.width = round(tuval.clientWidth * nokta);
    tuval.height = round(tuval.clientHeight * nokta);
  }
  addEventListener('resize', boyutla);
  boyutla();
  function pusulaCiz(o, gorunur, ortu) {
    const orta = W / 2, yari = orta - 12, yer = u => orta + u * yari, uc = u => 1 - u ** 4;
    k.setTransform(oran, 0, 0, oran, 0, 0);
    k.clearRect(0, 0, W, H);
    k.textAlign = 'center';
    k.textBaseline = 'alphabetic';
    k.shadowColor = 'rgba(2,6,14,.9)';
    k.shadowBlur = 5 * oran;
    for (const { ad, u } of cizgiler(o.oyuncu.aci)) {
      const ana = ad.length === 1;
      k.globalAlpha = uc(u) * (ana ? 1 : 0.85);
      k.fillStyle = ana ? RENK.yazi : RENK.soluk;
      if (ad) {
        k.font = `${ana ? 700 : 500} ${ana ? 20 : 16}px "Alegreya Sans", sans-serif`;
        k.fillText(ad, yer(u), 16);
      } else k.fillRect(yer(u) - 0.5, 8, 1, 6);
    }
    // ince şerit ve kayığın baktığı yön
    const g = k.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(233,237,242,0)');
    g.addColorStop(0.5, 'rgba(233,237,242,.75)');
    g.addColorStop(1, 'rgba(233,237,242,0)');
    k.globalAlpha = 1;
    k.fillStyle = g;
    k.fillRect(0, 23, W, 1);
    k.fillStyle = RENK.yazi;
    k.fillRect(orta - 1, 20, 2, 7);

    for (const { tur, u, kenar, uzak, guc } of isaretler(o, gorunur)) {
      const x = yer(u), y = 35, r = tur === 'sonuk' ? 3 : 5;
      // kayığın feneri örtülüyken fenerler ve canavar seçilmez
      k.globalAlpha = guc * (tur === 'iskele' ? 1 : 1 - ortu);
      k.fillStyle = k.strokeStyle = tur === 'canavar' ? RENK.tehlike : tur === 'sonuk' ? RENK.soluk : RENK.isik;
      k.lineWidth = 1.5;
      k.beginPath();
      if (kenar) {            // arkada: ucu dışarı bakan ok
        const s = Math.sign(u) || 1;
        k.moveTo(x + s * r * 1.5, y); k.lineTo(x - s * r * 0.7, y - r); k.lineTo(x - s * r * 0.7, y + r);
        k.closePath();
      } else if (tur === 'canavar') {
        k.moveTo(x, y - r - 1); k.lineTo(x + r + 1, y); k.lineTo(x, y + r + 1); k.lineTo(x - r - 1, y);
        k.closePath();
      } else k.arc(x, y, r, 0, PI * 2);
      if (tur === 'sonuk') k.stroke(); else k.fill();
      if (tur === 'hedef' || tur === 'iskele') {
        k.font = '500 17px "Alegreya Sans", sans-serif';
        k.fillStyle = RENK.yazi;
        k.fillText(`${round(uzak)} m`, max(22, min(W - 22, x)), 57);
      }
    }
    k.globalAlpha = 1;
  }

  return {
    // hangi ekran: yukleniyor | menu | acilis | oyun | durak | veda | son | bitis | vitrin; görünenleri CSS seçer
    ekran(ad, { baslik, metin = '', dugme } = {}) {
      kok.dataset.ekran = ad;
      if (ad === 'menu') yaz($('metin'), seviyeYazi());
      if (baslik === undefined) return;
      yaz($('baslik'), baslik);
      yaz($('metin'), metin);
      yaz($('dugme'), dugme);
    },
    // grafik kademeleri: [kod, ad] listesi, seçili olanın kodu, seçilince çağrılacak iş
    grafik(liste, secili, sec) {
      for (const [kod, ad] of liste) {
        const l = belge.createElement('label'), d = belge.createElement('input');
        Object.assign(d, { type: 'radio', name: 'grafik', value: kod, checked: kod === secili });
        d.addEventListener('change', () => sec(kod));
        l.append(d, ad);
        $('grafik').append(l);
      }
    },
    // hedefin yerine sn saniye başka bir söz
    mesaj(yazi, sn) { soz = yazi; sozSure = sn; },
    mesajVar: () => sozSure > 0,
    mesajSil() { sozSure = 0; },
    // sinema sözü: açılış ve veda
    altyazi(yazi) {
      if (yazi) yaz($('altyazi'), yazi);      // silinirken yazı yerinde kalır, yavaşça söner
      $('altyazi').style.opacity = yazi ? 1 : 0;
    },
    altyaziSondu: () => +getComputedStyle($('altyazi')).opacity === 0,      // sönme geçişi bitti mi
    acilis(s) {
      this.altyazi(acilisSozu(s));
      tuslariYaz({ gec: 'Geç' });
    },
    bitis(o) {
      fenerleriYaz($('sonFenerler'), o.adet, 0);
      $('tekrar').hidden = !(o.sonuc === 'kazandi' && K.SONRAKI_SEVIYE);      // yeni seviyeye geçmek istemeyen için
      this.ekran('bitis', { baslik: o.sonuc === 'kazandi' ? 'Kıyıya vardın' : 'Göl seni yuttu', metin: bitisYazi(o), dugme: bitisDugmesi(o) });
    },
    ciz(o, { gorunur, ortu, dt }) {
      sozSure = max(0, sozSure - dt);
      yaz($('hedef'), sozSure > 0 ? soz : hedefYazi(o));
      fenerleriYaz($('fenerler'), o.adet, o.yakma);
      tuslariYaz(tuslar(o), o.yakma);
      pusulaCiz(o, gorunur, ortu);
    },
  };
}

return { ACILIS, SONME, PUSULA_YARI, hedefYazi, tuslar, isaretler, cizgiler, sureYaz, bitisYazi, bitisDugmesi, seviyeYazi, sonus, acilisSozu, kur };
})();

if (typeof module !== 'undefined') module.exports = Arayuz;
