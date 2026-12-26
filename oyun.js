/* Van Gölü: Yedi Fener */
'use strict';

const $ = id => document.getElementById(id);
// oyunun kuralları kurallar.js'de, canavarın biçimi canavar.js'de, kayığınki kayik.js'de, yüzey dokuları doku.js'de,
// alevin, gözün, boynun ve damlaların hareketi nefes.js'de,
// kıyı ve göldeki yapılar cevre.js'de, dağlar ve gök ufuk.js'de, suyun aynası yansima.js'de, sis sis.js'de,
// yağmur, şimşek ve göğe uzanan ışıklar firtina.js'de, oyunun kamerası kamera.js'de, ekrandaki yazılar arayuz.js'de, sesler ses.js'de,
// ayın ve kayıktaki fenerin gölgeleri golge.js'de, grafik kademeleri grafik.js'de; burada yalnızca çizim, tuşlar ve ekran var
const { ISKELE_UCU, YAKALAMA, ENGELLER, KALE_DUVARI, ISKELE_ISIGI, VEDA_YERI, VEDA, clamp, fark } = Kurallar;

// ?vitrin=1 | oyun | iskele | yakin | dip | kayik | koy | kale | fener | saz | yelken | yol | sutun | girdap | sonuk | ortulu | yem | sazlik | kemer | avlu | firtina | simsek | isiklar | veda | menu | acilis | gosterge | bitis → kamera sabit; su, sis ve canavar hareketli
// ?t=5 → vitrinin 5. saniyesinde donmuş kare (vitrin yazılmazsa 1 sayılır)
const ADRES = new URLSearchParams(location.search);
const AN = (() => {
  const yazi = (ADRES.get('t') || '').trim().replace(',', '.');
  const n = Number(yazi);
  return yazi && Number.isFinite(n) && n >= 0 ? n : null;
})();
const VITRIN = ADRES.get('vitrin') || (AN !== null ? '1' : null);
if (VITRIN) {
  document.body.dataset.ekran = 'vitrin';     // açılıştaki yavaş belirme kareyi değiştirmesin
  // su altındaki bulanık kümeler her açılışta aynı yere gelsin
  let tohum = 7;
  Math.random = () => (tohum = (tohum * 16807) % 2147483647) / 2147483647;
}

// ---------- sahne ----------
const renderer = new THREE.WebGLRenderer({ antialias: false });   // kenarları sis.js'deki çok örnekli hedef yumuşatır
let grafik = Grafik.oku(ADRES.get('grafik'), () => VITRIN ? null : localStorage);
function boyutlandir() {
  renderer.setPixelRatio(Grafik.oran(grafik, innerWidth, innerHeight, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight);
}
boyutlandir();
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const SIS = new THREE.Color(0x0b1a30);
scene.background = SIS;
scene.fog = new THREE.Fog(SIS, 90, 640);
scene.fog.color = SIS;    // Fog rengi kopyalar; aynı nesne olsun ki dipte birlikte değişsin

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.2, 1300);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  boyutlandir();
});

const GOK_ISIK = 1.15, AY_ISIK = 1.1;
const gokIsigi = new THREE.HemisphereLight(0x5d8bb0, 0x0c2228, GOK_ISIK);
scene.add(gokIsigi);
const ayIsigi = new THREE.DirectionalLight(0x9fbcff, AY_ISIK);
const AY_YONU = new THREE.Vector3(-0.35, 0.32, -0.88).normalize();
scene.add(ayIsigi);

const mat = (renk, ek) => new THREE.MeshStandardMaterial({ color: renk, roughness: 0.9, flatShading: true, ...ek });
function kutu(w, h, d, m, x, y, z, ust) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  (ust || scene).add(o);
  return o;
}

// yumuşak ışık halesi dokusu
const haleDoku = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
function hale(renk, boyut, opaklik = 1, sis = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: haleDoku, color: renk, opacity: opaklik, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: sis,
  }));
  s.scale.setScalar(boyut);
  return s;
}

// ---------- su ----------
const DALGA = [ // yön x, yön z, sıklık, yükseklik, hız
  [1.0, 0.3, 0.16, 0.22, 1.1],
  [-0.4, 1.0, 0.27, 0.13, 1.5],
  [0.7, -0.7, 0.55, 0.05, 2.3],
];
const uKabar = { value: 1 };      // dalganın boyu: fırtınada artar, ışıklar yükselince azalır
function dalgaY(x, z, t) {
  let y = 0;
  for (const [dx, dz, f, a, h] of DALGA) y += Math.sin((x * dx + z * dz) * f + t * h) * a;
  return y * uKabar.value;
}
const dalgaGLSL = DALGA.map(([dx, dz, f, a, h]) => {
  const s = v => v.toFixed(3);
  return `{ float q = (p.x*(${s(dx)}) + p.y*(${s(dz)}))*${s(f)} + uT*${s(h)};
    y += uKabar*sin(q)*${s(a)}; g += uKabar*cos(q)*${s(a * f)}*vec2(${s(dx)}, ${s(dz)}); }`;
}).join('\n');

