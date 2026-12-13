import { createHash } from 'node:crypto';
import { mkdir, copyFile, cp, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { prepareSoundBank } from './prepare-soundbank.mjs';
import { buildSharePages } from './share-pages.mjs';
await mkdir('dist', { recursive: true });
for (const file of ['veu.html', 'veu.js', 'index.html', 'styles.css', 'app.js', 'radioambient.js', 'sample-audio.js', 'audio-utils.js', 'lyrics-ca.js', 'lyrics.js', 'ska-bands.js', 'piano-ska.js', 'piano-newage.js', 'song-builder.js', 'radio.js', 'radio.css', 'visualizer.js', 'browser-singing.js', 'umidaji-browser.js', 'matxa-singer.js', 'world.js', 'matxa-worker.js']) await copyFile(file, `dist/${file}`);
await copyFile('piano-encoder.js', 'dist/piano-encoder.js');
// Codificador MP3 de l'emissora Piano (lamejs, fitxer separat; vegeu licenses/THIRD_PARTY_NOTICES.md).
await mkdir('dist/vendor/lame', { recursive: true });
await copyFile('node_modules/lamejs/lame.min.js', 'dist/vendor/lame/lame.min.js');
await mkdir('dist/vendor/world', { recursive: true });
await copyFile('vendor/world/world.wasm', 'dist/vendor/world/world.wasm');
await cp('licenses', 'dist/licenses', { recursive: true });
await cp('exemples', 'dist/exemples', { recursive: true });
await cp('mostres', 'dist/mostres', { recursive: true });
await build({ entryPoints: ['audio/worker.mjs'], bundle: true, outfile: 'dist/sample-worker.js',
  format: 'iife', platform: 'browser', target: 'es2022', minify: true, legalComments: 'external' });
const ort = 'node_modules/onnxruntime-web/dist';
await mkdir('dist/vendor/ort', { recursive: true });
for (const file of ['ort.wasm.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'])
  await copyFile(`${ort}/${file}`, `dist/vendor/ort/${file}`);
await build({ entryPoints: ['singing/umidaji-worker.mjs'], bundle: true, outfile: 'dist/umidaji-worker.js',
  format: 'iife', platform: 'browser', target: 'es2022', minify: true, legalComments: 'external' });
await prepareSoundBank();
console.log('Web i instruments preparats a dist/');

// Els fitxers d'una nova publicació no han de barrejar-se amb motors en memòria cau.
const hash = async file => createHash('sha256').update(await readFile(`dist/${file}`)).digest('hex').slice(0, 16);
let client = await readFile('dist/sample-audio.js', 'utf8');
client = client.replace(/sample-worker\.js\?v=[^']+/, `sample-worker.js?v=${await hash('sample-worker.js')}`);
client = client.replace(/generaluser-ska-punk\.sf2\?v=[^']+/, `generaluser-ska-punk.sf2?v=${await hash('assets/generaluser-ska-punk.sf2')}`);
client = client.replace(/piano-newage\.sf2\?v=[^']+/, `piano-newage.sf2?v=${await hash('assets/piano-newage.sf2')}`);
client = client.replace(/piano-ska\.sf2\?v=[^']+/, `piano-ska.sf2?v=${await hash('assets/piano-ska.sf2')}`);
client = client.replace(/extra-instruments\.sf2\?v=[^']+/, `extra-instruments.sf2?v=${await hash('assets/extra-instruments.sf2')}`);
client = client.replace(/guitar-instruments\.sf2\?v=[^']+/, `guitar-instruments.sf2?v=${await hash('assets/guitar-instruments.sf2')}`);
await writeFile('dist/sample-audio.js', client);
// El worker de cant carrega WORLD i el motor amb la seva versió, i la versió del worker en depèn:
// així un canvi del motor no es queda a mitges amb un worker antic a la memòria cau.
let singWorker = await readFile('dist/matxa-worker.js', 'utf8');
for (const file of ['world.js', 'matxa-singer.js']) singWorker = singWorker.replace(`'${file}'`, `'${file}?v=${await hash(file)}'`);
singWorker = singWorker.replace(`'vendor/world/world.wasm'`, `'vendor/world/world.wasm?v=${await hash('vendor/world/world.wasm')}'`);
await writeFile('dist/matxa-worker.js', singWorker);
let singer = await readFile('dist/browser-singing.js', 'utf8');
singer = singer.replaceAll('matxa-worker.js', `matxa-worker.js?v=${await hash('matxa-worker.js')}`);
await writeFile('dist/browser-singing.js', singer);
let umidaji = await readFile('dist/umidaji-browser.js', 'utf8');
umidaji = umidaji.replace("'umidaji-worker.js'", "'umidaji-worker.js?v=" + await hash('umidaji-worker.js') + "'");
await writeFile('dist/umidaji-browser.js', umidaji);
// El worker del piano, amb la seva versió (i la del codificador) perquè no es barregi amb una de la memòria cau.
let encoderWorker = await readFile('dist/piano-encoder.js', 'utf8');
encoderWorker = encoderWorker.replace("'vendor/lame/lame.min.js'", `'vendor/lame/lame.min.js?v=${await hash('vendor/lame/lame.min.js')}'`);
await writeFile('dist/piano-encoder.js', encoderWorker);
let radioScript = await readFile('dist/radio.js', 'utf8');
radioScript = radioScript.replace("'piano-encoder.js?v=dev'", `'piano-encoder.js?v=${await hash('piano-encoder.js')}'`);
await writeFile('dist/radio.js', radioScript);
let html = await readFile('dist/index.html', 'utf8');
for (const file of ['styles.css', 'app.js', 'radioambient.js', 'sample-audio.js', 'audio-utils.js', 'lyrics-ca.js', 'lyrics.js', 'ska-bands.js', 'piano-ska.js', 'piano-newage.js', 'song-builder.js', 'radio.js', 'radio.css', 'visualizer.js', 'matxa-singer.js', 'browser-singing.js', 'umidaji-browser.js'])
  html = html.replaceAll(`"${file}"`, `"${file}?v=${await hash(file)}` + '"');
await writeFile('dist/index.html', html);
// Pàgines i imatges per compartir les emissores (WhatsApp…), i les etiquetes generals de la pàgina principal.
await buildSharePages('dist');
