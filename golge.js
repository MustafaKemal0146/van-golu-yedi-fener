/* Van Gölü: Yedi Fener — gölgeler: ay ve kayığın feneri. Üç boyutlu parçalar gölgeyi three.js'in kendi haritalarından alır;
   su kendi gölgelendiricisinde aynı haritaları GLSL'deki ayGolgesi ve fenerGolgesi ile okur (oyun.js). */
'use strict';

const Golge = (() => {
// Ayın haritası kameranın önündeki suyu örter. Ay alçaktır: yerdeki uzunluk haritada kısalır, o yüzden harita enlidir.
const YARI = 34, ALT = -13, UST = 19;      // haritanın yarı eni, altı ve üstü
const ILERI = 27;                          // haritanın ortası kameranın bu kadar önünde
const EN = 2048, BOY = 1024;
const UZAK = 220;                          // ayın kamerasının ortaya uzaklığı; arada kalan ağaç ve kuleler de gölge düşürür
const FENER_YUZ = 768;                     // fenerin altı yönünden her biri
const KAFES = 0.3;                         // fenere bundan yakın parçalar (kendi kafesi) onun ışığını kesmez

const YUMUSAMA = 0.035, YUMUSAK_COK = 2.4;  // sudaki ay gölgesinin kenarı: düşürenin uzaklığı başına yarı eni ve en çoğu

const olcek = (a, k) => a.map(v => v * k), topla = (a, b) => a.map((v, i) => v + b[i]);
const nokta = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0);
const capraz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const birim = a => olcek(a, 1 / Math.hypot(...a));

// Haritanın ortası. Kamera kayarken gölgelerin kenarı titremesin diye hep tam harita noktası kadar kayar.
// ay: aya doğru birim yön, goz: kameranın yeri, bak: baktığı yön
function orta(ay, goz, bak, en = EN, boy = BOY) {
  const u = Math.hypot(bak[0], bak[2]) || 1;
  const m = [goz[0] + bak[0] / u * ILERI, 0, goz[2] + bak[2] / u * ILERI];
  const sag = birim(capraz([0, 1, 0], ay)), ust = capraz(ay, sag);
  const oturt = (yon, adim) => olcek(yon, Math.round(nokta(m, yon) / adim) * adim);
  return topla(topla(oturt(sag, 2 * YARI / en), oturt(ust, (UST - ALT) / boy)), olcek(ay, nokta(m, ay)));
}

// Suyun parça gölgelendiricisi için; 1 aydınlık, 0 gölge. Malzemede `lights: true` ve UniformsLib.lights ister.
const GLSL = `
  #if SU_KALITE > 1
    #define GOLGE_ARA 10
    #define GOLGE_ORNEK 16
  #else
    #define GOLGE_ARA 5
    #define GOLGE_ORNEK 7
  #endif
  #include <packing>
  #include <shadowmap_pars_fragment>
  uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
  const float EGIM = 2.96;      // ayın yüksekliğinin kotanjantı: haritada bir birim yukarısı suda bu kadar uzaktadır
  float ayGolgesi(vec3 yer) {
    vec4 k = directionalShadowMatrix[0]*vec4(yer, 1.0);
    vec2 kenar = min(k.xy, 1.0 - k.xy);
    float pay = smoothstep(0.0, 0.08, min(kenar.x, kenar.y));     // haritanın bittiği yer belli olmasın
    if (pay <= 0.0) return 1.0;
    // Gölgeyi düşüren şey uzaksa kenar yumuşar: önce onun uzaklığı bulunur, sonra o kadar geniş bir daire örneklenir.
    // Yerler haritanın düzleminde, dünya birimiyle. Su eğik durduğu için derinliği dikine yer değiştirdikçe artar.
    const vec2 BOYUT = vec2(${(2 * YARI).toFixed(1)}, ${(UST - ALT).toFixed(1)}); const float DERIN = ${(UZAK + 90 - 1).toFixed(1)};
    float don = 6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float engel = 0.0, sayi = 0.0;
    for (int i = 0; i < GOLGE_ARA; i++) {
      float a = float(i)*2.39996 + don; vec2 o = vec2(cos(a), sin(a))*sqrt((float(i) + 0.5)/float(GOLGE_ARA))*${YUMUSAK_COK.toFixed(1)};
      float ara = (k.z + o.y*EGIM/DERIN - unpackRGBAToDepth(texture2D(directionalShadowMap[0], k.xy + o/BOYUT)))*DERIN;
      if (ara > 0.15) { engel += ara; sayi += 1.0; }
    }
    if (sayi < 0.5) return 1.0;
    float en = clamp(engel/sayi*${YUMUSAMA.toFixed(3)}, 0.05, ${YUMUSAK_COK.toFixed(1)}), isik = 0.0;
    for (int i = 0; i < GOLGE_ORNEK; i++) {
      float a = float(i)*2.39996 + don; vec2 o = vec2(cos(a), sin(a))*sqrt((float(i) + 0.5)/float(GOLGE_ORNEK))*en;
      float ara = (k.z + o.y*EGIM/DERIN - unpackRGBAToDepth(texture2D(directionalShadowMap[0], k.xy + o/BOYUT)))*DERIN;
      isik += 1.0 - smoothstep(0.05, 0.15, ara);
    }
    return mix(1.0, isik/float(GOLGE_ORNEK), pay);
  }
  // f: fenerden suya giden yol
  float fenerGolgesi(vec3 f) {
   #if NUM_POINT_LIGHT_SHADOWS > 0
    PointLightShadow g = pointLightShadows[0];
    float pay = 1.0 - smoothstep(0.6, 0.9, length(f)/g.shadowCameraFar);
    if (pay <= 0.0) return 1.0;
    return mix(1.0, getPointShadow(pointShadowMap[0], g.shadowMapSize, g.shadowBias, g.shadowRadius, vec4(f, 1.0),
      g.shadowCameraNear, g.shadowCameraFar), pay);
   #else
    return 1.0;      // düşük grafikte kayığın feneri gölge düşürmez
   #endif
  }`;

// Işık alan bütün parçalar gölge düşürür ve alır; ışıyan camlar, haleler ve alev dışarıda kalır
function kat(kok) {
  kok.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) o.castShadow = o.receiveShadow = true; });
}