const BOGUM = 12;         // canavarın sudaki gölgesini çizen noktalar
const GIRIS_N = 6;        // gövdenin suyu deldiği yerler
const PALA_N = 2;         // kürek palalarının suya girdiği yerler
const HALKA_N = 14;       // suya vuran kürek ve damlaların açılan halkaları
const GIRDAP_N = 2;       // dalan canavarın ardında dönen su
const HALKA_SURE = 3.2;
const ENGEL_N = 9;        // köpüğü çizilen en yakın kaya ve taş ayaklar
const IZ_N = 32;          // izdeki nokta sayısı
const IZ_ARA = 1.8;       // noktalar arası mesafe
const izNoktalari = () => Array.from({ length: IZ_N }, () => new THREE.Vector4()); // x, z, doğum anı, güç
// en yakın iz parçasına göre köpük miktarı ve dalga eğimi
const izGLSL = ad => `if (kutuda(p, ${ad}Kutu)) {
  float enYakin = 1e9, yas = 0.0, guc = 0.0; vec2 yan = vec2(0.0);
  for (int i = 0; i < ${IZ_N - 1}; i++) {
    vec4 a = ${ad}[i], b = ${ad}[i+1];
    if (uT - a.z > 4.5) break;      // noktalar yeniden eskiye dizilidir
    if (a.w + b.w <= 0.0) continue;
    vec2 ab = b.xy - a.xy;
    float h = clamp(dot(p - a.xy, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
    vec2 f = p - a.xy - ab*h;
    float u = length(f);
    if (u < enYakin) { enYakin = u; yan = f; yas = uT - mix(a.z, b.z, h); guc = mix(a.w, b.w, h); }
  }
  float sonme = guc * clamp(1.0 - yas/4.5, 0.0, 1.0);
  if (sonme > 0.0) {
    float acilma = 0.9 + yas*1.9, kalin = 0.28 + yas*0.22;
    float x = (enYakin - acilma + (puruz - 0.5)*0.7) / kalin;
    float kol = exp(-x*x);
    float orta = exp(-pow(enYakin / (0.7 + yas*0.45), 2.0)) * exp(-yas*0.8);
    kopuk = max(kopuk, sonme * (orta*smoothstep(0.3, 0.82, puruz)*0.85 + kol*smoothstep(0.3, 0.85, puruz)*0.5));
    g += (yan / max(enYakin, 0.001)) * sonme * (-x*kol*0.42 + orta*(puruz - 0.5)*0.5);
  }
}`;
// kurallardaki aciklik(x, z), 128x128 doku olarak: açık suda dalgacık kabarır, sazlıkta ve kıyıda su durulur
function acikDoku() {
  const N = 128, d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++)
    d.fill(Math.round(255 * Kurallar.aciklik(((i + 0.5) / N - 0.5) * 340, ((j + 0.5) / N - 0.5) * 340)), (j * N + i) * 4, (j * N + i) * 4 + 4);
  const t = new THREE.DataTexture(d, N, N);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const suU = {
  ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),   // gölge haritaları buradan gelir
  uT: { value: 0 },
  uKabar,
  uBulut: { value: 0 },              // fırtına 1, ışıklar göğe yükselince eksi: gök açılır
  uAy: { value: AY_YONU },
  uSis: { value: SIS },
  uAciklik: { value: acikDoku() },   // gölün neresi açık su: 340 birimlik kare
  uIsik: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) },   // x, z, güç, yükseklik; 0-6 fenerler, 7 kayık, 8 iskele, 9 suya bırakılan ışık
  uCanavar: { value: Array.from({ length: BOGUM }, () => new THREE.Vector3()) }, // x, z, yarıçap
  uEngel: { value: Array.from({ length: ENGEL_N }, () => new THREE.Vector3()) },   // kameraya en yakın kayalar ve taş ayaklar: x, z, yarıçap
  uDalgacik: { value: Doku.haritaDoku(THREE, Doku.dalgacikHarita()) },
  // izlerin ve canavarın gölgesinin sudaki sınırları (en az x, z, en çok x, z): dışında kalan noktalar o döngülere girmez
  uIzKutu: { value: new THREE.Vector4() }, uIzCKutu: { value: new THREE.Vector4() }, uCanavarKutu: { value: new THREE.Vector4() },
  uGolge: { value: 1 },              // canavar derine indikçe gölgesi silinir
  uKenar: { value: 1 },              // gölgenin soluk kenarı; canavar yüzeye çıkınca söner
  uGiris: { value: Array.from({ length: GIRIS_N }, () => new THREE.Vector4()) }, // x, z, yarıçap, güç
  uPala: { value: Array.from({ length: PALA_N }, () => new THREE.Vector4()) },   // x, z, yarıçap, güç
  uHalka: { value: Array.from({ length: HALKA_N }, () => new THREE.Vector4()) },     // x, z, doğum anı, güç
  uGirdap: { value: Array.from({ length: GIRDAP_N }, () => new THREE.Vector4()) },   // x, z, doğum anı, güç
  uYama: { value: 0 },               // 0 asıl su, i+1 girdap yaması
  uTekne: { value: new THREE.Matrix4() },   // dünyadan kayığın eksenine
  uDolu: { value: 0 },               // batarken kayığın suyla dolması
  uIz: { value: izNoktalari() },     // kayığın izi
  uIzC: { value: izNoktalari() },    // canavarın izi
  uYansima: { value: null },         // aynadaki sahne (yansima.js)
  uAyna: { value: null },            // dünyadan yansıma dokusuna
};
// ortası sık; 300 birimden sonrası seyrekleşip dağların eteğine uzanır
const suAgi = new THREE.PlaneGeometry(700, 700, 280, 280).rotateX(-Math.PI / 2);
{
  const p = suAgi.attributes.position, ac = v => Math.sign(v) * (Math.abs(v) + Math.max(0, Math.abs(v) - 300) ** 2 * 0.14);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ac(p.getX(i)), 0, ac(p.getZ(i)));
}
const su = new THREE.Mesh(
  suAgi,
  new THREE.ShaderMaterial({
    uniforms: suU,
    defines: { SU_KALITE: 2 },
    lights: true,
    side: THREE.DoubleSide,
    transparent: true,
    premultipliedAlpha: true,     // sığ yerde dip görünürken yüzeydeki yansıma sönmesin
    vertexShader: `
      uniform float uT, uKabar; uniform vec4 uGirdap[${GIRDAP_N}]; varying vec3 vW;
      ${Nefes.CUKUR_GLSL}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vec2 p = w.xz; float y = 0.0; vec2 g = vec2(0.0);
        ${dalgaGLSL}
        for (int i = 0; i < ${GIRDAP_N}; i++) y -= uGirdap[i].w*cukur(distance(p, uGirdap[i].xy), uT - uGirdap[i].z).x;
        w.y += y; vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform float uT, uKabar, uBulut, uGolge, uKenar; uniform vec3 uAy, uSis;
      uniform vec4 uIsik[10]; uniform vec3 uCanavar[${BOGUM}];
      uniform vec4 uGiris[${GIRIS_N}]; uniform vec4 uPala[${PALA_N}]; uniform mat4 uTekne; uniform float uDolu;
      uniform vec4 uHalka[${HALKA_N}]; uniform vec4 uGirdap[${GIRDAP_N}]; uniform float uYama;
      ${Nefes.CUKUR_GLSL}
      uniform vec3 uEngel[${ENGEL_N}]; uniform sampler2D uDalgacik, uAciklik;
      uniform vec4 uIzKutu, uIzCKutu, uCanavarKutu;
      bool kutuda(vec2 p, vec4 k) { return all(greaterThan(p, k.xy)) && all(lessThan(p, k.zw)); }
      vec2 dalgacik(vec2 k) { return (texture2D(uDalgacik, k).rg - 0.5)*${(2 * Doku.DALGACIK_EGIM).toFixed(1)}; }
      uniform sampler2D uYansima; uniform mat4 uAyna;
      uniform vec4 uIz[${IZ_N}]; uniform vec4 uIzC[${IZ_N}];
      varying vec3 vW;
      ${Kayik.GLSL}
      ${Golge.GLSL}
      ${Cevre.SIG_GLSL}
      float karma(vec2 k) { return fract(sin(dot(k, vec2(127.1, 311.7))) * 43758.5453); }
      float gurultu(vec2 k) {
        vec2 i = floor(k), f = fract(k); f = f*f*(3.0 - 2.0*f);
        return mix(mix(karma(i), karma(i + vec2(1.0, 0.0)), f.x),
                   mix(karma(i + vec2(0.0, 1.0)), karma(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      ${Firtina.HALKA_GLSL}
      // eğimi verilen su parçasının yansıttığı yer
      vec3 aynada(vec2 egim, vec3 v, float uzak) {
        vec3 r = reflect(-v, normalize(vec3(-egim.x, 1.0, -egim.y)));
        r.y = abs(r.y) + 0.002;
        // yansıyan şeyin uzaklığı bilinmez; durgun suda önemi yoktur, dalgada kaymanın miktarını belirler
        vec4 k = uAyna * vec4(vec3(vW.x, 0.0, vW.z) + r*(uzak*0.9 + 5.0), 1.0);
        return texture2D(uYansima, k.xy / k.w, 1.2 * (1.0 - smoothstep(8.0, 45.0, uzak))).rgb;   // yakında hafif bulanık: yıldızlar noktalanmasın
      }
      // l yönündeki ışığı göze yansıtacak eğime ne kadar yakın; dar açıda kendiliğinden göze uzanan bir yol olur
      float parilti(vec3 l, vec3 v, vec2 egim, float yayik) {
        vec3 h = normalize(v + l);
        vec2 f = h.xz/h.y + egim;
        return exp(-dot(f, f)/yayik);
      }
      // yanıp sönen küçük ışık taneleri; uzaklaştıkça irileşir ki karıncalanmasın
      float taneler(vec2 p, float uzak) {
        float kat = log2(max(uzak, 12.0)/12.0), t = 0.0;
        for (int i = 0; i < 2; i++) {
          float k = floor(kat) + float(i);
          vec2 q = p/(0.13*exp2(k)) + k*17.0;
          q += 0.8*vec2(gurultu(q*0.7), gurultu(q*0.7 + 31.0));      // ızgara belli olmasın
          float r = karma(floor(q)), r2 = karma(floor(q) + 57.0);
          vec2 yer = fract(q) - 0.3 - 0.4*vec2(r, r2);
          float tane = step(0.45, r2)*(1.0 - smoothstep(0.02, 0.1 + 0.2*r2, length(yer)))*pow(0.5 + 0.5*sin(uT*(1.5 + 2.5*r) + r*40.0), 10.0);
          t += tane*(i == 0 ? 1.0 - fract(kat) : fract(kat));
        }
        return t;
      }
      void main() {
        if (tekneninIcinde((uTekne * vec4(vW, 1.0)).xyz, uDolu)) discard;   // kayığın içi kuru
        vec2 p = vW.xz; float y = 0.0; vec2 g = vec2(0.0);
        // girdabın üstünü sık ağlı yama çizer; asıl su ve sonraki yama orayı boş bırakır
        for (int i = 0; i < ${GIRDAP_N}; i++) {
          float yas = uT - uGirdap[i].z;
          if ((uYama < 0.5 || float(i) < uYama - 1.5) && uGirdap[i].w > 0.0 && yas >= 0.0 && yas <= ${Nefes.GIRDAP_SURE.toFixed(1)}
            && distance(p, uGirdap[i].xy) < ${(Nefes.GIRDAP_R - 0.06).toFixed(2)}) discard;
        }
        ${dalgaGLSL}
        // küçük kırışıklar
        float uzak = length(cameraPosition - vW);
        float ince = 1.0 - smoothstep(30.0, 160.0, uzak);
        // birbirine çapraz kayan üç katman; döşemeleri farklı döner, tekrar belli olmaz
        vec2 kir = dalgacik(p/13.0 + uT*vec2(0.021, 0.034));
        vec2 k2 = dalgacik(mat2(0.80, 0.60, -0.60, 0.80)*p/5.3 + uT*vec2(-0.052, 0.040));
        vec2 k3 = dalgacik(mat2(0.28, -0.96, 0.96, 0.28)*p/2.3 + uT*vec2(0.095, 0.062));
        // rüzgâr suyu yer yer yalar: kimi yer kırışık, kimi yer durgun
        float esinti = 0.55 + 0.9*gurultu(p*0.075 + uT*0.05);
        kir = kir*0.085 + mat2(0.80, -0.60, 0.60, 0.80)*k2*0.120 + mat2(0.28, 0.96, -0.96, 0.28)*k3*0.115;
        float acikSu = texture2D(uAciklik, p/340.0 + 0.5).r;
        g += mix(0.35, 1.0, ince)*esinti*kir*mix(0.72, 1.45, acikSu)*(1.0 + 0.35*uBulut);
        float kopuk = 0.0;
        float puruz = gurultu(p*2.6 + uT*0.25)*0.45 + gurultu(p*6.5 - uT*0.4)*0.35 + gurultu(p*15.0 + uT*0.6)*0.2;
        // açık suda rüzgârın kopardığı kısa köpük çizgileri
        if (acikSu > 0.0) {
          vec2 rz = mat2(0.94, 0.34, -0.34, 0.94)*p;
          float serit = gurultu(rz*vec2(0.34, 1.25) + uT*vec2(0.10, 0.42)), oba = gurultu(p*0.11 - uT*0.06);
          kopuk = acikSu*smoothstep(0.74, 0.92, serit)*smoothstep(0.45, 0.75, oba)*smoothstep(0.38, 0.72, puruz)*0.55*(1.0 - smoothstep(60.0, 130.0, uzak));
        }
        // yağmurun halkaları: yakında tek tek seçilir, uzakta söner
        float yagmur = max(uBulut, 0.0)*(1.0 - smoothstep(16.0, 55.0, uzak));
        if (yagmur > 0.0) {
          vec3 h = yagmurHalka(p, max(uBulut, 0.0)*0.85);
          g += h.xy*1.5*yagmur;
          kopuk = max(kopuk, h.z*0.8*yagmur);
        }
        ${izGLSL('uIz')}
        ${izGLSL('uIzC')}
        // canavarın suyu deldiği yerde köpük halkası ve açılan dalgacıklar
        for (int i = 0; i < ${GIRIS_N}; i++) {
          vec4 h = uGiris[i];
          if (h.w <= 0.0) continue;
          vec2 f = p - h.xy;
          float u = length(f), disari = u - h.z;
          if (disari > 9.0) continue;
          float halka = exp(-pow((disari - 0.15 - puruz*0.35) / 0.42, 2.0));
          kopuk = max(kopuk, h.w * halka * smoothstep(0.28, 0.75, puruz) * 0.9);
          g += f / max(u, 0.001) * h.w * cos(u*2.6 - uT*3.2) * 0.16 * exp(-max(disari, 0.0)*0.45);
        }
        // kaya ve taş ayakların dibinde ince, kıpırdayan köpük
        for (int i = 0; i < ${ENGEL_N}; i++) {
          vec3 h = uEngel[i];
          vec2 f = p - h.xy;
          float u = length(f), disari = u - h.z;
          if (disari > 5.0) continue;
          float nefes = 0.25 + 0.16*sin(uT*1.1 + h.x);
          kopuk = max(kopuk, exp(-pow((disari - nefes) / 0.42, 2.0)) * smoothstep(0.42, 0.8, puruz) * 0.6 * (1.0 - smoothstep(45.0, 65.0, uzak)));
          g += f / max(u, 0.001) * cos(u*3.1 - uT*2.0) * 0.06 * exp(-max(disari, 0.0)*0.8);
        }
        // palanın girdiği yerde küçük köpük ve halkalar
        for (int i = 0; i < ${PALA_N}; i++) {
          vec4 h = uPala[i];
          vec2 f = p - h.xy;
          float u = length(f);
          if (h.w <= 0.0 || u > 4.0) continue;
          kopuk = max(kopuk, h.w * exp(-pow(u / h.z, 2.0)) * smoothstep(0.3, 0.7, puruz) * 0.9);
          g += f / max(u, 0.001) * h.w * cos(u*7.0 - uT*7.0) * 0.14 * exp(-u*1.3);
        }
        // suya vuran küreğin açılan halkası: ortasında kısa ömürlü köpük
        float halkaPay = 1.0 - smoothstep(25.0, 70.0, uzak);
        if (halkaPay > 0.0) for (int i = 0; i < ${HALKA_N}; i++) {
          vec4 h = uHalka[i];
          float yas = uT - h.z;
          if (h.w <= 0.0 || yas < 0.0 || yas > ${HALKA_SURE.toFixed(1)}) continue;
          vec2 f = p - h.xy;
          float u = length(f), x = (u - 0.15 - yas*1.05) / (0.20 + yas*0.14);
          if (x > 3.0) continue;
          float zarf = h.w * halkaPay * exp(-x*x) * (1.0 - yas/${HALKA_SURE.toFixed(1)}) / (1.0 + yas*0.5);
          g += f / max(u, 0.001) * zarf * sin(x*3.6) * 0.42;
          kopuk = max(kopuk, zarf * smoothstep(0.45, 0.8, puruz) * 0.45);
          kopuk = max(kopuk, h.w * exp(-pow(u/(0.34 + yas*0.3), 2.0)) * exp(-yas*1.7) * smoothstep(0.3, 0.7, puruz) * 0.85);
        }
        // canavarın battığı yerde girdap: yüzey ortada çöker, dönen su köpüğü parça parça sürükler
        float cukurda = 0.0;
        for (int i = 0; i < ${GIRDAP_N}; i++) {
          vec4 h = uGirdap[i];
          float yas = uT - h.z;
          if (h.w <= 0.0 || yas < 0.0 || yas > ${Nefes.GIRDAP_SURE.toFixed(1)}) continue;
          vec2 f = p - h.xy;
          float u = length(f);
          if (u > 14.0) continue;
          vec2 disa = f / max(u, 0.001), cok = cukur(u, yas)*h.w;
          g += disa*cok.y;
          cukurda = max(cukurda, smoothstep(0.35, 1.7, cok.x));
          // köpüğün çevresi yuvarlak değil: noktalar gürültüyle kaydırılır
          vec2 fk = f + 1.5*(vec2(gurultu(p*0.55 + h.z), gurultu(p*0.55 + h.z + 19.0)) - 0.5);
          // dik duvarda köpük aşağı doğru uzamasın: desen, yüzey boyunca alınan yola göre serilir
          float duvar = smoothstep(0.35, 1.0, cok.y), uk = length(fk), hizi = 3.4/(0.7 + uk), n = 0.0, kare = 0.0;
          // içi dışından hızlı döner. Gürültü sonsuza dek burulmasın diye iki kopyası sırayla tazelenir
          for (int k = 0; k < 2; k++) {
            float faz = fract(yas/2.6 + 0.5*float(k)), pay = 1.0 - abs(2.0*faz - 1.0);
            float a = -hizi*(faz - 0.2)*2.6 - 1.1*log(uk + 0.4), ca = cos(a), sa = sin(a);
            vec2 q = vec2(ca*fk.x - sa*fk.y, sa*fk.x + ca*fk.y)*(1.0 - 1.6*cok.x/(uk + 0.6)) + h.xy + 37.0*float(k);
            n += pay*(gurultu(q*1.3)*0.5 + gurultu(q*3.1 + 5.0)*0.3 + gurultu(q*7.3 + 11.0)*0.2 - 0.5);
            kare += pay*pay;
          }
          n = 0.5 + n/sqrt(kare);
          float omur = h.w*smoothstep(0.1, 0.8, yas)*(1.0 - smoothstep(2.8, ${Nefes.GIRDAP_SURE.toFixed(1)}, yas));
          float kusak = smoothstep(0.25, 1.1, uk)*exp(-pow(uk/(3.0 + yas*0.3), 2.0));
          float esik = 0.68 - 0.23*kusak + yas*0.010 + 0.10*duvar;
          kopuk = max(kopuk, omur*smoothstep(esik, esik + 0.20, n)*smoothstep(0.0, 0.25, kusak)*mix(0.35 + 0.65*smoothstep(0.3, 0.62, puruz), 0.42, duvar)*0.85);
          g += disa*(n - 0.5)*0.9*kusak*omur;
          // suyun kapandığı anın kabarcıkları
          kopuk = max(kopuk, h.w*exp(-pow(uk/(1.1 + yas*1.2), 2.0))*exp(-yas*1.6)*smoothstep(0.36, 0.7, puruz)*0.9*(1.0 - 0.6*duvar));
          // dışa açılan halka
          float x = (u + (uk - u)*0.5 - 1.4 - yas*1.9)/(0.55 + yas*0.2);
          g += disa*h.w*exp(-x*x)*sin(x*3.0)*0.30*(1.0 - yas/${Nefes.GIRDAP_SURE.toFixed(1)});
          kopuk = max(kopuk, h.w*exp(-x*x)*exp(-yas*0.9)*smoothstep(0.5, 0.85, puruz)*0.55);
        }
        // uzakta su durulur, ayna gibi olur
        float acik = smoothstep(6.0, 80.0, uzak);
        vec2 ayna = g * mix(0.46, 0.07, acik);
        vec3 n = normalize(gl_FrontFacing ? vec3(-ayna.x, 1.0, -ayna.y) : vec3(-g.x, 1.0, -g.y));
        vec3 v = normalize(cameraPosition - vW);
        if (!gl_FrontFacing) {           // su altından yüzeye bakış
          float pencere = smoothstep(0.35, 0.9, dot(-v, n));
          vec3 alt = mix(vec3(0.006,0.03,0.045), vec3(0.07,0.19,0.27), pencere);
          alt += vec3(0.5,0.65,0.85) * pow(max(dot(refract(-v, -n, 1.2), uAy), 0.0), 24.0) * 0.5;
          for (int i = 0; i < 10; i++) {
            vec2 f = p - uIsik[i].xy;
            alt += vec3(1.0,0.55,0.15) * uIsik[i].z * exp(-dot(f,f)*0.12);
          }
          alt = mix(alt, vec3(0.024,0.075,0.11), smoothstep(12.0, 42.0, uzak));   // sis rengiyle aynı
          float ortu = mix(1.0, 0.55, pencere);
          gl_FragColor = vec4(alt*ortu, ortu);
          return;
        }
        // dik bakınca suyun kendi rengi, yatık bakınca yansıma
        float fres = 0.10 + 0.86*pow(1.0 - max(dot(n, v), 0.0), 2.1);
        float tepe = smoothstep(-0.3, 0.45, vW.y + (g.x + g.y)*0.4);
        vec3 govde = mix(mix(vec3(0.006,0.088,0.112), vec3(0.024,0.225,0.245), tepe), vec3(0.006,0.075,0.110), acik);
        // gölgenin kenarı dalgayla kıvrılır. Kayığın feneri uIsik[7]'dir; öbür fenerlerin ışığını kesen yok
        vec3 gYer = vW + vec3(n.x, 0.0, n.z)*1.2, fYol = gYer - vec3(uIsik[7].x, uIsik[7].w, uIsik[7].y);
        float ayAcik = ayGolgesi(gYer), fenerAcik = fenerGolgesi(fYol);
        for (int i = 0; i < 10; i++) {      // fenerin suyun içine sızan ışığı
          vec2 d = p + n.xz*3.0 - uIsik[i].xy;
          govde += vec3(0.75,0.50,0.16) * uIsik[i].z * exp(-dot(d,d)*0.045) * (i == 7 ? fenerAcik : 1.0);
        }
        // göze doğru eğilip kalkan küçük dalgalar yansımayı dikine uzatır
        vec2 dikine = normalize(v.xz) * mix(0.009, 0.006, acik);
        #if SU_KALITE > 1
          vec3 yansiyan = (aynada(ayna - dikine, v, uzak) + aynada(ayna + dikine, v, uzak)) * 0.5;
        #else
          vec3 yansiyan = aynada(ayna, v, uzak);
        #endif
        yansiyan *= vec3(0.74, 1.04, 1.02);      // göl yeşil mavidir; yansıyan lacivert gök ona çalar
        // sığ yerde suyun kendi rengi çekilir, yerine dip görünür; uzaklaştıkça bulanır
        float sig = sigPay(p), berrak = sig * 0.94*exp(-uzak/70.0);
        vec3 renk = mix(govde*(1.0 - berrak), yansiyan, fres);
        // ayın gümüş, fenerlerin altın yolu
        #if SU_KALITE > 1
        float yayik = mix(0.0016, 0.005, acik), tane = taneler(p, uzak)*smoothstep(7.0, 22.0, uzak), pay = 0.3 + 0.7*fres;
        // ayın yolu bir tavana yaslanır: ne kadar güçlenirse güçlensin beyaza patlamaz; dipteki iri lekeler daha sönük
        float ayYolu = parilti(uAy, v, g, yayik*3.0)*1.8 + parilti(uAy, v, g, mix(0.095, 0.140, acik))*(0.44 + tane*8.0);
        renk += vec3(0.74,0.86,1.0) * pay * 0.95*(1.0 - exp(-ayYolu*1.5)) * mix(0.78, 1.0, smoothstep(8.0, 45.0, uzak)) * mix(0.12, 1.0, ayAcik) * (1.0 - 0.85*max(uBulut, 0.0));
        for (int i = 0; i < 10; i++) {
          if (uIsik[i].z <= 0.0) continue;
          vec3 l = vec3(uIsik[i].x, uIsik[i].w, uIsik[i].y) - vW;
          float u = length(l); l /= u;
          renk += vec3(1.0,0.62,0.20) * min(uIsik[i].z, 0.6) * (i == 7 ? fenerAcik : 1.0) * pay / (1.0 + u*0.02)
            * (parilti(l, v, g, yayik*2.0)*2.6 + parilti(l, v, g*0.6, 0.02)*(0.30 + tane*1.8));
        }
        #else
        // aynı yollar; pahalı olan taneler yalnızca ışığın vurduğu yerde hesaplanır
        float yayik = mix(0.0016, 0.005, acik), pay = 0.3 + 0.7*fres;
        float ayDar = parilti(uAy, v, g, yayik*3.0)*1.8, ayGenis = parilti(uAy, v, g, mix(0.095, 0.140, acik));
        vec3 fener = vec3(0.0), fenerTane = vec3(0.0);
        for (int i = 0; i < 10; i++) {
          if (uIsik[i].z <= 0.0) continue;
          vec3 l = vec3(uIsik[i].x, uIsik[i].w, uIsik[i].y) - vW;
          float u = length(l); l /= u;
          vec3 k = vec3(1.0,0.62,0.20) * min(uIsik[i].z, 0.6) * (i == 7 ? fenerAcik : 1.0) * pay / (1.0 + u*0.02);
          float genis = parilti(l, v, g*0.6, 0.02);
          fener += k*(parilti(l, v, g, yayik*2.0)*2.6 + genis*0.30);
          fenerTane += k*genis*1.8;
        }
        float tane = uzak > 7.0 && max(ayGenis, fenerTane.r) > 0.01 ? taneler(p, uzak)*smoothstep(7.0, 22.0, uzak) : 0.0;
        renk += vec3(0.74,0.86,1.0) * pay * 0.95*(1.0 - exp(-(ayDar + ayGenis*(0.44 + tane*8.0))*1.5)) * mix(0.78, 1.0, smoothstep(8.0, 45.0, uzak)) * mix(0.12, 1.0, ayAcik) * (1.0 - 0.85*max(uBulut, 0.0));
        renk += fener + fenerTane*tane;
        #endif
        // kayığın feneri çevresindeki suyu altına boyar: fenere dönük dalgacık yüzleri parlar, ötekiler koyu kalır
        {
          vec3 l = vec3(uIsik[7].x, uIsik[7].w, uIsik[7].y) - vW;
          float r2 = dot(l.xz, l.xz), vur = max(dot(normalize(vec3(-g.x*2.2, 1.0, -g.y*2.2)), normalize(l + vec3(0.0, 0.8, 0.0))), 0.0);
          float altin = uIsik[7].z/0.11*mix(0.25, 1.0, fenerAcik)*(0.75*exp(-r2*0.075) + 0.42*exp(-r2*0.014));
          renk = renk*mix(vec3(1.0), vec3(1.25, 0.95, 0.55), min(altin, 1.0)) + vec3(0.62, 0.33, 0.070)*(1.0 - exp(-altin*1.1))*(0.15 + 0.85*vur*vur*vur);      // tavana yaslanır, sarıya patlamaz
        }
        // suyun altındaki gölge
        float golge = 0.0;
        vec2 gp = p + n.xz*2.0;
        if (uGolge > 0.0 && kutuda(p, uCanavarKutu)) for (int i = 0; i < ${BOGUM - 1}; i++) {   // ardışık noktalar arasında kesintisiz şerit
          vec3 a = uCanavar[i], b = uCanavar[i+1];
          vec2 ab = b.xy - a.xy;
          float h = clamp(dot(gp - a.xy, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
          float d = length(gp - a.xy - ab*h), r = mix(a.z, b.z, h);
          golge = max(golge, 1.0 - smoothstep(r*0.4, r*1.5, d));
        }
        golge *= uGolge;
        renk *= 1.0 - golge*0.88;
        float kenar = golge * (1.0 - golge) * 4.0;
        renk += vec3(0.0,0.10,0.08) * kenar * uKenar;
        renk *= 1.0 - 0.72*cukurda;      // gözün içine gök ışığı az düşer
        renk = mix(renk, vec3(0.34,0.46,0.63), clamp(kopuk, 0.0, 0.8));
        // ay ve fener gölgesi köpüğü de karartır; fenerinki ışığın ulaştığı yerde belirir
        renk *= mix(0.5, 1.0, ayAcik) * mix(1.0 - 0.45*exp(-dot(fYol, fYol)*0.018), 1.0, fenerAcik);
        renk = mix(renk, pow(uSis, vec3(1.0/2.2)), smoothstep(160.0, 640.0, uzak)*0.85);
        // yakında ve dik bakınca suyun altı hafifçe seçilir
        float saydam = 0.42 * exp(-uzak/24.0) * (1.0 - fres) * (1.0 - clamp(kopuk, 0.0, 1.0));
        float dipten = berrak * (1.0 - fres) * (1.0 - clamp(kopuk, 0.0, 0.8));
        gl_FragColor = vec4(renk * mix(1.0 - saydam, 1.0, sig), 1.0 - mix(saydam, dipten, sig));
      }`,
  })
);
su.frustumCulled = false;
su.renderOrder = -0.5;    // saydam: gökten sonra, hale ve sisten önce çizilir
// Suyun ağı çukur için seyrektir: her girdabın üstüne ortası sık, yuvarlak bir su yaması konur; malzemesi aynıdır
const sular = new THREE.Group();
const yamaAgi = new THREE.RingGeometry(0, 1, 72, 36).rotateX(-Math.PI / 2);
{
  const p = yamaAgi.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = Math.sqrt(Math.hypot(p.getX(i), p.getZ(i))) * Nefes.GIRDAP_R;
    p.setXYZ(i, p.getX(i) * k, 0, p.getZ(i) * k);
  }
}
const yamalar = suU.uGirdap.value.map((_, i) => {
  const m = su.material.clone();
  m.uniforms = { ...suU, uYama: { value: i + 1 } };
  const o = new THREE.Mesh(yamaAgi, m);
  o.frustumCulled = false;
  o.renderOrder = su.renderOrder;
  return o;
});
// döngülerin sınırlarını o karenin izlerinden ve canavarından, köpüklü engelleri kameraya yakınlıklarından çıkarır
function suSinirlari() {
  const kutula = (kutu, noktalar, pay, x = p => p.x, z = p => p.y) => {
    kutu.set(1e6, 1e6, -1e6, -1e6);
    for (const p of noktalar) {
      kutu.x = Math.min(kutu.x, x(p) - pay); kutu.y = Math.min(kutu.y, z(p) - pay);
      kutu.z = Math.max(kutu.z, x(p) + pay); kutu.w = Math.max(kutu.w, z(p) + pay);
    }
  };
  const t = suU.uT.value;
  // sönmemiş parçaların iki ucu da kutuya girer; 13.5, izin sönmeden önceki en geniş hâli
  const canli = l => l.filter((p, i) => [i - 1, i].some(j => l[j] && l[j + 1] && l[j].w + l[j + 1].w > 0 && t - l[j].z <= 4.5));
  kutula(suU.uIzKutu.value, canli(suU.uIz.value), 13.5);
  kutula(suU.uIzCKutu.value, canli(suU.uIzC.value), 13.5);
  kutula(suU.uCanavarKutu.value, suU.uCanavar.value, 7);
  const { x, z } = camera.position, uzak = e => Math.hypot(e.x - x, e.z - z);
  [...ENGELLER].sort((a, b) => uzak(a) - uzak(b)).slice(0, ENGEL_N).forEach((e, i) => suU.uEngel.value[i].set(e.x, e.z, e.r));
}
function yamalariKoy() {
  suU.uGirdap.value.forEach(({ x, y: z, z: dogum, w }, i) => {
    const yas = suU.uT.value - dogum;
    yamalar[i].visible = w > 0 && yas >= 0 && yas <= Nefes.GIRDAP_SURE;
    yamalar[i].position.set(x, 0, z);
  });
}
// (x, z)'de girdapların suyu ne kadar çöktürdüğü
const cukurY = (x, z, t) => suU.uGirdap.value.reduce((y, g) => y - g.w * Nefes.cukur(Math.hypot(x - g.x, z - g.y), t - g.z), 0);
sular.add(su, ...yamalar);
scene.add(sular);
const damla = Nefes.kur(THREE, { uT: suU.uT, uIsik: suU.uIsik });
scene.add(damla.ag);

