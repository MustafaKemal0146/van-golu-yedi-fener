/* Van Gölü: Yedi Fener — kodla üretilen yüzey dokuları: gürültü, ahşap damarı, yosun, pullar, ıslaklık
   Resim dosyası yoktur: renkler gölgelendiricide hesaplanan GLSL parçalarıdır, normal haritaları açılışta sayılardan
   üretilir. Yalnızca haritaDoku(THREE, …) THREE ister. */
'use strict';

const Doku = (() => {
// yumuşak gürültü, hücreli desen ve ekrandaki değişimden kabartma
const GUR = `
  float ckarma(vec3 k) { k = fract(k*vec3(0.1031, 0.1030, 0.0973)); k += dot(k, k.yxz + 33.33); return fract((k.x + k.y)*k.z); }
  float cgur(vec3 k) {
    vec3 i = floor(k), f = fract(k); f = f*f*(3.0 - 2.0*f);
    vec2 e = vec2(0.0, 1.0);
    return mix(mix(mix(ckarma(i), ckarma(i + e.yxx), f.x), mix(ckarma(i + e.xyx), ckarma(i + e.yyx), f.x), f.y),
               mix(mix(ckarma(i + e.xxy), ckarma(i + e.yxy), f.x), mix(ckarma(i + e.xyy), ckarma(i + e.yyy), f.x), f.y), f.z);
  }
  // cgur ve onun eğimi: x değer, yzw türevleri. Kabartma bundan çıkınca dFdx'in 2x2 blokları görünmez
  vec4 cgurEgim(vec3 k) {
    vec3 i = floor(k), f = fract(k), u = f*f*(3.0 - 2.0*f), du = 6.0*f*(1.0 - f);
    vec2 e = vec2(0.0, 1.0);
    float a = ckarma(i), b = ckarma(i + e.yxx), c = ckarma(i + e.xyx), d = ckarma(i + e.yyx),
      g = ckarma(i + e.xxy), h = ckarma(i + e.yxy), m = ckarma(i + e.xyy), n = ckarma(i + e.yyy);
    float x = b - a, y = c - a, z = g - a, xy = a - b - c + d, yz = a - c - g + m, zx = a - b - g + h, xyz = b + c - a - d + g - h - m + n;
    return vec4(a + x*u.x + y*u.y + z*u.z + xy*u.x*u.y + yz*u.y*u.z + zx*u.z*u.x + xyz*u.x*u.y*u.z,
      du*vec3(x + xy*u.y + zx*u.z + xyz*u.y*u.z, y + yz*u.z + xy*u.x + xyz*u.z*u.x, z + zx*u.x + yz*u.y + xyz*u.x*u.y));
  }
  // x: hücrenin ortasından uzaklık, y: komşu hücreye olan sınır (0 = tam sınırda)
  vec2 chucre(vec3 k) {
    vec3 i = floor(k - 0.5); float a = 9.0, b = 9.0;
    for (int n = 0; n < 8; n++) {
      vec3 h = i + vec3(float(n & 1), float((n >> 1) & 1), float(n >> 2));
      vec3 m = h + 0.5 + 0.55*(vec3(ckarma(h), ckarma(h + 17.0), ckarma(h + 41.0)) - 0.5);
      float u = distance(k, m);
      if (u < a) { b = a; a = u; } else b = min(b, u);
    }
    return vec2(a, b - a);
  }
  // normali yüksekliğin ekrandaki değişimine (sağa, yukarı) göre eğer; yer: görüş uzayındaki nokta
  vec3 cegim(vec3 n, vec3 yer, vec2 dh) {
    vec3 sx = dFdx(yer), sy = dFdy(yer), r1 = cross(sy, n), r2 = cross(n, sx);
    float det = dot(sx, r1);
    return normalize(abs(det)*n - sign(det)*(dh.x*r1 + dh.y*r2));
  }
  vec3 ckabart(vec3 n, vec3 yer, float yuks) { return cegim(n, yer, vec2(dFdx(yuks), dFdy(yuks))); }
  // normal haritasından okunan h ile eğer; uv haritanın yüzeydeki yeri, guc 0 düz bırakır
  vec3 charita(vec3 n, vec3 yer, vec2 uv, vec4 h, float guc) {
    vec3 sx = dFdx(yer), sy = dFdy(yer), r1 = cross(sy, n), r2 = cross(n, sx), m = h.xyz*2.0 - 1.0;
    vec2 ux = dFdx(uv), uy = dFdy(uv);
    vec3 a = r1*ux.x + r2*uy.x, b = r1*ux.y + r2*uy.y;
    float boy = max(dot(a, a), dot(b, b));
    if (boy <= 0.0) return n;
    return normalize((a*m.x + b*m.y)*guc*inversesqrt(boy) + n*m.z);
  }`;

// Ahşap. p: x damar boyunca, y enine, birimi metre; px: bir pikselin enine kapladığı yer, ondan ince ayrıntı söner.
// Çıktı x: ton (0 koyu damar, 1 açık), y: yükseklik.
const AHSAP = `
  vec2 ahsap(vec2 p, float px) {
    // budak: damar çevresinden dolanır
    vec2 kare = vec2(1.1, 0.34), h = floor(p/kare);
    float z = ckarma(vec3(h, 5.0)), var = step(0.45, z);
    vec2 b = p - (h + 0.5 + 0.4*(vec2(ckarma(vec3(h, 11.0)), ckarma(vec3(h, 23.0))) - 0.5))*kare;
    float cap = 0.014 + 0.016*fract(z*7.0), bu = length(b*vec2(0.5, 1.0))/cap;
    float y = p.y - var*b.y/(abs(b.y) + cap*0.4)*cap*1.5*exp(-b.x*b.x/(cap*cap*22.0))*exp(-abs(b.y)/(cap*2.2));
    y += 0.02*(cgur(vec3(p.x*1.6, p.y*4.0, 1.0)) - 0.5);
    // yıl halkaları: açık başlar, yavaşça koyulaşır; pikselden keskin geçiş olmaz
    float halka = y*20.0 + 3.2*cgur(vec3(p.x*0.55, y*6.0, 3.0)), f = fract(halka), gen = max(0.16, px*36.0);
    float cizgi = mix(0.5, smoothstep(0.0, gen, f)*(1.0 - smoothstep(0.35, 1.0, f)), 1.0 - smoothstep(0.009, 0.022, px));
    float serit = mix(0.5, cgur(vec3(p.x*1.4, y*42.0, 7.0)), 1.0 - smoothstep(0.012, 0.03, px));
    float lif = mix(0.5, cgur(vec3(p.x*7.0, y*170.0, 9.0)), 1.0 - smoothstep(0.0025, 0.007, px));
    float catlak = (1.0 - smoothstep(0.02, 0.02 + max(0.06, px*9.0), abs(cgur(vec3(p.x*1.1, y*20.0, 13.0)) - 0.5)))
      * smoothstep(0.58, 0.72, cgur(vec3(p.x*1.3, y*6.0, 17.0))) * (1.0 - smoothstep(0.008, 0.02, px));
    float budak = var*(1.0 - smoothstep(0.7, 1.15, bu)), ton = cizgi*0.42 + serit*0.38 + lif*0.2;
    ton = mix(ton, 0.12, budak)*(1.0 - 0.75*catlak);
    return vec2(ton, cizgi*0.35 + serit*0.4 + lif*0.25 - catlak - budak*0.3);
  }
  // xy: ton ve yükseklik, zw: yüksekliğin ekranda sağa ve yukarı değişimi. dFdx(yükseklik) ince damarda
  // ikişer piksellik kareler bıraktığı için komşu noktalar ayrıca hesaplanır
  vec4 ahsapEgim(vec2 p) {
    vec2 sag = dFdx(p), yuk = dFdy(p);
    float px = max(length(vec2(sag.y, yuk.y)), 1e-5);
    vec2 a = ahsap(p, px);
    return vec4(a, ahsap(p + sag, px).y - a.y, ahsap(p + yuk, px).y - a.y);
  }`;

// Yosun: suya yakın yerde, yukarı bakan yüzde ve derzlerde (0-1) tutunur
const YOSUN = `
  float yosunluk(vec3 yer, vec3 yon, float derz) {
    float n = cgur(yer*0.35 + 9.0)*0.45 + cgur(yer*1.4)*0.33 + cgur(yer*5.0)*0.22;
    return smoothstep(0.66, 0.8, n + 0.2*max(yon.y, 0.0) + 0.2*derz + 0.2*(1.0 - smoothstep(0.6, 6.0, yer.y)));
  }
  vec3 yosunRengi(vec3 yer) { return mix(vec3(0.012, 0.026, 0.008), vec3(0.075, 0.125, 0.03), smoothstep(0.25, 0.8, cgur(yer*2.3)*0.35 + cgur(yer*11.0)*0.35 + cgur(yer*27.0)*0.3)); }`;

// Üst üste binen pullar. k.x: sıra (kuyruğa doğru artar), k.y: çevredeki pul; çevrede tam sayıda (adet) pul vardır.
// Öndeki sıranın yuvarlak ucu arkadakinin üstünü örter. Çıktı x: yükseklik, y: gölge (0 = üstteki pulun dibi), z: pula özgü sayı
const PULLAR = `
  vec3 pullar(vec2 k, float adet) {
    float s = floor(k.x), t = k.x - s;
    float c = k.y + 0.5*mod(s - 1.0, 2.0), x = 2.0*(fract(c) - 0.5);
    float uc = 0.92*(1.0 - pow(abs(x), 2.3)), sira = s - 1.0, yuk, golge = 1.0;
    if (t < uc) {
      yuk = (1.0 + t)/(1.0 + uc)*smoothstep(0.0, 0.2, uc - t);
    } else {
      golge = smoothstep(0.0, 0.34, t - uc);
      sira = s; c = k.y + 0.5*mod(s, 2.0); x = 2.0*(fract(c) - 0.5);
      yuk = t/(1.0 + 0.92*(1.0 - pow(abs(x), 2.3)));
    }
    yuk += 0.22*(1.0 - smoothstep(0.0, 0.3, abs(x)))*yuk;   // ortadaki sırt çizgisi
    return vec3(yuk, golge, ckarma(vec3(sira, mod(floor(c), adet), 3.0)));
  }`;

// Yelken ve yüzgeç zarı. w: kılçık sırası (tam sayılar kılçığın üstü), h: dipte 0, uçta 1.
const ZAR = `
  // artı: zar duruyor, eksi: yırtılıp gitmiş. Yalnız uç yırtılır (h > 0.7); kılçıklar sağlamdır.
  // Bir pikselden ince ayrıntı söner ki kenar uzaktan tırtık tırtık olmasın.
  float yirtik(float w, float h) {
    float k = floor(w), u = w - k, a = min(u, 1.0 - u), px = fwidth(w);
    vec2 z = vec2(ckarma(vec3(k, 3.0, 1.0)), ckarma(vec3(k, 7.0, 2.0)));
    float d = 0.97 - 0.09*cgur(vec3(w*3.0, 1.0, 9.0)) - 0.09*cgur(vec3(w*8.0, 4.0, 9.0))*(1.0 - smoothstep(0.03, 0.10, px)) - h;
    // bazı gözlerde uçtan içeri giren, dibi yuvarlak kısa yarık
    float derin = 0.30*smoothstep(0.2, 0.8, z.x), t = (u - 0.32 - 0.36*z.y - 0.12*(h - 0.9))/0.085;
    d -= derin*exp(-t*t);
    return max(d, (0.09 - a)*1.5);
  }
  // 0-1: kılçıktan uca doğru çatallanan damarlar ve aralarındaki ince ağ; seçilemeyecek kadar uzakta söner
  float zarDamari(float w, float h, vec3 yer) {
    float a = abs(fract(w + 0.5) - 0.5), kay = 0.30*(cgur(yer*3.1) - 0.5), px = fwidth(h) + fwidth(w);
    float q = h*4.0 - a*4.2 + kay*2.6 + 0.5*mod(floor(w), 2.0), g = abs(fract(q) - 0.5);
    float kalin = 0.095 - 0.13*a, kol = 1.0 - smoothstep(kalin*0.4, kalin + px*2.0, g);
    float ag = 1.0 - smoothstep(0.02, 0.13, chucre(yer*vec3(7.0, 8.5, 7.0) + kay).y);
    return max(kol*(1.0 - 0.6*smoothstep(0.02, 0.08, px))*(1.0 - smoothstep(0.10, 0.25, px)), 0.6*ag*(1.0 - smoothstep(0.03, 0.10, px)));
  }`;

// ---------- normal haritaları ----------
// Her biri { en, boy, veri }: kenarları birbirini tutan RGBA; rgb normal, a yükseklik (0 çukur, 1 tepe).
const { floor, abs, min, max } = Math;
const mod = (a, n) => ((a % n) + n) % n;
const basamak = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const karma = (x, y, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// u ve v'de 1'de başa saran gürültü; nu, nv: tekrarlanan karedeki tam sayı göz sayısı
function gur2(u, v, nu, nv, k) {
  const x = u * nu, y = v * nv, i = floor(x), j = floor(y), a = basamak(0, 1, x - i), b = basamak(0, 1, y - j);
  const d = (p, q) => karma(mod(i + p, nu), mod(j + q, nv), k);
  return (d(0, 0) * (1 - a) + d(1, 0) * a) * (1 - b) + (d(0, 1) * (1 - a) + d(1, 1) * a) * b;
}
// gucX, gucY: komşu iki nokta arasındaki yükseklik farkını eğime çevirir
function normalHarita(yuk, en, boy, gucX, gucY) {
  const veri = new Uint8Array(en * boy * 4);
  let alt = Infinity, ust = -Infinity;
  for (const h of yuk) { alt = min(alt, h); ust = max(ust, h); }
  for (let y = 0, n = 0; y < boy; y++) for (let x = 0; x < en; x++, n += 4) {
    const s = y * en;
    const dx = (yuk[s + (x + 1) % en] - yuk[s + (x + en - 1) % en]) * 0.5 * gucX;
    const dy = (yuk[(y + 1) % boy * en + x] - yuk[(y + boy - 1) % boy * en + x]) * 0.5 * gucY;
    const u = 127.5 / Math.hypot(dx, dy, 1);
    veri[n] = Math.round(127.5 - dx * u); veri[n + 1] = Math.round(127.5 - dy * u); veri[n + 2] = Math.round(127.5 + u);
    veri[n + 3] = Math.round((yuk[s + x] - alt) / (ust - alt || 1) * 255);
  }
  return { en, boy, veri };
}
function yukseklikler(en, boy, f) {
  const yuk = new Float32Array(en * boy);
  for (let y = 0; y < boy; y++) for (let x = 0; x < en; x++) yuk[y * en + x] = f((x + 0.5) / en, (y + 0.5) / boy);
  return yuk;
}
// Pullar: u iki sıra, v bir pul. Biçimi PULLAR'daki GLSL ile aynı kalmalı; üstüne pulun ince yivleri eklenir.
function pulHarita() {
  const en = 512, boy = 256;
  return normalHarita(yukseklikler(en, boy, (u, v) => {
    const s = floor(u * 2), t = u * 2 - s;
    let c = v + 0.5 * mod(s - 1, 2), x = 2 * (mod(c, 1) - 0.5), yuk, ic;
    const uc = 0.92 * (1 - abs(x) ** 2.3);
    if (t < uc) { yuk = (1 + t) / (1 + uc) * basamak(0, 0.2, uc - t); ic = (1 + t) / (1 + uc); }
    else { c = v + 0.5 * mod(s, 2); x = 2 * (mod(c, 1) - 0.5); ic = yuk = t / (1 + 0.92 * (1 - abs(x) ** 2.3)); }
    yuk += 0.22 * (1 - basamak(0, 0.3, abs(x))) * yuk;
    // uçtan dibe açılan yivler ve büyüme halkaları
    return yuk + (0.05 * Math.sin(x * (15 - 5 * ic)) + 0.025 * Math.sin(ic * 46)) * basamak(0.15, 0.5, ic) * (1 - basamak(0.86, 0.97, ic))
      + 0.07 * gur2(u, v, 24, 12, 3);
  }), en, boy, 66, 52);
}
// Eskimiş tahta: u damar boyunca AHSAP_BOY[0], v enine AHSAP_BOY[1] metre
const AHSAP_BOY = [2, 0.5];
function ahsapHarita() {
  const en = 1024, boy = 512;
  return normalHarita(yukseklikler(en, boy, (u, v) => {
    const y = v + 0.035 * gur2(u, v, 4, 3, 1);
    const sirt = gur2(u, y, 4, 22, 2), damar = gur2(u, y, 9, 90, 4);          // yumuşak ağaç aşınmış, damar kabarık kalmış
    const keser = gur2(u, v, 22, 5, 5);                                       // keser izleri
    const catlak = (1 - basamak(0.012, 0.07, abs(gur2(u, y, 4, 13, 6) - 0.5))) * basamak(0.5, 0.66, gur2(u, v, 5, 6, 7));
    return 0.012 * sirt + 0.0026 * damar + 0.012 * keser - 0.011 * catlak;   // metre; gece ışığında seçilsin diye abartılı
  }), en, boy, en / AHSAP_BOY[0], boy / AHSAP_BOY[1]);
}
// Taş örgü: gri tonlu yükseklik (0-255, resim gibi üst satır önce) → kenarları yuvarlanmış, yüzü keski izli taşlar
function tasHarita(gri, en, boy) {
  let a = Float32Array.from({ length: en * boy }, (_, i) => gri[(boy - 1 - floor(i / en)) * en + i % en] / 255);
  const kaba = a;
  for (let tur = 0; tur < 3; tur++) {
    const b = new Float32Array(a.length);
    for (let y = 0; y < boy; y++) for (let x = 0; x < en; x++) {
      let t = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) t += a[(y + j + boy) % boy * en + (x + i + en) % en];
      b[y * en + x] = t / 9;
    }
    a = b;
  }
  const p = yukseklikler(en, boy, (u, v) => 0.17 * gur2(u, v, 40, 40, 11) + 0.11 * gur2(u, v, 97, 97, 12) + 0.05 * gur2(u, v, 210, 210, 13));
  for (let i = 0; i < a.length; i++) a[i] = 0.75 * a[i] + 0.1 * kaba[i] + p[i] * basamak(0.1, 0.5, a[i]);
  return normalHarita(a, en, boy, 9, 9);
}
// Suyun küçük dalgacıkları: kenarları birbirine bağlanan eğim haritası. Tepeler sivri, çukurlar yayvandır; yönler dağınık,
// ki döşeme de çizgi de belli olmasın. rg eğimdir: 0-255 → -DALGACIK_EGIM…DALGACIK_EGIM; uzakta küçük dokular kendiliğinden durulur.
const DALGACIK_EGIM = 3;
function dalgacikHarita(n = 256) {
  let t = 77;
  const r = () => (t = t * 16807 % 2147483647) / 2147483647, TAU = 2 * Math.PI, dalga = [];
  for (let i = 0; i < 34; i++) {
    const k = 3 + 27 * (i / 33) ** 1.6, a = r() * TAU, kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k);
    dalga.push([kx, ky, 1 / Math.hypot(kx, ky) ** 1.15, r() * TAU, floor(r() * 3) - 1, floor(r() * 3) - 1, r() * TAU]);
  }
  const gx = new Float32Array(n * n), gy = new Float32Array(n * n);
  for (const [kx, ky, guc, faz, ex, ey, faz2] of dalga) for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const u = x / n * TAU, v = y / n * TAU, c = ex * u + ey * v + faz2;
    // her dalga başka bir yavaş dalgayla kıvrılır; exp(sin) tepeyi sivriltir
    const q = kx * u + ky * v + faz + 1.3 * Math.sin(c), e = guc * Math.exp(1.5 * (Math.sin(q) - 1)) * Math.cos(q), k = 1.3 * Math.cos(c);
    gx[i] += e * (kx + ex * k); gy[i] += e * (ky + ey * k);
  }
  let kare = 0;
  for (let i = 0; i < gx.length; i++) kare += gx[i] * gx[i] + gy[i] * gy[i];
  const olcek = 1 / Math.sqrt(kare / gx.length), veri = new Uint8Array(n * n * 4);      // ortalama eğim büyüklüğü 1
  for (let i = 0; i < gx.length; i++) {
    [gx, gy].forEach((g, j) => { veri[i * 4 + j] = Math.round(127.5 + 127.5 * max(-1, min(1, g[i] * olcek / DALGACIK_EGIM))); });
    veri[i * 4 + 3] = 255;
  }
  return { en: n, boy: n, veri };
}
function haritaDoku(T, { en, boy, veri }) {
  const d = new T.DataTexture(veri, en, boy);
  Object.assign(d, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true, anisotropy: 8, needsUpdate: true });
  return d;
}

