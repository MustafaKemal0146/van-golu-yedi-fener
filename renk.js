/* Van Gölü: Yedi Fener — son renk geçişi: ışıltı ve film eğrisi.
   sis.js resmi bir dokuya yazar; dokunun saydamlık kanalı o noktanın ne kadar ışıdığını tutar (ISIYAN).
   Işıyan yerler küçülen dokularda yayılıp resme eklenir, sonra bütün resim film eğrisinden geçer. */
'use strict';

const Renk = (() => {
const POZ = 2.05;        // eğriden önceki pozlama; karanlığı açan asıl sayı
const BEYAZ = 3.4;       // pozlamadan sonra tam beyaza karşılık gelen ışık; eğri parlakları buna doğru yavaşça yatırır
const KONTRAST = 0.30;   // S eğrisinin payı
const GUC = 1.15;        // ışıltının resme eklenen payı
const EN_KUCUK = 17;     // ışıltının en küçük dokusunun yaklaşık boyu; yayılma ekran boyuna göre hep aynı kalsın

// ışıltı dokularının boyları: her basamak bir öncekinin yarısı
function basamaklar(en, boy) {
  const n = Math.max(2, Math.round(Math.log2(boy / EN_KUCUK)));
  return Array.from({ length: n }, (_, i) => [en, boy].map(v => Math.max(1, Math.ceil(v / 2 ** (i + 1)))));
}

// Ekrandaki bir gri tonun (0-1) eğriden sonraki hâli; gölgelendirici aynı sayılarla kurulur
function egri(v) {
  const x = Math.pow(v, 2.2) * POZ;
  const y = Math.pow(Math.min(1, x * (1 + x / (BEYAZ * BEYAZ)) / (1 + x)), 1 / 2.2);
  return y + (y * y * (3 - 2 * y) - y) * KONTRAST;
}

const s = v => v.toFixed(5);
const TEPE = 'varying vec2 vU; void main() { vU = position.xy*0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// Yalnızca parlak VE sıcak renkli yer ışır: fener, pencere, canavarın gözü. Ay, kar ve ay yolu renksiz olduğu için ışımaz.
const ISIYAN = `
  float isiyan(vec3 r) {
    float enCok = max(r.r, r.g);
    return smoothstep(0.62, 0.95, enCok) * smoothstep(0.24, 0.50, enCok - r.b);
  }`;

const SEC = `
  uniform sampler2D uKaynak; varying vec2 vU;
  void main() {
    // dört noktanın her biri ayrı tartılır ki ince bir ışık küçülürken kırpışmasın
    ivec2 k = ivec2(gl_FragCoord.xy)*2, son = textureSize(uKaynak, 0) - 1; vec3 t = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      vec4 r = texelFetch(uKaynak, min(k + ivec2(i & 1, i >> 1), son), 0);
      t += pow(max(r.rgb, 0.0), vec3(2.2))*r.a;
    }
    gl_FragColor = vec4(t*0.25, 1.0);
  }`;
const KUCULT = `
  uniform sampler2D uKaynak; varying vec2 vU;
  void main() {
    vec2 a = 1.0/vec2(textureSize(uKaynak, 0)); vec3 t = texture2D(uKaynak, vU).rgb*4.0;
    for (int i = 0; i < 4; i++) {
      vec2 y = vec2(i & 1, i >> 1)*2.0 - 1.0;
      t += texture2D(uKaynak, vU + y*a).rgb*2.0 + texture2D(uKaynak, vU + (i < 2 ? vec2(y.x, 0.0) : vec2(0.0, y.x))*a*2.0).rgb;
    }
    gl_FragColor = vec4(t/16.0, 1.0);
  }`;
// küçük dokudan büyüğe: geniş yayılma dar olanın üstüne eklenir
const BUYUT = `
  uniform sampler2D uKaynak, uIri; varying vec2 vU;
  void main() {
    vec2 a = 1.0/vec2(textureSize(uIri, 0)); vec3 t = vec3(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++)
      t += texture2D(uIri, vU + vec2(x, y)*a).rgb * float((2 - abs(x))*(2 - abs(y)));
    gl_FragColor = vec4(texture2D(uKaynak, vU).rgb*0.55 + t/16.0, 1.0);
  }`;
const SON = `
  uniform sampler2D uKaynak, uIri; uniform float uOrtu; varying vec2 vU;
  void main() {
    vec3 r = pow(max(texelFetch(uKaynak, ivec2(gl_FragCoord.xy), 0).rgb, 0.0), vec3(2.2));
    r += texture2D(uIri, vU).rgb*vec3(1.0, 0.80, 0.62)*${s(GUC)};
    // film eğrisi: karanlık açılır, parlaklar kırpılmadan beyaza yatar
    r *= ${s(POZ)}*mix(1.0, 0.34, uOrtu);      // kayığın feneri örtülüyken göz önünü zor seçer
    r = pow(min(r*(1.0 + r/${s(BEYAZ * BEYAZ)})/(1.0 + r), 1.0), vec3(1.0/2.2));
    r += (r*r*(3.0 - 2.0*r) - r)*${s(KONTRAST)};
    // gölgeler mavi yeşile, sıcak ışıklar turuncuya çekilir; ayın ve karın beyazına dokunulmaz
    float isik = dot(r, vec3(0.25, 0.62, 0.13)), golge = 1.0 - smoothstep(0.05, 0.62, isik);
    r *= mix(vec3(1.0), vec3(0.74, 1.07, 1.05), golge*(1.0 - smoothstep(0.0, 0.14, r.r - r.b)));
    r += vec3(0.004, 0.020, 0.026)*golge;
    r *= mix(vec3(1.0), vec3(1.07, 0.97, 0.80), smoothstep(0.05, 0.40, r.r - r.b));
    // mercek gibi: köşeler hafifçe koyulur, göz ortada kalır
    vec2 q = vU - vec2(0.55, 0.52);
    r *= 1.0 - 0.34*smoothstep(0.08, 0.50, dot(q, q));
    r *= 1.0 - 0.70*uOrtu*smoothstep(0.02, 0.32, dot(q, q));
    // koyu geçişlerde renk basamakları görünmesin
    r += (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5)/255.0;
    gl_FragColor = vec4(r, 1.0);
  }`;

function kur(T, { renderer }) {
  const hedefYap = suzgec => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, minFilter: suzgec, magFilter: suzgec, depthBuffer: false });
  const resim = hedefYap(T.NearestFilter);
  let inen = [], cikan = [];
  const malzeme = fragmentShader => new T.ShaderMaterial({
    uniforms: { uKaynak: { value: null }, uIri: { value: null }, uOrtu: { value: 0 } }, vertexShader: TEPE, fragmentShader, depthTest: false, depthWrite: false,
  });
  const [sec, kucult, buyut, son] = [SEC, KUCULT, BUYUT, SON].map(malzeme);
  const kare = new T.Mesh(new T.PlaneGeometry(2, 2)), sahne = new T.Scene(), kam = new T.Camera(), ekran = new T.Vector2();
  kare.frustumCulled = false;
  sahne.add(kare);
  const gecis = (m, hedef, kaynak, iri = null) => {
    m.uniforms.uKaynak.value = kaynak.texture;
    m.uniforms.uIri.value = iri && iri.texture;
    kare.material = m;
    renderer.setRenderTarget(hedef);
    renderer.render(sahne, kam);
  };

  // resmin yazılacağı doku, ekranın o anki boyunda
  function hedef() {
    const { x: en, y: boy } = renderer.getDrawingBufferSize(ekran);
    if (resim.width !== en || resim.height !== boy) {
      resim.setSize(en, boy);
      for (const h of [...inen, ...cikan]) h.dispose();
      const boylar = basamaklar(en, boy), yap = b => { const h = hedefYap(T.LinearFilter); h.setSize(...b); return h; };
      inen = boylar.map(yap);
      cikan = boylar.slice(0, -1).map(yap);
    }
    return resim;
  }
  // ortu: 0 açık, 1 kayığın feneri örtülü
  function ciz(ortu = 0) {
    son.uniforms.uOrtu.value = ortu;
    gecis(sec, inen[0], resim);
    for (let i = 1; i < inen.length; i++) gecis(kucult, inen[i], inen[i - 1]);
    let iri = inen[inen.length - 1];
    for (let i = cikan.length - 1; i >= 0; i--) { gecis(buyut, cikan[i], inen[i], iri); iri = cikan[i]; }
    gecis(son, null, resim, iri);
  }
  return { hedef, ciz };
}

return { ISIYAN, basamaklar, egri, kur };
})();

if (typeof module !== 'undefined') module.exports = Renk;
