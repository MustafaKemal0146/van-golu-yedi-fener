/* Van Gölü: Yedi Fener — dünyanın nefesi: titreyen alev, kırpılan göz, yılan gibi izleyen boyun, sıçrayan ve süzülen su.
   Sayılar düzdür, node'da da çalışır; yalnızca `kur` THREE ister. Rastgelelik kendi tohumundandır, Math.random kullanılmaz. */
'use strict';

const Nefes = (() => {
const { abs, min, max, sin, cos, exp, floor, sqrt, PI } = Math;
const sinirla = (v, az, cok) => max(az, min(cok, v));
const yumusak = (a, b, v) => { const t = sinirla((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const karma = n => { const v = sin(n * 127.1 + 11.7) * 43758.5453; return v - floor(v); };
const tohumlu = tohum => { let n = (floor(tohum) * 7919 + 17) % 2147483646 + 1; return () => (n = n * 16807 % 2147483647) / 2147483647; };

// ---------- alev ----------
// alevin parlaklığı, 1 çevresinde: hızlı ürperiş ve arada bir esintiyle kısılma. Yumuşaktır, çakıp sönmez
function titre(t, tohum = 0) {
  const gur = x => { const i = floor(x), f = x - i; return karma(i + tohum * 57) + (karma(i + 1 + tohum * 57) - karma(i + tohum * 57)) * f * f * (3 - 2 * f); };
  return 1 + 0.20 * (gur(t * 6.3) - 0.5) + 0.12 * (gur(t * 13.1 + 40) - 0.5) - 0.22 * yumusak(0.62, 0.95, gur(t * 0.9 + 80));
}

// ---------- göz ----------
const KIRP_ARA = 4.2, KIRP_SURE = 0.42;
// göz kapağının kapalılığı (0 açık, 1 kapalı); yalnızca zamana bağlı. Ara sıra iki kez üst üste kırpar
function kirp(t) {
  const n = floor(t / KIRP_ARA), bas = t - n * KIRP_ARA - (0.1 + 0.55 * karma(n)) * KIRP_ARA;
  const bir = u => yumusak(0, 0.13, u) * (1 - yumusak(0.18, KIRP_SURE, u));
  return max(bir(bas), karma(n + 500) > 0.7 ? bir(bas - 0.55) : 0);
}

// ---------- boyun ----------
// Baş hedefe yaylanarak, biraz geç döner; boynun her halkası bir öncekini izler, dönüş omuza doğru dalga olur
const BOYUN_BAS = 4, BOYUN_SON = 13, HALKA_N = 8;
const YAY = 4.4, SONUM = 0.72, IZLEME = 9;
const boyunYap = () => ({ aci: 0, hiz: 0, kivrim: 0, halka: new Array(HALKA_N).fill(0) });
function boyunAdim(b, hedef, dt) {
  for (let kalan = dt; kalan > 1e-6; kalan -= 1 / 60) {      // yavaş makinede de aynı hareket
    const d = min(kalan, 1 / 60), pay = 1 - exp(-d * IZLEME);
    b.hiz += (YAY * YAY * (hedef - b.aci) - 2 * SONUM * YAY * b.hiz) * d;
    b.aci += b.hiz * d;
    for (let i = HALKA_N - 1; i >= 0; i--) b.halka[i] += ((i ? b.halka[i - 1] : b.aci) - b.halka[i]) * pay;
    b.kivrim += (min(1, abs(b.hiz) * 0.9) - b.kivrim) * (1 - exp(-d * 2.5));     // döndükçe boyun daha çok kıvrılır
  }
}
const boyunSon = s => 1 - yumusak(BOYUN_BAS + 1, BOYUN_SON, s);    // dönüş omuzda biter
// burundan s uzaktaki yerin başın dönüşünden aldığı pay
function boyunYon(b, s) {
  const u = sinirla((s - BOYUN_BAS) / (BOYUN_SON - BOYUN_BAS), 0, 1) * HALKA_N, i = min(HALKA_N - 1, floor(u));
  const a = i ? b.halka[i - 1] : b.aci;
  return (a + (b.halka[i] - a) * (u - i)) * boyunSon(s);
}
// boynun yana kayması (sahne birimi): baştan omuza yürüyen dalga; kafada ve gövdede sıfır
// Vedadaki duruş: `sn` canavar iskelenin önünde duralı geçen süre, v kurallardaki VEDA süreleri.
// egim: başın öne eğilmesi (eksi: yukarı kalkar); isik: ışığa ne kadar dönük (0-1); batis: suya ne kadar döndü (0-1)
function vedaPoz(sn, v) {
  const t1 = v.bekle, t2 = t1 + v.egil, t3 = t2 + v.bak;
  const egik = yumusak(t1, t1 + 1.8, sn) * (1 - yumusak(t2 - 0.4, t2 + 2, sn)), kalkik = yumusak(t2, t2 + 2.4, sn) * (1 - yumusak(t3, t3 + 2, sn));
  return { egim: 0.42 * egik - 0.10 * kalkik, isik: yumusak(t2 - 0.4, t2 + 1.6, sn), batis: yumusak(t3 + 0.3, t3 + v.don, sn) };
}
const kivrim = (s, t, guc) => guc * yumusak(BOYUN_BAS, 7.5, s) * (1 - yumusak(11, 15, s)) * sin(s * 0.85 - t * 1.5);

// ---------- girdap ----------
// Batan canavarın ardında çöken su: dar, derin bir göz ve çevresinde yayvan bir çanak. [derinlik, yarıçap]
const GIRDAP_SURE = 5.5, GIRDAP_R = 7;      // GIRDAP_R'den ötede yüzey düzdür
const CUKUR = [[1.25, 0.95], [0.75, 2.5]];
const cukurPay = yas => yas < 0 ? 0 : yumusak(0, 0.9, yas) * (1 - yumusak(2.4, GIRDAP_SURE, yas));
// girdabın ortasından u uzakta yüzeyin alçalması; aynı sayılardan üretilen CUKUR_GLSL ile birdir
const cukur = (u, yas) => cukurPay(yas) * CUKUR.reduce((t, [d, r]) => t + d * exp(-u * u / (r * r)), 0);
const CUKUR_GLSL = `
  float cukurPay(float yas) { return yas < 0.0 ? 0.0 : smoothstep(0.0, 0.9, yas)*(1.0 - smoothstep(2.4, ${GIRDAP_SURE.toFixed(2)}, yas)); }
  // x: alçalma, y: dışa doğru eğim
  vec2 cukur(float u, float yas) {
    vec2 t = vec2(0.0);
    ${CUKUR.map(([d, r]) => `{ float e = ${d.toFixed(3)}*exp(-u*u*${(1 / (r * r)).toFixed(5)}); t += e*vec2(1.0, u*${(2 / (r * r)).toFixed(5)}); }`).join(' ')}
    return t*cukurPay(yas);
  }`;

// ---------- damla ----------
const G = 9.8;
// y yüksekliğinden vy hızıyla atılan damlanın suya düşme süresi
const dusme = (y, vy) => (vy + sqrt(max(0, vy * vy + 2 * G * max(0, y)))) / G;
// Suya vuran bir şeyin çevresine saçılan damlalar: [x, y, z, hx, hy, hz, gecikme, ömür, boy]
function sacilan({ x, y, z, adet, guc, yaricap, tohum }) {
  const r = tohumlu(tohum);
  return Array.from({ length: adet }, () => {
    const a = r() * 2 * PI, u = yaricap * (0.5 + 0.5 * r()), yan = guc * (0.15 + 0.4 * r()), yukari = guc * (0.45 + 0.75 * r());
    return [x + cos(a) * u, y, z + sin(a) * u, cos(a) * yan, yukari, sin(a) * yan, r() * 0.12, dusme(0, yukari), 0.006 + 0.010 * r() ** 2 + 0.001 * guc];
  });
}

const DAMLA_N = 720;
// Damlaların yeri gölgelendiricide doğuş anından hesaplanır: her karede yalnızca yeni doğanlar yazılır.
function kur(T, { uT, uIsik }) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = DAMLA_N;
  const [yer, hiz, omur] = ['aYer', 'aHiz', 'aOmur'].map(ad => {
    const a = new T.InstancedBufferAttribute(new Float32Array(DAMLA_N * 3), 3).setUsage(T.DynamicDrawUsage);
    g.setAttribute(ad, a);
    return a;
  });
  const o = new T.Mesh(g, new T.ShaderMaterial({
    uniforms: { uT, uIsik }, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uT; uniform vec4 uIsik[10];
      attribute vec3 aYer, aHiz, aOmur; varying vec2 vK; varying vec4 vRenk;
      void main() {
        float yas = uT - aOmur.x;
        vK = position.xy; vRenk = vec4(0.0);
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);                 // ölü damla ekranın dışında
        if (aOmur.y <= 0.0 || yas < 0.0 || yas > aOmur.y) return;
        vec3 w = aYer + aHiz*yas - vec3(0.0, ${(G / 2).toFixed(2)}*yas*yas, 0.0), h = aHiz - vec3(0.0, ${G.toFixed(2)}*yas, 0.0);
        vec4 m = viewMatrix*vec4(w, 1.0);
        vec2 yon = (viewMatrix*vec4(h, 0.0)).xy; float hizi = length(yon);
        yon = hizi > 0.01 ? yon/hizi : vec2(0.0, 1.0);
        float uzak = -m.z, en = max(aOmur.z, uzak*0.0013);      // bir noktadan ince olmasın, onun yerine solsun
        m.xy += (vec2(yon.y, -yon.x)*position.x + yon*position.y*(1.0 + hizi*0.8))*en;
        gl_Position = projectionMatrix*m;
        float sicak = 0.0;
        for (int i = 0; i < 10; i++) { vec3 f = w - uIsik[i].xwy; sicak += uIsik[i].z*exp(-dot(f, f)*0.06); }
        vRenk = vec4(vec3(0.46, 0.61, 0.74) + vec3(0.10, -0.08, -0.36)*min(sicak*5.0, 1.0),
          mix(0.50, 0.80, smoothstep(0.016, 0.03, aOmur.z))*min(1.0, aOmur.z/en)*(1.0 - smoothstep(50.0, 110.0, uzak))*smoothstep(0.0, 0.04, yas));
      }`,
    fragmentShader: `
      varying vec2 vK; varying vec4 vRenk;
      void main() {
        float u = dot(vK, vK);
        if (u > 1.0) discard;
        gl_FragColor = vec4(vRenk.rgb*(0.7 + 0.7*(1.0 - u)), vRenk.a*(1.0 - u));
      }`,
  }));
  o.frustumCulled = false;
  o.renderOrder = 0.5;      // sudan sonra
  let sira = 0;
  function at(t, damlalar) {
    if (!damlalar.length) return;
    for (const [x, y, z, hx, hy, hz, gecikme, sure, boy] of damlalar) {
      yer.setXYZ(sira, x, y, z); hiz.setXYZ(sira, hx, hy, hz); omur.setXYZ(sira, t + gecikme, sure, boy);
      sira = (sira + 1) % DAMLA_N;
    }
    yer.needsUpdate = hiz.needsUpdate = omur.needsUpdate = true;
  }
  function sil() { omur.array.fill(0); omur.needsUpdate = true; sira = 0; }
  return { ag: o, at, sil };
}

return { KIRP_ARA, KIRP_SURE, BOYUN_BAS, BOYUN_SON, G, tohumlu, titre, kirp, boyunYap, boyunAdim, boyunYon, boyunSon, kivrim, vedaPoz, GIRDAP_SURE, GIRDAP_R, CUKUR_GLSL, cukur, dusme, sacilan, kur };
})();

if (typeof module !== 'undefined') module.exports = Nefes;