// Standart malzemenin parça gölgelendiricisine doku ekler.
// bas: bildirimler, renk: diffuseColor'ı ve `islak`ı (0-1) değiştirir, kabart: yükseklik ifadesi
// ya da egim: onun ekrandaki değişimi (vec2), harita: charita'nın (uv, okunan değer, güç) değişkenleri, ek: ışıma, parlak: ıslak yerin pürüzü.
// `cila` (1) azaltılırsa ıslak yer koyulaşır ama parlamaz.
// Islak yer koyulaşır, parlar ve kenarında gökyüzünü yansıtır.
function giydir(p, { bas = '', renk = '', kabart = '', egim = '', harita = '', ek = '', parlak = 0.27 }) {
  p.fragmentShader = p.fragmentShader
    .replace('#include <common>', `#include <common>
      ${GUR}${AHSAP}${YOSUN}${bas}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float islak = 0.0, cila = 1.0;
      ${renk}
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.36, 0.40, 0.43), islak);`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, ${parlak.toFixed(2)}, islak*cila);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 duzNormal = normal;
      ${kabart ? `normal = ckabart(normal, -vViewPosition, ${kabart});` : ''}
      ${harita ? `normal = charita(normal, -vViewPosition, ${harita});` : ''}
      ${egim ? `normal = cegim(normal, -vViewPosition, ${egim});` : ''}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      ${ek}
      totalEmissiveRadiance += vec3(0.03, 0.05, 0.085)*islak*cila*pow(1.0 - clamp(dot(duzNormal, normalize(vViewPosition)), 0.0, 1.0), 3.0);`);
}

return { DALGACIK_EGIM, dalgacikHarita, GUR, AHSAP, YOSUN, PULLAR, ZAR, AHSAP_BOY, normalHarita, pulHarita, ahsapHarita, tasHarita, haritaDoku, giydir };
})();

if (typeof module !== 'undefined') module.exports = Doku;