// ---------- çevre ve ufuk ----------
const uKayik = { value: new THREE.Vector4(0, 0, 0, -1) };     // sazlar kayığa yol verir: x, z, burnunun yönü
const cevre = Cevre.kur(THREE, { haleDoku, uT: suU.uT, golge: Golge, uKayik });
scene.add(cevre.grup);
// fırtınanın ve ışıkların havaya yaptığı; sis.js ve ufuk.js okur, havaCiz yazar
const hava = { uPay: { value: 1 }, uBulut: suU.uBulut, uSimsek: { value: new THREE.Vector4(0, -1, 0, 60) }, uTohum: { value: 0 } };
// gok kamerayla birlikte taşınır
const { gok, dag } = Ufuk.kur(THREE, { renderer, haleDoku, ayYonu: AY_YONU, sis: SIS, uT: suU.uT, ...hava });
scene.add(gok, dag);
// Sahneyi ekrandaki renkleriyle bir dokuya çizer. three.js zemin ve sis rengini dokuya kodlamadan yazar; o yüzden elle kodlanır.
const kodluSis = new THREE.Color();
function dokuyaCiz(hedef, kamera) {
  scene.background = scene.fog.color = kodluSis.copy(SIS).convertLinearToSRGB();
  renderer.setRenderTarget(hedef);
  renderer.render(scene, kamera);
  renderer.setRenderTarget(null);
  scene.background = scene.fog.color = SIS;
}
const yansima = Yansima.kur(THREE, { renderer, dokuyaCiz, su: sular });
const sis = Sis.kur(THREE, { renderer, dokuyaCiz, ayYonu: AY_YONU, uT: suU.uT, uIsik: suU.uIsik, isiyan: Renk.ISIYAN, hava });
const sonRenk = Renk.kur(THREE, { renderer });
suU.uYansima.value = yansima.doku;
suU.uAyna.value = yansima.matris;
// seçilen grafik kademesini çizen her parçaya dağıtır; oyun sürerken de değişebilir
function grafikSec(ad) {
  grafik = ad;
  const k = Grafik.KADEMELER[ad];
  boyutlandir();
  for (const p of [yansima, sis, golge]) p.kademe(k);
  cevre.sazSade(k.sade);
  canavarSade(k.sade);
  for (const { material: m } of [su, ...yamalar]) if (m.defines.SU_KALITE !== k.su) { m.defines.SU_KALITE = k.su; m.needsUpdate = true; }
}
function ciz() {
  yamalariKoy();
  suSinirlari();
  golge.hazirla(camera);
  cevre.sazSoldur(camera.position);
  yansima.ciz(camera);
  sis.ciz(camera, sonRenk.hedef());
  sonRenk.ciz(gorsel.ortu);
}

// iskelenin ucundaki fener; yedi fener tamamlanınca büyük ve parlak yanar
const iskeleFeneri = new THREE.Group();
iskeleFeneri.position.set(ISKELE_ISIGI.x, 1, ISKELE_ISIGI.z);
// boyu ölçekten gelir: ahşabın damarı en uzun kenarı izler
kutu(1, 1, 1, cevre.ahsapYap(0x3a2a1c), 0, 1.7, 0, iskeleFeneri).scale.set(0.22, 3.4, 0.22);
const iskeleCam = new THREE.Mesh(cevre.fenerCam, cevre.alevli(new THREE.MeshBasicMaterial({ color: 0x665533 })));
iskeleCam.position.y = 3.4;
const iskeleHale = hale(0xffb347, 7, 0.2, false);
iskeleHale.position.y = 4;
iskeleHale.material.depthTest = false;   // büyüyünce su çizgisinde kesilmesin
const iskeleKafes = new THREE.Mesh(cevre.fenerKafes, cevre.demir);
iskeleKafes.position.y = 3.4;
const iskeleIsigi = new THREE.PointLight(0xffa04a, 0, 22, 1.5);   // iskelenin tahtasını aydınlatır
iskeleIsigi.position.set(0, 4, 0);
iskeleFeneri.add(iskeleKafes, iskeleCam, iskeleHale, iskeleIsigi);
scene.add(iskeleFeneri);
Golge.kat(iskeleFeneri);

// ---------- kayık ----------
// Biçimi ve kürek çekişi kayik.js'de; burada yalnızca sahneye konur.
const kayik = new THREE.Group();
const govde = new THREE.Group();   // dalgada sallanan, batarken yatan kısım
kayik.add(govde);
scene.add(kayik);
const kayikModeli = Kayik.kur(THREE);
govde.add(kayikModeli.grup);
const kurek = { faz: 0, guc: 0, yonler: [1, 1] };   // kürekçinin yalnızca çizimde kullanılan hali
const KAYIK_HALE = 0.32, KAYIK_ISIK = 5.5;
const kayikHale = hale(0xffa038, 2.0, KAYIK_HALE);
kayikHale.position.y = -0.45;
kayikModeli.fener.add(kayikHale);
const kayikIsigi = new THREE.PointLight(0xffa04a, KAYIK_ISIK, 24, 1.5);
kayikIsigi.position.y = -0.45;
kayikModeli.fener.add(kayikIsigi);
Golge.kat(kayikModeli.grup);
const golge = Golge.kur(THREE, { renderer, scene, ay: ayIsigi, ayYonu: AY_YONU, fener: kayikIsigi });

const oyun = Kurallar.yeniOyun();
const { oyuncu, canavar, fenerler } = oyun;

// ---------- fırtına ve ışıklar ----------
const firtina = Firtina.kur(THREE, { uT: suU.uT, fenerler, orta: cevre.FENER_ORTA });
sular.add(firtina.yagmur);      // suyla birlikte aynadan gizlenir
scene.add(firtina.isiklar);
function simsekCak(t, siluet) {
  // canavarı gösterecekse tam onun arkasında, yoksa kayığın baktığı yanda bir yerde
  const a = oyuncu.aci + (Math.random() - 0.5) * 0.9;
  gorsel.simsek = { an: t, siluet, x: -Math.sin(a), z: -Math.cos(a) };
  hava.uTohum.value = Math.random();
}
function havaCiz(dt, t) {
  gorsel.aydin = clamp(gorsel.aydin + (oyun.adet === fenerler.length ? dt / 7 : -dt), 0, 1);
  const f = oyun.firtina, a = yumusak(0, 1, gorsel.aydin);
  uKabar.value = 1 + 0.6 * f - 0.3 * a;
  suU.uBulut.value = f - 0.55 * a;
  hava.uPay.value = (1 + 0.25 * f) * (1 - 0.88 * a);
  ayIsigi.intensity = AY_ISIK * (1 - 0.55 * f);
  gokIsigi.intensity = GOK_ISIK * (1 - 0.15 * f + 0.2 * a);
  if (VITRIN !== 'dip') { scene.fog.near = 90 + 90 * a; scene.fog.far = 640 + 400 * a; }
  firtina.yagdir(f, oyun.ruzgar, dt, VITRIN ? t : null);
  firtina.uzat(gorsel.aydin);

  const s = gorsel.simsek, guc = s ? Firtina.simsek(t - s.an) : 0;
  hava.uSimsek.value.z = guc;
  cnvU.uSiluet.value = s && s.siluet ? yumusak(0, 0.5, guc) : 0;
  if (!guc) return;
  const dx = canavar.x - camera.position.x, dz = canavar.z - camera.position.z, u = Math.hypot(dx, dz) || 1;
  hava.uSimsek.value.set(s.siluet ? dx / u : s.x, s.siluet ? dz / u : s.z, guc, s.siluet ? u + 8 : 60);
}

// ---------- fenerler ----------
// taş ayakları ve gövdeleri cevre.js'de; burada yalnızca haleleri
const fenerHale = fenerler.map(({ x, z }) => {
  const h = hale(0xff9d2e, 6, 0.8, false);
  h.position.set(x, cevre.FENER_ORTA, z);
  scene.add(h);
  return h;
});
// en yakın yanan fenerin kayığa ve kayalara vuran ışığı; tektir ve gölgesizdir ki yük az artsın
const FENER_ISIK = 9;
const fenerIsigi = new THREE.PointLight(0xffa04a, 0, 28, 1.5);
scene.add(fenerIsigi);
function fenerleriCiz(dt, t) {
  let yakin = -1, uzak = Infinity;
  fenerler.forEach((f, i) => {
    // yakılırken cam yavaşça ısınır, yanınca alev büyür
    const hedef = f.yanik ? 1 : oyun.yakilan === i ? 0.35 * oyun.yakma : 0;
    if (durum === 'menu') gorsel.yan[i] = 1;                 // başlangıçta hepsi yanar, açılışta bir bir söner
    else if (durum === 'acilis') gorsel.yan[i] = Arayuz.sonus(acilisAn, SONME_SIRASI[i]);
    else gorsel.yan[i] += (hedef - gorsel.yan[i]) * (1 - Math.exp(-dt * 4));
    const yan = gorsel.yan[i], alev = Nefes.titre(t, i) * yan, u = Math.hypot(f.x - oyuncu.x, f.z - oyuncu.z);
    fenerHale[i].visible = yan > 0.01;
    fenerHale[i].material.opacity = 0.57 * alev;
    cevre.fenerTitret(i, alev);
    suU.uIsik.value[i].set(f.x, f.z, yan > 0.01 ? 0.34 * alev : 0, cevre.FENER_ORTA);
    if (f.yanik && u < uzak) { uzak = u; yakin = i; }
  });
  if (yakin < 0) { fenerIsigi.intensity = 0; return; }
  // bir fenerden ötekine geçerken sıçramasın: uzakta zaten söner
  fenerIsigi.position.set(fenerler[yakin].x, cevre.FENER_ORTA, fenerler[yakin].z);
  fenerIsigi.intensity = FENER_ISIK * Nefes.titre(t, yakin) * gorsel.yan[yakin] * (1 - yumusak(24, 40, uzak));
}

