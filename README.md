<p align="center">
  <img src="docs/ekran/afis.jpg" alt="Van Gölü: Yedi Fener — ay ışığında, fenerli bir kayık" width="100%">
</p>

<p align="center">
  <b>Gece, göl, küçük bir kayık ve suyun altında seni dinleyen bir şey. Yedi feneri yak, kıyıya dön.</b>
</p>

<p align="center">
  <a href="https://mustafakemal0146.github.io/van-golu-yedi-fener/"><b>▶ Tarayıcıda oyna</b></a>
</p>

<p align="center">
  <a href="#oyun-nedir">Oyun nedir?</a> ·
  <a href="#ekran-görüntüleri">Ekran görüntüleri</a> ·
  <a href="#nasıl-oynanır">Nasıl oynanır?</a> ·
  <a href="#kendi-bilgisayarında-çalıştır">Kurulum</a> ·
  <a href="#teknik-ayrıntılar">Teknik ayrıntılar</a>
</p>

---

## Oyun nedir?

Van Gölü'nde geçen üç boyutlu bir tarayıcı oyunu. Göle dağılmış **yedi sönük fener** var. Kayığınla onları bulup
tek tek yakıyorsun. Ama gölde yalnız değilsin: **canavar küreklerini duyar, fenerini görür.**

İndirme ya da üyelik yok. Bağlantıya tıkla, **Suya açıl** de. Klavyeyle oynanır, bu yüzden bilgisayar gerekir.

## Ekran görüntüleri

| | |
|---|---|
| ![Kayıktan feneri yakarken](docs/ekran/fener-yakma.jpg)<br><sub>Feneri yakmak için yanında durup tuşu basılı tutarsın.</sub> | ![Sazlıkların arasında kayık](docs/ekran/sazlik.jpg)<br><sub>Sazlık yavaşlatır ama saklar.</sub> |
| ![Feneri örtülü, karanlıkta bekleyen kayık](docs/ekran/saklanma.jpg)<br><sub>Seni ararken: fenerini ört, küreği bırak.</sub> | ![Fırtınada uzakta canavar](docs/ekran/simsek.jpg)<br><sub>Fırtınada uzaktaki şeyi fark edersin.</sub> |

<p align="center">
  <img src="docs/ekran/alttan-gecis.jpg" alt="Kayığın yanından, suyun altından geçen uzun gölge" width="100%">
  <br><sub>Sudaki gölgeye dikkat.</sub>
</p>

## Nasıl oynanır?

| Tuş | Ne yapar |
|---|---|
| Ok tuşları ya da **W A S D** | Kürek çek, dön |
| **Shift** | Hızlı kürek (daha gürültülü) |
| **Boşluk** (basılı tut) | Feneri yak |
| **F** | Kendi fenerini ört / aç |
| **E** | Suya ışık bırak; canavarı oraya çeker (3 hakkın var) |
| **P** ya da **Esc** | Duraklat |
| **M** | Sesi aç / kapat |

**İpuçları**

- Sessizlik seni korur: ne kadar gürültü yaparsan o kadar uzaktan duyulursun.
- Üstteki pusula sıradaki fenerin yönünü ve uzaklığını gösterir.
- Sazlıklar, köyün önündeki sığlık ve batık kalenin kemerleri işine yarar.
- Oyun takılırsa grafik ayarını **Orta** ya da **Düşük** yap.

Birinci seviyeyi bitirince ikincisi açılır: **Erken Fırtına**.

## Kendi bilgisayarında çalıştır

Kurulum ve derleme adımı yok:

```bash
git clone https://github.com/MustafaKemal0146/van-golu-yedi-fener.git
cd van-golu-yedi-fener
```

Sonra `index.html` dosyasını tarayıcıda aç. İnternet bağlantısı gerekir (Three.js ve yazı tipi oradan gelir).

## Teknik ayrıntılar

<details>
<summary><b>Yapı</b></summary>

Düz HTML ve JavaScript; çizim [Three.js](https://threejs.org/) ile.

| Dosya | İçerik |
|---|---|
| `kurallar.js` | Oyunun kuralları ve seviyeler (çizimden bağımsız) |
| `oyun.js` | Sahne, ana döngü, tuşlar |
| `canavar.js`, `kayik.js`, `cevre.js`, `ufuk.js` | Canavar, kayık, göl ve çevresi |
| `doku.js`, `yansima.js`, `sis.js`, `golge.js`, `renk.js`, `firtina.js` | Dokular, su yansıması, sis, gölge, renk, fırtına |
| `arayuz.js`, `kamera.js` | Ekran yazıları, pusula, kamera |
| `ses.js`, `ses/` | Sesler |

</details>

<details>
<summary><b>Testler ve sesler</b></summary>

```bash
node --test            # testler
node ses/paketle.js    # bir mp3 değişince ses/sesler.js'i yeniden üretir
```

</details>

<details>
<summary><b>Kullanılanlar</b></summary>

- [Three.js](https://github.com/mrdoob/three.js) (MIT)
- [Alegreya Sans](https://fonts.google.com/specimen/Alegreya+Sans) yazı tipi (SIL Open Font License)
- Ses efektleri [ElevenLabs](https://elevenlabs.io) ile üretildi.
- Oyun [Claude Code](https://claude.com/claude-code) ile yazıldı.

</details>

---

<p align="center">
  <sub>Sessiz kürek çek.</sub>
</p>
