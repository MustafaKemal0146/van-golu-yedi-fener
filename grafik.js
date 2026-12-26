/* Van Gölü: Yedi Fener — grafik kademeleri. Yalnızca sayılar: her kademede neyin ne kadar çizileceği.
   Yüksek, oyunun asıl görüntüsüdür; ötekiler ondan kısar. Oyun kurallarına dokunmaz. */
'use strict';

const Grafik = (() => {
const KADEMELER = {
  // enCok: çizilen en çok nokta; ekran daha büyükse resim küçük çizilip büyütülür
  // ornek: kenar yumuşatma · ayna: yansımanın ekrana oranı · sis: [yoğun sis, ince pus] adımları
  // ayGolge, fenerGolge: gölge haritaları (0: kayığın feneri gölge düşürmez) · sade: sazlar ve canavar daha az üçgenle · su: 2 tam, 1 sade
  dusuk: { ad: 'Düşük', enCok: 1200 * 675, ornek: 2, ayna: 0.45, sis: [14, 8], ayGolge: [1024, 512], fenerGolge: 0, sade: true, su: 1 },
  orta: { ad: 'Orta', enCok: 1600 * 900, ornek: 2, ayna: 0.6, sis: [20, 12], ayGolge: [2048, 1024], fenerGolge: 512, sade: true, su: 2 },
  yuksek: { ad: 'Yüksek', enCok: Infinity, ornek: 4, ayna: 0.75, sis: [26, 16], ayGolge: [2048, 1024], fenerGolge: 768, sade: false, su: 2 },
};
const ILK = 'yuksek', ANAHTAR = 'grafik';
const gecerli = ad => Object.hasOwn(KADEMELER, ad) ? ad : null;

// bir CSS pikseline düşen çizim noktası; pencere enCok'a sığıyorsa hiç küçülmez
const oran = (ad, en, boy, nokta) => Math.min(nokta, 1.75, Math.sqrt(KADEMELER[ad].enCok / Math.max(1, en * boy)));

// Adresteki ?grafik= önce gelir. Vitrin kayıtlı seçime bakmaz ki kare her makinede aynı olsun.
// Bazı tarayıcılar yerel dosyada depoyu kapatır; o zaman seçim sayfa kapanana kadar sürer
function oku(adres, depo) {
  if (gecerli(adres)) return adres;
  try { return gecerli(depo().getItem(ANAHTAR)) || ILK; } catch { return ILK; }
}
function yaz(ad, depo) {
  try { depo().setItem(ANAHTAR, ad); } catch { /* seçim yine de bu oturumda geçerli */ }
}

return { KADEMELER, ILK, oran, oku, yaz };
})();

if (typeof module !== 'undefined') module.exports = Grafik;
