/* ses/*.mp3 → ses/sesler.js. Bir mp3 değişince projenin klasöründe `node ses/paketle.js` çalıştırılır.
   index.html çift tıklanınca (file://) tarayıcı mp3'leri okutmaz; bu yüzden metin olarak bir betiğin içinde dururlar. */
'use strict';
const fs = require('node:fs'), path = require('node:path');

function paket() {
  const satirlar = fs.readdirSync(__dirname).filter(ad => ad.endsWith('.mp3')).sort()
    .map(ad => `  '${path.basename(ad, '.mp3')}': '${fs.readFileSync(path.join(__dirname, ad)).toString('base64')}',\n`);
  return `/* ses/paketle.js üretir, elle değiştirilmez */\nconst SesDosyalari = {\n${satirlar.join('')}};\nif (typeof module !== 'undefined') module.exports = SesDosyalari;\n`;
}
if (require.main === module) fs.writeFileSync(path.join(__dirname, 'sesler.js'), paket());
module.exports = paket;
