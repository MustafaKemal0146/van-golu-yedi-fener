/* Van Gölü: Yedi Fener — su üstündeki sis.
   Sahne önce derinliğiyle birlikte bir dokuya çizilir. Sonra yarım çözünürlükte, her noktadan göz ışını boyunca
   sahnenin derinliğine kadar yürünür ve yoldaki sis toplanır. Sonuç, derinliğe bakan bir büyütmeyle resmin üstüne biner. */
'use strict';

const Sis = (() => {
const ORAN = 0.5;       // sisin ekrana göre çözünürlüğü
const KALIN = 2.3;      // yoğun sis tabakası: her bu kadar yükselişte yoğunluk e kat azalır
const TAVAN = 15;       // bunun üstünde yoğun sis yok sayılır
const YOGUN = 0.048;    // su yüzeyinde, birim yol başına ortalama sönüm
const PUS_KALIN = 55;   // huzmelerin göründüğü ince pus çok daha yükseğe çıkar
const PUS_YOGUN = 0.0016;
const PUS_TAVAN = 150;
const TABAN = 0.34;     // en kalın sisin ardından bile geçen ışık; dağlar solar ama kaybolmaz
const KALE = [165, -140, -20];   // kalenin x'i ve kapladığı z aralığı (cevre.js'deki KULELER)
const N = 64;           // gürültü dokusunun bir kenarı

const boyut = (en, boy) => [en, boy].map(v => Math.max(1, Math.ceil(v * ORAN)));

// Yatay katmanlar arasında ortalama yoğunluk ve bir ışının sisten geçen payı; gölgelendirici aynı sayılarla kurulur
const yogunluk = y => YOGUN * Math.exp(-Math.max(y, 0) / KALIN) + PUS_YOGUN * Math.exp(-Math.max(y, 0) / PUS_KALIN);
const gecen = kalinlik => TABAN + (1 - TABAN) * Math.exp(-kalinlik);

// kenarları birbirine bağlanan üç boyutlu gürültü; kendi tohumuyla, her açılışta aynı
function gurultu() {
  let t = 11;
  const r = () => (t = t * 16807 % 2147483647) / 2147483647;
  const top = new Float32Array(N * N * N);
  for (const [k, guc] of [[4, 0.5], [8, 0.28], [16, 0.15], [32, 0.07]]) {
    const d = Float32Array.from({ length: k * k * k }, r), adim = N / k;
    const alt = i => i / adim | 0, pay = i => { const f = (i / adim) % 1; return f * f * (3 - 2 * f); };
    for (let z = 0, n = 0; z < N; z++) for (let y = 0; y < N; y++) {
      const z0 = alt(z) * k * k, z1 = (alt(z) + 1) % k * k * k, y0 = alt(y) * k, y1 = (alt(y) + 1) % k * k, fz = pay(z), fy = pay(y);
      for (let x = 0; x < N; x++, n++) {
        const x0 = alt(x), x1 = (x0 + 1) % k, fx = pay(x);
        const c = (a, b) => d[a + b + x0] * (1 - fx) + d[a + b + x1] * fx;
        top[n] += guc * ((c(z0, y0) * (1 - fy) + c(z0, y1) * fy) * (1 - fz) + (c(z1, y0) * (1 - fy) + c(z1, y1) * fy) * fz);
      }
    }
  }
  return Uint8Array.from(top, v => Math.max(0, Math.min(255, v * 255)));
}

const s = v => v.toFixed(5);
const TEPE = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
// yarım çözünürlükteki bir noktanın derinliği; her geçiş aynı ekran noktasını okur
const derinlikGLSL = `
  uniform sampler2D uDerin; uniform vec2 uYakinUzak;
  float hamDerin(ivec2 k) { return texelFetch(uDerin, clamp(k, ivec2(0), textureSize(uDerin, 0) - 1), 0).r; }
  float uzaklik(float d) { return uYakinUzak.x*uYakinUzak.y / (uYakinUzak.y - d*(uYakinUzak.y - uYakinUzak.x)); }
  // iki uzaklık aynı yüzeye mi ait
  float yakinlik(float a, float b) { return 1.0 / (0.002 + abs(a - b)/min(a, b)); }`;

const YURU = `
  precision highp sampler3D;
  uniform sampler3D uGur; uniform mat4 uTers; uniform vec3 uGoz, uAy; uniform float uT, uGuc, uPay, uBulut, uTohum; uniform vec4 uIsik[10], uSimsek;
  ${derinlikGLSL}
  float gur(vec3 p, float kat) { return textureLod(uGur, p, kat).r; }
  // Birbirine ters kayan iki katman: biri suya yakın ağır yığınlar, öbürü daha yüksekte ince şeritler.
  // Kayma yüksekliğe bağlanmaz; bağlansaydı katmanlar zamanla sonsuza dek sıkışırdı.
  float yogun(vec3 p, float kat) {
    float y = max(p.y, 0.0);
    float a = gur(vec3(p.x/95.0 - uT*0.0095, y/17.0 + uT*0.002, p.z/95.0 + uT*0.0042), kat);
    float b = gur(vec3(p.z/41.0 + uT*0.0120, y/7.0 + 0.37, p.x/41.0 + uT*0.0170), kat + 1.0);
    float alcak = smoothstep(0.38, 0.62, a*0.68 + b*0.32), serit = smoothstep(0.50, 0.70, a*0.3 + b*0.7);
    return uPay*${s(YOGUN)}*(exp(-y/${s(KALIN)})*(0.12 + 1.6*alcak) + 0.50*exp(-y/5.0)*serit);
  }
  // ışının [0, son] parçasının y = tavan altında kalan bölümü
  vec2 dilim(vec3 yon, float son, float tavan) {
    float t = (tavan - uGoz.y) / (abs(yon.y) < 1e-4 ? 1e-4 : yon.y);
    if (uGoz.y > tavan) return yon.y < 0.0 ? vec2(min(t, son), son) : vec2(0.0);
    return vec2(0.0, yon.y > 0.0 ? min(t, son) : son);
  }
  void main() {
    ivec2 k = ivec2(gl_FragCoord.xy), m = k & 3;
    ivec2 tam = min(k*2, textureSize(uDerin, 0) - 1);
    float d = hamDerin(tam);
    vec4 w = uTers * vec4((vec2(tam) + 0.5) / vec2(textureSize(uDerin, 0))*2.0 - 1.0, d*2.0 - 1.0, 1.0);
    vec3 yon = w.xyz/w.w - uGoz;
    float son = length(yon); yon /= son;
    // 4x4'lük sıralı kaydırma: adımlar arasındaki bantları dağıtır, sonraki bulandırma da tam olarak siler
    int x = m.x ^ m.y;
    float kay = (float(((x & 1) << 3) | ((m.y & 1) << 2) | (x & 2) | ((m.y & 2) >> 1)) + 0.5) / 16.0;
    float ayaBak = max(dot(yon, uAy), 0.0);
    // ışın kaleye (doğu kıyısı) doğru gidiyorsa 1: oradaki sis incelir ki surlar uzaktan seçilsin
    float kaleZ = uGoz.z + yon.z/max(yon.x, 1e-3)*max(${s(KALE[0])} - uGoz.x, 0.0);
    float kaleye = smoothstep(0.05, 0.30, yon.x)*smoothstep(${s(KALE[1] - 45)}, ${s(KALE[1])}, kaleZ)*(1.0 - smoothstep(${s(KALE[2])}, ${s(KALE[2] + 45)}, kaleZ));

    // --- suya yakın yoğun sis ---
    vec2 ar = dilim(yon, min(son, 620.0), ${s(TAVAN)});
    vec3 top = vec3(0.0); float kalin = 0.0, gec = 1.0, boy = ar.y - ar.x;
    vec3 koyu = vec3(0.150, 0.215, 0.315), acik = mix(vec3(0.290, 0.380, 0.515), vec3(0.42, 0.50, 0.63), pow(ayaBak, 5.0));
    if (boy > 0.0) for (int i = 0; i < SIS_ADIM; i++) {
      float u = (float(i) + kay)/float(SIS_ADIM), t = ar.x + boy*u*u, dt = boy*2.0*u/float(SIS_ADIM);
      vec3 p = uGoz + yon*t;
      // kayığın çevresi açık kalır, uzaklaştıkça sis kapanır
      float y = yogun(p, log2(max(t/90.0, 1.0))) * smoothstep(3.0, 26.0, t);
      // uzakta, en çok da köyün ve batı kıyısının önünde incelir; su çizgisindeki alçak şerit kalır
      float bati = smoothstep(15.0, -60.0, p.x);
      y *= 1.0 - smoothstep(60.0, 170.0, t)*mix(0.25, 0.55 + 0.25*smoothstep(0.5, 4.0, p.y), bati);
      y *= 1.0 - 0.85*kaleye*smoothstep(14.0, 60.0, t);
      float a = 1.0 - exp(-y*dt);
      // üst katmanlar ay ışığını alır, dipteki sis kendi gölgesinde kalır
      top += gec*a*mix(koyu, acik, min(1.0, clamp(p.y/6.0, 0.0, 1.0)*0.5 + 0.75*smoothstep(0.1, 1.1, y/${s(YOGUN)})));
      gec *= 1.0 - a; kalin += y*dt;
    }

    // --- ince pus ve aydan inen huzmeler: bulut aralıklarından geçen ışık, ay yönünde eğik sütunlar hâlinde iner ---
    ar = dilim(yon, min(son, 520.0), ${s(PUS_TAVAN)}); boy = ar.y - ar.x;
    float huzme = 0.0, pus = 0.0;
    if (boy > 0.0) for (int i = 0; i < PUS_ADIM; i++) {
      float u = (float(i) + kay)/float(PUS_ADIM), t = ar.x + boy*u*u, dt = boy*2.0*u/float(PUS_ADIM);
      vec3 p = uGoz + yon*t;
      float a = ${s(PUS_YOGUN)}*exp(-max(p.y, 0.0)/${s(PUS_KALIN)})*dt*min(uPay, 1.0);
      vec2 yer = p.xz - uAy.xz/uAy.y*p.y;      // ışığın suya değeceği nokta
      float aralik = smoothstep(0.50, 0.62, gur(vec3(yer.x/85.0 + uT*0.0025, 0.31, yer.y/210.0), 1.0));
      pus += a; huzme += a*aralik;
    }
    // ışık en çok kendi yönünde saçılır: huzmeler aya bakınca belirir
    vec3 renk = top + vec3(0.13, 0.19, 0.30)*(1.0 - exp(-pus))*(0.35 + 0.65*gec);
    // Arkası gökse huzme tam görünür; ev, kıyı ve dağın önünde kısılır ki üstlerine mavi perde inmesin.
    huzme *= 1.0 - max(uBulut, 0.0);      // fırtınada ay bulutların ardındadır
    huzme *= d < 1.0 ? 0.22*(1.0 - 0.6*kaleye) : 1.0;
    // toplam bir sınıra yaslanır: uzun yolda üst üste binen huzmeler arkadaki köyü beyaza boğmasın
    renk += vec3(0.29, 0.36, 0.49)*(1.0 - exp(-huzme*(0.25 + 17.0*pow(ayaBak, 6.0))))*(0.35 + 0.65*gec);
    kalin += pus;

    // --- fenerler: ışının fenere en yakın geçtiği yer çevresinde 1/r² toplamı tam olarak alınır, adım sayısına bağlı değildir ---
    float ortalama = kalin/max(son, 1.0), sicak = 0.0;
    for (int i = 0; i < 10; i++) {
      if (uIsik[i].z <= 0.0) continue;
      vec3 f = vec3(uIsik[i].x, uIsik[i].w, uIsik[i].y) - uGoz;
      float t = dot(f, yon), h2 = max(dot(f, f) - t*t, 0.0) + 0.7, h = sqrt(h2);
      if (h > 26.0) continue;
      float isik = (atan((son - t)/h) + atan(t/h))/h * exp(-h2/130.0);
      vec3 p = uGoz + yon*clamp(t, 0.0, son);
      float sis = 0.35 + yogun(vec3(p.x, p.y*0.6, p.z), 0.0)/${s(YOGUN)};
      sicak += uIsik[i].z*isik*sis*exp(-ortalama*0.5*max(t, 0.0));
    }
    // sisin mavisi fenerin yanında turuncuya döner
    float don = 1.0 - exp(-sicak*0.9);
    renk = mix(renk, renk*vec3(1.5, 0.85, 0.35), don) + vec3(0.80, 0.37, 0.085)*don*0.62;

    // --- uzak şimşek: yalnızca uSimsek.w'den ötedeki havayı aydınlatır; daha yakındaki canavar önünde karanlık kalır ---
    if (uSimsek.z > 0.0) {
      vec2 yatay = normalize(yon.xz);
      float yandan = yatay.x*uSimsek.y - yatay.y*uSimsek.x, onde = step(0.0, dot(yatay, uSimsek.xy)), y = max(yon.y, 0.0);
      float parlak = exp(-yandan*yandan*9.0)*exp(-y*3.0)*(0.75 + 0.5*gur(vec3(yandan*0.9, y*1.4, uTohum), 1.0));
      renk += vec3(0.30, 0.36, 0.47)*uSimsek.z*onde*parlak*smoothstep(uSimsek.w, uSimsek.w*1.25 + 25.0, son);
    }

    gl_FragColor = vec4(renk, ${s(TABAN)} + ${s(1 - TABAN)}*exp(-kalin));
    gl_FragColor = mix(vec4(0.0, 0.0, 0.0, 1.0), gl_FragColor, uGuc);
  }`;

const BULANDIR = `
  uniform sampler2D uSis; ${derinlikGLSL}
  void main() {
    ivec2 k = ivec2(gl_FragCoord.xy), son = textureSize(uSis, 0) - 1;
    float u = uzaklik(hamDerin(k*2)), a = 0.0; vec4 t = vec4(0.0);
    for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) {
      ivec2 q = clamp(k + ivec2(x, y), ivec2(0), son);
      float g = min(yakinlik(u, uzaklik(hamDerin(q*2))), 10.0);   // %10'a kadar fark aynı yüzey sayılır
      t += texelFetch(uSis, q, 0)*g; a += g;
    }
    gl_FragColor = t/a;
  }`;

// saydamlık kanalına ışıma payı yazılır (renk.js): sisin ardındaki ışık daha az ışır
const birlestirGLSL = isiyan => `
  uniform sampler2D uSis, uRenk; uniform float uGuc; ${derinlikGLSL} ${isiyan}
  void main() {
    ivec2 k = ivec2(gl_FragCoord.xy);
    vec3 renk = texelFetch(uRenk, k, 0).rgb; float isima = isiyan(renk);
    if (uGuc > 0.0) {
      // dört komşu sis noktasından derinliği bu noktaya benzeyenler ağır basar: sis nesnelerin kenarından taşmaz
      ivec2 i = k/2, son = textureSize(uSis, 0) - 1; vec2 f = vec2(k - i*2)*0.5;
      float u = uzaklik(hamDerin(k)), a = 0.0; vec4 t = vec4(0.0);
      for (int n = 0; n < 4; n++) {
        ivec2 o = ivec2(n & 1, n >> 1), q = min(i + o, son);
        vec2 b = mix(1.0 - f, f, vec2(o));
        float g = (b.x*b.y + 0.01)*yakinlik(u, uzaklik(hamDerin(q*2)));
        t += texelFetch(uSis, q, 0)*g; a += g;
      }
      t /= a;
      // ışıyan yer sisi biraz deler: uzaktaki pencereler solup griye dönmez
      renk = renk*mix(t.a, 1.0, isima*0.6) + t.rgb*(1.0 - isima*0.6); isima *= mix(t.a, 1.0, 0.4);
    }
    gl_FragColor = vec4(renk, isima);
  }`;

// dokuyaCiz(hedef, kamera): sahneyi ekrandaki renkleriyle hedefe çizer
// hava: uPay (sisin yoğunluk çarpanı), uBulut (fırtına 1, açık gök eksi), uSimsek (yönü x, z, gücü, ötesini aydınlattığı uzaklık), uTohum
function kur(T, { renderer, dokuyaCiz, ayYonu, uT, uIsik, isiyan, hava }) {
  // Kenar yumuşatma burada yapılır; tuvale yalnızca renk.js'deki son geçiş yazılır.
  // RGBA8 açıkça istenir ki çok örnekli tampon ile doku aynı biçimde olsun ve renkler ekrana yazılan sayılar olarak kalsın.
  const sahne = new T.WebGLRenderTarget(1, 1, { samples: 4, colorSpace: T.SRGBColorSpace, depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType) });
  sahne.texture.internalFormat = 'RGBA8';
  sahne.isXRRenderTarget = true;     // nedeni yansima.js'de
  const [ham, duz] = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false,
  }));

  const gur = new T.Data3DTexture(gurultu(), N, N, N);
  Object.assign(gur, { format: T.RedFormat, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter,
    wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, wrapR: T.RepeatWrapping, unpackAlignment: 1, generateMipmaps: true, needsUpdate: true });

  const uGuc = { value: 1 }, ters = new T.Matrix4(), goz = new T.Vector3(), yakinUzak = new T.Vector2(), ekran = new T.Vector2();
  const ortak = { uDerin: { value: sahne.depthTexture }, uYakinUzak: { value: yakinUzak }, uGuc };
  const malzeme = (fragmentShader, ek) => new T.ShaderMaterial({ uniforms: { ...ortak, ...ek }, vertexShader: TEPE, fragmentShader, depthTest: false, depthWrite: false });
  const yuru = malzeme(YURU, { uGur: { value: gur }, uTers: { value: ters }, uGoz: { value: goz }, uAy: { value: ayYonu }, uT, uIsik, ...hava });
  yuru.defines = { SIS_ADIM: 26, PUS_ADIM: 16 };
  const bulandir = malzeme(BULANDIR, { uSis: { value: ham.texture } });
  const birlestir = malzeme(birlestirGLSL(isiyan), { uSis: { value: duz.texture }, uRenk: { value: sahne.texture } });

  const kare = new T.Mesh(new T.PlaneGeometry(2, 2)), kareSahne = new T.Scene(), kam = new T.Camera();
  kare.frustumCulled = false;
  kareSahne.add(kare);
  const gecis = (m, hedef) => {
    kare.material = m;
    renderer.setRenderTarget(hedef);
    renderer.render(kareSahne, kam);
  };

  function ciz(kamera, hedef) {
    const { x: en, y: boy } = renderer.getDrawingBufferSize(ekran);
    if (sahne.width !== en || sahne.height !== boy) {
      sahne.setSize(en, boy);
      for (const h of [ham, duz]) h.setSize(...boyut(en, boy));
    }
    dokuyaCiz(sahne, kamera);
    goz.setFromMatrixPosition(kamera.matrixWorld);
    uGuc.value = Math.max(0, Math.min(1, goz.y));     // su altında sis yok
    yakinUzak.set(kamera.near, kamera.far);
    if (uGuc.value > 0) {
      ters.multiplyMatrices(kamera.matrixWorld, kamera.projectionMatrixInverse);
      gecis(yuru, ham);
      gecis(bulandir, duz);
    }
    gecis(birlestir, hedef);
  }
  // grafik kademesi (grafik.js): kenar yumuşatma ve ışın üstündeki adımlar
  function kademe({ ornek, sis: [SIS_ADIM, PUS_ADIM] }) {
    if (sahne.samples !== ornek) { sahne.samples = ornek; sahne.dispose(); }
    yuru.defines = { SIS_ADIM, PUS_ADIM };
    yuru.needsUpdate = true;
  }
  return { ciz, kademe };
}

return { ORAN, TABAN, boyut, yogunluk, gecen, gurultu, kur };
})();

if (typeof module !== 'undefined') module.exports = Sis;
