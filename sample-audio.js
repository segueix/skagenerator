(() => {
  'use strict';
  const base = document.currentScript.src;
  const bandURL = new URL('assets/piano-ska.sf2?v=1', base).href;
  const pianoURL = new URL('assets/piano-newage.sf2?v=1', base).href;
  const bankURL = new URL('assets/generaluser-ska-punk.sf2?v=2.0.6-trombo-legato', base).href;
  // Bateries, baixos i piano gravats addicionals: fitxer a part que només es baixa si cal.
  const extraURL = new URL('assets/extra-instruments.sf2?v=20261111-extra', base).href;
  const EXTRA = { drums: ['rusty', 'club', 'lofi', 'surdo3', 'batucada'], bass: ['growly'] };
  // Guitarres gravades del banc de guitarres (assets/guitar-instruments.sf2).
  const GUITAR_SOUNDS = ['jazz', 'direct', 'dist1', 'dist2'];
  const guitarURL = new URL('assets/guitar-instruments.sf2?v=20261125-guitars', base).href;
  // (També l'ska amb la guitarra rítmica per defecte: els acords d'skank gravats són al banc de guitarres.)
  const needsGuitars = spec => ['guitar', 'guitar2', 'guitar3'].some(name => GUITAR_SOUNDS.includes(spec?.timbres?.[name]))
    || (spec?.style === 'ska' && !!spec?.instruments?.includes('guitar') && [undefined, 'auto'].includes(spec?.timbres?.guitar))
    // (I l'orgue: el Hammond gravat també és al banc de guitarres.)
    || !!spec?.instruments?.includes('organ')
    || (spec?.guitarTakes || []).some(take => GUITAR_SOUNDS.includes(take.sound));
  const needsExtra = spec => EXTRA.drums.includes(spec?.timbres?.drums) || EXTRA.bass.includes(spec?.timbres?.bass) || !!spec?.instruments?.includes('piano');
  const workerURL = new URL('sample-worker.js?v=20261110-samples', base).href;
  // Descarrega un banc mostrant el progrés. El temps d'espera només salta si la
  // descàrrega s'atura, no pel temps total (al mòbil pot passar d'un minut).
  async function fetchBank(url, progress) {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let idle;
    const watchdog = () => { clearTimeout(idle); idle = setTimeout(() => controller?.abort(), 45000); };
    const get = cache => { watchdog(); return fetch(url, { cache, signal: controller?.signal }); };
    try {
      // Si el navegador havia desat un error (p. ex. durant una publicació),
      // es torna a demanar el fitxer sense fer servir la memòria cau.
      let response = await get('force-cache');
      if (!response.ok) response = await get('reload');
      if (!response.ok) throw new Error(response.status === 404
        ? 'La web publicada no té el banc d’instruments (error 404). Si s’acaba de publicar, espera un parell de minuts i torna-ho a provar.'
        : `No s’han pogut carregar els instruments (error ${response.status}). Torna-ho a provar.`);
      const bytes = Number(response.headers.get('content-length'));
      if (!response.body?.getReader) return await response.arrayBuffer();
      const reader = response.body.getReader(), chunks = []; let total = 0;
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        watchdog(); chunks.push(value); total += value.length;
        progress?.({ stage: 'loading', value: bytes ? Math.min(.99, total / bytes) : null });
      }
      const joined = new Uint8Array(total); let offset = 0;
      for (const chunk of chunks) { joined.set(chunk, offset); offset += chunk.length; }
      return joined.buffer;
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error('La descàrrega dels instruments s’ha aturat. Comprova la connexió i torna-ho a provar.');
      if (error instanceof TypeError) throw new Error('No s’han pogut carregar els instruments. Comprova la connexió i torna-ho a provar.');
      throw error;
    } finally { clearTimeout(idle); }
  }
  // Veu de Piano Ska: el timbre de la melodia de la referència fixa de l'historial (vegeu radio.js).
  const VOICE_KEY = 'skagenerator.pianoSkaVoice';
  function pianoSkaVoice() {
    try {
      const voice = JSON.parse(localStorage.getItem(VOICE_KEY));
      return voice && Number.isInteger(voice.bank) && Number.isInteger(voice.program) ? voice : null;
    } catch { return null; }
  }
  // Cada motor carrega el seu banc al primer ús i conserva la seva pròpia cua.
  function createEngine(url) {
    let worker, ready, bandReady, extraReady, guitarsReady, serial = 0;
    const requests = new Map();
    function destroy(error) {
      worker?.terminate(); worker = null; ready = null; bandReady = null; extraReady = null; guitarsReady = null;
      for (const request of requests.values()) { clearTimeout(request.timer); request.reject(error); }
      requests.clear();
    }
    function send(type, data, progress, transfer = []) {
      const id = ++serial;
      return new Promise((resolve, reject) => {
        // El temps d'espera compta des de l'últim senyal de progrés, no des de l'inici: amb la pantalla
        // del mòbil apagada el motor va més lent, però mentre avanci no s'ha de donar per penjat.
        const request = { resolve, reject, progress, timer: null };
        request.touch = () => { clearTimeout(request.timer); request.timer = setTimeout(() => destroy(new Error('El motor d’àudio ha trigat massa. Torna-ho a provar.')), 180000); };
        request.touch(); requests.set(id, request);
        try { worker.postMessage({ id, type, ...data }, transfer); }
        catch (error) { clearTimeout(request.timer); requests.delete(id); reject(error); }
      });
    }
    async function load(progress) {
      if (ready) return ready;
      ready = (async () => {
        progress?.({ stage: 'loading', value: 0 });
        const buffer = await fetchBank(url, progress);
        worker = new Worker(workerURL);
        worker.onmessage = ({ data }) => {
          const request = requests.get(data.id); if (!request) return;
          if (data.type === 'progress') { request.touch(); request.progress?.({ stage: 'rendering', value: data.value }); return; }
          clearTimeout(request.timer); requests.delete(data.id);
          if (data.type === 'error') request.reject(new Error(data.message)); else request.resolve(data.channels);
        };
        worker.onerror = () => destroy(new Error('No s’ha pogut iniciar el motor d’instruments.'));
        await send('init', { buffer }, progress, [buffer]);
        progress?.({ stage: 'ready', value: 1 });
      })().catch(error => { destroy(error); throw error; });
      return ready;
    }
    function loadBand(progress) {
      return bandReady ??= fetchBank(bandURL, progress).then(buffer =>
        send('band', { buffer }, progress, [buffer]));
    }
    async function loadExtra(progress) {
      if (extraReady) return extraReady;
      extraReady = (async () => {
        progress?.({ stage: 'loading', value: 0 });
        const buffer = await fetchBank(extraURL, progress);
        await send('extra', { buffer }, progress, [buffer]);
        progress?.({ stage: 'ready', value: 1 });
      })().catch(error => { extraReady = null; throw error; });
      return extraReady;
    }
    async function loadGuitars(progress) {
      if (guitarsReady) return guitarsReady;
      guitarsReady = (async () => {
        progress?.({ stage: 'loading', value: 0 });
        const buffer = await fetchBank(guitarURL, progress);
        await send('guitars', { buffer }, progress, [buffer]);
        progress?.({ stage: 'ready', value: 1 });
      })().catch(error => { guitarsReady = null; throw error; });
      return guitarsReady;
    }
    return {
      async render(spec, sampleRate = 44100, options = {}) {
        if (spec?.pianoSkaQuartet && !spec.pianoSkaVoice && spec.instruments?.includes('synthLead')) {
          const voice = pianoSkaVoice();
          if (voice) spec = { ...spec, pianoSkaVoice: voice };
        }
        // Una incidència temporal no ha de substituir els instruments enregistrats.
        // Reintentem amb un worker nou; si falla, la part continua pendent.
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            await load(options.onProgress);
            if (spec.pianoSkaBand) {
              await loadBand(options.onProgress);
              const voices = [spec.pianoSkaVoice, ...(spec.pianoSkaVoice?.layers || [])];
              if (voices.some(v => v?.bank === 2 && v.program === 0)) await loadExtra(options.onProgress);
              if (voices.some(v => v?.bank === 6 || (v?.bank === 2 && [28,29,30].includes(v.program)))) await loadGuitars(options.onProgress);
            } else {
              if (url === bankURL && (spec.importedPerformance || needsExtra(spec))) await loadExtra(options.onProgress);
              if (spec.importedPerformance ? spec.importedPerformance.channels.some(c=>c.bank===6||c.bank===7) : needsGuitars(spec) || [spec.pianoSkaVoice, ...(spec.pianoSkaVoice?.layers || [])].some(v => [6, 7].includes(v?.bank))) await loadGuitars(options.onProgress);
            }
            return await send('render', { spec, sampleRate }, options.onProgress);
          } catch (error) {
            destroy(error);
            if (attempt === 1) throw error;
          }
        }
      },
      dispose() { destroy(new Error('Motor d’àudio tancat')); }
    };
  }
  window.SkaSampleAudio = createEngine(bankURL);
  window.PianoSampleAudio = createEngine(pianoURL);
  window.addEventListener('pagehide', () => window.PianoSampleAudio.dispose());
  window.addEventListener('pagehide', () => window.SkaSampleAudio.dispose());
})();
