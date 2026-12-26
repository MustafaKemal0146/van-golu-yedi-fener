/* Van Gölü: Yedi Fener — fırtına ve sonrası: yağmur, suya düşen damlaların halkaları, uzak şimşek
   ve yedi fener yanınca göğe uzanan ışıklar. Rüzgârın ve şimşeğin zamanı kurallar.js'dedir. */
'use strict';

const Firtina = (() => {
const { max, min } = Math;
const yumusak = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Şimşeğin `yas` saniye sonraki gücü (0-1). Tek ve yumuşak bir kabarıp sönmedir: ne çakar gibi parlar ne yanıp söner
const SIMSEK_SURE = 3.4;
const simsek = yas => yumusak(0, 0.9, yas) * (1 - yumusak(1.0, SIMSEK_SURE, yas));

// yağan damlaların kapladığı, kamerayla gezen kutu; çizgi sayısı ve düşme hızı
const KUTU = [34, 17, 34], DAMLA = 2600, DUSME = 15;
// kutu içinde sarılan toplam kayma; hız değişse de damlalar sıçramaz
const kaydir = (kay, hiz, dt) => kay.map((k, i) => (((k + hiz[i] * dt) % KUTU[i]) + KUTU[i]) % KUTU[i]);

// Suya düşen damlaların halkaları. Su bölmelere ayrılır, her bölmeye sırayla bir damla düşer; halka bölmesinden taşmaz.
// xy yüzeyin eğimi, z damlanın değdiği andaki küçük parıltı. karma() suyun gölgelendiricisindendir
const HALKA_GLSL = `
  vec3 yagmurHalka(vec2 p, float guc) {
    vec3 t = vec3(0.0);
    for (int k = 0; k < 3; k++) {
      float boy = 1.25 + 0.55*float(k), a = 0.6 + float(k)*1.1;
      vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a))*p/boy + 13.0*float(k), i = floor(q);
      float r = karma(i + 3.0*float(k)), faz = uT*(0.85 + 0.5*r) + r*9.0, tur = mod(floor(faz), 61.0), f = fract(faz);
      if (karma(i + tur*1.7 + 5.0) > guc) continue;
      vec2 d = (fract(q) - 0.34 - 0.32*vec2(karma(i + tur), karma(i - tur + 23.0)))*boy;
      float u = length(d), x = (u - f*0.32*boy)/(0.035 + 0.045*f), son = (1.0 - f)*(1.0 - f);
      // d bölmenin dönük eksenindedir; eğim suyunkine geri çevrilir
      t.xy += mat2(cos(a), -sin(a), sin(a), cos(a))*d/max(u, 0.001)*exp(-x*x)*sin(x*2.2 + 0.6)*son;
      t.z += exp(-pow(u/0.05, 2.0))*exp(-f*8.0) + 0.55*exp(-x*x)*son*(1.0 - smoothstep(0.3, 0.9, f));
    }
    return t;
  }`;

// uT: zaman; haleler gibi toplanarak çizilir. fenerler: [{ x, z }], orta: alevin yüksekliği
function kur(T, { uT, fenerler, orta }) {
  const parca = (n, ozellikler, malzeme) => {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = n;
    for (const [ad, dizi, boy] of ozellikler) g.setAttribute(ad, new T.InstancedBufferAttribute(new Float32Array(dizi), boy));
    const o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, ...malzeme }));
    o.frustumCulled = false;
    return o;
  };

  // ---- yağmur ----
  let t = 23;
  const r = () => (t = t * 16807 % 2147483647) / 2147483647;
  const yU = { uKay: { value: new T.Vector3() }, uHiz: { value: new T.Vector3(0, -DUSME, 0) }, uGuc: { value: 0 } };
  const yagmur = parca(DAMLA, [['aYer', Array.from({ length: DAMLA * 4 }, r), 4]], {
    uniforms: yU,
    vertexShader: `
      attribute vec4 aYer; uniform vec3 uKay, uHiz; uniform float uGuc; varying float vPay; varying vec2 vU;
      void main() {
        vec3 kutu = vec3(${KUTU.map(v => v.toFixed(1)).join()});
        vec3 p = mod(aYer.xyz*kutu + uKay - cameraPosition, kutu) - kutu*0.5 + cameraPosition;
        float u = distance(p, cameraPosition);
        vec3 yon = normalize(uHiz), yan = normalize(cross(yon, cameraPosition - p));
        // uzaktaki damla pikselden ince kalıp titremesin
        p += yon*(position.y - 0.5)*(0.45 + 0.35*aYer.w) + yan*position.x*max(0.0055, u*0.0010);
        vPay = step(aYer.w, uGuc)*smoothstep(1.2, 3.5, u)*(1.0 - smoothstep(9.0, 17.0, u))*smoothstep(-0.1, 0.4, p.y);
        vU = position.xy;
        gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
      }`,
    fragmentShader: `
      varying float vPay; varying vec2 vU;
      void main() { gl_FragColor = vec4(vec3(0.50, 0.62, 0.76)*0.30*vPay*(1.0 - vU.x*vU.x)*sin(vU.y*3.1416), 1.0); }`,
  });

  // ---- göğe uzanan ışıklar: her fenerin üstünde yukarı doğru genişleyip sönen, kameraya dönük bir sütun ----
  const iU = { uT, uGuc: { value: 0 } };
  const isiklar = parca(fenerler.length, [['aYer', fenerler.flatMap(({ x, z }, i) => [x, z, i]), 3]], {
    uniforms: iU,
    vertexShader: `
      attribute vec3 aYer; varying vec2 vU; varying float vSira, vUzak;
      void main() {
        vec2 b = cameraPosition.xz - aYer.xy; vUzak = length(b); b /= max(vUzak, 0.01);
        vU = position.xy; vSira = aYer.z;
        float en = mix(1.1, 15.0, position.y) + vUzak*0.008;
        gl_Position = projectionMatrix*viewMatrix*vec4(aYer.x - b.y*position.x*en, ${orta.toFixed(2)} + position.y*240.0, aYer.y + b.x*position.x*en, 1.0);
      }`,
    fragmentShader: `
      uniform float uT, uGuc; varying vec2 vU; varying float vSira, vUzak;
      void main() {
        // fenerler sırayla uzanır
        float varan = clamp(uGuc*1.7 - vSira*0.1, 0.0, 1.0), y = vU.y, x2 = vU.x*vU.x;
        float boyunca = pow(1.0 - y, 1.6)*(1.0 - smoothstep(varan*1.1 - 0.12, varan*1.1, y))*smoothstep(0.0, 0.004, y);
        float en = 0.50*exp(-x2*16.0) + 0.42*exp(-x2*3.0)*(1.0 - x2);
        float nefes = 0.92 + 0.08*sin(uT*0.9 + vSira*2.1 - y*7.0);
        gl_FragColor = vec4(vec3(1.0, 0.66, 0.30)*0.62*varan*en*boyunca*nefes*smoothstep(2.0, 14.0, vUzak), 1.0);
      }`,
  });
  isiklar.renderOrder = 1;

  let kay = [0, 0, 0];
  // guc: 0-1; ruzgar: { x, z }. sabit verilirse (vitrin) kayma yalnızca o ana bağlıdır
  function yagdir(guc, ruzgar, dt, sabit = null) {
    const hiz = [ruzgar.x * 2.6, -DUSME, ruzgar.z * 2.6];
    kay = sabit === null ? kaydir(kay, hiz, dt) : kaydir([0, 0, 0], hiz, sabit);
    yU.uKay.value.fromArray(kay);
    yU.uHiz.value.fromArray(hiz);
    yU.uGuc.value = guc;
    yagmur.visible = guc > 0.01;
  }
  function uzat(guc) {
    iU.uGuc.value = guc;
    isiklar.visible = guc > 0;
  }
  return { yagmur, isiklar, yagdir, uzat };
}

return { SIMSEK_SURE, simsek, KUTU, kaydir, HALKA_GLSL, kur };
})();

if (typeof module !== 'undefined') module.exports = Firtina;
