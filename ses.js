/* Van Gölü: Yedi Fener — sesler: kürek, su, rüzgâr, yağmur, gök gürültüsü, fener ve canavarın uğultusu.
   Kürek, su ve sazlar kodla üretilir; ötekiler ses/ klasöründen (ses/sesler.js içinde gömülü) gelir.
   Yön, yükseklik ve üretilen dalgalar düz sayılardır, node'da da çalışır; yalnızca `kur` ses bağlamı ister.
   İki kural: hiçbir ses ani girmez (girisSuresi) ve yeri olan ses o yandan gelir (yon). */
'use strict';

const Ses = (() => {
const { abs, min, max, sin, cos, exp, sqrt, floor, hypot, tanh, PI } = Math;
const sinirla = (v, az, cok) => max(az, min(cok, v));
const yumusak = (a, b, v) => { const t = sinirla((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const tohumlu = tohum => { let n = (floor(tohum) * 7919 + 17) % 2147483646 + 1; return () => (n = n * 16807 % 2147483647) / 2147483647; };

const GIRIS = 0.05;           // en kısa giriş (sn); bundan kısası istenince de bu kullanılır
const girisSuresi = g => max(GIRIS, g || 0);
const UGULTU_UZAK = 75, ALEV_UZAK = 28;      // canavarın ve yanan fenerin duyulduğu uzaklık

// ---------- yön ----------
// Sesin ekrana göre yeri: pan -1 sol, 1 sağ; arka 0 önde, 1 tam arkada.
// d: dinleyen { x, z: kayık, sapma: kameranın dönüşü }. k: { x, z } ya da yalnızca yönü belli olan uzak ses { dx, dz }.
// Çok yakından geçen ses bir kulaktan ötekine sıçramasın diye yakında ortaya toplanır
const YAKIN = 5;
function yon(d, k) {
  const uzak = 'dx' in k, x = uzak ? k.dx * 100 : k.x - d.x, z = uzak ? k.dz * 100 : k.z - d.z;
  const u = hypot(x, z, YAKIN), s = sin(d.sapma), c = cos(d.sapma);
  return { pan: (x * c - z * s) / u, arka: max(0, (x * s + z * c) / u) };
}

// ---------- yükseklik ----------
// Süren seslerin 0-1 (rüzgârda ve sazda biraz üstü) yüksekliği; yalnızca o anki duruma bakar.
// d: { oynuyor, oyun, gorunur: canavarın görünürlüğü, huzur, alev: en yakın yanan fener { x, z, yan } ya da null }
function seviyeler({ oynuyor, oyun, gorunur, huzur, alev }) {
  const { oyuncu, canavar, firtina } = oyun, f = oynuyor ? firtina : 0;
  const yakin = (k, uzak) => sinirla(1 - hypot(k.x - oyuncu.x, k.z - oyuncu.z) / uzak, 0, 1) ** 2;
  // dipteyken yeri belli olmasın: pusula ve kalp atışı da orada susar
  const ugultu = oynuyor ? yakin(canavar, UGULTU_UZAK) * gorunur * (1 - 0.8 * huzur) * (['kovala', 'son'].includes(canavar.mod) ? 1 : 0.75) : 0;
  return {
    ugultu,
    alev: alev ? yakin(alev, ALEV_UZAK) * alev.yan : 0,
    yagmur: f,
    ruzgar: 0.25 + (oynuyor ? 0.3 * oyun.acik : 0) + 0.7 * f,
    su: 0.35 + 0.5 * min(1, abs(oyuncu.hiz) / 14) + 0.3 * f,
    saz: oynuyor && oyun.bolge === 'sazlik' ? 0.2 + 0.8 * min(1, abs(oyuncu.hiz) / 7) : 0,
  };
}

// ---------- kalp atışı ----------
// Çift vuruş; korku 0-1. Fırtına dinince arkada onu örten ses kalmaz, bu yüzden her vuruş ağır ağır kabarır.
// giris, ton'daki sınır yüzünden sure'nin yarısını geçemez
const kalp = korku => [
  { frek: 62, bitis: 40, guc: 0.2 + korku * 0.35, gecikme: 0, sure: 0.5, giris: 0.24 },
  { frek: 55, bitis: 36, guc: 0.15 + korku * 0.25, gecikme: 0.2, sure: 0.5, giris: 0.24 },
];

// ---------- dalga işleme (Float32Array) ----------
// alt ve ust Hz arasını bırakır
function suz(v, hz, alt, ust) {
  const a = 1 - exp(-2 * PI * alt / hz), b = 1 - exp(-2 * PI * ust / hz);
  let kalin = 0, k2 = 0, y1 = 0, y2 = 0;
  return v.map(x => {
    kalin += a * (x - kalin); x -= kalin;
    k2 += a * (x - k2); x -= k2;
    y1 += b * (x - y1); y2 += b * (y1 - y2);
    return y2;
  });
}
const PENCERE = 0.2;
function guculer(v, hz) {
  const n = floor(hz * PENCERE), cikti = [];
  for (let i = 0; i < v.length; i += n) {
    let t = 0; const son = min(v.length, i + n);
    for (let j = i; j < son; j++) t += v[j] * v[j];
    cikti.push(sqrt(t / (son - i)));
  }
  return cikti;
}
// en gür yeri hep aynı yüksekliğe gelir ki dosyanın kayıt düzeyi önemli olmasın
const GUR = 0.1;
function denkle(v, hz) {
  const k = GUR / max(1e-6, ...guculer(v, hz));
  return v.map(x => x * k);
}
// kaydın kendi kabarıp dinmesini düzler: yükseklik uzaklığı anlatacaksa ses kendiliğinden yükselmemeli
function duzle(v, hz) {
  const g = guculer(v, hz), n = floor(hz * PENCERE), genis = 3;
  const orta = g.map((_, i) => { const p = g.slice(max(0, i - genis), i + genis + 1); return p.reduce((a, b) => a + b, 0) / p.length; });
  return v.map((x, i) => {
    const u = sinirla(i / n - 0.5, 0, orta.length - 1), k = floor(u), s = u - k;
    return x * GUR / max(1e-4, orta[k] * (1 - s) + orta[min(k + 1, orta.length - 1)] * s);
  });
}
// 100 Hz altındaki sesi küçük hoparlör veremez, kulak da yönünü bulamaz; hafif doyurma üstüne titreşimler ekler
const doyur = (v, k) => v.map(x => tanh(x * k) / k);
// sonu başına karışan döngü: birleştiği yer duyulmaz
function donguYap(v, hz, gecis) {
  const g = floor(gecis * hz), n = v.length - g, y = v.slice(0, n);
  for (let i = 0; i < g; i++) { const a = i / g * PI / 2; y[i] = v[i] * sin(a) + v[n + i] * cos(a); }
  return y;
}
// kısa bir kaydın rastgele parçalarını birbirine karıştırıp uzatır; tekrar ettiği belli olmaz
function uzat(v, hz, sure, parca, tohum) {
  const r = tohumlu(tohum), y = new Float32Array(floor(sure * hz)), p = floor(parca * hz), adim = p >> 1;
  for (let bas = -adim; bas < y.length; bas += adim) {
    const o = floor(r() * (v.length - p));
    for (let i = max(0, -bas); i < p && bas + i < y.length; i++) y[bas + i] += v[o + i] * sin(PI * i / p);
  }
  return y;
}

// ---------- kodla üretilen sesler ----------
const gurultu = (n, r) => { const v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = r() * 2 - 1; return v; };
const URETIM_HZ = 24000;      // hepsi 4 kHz'in altında; düşük hız, ilk tıklamadaki takılmayı kısaltır
// suda kapanan hava kabarcığı: incelerek sönen kısa ötüş, 8 ms'de belirir
function kabarcik(y, hz, an, frek, guc, sonme) {
  const bas = floor(an * hz), n = min(floor(sonme * 6 * hz), y.length - bas);
  let faz = 0;
  for (let i = 0; i < n; i++) {
    const t = i / hz;
    faz += 2 * PI * frek * (1 + 0.25 * min(1, t / sonme / 3)) / hz;
    y[bas + i] += guc * sin(faz) * yumusak(0, 0.008, t) * exp(-t / sonme) * (1 - i / n);
  }
}
// gölün şıpırtısı: aralıklı küçük çalkantılar ve kabarcıklar
function suDongusu(hz, tohum, sure = 11) {
  const r = tohumlu(tohum), n = floor(sure * hz), zarf = new Float32Array(n).fill(0.22);
  const y = suz(gurultu(n, r), hz, 180, 750), k = new Float32Array(n);
  for (let an = 0; an < sure; an += 0.5 + r() * 0.9) {
    const en = 0.7 + r() * 0.8, guc = 0.35 + 0.65 * r(), bas = floor(an * hz), m = floor(en * hz);
    for (let i = 0; i < m && bas + i < n; i++) zarf[bas + i] += guc * sin(PI * i / m) ** 2;
    for (let j = 0; j < 5; j++) kabarcik(k, hz, min(an + en * (0.3 + 0.5 * r()), sure - 0.1), 320 + 650 * r() * r(), 0.05 * guc * r(), 0.02 + 0.03 * r());
  }
  for (let i = 0; i < n; i++) y[i] = y[i] * zarf[i] + k[i];
  return denkle(donguYap(y, hz, 1), hz);
}
// pala suya girip çekerken: yumuşak bir hışırtı, altında boğuk bir gulup
function kurekGiris(hz, tohum) {
  const r = tohumlu(tohum), sure = 1.1, n = floor(sure * hz), h = gurultu(n, r), y = new Float32Array(n);
  const giris = 0.09 + 0.04 * r(), frek = 150 + 50 * r();
  let a = 0, b = 0, faz = 0;
  for (let i = 0; i < n; i++) {
    const t = i / hz, k = 1 - exp(-2 * PI * (350 + 1300 * exp(-t / 0.16)) / hz);
    a += k * (h[i] - a); b += k * (a - b);
    faz += 2 * PI * frek * (1 - 0.35 * min(1, t / 0.4)) / hz;
    y[i] = (b + 0.10 * sin(faz) * exp(-t / 0.12)) * yumusak(0, giris, t) * exp(-max(0, t - giris) / 0.2) * (1 - yumusak(0.8, sure, t));
  }
  for (let j = 0; j < 9; j++) kabarcik(y, hz, 0.1 + 0.45 * r(), 380 + 700 * r(), 0.05 * r(), 0.015 + 0.025 * r());
  return denkle(y, hz);
}
// pala sudan çıkınca ucundan süzülen damlalar, giderek seyrekleşir
function kurekCikis(hz, tohum) {
  const r = tohumlu(tohum), n = floor(1.3 * hz), y = new Float32Array(n);
  let an = 0.04;
  for (let j = 0; j < 9 && an < 1.1; j++) {
    kabarcik(y, hz, an, 700 + 900 * r(), (0.4 + 0.6 * r()) * exp(-an * 1.6), 0.014 + 0.02 * r());
    an += 0.04 + (0.05 + 0.1 * j / 5) * r() + 0.02 * j;
  }
  return denkle(y, hz);
}
// uzak dağlardan dönen yankı
function yanki(hz, tohum) {
  const r = tohumlu(tohum), n = floor(4.5 * hz);
  return suz(gurultu(n, r), hz, 30, 700).map((v, i) => v * yumusak(0, 0.25, i / hz) * exp(-i / hz / 1.1));
}

// ---------- tarayıcıda çalan bölüm ----------
// dosyalar: SesDosyalari (ad → base64 mp3). Dönen nesnedeki her şey, dosyalar çözülmeden de çağrılabilir
function kur(ctx, dosyalar = {}) {
  const hz = ctx.sampleRate;
  const ana = ctx.createGain(), sinir = ctx.createDynamicsCompressor();
  ana.gain.value = 0;
  // üst üste binen sesler patlamasın
  sinir.threshold.value = -8; sinir.knee.value = 8; sinir.ratio.value = 10; sinir.attack.value = 0.005; sinir.release.value = 0.3;
  ana.connect(sinir).connect(ctx.destination);

  const tamponHz = (hiz, ...kanallar) => {
    const t = ctx.createBuffer(kanallar.length, kanallar[0].length, hiz);
    kanallar.forEach((v, i) => t.copyToChannel(v, i));
    return t;
  };
  const tamponYap = (...kanallar) => tamponHz(hz, ...kanallar), uret = (...kanallar) => tamponHz(URETIM_HZ, ...kanallar);

  let dinleyen = { x: 0, z: 0, sapma: 0 };
  const yerliler = new Set();      // yönü her karede yenilenen sesler
  function yonle(y, hemen) {
    const { pan, arka } = yon(dinleyen, y.yer), t = ctx.currentTime;
    // tam yana dayanınca öteki kulak bomboş kalır, rahatsız eder; arkadaki ses boğulur
    const deger = [[y.pan.pan, 0.88 * pan], [y.suzgec.frequency, 16000 * (1600 / 16000) ** arka]];
    for (const [p, v] of deger) hemen ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, 0.12);
  }
  // kaynağın çıkışı: yeri varsa o yandan, yoksa ortadan. yer nesnesi saklanır, oynarsa ses de onunla gider
  function cikis(dugum, yer, kaynak) {
    if (!yer) { dugum.connect(ana); return; }
    const y = { yer, pan: ctx.createStereoPanner(), suzgec: ctx.createBiquadFilter() };
    y.suzgec.type = 'lowpass';
    y.suzgec.Q.value = 0;
    dugum.connect(y.suzgec).connect(y.pan).connect(ana);
    yonle(y, true);
    yerliler.add(y);
    kaynak.addEventListener('ended', () => yerliler.delete(y));
  }

  // bir kez çalan ses
  function cal(tampon, { yer, guc = 1, hiz = 1, giris = 0, gecikme = 0, ara } = {}) {
    if (!tampon) return;
    const t = ctx.currentTime + gecikme, k = ctx.createBufferSource(), g = ctx.createGain();
    k.buffer = tampon;
    k.playbackRate.value = hiz;
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(guc, t + girisSuresi(giris));
    k.connect(g);
    if (ara) g.connect(ara);      // sesin yerini ara düğümün sahibi verir
    else cikis(g, yer, k);
    k.start(t);
  }
  // giris: sesin en yüksek haline çıkma süresi; uzun olunca ses yavaşça belirir
  function ton(frek, sure, guc, tip = 'sine', bitis = frek, gecikme = 0, giris = 0.08, yer = null) {
    const t = ctx.currentTime + gecikme, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tip;
    o.frequency.setValueAtTime(frek, t);
    o.frequency.exponentialRampToValueAtTime(bitis, t + sure);
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(guc, t + min(girisSuresi(giris), sure / 2));
    g.gain.exponentialRampToValueAtTime(0.0005, t + sure);
    g.gain.linearRampToValueAtTime(0, t + sure + 0.04);
    o.connect(g);
    cikis(g, yer, o);
    o.start(t);
    o.stop(t + sure + 0.05);
  }
  // süren ses: sessiz başlar, yüksekliğini guncelle verir. yavas: yeni yüksekliğe varma süresi
  function dongu(tampon, kazanc, yavas, yer = null) {
    const k = ctx.createBufferSource(), g = ctx.createGain();
    k.buffer = tampon;
    k.loop = true;
    g.gain.value = 0;
    k.connect(g);
    cikis(g, yer, k);
    k.start();
    return v => g.gain.setTargetAtTime(v * kazanc, ctx.currentTime, yavas);
  }

  // rüzgârın estiği yan: fırtınada kayığı sürükleyen rüzgârın geldiği yer, dinginken ağır ağır döner
  const esen = { dx: 0, dz: -1 }, alevYeri = { x: 0, z: 0 }, canavarYeri = { x: 0, z: 0 };
  const uh = URETIM_HZ, h = suz(gurultu(8 * uh, tohumlu(3)), uh, 60, 520), ince = suz(gurultu(6 * uh, tohumlu(4)), uh, 1500, 3600);
  const surenler = {
    ruzgar: dongu(uret(denkle(donguYap(h, uh, 1), uh)), 0.32, 0.9, esen),
    saz: dongu(uret(denkle(donguYap(ince, uh, 1), uh)), 0.45, 0.35),
    su: dongu(uret(suDongusu(uh, 11), suDongusu(uh, 12)), 0.42, 0.5),      // iki kulakta ayrı: çevreyi sarar
  };
  const cekis = [1, 2, 3, 4].map(n => uret(kurekGiris(uh, n))), damla = [5, 6, 7, 8].map(n => uret(kurekCikis(uh, n)));
  const dag = tamponYap(yanki(hz, 21), yanki(hz, 22));
  const tekler = {};

  // dosyalar tek kanala indirilir, düzeyleri eşitlenir
  const HAZIRLA = {
    ugultu: v => surenler.ugultu = dongu(tamponYap(denkle(suz(doyur(donguYap(duzle(v, hz), hz, 1.5), 14), hz, 35, 420), hz)), 1.7, 0.6, canavarYeri),
    yagmur: v => surenler.yagmur = dongu(tamponYap(denkle(donguYap(suz(v, hz, 260, 9000), hz, 1.5), hz)), 0.5, 1.2),
    // başındaki çakma sesi atılır, kalan çıtırtı uzatılır
    alev: v => surenler.alev = dongu(tamponYap(denkle(donguYap(uzat(suz(v.slice(floor(0.65 * hz), floor(2.75 * hz)), hz, 120, 9000), hz, 13, 0.9, 31), hz, 1), hz)), 0.6, 0.4, alevYeri),
    'fener-notasi': v => tekler.fener = tamponYap(denkle(v, hz)),
    'gok-gurultusu': v => tekler.gok = tamponYap(denkle(suz(doyur(denkle(v, hz), 12), hz, 30, 500), hz)),
    ruzgar: v => tekler.esinti = tamponYap(denkle(v, hz)),
  };
  const hazir = Promise.all(Object.entries(HAZIRLA).map(async ([ad, isle]) => {
    try {
      const ham = Uint8Array.from(atob(dosyalar[ad]), c => c.charCodeAt(0));
      const t = await ctx.decodeAudioData(ham.buffer), v = new Float32Array(t.length);
      for (let k = 0; k < t.numberOfChannels; k++) { const d = t.getChannelData(k); for (let i = 0; i < v.length; i++) v[i] += d[i] / t.numberOfChannels; }
      isle(v);
    } catch (e) { console.warn(`Ses açılamadı: ${ad}`, e); }      // oyun o ses olmadan sürer
  }));

  const r = tohumlu(77);
  let sesli = true, durgun = false, uyku = 0, esintiBekle = 3, an = 0, sira = 0;
  function anaAyar() {
    clearTimeout(uyku);
    ana.gain.setTargetAtTime(sesli && !durgun ? 0.9 : 0, ctx.currentTime, durgun || !sesli ? 0.08 : 0.35);
    // duraklatınca yolda olan gök gürültüsü de bekler
    if (durgun) uyku = setTimeout(() => ctx.suspend(), 500);
    else ctx.resume();
  }

  return {
    hazir, ton,
    ac(v) { sesli = v; anaAyar(); },
    duraklat(v) { durgun = v; anaAyar(); },
    // her karede. d: seviyeler'in istedikleri ve { dt, dinleyen }
    guncelle(d) {
      dinleyen = d.dinleyen;
      an += d.dt;
      const { ruzgar, firtina } = d.oyun, u = hypot(ruzgar.x, ruzgar.z), a = an * 0.05 + 0.6, k = 1 - exp(-d.dt * 0.8);
      esen.dx += ((u > 0.05 ? -ruzgar.x / u : 0.8 * sin(a)) - esen.dx) * k;
      esen.dz += ((u > 0.05 ? -ruzgar.z / u : 0.8 * cos(a)) - esen.dz) * k;
      canavarYeri.x = d.oyun.canavar.x; canavarYeri.z = d.oyun.canavar.z;
      if (d.alev) { alevYeri.x = d.alev.x; alevYeri.z = d.alev.z; }
      const s = seviyeler(d);
      for (const ad in surenler) surenler[ad](s[ad]);
      for (const y of yerliler) yonle(y);
      esintiBekle -= d.dt;
      if (esintiBekle > 0 || !tekler.esinti) return;
      const f = d.oynuyor ? firtina : 0;
      esintiBekle = (7 + 9 * r()) * (1 - f) + (1.6 + 2 * r()) * f;
      cal(tekler.esinti, { yer: esen, guc: (0.28 + 0.2 * r()) * (1 + 1.6 * f), hiz: 0.5 + 0.35 * r(), giris: 0.5 });
    },
    // pala suya girdi (girdi) ya da çıktı. guc: 0-1
    kurek(girdi, x, z, guc) {
      if (guc < 0.03) return;
      cal((girdi ? cekis : damla)[sira++ % 4], { yer: { x, z }, guc: (girdi ? 0.75 : 0.2) * guc, hiz: 0.88 + 0.24 * r(), giris: girdi ? 0.15 : 0 });
    },
    // fener yandı: sıcak nota yumuşakça açılır
    fener(yer) { cal(tekler.fener, { yer, guc: 1.7, giris: 0.35 }); },
    // uzak gök gürültüsü: üç katı üst üste kabarır, yankısı dağlardan döner. yer: { dx, dz } ya da { x, z }
    gok(yer, guc, gecikme) {
      if (!tekler.gok) return;
      const toplam = ctx.createGain();
      [[0.62, 0, 1], [0.5, 1.3, 0.8], [0.7, 2.9, 0.45]].forEach(([hiz, ek, pay]) => {
        cal(tekler.gok, { guc: 0.75 * guc * pay, hiz, gecikme: gecikme + ek, giris: 1.8, ara: toplam });
      });
      // yankı kaynak bitince de sürer; yön düğümleri gürültü sönene dek yenilensin diye sessiz bir kaynağa bağlıdır
      const sayac = ctx.createConstantSource();
      sayac.offset.value = 0;
      sayac.connect(toplam);
      const y = ctx.createConvolver();
      y.buffer = dag;
      cikis(toplam.connect(y), yer, sayac);
      sayac.start();
      sayac.stop(ctx.currentTime + gecikme + 13);
    },
  };
}

return { GIRIS, girisSuresi, UGULTU_UZAK, yon, seviyeler, kalp, denkle, duzle, donguYap, uzat, suDongusu, kurekGiris, kurekCikis, yanki, kur };
})();

if (typeof module !== 'undefined') module.exports = Ses;