// Tepe gölgelendiricisi biçimi değiştiren parçaların (saz, canavar) gölgesi de aynı biçimde çizilsin.
// degistir(p): p.vertexShader ve p.uniforms'u asıl malzemedeki gibi değiştirir
function bukulen(T, o, ad, degistir) {
  const yap = m => { m.onBeforeCompile = degistir; m.customProgramCacheKey = () => 'golge' + ad; return m; };
  o.customDepthMaterial = yap(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }));
  o.customDistanceMaterial = yap(new T.MeshDistanceMaterial());
}

function kur(T, { renderer, scene, ay, ayYonu, fener }) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;     // sahne karede iki kez çizilir (ayna ve asıl); haritalar bir kez

  ay.castShadow = true;
  ay.shadow.mapSize.set(EN, BOY);
  Object.assign(ay.shadow.camera, { left: -YARI, right: YARI, bottom: ALT, top: UST, near: 1, far: UZAK + 90 });
  ay.shadow.bias = -0.0001;
  ay.shadow.normalBias = 0.05;
  scene.add(ay.target);

  fener.castShadow = true;
  fener.shadow.mapSize.set(FENER_YUZ, FENER_YUZ);
  fener.shadow.camera.near = KAFES;
  fener.shadow.bias = -0.0015;
  fener.shadow.normalBias = 0.05;
  fener.shadow.radius = 1.6;

  const yon = ayYonu.toArray(), bak = new T.Vector3();
  // her karede, ilk çizimden önce
  function hazirla(kamera) {
    ay.target.position.fromArray(orta(yon, kamera.position.toArray(), kamera.getWorldDirection(bak).toArray(), ay.shadow.mapSize.x, ay.shadow.mapSize.y));
    ay.position.copy(ay.target.position).addScaledVector(ayYonu, UZAK);
    renderer.shadowMap.needsUpdate = true;
  }
  // grafik kademesi (grafik.js): haritaların boyu; fenerGolge 0 ise fenerin haritası hiç çizilmez
  function kademe({ ayGolge, fenerGolge }) {
    fener.castShadow = fenerGolge > 0;
    for (const [isik, en, boy] of [[ay, ...ayGolge], [fener, fenerGolge || FENER_YUZ, fenerGolge || FENER_YUZ]]) {
      if (isik.shadow.mapSize.x === en && isik.shadow.mapSize.y === boy) continue;
      isik.shadow.mapSize.set(en, boy);
      if (isik.shadow.map) { isik.shadow.map.dispose(); isik.shadow.map = null; }
    }
  }
  return { hazirla, kademe };
}

return { YARI, ALT, UST, EN, BOY, ILERI, GLSL, orta, kat, bukulen, kur };
})();

if (typeof module !== 'undefined') module.exports = Golge;
