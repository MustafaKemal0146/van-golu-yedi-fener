/* Van Gölü: Yedi Fener — ufuk: karlı dağlar, yıldızlar, ay ve parçalı bulutlar
   Dağların yüksekliği açılışta bir kez ekran kartında hesaplanır: sırtlı gürültünün üstüne, eğimin aktığı yönde
   yarıklar açan bir aşınma eklenir. Sonuç açı x uzaklık dokusudur; hem ağı yükseltir hem normali verir. */
'use strict';

const Ufuk = (() => {
const IC = 400, DIS = 880;            // dağ kuşağının başladığı ve bittiği uzaklık
const SUPHAN = [170, -540];           // kuzeydoğudaki büyük dağ
const EN = 4096, BOY = 256;           // dokunun açı ve uzaklık çözünürlüğü

const gurGLSL = `
  vec2 karma2(vec2 k) { vec3 a = fract(vec3(k.xyx)*vec3(0.1031, 0.1030, 0.0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz)*a.zy); }
  float gur(vec2 k) {
    vec2 i = floor(k), f = fract(k); f = f*f*f*(f*(f*6.0 - 15.0) + 10.0);
    return mix(mix(karma2(i).x, karma2(i + vec2(1.0, 0.0)).x, f.x), mix(karma2(i + vec2(0.0, 1.0)).x, karma2(i + vec2(1.0, 1.0)).x, f.x), f.y);
  }`;
const yukseklikGLSL = `
  ${gurGLSL}
  // aşınmadan önceki kaba biçim
  float taban(vec2 p) {
    float r = length(p), e = smoothstep(${IC.toFixed(1)}, 640.0, r)*(1.0 - 0.4*smoothstep(740.0, 880.0, r));
    vec2 q = p/150.0 + 40.0;
    q += 0.5*vec2(gur(q*0.9), gur(q*0.9 + 17.0));
    float a = 0.55, t = 0.0, w = 1.0;
    for (int i = 0; i < 4; i++) {
      float n = 1.0 - abs(2.0*gur(q) - 1.0);
      n *= n*w; w = clamp(n*1.7, 0.0, 1.0);
      t += n*a; a *= 0.45;
      q = mat2(0.8, 0.6, -0.6, 0.8)*q*2.07 + 5.0;
    }
    float h = e*(58.0 + 115.0*gur(p/260.0 + 11.0))*t;
    float u = length(p - vec2(${SUPHAN.map(v => v.toFixed(1)).join()}));
    float koni = 152.0*pow(max(0.0, 1.0 - u/255.0), 1.55);
    koni -= 9.0*exp(-u*u/260.0);                       // tepedeki sığ krater
    return max(h, koni) + 0.35*min(h, koni)*step(0.01, koni);
  }
  // eğim boyunca uzanan yarıklar: değer ve yönlü türevi
  vec3 yarik(vec2 p, vec2 yon) {
    vec2 ip = floor(p), fp = fract(p); vec3 t = vec3(0.0); float a = 0.0;
    for (int i = -2; i <= 1; i++) for (int j = -2; j <= 1; j++) {
      vec2 o = vec2(float(i), float(j)), f = fp + o - karma2(ip - o)*0.5;
      float w = exp(-dot(f, f)*2.0), m = dot(f, yon)*6.2832;
      a += w; t += vec3(cos(m), -sin(m)*yon)*w;
    }
    return t/a;
  }`;

function kur(T, { renderer, haleDoku, ayYonu, sis, uT, uBulut, uSimsek, uTohum }) {
  // ---- dağ dokusu ----
  const hedef = (tur, suz) => {
    const h = new T.WebGLRenderTarget(EN, BOY, { type: tur, format: T.RGBAFormat, minFilter: suz, magFilter: suz, depthBuffer: false, wrapS: T.RepeatWrapping });
    h.texture.generateMipmaps = false;
    return h;
  };
  const kaba = hedef(T.FloatType, T.NearestFilter), dokusu = hedef(T.HalfFloatType, T.LinearFilter);
  const kare = new T.Mesh(new T.PlaneGeometry(2, 2)), sahne = new T.Scene(), kam = new T.Camera();
  kare.frustumCulled = false;
  sahne.add(kare);
  const isle = (cikis, uniforms, fragmentShader) => {
    kare.material = new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader });
    renderer.setRenderTarget(cikis);
    renderer.render(sahne, kam);
    kare.material.dispose();
  };
  const yerGLSL = `vec2 yer(vec2 u) { float a = u.x*6.2831853, r = mix(${IC.toFixed(1)}, ${DIS.toFixed(1)}, u.y); return vec2(sin(a), -cos(a))*r; }`;
  isle(kaba, {}, `
    varying vec2 vU; ${yukseklikGLSL} ${yerGLSL}
    void main() {
      vec2 p = yer(vU); float h = taban(p);
      vec2 g = vec2(taban(p + vec2(1.5, 0.0)) - h, taban(p + vec2(0.0, 1.5)) - h)/1.5;
      float dik = length(g), guc = smoothstep(0.03, 0.4, dik)*smoothstep(0.0, 25.0, h);
      vec2 akis = vec2(g.y, -g.x)/max(dik, 0.001)*min(dik*1.7, 1.0);
      vec3 t = vec3(0.0); float a = 0.5, f = 1.0;
      for (int i = 0; i < 5; i++) {
        t += yarik(p/46.0*f, akis + vec2(t.z, -t.y)*0.75)*a*vec3(1.0, f, f);
        a *= 0.46; f *= 2.05;
      }
      gl_FragColor = vec4(h + t.x*15.0*guc - 6.0*(1.0 - smoothstep(0.0, 0.12, vU.y)), t.x*guc, 0.0, 1.0);
    }`);
  isle(dokusu, { uKaba: { value: kaba.texture } }, `
    varying vec2 vU; uniform sampler2D uKaba; ${yerGLSL}
    void main() {
      vec2 d = 1.0/vec2(${EN}.0, ${BOY}.0); vec4 o = texture2D(uKaba, vU);
      float r = mix(${IC.toFixed(1)}, ${DIS.toFixed(1)}, vU.y), a = vU.x*6.2831853;
      float yan = (texture2D(uKaba, vU + vec2(d.x, 0.0)).r - texture2D(uKaba, vU - vec2(d.x, 0.0)).r)/(2.0*d.x*6.2831853*r);
      float ileri = (texture2D(uKaba, vU + vec2(0.0, d.y)).r - texture2D(uKaba, vU - vec2(0.0, d.y)).r)/(2.0*d.y*${(DIS - IC).toFixed(1)});
      vec2 g = vec2(cos(a), sin(a))*yan + vec2(sin(a), -cos(a))*ileri;
      gl_FragColor = vec4(o.r, g, o.g);
    }`);
  renderer.setRenderTarget(null);
  kaba.dispose();
  kare.geometry.dispose();

  // ---- dağların ağı: sekiz dilim, görünmeyen dilim çizilmez ----
  const dag = new T.Group(), DILIM = 8, NA = 256, NR = 88;
  const dagMalzeme = new T.ShaderMaterial({
    uniforms: { uDag: { value: dokusu.texture }, uSis: { value: sis } },
    vertexShader: `
      uniform sampler2D uDag; varying vec2 vU; varying vec3 vW;
      void main() {
        vU = uv; vec3 p = position; p.y = texture2D(uDag, uv).r - 1.5; vW = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D uDag; uniform vec3 uSis; varying vec2 vU; varying vec3 vW; ${gurGLSL}
      void main() {
        vec4 d = texture2D(uDag, vU);
        vec3 n = normalize(vec3(-d.y, 1.0, -d.z));
        float ince = gur(vW.xz*0.35)*0.6 + gur(vW.xz*0.9)*0.4;
        n = normalize(n + 0.28*vec3(gur(vW.xz*0.55) - 0.5, 0.0, gur(vW.xz*0.55 + 31.0) - 0.5));
        // kar yüksekte ve yarıkların içinde tutunur, dik yüzden kayar
        float kar = smoothstep(16.0, 46.0, vW.y + (ince - 0.5)*22.0 - d.w*16.0)*smoothstep(0.50, 0.74, n.y + (ince - 0.5)*0.16);
        vec3 kaya = mix(vec3(0.050, 0.066, 0.100), vec3(0.085, 0.098, 0.130), ince);
        // ışık soldan: ay dağların arkasında kaldığı için sırtlar yandan aydınlanmış sayılır
        float isik = max(dot(n, normalize(vec3(-0.80, 0.46, 0.22))), 0.0), gok = 0.5 + 0.5*n.y;
        vec3 renk = mix(kaya*(0.45*gok + 1.5*isik), vec3(0.15, 0.23, 0.35)*0.62*gok + vec3(0.36, 0.46, 0.60)*isik*0.85, kar);
        renk *= 0.8 + 0.35*smoothstep(-0.4, 0.5, d.w);
        // uzaklık ve alçaklık pusu
        float u = length(cameraPosition - vW), pus = 0.24 + 0.36*smoothstep(400.0, 950.0, u);
        pus = mix(1.0, pus, smoothstep(-6.0, 52.0, vW.y));
        gl_FragColor = vec4(mix(renk, pow(uSis, vec3(1.0/2.2)), pus), 1.0);
      }`,
  });
  for (let q = 0; q < DILIM; q++) {
    const k = [], uv = [], dizin = [];
    for (let i = 0; i <= NA; i++) for (let j = 0; j <= NR; j++) {
      const u = (q + i / NA) / DILIM, v = j / NR, r = IC + (DIS - IC) * v;
      k.push(Math.sin(u * 2 * Math.PI) * r, 0, -Math.cos(u * 2 * Math.PI) * r);
      uv.push(u, v);
      if (i < NA && j < NR) { const a = i * (NR + 1) + j; dizin.push(a, a + NR + 1, a + 1, a + 1, a + NR + 1, a + NR + 2); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(k, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(dizin);
    g.computeBoundingSphere();
    g.boundingSphere.radius += 170;    // yükseklik gölgelendiricide eklenir
    const o = new T.Mesh(g, dagMalzeme);
    o.renderOrder = -1;
    dag.add(o);
  }

  // ---- gök: kamerayla birlikte taşınır; yıldız ve ay dağların arkasında kalsın diye en önce çizilir ----
  const gok = new T.Group();
  {
    let t = 7;
    const r = () => (t = t * 16807 % 2147483647) / 2147483647;
    const n = 1900, p = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, y = 0.03 + r() * 0.97, q = Math.sqrt(1 - y * y), k = 0.25 + 0.75 * r() ** 3;
      p.set([Math.cos(a) * q * 900, y * 900, Math.sin(a) * q * 900], i * 3);
      c.set([0.8 * k, 0.86 * k, k], i * 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    const ek = { fog: false, depthTest: false, depthWrite: false };
    const yildiz = new T.Points(g, new T.PointsMaterial({ vertexColors: true, size: 1.6, sizeAttenuation: false, ...ek }));
    yildiz.renderOrder = -4;
    // Ay görüntü düzlemine paralel düz bir disktir: küre ekranın kenarında perspektifle yumurta gibi uzardı.
    // Boyu derinliğe göre düzeltilir, ekranın her yerinde aynı büyüklükte kalır; üstü hep göğe bakar. Aynada da aynı yolla çizilir
    const ay = new T.Mesh(new T.CircleGeometry(1, 96), new T.ShaderMaterial({
      ...ek,
      vertexShader: `
        varying vec2 vP;
        void main() {
          vP = position.xy;
          vec4 m = modelViewMatrix*vec4(0.0, 0.0, 0.0, 1.0);
          vec2 ust = normalize((viewMatrix*vec4(0.0, 1.0, 0.0, 0.0)).xy);
          m.xy += (vec2(ust.y, -ust.x)*vP.x + ust*vP.y)*22.0*(-m.z)/length(m.xyz);
          gl_Position = projectionMatrix*m;
        }`,
      // düz beyaz bir daire değil: denizleri koyu, kenarı hafif gölgeli; en parlak yeri bile beyazın altında
      fragmentShader: `
        varying vec2 vP; ${gurGLSL}
        void main() {
          vec2 p = vP;
          float deniz = smoothstep(0.42, 0.66, gur(p*1.7 + 4.0)*0.65 + gur(p*4.3 + 9.0)*0.35), ince = gur(p*13.0 + 2.0);
          float kenar = sqrt(max(1.0 - dot(p, p), 0.0));
          gl_FragColor = vec4(vec3(0.80, 0.82, 0.80)*(1.0 - 0.30*deniz)*(0.93 + 0.10*ince)*(0.72 + 0.28*kenar), 1.0);
        }`,
    }));
    ay.position.copy(ayYonu).multiplyScalar(800);
    ay.renderOrder = -3;
    ay.frustumCulled = false;     // yeri ve boyu gölgelendiricide belli olur
    const hale = new T.Sprite(new T.SpriteMaterial({ map: haleDoku, color: 0x7fa6c8, opacity: 0.30, transparent: true,
      depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    hale.scale.setScalar(190);
    hale.position.copy(ay.position);
    hale.renderOrder = -3;
    const bulut = new T.Mesh(new T.SphereGeometry(1080, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), new T.ShaderMaterial({
      uniforms: { uT, uBulut, uSimsek, uTohum, uAy: { value: ayYonu } }, side: T.BackSide, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vY; void main() { vY = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform float uT, uBulut, uTohum; uniform vec4 uSimsek; uniform vec3 uAy; varying vec3 vY; ${gurGLSL}
        float rast(float n) { return fract(sin(n*127.1 + 3.7)*43758.5453); }
        // uzak şimşeğin ince, soluk çizgisi: kırıklar her katta daha sık ve küçük; dağların ardında kalır
        float cizgi(vec3 y) {
          vec2 yatay = normalize(y.xz);
          if (uSimsek.z <= 0.0 || dot(yatay, uSimsek.xy) < 0.0) return 0.0;
          float egri = mix(0.16, 0.42, uTohum)*(rast(uTohum + 9.0) < 0.5 ? -1.0 : 1.0), boy = 0.13, sik = 13.0;
          for (int i = 0; i < 4; i++) {
            float q = y.y*sik + uTohum*50.0, k = floor(q) + float(i)*31.0;
            egri += boy*(mix(rast(k), rast(k + 1.0), fract(q)) - 0.5); boy *= 0.45; sik *= 2.3;
          }
          float u = abs(yatay.x*uSimsek.y - yatay.y*uSimsek.x - egri);
          return uSimsek.z*(0.85*exp(-u*u/0.0000022) + 0.20*exp(-u/0.012))*(1.0 - smoothstep(0.24, 0.40, y.y));
        }
        float yogun(vec2 p) {
          float t = 0.0, a = 0.5;
          p += 0.6*vec2(gur(p*0.7 + 3.0), gur(p*0.7 + 19.0));
          for (int i = 0; i < 6; i++) { t += a*gur(p); p = mat2(0.8, 0.6, -0.6, 0.8)*p*2.05 + 7.0; a *= 0.5; }
          return t;
        }
        void main() {
          vec3 y = normalize(vY);
          // düz bir bulut tavanına izdüşüm: ufka doğru sıklaşır
          vec2 p = y.xz/(y.y + 0.16)*1.15 + vec2(uT*0.006, uT*0.002) + 60.0, ay = uAy.xz/(uAy.y + 0.16)*1.15 + 60.0;
          float n = yogun(p), a = smoothstep(0.49 - (uBulut > 0.0 ? 0.42 : 0.22)*uBulut, 0.68 - (uBulut > 0.0 ? 0.36 : 0.18)*uBulut, n);      // fırtınada gök kapanır
          if (a <= 0.0) discard;
          float golge = yogun(p + normalize(ay - p)*0.16);     // aya bakan yan aydınlık
          float yakin = pow(max(dot(y, uAy), 0.0), 7.0), kenar = 1.0 - smoothstep(0.52, 0.74, n);
          float isik = clamp(0.45 + (n - golge)*3.2, 0.0, 1.0);
          vec3 renk = mix(vec3(0.060, 0.090, 0.150), vec3(0.23, 0.29, 0.40), isik);
          renk += vec3(0.24, 0.29, 0.33)*yakin*(0.25 + 0.75*kenar);
          float kapali = max(uBulut, 0.0);
          renk *= 1.0 - 0.45*kapali;
          renk += vec3(0.66, 0.74, 0.92)*cizgi(y);
          gl_FragColor = vec4(renk, a*(0.86 + 0.13*kapali)*smoothstep(0.02, 0.16, y.y));
        }`,
    }));
    bulut.renderOrder = -2;
    gok.add(yildiz, ay, hale, bulut);
  }
  return { gok, dag };
}

return { IC, DIS, kur };
})();