// ---------- suya bırakılan ışık ----------
// küçük bir tahta tabak üstünde alev; dalgayla sallanır, sönerken kısılır
const yemModeli = new THREE.Group();
{
  const tabak = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.12, 14), cevre.ahsapYap(0x4a3422));
  const cam = new THREE.Mesh(cevre.fenerCam, cevre.alevli(new THREE.MeshBasicMaterial({ color: 0xffc873 })));
  cam.scale.setScalar(0.55);
  yemModeli.add(tabak, cam);
  scene.add(yemModeli);
  Golge.kat(yemModeli);
}
const yemHale = hale(0xff9d2e, 3.4, 0, false);
yemHale.position.y = 0.4;
yemModeli.add(yemHale);
function yemCiz(dt, t) {
  const { x, z, kalan } = oyun.yem;
  gorsel.yem += ((kalan > 0 ? 1 : 0) - gorsel.yem) * (1 - Math.exp(-dt * 5));
  const guc = gorsel.yem * (kalan > 0 ? karistir(0.45, 1, yumusak(0, 4, kalan)) : 1), alev = Nefes.titre(t, 11) * guc;
  yemModeli.visible = guc > 0.02;
  yemModeli.position.set(x, dalgaY(x, z, t) + cukurY(x, z, t) + 0.05 - (1 - gorsel.yem) * 0.6, z);
  yemModeli.rotation.set(Math.sin(t * 1.9) * 0.10, 0, Math.sin(t * 1.5 + 1) * 0.10);
  yemHale.material.opacity = 0.6 * alev;
  suU.uIsik.value[9].set(x, z, guc > 0.02 ? 0.30 * alev : 0, 0.7);
}

// ---------- canavar ----------
// Tek parça ağ canavar.js'deki uzaklık alanından çıkar. Ağ düz durur; tepe gölgelendiricisi onu
// her karede omurgaya göre büker. Renk ve pullar da ağın düz hâlindeki yere göre hesaplanır.
const OLCEK = 1.35;        // canavar.js birimi → sahne birimi
// canavarın yalnızca çizimde kullanılan hali. suzul: üstünden akan su; ustte: başı su üstüne çıktı, batınca girdap açacak
const gorsel = { yuzey: 0, cene: 0, suzul: 0, ustte: false, boyun: Nefes.boyunYap(), iz: [],
  yan: fenerler.map(() => 0), ortu: 0, yem: 0, aydin: 0, huzur: 0, simsek: null, gorulen: new Set() };    // aydin: yedi fenerden sonra göğün açılması; huzur: iskeleye varınca korkunun dinmesi; fenerlerin alevi, kayığın fenerinin örtüsü, suya bırakılan ışık: 0-1, yavaşça değişir
const omurga = { konum: new Float32Array(Canavar.EKLEM * 3), ust: new Float32Array(Canavar.EKLEM * 3) };
const cnvU = {
  uOmurga: { value: omurga.konum },
  uUst: { value: omurga.ust },
  uCene: { value: 0 },     // çenenin ağdaki açıklığına eklenen açı; eksi kapatır
  uAn: { value: 0 },
  uKirp: { value: 0 },     // göz kapağı: 0 açık, 1 kapalı
  uSiluet: { value: 0 },   // arkasında şimşek çakarken gövde kararır, göğün önünde siluet kalır
  uSuzul: { value: 0 },    // sudan çıkınca deriden süzülen su
  uAyDunya: { value: AY_YONU },
  uSis: suU.uSis,
  uPulN: { value: Doku.haritaDoku(THREE, Doku.pulHarita()) },   // pulların normal haritası
  uKabar,
  uT: suU.uT,              // su çizgisi dalgayla birlikte oynar
};
const omurgaGLSL = `
  uniform vec3 uOmurga[${Canavar.EKLEM}]; uniform vec3 uUst[${Canavar.EKLEM}];
  uniform float uCene, uAn;
  attribute vec4 aTur; attribute float aCene, aPul, aKenar;
  varying vec3 vDuz, vDuzN, vDunya; varying vec4 vTur; varying float vPul, vKenar;
  // düz duruştaki q noktasının omurga boyunca bükülmüş yeri
  vec3 buk(vec3 q, out vec3 T, out vec3 N, out vec3 B) {
    float u = clamp((q.z - (${Canavar.EKLEM_BASI.toFixed(1)})) / ${Canavar.EKLEM_ARA.toFixed(2)}, 1.0, ${(Canavar.EKLEM - 2.01).toFixed(2)});
    int i = int(u); float f = u - float(i), f2 = f*f, f3 = f2*f;
    vec3 a = uOmurga[i-1], b = uOmurga[i], c = uOmurga[i+1], d = uOmurga[i+2];
    vec3 k2 = 2.0*a - 5.0*b + 4.0*c - d, k3 = 3.0*b - a - 3.0*c + d;
    vec3 orta = 0.5*(2.0*b + (c - a)*f + k2*f2 + k3*f3), hiz = 0.5*(c - a) + k2*f + 1.5*k3*f2;
    T = normalize(hiz);
    // iki eklem arasında yumuşak geçiş: üst yönü de aynı eğriyle karışır
    vec3 ua = uUst[i-1], ub = uUst[i], uc = uUst[i+1], ud = uUst[i+2];
    N = 0.5*(2.0*ub + (uc - ua)*f + (2.0*ua - 5.0*ub + 4.0*uc - ud)*f2 + (3.0*ub - ua - 3.0*uc + ud)*f3);
    N = normalize(N - T*dot(N, T));
    B = cross(N, T);
    // sırt içe büküldüğünde yelken üst üste binmesin diye yatar
    float icBukey = max(dot(k2 + 3.0*k3*f, N) / dot(hiz, hiz), 0.0) * ${OLCEK.toFixed(3)};
    q.y /= 1.0 + aTur.z * max(q.y, 0.0) * icBukey * 3.0;
    return orta + (B*q.x + N*q.y)*${OLCEK.toFixed(3)};
  }`;
