/* Van Gölü: Yedi Fener — sudaki yansıma: sahne, su düzleminin altına alınmış bir kamerayla küçük bir dokuya çizilir.
   Su gölgelendiricisi bu dokuyu dalganın eğimiyle kaydırarak okur (oyun.js). */
'use strict';

const Yansima = (() => {
const ORAN = 0.75;      // dokunun ekrana göre çözünürlüğü; daha büyüğü yasak
const PAY = 0.86;       // dalga kenardan dışarı baktırabilsin diye yansıma biraz daha geniş açıyla çizilir
const KESIK = -0.3;     // bunun altında kalan parçalar yansımaz; dalga çukurunda boşluk kalmasın diye sıfırın altında

// ekran boyundan dokunun boyu
const boyut = (en, boy, oran = ORAN) => [en, boy].map(v => Math.max(1, Math.floor(v * Math.min(oran, ORAN))));

// dokuyaCiz(hedef, kamera): sahneyi ekrandaki renkleriyle hedefe çizer
function kur(T, { renderer, dokuyaCiz, su }) {
  const hedef = new T.WebGLRenderTarget(1, 1, {
    generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, colorSpace: T.SRGBColorSpace,
  });
  // Doku ekrandaki renkleri olduğu gibi tutsun: üç boyutlu parçalar ekrana çizer gibi kodlanır, hale ve sis aynı karışır,
  // ikinci bir gölgelendirici takımı da derlenmez. three.js 0.160 bunu yalnızca bu işaretle yapıyor.
  hedef.isXRRenderTarget = true;
  const kamera = new T.PerspectiveCamera(), matris = new T.Matrix4();
  const goz = new T.Vector3(), bak = new T.Vector3(), ekran = new T.Vector2();
  let oran = ORAN;       // grafik kademesi küçültebilir (grafik.js)
  const duzlem = new T.Plane(), kesik = new T.Vector4(), kose = new T.Vector4();

  function ciz(asil) {
    asil.updateMatrixWorld();
    goz.setFromMatrixPosition(asil.matrixWorld);
    if (goz.y <= 0) return;                    // su altından bakarken yansıma görünmez
    const [en, boy] = boyut(...renderer.getDrawingBufferSize(ekran), oran);
    if (hedef.width !== en || hedef.height !== boy) hedef.setSize(en, boy);

    // kameranın su düzlemine göre aynadaki eşi
    asil.getWorldDirection(bak).add(goz);
    kamera.position.set(goz.x, -goz.y, goz.z);
    kamera.up.set(0, 1, 0);
    kamera.lookAt(bak.x, -bak.y, bak.z);
    kamera.far = asil.far;
    kamera.updateMatrixWorld();
    const P = kamera.projectionMatrix.copy(asil.projectionMatrix), e = P.elements;
    e[0] *= PAY; e[5] *= PAY;
    kamera.projectionMatrixInverse.copy(P).invert();
    matris.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(P).multiply(kamera.matrixWorldInverse);

    // yakın kesme düzlemi su yüzeyine yatırılır: suyun altındakiler yansımaya girmez (Lengyel yöntemi)
    duzlem.normal.set(0, 1, 0);
    duzlem.constant = -KESIK;
    duzlem.applyMatrix4(kamera.matrixWorldInverse);
    kesik.set(duzlem.normal.x, duzlem.normal.y, duzlem.normal.z, duzlem.constant);
    kose.set((Math.sign(kesik.x) + e[8]) / e[0], (Math.sign(kesik.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    kesik.multiplyScalar(2 / kesik.dot(kose));
    e[2] = kesik.x; e[6] = kesik.y; e[10] = kesik.z + 1; e[14] = kesik.w;

    su.visible = false;
    dokuyaCiz(hedef, kamera);
    su.visible = true;
  }
  return { doku: hedef.texture, matris, ciz, kademe({ ayna }) { oran = ayna; } };
}

return { ORAN, boyut, kur };
})();

if (typeof module !== 'undefined') module.exports = Yansima;