let canavarSade;
const canavarGovde = (() => {
  const ag = Canavar.agCikar(), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(ag.konum, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(ag.normal, 3));
  g.setAttribute('aTur', new THREE.BufferAttribute(ag.tur, 4));
  g.setAttribute('aCene', new THREE.BufferAttribute(ag.cene, 1));
  g.setAttribute('aPul', new THREE.BufferAttribute(ag.pul, 1));
  g.setAttribute('aKenar', new THREE.BufferAttribute(ag.kenar, 1));
  g.setIndex(new THREE.BufferAttribute(ag.dizin, 1));
  // düşük grafikte üçgenler azalır; seyrek dizin ilk istendiğinde kurulur
  const tam = g.index;
  let seyrek = null;
  canavarSade = evet => g.setIndex(evet ? seyrek ||= new THREE.BufferAttribute(Canavar.seyrelt(ag), 1) : tam);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, alphaToCoverage: true });   // yırtık kenarları yumuşasın
  const { MENTESE, GOZ, BURUN } = Canavar, s = v => v.toFixed(4);
  // `duz` noktasını `bukuk` yapar; gölgesi de bununla çizilir
  const bukme = `
        // çene menteşesinin çevresinde döner
        float ca = uCene*aCene, cc = cos(ca), cs = sin(ca);
        vec2 cy = duz.yz - vec2(${s(MENTESE.y)}, ${s(MENTESE.z)});
        duz.yz = vec2(cy.x*cc + cy.y*cs, -cy.x*cs + cy.y*cc) + vec2(${s(MENTESE.y)}, ${s(MENTESE.z)});
        // yelken ve yüzgeç hafifçe dalgalanır
        duz.x += aTur.z * sin(duz.z*1.4 - uAn*2.1) * 0.07 * smoothstep(0.3, 1.6, length(duz.xy));
        vec3 T, N, B;
        vec3 bukuk = buk(duz, T, N, B);`;
  m.onBeforeCompile = p => {
    Object.assign(p.uniforms, cnvU);
    p.vertexShader = p.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vDik;\n' + omurgaGLSL)
      .replace('#include <beginnormal_vertex>', `
        vec3 duz = position, duzN = normal;
        vDuz = duz; vDuzN = duzN; vTur = aTur; vPul = aPul; vKenar = aKenar;
        ${bukme}
        duzN.yz = vec2(duzN.y*cc + duzN.z*cs, -duzN.y*cs + duzN.z*cc);
        vec3 T2, N2, B2;
        vec3 J = (buk(duz + vec3(0.0, 0.0, 0.03), T2, N2, B2) - bukuk) / ${s(0.03 * OLCEK)};
        vec3 objectNormal = normalize(cross(N, J)*duzN.x + cross(J, B)*duzN.y + cross(B, N)*duzN.z);
        vDunya = bukuk; vDik = abs(T.y);`)
      .replace('#include <begin_vertex>', 'vec3 transformed = bukuk;');
    p.fragmentShader = p.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uAyDunya, uSis; uniform float uAn, uT, uKabar, uKirp, uSuzul, uSiluet; uniform sampler2D uPulN; varying float vDik;
        varying vec3 vDuz, vDuzN, vDunya; varying vec4 vTur; varying float vPul, vKenar;
        ${Doku.GUR}${Doku.PULLAR}${Doku.ZAR}`)
      .replace('#include <color_fragment>', `
        float disKenar = max(fwidth(vTur.x), 0.02), dis = smoothstep(-disKenar, disKenar, vTur.x), agiz = vTur.y*(1.0 - dis), zar = vTur.z*(1.0 - dis);
        float yir = max(yirtik(vTur.w, vKenar), (0.6 - zar)*2.0);      // zarın dibinde kesintisiz geçiş
        diffuseColor.a = clamp(yir/max(fwidth(yir), 1e-4) + 0.5, 0.0, 1.0);
        if (diffuseColor.a <= 0.0) discard;
        float kapla = diffuseColor.a;
        float damar = zar > 0.02 ? zar*zarDamari(vTur.w, vKenar, vec3(abs(vDuz.x), vDuz.yz)) : 0.0;
        vec3 gozYon = vec3(abs(vDuz.x), vDuz.yz) - vec3(${s(GOZ.x)}, ${s(GOZ.y)}, ${s(GOZ.z)});
        float goz = 1.0 - smoothstep(${s(GOZ.r + 0.004)}, ${s(GOZ.r + 0.012)}, length(gozYon));
        // göz: gb öne bakan eksen, ge göz küresinin üstündeki yer; kapaklar üstten ve alttan gelip deriyle örter
        vec3 gb = normalize(vec3(0.72, 0.02, -0.70)), gy = normalize(gozYon + 1e-5);
        vec3 gYan = normalize(cross(vec3(0.0, 1.0, 0.0), gb)), gUst = cross(gb, gYan);
        vec2 ge = vec2(dot(gy, gYan), dot(gy, gUst));
        float kapakUst = ge.y - mix(1.15, -0.31, uKirp), kapakAlt = mix(-1.15, -0.19, uKirp) - ge.y;
        float kapak = smoothstep(-0.04, 0.04, max(kapakUst, kapakAlt)), kapakKenar = goz*uKirp*exp(-pow((max(kapakUst, kapakAlt) - 0.06*uKirp)/0.10, 2.0));
        goz *= 1.0 - kapak;
        float leke = cgur(vDuz*1.3)*0.6 + cgur(vDuz*3.7)*0.4;
        // kafada küçük, düzensiz pullar; boyundan sonra üst üste binen sıralar; karında enine geniş levhalar
        // uzakta karıncalanmasınlar diye söner
        float govdede = smoothstep(3.1, 3.8, vDuz.z);
        float yakin = 1.0 - mix(smoothstep(0.35, 0.95, length(fwidth(vDuz))*11.0), smoothstep(0.35, 0.9, fwidth(vPul)), govdede);
        vec3 kp = vDuz*vec3(11.0, 11.0, 9.0), kpx = dFdx(kp), kpy = dFdy(kp);
        vec2 pl = chucre(kp);
        vec3 kucuk = vec3(smoothstep(0.0, 0.4, pl.y)*0.5, smoothstep(0.0, 0.22, pl.y), 0.5);
        float cevre = atan(vDuz.x, vDuz.y)/6.28318;                     // 0 sırt, ±0.5 karnın ortası
        vec3 sirali = pullar(vec2(vPul, cevre*${s(Canavar.PUL_ADET)}), ${s(Canavar.PUL_ADET)});
        float lv = fract(vDuz.z*6.2/3.14159);                           // canavar.js'deki karın halkalarıyla aynı sıklık
        float karin = smoothstep(0.375, 0.395, abs(cevre))*govdede;
        vec2 pulYer = vec2(vPul*0.5, cevre*${s(Canavar.PUL_ADET)});
        vec4 pulN = texture2D(uPulN, pulYer);
        vec3 levha = vec3(lv*smoothstep(0.0, 0.14, 1.0 - lv), smoothstep(0.0, 0.2, lv), 0.5);
        vec3 pk = mix(mix(kucuk, sirali, govdede), levha, karin);       // yükseklik, gölge, pula özgü sayı
        float sirt = smoothstep(-0.7, 0.3, vDuzN.y + (leke - 0.5)*0.7);
        vec3 deri = mix(vec3(0.060, 0.105, 0.052), vec3(0.014, 0.085, 0.050), sirt);
        deri = mix(deri, vec3(0.005, 0.030, 0.024), smoothstep(0.5, 0.72, leke)*sirt*0.8);
        // her pulun tonu ayrı, ucu açık, üstteki pulun altında kalan dibi gölgeli
        float pulPay = yakin*(1.0 - zar);
        deri *= mix(vec3(1.0), vec3(0.62 + 0.76*pk.z) + vec3(0.12, 0.05, -0.10)*(pk.z - 0.5), pulPay);
        deri *= mix(1.0, (0.22 + 0.78*pk.y)*(0.72 + 0.5*pk.x), pulPay);
        // yelken: kenara doğru sararır, kılçıklar kemik rengi
        vec3 zarRenk = mix(vec3(0.05, 0.17, 0.15), vec3(0.24, 0.20, 0.07), smoothstep(0.7, 1.9, length(vDuz.xy)));
        deri = mix(deri, zarRenk*(0.75 + 0.5*leke), zar*0.85);
        float kg = max(fwidth(vTur.w), 0.02), kilcik = zar*(1.0 - smoothstep(0.09 - kg, 0.11 + kg, abs(fract(vTur.w + 0.5) - 0.5)));
        kilcik = max(kilcik, zar*smoothstep(0.98, 1.08, vKenar));      // zardan taşan uç kemiktir
        deri *= 1.0 - 0.7*damar*(1.0 - kilcik);
        deri = mix(deri, vec3(0.40, 0.39, 0.26), kilcik*0.85);
        // ağzın içi soluk ve koyu, boğaza doğru kararır; kan rengi yok
        deri = mix(deri, mix(vec3(0.075, 0.095, 0.115), vec3(0.01, 0.01, 0.018), smoothstep(0.7, 2.0, vDuz.z)), agiz);
        deri = mix(deri, vec3(0.62, 0.57, 0.42)*(0.75 + 0.35*leke), dis);
        deri *= mix(0.04, 1.0, smoothstep(0.09, 0.15, distance(vec3(abs(vDuz.x), vDuz.yz), vec3(${s(BURUN.x)}, ${s(BURUN.y)}, ${s(BURUN.z)}))));
        deri = mix(deri, vec3(0.02), goz);
        deri *= 1.0 - 0.75*kapakKenar;      // kapakların birleştiği çizgi
        // su çizgisine yakın deri ıslak ve koyu; derinde bu ayrım kalmaz
        float suY;
        { vec2 p = vDunya.xz, g = vec2(0.0); float y = 0.0; ${dalgaGLSL} suY = vDunya.y - y; }
        float islak = (1.0 - smoothstep(0.1, 1.3, suY + (leke - 0.5)*1.6))*smoothstep(-1.6, -0.4, suY);
        deri *= mix(vec3(1.0), vec3(0.36, 0.42, 0.45), islak*(1.0 - goz));
        // deri hep ıslaktır; su yer yer süzülüp incelir, su çizgisine yakın yerde kalındır
        float film = mix(0.35 + 0.65*smoothstep(0.35, 0.62, cgur(vDuz*vec3(3.0, 0.9, 3.0) + vec3(0.0, uAn*0.12, 0.0))), 1.0, islak)*(1.0 - 0.5*zar);
        // sudan yeni çıkmış deriden süzülen iplikler: dik boyunda boyunca, yatık halkalarda yanlardan aşağı akar
        float sizinti = 0.0;
        if (uSuzul > 0.01) {
          float yanal = mix(vDuz.z*5.5, abs(cevre)*42.0, smoothstep(0.35, 0.75, vDik));
          sizinti = uSuzul*smoothstep(0.60, 0.74, cgur(vec3(yanal*1.5, vDunya.y*0.55 + uAn*1.7, 3.0))*0.7 + cgur(vec3(yanal*3.4, vDunya.y*1.3 + uAn*2.9, 9.0))*0.3)
            *smoothstep(0.0, 0.3, suY)*(1.0 - goz)*(1.0 - agiz);
          film = max(film, sizinti*0.8);
        }
        deri *= mix(1.0, 0.62, film*(1.0 - goz)*(1.0 - dis));
        diffuseColor.rgb = deri;
        float yesil = (1.0 - goz)*(1.0 - dis)*(1.0 - agiz)*(1.0 - zar);`)
      // ay arkada durur: sırta yayvan gri bir parlaklık vermesin, yüze dönük yerde yeşile çalıp sönsün
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float yuzeDonuk = smoothstep(0.15, 0.6, dot(normalize(vNormal)*faceDirection, normalize(vViewPosition)));
        reflectedLight.directSpecular *= mix(vec3(1.0), vec3(0.22, 0.42, 0.36), yesil*yuzeDonuk);
        reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(0.42, 0.90, 0.55), yesil);
        reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(0.55, 0.85, 0.65), yesil);`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.a = kapla;      // three.js 0.160 saydam olmayan malzemede alfayı 1 yapar; kenar yumuşatma onu ister
        // yukarıdan bakınca su derindeki gövdeyi yutar; saydam sudan yalnızca yüzeye yakını seçilir
        if (cameraPosition.y > 0.0) gl_FragColor.rgb = mix(uSis, gl_FragColor.rgb, exp(min(suY, 0.0)*0.8));
        gl_FragColor.rgb *= 1.0 - 0.93*uSiluet*(1.0 - 0.8*goz);`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = mix(roughness + (leke - 0.5)*0.15 + (pk.z - 0.5)*0.15*pulPay, 0.30, film*0.8);
        roughnessFactor = mix(roughnessFactor, 0.3, max(dis, agiz));
        roughnessFactor = mix(roughnessFactor, 0.12, goz);`)
      .replace('#include <normal_fragment_maps>', `
        // kabartma: gövdenin pulları normal haritasından, karın levhaları ve kılçık yüksekliğin ekrandaki değişiminden
        float puruzlu = yakin * (1.0 - max(max(dis, goz), agiz)) * (1.0 - zar*0.85);
        normal = ckabart(normal, -vViewPosition, (levha.x*0.034*karin + leke*0.02)*puruzlu + kilcik*0.02 + damar*0.008 + sizinti*0.012);
        normal = charita(normal, -vViewPosition, pulYer, pulN, puruzlu*govdede*(1.0 - karin));
        // kafanın pulları üç boyutlu hücrelerdir, haritaya serilmez; komşu noktalar ayrıca hesaplanır
        if (govdede < 1.0) normal = cegim(normal, -vViewPosition, 0.02*puruzlu*(1.0 - govdede)
          * (smoothstep(0.0, 0.4, vec2(chucre(kp + kpx).y, chucre(kp + kpy).y)) - smoothstep(0.0, 0.4, pl.y)));`)
      .replace('#include <emissivemap_fragment>', `
        vec3 bakisYonu = normalize(cameraPosition - vDunya);
        float ucu = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        // ıslak derinin kenarında gökyüzü yansır; ay arkadaysa yelken ışığı geçirir
        totalEmissiveRadiance += vec3(0.010, 0.040, 0.045)*ucu*(1.0 - agiz)*(1.0 + islak) + deri*0.06*(1.0 - agiz);
        // ay arkada solda durur: aya bakan kenarlar ince, soğuk bir çizgiyle gökten ayrılır
        vec3 ayGoz = normalize((viewMatrix*vec4(uAyDunya, 0.0)).xyz), kabaN = normalize(vNormal)*faceDirection;
        float sirtKenar = pow(1.0 - clamp(dot(normalize(mix(kabaN, normal, 0.35)), normalize(vViewPosition)), 0.0, 1.0), 4.0);
        // ay kameranın arkasındaysa kenar değil bütün yüz aya bakar: çizgi söner, yoksa saldırırken gövde bembeyaz olurdu
        float arkaIsik = smoothstep(0.15, 0.85, dot(-bakisYonu, uAyDunya));
        totalEmissiveRadiance += mix(vec3(0.05, 0.42, 0.24)*0.5, vec3(0.26, 0.74, 0.62)*7.0, arkaIsik)*sirtKenar*smoothstep(-0.15, 0.65, dot(kabaN, ayGoz))*(1.0 - 0.8*zar)
          *(1.0 - agiz)*(1.0 - goz)*smoothstep(-0.6, 0.2, suY);
        // baş ve boyun öne doğru da hafifçe aydınlanır ki koyu deri gecede kaybolmasın; asıl ışık kenardadır
        float ayOn = max(dot(normal, normalize(ayGoz + vec3(-0.25, 0.35, 1.1))), 0.0);
        totalEmissiveRadiance += (1.0 - 0.7*zar*(1.0 - kilcik))*(deri + 0.004)*vec3(0.62, 1.0, 0.90)*mix(0.9, 2.0, dis)*mix(0.7, 1.0, arkaIsik)*ayOn*ayOn*(1.0 - smoothstep(4.0, 12.0, vDuz.z))
          *(1.0 - agiz)*(1.0 - goz)*smoothstep(-0.6, 0.2, suY);
        // ıslak film: eğik yüzde gökyüzünü yansıtır, pulların sırtında küçük, sönük ışıltılar kalır
        vec3 vg = normalize(vViewPosition), yansi = (vec4(reflect(-vg, normal), 0.0)*viewMatrix).xyz;
        float kuru = (1.0 - goz)*(1.0 - agiz*0.6)*smoothstep(-0.6, 0.2, suY);
        float filmF = 0.03 + 0.97*pow(1.0 - max(dot(normal, vg), 0.0), 5.0);
        totalEmissiveRadiance += film*kuru*filmF*mix(vec3(0.005, 0.025, 0.025), vec3(0.03, 0.10, 0.11), smoothstep(-0.1, 0.7, yansi.y));
        float ayYari = max(dot(normal, normalize(normalize(ayGoz + vec3(-0.25, 0.35, 1.1)) + vg)), 0.0);
        totalEmissiveRadiance += film*kuru*mix(vec3(0.10, 0.42, 0.24), vec3(0.55, 0.85, 0.85), arkaIsik)*0.45*pow(ayYari, mix(40.0, 80.0, yakin))*(1.0 - 0.6*karin);
        totalEmissiveRadiance += sizinti*vec3(0.06, 0.13, 0.14)*(0.08 + 0.35*ayOn*ayOn + 0.8*filmF + 1.6*pow(ayYari, 40.0));
        // ince zar: arkasına vuran ay ışığı içinden geçer; damarlar, kılçıklar ve kalın dip onu keser
        if (zar > 0.02) {
          float ayVar = 1.0;
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            // zarın kendi arka yüzü gölge sayılmasın diye pay büyük; boyun ve gövde ışığı yine keser
            ayVar = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, -0.0011, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
          #endif
          float arkadan = max(dot(-kabaN, ayGoz), 0.0), karsidan = pow(max(dot(-bakisYonu, uAyDunya), 0.0), 5.0);
          float gecen = zar*(1.0 - 0.88*damar)*(1.0 - 0.9*kilcik)*mix(0.25, 1.0, smoothstep(0.05, 0.75, vKenar))*(0.75 + 0.5*leke);
          vec3 gecenRenk = mix(vec3(0.03, 0.27, 0.24), vec3(0.36, 0.42, 0.10), smoothstep(0.2, 1.0, vKenar));
          totalEmissiveRadiance += gecenRenk*gecen*(0.05 + ayVar*(0.65*arkadan + 0.75*karsidan*smoothstep(0.0, 0.15, arkadan)))*smoothstep(-0.6, 0.2, suY);
          // yırtığın incelmiş ağzı daha açık
          totalEmissiveRadiance += gecenRenk*zar*0.25*(1.0 - kilcik)*(1.0 - smoothstep(0.0, 0.025, yir))*(0.3 + 0.7*ayVar);
        }
        // göz: dikey yarık bebek, kenara doğru koyulaşan iris
        float yarik = smoothstep(0.05, 0.12, abs(ge.x) + ge.y*ge.y*0.22);
        float iris = 1.0 - smoothstep(0.55, 0.98, length(ge));
        totalEmissiveRadiance += goz*yarik*mix(vec3(0.10, 0.16, 0.01), vec3(0.75, 1.0, 0.16), iris)*1.6;`);
  };
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;   // ağ gölgelendiricide bükülüyor, kutusu gerçek yerini göstermez
  Golge.kat(o);
  Golge.bukulen(THREE, o, 'canavar', p => {
    Object.assign(p.uniforms, cnvU);
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\n' + omurgaGLSL)
      .replace('#include <begin_vertex>', `vec3 duz = position;${bukme}
        vTur = aTur; vKenar = aKenar;
        vec3 transformed = bukuk;`);
    // yırtıklar gölgede de açıktır; zarın gölgesi yarım koyu olsun diye noktaların yarısı atlanır
    p.fragmentShader = p.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vTur; varying float vKenar;${Doku.GUR}${Doku.ZAR}`)
      .replace('#include <map_fragment>', `
        if (vTur.z > 0.5 && (yirtik(vTur.w, vKenar) < 0.0 || vKenar > 0.25 && abs(fract(vTur.w + 0.5) - 0.5) > 0.1
          && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5)) discard;`);
  });
  scene.add(o);
  return o;
})();
const GOZ_HALE = 0.55;
const gozHaleleri = [-1, 1].map(yon => {
  const h = hale(0xe0d830, 1.8, GOZ_HALE);
  scene.add(h);
  return { h, yon };
});

// boyun su üstündeyken: baş önde, boyun geriye inip öne kıvrılır (S), sonra gövdeye bağlanır
const boyunEgimi = Canavar.egri([[0, 0.1], [4, 0.14], [5.6, -1.2], [7.2, -2.15], [8.8, -2.0], [10.8, -0.75], [12.5, -0.1]]);
const { yumusak } = Canavar;
const karistir = (a, b, t) => a + (b - a) * t;
const HALKA = 2 * Math.PI / 8.6;   // gövde halkalarının sıklığı
const eklem = s => Math.round((s - Canavar.EKLEM_BASI) / Canavar.EKLEM_ARA) * 3;   // s'deki omurga noktasının dizideki yeri

// Omurgayı kurar ve ona bağlı her şeyi yerleştirir. Yalnızca verilenlere bağlıdır, önceki kareyi bilmez.
// kalk: 0 su altında düz yüzer, 1 boynu dik ve halkalar suyun üstünde; yon(s, u): s'deki bakış yönü,
// u oraya kadar yatayda alınan yol; bas: kafanın ortası; alcal: bütün gövdenin aşağı kayması;
// kivrim: boynun yana kıvrılması; suzul: üstünden süzülen su
function canavarDurus({ t, kalk, yon, bas, alcal = 0, basEgim = 0, cene = 0, kivrim = 0, suzul = 0 }) {
  const egim = s => karistir(0.13 * Math.cos(s * 0.5 - t * 2) * yumusak(3, 9, s),
    boyunEgimi(s) + 1.2 * Math.cos(s * HALKA - t * 1.3) * yumusak(11.5, 14.5, s) * (1 - 0.35 * yumusak(24, 31, s)), kalk)
    + basEgim * (1 - yumusak(Canavar.KAFA_BOYU, 7, s));
  // yatay yol, yön için önceden toplanır
  let u = 0, sonS = Canavar.EKLEM_BASI;
  Canavar.omurgaKur(omurga, egim, s => {
    if (s > sonS) { u += Math.cos(egim((s + sonS) / 2)) * (s - sonS) * OLCEK; sonS = s; }
    return yon(s, Math.max(0, u));
  }, OLCEK);

  // kafa `bas`a, gövde suyun yüzeyine göre yerine oturur
  const k = omurga.konum;
  // boyun yılan gibi yana kıvrılır; kafa yerinde kalır
  const yanX = Math.cos(yon(0, 0)), yanZ = -Math.sin(yon(0, 0));
  for (let i = 0; i < k.length; i += 3) {
    const y = Nefes.kivrim(Canavar.EKLEM_BASI + i / 3 * Canavar.EKLEM_ARA, t, kivrim);
    k[i] += yanX * y; k[i + 2] += yanZ * y;
  }
  const b = eklem(2), dx = bas.x - k[b], dz = bas.z - k[b + 2];
  const dipY = karistir(-3.4, -0.5, kalk) - alcal - k[eklem(11.5) + 1];
  let ort = 0, n = 0;
  for (let i = eklem(14); i <= eklem(22.5); i += 3) { ort += k[i + 1] + dipY; n++; }
  const kay = karistir(-3.9, -0.5, kalk) - alcal - ort / n;
  for (let i = 0; i < k.length; i += 3) {
    k[i] += dx; k[i + 2] += dz;
    k[i + 1] += dipY + kay * yumusak(11.5, 15.5, Canavar.EKLEM_BASI + i / 3 * Canavar.EKLEM_ARA);
  }
  cnvU.uCene.value = cene;
  cnvU.uAn.value = t;
  cnvU.uKirp.value = Nefes.kirp(t);
  cnvU.uSuzul.value = suzul;

  // göz haleleri
  const { GOZ } = Canavar, e = eklem(GOZ.z), y = omurga.ust;
  const a = new THREE.Vector3().fromArray(k, e + 3).sub(new THREE.Vector3().fromArray(k, e)).normalize();
  const ust = new THREE.Vector3().fromArray(y, e), sag = new THREE.Vector3().crossVectors(ust, a);
  for (const { h, yon } of gozHaleleri) {
    h.material.opacity = GOZ_HALE * (1 - cnvU.uKirp.value);
    h.position.fromArray(k, e).addScaledVector(sag, yon * (GOZ.x + 0.2) * OLCEK)
      .addScaledVector(ust, GOZ.y * OLCEK).addScaledVector(a, -0.12 * OLCEK);
  }
  // sudaki gölge ve gövdenin suyu deldiği yerler
  suU.uCanavar.value.forEach((v, i) => {
    const s = 1.5 + i * 2.6, j = eklem(s);
    // suyun üstünde kalan parçanın suda gölgesi olmaz
    v.set(k[j], k[j + 2], (i ? Canavar.yaricap(s) * 1.5 + 0.3 : 1.5) * OLCEK * (1 - yumusak(0, 2.5, k[j + 1])) + 0.001);
  });
  let adet = 0;
  for (let i = eklem(3); i < k.length - 3 && adet < GIRIS_N; i += 3) {
    const y0 = k[i + 1] - dalgaY(k[i], k[i + 2], t), y1 = k[i + 4] - dalgaY(k[i + 3], k[i + 5], t);
    if (y0 < 0 === y1 < 0) continue;
    const f = y0 / (y0 - y1), s = Canavar.EKLEM_BASI + (i / 3 + f) * Canavar.EKLEM_ARA;
    suU.uGiris.value[adet++].set(karistir(k[i], k[i + 3], f), karistir(k[i + 2], k[i + 5], f), Canavar.yaricap(s) * OLCEK, 1);
  }
  for (; adet < GIRIS_N; adet++) suU.uGiris.value[adet].w = 0;
}

// ---------- su izi ----------
// ilk nokta her karede kaynağı izler; yeterince uzaklaşınca yeni nokta bırakılır
function izGuncelle(noktalar, x, z, guc) {
  const [bas, onceki] = noktalar;
  if (Math.hypot(x - onceki.x, z - onceki.y) > IZ_ARA) {
    for (let i = IZ_N - 1; i > 0; i--) noktalar[i].copy(noktalar[i - 1]);
  }
  bas.set(x, z, zaman, guc);
}
function izSil(noktalar, x, z) {
  noktalar.forEach(n => n.set(x, z, 0, 0));
}

// ---------- sıçrayan ve süzülen su ----------
// Hepsi doğuş anıyla yazılır, sonrasını gölgelendirici hesaplar. `tohum` aynıysa saçılan damlalar da aynıdır.
let halkaSira = 0, girdapSira = 0, suTohum = 0;
function halkaAc(x, z, t, guc) { suU.uHalka.value[halkaSira++ % HALKA_N].set(x, z, t, guc); }
function girdapAc(x, z, t, guc, tohum) {
  suU.uGirdap.value[girdapSira++ % GIRDAP_N].set(x, z, t, guc);
  damla.at(t, Nefes.sacilan({ x, y: dalgaY(x, z, t), z, adet: Math.round(45 * guc), guc: 1.6 + 2.6 * guc, yaricap: 1.5, tohum }));
}
function suSil() {
  for (const v of [...suU.uHalka.value, ...suU.uGirdap.value]) v.set(0, 0, 0, 0);
  damla.sil();
  eskiDal = null;
}
// pala suya girince halka ve sıçrayan damla, çıkınca üstünden damlayan su
let eskiDal = null;
function kurekSulari(t, tohum) {
  const dal = suU.uPala.value.map(p => p.w);
  if (eskiDal) suU.uPala.value.forEach(({ x, y: z }, i) => {     // vektörün y'si dünyadaki z'dir
    const girdi = eskiDal[i] < 0.5 && dal[i] >= 0.5, cikti = eskiDal[i] >= 0.5 && dal[i] < 0.5;
    if (!girdi && !cikti) return;
    halkaAc(x, z, t, girdi ? 1 : 0.55);
    if (ses) ses.kurek(girdi, x, z, kurek.guc * (0.35 + 0.65 * oyun.gurultu));     // canavarın duyduğu kadar
    const y = dalgaY(x, z, t), r = tohum * 2 + i;
    damla.at(t, Nefes.sacilan({ x, y, z, adet: girdi ? 18 : 5, guc: girdi ? 2.6 : 1.4, yaricap: 0.2, tohum: r }));
    if (!cikti) return;
    const s = Nefes.tohumlu(r + 1e6);
    damla.at(t, Array.from({ length: 5 }, () => {
      const h = 0.12 + 0.2 * s();
      return [x + (s() - 0.5) * 0.35, y + h, z + (s() - 0.5) * 0.35, 0, 0, 0, 0.1 + s() * 0.6, Nefes.dusme(h, 0), 0.007 + 0.007 * s()];
    }));
  });
  eskiDal = dal;
}
// Sudan çıkmış canavarın omuzlarından, boynundan ve halkalarından dökülen damlalar; canavarDurus'tan sonra çağrılır
const SUZUL_HIZ = 260;     // en çok süzülürken saniyede dökülen damla
function omuzSulari(t, dt, guc, tohum) {
  if (guc < 0.02) return;
  const r = Nefes.tohumlu(tohum + 5e5), k = omurga.konum, yeni = [];
  for (let n = Math.floor(SUZUL_HIZ * guc * dt + r()); n > 0; n--) {
    const s = r() < 0.65 ? 7 + 6 * r() : r() < 0.25 ? 1 + 3 * r() : 13 + 11 * r();     // çoğu omuzdan, azı çeneden ve halkalardan
    const i = eklem(s), yon = r() < 0.5 ? -1 : 1, en = Canavar.yaricap(s) * OLCEK * (0.75 + 0.3 * r());
    let bx = k[i + 5] - k[i + 2], bz = k[i] - k[i + 3];       // gövdenin yatay yanı
    const u = Math.hypot(bx, bz) || 1;
    bx *= yon / u; bz *= yon / u;
    const x = k[i] + bx * en, z = k[i + 2] + bz * en, y = k[i + 1] - 0.2 * r(), su = dalgaY(x, z, t);
    if (y < su + 0.25) continue;
    yeni.push([x, y, z, bx * (0.15 + 0.4 * r()), 0, bz * (0.15 + 0.4 * r()), r() * dt, Nefes.dusme(y - su, 0), 0.02 + 0.03 * r()]);
  }
  damla.at(t, yeni);
}

// ---------- ses ----------
// sesler ses.js'de. Tarayıcı ilk tıklamadan önce ses açtırmaz; o ana kadar ve vitrinde ses boştur
let ses = null, sesAcik = true;
function sesBaslat() {
  if (!ses) ses = Ses.kur(new (window.AudioContext || window.webkitAudioContext)(), typeof SesDosyalari === 'undefined' ? {} : SesDosyalari);
  ses.ac(sesAcik);
  ses.duraklat(false);
}
function ton(...a) { if (ses) ses.ton(...a); }      // frek, sure, guc, tip, bitis, gecikme, giris, yer
function sesGuncelle(dt) {
  if (!ses) return;
  let alev = null, uzak = Infinity;
  fenerler.forEach((f, i) => {
    const u = Kurallar.mesafe(f, oyuncu);
    if (gorsel.yan[i] > 0.01 && u < uzak) { uzak = u; alev = { x: f.x, z: f.z, yan: gorsel.yan[i] }; }
  });
  ses.guncelle({ dt, oynuyor: durum === 'oyun', oyun, gorunur: gorunurluk(), huzur: gorsel.huzur, alev,
    dinleyen: { x: oyuncu.x, z: oyuncu.z, sapma: camera.rotation.y } });
}

// ---------- oyun durumu ----------
let durum = 'menu';        // menu | acilis | oyun | durak | yakalandi | kazandi | vitrin
let duran = 'oyun';        // duraklatılınca yarıda kalan: acilis ya da oyun
let zaman = 0, kalpSayaci = 0, sonAnim = 0;
let acilisAn = 0, acilisBas = 0;       // açılışın kaçıncı saniyesi ve başladığı an
// fenerlerin açılışta sönme sırası: en uzaktaki önce
const SONME_SIRASI = fenerler.map(f => fenerler.filter(g => Kurallar.mesafe(g, Kurallar.BASLANGIC) > Kurallar.mesafe(f, Kurallar.BASLANGIC)).length);
let sallanti = 0;          // canavar alttan geçince kayığın sarsılması
const tus = {};

const arayuz = Arayuz.kur(document);
const mesaj = (yazi, sn) => arayuz.mesaj(yazi, sn);

function sifirla() {
  Kurallar.sifirla(oyun);
  gorsel.yuzey = gorsel.suzul = 0;
  gorsel.ustte = false;
  gorsel.boyun = Nefes.boyunYap();
  gorsel.cene = CENE_KAPALI;
  gorsel.iz = Array.from({ length: IZ_UZUN }, (_, i) => ({ x: canavar.x, z: canavar.z + i * 0.3 }));
  sonAnim = sallanti = kurek.faz = kurek.guc = 0;
  gorsel.yan.fill(0);
  gorsel.ortu = gorsel.yem = gorsel.aydin = gorsel.huzur = 0;
  gorsel.simsek = null;
  gorsel.gorulen.clear();
  arayuz.mesajSil();
  arayuz.altyazi('');
  suSil();
  izSil(suU.uIz.value, oyuncu.x, oyuncu.z + 2.7);
  izSil(suU.uIzC.value, canavar.x, canavar.z);
  govde.rotation.set(0, 0, 0);
  govde.position.set(0, 0, 0);
  kameraYerlestir();
}

// Yedi fener tamamlanınca iskele feneri uzaktan yol gösterir: halesi büyük, ışığı güçlü.
// Kayık yaklaştıkça hale küçülür ki camı ve demiri seçilsin, ışık ekrana taşmasın.
function iskeleIsigiGuncelle() {
  const tamam = oyun.adet === 7, titreme = Nefes.titre(zaman, 9);
  const uzak = yumusak(14, 85, Math.hypot(oyuncu.x - iskeleFeneri.position.x, oyuncu.z - iskeleFeneri.position.z));
  iskeleCam.material.color.set(tamam ? 0xf7ab4e : 0x665533);
  iskeleHale.material.opacity = (tamam ? karistir(0.30, 1, uzak) : 0.25) * Math.min(1, titreme);
  iskeleHale.scale.setScalar(tamam ? karistir(4.5, 26, uzak) : 7);
  iskeleIsigi.intensity = tamam ? 16 * titreme : 0;
  suU.uIsik.value[8].set(2.5, ISKELE_UCU + 2, (tamam ? karistir(0.13, 0.8, uzak) : 0.1) * titreme, 4.4);
}

function basla() {
  sesBaslat();
  $('dugme').blur();
  $('tekrar').blur();
  $('tekrar').hidden = true;
  if (durum === 'durak') durum = duran;
  else {
    const ilk = durum === 'menu';
    sifirla();
    // açılış yalnızca başlangıç ekranından girince oynar; yeniden denerken beklenmez
    durum = ilk ? 'acilis' : 'oyun';
    acilisAn = 0;
    acilisBas = zaman;
  }
  arayuz.ekran(durum === 'oyun' && oyun.vardi ? 'veda' : durum);
}
// ana düğme: kazanılan seviyeden sonra sıradakini açar. Yerler sayfa açılırken kurulduğu için sayfa yeniden yüklenir
function ilerle() {
  if (durum !== 'kazandi' || !Kurallar.SONRAKI_SEVIYE) return basla();
  const adres = new URL(location.href);
  adres.searchParams.set('seviye', Kurallar.SONRAKI_SEVIYE);
  if (ADRES.has('grafik')) adres.searchParams.set('grafik', grafik);      // adresteki eski değer yeni seçimi ezmesin
  location.href = adres.href;
}
$('dugme').addEventListener('click', ilerle);
$('tekrar').addEventListener('click', basla);

function acilisGuncelle(dt) {
  const once = acilisAn;
  acilisAn += dt;
  // her sönen fenerle biraz daha alçalan yumuşak bir ses
  [659, 587, 523, 440, 392, 330, 262].forEach((n, i) => {
    const an = Arayuz.SONME(i);
    if (once < an && acilisAn >= an) ton(n, 1.8, 0.07, 'sine', n * 0.94, 0, 0.12);
  });
  if (acilisAn >= Arayuz.ACILIS) acilisBitir();
  else arayuz.acilis(acilisAn);
}
function acilisBitir() {
  durum = 'oyun';
  gorsel.yan.fill(0);
  arayuz.altyazi('');
  arayuz.ekran('oyun');
}
addEventListener('pointerdown', () => { if (!VITRIN && durum === 'acilis') acilisBitir(); });

function duraklat() {
  if (durum !== 'oyun' && durum !== 'acilis') return;
  duran = durum;
  durum = 'durak';
  if (ses) ses.duraklat(true);
  for (const k in tus) tus[k] = false;
  arayuz.ekran('durak', { baslik: 'Duraklatıldı', metin: 'M sesi açar ya da kapatır.', dugme: 'Devam et' });
}

const TUSLAR = { ArrowUp: 'ileri', KeyW: 'ileri', ArrowDown: 'geri', KeyS: 'geri',
  ArrowLeft: 'sol', KeyA: 'sol', ArrowRight: 'sag', KeyD: 'sag',
  ShiftLeft: 'hizli', ShiftRight: 'hizli' };
// bunlar yalnızca oyun sürerken yakalanır; menüde Boşluk düğmeye kalır
const OYUN_TUSLARI = { Space: 'yak', KeyF: 'ort', KeyE: 'yem' };
addEventListener('keydown', e => {
  if (VITRIN) return;
  if (e.target.name === 'grafik' && TUSLAR[e.code]) return;      // ok tuşları kademeler arasında gezer
  if (durum === 'acilis' && ['Space', 'Enter'].includes(e.code)) {
    e.preventDefault();
    if (!e.repeat) acilisBitir();      // düğmeye basan parmak açılışı geçmesin
  }
  else if (TUSLAR[e.code]) { tus[TUSLAR[e.code]] = true; e.preventDefault(); }
  else if (OYUN_TUSLARI[e.code] && durum === 'oyun') {
    if (e.ctrlKey || e.metaKey || e.altKey) return;     // tarayıcının kendi kısayolları
    tus[OYUN_TUSLARI[e.code]] = true;
    e.preventDefault();
  }
  else if (e.code === 'KeyP' || e.code === 'Escape') durum === 'durak' ? basla() : duraklat();
  else if (e.code === 'KeyM') { sesAcik = !sesAcik; if (ses) ses.ac(sesAcik); }
  else if (e.code === 'Enter' && !e.repeat && ['menu', 'durak', 'bitis'].includes(document.body.dataset.ekran) && document.activeElement !== $('tekrar')) {
    e.preventDefault();
    ilerle();
  }
});
addEventListener('keyup', e => {
  const ad = TUSLAR[e.code] || OYUN_TUSLARI[e.code];
  if (ad) tus[ad] = false;
});
addEventListener('blur', () => { if (!VITRIN) duraklat(); });

// ---------- güncelleme ----------
const enYakinFener = () => fenerler.reduce((en, f, i) => Kurallar.mesafe(f, oyuncu) < Kurallar.mesafe(fenerler[en], oyuncu) ? i : en, 0);
// ekranda başka söz varsa onu bozmaz
function fisilti(yazi, sn) { if (!arayuz.mesajVar()) mesaj(yazi, sn); }

// kurallardan gelen olayların sesi, sözü ve görüntüsü. Süren halleri (kovalıyor, arıyor…) hedef cümlesi söyler
// her bölgeye ilk girişte söylenen söz
const BOLGELER = {
  acik: 'Açık suda hızlısın ama küreğin uzaktan duyulur.',
  sazlik: 'Sazların içinde yavaşlarsın ama seni göremez.',
  koy: 'Köyün önündeki sığlığa giremez, burada güvendesin.',
  kale: 'O bu kemerlere sığmaz, avluda güvendesin.',
};
const OLAYLAR = {
  bolge() {
    const b = BOLGELER[oyun.bolge];
    if (b && !gorsel.gorulen.has(oyun.bolge) && !arayuz.mesajVar()) { gorsel.gorulen.add(oyun.bolge); mesaj(b, 4.5); }
  },
  fener() {
    arayuz.mesajSil();
    if (ses) ses.fener(fenerler[enYakinFener()]);
  },
  firtina() {
    if (ses) ses.gok({ dx: -Math.sin(oyun.ruzgarYon), dz: -Math.cos(oyun.ruzgarYon) }, 0.5, 0.6);      // rüzgârın geldiği yandan
    mesaj('Fırtına çıkıyor, rüzgâr kayığını sürükleyecek.', 5);
  },
  simsek() {
    simsekCak(zaman, oyun.siluet);
    // gök gürültüsü ışıktan epey sonra, boğuk ve yavaş yavaş gelir
    const { siluet, x, z } = gorsel.simsek;
    if (ses) ses.gok(siluet ? { dx: canavar.x - oyuncu.x, dz: canavar.z - oyuncu.z } : { dx: x, dz: z }, 0.8, 2.6);
  },
  peste() {
    ton(82, 3, 0.3, 'sine', 46, 0, 0.8, canavar);
    arayuz.mesajSil();
  },
  vardi() {
    arayuz.ekran('veda');
    arayuz.altyazi('İskeleye vardın. Arkanda su kabarıyor.');
  },
  egildi() {
    ton(131, 4, 0.12, 'sine', 98, 0, 1.2, canavar);
    arayuz.altyazi('Saldırmıyor. Başını eğdi.');
  },
  bakti() {
    [262, 330, 392].forEach((n, i) => ton(n, 5.5, 0.07, 'sine', n, i * 0.5, 1.6));
    arayuz.altyazi('Işığa bakıyor.');
  },
  dondu() {
    [196, 294, 392].forEach((n, i) => ton(n, 6, 0.07, 'sine', n, i * 0.6, 1.8));
    arayuz.altyazi('Meğer karanlıktan o da korkuyormuş.');
  },
  ortuldu() {
    ton(150, 0.5, 0.07, 'sine', 80, 0, 0.12);      // kumaş inmiş gibi boğuk
    fisilti('Artık seni göremez ama küreğini duyar.', 3);
  },
  acildi() {
    ton(110, 0.5, 0.07, 'sine', 170, 0, 0.12);
  },
  ortuluYakma() { ton(90, 0.4, 0.06, 'sine', 70, 0, 0.08); },
  yem() {
    ton(210, 0.9, 0.08, 'sine', 120, 0, 0.1, oyun.yem);
  },
  yemYok() { ton(90, 0.4, 0.06, 'sine', 70, 0, 0.08); },
  yemSondu() { ton(120, 1.2, 0.08, 'sine', 50, 0, 0.15, oyun.yem); },
  oyalandi() {
    ton(66, 1.8, 0.16, 'sine', 44, 0, 0.4, canavar);
    mesaj('Işığın peşine düştü, şimdi uzaklaş.', 3);
  },
  carpma() {
    // taşa sürten tahta: kısa ve boğuk
    ton(95, 0.45, 0.16, 'triangle', 48, 0, 0.08);
    sallanti = Math.max(sallanti, 0.35);
  },
  akinti() { fisilti('Akıntı güçlü, bu yöne gidilmez.', 2); },
  kuzey() {
    if (oyun.adet < 7) fisilti(`Daha ${7 - oyun.adet} fener sönük, geri dön.`, 2.5);
  },
  suphe() {
    ton(75, 1.8, 0.2, 'sine', 48, 0, 0.4, canavar);
    arayuz.mesajSil();
  },
  saldiri() {
    // uyarı duyulsun ama sıçratmasın: alçak ve yumuşak girişli
    ton(98, 2, 0.32, 'sine', 48, 0, 0.35, canavar);
    ton(147, 1.6, 0.1, 'triangle', 73, 0, 0.35, canavar);
    arayuz.mesajSil();
  },
  arama() { arayuz.mesajSil(); },
  dalis() {
    ton(70, 2.2, 0.22, 'sine', 30, 0, 0.35, canavar);
    fisilti('Dibe daldı, nerede olduğu belli değil.', 2.5);
    // başı zaten su altındaysa girdap hemen açılır; üstteyse battığı anda (canavarCiz)
    if (!gorsel.ustte) girdapAc(canavar.x, canavar.z, zaman, 0.7 * gorunurluk(), suTohum);
  },
  altindan() {
    sallanti = 1;
    ton(48, 2.6, 0.5, 'sine', 28, 0, 0.45, canavar);
    ton(85, 1.8, 0.18, 'triangle', 40, 0.15, 0.4, canavar);
    mesaj('Altından bir şey geçti.', 2.5);
  },
  kazandi() { bitir(true); },
  yakalandi() { bitir(false); },
};

const KARARMA = 3.6;       // yakalanınca ekranın tamamen kararma süresi (sn)
function bitir(kazandi) {
  durum = kazandi ? 'kazandi' : 'yakalandi';
  sonAnim = 0;
  arayuz.ekran('son');
  arayuz.altyazi('');
  if (kazandi) {
    [392, 523, 659, 784, 1047].forEach((n, i) => ton(n, 1.6, 0.13, 'triangle', n, i * 0.16, 0.15));
  } else {
    // ani ses yok: alçak, boğuk bir uğultu yavaşça belirir ve söner
    ton(72, 4.5, 0.28, 'sine', 40, 0, 1.6, canavar);
    ton(108, 3.8, 0.1, 'sine', 55, 0.3, 1.5, canavar);
  }
}

const IZ_UZUN = 170;       // canavarın geçtiği yerlerin sayısı; gövdenin boyuna yeter
const CENE_KAPALI = -0.3;
const YOL_ARA = 0.5, yol = new Float32Array(100);
// Gövdenin baştan kuyruğa yönleri: geçtiği yolu izler ama belli bir darlıktan fazla kıvrılmaz
function yoluKur() {
  const iz = gorsel.iz;
  let x = canavar.x, z = canavar.z, a = canavar.aci, i = 0;
  for (let n = 0; n < yol.length; n++) {
    // biraz ilerideki iz noktasına yönelir
    while (i < iz.length - 1 && Math.hypot(iz[i].x - x, iz[i].z - z) < 2.5) i++;
    if (i < iz.length - 1) a += clamp(fark(Math.atan2(iz[i].x - x, iz[i].z - z) - a), -YOL_ARA / 4, YOL_ARA / 4);
    yol[n] = a;
    x += Math.sin(a) * YOL_ARA;
    z += Math.cos(a) * YOL_ARA;
  }
}
function yolYonu(u) {
  const n = clamp(u / YOL_ARA, 0, yol.length - 1.01), i = n | 0;
  return karistir(yol[i], yol[i + 1], n - i);
}

function canavarCiz(dt, t) {
  const iz = gorsel.iz, bas = iz[0];
  if (Math.hypot(canavar.x - bas.x, canavar.z - bas.z) > 0.3) {
    iz.unshift({ x: canavar.x, z: canavar.z });
    iz.length = IZ_UZUN;
  }
  const kovaliyor = canavar.mod === 'kovala' || canavar.mod === 'son' && canavar.ardinda || durum === 'yakalandi';
  const veda = oyun.vardi ? Nefes.vedaPoz(oyun.veda, VEDA) : null;
  // uzak şimşekte silueti görünsün diye boynunu bir süre sudan çıkarır
  const siluet = gorsel.simsek && gorsel.simsek.siluet && t - gorsel.simsek.an < Firtina.SIMSEK_SURE - 0.8;
  const mesafe = Math.hypot(oyuncu.x - canavar.x, oyuncu.z - canavar.z);
  // yaklaştıkça boynu ve sırtı su yüzüne çıkar
  const yuzeyHedef = veda ? 1 - veda.batis : siluet ? 0.9 : kovaliyor ? clamp(1 - (mesafe - 8) / 30, 0.25, 1) : 0;
  const eskiYuzey = gorsel.yuzey;
  gorsel.yuzey += (yuzeyHedef - gorsel.yuzey) * Math.min(1, dt * (siluet ? 3 : 1.5));
  // yükseldikçe üstünde su birikir, sonra süzülüp biter
  gorsel.suzul = Math.min(1, (gorsel.suzul + Math.max(0, gorsel.yuzey - eskiYuzey) * 1.8) * Math.exp(-dt / 3.5));
  // kovalarken ağzı açılır, başı kayığa döner; ikisi de yavaşça
  gorsel.cene += ((kovaliyor ? 0.02 : CENE_KAPALI) - gorsel.cene) * Math.min(1, dt * 1.8);
  // kuşkulanınca sesin geldiği yere bakar
  const hedef = veda ? (veda.isik > 0.3 ? ISKELE_ISIGI : oyuncu) : kovaliyor ? oyuncu : ['suphelen', 'ara', 'oyalan'].includes(canavar.mod) ? canavar.hedef : null;
  const bakisHedef = hedef ? clamp(fark(Math.atan2(canavar.x - hedef.x, canavar.z - hedef.z) - canavar.aci), -0.85, 0.85) : 0;
  Nefes.boyunAdim(gorsel.boyun, bakisHedef, dt);

  yoluKur();
  const kalk = yumusak(0, 1, gorsel.yuzey);
  canavarDurus({
    t, kalk, bas: canavar, alcal: canavar.derinlik * 5,
    kivrim: (0.22 + 0.6 * gorsel.boyun.kivrim) * karistir(0.6, 1, kalk), suzul: gorsel.suzul,
    basEgim: 0.12 * kalk + (veda ? veda.egim : 0), cene: gorsel.cene + Math.sin(t * 1.7) * 0.03,
    yon: (s, u) => yolYonu(u) + Nefes.boyunYon(gorsel.boyun, s)
      + Math.sin(s * 0.55 - t * 1.5) * 0.12 * yumusak(4, 8, s),
  });
  if (dt > 0) {
    omuzSulari(t, dt, gorsel.suzul, suTohum);
    // başı suyun altına indiği anda ardında girdap kalır; dalgada bir batıp bir çıkarken açılmasın diye önce iyice çıkmalı
    const b = eklem(2), basY = omurga.konum[b + 1] - dalgaY(canavar.x, canavar.z, t);
    if (basY > 0.8) gorsel.ustte = true;
    else if (gorsel.ustte && basY < 0) {
      gorsel.ustte = false;
      girdapAc(canavar.x, canavar.z, t, canavar.mod === 'dal' ? 1 : veda ? 0.25 : 0.6, suTohum);
    }
  }
  suU.uGolge.value = gorunurluk();
  suU.uKenar.value = 1 - gorsel.yuzey;
}
// alttan geçerken (0.6) hâlâ görünür, dibe inince tamamen kaybolur
const gorunurluk = () => clamp((1 - canavar.derinlik) / 0.4, 0, 1);

// hesabı kamera.js'de. dt verilmezse kamera yayı beklemeden yerine oturur; vitrindeki `oyun` açısı da burayı kullanır
const kameraHali = Kamera.yap();
function kameraYerlestir(dt) {
  const g = { x: oyuncu.x, z: oyuncu.z, aci: oyuncu.aci, canavar, engeller: ENGELLER, duvar: oyuncu.x > 130 ? KALE_DUVARI : null, gorunur: gorunurluk(), sarsinti: sallanti, t: zaman, oran: camera.aspect };
  if (dt === undefined) Kamera.otur(kameraHali, g);
  else Kamera.adim(kameraHali, g, dt);
  if (durum === 'menu') Kamera.suzul(kameraHali, g, zaman);
  if (durum === 'acilis') Kamera.acilis(kameraHali, g, acilisBas, acilisAn / Arayuz.ACILIS);
  Kamera.veda(kameraHali, { x: oyuncu.x, z: oyuncu.z, isik: ISKELE_ISIGI, yer: VEDA_YERI, oran: camera.aspect }, yumusak(0, 1, gorsel.huzur));
  const { konum, egim, sapma, yatis, fov } = kameraHali;
  camera.position.fromArray(konum);
  camera.rotation.set(egim, sapma, yatis, 'YXZ');
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
}

// tuşlara göre küreklerin fazı, gücü ve hangi yöne ittiği
function kurekGuncelle(dt) {
  const oynuyor = durum === 'oyun' && !oyun.vardi;
  const gaz = oynuyor ? (tus.ileri ? 1 : tus.geri ? -1 : 0) : 0, don = oynuyor ? (tus.sol ? 1 : 0) - (tus.sag ? 1 : 0) : 0;
  const cekiyor = gaz !== 0 || don !== 0;
  kurek.guc += ((cekiyor ? 1 : 0) - kurek.guc) * (1 - Math.exp(-dt * 5));
  // dönerken içteki kürek ağırlaşır; yerinde dönerken ters çeker
  const ic = gaz ? 0.3 : -1;
  const hedef = gaz < 0 ? [1, 1] : [don > 0 ? ic : 1, don < 0 ? ic : 1];
  kurek.yonler = kurek.yonler.map((y, i) => y + (hedef[i] - y) * (1 - Math.exp(-dt * 6)));
  if (!cekiyor) return;
  kurek.faz += dt * (tus.hizli && gaz > 0 ? 8.5 : 5) * (gaz < 0 ? -1 : 1);
}
// kayığın dalgadaki yeri ve sallanması
function kayikSalla(t) {
  // girdabın kıyısında kayık çukura doğru yatar: burnu ve kıçı ayrı ayrı alçalır
  const s = Math.sin(oyuncu.aci), c = Math.cos(oyuncu.aci);
  const [burun, orta, kic] = [-2, 0, 2].map(u => cukurY(oyuncu.x + s * u, oyuncu.z + c * u, t));
  kayik.position.set(oyuncu.x, dalgaY(oyuncu.x, oyuncu.z, t) + (burun + orta + kic) / 3, oyuncu.z);
  kayik.rotation.y = oyuncu.aci;
  if (durum === 'yakalandi') return;
  govde.rotation.z = Math.sin(t * 1.3) * 0.045 * (1 + 0.8 * oyun.firtina) + Math.sin(t * 5) * 0.22 * sallanti;
  govde.position.y = Math.sin(t * 3.7) * 0.25 * sallanti;
  govde.rotation.x = Math.sin(t * 1.7) * 0.03 + Math.atan((burun - kic) / 4);
}
// kürekçinin duruşu, çekişte öne atılma, palaların sudaki yeri
const palaYeri = new THREE.Vector3();
function kayikDurus(t) {
  // kayığın eksenindeki bir noktada suyun yüksekliği
  const s = Math.sin(oyuncu.aci), c = Math.cos(oyuncu.aci), yatis = govde.rotation;
  const suY = (x, z) => dalgaY(oyuncu.x + x * c + z * s, oyuncu.z - x * s + z * c, t)
    + cukurY(oyuncu.x + x * c + z * s, oyuncu.z - x * s + z * c, t)
    - kayik.position.y - govde.position.y - x * yatis.z + z * yatis.x;
  const d = Kayik.durus({ ...kurek, suY });
  kayikModeli.grup.position.z = -d.atilis;
  kayikModeli.grup.rotation.x = d.kalkis;
  kayik.updateMatrixWorld(true);
  suU.uTekne.value.copy(kayikModeli.grup.matrixWorld).invert();
  suU.uDolu.value = durum === 'yakalandi' ? yumusak(0.25, 0.8, sonAnim / KARARMA) : 0;
  d.kurekler.forEach(({ pala, dal }, i) => {
    kayikModeli.grup.localToWorld(palaYeri.set(...pala));
    suU.uPala.value[i].set(palaYeri.x, palaYeri.z, 0.42, durum === 'yakalandi' ? 0 : dal);
  });
  return d;
}

function guncelle(dt) {
  zaman += dt;
  const t = zaman;
  if (dt > 0) suTohum++;
  if (durum === 'oyun') {
    for (const ad of Kurallar.adim(oyun, tus, dt)) OLAYLAR[ad]();
  } else if (durum === 'acilis') acilisGuncelle(dt);
  else if (durum === 'yakalandi' || durum === 'kazandi') {
    sonAnim += dt;
    oyuncu.hiz = 0;
    // bitiş ekranı saate değil yazıya bakar: kare takılsa bile veda sözü tamamen sönmeden gelmez
    if (document.body.dataset.ekran === 'son' && sonAnim >= (durum === 'kazandi' ? 1.2 : KARARMA + 0.4) && arayuz.altyaziSondu()) arayuz.bitis(oyun);
  }

  havaCiz(dt, t);
  if (oyun.vardi) gorsel.huzur = Math.min(1, gorsel.huzur + dt / 5);

  // kayık hareketi ve sallantı
  sallanti *= Math.exp(-dt * 0.9);
  kayikSalla(t);
  if (durum === 'yakalandi') {
    // kayık ağır ağır yana yatıp batar
    const batis = Math.min(1, sonAnim / KARARMA);
    govde.rotation.z += (batis * batis * 1.3 - govde.rotation.z) * Math.min(1, dt * 3);
    govde.position.y = -batis * batis * 3;
  }
  kurekGuncelle(dt);
  // örtü yarım saniyede iner
  gorsel.ortu += ((oyun.ortulu && durum === 'oyun' ? 1 : 0) - gorsel.ortu) * (1 - Math.exp(-dt * 7));
  const acik = 1 - gorsel.ortu, kayikAlevi = Nefes.titre(t, 8) * karistir(0.05, 1, acik);
  kayikModeli.poz(kayikDurus(t), t, govde.rotation.z, kayikAlevi, acik);
  kayikIsigi.intensity = KAYIK_ISIK * kayikAlevi;
  kayikHale.material.opacity = KAYIK_HALE * kayikAlevi;
  if (dt > 0 && durum !== 'yakalandi') kurekSulari(t, suTohum);

  // su izi: kayığın arkasından (geri giderken burnundan) çıkar
  const kic = oyuncu.hiz < 0 ? -2.7 : 2.7;
  izGuncelle(suU.uIz.value, oyuncu.x + Math.sin(oyuncu.aci) * kic, oyuncu.z + Math.cos(oyuncu.aci) * kic,
    durum === 'oyun' ? clamp((Math.abs(oyuncu.hiz) - 1) / 9, 0, 1) : 0);
  izGuncelle(suU.uIzC.value, canavar.x, canavar.z, clamp((gorsel.yuzey - 0.2) * 1.5, 0, 1));

  canavarCiz(dt, t);

  // fenerlerin titreyişi ve su üstündeki ışıkları
  fenerleriCiz(dt, t);
  yemCiz(dt, t);
  suU.uIsik.value[7].set(oyuncu.x - Math.sin(oyuncu.aci) * 4.2, oyuncu.z - Math.cos(oyuncu.aci) * 4.2,
    (durum === 'yakalandi' ? Math.max(0, 0.11 - sonAnim * 0.1) : 0.11) * kayikAlevi, 1.7);
  iskeleIsigiGuncelle();
  suU.uT.value = t;
  uKayik.value.set(oyuncu.x, oyuncu.z, -Math.sin(oyuncu.aci), -Math.cos(oyuncu.aci));

  // korku: kalp atışı ve kararan kenar
  const uzak = Math.hypot(oyuncu.x - canavar.x, oyuncu.z - canavar.z);
  const korku = durum === 'oyun' ? clamp(1 - (uzak - YAKALAMA) / 40, 0, 1) * gorunurluk() * (1 - gorsel.huzur) : 0;
  // yakalanınca kenar olduğu gibi kalır, üstüne bütün ekran yavaşça kararır
  if (durum !== 'yakalandi') $('korku').style.opacity = (korku * (0.75 + Math.sin(t * 7) * 0.25)).toFixed(3);
  $('karartma').style.opacity = durum === 'yakalandi' ? THREE.MathUtils.smoothstep(sonAnim, 0, KARARMA).toFixed(3) : 0;
  kalpSayaci -= dt;
  if (korku > 0.05 && kalpSayaci <= 0) {
    for (const v of Ses.kalp(korku)) ton(v.frek, v.sure, v.guc, 'sine', v.bitis, v.gecikme, v.giris);
    kalpSayaci = 1.25 - korku * 0.8;
  }

  if (!VITRIN) kameraYerlestir(dt);
  su.position.set(Math.round(camera.position.x / 2.5) * 2.5, 0, Math.round(camera.position.z / 2.5) * 2.5);
  gok.position.set(camera.position.x, 0, camera.position.z);
  if (durum === 'oyun') arayuz.ciz(oyun, { gorunur: gorunurluk(), ortu: gorsel.ortu, dt });
  sesGuncelle(dt);
}

// ---------- vitrin ----------
const ACILAR = {          // kamera ve baktığı nokta, kayığa göre
  '1':   { goz: [-3.5, 3.8, 10.5], bak: [2.6, 3.0, -6], fov: 60 },
  oyun:  { fov: 62 },     // oyunun kendi kamerası: kameraYerlestir
  iskele: { fov: 62 },    // aynı kamera, yedi fenerle iskeleye yanaşılan an
  yakin: { goz: [-6.5, 3.4, 3.5],  bak: [5, 2.5, -3.2], fov: 46 },
  kayik: { goz: [-3.6, 2.9, 4.6],  bak: [0.1, 0.45, -0.5], fov: 46 },
  koy:   { goz: [-38, 9, -152], bak: [-72, 15, -225], fov: 50 },
  kale:  { goz: [104, 7, -88],  bak: [172, 12, -128], fov: 50 },
  fener: { goz: [9.5, 3.4, -21], bak: [15.5, 1.7, -30], fov: 46 },
  yelken: { goz: [19, 2.4, 3], bak: [13.5, 3.0, -7], fov: 44 },      // sırt yelkeni, ay arkasında
  yol:   { goz: [7, 6.4, 8.5], bak: [-5, -1.5, -4], fov: 56 },       // köyün önündeki batık taş yol
  sutun: { goz: [-9, 6.4, 7], bak: [4, -1.5, -4], fov: 56 },         // kalenin önündeki devrik sütunlar
  girdap: { goz: [-1.5, 5.2, 6.5], bak: [6, 0.2, -5.5], fov: 50 },   // canavarın az önce battığı yer
  saz:   { goz: [4.5, 4.6, 6.5], bak: [-3, 0.2, -3.6], fov: 50 },    // kayanın dibindeki sazlar, kayık yanlarında
  sazlik: { fov: 62 },    // oyunun kamerası, kayık büyük sazlığın içinde
  kemer: { goz: [-12, 3.6, 2.5], bak: [4, 3.0, -0.5], fov: 56 },     // kayık surun kemerinden geçiyor
  avlu:  { fov: 62 },     // oyunun kamerası, kale avlusundan kemerlere bakış
  sonuk: { goz: [9.5, 3.4, -21], bak: [15.5, 1.7, -30], fov: 46 },   // `fener` açısı, fener yanmadan önce
  ortulu: { fov: 62 },    // oyunun kamerası, kayığın feneri örtülüyken
  yem:   { goz: [-4.5, 3.6, 7.5], bak: [2.6, 1.0, -3], fov: 54 },    // suya bırakılan ışık
  firtina: { fov: 62 },   // oyunun kamerası, fırtınanın ortasında
  simsek: { fov: 62 },    // oyunun kamerası, uzak şimşeğin önünde canavarın silüeti
  isiklar: { goz: [-6, 4.5, 14], bak: [4, 13, -20], fov: 62 },       // yedi fenerin göğe uzanan ışıkları, sis açılmış
  veda:  { fov: 62 },     // vedanın kamerası: canavar iskelenin ışığına bakıyor
  menu:  { fov: 62 },     // başlangıç ekranı, yazısıyla
  acilis: { fov: 62 },    // açılışın `t`. saniyesi
  gosterge: { fov: 62 },  // oyunun ekranı: pusula, fenerler, hedef, tuşlar
  bitis: { fov: 62 },     // bitiş ekranı
  dip:   { goz: [-3, -5.2, 6.5],   bak: [3.6, -0.6, -3], fov: 66 },
};

// su altında yavaşça sürüklenen bulanık kümeler
function bulanikKur(K) {
  const EN = 50;     // kümelerin dolaştığı genişlik
  const kumeler = Array.from({ length: 14 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haleDoku, color: 0x2f7f8c, transparent: true, depthWrite: false, fog: false,
    }));
    const uzak = Math.random(), boy = 5 + Math.random() * 5;
    s.scale.set(boy * 2, boy, 1);
    s.position.y = -3 - Math.random() * 6;
    s.position.z = K.z - (9 + uzak * 14);
    s.renderOrder = 1;    // yüzeyden sonra çizilsin, ufukta kesilmesin
    scene.add(s);
    return { s, x0: Math.random() * EN, hiz: 0.5 + Math.random() * 0.7, koyuluk: 0.12 + Math.random() * 0.12, faz: Math.random() * 6 };
  });
  return an => {
    for (const { s, x0, hiz, koyuluk, faz } of kumeler) {
      const u = ((x0 + an * hiz) % EN) / EN;
      s.position.x = K.x + (u - 0.5) * EN;
      // uçlarda sönsün ki başa sardığı görünmesin
      s.material.opacity = koyuluk * Math.sin(u * Math.PI) * (0.8 + 0.2 * Math.sin(an * 0.35 + faz));
    }
  };
}

function vitrinKur() {
  const aci = ACILAR[VITRIN] || ACILAR['1'];
  const dipte = VITRIN === 'dip', iskelede = VITRIN === 'iskele', sazda = VITRIN === 'saz', yolda = VITRIN === 'yol', sutunda = VITRIN === 'sutun', girdapta = VITRIN === 'girdap';
  const giriste = VITRIN === 'menu' || VITRIN === 'acilis', gostergede = VITRIN === 'gosterge', bitiste = VITRIN === 'bitis';
  const vedada = VITRIN === 'veda' || bitiste, simsekte = VITRIN === 'simsek';
  const K = vedada ? { x: 0, z: ISKELE_UCU + 3.5 } : iskelede ? { x: 0, z: ISKELE_UCU + 5 } : sazda ? { x: -38, z: 46 } : yolda ? { x: -8, z: -131 } : sutunda ? { x: 140, z: -68 } : { sazlik: { x: -56, z: 90 }, kemer: { x: 176.4, z: -71.6 }, avlu: { x: 191, z: -78 }, menu: Kurallar.BASLANGIC, acilis: Kurallar.BASLANGIC, gosterge: { x: 12, z: 16.5 } }[VITRIN] || { x: 0, z: 40 }, T = 12;
  durum = giriste ? VITRIN : 'vitrin';
  sifirla();
  Object.assign(oyuncu, { x: K.x, z: K.z, aci: iskelede || vedada || giriste ? 0 : { kemer: -1.79, avlu: 1.35 }[VITRIN] || -0.2 });
  Object.assign(canavar, dipte ? { x: K.x + 4.6, z: K.z - 1.6, aci: 2.25 } : { x: K.x + 8, z: K.z - 5.5, aci: 1.75 });
  gorsel.yuzey = 1;
  if (iskelede || sazda || yolda || sutunda) {
    canavar.x = K.x + (sutunda ? -40 : 24);    // canavar kadrajın kenarında, geride kalmış
    canavar.z = K.z - 2;
  }
  // `sonuk` dışında bütün fenerler yanar
  if (VITRIN !== 'sonuk') {
    for (const f of fenerler) f.yanik = true;
    gorsel.yan.fill(1);
  }
  if (VITRIN === 'kemer' || VITRIN === 'avlu') Object.assign(canavar, { x: 164, z: -58, aci: VITRIN === 'avlu' ? -1.8 : -2.4 });
  if (iskelede) {
    oyun.adet = fenerler.length;
  }
  if (giriste) canavar.z = K.z + 150;      // henüz ortada yok
  if (gostergede) {
    oyun.adet = 3;
    oyun.yakma = 0.6;
    fenerler.forEach((f, i) => gorsel.yan[i] = (f.yanik = i < 3) ? 1 : 0);
    Object.assign(canavar, { x: -14, z: -12 });
  }
  if (VITRIN === 'ortulu') gorsel.ortu = 1;
  if (iskelede || vedada || VITRIN === 'isiklar') gorsel.aydin = 1;
  if (VITRIN === 'isiklar' || vedada) oyun.adet = fenerler.length;
  if (VITRIN === 'firtina' || simsekte) {
    oyun.adet = 5;
    oyun.firtina = 1;
    Object.assign(oyun.ruzgar, { x: 1.4, z: 0.6 });
    Object.assign(canavar, { x: K.x + 26, z: K.z - 48, aci: 1.2 });
  }
  if (vedada) {
    oyun.vardi = true;
    gorsel.huzur = 1;
    Object.assign(canavar, { ...VEDA_YERI, mod: 'veda', aci: Math.atan2(VEDA_YERI.x - ISKELE_ISIGI.x, VEDA_YERI.z - ISKELE_ISIGI.z) });
  }
  if (VITRIN === 'yem') {
    Object.assign(oyun.yem, { x: K.x + 2.8, z: K.z + 0.6, kalan: 12 });
    gorsel.yem = 1;
  }
  if (giriste) arayuz.ekran(VITRIN);
  if (gostergede) arayuz.ekran('oyun');
  if (bitiste) arayuz.bitis(Object.assign(oyun, { sonuc: 'kazandi', sure: 402 }));
  const bulanikCiz = dipte ? bulanikKur(K) : null;

  if (dipte) {
    SIS.set(0x06131c);
    scene.fog.near = 6;
    scene.fog.far = 60;
    su.material.transparent = true;
    gok.visible = false;
    dag.visible = false;
    // suyun altında canavarın gövdesi görünsün diye alttan aydınlatılır
    scene.add(new THREE.HemisphereLight(0x6fb8cc, 0x5aa0b4, 2.2));
    const yesil = new THREE.PointLight(0x7dffb0, 26, 22, 1.5);
    yesil.position.set(canavar.x - 4, -3, canavar.z + 3);
    scene.add(yesil);
    // uzaktaki kıyı su altından görünmesin
    camera.far = 80;
  }

  // canavar: başı kameraya dönük, gövdesi sağa ve geriye doğru uzanır; boynu başını geriden izler
  const SUZUL = dipte ? 0 : 0.55, girdapYasi = an => (an + 2.6) % 6.5;    // girdap vitrininde canavar 6,5 saniyede bir dalar
  const canavarPoz = an => {
    if (vedada) {
      const v = Nefes.vedaPoz(oyun.veda = (an + 3) % 17.5, VEDA);
      canavarDurus({ t: T + an, bas: canavar, kalk: 1 - v.batis, alcal: 5 * v.batis, basEgim: 0.12 + v.egim, cene: CENE_KAPALI, kivrim: 0.25, suzul: 0.2,
        yon: s => canavar.aci - 0.5 * yumusak(4, 14, s) + Math.sin(s * 0.5 - an * 0.9) * 0.1 * yumusak(6, 12, s) });
      return;
    }
    const basDon = u => Math.sin(u * 0.6) * 0.2, basEgim = (dipte ? 0.42 : 0.08) + Math.sin(an * 0.9) * 0.05;
    const batik = girdapta ? yumusak(-0.7, 0.9, girdapYasi(an)) * (1 - yumusak(5, 6.5, girdapYasi(an))) : 0;
    canavarDurus({
      t: T + an, bas: canavar, basEgim, cene: Math.sin(an * 0.8) * 0.05, kivrim: 0.45, suzul: SUZUL,
      kalk: dipte ? 0.3 : 1 - 0.8 * batik, alcal: dipte ? 3.1 : 2.6 * batik,
      yon: s => canavar.aci + basDon(an - Math.max(0, s - 4) * 0.11) * Nefes.boyunSon(s) - (dipte ? 0.9 : 0.85) * yumusak(4, 12, s) + 0.7 * yumusak(14, 27, s)
        + Math.sin(s * 0.5 - an * 0.9) * 0.1 * yumusak(6, 12, s),
    });
  };
  const kurekPoz = an => Object.assign(kurek, { faz: an * 2.4 + 1.2, guc: 1 });

  // Halkalar, damlalar ve girdap geçmişten gelir: son birkaç saniye sabit adımlarla yeniden oynatılır.
  // Her adım yalnızca kendi sırasına bağlıdır; ?t=5 baştan, akan vitrin kaldığı yerden sürdürür, ikisi de aynı kareyi verir.
  const ADIM = 1 / 30, GECMIS = Nefes.GIRDAP_SURE + 0.5;
  let sonAdim = null;
  const suyuOynat = an => {
    const son = Math.floor(an / ADIM), ilkAdim = Math.floor((an - GECMIS) / ADIM);
    if (sonAdim === null || sonAdim < ilkAdim || sonAdim > son) { suSil(); sonAdim = ilkAdim - 1; }
    while (sonAdim < son) {
      const n = ++sonAdim, a = n * ADIM, tohum = n + 1000;
      kurekPoz(a);
      kayikSalla(T + a);
      kayikDurus(T + a);
      kurekSulari(T + a, tohum);
      canavarPoz(a);
      omuzSulari(T + a, ADIM, SUZUL, tohum);
      if (girdapta && girdapYasi(a) < girdapYasi(a - ADIM)) girdapAc(canavar.x, canavar.z, T + a, 1, tohum);
    }
  };

  // Sahnenin `an` saniyesindeki hâli. Yalnızca `an`a bağlı kalmalı:
  // önceki kareden değer taşınırsa ?t=5 her açılışta aynı kareyi vermez.
  const pozla = an => {
    suyuOynat(an);
    zaman = T + an;
    kurekPoz(an);
    if (vedada || giriste) kurek.guc = 0;
    acilisBas = T;
    acilisAn = Math.min(an, Arayuz.ACILIS - 1e-3);
    if (simsekte) gorsel.simsek = { an: zaman - (an + 2) % 6, siluet: true };
    guncelle(0);
    canavarPoz(an);

    // kayığın arkasındaki su izi: yaşı sabit, köpüğü akar
    suU.uIz.value.forEach((n, i) => {
      const u = 2.7 + i * IZ_ARA * 0.6;
      n.set(K.x + Math.sin(oyuncu.aci) * u, K.z + Math.cos(oyuncu.aci) * u, zaman - i * 0.14, 0.9);
    });
    if (giriste) izSil(suU.uIz.value, oyuncu.x, oyuncu.z + 2.7);
    if (gostergede) arayuz.ciz(oyun, { gorunur: 1, ortu: 0, dt: 0 });
    izSil(suU.uIzC.value, canavar.x, canavar.z);
    if (bulanikCiz) bulanikCiz(an);

    // vitrin kamerası hep aynı yerde
    if (aci.goz) {
      camera.position.set(K.x + aci.goz[0], aci.goz[1], K.z + aci.goz[2]);
      camera.lookAt(K.x + aci.bak[0], aci.bak[1], K.z + aci.bak[2]);
    } else kameraYerlestir();
    su.position.set(K.x, 0, K.z);
    gok.position.set(camera.position.x, 0, camera.position.z);
  };

  const boyutla = () => {
    // dar pencerede de yatay görüş 16:9'daki kadar kalsın
    camera.aspect = innerWidth / innerHeight;
    const t = Math.tan(THREE.MathUtils.degToRad(aci.fov / 2));
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(t * Math.max(1, (16 / 9) / camera.aspect)));
    camera.updateProjectionMatrix();
    boyutlandir();
  };
  addEventListener('resize', boyutla);
  boyutla();

  let ilk = null;
  renderer.setAnimationLoop(simdi => {
    if (ilk === null) ilk = simdi;
    pozla(AN !== null ? AN : (simdi - ilk) / 1000);
    ciz();
  });
}

grafikSec(grafik);
arayuz.grafik(Object.entries(Grafik.KADEMELER).map(([kod, { ad }]) => [kod, ad]), grafik, ad => {
  grafikSec(ad);
  Grafik.yaz(ad, () => localStorage);
});

sifirla();
let onceki = performance.now();
if (VITRIN) vitrinKur();
else renderer.setAnimationLoop(simdi => {
  const dt = clamp((simdi - onceki) / 1000, 0, 0.05);
  onceki = simdi;
  if (durum !== 'durak') guncelle(dt);
  ciz();
  if (document.body.dataset.ekran === 'yukleniyor') arayuz.ekran('menu');     // düğme ancak oyun hazırken görünür
});
