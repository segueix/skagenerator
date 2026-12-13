(() => {
  'use strict';
  // Radio Spam: tries Ska o Punk i la ràdio compon una cançó rere l'altra.
  // Mentre en sona una, la següent es compon i es grava en segon pla; comença
  // dos segons després que acabi l'anterior. Cada cançó es pot votar i comentar,
  // i l'historial es pot exportar.
  const studio = window.SkaStudio, engine = window.ElTaulerRadioAmbient, builder = window.SkaSongBuilder,
    audioUtils = window.SkaAudioUtils, sampleAudio = window.SkaSampleAudio;
  const $ = id => document.getElementById(id), root = document.documentElement;
  const browserSinger = window.SkaUmidaji?.createSinger({ audioUtils });
  let generationController = null;
  // Cançó que Umidaji està cantant a part: mentrestant la cua s'omple amb cançons de guia i no hi ha silencis.
  let parked = null, historyVoice = null, historyPlayback = null;
  // Veus ja cantades i desades al dispositiu (per identificador de cançó). Les cançons amb 👍 que en tenen
  // formen el repertori: quan n'hi ha prou, omplen la cua en lloc de les cançons noves sense veu.
  const REPERTOIRE_MIN = 8, TAKES_UNVOTED = 12, TAKES_LIKED = 60;
  let savedTakes = new Set();
  const takesReady = browserSinger?.takes.list().then(ids => { savedTakes = new Set(ids); }).catch(() => {});
  // Quantes cançons amb 👍 i veu desada hi ha (de totes les emissores).
  const likedSung = () => readHistory().filter(e => e.vote === 1 && savedTakes.has(e.id)).length;
  function pruneTakes(fresh) {
    const history = readHistory(), known = new Map(history.map(e => [e.id, e])), drop = [];
    // Les que encara no han sonat (acabades de cantar o a la cua) no són a l'historial: no es toquen.
    const pending = new Set([fresh, current?.id, ...queue.map(t => t.id)]);
    const age = id => Math.max(known.get(id).voiceCreated || 0, known.get(id).lastPlayed || known.get(id).created || 0);
    const keepLonger = id => known.get(id).vote === 1 || !!known.get(id).voiceCreated;
    const ids = [...savedTakes].filter(id => !pending.has(id));
    for (const id of ids) if (!known.has(id) || (known.get(id).vote === -1 && !known.get(id).voiceCreated)) drop.push(id);
    const keep = ids.filter(id => !drop.includes(id));
    for (const [list, max] of [[keep.filter(id => !keepLonger(id)), TAKES_UNVOTED], [keep.filter(keepLonger), TAKES_LIKED]])
      drop.push(...list.sort((a, b) => age(b) - age(a)).slice(max));
    for (const id of drop) { savedTakes.delete(id); browserSinger?.takes.remove(id).catch(() => {}); }
    showRepertoire();
  }
  if (!studio || !engine || !builder || !audioUtils || !sampleAudio || !$('radio')) return;

  const RATE = studio.RATE, GAP_SECONDS = 2, TAIL_SECONDS = 1.5;
  const HISTORY_KEY = 'radiospam.history', VIEW_KEY = 'radiospam.view', INSTRUMENTAL_KEY = 'radiospam.instrumental', FAVORITE_KEY = 'radiospam.subgenre', LEAD_KEY = 'radiospam.leadGuitar', HISTORY_MAX = 300;
  // Ràdio instrumental: cançons sense veu (ni lletra, ni melodia de guia, ni Umidaji); els vents fan el tema.
  // Per defecte, instrumental (fins que algú la desactivi).
  let instrumental = true;
  try { instrumental = localStorage.getItem(INSTRUMENTAL_KEY) !== '0'; } catch {}
  // Subgènere principal: si n'hi ha un d'escollit, sona una de cada dues cançons.
  // Buit = aleatori. Només compta a les emissores que inclouen el seu estil.
  let favorite = '';
  try { favorite = localStorage.getItem(FAVORITE_KEY) || ''; } catch {}
  let favoriteTurn = true;
  // Punk: les guitarres solistes van per torns, una cançó rere l'altra (es recorda entre sessions).
  let leadTurn = 0;
  try { leadTurn = Number(localStorage.getItem(LEAD_KEY)) || 0; } catch {}
  const hasVoice = song => Array.isArray(song?.clips) && song.clips.some(c => c.instrument === 'vocal');
  // De tant en tant torna a sonar una cançó amb 👍 de la mateixa emissora.
  const REPLAY_CHANCE = .3, REPLAY_EVERY = 3, REPLAY_MEMORY = 5;
  // «mix»: emissora Ska-Punk, que barreja cançons de totes dues.
  // «batucada»: només percussió (kit de batucada), amb la forma i el tempo de cada ritme.
  // «piano»: una sola peça de piano (Relax-New Age) que no s'acaba mai; es compon i es grava fragment a fragment (piano-newage.js).
  const STATIONS = { ska: 'Ska', punk: 'Punk', mix: 'Ska-Punk', batucada: 'Batucada', piano: 'Piano' };
  const inStation = style => station === 'mix' ? style === 'ska' || style === 'punk' : style === station;
  // Adreça de cada emissora (?emissora=batucada) i, a la Batucada, de l'estil triat (&estil=percudium):
  // es pot compartir l'emissora; cadascú hi sentirà les seves cançons, compostes al seu dispositiu.
  const STATION_SLUGS = { ska: 'ska', punk: 'punk', mix: 'ska-punk', batucada: 'batucada', piano: 'piano' };
  // Gènere de l'emissora Piano (Relax-New Age o Èpic-New Age): es recorda i va a l'adreça (&estil=epic-new-age).
  const PIANO_GENRE_KEY = 'radiospam.pianoGenre', pianoGenres = window.PianoNewAge?.GENRES || {};
  let pianoGenre = 'relax';
  try { const saved = localStorage.getItem(PIANO_GENRE_KEY); if (pianoGenres[saved]) pianoGenre = saved; } catch {}
  const pianoGenreBySlug = slug => Object.keys(pianoGenres).find(key => pianoGenres[key].slug === String(slug || '').toLowerCase()) || null;
  const STYLE_SLUGS = { samba: 'samba', reggae: 'samba-reggae', ijexa: 'ijexa', percudium: 'percudium', maracatu: 'maracatu', baiao: 'baiao', funk: 'samba-funk' };
  const fromSlug = (map, slug) => Object.keys(map).find(key => map[key] === String(slug || '').toLowerCase()) || null;
  // Emissora a què pertany una cançó (les de batucada són d'estil ska però només hi sona la batucada).
  const styleOf = song => builder.isBatucadaSong(song) ? 'batucada' : song.settings.style;
  const activeFavorite = () => engine.SUBGENRES[favorite] && inStation(engine.SUBGENRES[favorite].style) ? favorite : '';
  // Estil de batucada triat al selector («batucada:percudium»...): a l'emissora Batucada, totes les cançons en són.
  const batucadaStyle = () => { const key = favorite.startsWith('batucada:') ? favorite.slice(9) : ''; return station === 'batucada' && engine.BATUCADA_RHYTHMS[key] ? key : ''; };
  const NOTES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
  const CANCELLED = Symbol('cancel·lat');
  const audio = $('radio-audio');
  const desktop = window.matchMedia('(min-width: 900px)');

  const clock = n => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
  const reasonOf = error => String(error?.message || error || 'Error desconegut').slice(0, 200);
  const pickOne = list => list[Math.floor(Math.random() * list.length)];
  const subgenreName = key => engine.SUBGENRES[key]?.name || STATIONS[key] || engine.BATUCADA_RHYTHMS[key]?.name || key || '';
  // Subgènere d'una cançó (a les de batucada, el ritme).
  const kindOf = song => builder.isBatucadaSong(song) ? song.settings.batucadaRhythm || 'batucada' : song.settings.subgenre || '';
  const songKind = song => builder.isBatucadaSong(song) ? `Batucada · ${subgenreName(kindOf(song))}`
    : song.settings.subgenre === 'pianoska' && song.settings.pianoSkaVersion === 6 ? 'Piano Ska · piano sol'
    : song.settings.subgenre === 'pianoska' && song.settings.pianoSkaVersion === 7 ? 'Piano Ska · grup'
    : [subgenreName(song.settings.subgenre), builder.bandName(song.settings.bandProfile)].filter(Boolean).join(' · ');
  const keyName = s => `${NOTES[s.settings.tonic]} ${s.settings.mode === 'major' ? 'major' : 'menor'}`;
  // Deixa pintar la pantalla abans d'una feina llarga (i no s'encalla amb la pestanya amagada).
  const breathe = () => document.visibilityState === 'visible' ? new Promise(resolve => setTimeout(resolve, 0)) : Promise.resolve();

  let toastTimer;
  function toast(message) {
    const element = $('radio-toast'); element.textContent = message; element.classList.add('visible');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => element.classList.remove('visible'), 4500);
  }

  // ── Historial ───────────────────────────────────────────────────────
  let memoryHistory = null; // Si el navegador no deixa desar, l'historial viu mentre duri la sessió.
  function readHistory() {
    if (memoryHistory) return memoryHistory;
    try { const list = JSON.parse(localStorage.getItem(HISTORY_KEY)); return Array.isArray(list) ? list.filter(e => e && typeof e.id === 'string' && e.song) : []; }
    catch { return []; }
  }
  function writeHistory(list) {
    // Si no hi cap tot, cauen primer les més antigues sense vot ni comentari.
    while (list.length > HISTORY_MAX) {
      let drop = -1;
      // (Les cançons de les llistes pròpies tampoc no cauen soles.)
      for (let i = list.length - 1; i >= 0; i--) if (!list[i].vote && !list[i].comment && !list[i].lists?.length) { drop = i; break; }
      list.splice(drop < 0 ? list.length - 1 : drop, 1);
    }
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); memoryHistory = null; }
    catch {
      if (!memoryHistory) toast('El navegador no deixa desar l’historial: exporta’l abans de tancar la pàgina.');
      memoryHistory = list;
    }
    $('radio-history-count').textContent = list.length + readMelodyTests().length + 1;
  }
  function updateEntry(id, change) {
    const list = readHistory(), entry = list.find(e => e.id === id);
    if (!entry) return null;
    change(entry); writeHistory(list); return entry;
  }

  // ── Tria de la cançó següent ─────────────────────────────────────────
  // Sempre hi ha dues cançons a punt per endavant: amb la pantalla apagada el mòbil va més lent
  // i així la ràdio té marge per no quedar-se sense música.
  const AHEAD = 2;
  let station = null, session = 0, current = null, queue = [], waiting = false, filling = false, failures = 0, retryTimer = null, releaseLock = null;
  let openingChoice = null;
  let sinceReplay = REPLAY_EVERY, lastSubgenre = null, played = [], prep = null, userPaused = false, needsTap = false;

  // ── Cançons cantades ──────────────────────────────────────────────────
  // Per defecte la ràdio crea una cançó nova i la fa cantar al navegador.
  // Els enregistraments preproduïts continuen disponibles per a les preferides.
  // El banc Umidaji importat al dispositiu canta la partitura en un worker.
  let sungCatalog = null, sungLoading = null;
  const bankStatus = $('radio-umidaji-status'), bankInput = $('radio-umidaji-file'), bankLoad = $('radio-umidaji-load'), bankBar = $('radio-umidaji-bar');
  // Barra de càrrega: la lectura del ZIP és el 60 %, la preparació dels models el 35 % i desar-lo el 5 %.
  const PHASES = { read: [0, .6, 'Llegint el fitxer'], models: [.6, .35, 'Preparant els models de veu'], store: [.95, .05, 'Desant-lo al dispositiu'] };
  function showLoad(value, phase) {
    const [from, span, label] = PHASES[phase] || PHASES.read, total = Math.max(0, Math.min(1, from + span * (value || 0)));
    bankLoad.hidden = false; bankLoad.classList.remove('done', 'failed');
    bankBar.style.width = `${Math.round(total * 100)}%`;
    bankBar.parentElement.setAttribute('aria-valuenow', String(Math.round(total * 100)));
    bankStatus.className = 'radio-foot radio-bank-status';
    bankStatus.textContent = `${label}… ${Math.round(total * 100)} %`;
  }
  function endLoad(ok, message) {
    bankLoad.hidden = false; bankLoad.classList.toggle('done', ok); bankLoad.classList.toggle('failed', !ok);
    if (ok) bankBar.style.width = '100%';
    bankStatus.className = `radio-foot radio-bank-status ${ok ? 'ok' : 'error'}`;
    bankStatus.textContent = message;
  }
  // Amb el ZIP ja desat, els models es preparen sols quan cal la primera veu: també es veu el progrés.
  let autoLoad = false;
  browserSinger?.onLoad((value, phase) => {
    if (bankImport) return;
    autoLoad = true; showLoad(value, phase);
    if (phase === 'models' && value >= 1) { autoLoad = false; endLoad(true, '✓ Umidaji carregat.'); setTimeout(showRepertoire, 2500); }
  });
  let bankImport = null;
  let bankReady = false;
  function showRepertoire() {
    if (!bankReady || bankImport) return;
    if (autoLoad) return;
    const n = likedSung();
    bankStatus.className = 'radio-foot radio-bank-status ok';
    bankStatus.textContent = `✓ Umidaji a punt. Repertori cantat que t’agrada: ${n} ${n === 1 ? 'cançó' : 'cançons'}.`;
  }
  const restoringBank = browserSinger?.restore().then(found => { bankReady = !!found; return takesReady; }).then(showRepertoire).catch(() => {});
  bankInput.addEventListener('change', async () => {
    const file = bankInput.files[0];
    if (!file || !browserSinger) return;
    bankInput.disabled = true;
    showLoad(0, 'read');
    try {
      bankImport = browserSinger.install(file, showLoad);
      const stored = await bankImport;
      bankReady = true;
      endLoad(true, stored ? '✓ Umidaji carregat correctament. Ja pot cantar.' : '✓ Umidaji carregat per a aquesta sessió (el navegador no l’ha pogut desar: caldrà tornar-lo a carregar).');
    } catch (error) {
      endLoad(false, '✗ No s’ha pogut carregar Umidaji. ' + reasonOf(error));
    } finally {
      bankImport = null;
      bankInput.disabled = false;
      bankInput.value = '';
    }
  });
  function loadSung() {
    sungLoading ||= fetch(new URL('cantades/catalog.json', document.baseURI), { cache: 'no-cache' })
      .then(response => response.ok ? response.json() : { songs: [] })
      .then(data => {
        const all = Array.isArray(data?.songs) ? data.songs.filter(s => s && s.id && s.file && s.song) : [];
        // El catàleg pot conservar cançons antigues de DiffSinger: no es confonen
        // amb les noves cançons cantades en català per Matxa.
        sungCatalog = all.filter(s => s.voiceEngine === 'matxa' && s.language === 'ca');
      })
      .catch(() => { sungCatalog = []; });
    return sungLoading;
  }
  const sungById = id => sungCatalog?.find(s => s.id === id);
  function historyChoice(entry) {
    const sung = instrumental ? undefined : sungById(entry.id);
    const song = studio.validateSong(JSON.parse(JSON.stringify(entry.song)));
    // Les cançons antigues recuperen el balanç nou quan es tornen a gravar.
    builder.balanceProminentBass(song.settings);
    return { id: entry.id, replay: true, take: !instrumental && savedTakes.has(entry.id), sung, song };
  }
  // filler: cal una cançó per omplir la cua mentre Umidaji en canta una altra (o no hi ha banc de veu).
  function chooseSong(filler = false) {
    const choice = pickSong(filler);
    if (activeFavorite()) favoriteTurn = !!engine.SUBGENRES[favorite]?.experimental || choice.song.settings.subgenre !== favorite;
    return choice;
  }
  function pickSong(filler) {
    // Torn del subgènere principal: només en sonen d'aquest; altrament, de qualsevol altre.
    const main = activeFavorite(), chosenStyle = batucadaStyle();
    // Les gravacions de piano sol continuen disponibles manualment a l’historial.
    const pianoBand = main === 'pianoska';
    const fits = e => chosenStyle ? e.subgenre === chosenStyle : pianoBand ? e.subgenre === main && e.song?.settings?.pianoSkaVersion === 7 : !engine.SUBGENRES[e.subgenre]?.experimental && (!main || (favoriteTurn ? e.subgenre === main : e.subgenre !== main));
    const all = readHistory(), history = all.filter(fits), queued = [current?.id, ...queue.map(t => t.id), ...played.slice(-REPLAY_MEMORY)];
    // Amb prou repertori cantat, la cua s'omple amb cançons que t'han agradat i ja tenen veu.
    const repertoire = instrumental ? [] : history.filter(e => inStation(e.style) && e.vote === 1 && savedTakes.has(e.id));
    const rested = repertoire.filter(e => !queued.includes(e.id));
    if (filler && repertoire.length >= REPERTOIRE_MIN && rested.length) {
      rested.sort((a, b) => (a.lastPlayed || 0) - (b.lastPlayed || 0));
      const entry = pickOne(rested.slice(0, Math.max(1, Math.ceil(rested.length / 2))));
      try { return historyChoice(entry); }
      catch (error) { console.warn('Cançó de l’historial no vàlida', error); }
    }
    const liked = history.filter(e => inStation(e.style) && e.vote === 1 && !queued.includes(e.id) && (!instrumental || !hasVoice(e.song)));
    if (liked.length && sinceReplay >= REPLAY_EVERY && !queue.some(t => t.replay) && Math.random() < REPLAY_CHANCE) {
      // Entre les preferides, les que fa més que no sonen.
      liked.sort((a, b) => (a.lastPlayed || 0) - (b.lastPlayed || 0));
      const entry = pickOne(liked.slice(0, Math.max(1, Math.ceil(liked.length / 2))));
      try { return historyChoice(entry); }
      catch (error) { console.warn('Cançó de l’historial no vàlida', error); }
    }
    // Emissora Batucada: cançó nova només de percussió, amb un ritme diferent de l'anterior.
    if (station === 'batucada') {
      // Inici compost a mà (vegeu «Compon l'inici»): només per a la cançó següent.
      const custom = customOpening; customOpening = null;
      const song = studio.validateSong(builder.createBatucadaSong(engine, { seed: studio.newSeed(), avoidRhythm: lastSubgenre, ...(chosenStyle ? { rhythm: chosenStyle } : {}),
        ...(custom ? { rhythm: custom.style, bpm: custom.bpm, opening: custom.opening } : {}),
        // Short: 60–90 segons, intensa i amb canvis de ritme.
        ...(shortMode ? { short: true } : {}),
        avoidTitles: [...queue.map(t => t.song.title), ...all.slice(0, 150).map(e => e.title)].filter(Boolean) }));
      lastSubgenre = song.settings.batucadaRhythm;
      return { id: studio.uid(), replay: false, song };
    }
    // Cançó nova: subgènere a l'atzar (diferent de l'anterior) i estructura que s'allunya de les últimes.
    // A l'emissora Ska-Punk els dos estils s'alternen (tres de cada quatre vegades canvia d'estil).
    const lastStyle = engine.SUBGENRES[lastSubgenre]?.style;
    const style = main && favoriteTurn ? engine.SUBGENRES[main].style : station !== 'mix' ? station : !lastStyle ? pickOne(['ska', 'punk']) : Math.random() < .75 ? (lastStyle === 'ska' ? 'punk' : 'ska') : lastStyle;
    const keys = Object.keys(engine.SUBGENRES).filter(key => engine.SUBGENRES[key].style === style && !engine.SUBGENRES[key].experimental && (!main || favoriteTurn || key !== main));
    const fresh = keys.filter(key => key !== lastSubgenre);
    const subgenre = main && favoriteTurn ? main : pickOne(fresh.length ? fresh : keys);
    // Les que ja esperen torn també compten com a recents.
    const waitingSongs = queue.map(t => ({ subgenre: t.song.settings.subgenre, style: t.song.settings.style, song: t.song })).reverse();
    const recent = [...waitingSongs, ...all.filter(e => Array.isArray(e.song?.sections)).sort((a, b) => (b.lastPlayed || b.created) - (a.lastPlayed || a.created))].slice(0, 12)
      .map(e => ({ subgenre: e.subgenre, style: e.style, plan: [...e.song.sections].sort((a, b) => a.start - b.start).map(s => [s.type, s.bars]),
        // La cançó sencera, perquè la nova no s'assembli a les últimes (riff, tonalitat, tempo, ritmes, harmonia...).
        song: e.song }));
    // Cada cançó nova porta lletra en català; la melodia de veu la segueix.
    // A la ràdio instrumental no n'hi ha: els vents porten el tema.
    const options = { minutes: 2 + Math.floor(Math.random() * 7) * .25, vocal: !instrumental, bandProfiles: true, ...(instrumental ? {} : { autoLyrics: 'ca' }), seed: studio.newSeed(), vary: true, recent,
      // Títols de les últimes 150 cançons (i de les que esperen a la cua): no es repeteixen.
      avoidTitles: [...queue.map(t => t.song.title), ...all.slice(0, 150).map(e => e.title)].filter(Boolean),
      liked: all.filter(e => e.subgenre === subgenre && e.vote === 1).map(e => e.song) };
    // Punk: sobretot una guitarra, sovint dues i només excepcionalment tres.
    // A la ràdio instrumental hi ha d'haver guitarra solista: dues guitarres i, de vegades, tres.
    if (style === 'punk') { const dice = Math.random(); options.guitars = instrumental ? (dice < .65 ? 2 : 3) : dice < .5 ? 1 : dice < .92 ? 2 : 3; }
    // Si hi ha guitarra solista (dues guitarres o més), li toca la guitarra següent de la rotació.
    if (style === 'punk' && options.guitars > 1) {
      options.leadGuitar = leadTurn % (builder.PUNK_LEAD_GUITARS?.length || 3);
      leadTurn++; try { localStorage.setItem(LEAD_KEY, String(leadTurn)); } catch {}
    }
    if (subgenre === 'pianoska') options.melodyPreference = pianoSka.melodyPreferences(readMelodyTests());
    const song = studio.validateSong(builder.createAutoSong(engine, subgenre, options));
    lastSubgenre = subgenre;
    return { id: studio.uid(), replay: false, song };
  }

  // ── Gravació d'una cançó sencera ─────────────────────────────────────
  // WAV de 16 bits amb dos segons de silenci al final: així la pausa entre
  // cançons també funciona amb la pantalla apagada.
  async function wavBlob(channels, gapSeconds) {
    const frames = channels[0].length, total = frames + Math.round(gapSeconds * RATE);
    if (new Uint8Array(new Uint16Array([1]).buffer)[0] !== 1) { // Processador big-endian: codificador genèric.
      const padded = channels.map(c => { const out = new Float32Array(total); out.set(c); return out; });
      return new Blob([audioUtils.encodeWav(padded, RATE)], { type: 'audio/wav' });
    }
    const header = new DataView(new ArrayBuffer(44)), bytes = total * 4;
    const ascii = (offset, text) => { for (let i = 0; i < text.length; i++) header.setUint8(offset + i, text.charCodeAt(i)); };
    ascii(0, 'RIFF'); header.setUint32(4, 36 + bytes, true); ascii(8, 'WAVE'); ascii(12, 'fmt '); header.setUint32(16, 16, true);
    header.setUint16(20, 1, true); header.setUint16(22, 2, true); header.setUint32(24, RATE, true); header.setUint32(28, RATE * 4, true);
    header.setUint16(32, 4, true); header.setUint16(34, 16, true); ascii(36, 'data'); header.setUint32(40, bytes, true);
    const pcm = new Int16Array(total * 2), left = channels[0], right = channels[1], CHUNK = 500000;
    for (let from = 0; from < frames; from += CHUNK) {
      const to = Math.min(frames, from + CHUNK);
      for (let i = from; i < to; i++) {
        const l = left[i] < -1 ? -1 : left[i] > 1 ? 1 : left[i], r = right[i] < -1 ? -1 : right[i] > 1 ? 1 : right[i];
        pcm[i * 2] = l * (l < 0 ? 32768 : 32767); pcm[i * 2 + 1] = r * (r < 0 ? 32768 : 32767);
      }
      await breathe();
    }
    return new Blob([header.buffer, pcm.buffer], { type: 'audio/wav' });
  }
  async function downloadTrack(choice, signal) {
    const { song, sung } = choice;
    const response = await fetch(new URL(`cantades/${sung.file}`, document.baseURI), { signal });
    if (!response.ok) throw new Error(`No s’ha pogut baixar la cançó cantada (error ${response.status})`);
    const blob = await response.blob();
    const lines = Array.isArray(sung.lines) ? sung.lines.filter(l => l && Number.isFinite(l.at) && typeof l.text === 'string') : [];
    let at = 0;
    const timeline = studio.segmentsOf(song).map(seg => {
      const bpm = seg.section?.bpm ?? song.settings.bpm, length = seg.bars * 240 / bpm;
      const mark = { at, name: seg.section ? engine.SONG_PARTS[seg.section.type].name : 'Base', bpm, lines: lines.filter(l => l.at >= at && l.at < at + length) };
      at += length;
      return mark;
    });
    return { ...choice, sung: true, voiceTimbre: sung.voiceTimbre, seconds: Number(sung.seconds) || at, timeline, url: URL.createObjectURL(blob) };
  }

  function renderPlan(song, segments = studio.segmentsOf(song)) {
    let at = 0;
    return segments.map(seg => {
      const spec = engine.composeSongPart(song.settings, studio.partFor(song, seg)), bpm = seg.section?.bpm ?? song.settings.bpm;
      const frames = Math.round(seg.bars * 240 / bpm * RATE), lyrics = seg.section?.lyrics?.trim();
      const vocal = !!lyrics && spec.instruments.includes('vocal') && !!spec.lines?.vocal?.length;
      const item = { seg, spec, bpm, frames, lyrics, vocal, at };
      at += frames / RATE;
      return item;
    });
  }

  function scoreNotes(song, plan) {
    return window.SkaBrowserSinging.scoreNotes(plan.filter(p => p.vocal).map(p => ({
      at: p.at, bpm: p.bpm, text: p.lyrics, melody: p.spec.lines.vocal, type: p.seg.section.type
    })), engine.lyricWords, song.settings.swing || 0);
  }

  async function loadTake(choice, plan) {
    if (!choice.take || !plan.some(p => p.vocal)) return null;
    const stored = await browserSinger.takes.load(choice.id).catch(() => null);
    if (!stored) savedTakes.delete(choice.id);
    return stored;
  }

  // Batucada: cada cop de la secció com a [segon de la cançó, instrument de la graella], ordenats i sense
  // repetir els dels altres músics de la mateixa peça (sonen alhora).
  function batucadaHits(spec, at) {
    const seen = new Set(), hits = [];
    for (const [bar, beat, note] of spec.batucadaLine) {
      const row = engine.batucadaRowOf(note), time = at + (bar * 4 + beat) * spec.beat, key = `${Math.round(time * 1000)}:${row}`;
      if (row < 0 || seen.has(key)) continue;
      seen.add(key); hits.push([time, row]);
    }
    return hits.sort((a, b) => a[0] - b[0]);
  }
  async function renderBand(song, plan, withVoice, active, progress) {
    const bars = plan.reduce((n, { seg }) => n + seg.bars, 0), parts = [], lengths = [], timeline = [];
    let done = 0;
    for (const { seg, spec, bpm, frames, vocal, at } of plan) {
      if (!active()) throw CANCELLED;
      const renderSpec = withVoice && vocal ? { ...spec, instruments: spec.instruments.filter(name => name !== 'vocal'), lines: { ...spec.lines, vocal: [] } } : spec;
      let data;
      if (renderSpec.instruments.length) {
        data = await sampleAudio.render(renderSpec, RATE, { onProgress: update => {
          if (!active()) return;
          if (update.stage === 'loading') progress('bank', update.value);
          else progress('render', (done + seg.bars * (update.stage === 'rendering' ? update.value || 0 : 0)) / bars);
        } });
      } else {
        const empty = Math.round((spec.seconds + TAIL_SECONDS) * RATE);
        data = [new Float32Array(empty), new Float32Array(empty)];
      }
      if (!active()) throw CANCELLED;
      if (seg.section?.fade) data = audioUtils.applyFade(data, Math.min(frames, data[0].length), seg.section.fade);
      parts.push(data); lengths.push(Math.min(frames, data[0].length));
      timeline.push({ at, name: seg.section ? engine.SONG_PARTS[seg.section.type].name : 'Base', bpm, lines: lyricLines(song, seg, spec, at),
        ...(Array.isArray(spec.batucadaLine) ? { hits: batucadaHits(spec, at) } : {}) });
      done += seg.bars;
      progress('render', done / bars);
    }
    progress('mix', 1);
    await breathe();
    if (!active()) throw CANCELLED;
    return { band: audioUtils.mixSections(parts, lengths), timeline };
  }

  async function renderTrack(choice, { band, timeline }, pcm) {
    const { subgenre, seed, saturation: amount } = choice.song.settings;
    const mixed = pcm ? browserSinger.mix(pcm, band, subgenre, { seed, amount }) : band;
    const seconds = mixed[0].length / RATE, blob = await wavBlob(mixed, GAP_SECONDS);
    return { ...choice, sung: !!pcm, voiceTimbre: pcm ? browserSinger.timbreName(subgenre) : null, seconds, timeline, url: URL.createObjectURL(blob) };
  }

  async function prepare(mine) {
    setPrep({ stage: 'compose', value: 0 });
    await breathe();
    await restoringBank;
    await takesReady;
    await bankImport?.catch(() => {});
    if (sungCatalog === null) await loadSung();
    const active = () => mine === session;
    if (!active()) throw CANCELLED;
    const controller = new AbortController();
    generationController = controller;
    const choice = openingChoice || chooseSong(!canSing()), song = choice.song;
    const progress = (stage, value) => setPrep({ stage, value, title: song.title });
    if (choice.sung) {
      progress('download', 0);
      return downloadTrack(choice, controller.signal);
    }
    const plan = renderPlan(song), stored = await loadTake(choice, plan);
    if (!active()) throw CANCELLED;
    // Umidaji canta a part: la ràdio continua preparant la cua mentrestant.
    const voiceController = new AbortController();
    let job = null, finishVoice;
    if (!stored && canSing() && song.settings.lang === 'ca') {
      const notes = scoreNotes(song, plan);
      if (notes.length) {
        job = browserSinger.start({
          notes, subgenre: song.settings.subgenre, signal: voiceController.signal,
          onProgress: value => { if (parked?.controller === voiceController) { parked.progress = value; renderPrep(); } }
        });
        const finished = new Promise(resolve => { finishVoice = resolve; });
        parked = { controller: voiceController, title: song.title, progress: 0, finished };
      }
    }
    try {
      const rendered = await renderBand(song, plan, !!(job || stored), active, progress);
      if (!job) return renderTrack(choice, rendered, stored);
      // Quan Umidaji acabi, la cançó passa al davant de la cua.
      // Mentrestant la ràdio continua preparant-ne d'altres.
      (async () => {
        try {
          const pcm = await job.result;
          // La veu es desa: si la cançó agrada, tornarà a sonar cantada sense haver-la de cantar de nou.
          await browserSinger.takes.save(choice.id, pcm).then(() => { savedTakes.add(choice.id); pruneTakes(choice.id); }).catch(error => console.warn('No s’ha pogut desar la veu:', error));
          if (mine !== session) return;
          const track = await renderTrack(choice, rendered, pcm);
          if (!active()) { URL.revokeObjectURL(track.url); return; }
          queue.unshift(track);
        } catch (error) {
          if (mine !== session || voiceController.signal.aborted) return;
          console.warn('Umidaji no ha pogut cantar «' + song.title + '»:', error);
          toast('Umidaji no ha pogut cantar una cançó. La ràdio continua amb la melodia de guia.');
        } finally {
          if (parked?.controller === voiceController) parked = null;
          finishVoice();
          if (mine === session && station) { if (queue.length && waiting) advance(); else renderPrep(); fill(session); }
        }
      })();
      return null;
    } catch (error) {
      // Si la banda no s'ha pogut fer, la veu que s'estava cantant ja no serveix.
      if (parked?.controller === voiceController) { parked = null; voiceController.abort(); }
      finishVoice?.();
      throw error;
    }
  }
  // Es pot posar una cançó a cantar: hi ha el banc de veu i Umidaji no en canta cap altra.
  const canSing = () => !instrumental && station !== 'batucada' && !!browserSinger?.available && !parked && !historyVoice;
  // Moment en què comença cada vers: la primera nota de la melodia de veu que el canta
  // (cada síl·laba és una nota, en ordre).
  function lyricLines(song, seg, spec, at) {
    const text = seg.section?.lyrics?.trim(), notes = spec.lines?.vocal;
    if (!text || !Array.isArray(notes) || !notes.length) return [];
    const info = engine.analyzeLyrics(text, song.settings.lang), lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const beat = 60 / (seg.section?.bpm ?? song.settings.bpm), sorted = [...notes].sort((a, b) => a[0] * 4 + a[1] - (b[0] * 4 + b[1]));
    const out = []; let index = 0;
    info.syllables.forEach((count, k) => {
      const first = sorted[index];
      if (first && lines[k]) out.push({ at: at + (first[0] * 4 + first[1]) * beat, text: lines[k] });
      index += count;
    });
    return out;
  }
  // Manté sempre cançons a punt. Si una falla, en prova una altra; si falla tres vegades, ho torna
  // a provar sol al cap d'una estona (amb la pantalla apagada ningú pot prémer «Torna-ho a provar»).
  async function fill(mine) {
    if (filling || station === 'piano') return;
    filling = true;
    let fatal = null;
    try {
      clearTimeout(retryTimer);
      // A més de les cançons de la cua, sempre n'hi ha una cantant-se si hi ha veu (i la cua no és plena de més).
      while (mine === session && station && (queue.length < AHEAD || canSing() && queue.length <= AHEAD)) {
        try {
          const track = await prepare(mine);
          if (!track) continue;   // s'està cantant a part: arribarà a la cua quan estigui
          if (mine !== session) { URL.revokeObjectURL(track.url); break; }
          if (openingChoice?.id === track.id) {
            lastSubgenre = track.song.settings.subgenre;
            if (activeFavorite()) favoriteTurn = !!engine.SUBGENRES[favorite]?.experimental || lastSubgenre !== favorite;
            openingChoice = null;
          }
          queue.push(track); failures = 0;
          if (waiting) advance(); else renderPrep();
        } catch (error) {
          if (error === CANCELLED || mine !== session) break;
          console.error(error);
          if (++failures >= 3) { fatal = error; break; }
        }
      }
    } finally { filling = false; }
    if (mine !== session) { if (station) fill(session); return; }
    setPrep(fatal ? { stage: 'error', message: reasonOf(fatal) } : null);
    if (fatal) retryTimer = setTimeout(() => { if (mine === session && station) { failures = 0; fill(session); } }, 30000);
    if (queue.length && waiting) advance();
  }

  // ── Reproducció ──────────────────────────────────────────────────────
  // Un sol element <audio>: es desbloqueja amb el toc de triar emissora i
  // després pot canviar de cançó tot sol, també amb el mòbil bloquejat.
  let silenceUrl = null, onTrack = false;
  function playSilence() {
    // No és silenci del tot: un fons greu a −60 dB, que no se sent però fa que el mòbil consideri
    // que la pàgina està sonant i no l'adormi mentre es prepara la cançó.
    if (!silenceUrl) {
      const hum = new Float32Array(RATE * 2); let low = 0;
      for (let i = 0; i < hum.length; i++) { low += (Math.random() * 2 - 1 - low) * .02; hum[i] = low * .012 * Math.min(1, i / 2000, (hum.length - i) / 2000); }
      silenceUrl = URL.createObjectURL(new Blob([audioUtils.encodeWav([hum, hum], RATE)], { type: 'audio/wav' }));
    }
    onTrack = false; audio.loop = true; audio.src = silenceUrl;
    return audio.play().catch(() => {});
  }
  function advance() {
    if (!station) return;
    if (!queue.length) {
      // La següent encara no és a punt: silenci fins que arribi.
      waiting = true; if (current) { URL.revokeObjectURL(current.url); current = null; }
      playSilence(); renderPlayer(); fill(session); return;
    }
    playTrack(queue.shift());
  }
  function playTrack(track) {
    waiting = false;
    if (current && current !== track) URL.revokeObjectURL(current.url);
    current = track;
    const now = Date.now(), list = readHistory(), old = list.find(e => e.id === current.id);
    if (old) {
      old.plays = (old.plays || 1) + 1; old.lastPlayed = now;
      if (current.sung) old.sung = true;
    }
    else list.unshift({ id: current.id, title: current.song.title, style: styleOf(current.song), subgenre: kindOf(current.song),
      seconds: Math.floor(current.seconds), created: now, lastPlayed: now, plays: 1, vote: 0, comment: '', ...(current.sung ? { sung: true } : {}), song: current.song });
    writeHistory(list);
    if (station) { played.push(current.id); sinceReplay = current.replay ? 0 : sinceReplay + 1; }
    onTrack = true; userPaused = false; needsTap = false; audio.loop = false; audio.src = current.url; audio.currentTime = 0;
    audio.play().catch(() => { if (onTrack && audio.paused) { needsTap = true; renderPlayer(); } });
    mediaMetadata(); renderPlayer(); renderHistory();
    fill(session);
  }
  function chooseStation(style, firstTrack = null) {
    if (!STATIONS[style]) return;
    if (style === 'piano') { startPiano(); return; }
    if (station === 'piano') stopPiano();
    referenceAudio?.pause(); referenceScoreAudio?.pause();
    cancelHistoryPlayback();
    studio.stop();
    generationController?.abort();
    parked?.controller.abort(); parked = null;
    session++; station = style; waiting = true; failures = 0; played = []; sinceReplay = REPLAY_EVERY; lastSubgenre = null; favoriteTurn = true;
    dropTracks(); openingChoice = firstTrack;
    // Mentre la ràdio està engegada, el navegador no ha de congelar la pàgina en segon pla.
    if (navigator.locks?.request && !releaseLock) navigator.locks.request('radiospam-on-air', () => new Promise(resolve => { releaseLock = resolve; })).catch(() => {});
    playSilence(); // dins del toc: desbloqueja el so per a tota la sessió
    setPrep({ stage: 'compose', value: 0 });
    $('radio-invite').hidden = true;
    showAddress(true);
    showScreen('player'); renderPlayer(); fill(session);
  }
  // Adreça i títol de la pestanya amb el nom de l'emissora (i de l'estil de batucada, si n'hi ha un de triat).
  function stationUrl(style = station) {
    const url = new URL(location.href);
    url.hash = '';
    url.searchParams.delete('emissora'); url.searchParams.delete('estil');
    if (style) {
      url.searchParams.set('emissora', STATION_SLUGS[style]);
      const chosen = style === 'batucada' && favorite.startsWith('batucada:') ? STYLE_SLUGS[favorite.slice(9)] : style === 'piano' ? pianoGenres[pianoGenre]?.slug : null;
      if (chosen) url.searchParams.set('estil', chosen);
    }
    return url.href;
  }
  function stationName(style = station) {
    const chosen = style === 'batucada' && favorite.startsWith('batucada:') ? engine.BATUCADA_RHYTHMS[favorite.slice(9)]?.name : style === 'piano' ? pianoGenres[pianoGenre]?.name : null;
    return chosen ? `${STATIONS[style]} · ${chosen}` : STATIONS[style] || '';
  }
  function showAddress(push) {
    const href = stationUrl();
    document.title = station ? `${stationName()} · Radio Spam` : 'Radio Spam';
    $('radio-share').hidden = !station;
    if (href === location.href) return;
    try { history[push ? 'pushState' : 'replaceState']({ station }, '', href); } catch {}
  }
  // Enllaç per compartir: la pàgina de l'emissora (punk/, batucada/percudium/…), que porta el títol
  // «Escolta Punk a Ràdio SPAM» i la seva imatge per a WhatsApp i les altres apps, i obre la ràdio.
  function shareLink(style = station) {
    if (style === 'piano' && pianoGenres[pianoGenre]) {
      const genre = pianoGenres[pianoGenre];
      return { url: new URL(`piano/${genre.slug}/`, new URL('.', location.href)).href, title: `Escolta Piano ${genre.name} a Ràdio SPAM` };
    }
    const chosen = style === 'batucada' && favorite.startsWith('batucada:') ? favorite.slice(9) : null;
    const path = `${STATION_SLUGS[style]}/${chosen && STYLE_SLUGS[chosen] ? `${STYLE_SLUGS[chosen]}/` : ''}`;
    const label = chosen && engine.BATUCADA_RHYTHMS[chosen] ? `Batucada ${engine.BATUCADA_RHYTHMS[chosen].name}` : STATIONS[style];
    return { url: new URL(path, new URL('.', location.href)).href, title: `Escolta ${label} a Ràdio SPAM` };
  }
  // Comparteix l'emissora: el full de compartir del dispositiu o, si no n'hi ha, l'enllaç copiat.
  async function shareStation() {
    if (!station) return;
    const { url, title } = shareLink();
    if (navigator.share) {
      try { await navigator.share({ title, text: title, url }); return; }
      catch (error) { if (error?.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(`${title} ${url}`); toast(`Enllaç copiat: ${title}`); }
    catch { window.prompt('Copia l’enllaç de l’emissora:', url); }
  }
  function dropTracks() {
    for (const track of [current, ...queue]) if (track) URL.revokeObjectURL(track.url);
    current = null; queue = []; prep = null;
  }
  function leaveStation(home = true) {
    if (station === 'piano') stopPiano();
    generationController?.abort();
    parked?.controller.abort(); parked = null;
    cancelHistoryPlayback();
    if (!historyVoice && !bankImport) browserSinger?.dispose();
    session++; station = null; openingChoice = null; waiting = false; onTrack = false;
    clearTimeout(retryTimer); releaseLock?.(); releaseLock = null;
    audio.pause(); audio.removeAttribute('src'); audio.load();
    dropTracks();
    if (!home) return;
    showScreen('home');
    showAddress(false);
    if ('mediaSession' in navigator) { try { navigator.mediaSession.metadata = null; } catch {} }
  }
  function togglePlay() {
    if (!current || !onTrack) return;
    if (audio.paused) { userPaused = false; needsTap = false; audio.play().catch(error => toast(`No s’ha pogut reproduir: ${reasonOf(error)}`)); }
    else { userPaused = true; audio.pause(); }
  }
  function skip() { if (queue.length) advance(); }
  audio.addEventListener('ended', () => { if (onTrack && station) advance(); else renderPlayer(); });
  audio.addEventListener('error', () => {
    if (!onTrack) return;
    console.error(audio.error); toast('Aquesta cançó no s’ha pogut reproduir.');
    onTrack = false;
    if (station) advance(); else renderPlayer();
  });
  for (const type of ['play', 'pause', 'playing']) audio.addEventListener(type, () => renderPlayer());
  audio.addEventListener('timeupdate', renderProgress);

  function mediaMetadata() {
    if (!('mediaSession' in navigator) || !current) return;
    try {
      if (window.MediaMetadata) navigator.mediaSession.metadata = new window.MediaMetadata({ title: current.song.title, artist: `Radio Spam · ${songKind(current.song)}`, album: station ? `Emissora ${STATIONS[station]}` : 'Historial' });
    } catch {}
  }
  if ('mediaSession' in navigator) {
    const handlers = {
      play: () => { if (station === 'piano') pianoPlayer?.resume(); else if (audio.paused) togglePlay(); },
      pause: () => { if (station === 'piano') pianoPlayer?.pause(); else if (!audio.paused) togglePlay(); },
      nexttrack: () => { if (station !== 'piano') skip(); }
    };
    for (const [action, handler] of Object.entries(handlers)) { try { navigator.mediaSession.setActionHandler(action, handler); } catch {} }
  }

  // ── Proves de melodia ──────────────────────────────────────────────
  const MELODY_KEY = 'radiospam.melodyTests', MELODY_LABELS = ['A', 'B', 'C'];
  const melodyAudio = $('melody-audio'), pianoSka = window.SkaPianoSka;
  let melodyTest = null, memoryTests = null, melodyRequest = 0, fragment = null;
  const fragmentUrls = new Map();
  function readMelodyTests() {
    if (memoryTests) return memoryTests;
    try {
      const entries = JSON.parse(localStorage.getItem(MELODY_KEY));
      return Array.isArray(entries) ? entries.filter(test => test?.id && test.song && test.variants?.length === 3) : [];
    } catch { return []; }
  }
  function saveMelodyTest(test) {
    const entries = readMelodyTests().filter(entry => entry.id !== test.id);
    entries.unshift(test);
    try { localStorage.setItem(MELODY_KEY, JSON.stringify(entries)); memoryTests = null; }
    catch {
      if (!memoryTests) toast('El navegador no deixa desar les proves. Exporta-les abans de tancar la pàgina.');
      memoryTests = entries;
    }
    renderHistory();
  }
  function closeMelodyTest() {
    melodyRequest++;
    melodyAudio.pause();
    if (melodyAudio.hasAttribute('src')) { melodyAudio.removeAttribute('src'); melodyAudio.load(); }
    for (const url of fragmentUrls.values()) URL.revokeObjectURL(url);
    fragmentUrls.clear();
    fragment = null; melodyTest = null;
    melodyAudio.hidden = true;
    $('melody-new').disabled = false;
  }
  function showMelodyTest(test = null) {
    if (station || current || historyPlayback) leaveStation();
    studio.stop();
    openHistory(false);
    closeMelodyTest();
    showScreen('melody');
    $('radio-melody').scrollTop = 0;
    $('melody-title').focus();
    showMelodyForm(test);
  }
  function showMelodyForm(test) {
    melodyTest = test;
    $('melody-test').hidden = !test;
    $('melody-status').textContent = '';
    if (!test) return;
    $('melody-genre').value = test.song.settings.subgenre;
    $('melody-context').textContent = `${songKind(test.song)} · ${test.bpm} BPM · ${keyName({ settings: { ...test.song.settings, tonic: test.tonic ?? test.song.settings.tonic } })} · ${Math.round(test.bars * 240 / test.bpm)} s per fragment`;
    $('melody-vote').value = test.vote || '';
    $('melody-recall-label').hidden = !test.variants.some(variant => variant.motif);
    $('melody-recall').value = test.recall || '';
    $('melody-comment').value = test.comment || '';
    $('melody-full-version').value = MELODY_LABELS.includes(test.vote) ? test.vote : 'A';
    const row = $('melody-fragments');
    row.replaceChildren(...test.variants.map(variant => {
      const button = make('button', 'radio-button', `▶ Fragment ${variant.label}`);
      button.type = 'button';
      button.dataset.fragment = variant.label;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => playMelodyFragment(variant));
      return button;
    }));
  }
  async function generateMelodyTest() {
    const subgenres = Object.keys(engine.SUBGENRES).filter(key => engine.SUBGENRES[key].style === 'ska' && !engine.SUBGENRES[key].experimental);
    const key = $('melody-genre').value || pickOne(subgenres);
    closeMelodyTest();
    showMelodyForm(null);
    const request = melodyRequest;
    $('melody-new').disabled = true;
    $('melody-status').textContent = 'Component tres variants de la tornada…';
    try {
      await breathe();
      if (request !== melodyRequest) return;
      // La primera tornada amb prou notes audibles permet comparar els motius en el seu context real.
      for (let attempt = 0; attempt < 5; attempt++) {
        const song = studio.validateSong(builder.createAutoSong(engine, key, {
          seed: studio.newSeed(), minutes: 2.5, vocal: false, bandProfiles: true, candidates: 1,
          ...(key === 'pianoska' ? { melodyComparison: true } : {})
        }));
        for (const seg of studio.segmentsOf(song).filter(item => item.section?.type === 'chorus' && item.bars >= 2)) {
          const bpm = seg.section.bpm ?? song.settings.bpm;
          const bars = Math.min(seg.bars, Math.max(2, Math.floor(20 * bpm / 240)));
          const part = studio.partFor(song, seg);
          let variants;
          if (key === 'pianoska') {
            variants = song.pianoSkaAnalysis.motifs.map(motif => ({
              motif,
              notes: pianoSka.applyMelodyVariant(song, motif).sections.find(section => section.start === seg.start)
                .pianoSka.notes.filter(n => n[4] === 'synthLead' && n[0] < bars * 4)
                .map(([t, p, d]) => [Math.floor(t / 4), t % 4, p, d]),
            }));
            const heardScores = new Set();
            variants = variants.filter(({ notes }) => {
              const score = JSON.stringify(notes);
              if (heardScores.has(score)) return false;
              heardScores.add(score);
              return true;
            }).slice(0, 3);
            // Canvia la posició dels candidats perquè la lletra no suggereixi cap preferència.
            for (let i = variants.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [variants[i], variants[j]] = [variants[j], variants[i]];
            }
          } else {
            variants = builder.melodyTestVariants(engine, song.settings, part, bars, studio.newSeed());
          }
          if (variants.length < MELODY_LABELS.length) continue;
          const reference = engine.composeSongPart(song.settings, part);
          const test = { id: studio.uid(), created: Date.now(), song, bpm, bars, start: seg.start, tonic: reference.tonic,
            chords: reference.chords.slice(0, bars).map(chord => ({ symbol: chord.symbol || null, pitchClasses: chord.pcs,
              ...(chord.half ? { secondHalf: { symbol: chord.half.symbol || null, pitchClasses: chord.half.pcs } } : {}) })),
            variants: variants.map((variant, index) => ({ ...variant, label: MELODY_LABELS[index] })), heard: [], vote: '', comment: '' };
          saveMelodyTest(test);
          showMelodyForm(test);
          return;
        }
      }
      throw new Error('No s’ha trobat una tornada amb tres melodies diferents. Torna-ho a provar.');
    } catch (error) {
      if (request === melodyRequest) $('melody-status').textContent = reasonOf(error);
    } finally {
      if (request === melodyRequest) $('melody-new').disabled = false;
    }
  }
  const melodySongId = (test, label) => `melody-${test.id}-${label}`;
  function melodySong(test, variant) {
    const song = structuredClone(test.song);
    song.title = `${song.title.slice(0, 76)} · ${variant.label}`;
    if (variant.motif) return studio.validateSong(pianoSka.applyMelodyVariant(song, variant.motif));
    song.settings.riffSeed = variant.riffSeed;
    return studio.validateSong(song);
  }
  async function playMelodyFragment(variant) {
    const test = melodyTest, request = ++melodyRequest;
    melodyAudio.pause(); fragment = null;
    melodyAudio.hidden = true;
    for (const button of $('melody-fragments').children) button.setAttribute('aria-pressed', String(button.dataset.fragment === variant.label));
    $('melody-status').textContent = `Preparant el fragment ${variant.label}…`;
    try {
      let url = fragmentUrls.get(variant.label);
      if (!url) {
        await breathe();
        if (request !== melodyRequest) return;
        const song = melodySong(test, variant);
        const segment = studio.segmentsOf(song).find(item => item.start === test.start);
        if (!segment) throw new Error('No s’ha trobat el fragment de la prova.');
        const active = () => request === melodyRequest;
        const { band } = await renderBand(song, renderPlan(song, [segment]), false, active, stage => {
          if (stage === 'bank') $('melody-status').textContent = 'Carregant els instruments…';
        });
        const frames = Math.min(band[0].length, Math.round(test.bars * 240 / test.bpm * RATE));
        const excerpt = band.map(channel => channel.subarray(0, frames));
        const fade = Math.min(frames, Math.round(.2 * RATE));
        const tail = audioUtils.applyFade(excerpt.map(channel => channel.subarray(frames - fade)), fade, 'out');
        excerpt.forEach((channel, index) => channel.set(tail[index], frames - fade));
        const blob = await wavBlob(excerpt, 0);
        if (!active()) return;
        url = URL.createObjectURL(blob);
        fragmentUrls.set(variant.label, url);
      }
      if (request !== melodyRequest) return;
      fragment = variant.label;
      melodyAudio.src = url;
      melodyAudio.hidden = false;
      $('melody-status').textContent = `Fragment ${fragment}`;
      if (!historyOpen && root.classList.contains('radio-on')) await melodyAudio.play().catch(() => {});
    } catch (error) {
      if (request === melodyRequest) $('melody-status').textContent = `No s’ha pogut preparar el fragment. ${reasonOf(error)}`;
    }
  }
  function saveMelodyResponse() {
    if (!melodyTest) return;
    const vote = $('melody-vote').value, comment = $('melody-comment').value.trim();
    const recall = $('melody-recall-label').hidden ? '' : $('melody-recall').value;
    if (!vote && !recall && !comment && !melodyTest.vote && !melodyTest.recall && !melodyTest.comment) {
      $('melody-status').textContent = 'Tria una resposta o escriu un comentari.';
      return;
    }
    melodyTest.vote = vote; melodyTest.recall = recall; melodyTest.comment = comment; melodyTest.answered = Date.now();
    saveMelodyTest(melodyTest);
    $('melody-status').textContent = 'Resposta desada a l’historial.';
  }
  const melodyVoteName = { A: 'Fragment A', B: 'Fragment B', C: 'Fragment C', tie: 'M’agraden igual', none: 'Cap d’aquestes' };
  function showMelodyHistory(tests) {
    const box = $('radio-history-list');
    box.replaceChildren(...tests.map(test => {
      const item = make('li', 'history-item ska');
      const text = make('div', 'history-text');
      text.append(make('strong', '', test.song.title),
        make('small', '', `${new Date(test.created).toLocaleDateString('ca')} · ${songKind(test.song)} · ${melodyVoteName[test.vote] || (test.comment ? 'Amb comentari' : 'Pendent de resposta')}`));
      if (test.recall) text.append(make('small', '', `Motiu recordat · ${test.recall === 'none' ? 'Cap d’aquests' : melodyVoteName[test.recall]}`));
      if (test.comment) text.append(make('small', '', test.comment));
      const actions = make('div', 'history-song-actions');
      const open = make('button', 'radio-button', 'Obre la prova');
      open.type = 'button'; open.addEventListener('click', () => showMelodyTest(test));
      const remove = make('button', 'radio-button', 'Esborra');
      remove.type = 'button'; remove.addEventListener('click', () => {
        if (!window.confirm('Vols esborrar aquesta prova i la seva resposta?')) return;
        const remaining = readMelodyTests().filter(entry => entry.id !== test.id);
        try { localStorage.setItem(MELODY_KEY, JSON.stringify(remaining)); memoryTests = null; } catch { memoryTests = remaining; }
        if (melodyTest?.id === test.id) { closeMelodyTest(); showMelodyForm(null); }
        renderHistory();
      });
      actions.append(open, remove);
      item.append(text, actions);
      return item;
    }));
  }
  function exportMelodyTests(tests, history) {
    return tests.map(test => ({
      ...test,
      variants: test.variants.map(variant => {
        const match = history.find(e => e.id === melodySongId(test, variant.label));
        return { ...variant, fullSong: match ? { plays: match.plays || 1, vote: match.vote || 0, comment: match.comment || '' } : null };
      })
    }));
  }

  // ── Emissora Piano: una sola peça infinita (Relax-New Age o Èpic-New Age) ─
  // No passa per la cua de cançons ni per l'historial: piano-newage.js compon un fragment de 8 compassos rere
  // l'altre (sempre n'hi ha un parell a punt), els enganxa en una sola ona i la fa sonar per un element <audio>
  // (MP3 a una MediaSource, o WAV l'un rere l'altre): així continua sonant amb la pantalla del mòbil apagada.
  const pianoNewAge = window.PianoNewAge;
  let pianoPlayer = null, pianoFrame = 0, pianoKeys = null;
  function setPianoGenre(genre) {
    if (!pianoGenres[genre]) return;
    pianoGenre = genre;
    try { localStorage.setItem(PIANO_GENRE_KEY, genre); } catch {}
    for (const button of document.querySelectorAll('[data-piano-genre]')) button.setAttribute('aria-pressed', String(button.dataset.pianoGenre === genre));
    $('radio').dataset.genre = genre;
  }
  function startPiano() {
    if (!pianoNewAge) { toast('No s’ha pogut carregar el piano.'); return; }
    if (station) leaveStation(false);
    referenceAudio?.pause(); referenceScoreAudio?.pause();
    cancelHistoryPlayback();
    studio.stop();
    audio.pause(); audio.removeAttribute('src'); audio.load(); onTrack = false; waiting = false;
    session++; station = 'piano'; failures = 0;
    if (navigator.locks?.request && !releaseLock) navigator.locks.request('radiospam-on-air', () => new Promise(resolve => { releaseLock = resolve; })).catch(() => {});
    pianoPlayer ||= pianoNewAge.createPlayer({
      render: (spec, rate, options) => window.PianoSampleAudio.render(spec, rate, options), rate: RATE, media: $('piano-audio'),
      encoderUrl: 'piano-encoder.js?v=dev', wav: audioUtils.encodeWav, onChange: () => renderPiano(),
      onError: error => toast(`El piano s’ha encallat: ${reasonOf(error)}`)
    });
    setPianoGenre(pianoGenre);
    pianoPlayer.start(undefined, pianoGenre); // dins del toc: el navegador deixa engegar el so
    $('radio-invite').hidden = true;
    showAddress(true);
    showScreen('piano'); buildPianoKeys(); renderPiano();
    pianoMetadata();
    cancelAnimationFrame(pianoFrame); pianoFrame = requestAnimationFrame(pianoTick);
  }
  function pianoMetadata() {
    if (!('mediaSession' in navigator)) return;
    try { if (window.MediaMetadata) navigator.mediaSession.metadata = new window.MediaMetadata({ title: pianoGenres[pianoGenre]?.name || 'Piano', artist: 'Radio Spam · Piano', album: 'Emissora Piano' }); } catch {}
  }
  // Canvi de gènere: la peça torna a començar amb l'altre (dins del toc del botó).
  function choosePianoGenre(genre) {
    if (!pianoGenres[genre] || (genre === pianoGenre && pianoPlayer?.state.active)) return;
    setPianoGenre(genre);
    if (station !== 'piano') return;
    pianoPlayer.start(undefined, genre);
    showAddress(false); pianoMetadata(); renderPiano();
  }
  function stopPiano() {
    pianoPlayer?.stop(); cancelAnimationFrame(pianoFrame);
    $('radio-piano').classList.remove('is-playing');
  }
  function togglePiano() {
    const state = pianoPlayer?.state;
    if (!state?.active || !state.current) return;
    if (state.paused) pianoPlayer.resume(); else pianoPlayer.pause();
  }
  // Teclat de cinc octaves (Do2–Do7): s'hi encenen les notes que sonen (la melodia, d'un altre color).
  function buildPianoKeys() {
    if (pianoKeys) return;
    const box = $('piano-keys'), white = [0, 2, 4, 5, 7, 9, 11], whites = 36;
    pianoKeys = new Map(); let w = 0;
    for (let note = 36; note <= 96; note++) {
      const key = document.createElement('i'), isWhite = white.includes(note % 12);
      key.className = isWhite ? 'white' : 'black';
      key.style.left = `${(w / whites) * 100}%`;
      if (isWhite) w++;
      box.append(key); pianoKeys.set(note, key);
    }
  }
  function pianoTick() {
    if (station !== 'piano') return;
    const state = pianoPlayer?.state, cur = state?.current;
    if (cur) {
      const t = cur.offset;
      const chord = [...cur.chords].reverse().find(c => c.time <= t + .02);
      $('piano-chord').textContent = chord ? chord.label : '';
      $('piano-time').textContent = clock(Math.max(0, state.elapsed));
      const melody = new Set(cur.melody.filter(n => n.time <= t && t < n.time + Math.min(n.dur, 2.4)).map(n => n.note));
      const sounding = new Set(cur.notes.filter(n => n.time <= t && t < n.time + Math.min(n.dur, 2.4)).map(n => n.note));
      for (const [note, key] of pianoKeys || []) { key.classList.toggle('mel', melody.has(note)); key.classList.toggle('on', !melody.has(note) && sounding.has(note)); }
    }
    pianoFrame = requestAnimationFrame(pianoTick);
  }
  function renderPiano() {
    if (station !== 'piano' || !pianoPlayer) return;
    const state = pianoPlayer.state, cur = state.current, status = state.status, genre = pianoGenres[pianoGenre];
    const section = $('radio-piano'), failed = status.stage === 'error';
    section.classList.toggle('is-waiting', !cur);
    section.classList.toggle('is-playing', !!state.playing && !state.paused);
    $('piano-genre-tag').textContent = `Piano · ${genre?.name || ''}`;
    $('piano-title').textContent = genre?.name || 'Piano';
    const percent = status.value == null ? null : Math.round(status.value * 100);
    $('piano-loading-title').textContent = failed ? 'El piano s’ha encallat' : 'Obrint el piano…';
    $('piano-loading-detail').textContent = failed ? 'No s’ha pogut gravar el fragment. Torna-ho a provar.'
      : status.stage === 'bank' ? `Baixant el piano${percent == null ? '…' : ` · ${percent} %`}` : cur ? 'Ja sona…' : 'Component els primers compassos…';
    $('piano-loading-bar').style.width = `${status.stage === 'bank' ? percent ?? 0 : 0}%`;
    $('piano-loading-bar').parentElement.classList.toggle('unknown', status.stage !== 'bank' && !failed);
    $('piano-retry').hidden = !failed;
    const play = $('piano-play');
    play.disabled = !cur;
    play.querySelector('span').textContent = state.paused ? '▶' : '❚❚';
    play.setAttribute('aria-label', state.paused ? 'Reprodueix' : 'Pausa');
    if (cur) {
      $('piano-meta').textContent = `${cur.key} · ${cur.bpm} BPM · ${cur.meter}/4 · Capítol ${cur.chapter} · Fragment ${cur.index + 1}`;
      $('piano-section').textContent = `${cur.texture}${cur.pad && pianoGenre === 'relax' ? ' · amb pad' : ''}${cur.nextKey ? ` · modula cap a ${cur.nextKey}` : ''}`;
    }
    $('piano-ahead').textContent = state.ready ? `${state.ready} fragment${state.ready > 1 ? 's' : ''} a punt` : '';
    $('piano-next').textContent = !cur ? '' : failed ? 'No s’ha pogut compondre el fragment següent.'
      : status.stage === 'next' || status.stage === 'bank' ? 'Component el fragment següent mentre sona aquest…'
      : state.ready ? 'La melodia continua: el fragment següent ja és a punt.' : '';
    if ('mediaSession' in navigator) { try { navigator.mediaSession.playbackState = cur ? (state.paused ? 'paused' : 'playing') : 'none'; } catch {} }
  }
  $('piano-play').addEventListener('click', togglePiano);
  $('piano-retry').addEventListener('click', () => pianoPlayer?.retry());
  for (const button of document.querySelectorAll('[data-piano-genre]')) button.addEventListener('click', () => choosePianoGenre(button.dataset.pianoGenre));
  setPianoGenre(pianoGenre);

  // ── Pantalles ────────────────────────────────────────────────────────
  let historyOpen = false, filter = 'all';
  function showScreen(name) {
    $('radio-home').hidden = name !== 'home'; $('radio-player').hidden = name !== 'player'; $('radio-batucada').hidden = name !== 'batucada';
    $('radio-melody').hidden = name !== 'melody';
    $('radio-piano').hidden = name !== 'piano';
    if (name !== 'melody') closeMelodyTest();
    $('radio-back').hidden = name === 'home';
    if (name !== 'batucada') stopPreview?.();
    $('radio-back').setAttribute('aria-label', station ? 'Canvia d’emissora' : 'Torna a les emissores');
    $('radio').dataset.station = name === 'player' ? station || (current ? styleOf(current.song) : '') : name === 'piano' ? 'piano' : '';
  }
  function setPrep(value) { prep = value; renderPrep(); }
  function prepText() {
    if (!prep) return ['', null];
    if (prep.stage === 'error') return [`No s’ha pogut preparar la cançó: ${prep.message}`, null];
    if (prep.stage === 'bank') return [`Baixant els instruments${prep.value === null ? '…' : ` · ${Math.round(prep.value * 100)} %`}`, prep.value];
    if (prep.stage === 'compose') return ['Component una cançó nova…', 0];
    if (prep.stage === 'download') return ['Baixant una cançó cantada…', null];
    if (prep.stage === 'voice') return [`Umidaji canta la lletra${prep.value === null ? '…' : ' · ' + Math.round(prep.value * 100) + ' %'}`, prep.value];
    if (prep.stage === 'mix') return ['Fent la mescla final…', 1];
    return [`Gravant la banda · ${Math.round(prep.value * 100)} %`, prep.value];
  }
  function renderPrep() {
    const [text, value] = prepText(), failed = prep?.stage === 'error';
    // Sense cançó sonant, el progrés ocupa l'escenari; si en sona una, va a la línia de «A continuació».
    $('radio-loading-detail').textContent = waiting ? text : '';
    $('radio-loading-bar').style.width = `${Math.round((value ?? 0) * 100)}%`;
    $('radio-loading-bar').parentElement.classList.toggle('unknown', value === null && !failed);
    $('radio-loading-title').textContent = failed ? 'La banda s’ha encallat' : current || played.length ? 'Preparant la cançó següent…' : 'Afinant la banda…';
    $('radio-retry').hidden = !failed;
    const next = $('radio-next');
    const upcoming = queue[0];
    if (upcoming) next.textContent = `A continuació: «${upcoming.song.title}» · ${songKind(upcoming.song)}${upcoming.replay ? ' · 👍' : ''}${queue.length > 1 ? ` · i ${queue.length - 1} més a punt` : ''}`;
    else if (waiting) next.textContent = '';
    else next.textContent = text ? `A continuació: ${text[0].toLowerCase()}${text.slice(1)}` : '';
    if (parked && !waiting) next.textContent += `${next.textContent ? ' · ' : ''}Umidaji canta «${parked.title}» · ${Math.round(parked.progress * 100)} %`;
    next.classList.toggle('ready', !!upcoming);
    $('radio-skip').hidden = !station;
    $('radio-skip').disabled = !upcoming;
  }
  function renderPlayer() {
    const player = $('radio-player'), entry = current && readHistory().find(e => e.id === current.id);
    const isPlaying = !!current && onTrack && !audio.paused;
    player.classList.toggle('is-playing', isPlaying);
    player.classList.toggle('is-waiting', waiting || !current);
    $('radio-disc-label').textContent = (STATIONS[station || (current ? styleOf(current.song) : '')] || '').toUpperCase();
    $('radio-subgenre').textContent = current ? songKind(current.song) : `Emissora ${STATIONS[station] || ''}`;
    $('radio-replay').hidden = !current?.replay || entry?.vote !== 1;
    $('radio-sung').hidden = !current?.sung;
    $('radio-instrumental-tag').hidden = !current || hasVoice(current.song) || builder.isBatucadaSong(current.song);
    $('radio-title').textContent = current ? current.song.title : '';
    $('radio-meta').textContent = current ? `${builder.isBatucadaSong(current.song) ? 'Només percussió' : keyName(current.song)} · ${builder.isBatucadaSong(current.song) ? current.song.sections[0]?.bpm ?? current.song.settings.bpm : current.song.settings.bpm} BPM · ${clock(current.seconds)}${current.voiceTimbre ? ' · ' + current.voiceTimbre : ''}` : '';
    const play = $('radio-play');
    play.disabled = !current || !onTrack;
    play.firstElementChild.textContent = isPlaying ? '❚❚' : '▶';
    play.setAttribute('aria-label', isPlaying ? 'Pausa' : 'Reprodueix');
    play.classList.toggle('attention', needsTap && !isPlaying);
    for (const [key, value] of [['radio-up', 1], ['radio-down', -1]]) {
      $(key).disabled = !entry; $(key).setAttribute('aria-pressed', String(!!entry && entry.vote === value));
    }
    const comment = $('radio-comment');
    comment.disabled = !entry;
    if (comment.dataset.song !== (entry?.id || '')) { comment.value = entry?.comment || ''; comment.dataset.song = entry?.id || ''; $('radio-comment-state').textContent = ''; }
    $('radio-seek').disabled = !current || !onTrack;
    $('radio-duration').textContent = current ? clock(current.seconds) : '0:00';
    if ('mediaSession' in navigator) { try { navigator.mediaSession.playbackState = isPlaying ? 'playing' : current ? 'paused' : 'none'; } catch {} }
    renderPrep(); renderProgress();
  }
  // Batucada: el reproductor mostra tots els instruments del kit i s'encén cada un en el moment que sona.
  const kit = $('radio-kit'), kitChips = engine.BATUCADA.map(({ name }) => {
    const chip = document.createElement('li'); chip.textContent = name; kit.querySelector('ul').append(chip); return chip;
  });
  const KIT_BEFORE = .03, KIT_AFTER = .16; // el cop s'encén un instant abans i es manté uns 160 ms
  let kitFor = null, kitHits = [], kitFrame = 0;
  function renderKit() {
    if (kitFor !== current) { kitFor = current; kitHits = (current?.timeline || []).flatMap(mark => mark.hits || []); }
    kit.hidden = !current || !onTrack || !kitHits.length;
    if (kit.hidden) return;
    const t = audio.currentTime || 0, on = new Set();
    // Primer cop que encara pot estar encès (cerca binària) i, a partir d'aquí, els que cauen a la finestra.
    let lo = 0, hi = kitHits.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (kitHits[mid][0] < t - KIT_AFTER) lo = mid + 1; else hi = mid; }
    for (let i = lo; i < kitHits.length && kitHits[i][0] <= t + KIT_BEFORE; i++) on.add(kitHits[i][1]);
    kitChips.forEach((chip, row) => chip.classList.toggle('on', on.has(row)));
  }
  // ── Compon l'inici de la batucada ────────────────────────────────────
  // Els primers segons, sense editar cops. Amb patrons: el timbal de fons, el seu ritme (patrons fets, amb redoble
  // final si es vol) i els xiulets del mestre (deu patrons, que s'ajusten sols al ritme; vegeu builder.openingFrom).
  // Amb la veu: es grava uns segons («ta ta ta taaa»), se n'extreuen els cops, la força, els llargs i el tempo
  // (builder.extractVoiceRhythm) i la frase sona dues o tres vegades amb un xiulet llarg abans d'entrar la colla
  // (builder.voiceOpening); cal escoltar-la abans de començar. Volum del timbal i del xiulet, de fluix a molt fort:
  // després, tota la colla s'adapta al del timbal i els xiulets de la cançó al del xiulet.
  const OPENING_KEY = 'radiospam-batucada-opening', SHORT_KEY = 'radiospam.batucadaShort';
  const LEVEL_NAMES = ['Fluix', 'Suau', 'Normal', 'Fort', 'Molt fort'];
  let customOpening = null, validated = false, recording = null;
  let shortMode = (() => { try { return localStorage.getItem(SHORT_KEY) === '1'; } catch { return false; } })();
  const openingPanel = $('opening-panel'), previewAudio = new Audio();
  let design = (() => {
    const fresh = { row: 0, style: 'samba', bpm: 132, rhythm: 'samba', roll: true, whistles: 'dos-curts-llarg', mode: 'patterns', level: 3, whistleLevel: 4 };
    try {
      const saved = JSON.parse(localStorage.getItem(OPENING_KEY));
      // (Els inicis desats amb l'editor antic, de caselles, passen als patrons fets.)
      if (saved && engine.BATUCADA_RHYTHMS[saved.style]) return { ...fresh, ...saved,
        rhythm: builder.OPENING_RHYTHMS.some(([k]) => k === saved.rhythm) ? saved.rhythm : fresh.rhythm,
        whistles: builder.OPENING_WHISTLES.some(([k]) => k === saved.whistles) ? saved.whistles : fresh.whistles,
        mode: saved.mode === 'voice' && saved.voice ? 'voice' : 'patterns',
        level: [1, 2, 3, 4, 5].includes(saved.level) ? saved.level : 3, whistleLevel: [1, 2, 3, 4, 5].includes(saved.whistleLevel) ? saved.whistleLevel : 4 };
    } catch {}
    return fresh;
  })();
  const voiceMode = () => design.mode === 'voice' && !!design.voice;
  const openingOf = () => voiceMode()
    ? builder.voiceOpening(design.voice, { row: design.row, level: design.level, whistleLevel: design.whistleLevel })
    : builder.openingFrom(engine, design, design.bpm);
  const saveDesign = () => { try { localStorage.setItem(OPENING_KEY, JSON.stringify(design)); } catch {} };
  for (const [row, piece] of engine.BATUCADA.entries()) if (piece.note !== engine.BATUCADA_WHISTLE.note)
    $('opening-row').append(new Option(row === 0 ? `${piece.name} (timbal)` : piece.name, String(row)));
  for (const [key, rhythm] of Object.entries(engine.BATUCADA_RHYTHMS)) if (builder.BATUCADA_STYLES[key]) $('opening-style').append(new Option(rhythm.name, key));
  for (const [key, name] of builder.OPENING_RHYTHMS) $('opening-rhythm').append(new Option(name, key));
  for (const [key, name] of builder.OPENING_WHISTLES) $('opening-whistles').append(new Option(name, key));
  // La frase gravada, en text: ● fort, ○ normal, · fluix, — llarg, i un espai per temps.
  const voiceText = rhythm => {
    let text = '';
    for (let step = 0; step < rhythm.length; step++) {
      const note = rhythm.notes.find(n => n.step === step);
      if (step && step % 4 === 0) text += ' ';
      text += note ? ['·', '○', '●'][note.strength - 1] + (note.long ? '—' : '') : '_';
    }
    return text.replace(/_+$/, '');
  };
  function renderOpening() {
    const [low, high] = builder.BATUCADA_STYLES[design.style].bpm;
    design.bpm = Math.max(low, Math.min(high, design.bpm));
    const opening = openingOf(), bars = opening.steps.length, voice = voiceMode();
    $('opening-row').value = String(design.row); $('opening-style').value = design.style;
    $('opening-rhythm').value = design.rhythm; $('opening-whistles').value = design.whistles; $('opening-roll').checked = !!design.roll;
    for (const radio of document.querySelectorAll('[name="opening-mode"]')) radio.checked = radio.value === design.mode;
    $('opening-voice').hidden = design.mode !== 'voice';
    for (const item of document.querySelectorAll('.opening-pattern-only')) item.hidden = design.mode === 'voice';
    Object.assign($('opening-bpm'), { min: low, max: high, value: design.bpm });
    $('opening-length').textContent = `${design.bpm} BPM · ${bars} compassos · ${(bars * 240 / design.bpm).toFixed(1).replace('.', ',')} s`;
    $('opening-level').value = design.level; $('opening-level-name').textContent = LEVEL_NAMES[design.level - 1];
    $('opening-whistle-level').value = design.whistleLevel; $('opening-whistle-level-name').textContent = LEVEL_NAMES[design.whistleLevel - 1];
    const short = opening.whistles.filter(w => w[2] === 'short').length, long = opening.whistles.length - short;
    $('opening-whistle-count').textContent = opening.whistles.length ? `${short} curt${short === 1 ? '' : 's'} i ${long} llarg${long === 1 ? '' : 's'}, sobre els cops del timbal` : 'cap xiulet';
    if (design.voice) {
      const v = design.voice, reps = v.length === 16 ? 3 : 2, soft = v.notes.filter(n => n.strength === 1).length, strong = v.notes.filter(n => n.strength === 3).length;
      $('opening-voice-result').textContent = `${voiceText(v)}  ·  ${v.notes.length} cops (${strong} forts, ${soft} fluixos${v.notes.some(n => n.long) ? `, ${v.notes.filter(n => n.long).length} llargs` : ''}) · ${v.bpm} BPM · ${v.length / 16 === 1 ? 'un compàs' : 'dos compassos'} que sona ${reps} vegades · timbal triat: ${engine.BATUCADA[v.row].name}.`;
    } else $('opening-voice-result').textContent = 'Encara no has gravat cap ritme.';
    // Resum a la capçalera (també amb l'editor plegat): què obrirà la cançó, o si no s'utilitza.
    const use = design.use !== false;
    $('opening-use').checked = use;
    $('opening-summary').textContent = !use ? 'no s’utilitza: inici a l’atzar'
      : voice ? `🎤 ${engine.BATUCADA[design.row].name} · ritme gravat · xiulet llarg`
        : `${engine.BATUCADA[design.row].name} · ${builder.OPENING_RHYTHMS.find(([k]) => k === design.rhythm)[1].replace(/ \(.*\)$/, '')} · ${builder.OPENING_WHISTLES.find(([k]) => k === design.whistles)[1].toLowerCase()}`;
    openingPanel.open = !!design.open;
    $('batucada-short').checked = shortMode;
    // Amb la veu: primer cal gravar i escoltar l'inici (validar-lo) abans de començar.
    const waiting = use && design.mode === 'voice' && (!design.voice || !validated);
    $('opening-go').disabled = waiting;
    if (waiting) $('opening-status').textContent = design.voice ? 'Escolta l’inici per validar-lo abans de començar.' : 'Grava el ritme amb la veu (o tria «Patrons fets»).';
  }
  function changed() { saveDesign(); renderOpening(); }
  $('opening-row').addEventListener('change', event => { design.row = Number(event.target.value); validated = false; changed(); });
  $('opening-style').addEventListener('change', event => { design.style = event.target.value; changed(); });
  $('opening-bpm').addEventListener('input', event => { design.bpm = Number(event.target.value); changed(); });
  $('opening-rhythm').addEventListener('change', event => { design.rhythm = event.target.value; changed(); });
  $('opening-whistles').addEventListener('change', event => { design.whistles = event.target.value; changed(); });
  $('opening-roll').addEventListener('change', event => { design.roll = event.target.checked; changed(); });
  $('opening-use').addEventListener('change', event => { design.use = event.target.checked; changed(); });
  $('opening-level').addEventListener('input', event => { design.level = Number(event.target.value); changed(); });
  $('opening-whistle-level').addEventListener('input', event => { design.whistleLevel = Number(event.target.value); changed(); });
  for (const radio of document.querySelectorAll('[name="opening-mode"]')) radio.addEventListener('change', () => { design.mode = radio.value; $('opening-status').textContent = ''; changed(); });
  $('batucada-short').addEventListener('change', event => { shortMode = event.target.checked; try { localStorage.setItem(SHORT_KEY, shortMode ? '1' : '0'); } catch {} });
  // Gravació del ritme amb la veu: compte enrere, sis segons (o fins que s'atura) i detecció dels cops.
  $('opening-record').addEventListener('click', async () => {
    const button = $('opening-record'), result = $('opening-voice-result');
    if (recording) { if (recording.state !== 'inactive') recording.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { result.textContent = 'Aquest navegador no pot gravar amb el micròfon.'; return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (error) { result.textContent = `No es pot fer servir el micròfon: ${reasonOf(error)}`; return; }
    stopPreview(); audio.pause();
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), analyser = ctx.createAnalyser(), wave = new Float32Array(1024);
    analyser.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(analyser);
    button.disabled = true;
    for (const n of [3, 2, 1]) { button.textContent = `Prepara’t… ${n}`; await new Promise(r => setTimeout(r, 600)); }
    const rec = new MediaRecorder(stream), chunks = [];
    rec.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    const stopped = new Promise(resolve => { rec.onstop = resolve; });
    recording = rec; rec.start();
    button.disabled = false; button.textContent = '■ Atura'; button.classList.add('recording'); result.textContent = 'Gravant… marca el ritme amb la veu.';
    const meter = () => { if (recording !== rec) return; analyser.getFloatTimeDomainData(wave); let peak = 0; for (const v of wave) peak = Math.max(peak, Math.abs(v)); $('opening-meter').style.width = `${Math.min(100, peak * 160)}%`; requestAnimationFrame(meter); };
    meter();
    const timer = setTimeout(() => { if (rec.state !== 'inactive') rec.stop(); }, 6000);
    await stopped; clearTimeout(timer); recording = null;
    stream.getTracks().forEach(track => track.stop());
    button.textContent = '● Torna a gravar (6 s)'; button.classList.remove('recording'); $('opening-meter').style.width = '0';
    try {
      const decoded = await ctx.decodeAudioData(await new Blob(chunks, { type: rec.mimeType }).arrayBuffer());
      const mono = new Float32Array(decoded.length);
      for (let c = 0; c < decoded.numberOfChannels; c++) { const data = decoded.getChannelData(c); for (let i = 0; i < mono.length; i++) mono[i] += data[i] / decoded.numberOfChannels; }
      const rhythm = builder.extractVoiceRhythm(mono, decoded.sampleRate);
      if (!rhythm) { result.textContent = 'No s’ha sentit cap ritme: torna-ho a provar, més a prop del micròfon i marcant bé cada «ta».'; return; }
      design.voice = rhythm; design.row = rhythm.row; design.bpm = rhythm.bpm; validated = false;
      // L'estil de la cançó s'ajusta perquè el tempo gravat hi càpiga (si no, es mantindria l'estil però canviaria el tempo).
      const fits = key => { const [a, b] = builder.BATUCADA_STYLES[key].bpm; return rhythm.bpm >= a && rhythm.bpm <= b; };
      if (!fits(design.style)) design.style = Object.keys(builder.BATUCADA_STYLES).find(key => fits(key) && !builder.BATUCADA_STYLES[key].alone) || design.style;
      changed();
    } catch (error) { result.textContent = `No s’ha pogut analitzar la gravació: ${reasonOf(error)}`; }
    finally { ctx.close().catch(() => {}); }
  });
  // L'editor es pot plegar quan no es fa servir i desplegar quan cal (es recorda).
  openingPanel.addEventListener('toggle', () => { if (design.open !== openingPanel.open) { design.open = openingPanel.open; saveDesign(); } });
  // Pantalla de la Batucada abans de començar: només aquí es compon l'inici (mai mentre sona una cançó).
  function openBatucadaSetup() {
    $('opening-status').textContent = ''; renderOpening();
    showScreen('batucada');
  }
  function stopPreview() { previewing++; previewAudio.pause(); }
  // Escolta només l'inici (la ràdio es posa en pausa). Amb la veu, escoltar-lo el valida.
  let previewing = 0;
  $('opening-preview').addEventListener('click', async () => {
    const mine = ++previewing, status = $('opening-status');
    try {
      status.textContent = 'Preparant l’inici…';
      const song = studio.validateSong(builder.createBatucadaSong(engine, { seed: studio.newSeed(), rhythm: design.style, bpm: design.bpm, opening: openingOf() }));
      const [first] = renderPlan(song);
      const data = await sampleAudio.render(first.spec, RATE, { onProgress: update => { if (mine === previewing && update.stage === 'loading') status.textContent = `Baixant els instruments… ${Math.round((update.value || 0) * 100)} %`; } });
      if (mine !== previewing) return;
      URL.revokeObjectURL(previewAudio.src);
      previewAudio.src = URL.createObjectURL(await wavBlob(data, 0));
      audio.pause(); await previewAudio.play();
      if (voiceMode()) validated = true;
      renderOpening();
      status.textContent = `Sona l’inici (${(first.frames / RATE).toFixed(1).replace('.', ',')} s).${voiceMode() ? ' Si t’agrada, ja pots començar la batucada.' : ''}`;
    } catch (error) { if (mine === previewing) status.textContent = `No s’ha pogut preparar: ${reasonOf(error)}`; }
  });
  // Comença: l'emissora Batucada (la primera cançó, amb aquest inici si es fa servir; les següents, com sempre).
  $('opening-go').addEventListener('click', () => {
    stopPreview();
    customOpening = design.use !== false && (design.mode !== 'voice' || design.voice) ? { style: design.style, bpm: design.bpm, opening: openingOf() } : null;
    chooseStation('batucada');
  });
  // Visualitzador VaTuCalla!: la cançó que sona, a pantalla completa (la ràdio es posa en pausa).
  $('radio-visualizer').addEventListener('click', () => {
    if (!current || !kitHits.length || !window.VaTuCalla) return;
    audio.pause();
    window.VaTuCalla.open({ id: current.id, url: current.url, title: current.song.title, hits: kitHits, names: engine.BATUCADA.map(p => p.name) })
      .catch(() => { window.VaTuCalla.close(); });
  });
  function kitLoop() { cancelAnimationFrame(kitFrame); renderKit(); if (!audio.paused && !kit.hidden) kitFrame = requestAnimationFrame(kitLoop); }
  audio.addEventListener('play', kitLoop);
  audio.addEventListener('seeked', renderKit);
  let seeking = false;
  function renderProgress() {
    renderKit();
    if (!current || !onTrack) { $('radio-seek').value = 0; $('radio-time').textContent = '0:00'; $('radio-section').textContent = ''; return; }
    const t = Math.min(current.seconds, audio.currentTime || 0);
    if (!seeking) $('radio-seek').value = Math.round(t / current.seconds * 1000);
    $('radio-time').textContent = clock(t);
    let now = current.timeline[0];
    for (const mark of current.timeline) if (mark.at <= t) now = mark;
    $('radio-section').textContent = audio.currentTime >= current.seconds ? '' : now ? `${now.name} · ${now.bpm} BPM` : '';
    // Lletra: el vers que es canta ara i el següent (a partir de mig segon abans que comenci).
    const lines = current.timeline.flatMap(mark => mark.lines || []);
    let line = -1;
    for (let i = 0; i < lines.length; i++) if (lines[i].at - .5 <= t) line = i;
    const sung = line >= 0 && (lines[line + 1]?.at ?? Infinity) > t && t - lines[line].at < 12 ? lines[line] : null, next = lines[line + 1];
    $('radio-lyrics').hidden = !lines.length;
    $('radio-lyric-now').textContent = sung ? sung.text : '♪';
    $('radio-lyric-next').textContent = next && next.at - t < 8 ? next.text : '';
  }
  $('radio-seek').addEventListener('input', () => { seeking = true; if (current) $('radio-time').textContent = clock($('radio-seek').value / 1000 * current.seconds); });
  $('radio-seek').addEventListener('change', () => {
    seeking = false;
    if (current && onTrack) { try { audio.currentTime = Math.min(current.seconds - .05, $('radio-seek').value / 1000 * current.seconds); } catch {} }
  });

  // ── Vots i comentaris ────────────────────────────────────────────────
  function vote(id, value) {
    const entry = updateEntry(id, e => { e.vote = e.vote === value ? 0 : value; e.voted = Date.now(); });
    if (!entry) return;
    if (current?.id === id) renderPlayer();
    renderHistory();
    pruneTakes();
    if (entry.vote === 1 && savedTakes.has(id)) toast(`👍 Apuntada amb la veu: ${likedSung()} al repertori cantat${likedSung() < REPERTOIRE_MIN ? ` (amb ${REPERTOIRE_MIN} per emissora ja no caldran cançons sense veu)` : ''}.`);
    else if (entry.vote === 1) toast('👍 Apuntada: tornarà a sonar de tant en tant i inspirarà les noves.');
    else if (entry.vote === -1) toast('👎 Apuntada. Explica què milloraries al comentari.');
  }
  function saveComment(id, text) { updateEntry(id, e => { e.comment = text.slice(0, 1000); e.commented = Date.now(); }); }
  let commentTimer;
  $('radio-comment').addEventListener('input', event => {
    const id = event.target.dataset.song, text = event.target.value;
    if (!id) return;
    $('radio-comment-state').textContent = '…'; clearTimeout(commentTimer);
    commentTimer = setTimeout(() => { saveComment(id, text); $('radio-comment-state').textContent = text.trim() ? '· desat ✓' : ''; if (historyOpen) renderHistory(); }, 400);
  });
  $('radio-comment').addEventListener('blur', event => { const id = event.target.dataset.song; if (id) { clearTimeout(commentTimer); saveComment(id, event.target.value); $('radio-comment-state').textContent = event.target.value.trim() ? '· desat ✓' : ''; } });
  $('radio-up').addEventListener('click', () => current && vote(current.id, 1));
  $('radio-down').addEventListener('click', () => current && vote(current.id, -1));

  // ── Historial ────────────────────────────────────────────────────────
  // Organització de l'historial: cerca, ordre, llistes pròpies, selecció de diverses cançons i neteja ràpida
  // (sempre amb «Desfés» en lloc de demanar confirmació).
  const LISTS_KEY = 'radiospam.lists', SORT_KEY = 'radiospam.historySort';
  let query = '', selecting = false, sortBy = (() => { try { return localStorage.getItem(SORT_KEY) || 'recent'; } catch { return 'recent'; } })();
  const selected = new Set();
  const listNames = () => {
    let saved = []; try { saved = JSON.parse(localStorage.getItem(LISTS_KEY)) || []; } catch {}
    return [...new Set([...saved, ...readHistory().flatMap(e => e.lists || [])])].filter(n => typeof n === 'string' && n.trim()).sort((a, b) => a.localeCompare(b, 'ca'));
  };
  const saveListNames = names => { try { localStorage.setItem(LISTS_KEY, JSON.stringify([...new Set(names)])); } catch {} };
  const SORTS = {
    recent: (a, b) => (b.lastPlayed || b.created || 0) - (a.lastPlayed || a.created || 0),
    old: (a, b) => (a.lastPlayed || a.created || 0) - (b.lastPlayed || b.created || 0),
    title: (a, b) => (a.title || '').localeCompare(b.title || '', 'ca'),
    plays: (a, b) => (b.plays || 1) - (a.plays || 1) || SORTS.recent(a, b),
    votes: (a, b) => (b.vote || 0) - (a.vote || 0) || SORTS.recent(a, b),
    long: (a, b) => (b.seconds || 0) - (a.seconds || 0)
  };
  // Cançons que no es poden esborrar ara mateix (sonen, es reprodueixen o s'hi genera la veu).
  const busy = id => current?.id === id || historyVoice?.id === id || historyPlayback?.id === id;
  let undoTimer = 0, undoList = null;
  function removeSongs(ids, what) {
    const list = readHistory(), keep = [], gone = [], blocked = [];
    list.forEach((entry, index) => { if (!ids.has(entry.id)) keep.push(entry); else if (busy(entry.id)) { blocked.push(entry); keep.push(entry); } else gone.push(entry); });
    if (!gone.length) { if (blocked.length) toast('Espera que acabi la reproducció o la generació de veu per esborrar aquesta cançó.'); return; }
    undoList = list; writeHistory(keep);
    for (const entry of gone) selected.delete(entry.id);
    renderHistory();
    clearTimeout(undoTimer);
    $('history-undo-text').textContent = `${what || (gone.length === 1 ? `«${gone[0].title}» esborrada` : `${gone.length} cançons esborrades`)}${blocked.length ? ` (${blocked.length} en ús no s’ha esborrat)` : ''}.`;
    $('history-undo').hidden = false;
    undoTimer = setTimeout(() => { $('history-undo').hidden = true; undoList = null; }, 8000);
  }
  function undoRemove() {
    if (!undoList) return;
    // Es recupera l'historial d'abans, mantenint els canvis fets després (vots, comentaris i cançons noves).
    const now = new Map(readHistory().map(e => [e.id, e]));
    const fresh = readHistory().filter(e => !undoList.some(o => o.id === e.id));
    writeHistory([...fresh, ...undoList.map(e => now.get(e.id) || e)]);
    undoList = null; clearTimeout(undoTimer); $('history-undo').hidden = true;
    renderHistory();
  }
  function setLists(ids, name, add) {
    const list = readHistory();
    for (const entry of list) if (ids.has(entry.id)) {
      const names = new Set(entry.lists || []);
      if (add) names.add(name); else names.delete(name);
      if (names.size) entry.lists = [...names]; else delete entry.lists;
    }
    writeHistory(list);
  }
  function askListName(title, value = '') {
    const name = (window.prompt(title, value) || '').trim().slice(0, 40);
    return name || null;
  }
  const FILTERS = { all: () => true, ska: e => e.style === 'ska', punk: e => e.style === 'punk', batucada: e => e.style === 'batucada', up: e => e.vote === 1, down: e => e.vote === -1, comment: e => !!e.comment?.trim() };
  const dateText = ms => { try { return new Date(ms).toLocaleString('ca', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
  function make(tag, className, text) { const el = document.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el; }
  function historyStatus(action, label) {
    if (action) action.label = label;
    const visible = historyPlayback || historyVoice;
    $('radio-history-status').textContent = visible ? `«${visible.title}» · ${visible.label}` : '';
  }
  function cancelHistoryPlayback() {
    historyPlayback?.controller.abort();
    historyPlayback = null;
    historyStatus();
  }
  async function playHistory(entry) {
    referenceAudio?.pause(); referenceScoreAudio?.pause();
    cancelHistoryPlayback();
    const controller = new AbortController(), action = { id: entry.id, title: entry.title, controller };
    historyPlayback = action;
    const active = () => historyPlayback === action;
    // Desbloqueja el reproductor amb el toc encara que vinguem de la pantalla d'emissores.
    if (!station && !current) playSilence();
    historyStatus(action, 'Preparant la reproducció…');
    try {
      await takesReady;
      entry = readHistory().find(e => e.id === entry.id) || entry;
      if (entry.sung && sungCatalog === null && !savedTakes.has(entry.id)) await loadSung();
      if (!active()) return;
      let track;
      if (current?.id === entry.id && onTrack && (current.sung || !savedTakes.has(entry.id))) {
        track = current;
      } else {
        const choice = historyChoice(entry);
        const plan = renderPlan(choice.song), stored = await loadTake(choice, plan);
        if (!active()) return;
        if (choice.sung && !stored) {
          track = await downloadTrack(choice, controller.signal).catch(error => {
            if (controller.signal.aborted) throw error;
            console.warn('La versió cantada del catàleg no està disponible:', error);
            return null;
          });
        }
        if (!track) {
          const progress = (stage, value) => {
            const label = stage === 'bank' ? 'Carregant els instruments' : stage === 'mix' ? 'Fent la mescla' : 'Gravant la banda';
            historyStatus(action, stage === 'render' ? `${label} · ${Math.round(value * 100)} %` : `${label}…`);
          };
          const rendered = await renderBand(choice.song, plan, !!stored, active, progress);
          track = await renderTrack(choice, rendered, stored);
        }
      }
      if (!active()) { if (track !== current) URL.revokeObjectURL(track.url); return; }
      studio.stop();
      historyPlayback = null;
      historyStatus();
      queue = queue.filter(queued => {
        if (queued.id !== track.id) return true;
        URL.revokeObjectURL(queued.url);
        return false;
      });
      openHistory(false);
      playTrack(track);
      showScreen('player');
      $('radio-play').focus();
    } catch (error) {
      if (!active()) return;
      if (!station && !current) audio.pause();
      toast(`No s’ha pogut reproduir «${entry.title}». ${reasonOf(error)}`);
    } finally {
      if (active()) {
        historyPlayback = null;
        historyStatus();
        renderHistory();
      }
    }
  }
  function addHistoryLyrics(song) {
    if (song.settings.lang !== 'en' && song.sections.some(sec => sec.lyrics?.trim())) return;
    const { subgenre, style, seed } = song.settings;
    const eligible = song.sections.filter(sec => song.clips.some(clip =>
      clip.instrument === 'vocal' && clip.generated && clip.start < sec.start + sec.bars && clip.start + clip.bars > sec.start));
    const written = window.SkaLyrics.writeLyrics({ subgenre, style, seed: (seed ^ 0x5bd1e995) >>> 0, sections: eligible, lang: 'ca' });
    eligible.forEach((sec, index) => {
      const line = written.sections[index];
      sec.lyrics = line.text;
      if (line.phraseBars === 4) sec.phraseBars = 4;
      else delete sec.phraseBars;
    });
    song.settings.lang = 'ca';
  }
  async function generateHistoryVoice(entry) {
    if (historyVoice) { toast('Umidaji ja prepara una cançó de l’historial.'); return; }
    if (!browserSinger) { toast('Umidaji no està disponible en aquest navegador.'); return; }
    const action = { id: entry.id, title: entry.title };
    historyVoice = action;
    renderHistory();
    try {
      historyStatus(action, 'Preparant Umidaji…');
      await restoringBank;
      await bankImport?.catch(() => {});
      await takesReady;
      if (!bankReady) throw new Error('Carrega el ZIP d’Umidaji a la pantalla de les emissores.');
      if (parked) {
        historyStatus(action, 'Esperant que Umidaji acabi la cançó anterior…');
        await parked.finished;
      }
      if (savedTakes.has(entry.id)) return;
      if (!browserSinger.available) throw new Error('Umidaji encara s’està recuperant. Torna-ho a provar d’aquí a un minut.');
      const { song } = historyChoice(entry);
      addHistoryLyrics(song);
      const notes = scoreNotes(song, renderPlan(song));
      if (!notes.length) throw new Error('La cançó no té cap melodia de veu que es pugui cantar.');
      historyStatus(action, 'Umidaji està preparant la veu…');
      const job = browserSinger.start({
        notes, subgenre: song.settings.subgenre,
        onProgress: value => historyStatus(action, `Umidaji està cantant · ${Math.round(value * 100)} %`)
      });
      const pcm = await job.result;
      historyStatus(action, 'Desant la veu…');
      await browserSinger.takes.save(entry.id, pcm);
      if (!updateEntry(entry.id, e => { e.song = song; e.sung = true; e.voiceCreated = Date.now(); })) {
        await browserSinger.takes.remove(entry.id);
        throw new Error('La cançó ja no és a l’historial.');
      }
      savedTakes.add(entry.id);
      pruneTakes(entry.id);
      toast(`Veu desada per a «${entry.title}». Ja la pots reproduir des de l’historial.`);
    } catch (error) {
      toast(`No s’ha pogut generar la veu de «${entry.title}». ${reasonOf(error)}`);
    } finally {
      historyVoice = null;
      historyStatus();
      renderHistory();
      if (station) fill(session);
    }
  }
  // Referència fixa, fora de la llista editable, les purgues i la rotació.
  // El fitxer d'àudio es desa només al dispositiu (no es publica al repositori).
  let referenceCard = null, referenceAudio = null, referenceUrl = null;
  let referenceScore = null, referenceScoreAudio = null;
  const referenceScoreKey = 'madness-it-must-be-love-score';
  // Timbre de la veu per a les partitures de Piano Ska desades amb sintetitzador.
  const PIANO_SKA_VOICE_KEY = 'skagenerator.pianoSkaVoice', PIANO_SKA_VOICE_CHANNEL_KEY = 'skagenerator.pianoSkaVoiceChannel';
  function chosenVoiceChannel() { try { const n = Number(localStorage.getItem(PIANO_SKA_VOICE_CHANNEL_KEY)); return localStorage.getItem(PIANO_SKA_VOICE_CHANNEL_KEY) !== null && Number.isInteger(n) ? n : undefined; } catch { return undefined; } }
  function syncPianoSkaVoice(data) {
    const voice = data ? window.SkaPianoSka?.referenceVoice?.(data, chosenVoiceChannel()) : null;
    try { if (voice) localStorage.setItem(PIANO_SKA_VOICE_KEY, JSON.stringify(voice)); else localStorage.removeItem(PIANO_SKA_VOICE_KEY); } catch {}
    return voice;
  }
  // També sense obrir l'historial: la veu ha d'estar a punt per a la ràdio i el taller.
  if (typeof indexedDB !== 'undefined') referenceStore('readonly', undefined, referenceScoreKey).then(data => { if (validReferenceScore(data)) syncPianoSkaVoice(data); }).catch(() => {});
  function referenceStore(mode, value, key = 'madness-it-must-be-love') {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('radiospam.reference', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('audio');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction('audio', mode), store = tx.objectStore('audio');
          const op = mode === 'readwrite' ? (value === null ? store.delete(key) : store.put(value, key)) : store.get(key);
          tx.oncomplete = () => { const result = op.result; db.close(); resolve(result); };
          tx.onabort = tx.onerror = () => { db.close(); reject(tx.error || Error('No es pot desar la referència')); };
        } catch (error) { db.close(); reject(error); }
      };
    });
  }
  function validReferenceScore(data) {
    return data?.format === 'skagenerator-reference' && data.version === 1
      && Number.isFinite(data.seconds) && data.seconds > 0 && data.seconds <= 600
      && Array.isArray(data.tempoMap) && data.tempoMap.length > 0 && data.tempoMap.length <= 2048
      && data.tempoMap.every(t => Number.isFinite(t.beat) && t.beat >= 0 && Number.isFinite(t.seconds) && t.seconds >= 0 && Number.isFinite(t.bpm) && t.bpm > 0)
      && Array.isArray(data.tracks) && data.tracks.length > 0 && data.tracks.length <= 64
      && data.tracks.every(t => Array.isArray(t.notes) && t.notes.length <= 50000 && t.notes.every(n => Array.isArray(n) && n.length === 4 && Number.isFinite(n[0]) && n[0]>=0 && Number.isInteger(n[1]) && n[1]>=0 && n[1]<=127 && Number.isFinite(n[2]) && n[2]>0 && Number.isInteger(n[3]) && n[3]>=1 && n[3]<=127))
      && Array.isArray(data.performance?.channels) && Array.isArray(data.performance?.events);
  }
  function pinnedReference() {
    if (referenceCard) return referenceCard;
    const item = make('li', 'history-item ska'), head = make('div', 'history-row'), text = make('div', 'history-text');
    text.append(make('strong', '', 'Madness — It Must Be Love'), make('small', '', '📌 Referència fixa · es pot substituir l’àudio importat'));
    head.append(text);
    const actions = make('div', 'history-song-actions');
    const status = make('small', '', 'Recuperant la gravació desada…');
    const label = make('label', 'radio-button', 'Importa l’MP3 de referència');
    const input = make('input', ''); input.type = 'file'; input.accept = 'audio/*,.mp3,.wav'; input.hidden = true; label.append(input); label.hidden = true;
    const player = make('audio', ''); player.controls = true; player.preload = 'metadata'; player.hidden = true; player.style.width = '100%';
    referenceAudio = player;
    const remove = make('button', 'radio-button', 'Esborra l’àudio importat');
    remove.type = 'button'; remove.hidden = true;
    const attach = blob => {
      if (referenceUrl) URL.revokeObjectURL(referenceUrl);
      referenceUrl = URL.createObjectURL(blob); player.src = referenceUrl;
      player.hidden = false; label.hidden = true; remove.hidden = false; status.textContent = 'Gravació desada en aquest dispositiu.';
    };
    player.addEventListener('play', () => {
      referenceScoreAudio?.pause();
      if (station || current || historyPlayback) { leaveStation(); openHistory(true); }
      melodyAudio.pause(); studio.stop();
    });
    player.addEventListener('error', () => { status.textContent = 'No es pot reproduir aquest fitxer. Importa de nou l’MP3 de referència.'; label.hidden = false; });
    remove.addEventListener('click', async () => {
      if (!window.confirm('Vols esborrar l’àudio importat? La referència fixa continuarà a l’historial.')) return;
      remove.disabled = true; input.disabled = true;
      try {
        await referenceStore('readwrite', null);
        player.pause(); player.removeAttribute('src'); player.load();
        if (referenceUrl) URL.revokeObjectURL(referenceUrl);
        referenceUrl = null;
        player.hidden = true; remove.hidden = true; label.hidden = false;
        status.textContent = 'Àudio esborrat. Ja pots importar una altra versió.';
        input.value = '';
      } catch {
        status.textContent = 'No s’ha pogut esborrar l’àudio desat. Torna-ho a provar.';
      } finally { remove.disabled = false; input.disabled = false; }
    });
    input.addEventListener('change', async () => {
      const file = input.files?.[0]; if (!file) return;
      if (!file.size || file.size > 50 * 1024 * 1024 || !(file.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|flac)$/i.test(file.name))) {
        status.textContent = 'Tria un fitxer d’àudio vàlid de fins a 50 MB.'; input.value = ''; return;
      }
      input.disabled = true; remove.disabled = true;
      try { await referenceStore('readwrite', file); attach(file); navigator.storage?.persist?.().catch(() => {}); }
      catch { attach(file); label.hidden = false; status.textContent = 'Àudio disponible durant aquesta sessió; el navegador no l’ha pogut desar.'; }
      finally { input.disabled = false; remove.disabled = false; input.value = ''; }
    });
    const scoreActions = make('div', 'history-song-actions');
    const scoreLabel = make('label', 'radio-button', 'Importa la partitura JSON');
    const scoreInput = make('input', ''); scoreInput.type = 'file'; scoreInput.accept = '.json,application/json'; scoreInput.hidden = true; scoreLabel.append(scoreInput);
    const scoreStatus = make('small', '', 'Recuperant la partitura…');
    const scoreDownload = make('button', 'radio-button', 'Descarrega la partitura'); scoreDownload.type = 'button'; scoreDownload.hidden = true;
    const scoreRemove = make('button', 'radio-button', 'Esborra la partitura'); scoreRemove.type = 'button'; scoreRemove.hidden = true;
    const scorePlay = make('button', 'radio-button', '▶ Reprodueix la partitura'); scorePlay.type='button'; scorePlay.hidden=true;
    // Canal de melodia de Piano Ska.
    const voiceLabel = make('label', 'history-voice-pick', 'Melodia de Piano Ska · ');
    const voiceSelect = make('select', ''); voiceLabel.append(voiceSelect); voiceLabel.hidden = true;
    const voiceStatus = make('small', '', '');
    const describeVoice = voice => !voice ? '' : 'La melodia de Piano Ska amb sintetitzador fa servir el canal ' + voice.channel + ' de la referència (' + voice.instrument + ', banc ' + voice.bank + ', programa ' + voice.program + ')' + (voice.layers?.length ? ', doblat per ' + voice.layers.map(l => 'el canal ' + l.channel + ' (' + l.instrument + (l.transpose ? ', ' + (l.transpose > 0 ? '+' : '') + l.transpose / 12 + ' octava' : '') + ')').join(' i ') : '') + '.';
    const fillVoice = data => {
      const list = data ? window.SkaPianoSka?.referenceChannels?.(data) || [] : [], picked = chosenVoiceChannel();
      voiceSelect.replaceChildren(make('option', '', 'Automàtic'));
      voiceSelect.firstChild.value = '';
      for (const c of list.filter(c => c.notes)) { const o = make('option', '', 'Canal ' + c.channel + ' · ' + (c.name ? c.name + ' · ' : '') + c.instrument + ' ' + c.bank + ':' + c.program + ' · ' + c.notes + ' notes'); o.value = String(c.channel); voiceSelect.append(o); }
      voiceSelect.value = picked !== undefined && list.some(c => c.channel === picked) ? String(picked) : '';
      voiceLabel.hidden = !list.length;
    };
    voiceSelect.addEventListener('change', () => {
      try { if (voiceSelect.value === '') localStorage.removeItem(PIANO_SKA_VOICE_CHANNEL_KEY); else localStorage.setItem(PIANO_SKA_VOICE_CHANNEL_KEY, voiceSelect.value); } catch {}
      voiceStatus.textContent = describeVoice(referenceScore ? syncPianoSkaVoice(referenceScore) : null);
    });
    const scorePlayer = make('audio', ''); scorePlayer.controls=true; scorePlayer.hidden=true; scorePlayer.style.width='100%';
    referenceScoreAudio=scorePlayer;
    let scoreUrl=null, renderToken=0;
    const resetScoreAudio=()=>{renderToken++;scorePlayer.pause();scorePlayer.removeAttribute('src');scorePlayer.load();if(scoreUrl)URL.revokeObjectURL(scoreUrl);scoreUrl=null;scorePlayer.hidden=true;scorePlay.disabled=false;};
    const showScore = data => {
      resetScoreAudio();
      referenceScore = data;
      const voice = data ? syncPianoSkaVoice(data) : null;
      fillVoice(data); voiceStatus.textContent = describeVoice(voice);
      scoreDownload.hidden = scoreRemove.hidden = scorePlay.hidden = !data;
      scoreStatus.textContent = data ? data.tracks.length + ' pistes · ' + data.tracks.reduce((n,t)=>n+t.notes.length,0) + ' notes · disponible a les exportacions de valoracions.' : 'Importa el JSON de referència per comparar les melodies amb una IA.';
    };
    scoreInput.disabled = true;
    referenceStore('readonly', undefined, referenceScoreKey).then(data => showScore(validReferenceScore(data)?data:null)).catch(()=>showScore(null)).finally(()=>{scoreInput.disabled=false;});
    scoreInput.addEventListener('change', async () => {
      const file=scoreInput.files?.[0]; if(!file) return;
      scoreInput.disabled=scoreRemove.disabled=true;
      try {
        if(file.size > 10*1024*1024) throw Error('Fitxer massa gran');
        const data=JSON.parse(await file.text());
        if(!validReferenceScore(data)) throw Error('Format de referència no vàlid');
        await referenceStore('readwrite',data,referenceScoreKey); showScore(data);
      } catch(error) { scoreStatus.textContent='No s’ha pogut importar la partitura: '+reasonOf(error); }
      finally { scoreInput.disabled=scoreRemove.disabled=false; scoreInput.value=''; }
    });
    scorePlayer.addEventListener('play',()=>{
      referenceAudio?.pause();
      if(station||current||historyPlayback){leaveStation();openHistory(true);}
      melodyAudio.pause();studio.stop();
    });
    scorePlay.addEventListener('click',async()=>{
      if(!referenceScore)return;
      if(station||current||historyPlayback){leaveStation();openHistory(true);}
      referenceAudio?.pause();melodyAudio.pause();studio.stop();
      if(scoreUrl){await scorePlayer.play().catch(()=>{scoreStatus.textContent='Prem el triangle del reproductor per escoltar la partitura.';});return;}
      const mine=++renderToken, data=referenceScore;
      scorePlay.disabled=true;scoreStatus.textContent='Preparant els instruments…';
      try{
        const pcm=await sampleAudio.render({importedPerformance:data.performance},RATE,{onProgress:update=>{
          if(mine!==renderToken)return;
          const pct=Number.isFinite(update.value)?' '+Math.round(update.value*100)+' %':'';
          scoreStatus.textContent=(update.stage==='loading'?'Carregant instruments…':'Generant la interpretació…')+pct;
        }});
        if(mine!==renderToken)return;
        const blob=await wavBlob(pcm,0);
        if(mine!==renderToken)return;
        scoreUrl=URL.createObjectURL(blob);scorePlayer.src=scoreUrl;scorePlayer.hidden=false;
        scoreStatus.textContent='Partitura renderitzada amb els instruments de l’SkaGenerator.';
        if(historyOpen&&filter!=='melody'&&!station)await scorePlayer.play().catch(()=>{scoreStatus.textContent='Partitura preparada. Prem el triangle del reproductor.';});
      }catch(error){if(mine===renderToken)scoreStatus.textContent='No s’ha pogut reproduir: '+reasonOf(error);}
      finally{if(mine===renderToken)scorePlay.disabled=false;}
    });
    scoreDownload.addEventListener('click',()=>{if(referenceScore)studio.download(new Blob([JSON.stringify(referenceScore)],{type:'application/json'}),'madness_referencia_skagenerator.json');});
    scoreRemove.addEventListener('click',async()=>{
      if(!window.confirm('Vols esborrar la partitura JSON? L’àudio i la referència fixa es conservaran.'))return;
      scoreRemove.disabled=scoreInput.disabled=true;
      try{await referenceStore('readwrite',null,referenceScoreKey);syncPianoSkaVoice(null);showScore(null);}
      catch{scoreStatus.textContent='No s’ha pogut esborrar la partitura.';}
      finally{scoreRemove.disabled=scoreInput.disabled=false;}
    });
    scoreActions.append(scoreLabel,scorePlay,scoreDownload,scoreRemove,scoreStatus,voiceLabel,voiceStatus,scorePlayer);
    actions.append(label, remove, status); item.append(head, actions, player, scoreActions);
    referenceCard = item;
    referenceStore('readonly').then(blob => { if (blob instanceof Blob && blob.size) attach(blob); else { label.hidden = false; status.textContent = 'Importa una vegada la gravació de referència.'; } }).catch(() => { label.hidden = false; status.textContent = 'Importa l’àudio de referència en aquest navegador.'; });
    return item;
  }
  function renderHistory() {
    const all = readHistory();
    const tests = readMelodyTests();
    $('radio-history-count').textContent = all.length + tests.length + 1;
    if (!historyOpen) return;
    const showingTests = filter === 'melody';
    for (const row of $('radio-history').querySelectorAll('.history-tools, .history-manage, .history-hint, .history-actions:not(#melody-history-actions)')) row.hidden = showingTests;
    $('melody-history-actions').hidden = !showingTests;
    if (showingTests) {
      referenceAudio?.pause(); referenceScoreAudio?.pause();
      $('history-list-tools').hidden = true;
      $('history-bulk').hidden = true;
      $('radio-history-summary').textContent = `${tests.length} ${tests.length === 1 ? 'prova' : 'proves'} · ${tests.filter(test => test.vote || test.recall || test.comment).length} amb resposta`;
      $('melody-export').disabled = !tests.length;
      $('radio-history-empty').hidden = !!tests.length;
      $('radio-history-empty').textContent = 'Encara no has fet cap prova de melodies.';
      for (const button of $('history-filters').querySelectorAll('[data-filter]')) button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
      showMelodyHistory(tests);
      return;
    }
    if (filter.startsWith('list:') && !listNames().includes(filter.slice(5))) filter = 'all';
    const words = query.trim().toLocaleLowerCase('ca').split(/\s+/).filter(Boolean);
    const matches = e => !words.length || words.every(w => `${e.title || ''} ${subgenreName(e.subgenre || e.style)} ${e.style || ''} ${e.comment || ''} ${(e.lists || []).join(' ')}`.toLocaleLowerCase('ca').includes(w));
    const inFilter = filter.startsWith('list:') ? e => (e.lists || []).includes(filter.slice(5)) : FILTERS[filter] || FILTERS.all;
    const list = all.filter(e => inFilter(e) && matches(e)).sort(SORTS[sortBy] || SORTS.recent), box = $('radio-history-list');
    renderHistoryTools(all, list);
    // No es redibuixa mentre s'escriu un comentari de la llista.
    if (box.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA') return;
    const up = all.filter(e => e.vote === 1).length, down = all.filter(e => e.vote === -1).length, commented = all.filter(e => e.comment?.trim()).length;
    $('radio-history-summary').textContent = `${all.length} ${all.length === 1 ? 'cançó generada' : 'cançons generades'} · 1 referència fixa · 👍 ${up} · 👎 ${down} · 💬 ${commented}`;
    box.replaceChildren(pinnedReference());
    for (const entry of list) {
      const item = make('li', `history-item ${entry.style}${current?.id === entry.id ? ' now' : ''}${selected.has(entry.id) ? ' picked' : ''}`);
      const head = make('div', 'history-row'), text = make('div', 'history-text');
      // Mode de selecció: una casella per cançó.
      if (selecting) {
        const pick = make('input', 'history-pick'); pick.type = 'checkbox'; pick.checked = selected.has(entry.id);
        pick.setAttribute('aria-label', `Selecciona «${entry.title}»`);
        pick.addEventListener('change', () => { if (pick.checked) selected.add(entry.id); else selected.delete(entry.id); item.classList.toggle('picked', pick.checked); renderHistoryTools(readHistory(), null); });
        head.append(pick);
      }
      text.append(make('strong', '', entry.title || 'Sense títol'),
        make('small', '', [entry.song?.settings?.bandProfile || entry.song?.settings?.subgenre === 'pianoska' ? songKind(entry.song) : subgenreName(entry.subgenre || entry.style), clock(entry.seconds || 0), entry.song?.settings && !builder.isBatucadaSong(entry.song) ? keyName(entry.song) : '', dateText(entry.lastPlayed || entry.created),
          entry.plays > 1 ? `sonada ${entry.plays} cops` : '', current?.id === entry.id ? 'sonant ara' : ''].filter(Boolean).join(' · ')));
      const votes = make('div', 'history-votes');
      for (const [value, icon, label] of [[1, '👍', 'M’agrada'], [-1, '👎', 'No m’agrada']]) {
        const button = make('button', `vote small ${value === 1 ? 'up' : 'down'}`, icon); button.type = 'button';
        button.setAttribute('aria-label', `${label}: ${entry.title}`); button.setAttribute('aria-pressed', String(entry.vote === value));
        button.addEventListener('click', () => vote(entry.id, value)); votes.append(button);
      }
      // Esborrar: de seguida, amb «Desfés» uns segons.
      const remove = make('button', 'history-remove', '×'); remove.type = 'button'; remove.setAttribute('aria-label', `Esborra de l’historial: ${entry.title}`);
      remove.addEventListener('click', () => removeSongs(new Set([entry.id])));
      head.append(text, votes, remove);
      // Llistes de la cançó (com etiquetes) i menú per afegir-la o treure-la de les llistes.
      if (entry.lists?.length) text.append(make('span', 'history-tags', entry.lists.map(n => `📁 ${n}`).join('  ')));
      const actions = make('div', 'history-song-actions');
      const hasVoice = savedTakes.has(entry.id) || !!sungById(entry.id) || (current?.id === entry.id && current.sung);
      const play = make('button', 'radio-button', hasVoice ? '▶ Reprodueix cantada' : '▶ Reprodueix');
      play.type = 'button';
      play.setAttribute('aria-label', `${play.textContent}: ${entry.title}`);
      play.addEventListener('click', () => playHistory(entry));
      actions.append(play);
      const lists = make('select', 'history-list-select'); lists.setAttribute('aria-label', `Llistes de «${entry.title}»`);
      lists.append(new Option('📁 Llistes…', ''));
      for (const name of listNames()) lists.append(new Option(`${(entry.lists || []).includes(name) ? '✓' : '＋'} ${name}`, name));
      lists.append(new Option('＋ Llista nova…', '__new__'));
      lists.addEventListener('change', () => {
        let name = lists.value; if (!name) return;
        if (name === '__new__') { name = askListName('Nom de la llista nova:'); if (!name) { renderHistory(); return; } saveListNames([...listNames(), name]); }
        const inside = (entry.lists || []).includes(name) && lists.value !== '__new__';
        setLists(new Set([entry.id]), name, !inside);
        toast(inside ? `Treta de «${name}».` : `Afegida a «${name}».`); renderHistory();
      });
      actions.append(lists);
      if (!hasVoice) {
        const voice = make('button', 'radio-button', historyVoice?.id === entry.id ? 'Generant veu…' : '🎤 Genera veu');
        voice.type = 'button';
        voice.disabled = !!historyVoice;
        voice.setAttribute('aria-label', `${voice.textContent}: ${entry.title}`);
        voice.addEventListener('click', () => generateHistoryVoice(entry));
        actions.append(voice);
      }
      const comment = make('textarea', 'history-comment'); comment.rows = 1; comment.maxLength = 1000; comment.value = entry.comment || '';
      comment.placeholder = 'Afegeix un comentari…'; comment.setAttribute('aria-label', `Comentari de ${entry.title}`);
      const grow = () => { comment.style.height = 'auto'; comment.style.height = `${Math.min(160, comment.scrollHeight + 2)}px`; };
      comment.addEventListener('input', grow);
      comment.addEventListener('change', () => {
        saveComment(entry.id, comment.value);
        if (current?.id === entry.id) { $('radio-comment').value = comment.value; }
        toast('Comentari desat.');
      });
      item.append(head, actions, comment); box.append(item);
      if (comment.value) requestAnimationFrame(grow);
    }
    $('radio-history-empty').hidden = true;
    $('radio-history-empty').textContent = all.length ? 'Cap cançó amb aquest filtre.' : 'Encara no ha sonat cap cançó. Tria una emissora i comença a escoltar.';
    for (const button of document.querySelectorAll('[data-filter]')) button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  }
  // Barra d'eines de l'historial: filtres de llista, neteja ràpida (amb el nombre de cançons), selecció i llista activa.
  function renderHistoryTools(all, shown) {
    const filters = $('history-filters');
    filters.querySelectorAll('.list-chip').forEach(chip => chip.remove());
    for (const name of listNames()) {
      const chip = make('button', 'radio-chip list-chip', `📁 ${name} (${all.filter(e => (e.lists || []).includes(name)).length})`);
      chip.type = 'button'; chip.setAttribute('aria-pressed', String(filter === `list:${name}`));
      chip.addEventListener('click', () => { filter = `list:${name}`; renderHistory(); });
      filters.append(chip);
    }
    const month = Date.now() - 30 * 24 * 3600 * 1000;
    const CLEAN = [['down', 'les 👎', e => e.vote === -1], ['plain', 'les que no tenen vot, comentari ni llista', e => !e.vote && !e.comment?.trim() && !e.lists?.length],
      ['old', 'les de fa més d’un mes (sense 👍 ni llista)', e => (e.lastPlayed || e.created || 0) < month && e.vote !== 1 && !e.lists?.length]];
    const clean = $('history-clean');
    clean.replaceChildren(new Option('🧹 Neteja…', ''), ...CLEAN.map(([key, label, test]) => { const n = all.filter(test).length, o = new Option(`Esborra ${label} (${n})`, key); o.disabled = !n; return o; }));
    clean.onchange = () => { const rule = CLEAN.find(([key]) => key === clean.value); clean.value = ''; if (rule) removeSongs(new Set(all.filter(rule[2]).map(e => e.id)), `Esborrades ${rule[1]}`); };
    $('history-select').setAttribute('aria-pressed', String(selecting));
    $('history-bulk').hidden = !selecting;
    $('history-bulk-count').textContent = `${selected.size} seleccionad${selected.size === 1 ? 'a' : 'es'}`;
    $('history-bulk-delete').disabled = !selected.size;
    const bulkList = $('history-bulk-list');
    bulkList.replaceChildren(new Option('📁 Afegeix a…', ''), ...listNames().map(n => new Option(n, n)), new Option('＋ Llista nova…', '__new__'));
    if (filter.startsWith('list:')) bulkList.append(new Option(`Treu de «${filter.slice(5)}»`, '__out__'));
    bulkList.disabled = !selected.size;
    if (shown) $('history-bulk-all').dataset.ids = JSON.stringify(shown.map(e => e.id));
    const listName = filter.startsWith('list:') ? filter.slice(5) : '';
    $('history-list-tools').hidden = !listName;
    $('history-list-name').textContent = listName ? `Llista «${listName}»` : '';
  }
  function openHistory(open) {
    historyOpen = open; $('radio-history').hidden = !open; $('radio').classList.toggle('history-open', open);
    if (open) {
      melodyAudio.pause();
      renderHistory();
      $('radio-history').scrollTop = 0;
      if (sungCatalog === null) Promise.all([takesReady, loadSung()]).then(renderHistory);
    } else {
      referenceAudio?.pause(); referenceScoreAudio?.pause();
      if (historyPlayback) { cancelHistoryPlayback(); if (!station && !current) audio.pause(); }
    }
  }
  async function exportHistory(everything) {
    const all = readHistory(), list = all.filter(e => everything || e.vote || e.comment?.trim());
    const tests = exportMelodyTests(readMelodyTests(), all).filter(test => everything || test.vote || test.recall || test.comment ||
      test.variants.some(variant => variant.fullSong?.vote || variant.fullSong?.comment));
    const reference = referenceScore || await referenceStore('readonly', undefined, referenceScoreKey).catch(()=>null);
    if (!list.length && !tests.length && !validReferenceScore(reference)) { toast(everything ? 'L’historial és buit.' : 'Encara no hi ha cap cançó votada o comentada.'); return; }
    try {
      const report = builder.feedbackReport(engine, list.map(e => ({ rating: e.vote === 1 ? 5 : e.vote === -1 ? 1 : 0, created: e.created,
        song: { ...e.song, comments: e.comment?.trim() ? [{ id: 'radio-comment', bar: null, tag: 'general', mood: e.vote === -1 ? 'bad' : e.vote === 1 ? 'good' : 'idea', text: e.comment.trim(), created: e.commented || e.created }] : [] } })));
      report.format = 'radiospam-feedback';
      report.melodyTests = tests;
      if(validReferenceScore(reference)) report.reference = reference;
      report.about = 'Cançons que han sonat a Radio Spam, amb el vot (up, down o null), el comentari, quantes vegades han sonat, el resum de les decisions de composició i el projecte complet. «rating» és 5 per a 👍 i 1 per a 👎.';
      report.songs.forEach((item, i) => Object.assign(item, { station: list[i].style, vote: list[i].vote === 1 ? 'up' : list[i].vote === -1 ? 'down' : null,
        sung: !!list[i].sung,
        lyrics: (list[i].song.sections || []).filter(s => s.lyrics?.trim()).map(s => ({ section: engine.SONG_PARTS[s.type]?.name || s.type, text: s.lyrics.trim() })),
        comment: list[i].comment?.trim() || '', plays: list[i].plays || 1, lastPlayed: list[i].lastPlayed ? new Date(list[i].lastPlayed).toISOString() : null }));
      report.totals = { songs: report.songs.length, melodyTests: tests.length, up: list.filter(e => e.vote === 1).length, down: list.filter(e => e.vote === -1).length, comments: list.filter(e => e.comment?.trim()).length };
      const name = `radiospam-${everything ? 'historial' : 'valoracions'}-${new Date().toISOString().slice(0, 10)}.json`;
      studio.download(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }), name);
      toast(`Exportades ${report.totals.songs} cançons (👍 ${report.totals.up} · 👎 ${report.totals.down} · 💬 ${report.totals.comments}) i ${tests.length} proves de melodia.${report.reference ? ' Inclou la partitura de referència.' : ''}`);
    } catch (error) { console.error(error); toast(`No s’ha pogut exportar: ${reasonOf(error)}`); }
  }

  // ── Ràdio o interfície antiga (només a l'ordinador) ───────────────────
  function setView(view) {
    const radio = view !== 'studio';
    if (!radio) {
      referenceAudio?.pause(); referenceScoreAudio?.pause();
      melodyAudio.pause();
      if (onTrack && !audio.paused) { userPaused = true; audio.pause(); }
    }
    else studio.stop();
    root.classList.toggle('radio-on', radio);
    try { localStorage.setItem(VIEW_KEY, radio ? 'radio' : 'studio'); } catch {}
    document.title = radio ? 'Radio Spam' : 'Radio Spam · Taller de cançons';
    if (radio) $('theme-color').content = '#0c0b12'; else { studio.refresh(); window.dispatchEvent(new Event('resize')); }
    window.scrollTo(0, 0);
  }
  $('to-radio').addEventListener('click', () => setView('radio'));

  // La Batucada passa primer per la seva pantalla (inici compost); les altres emissores comencen de seguida.
  for (const button of document.querySelectorAll('[data-station]')) button.addEventListener('click', () => button.dataset.station === 'batucada' ? openBatucadaSetup() : chooseStation(button.dataset.station));
  const instrumentalToggle = $('radio-instrumental');
  instrumentalToggle.checked = instrumental;
  instrumentalToggle.addEventListener('change', () => {
    instrumental = instrumentalToggle.checked;
    try { localStorage.setItem(INSTRUMENTAL_KEY, instrumental ? '1' : '0'); } catch {}
  });
  // Selector del subgènere principal, agrupat per estil.
  const favoriteSelect = $('radio-favorite');
  for (const [style, label] of [['ska', 'Ska'], ['punk', 'Punk']]) {
    const group = document.createElement('optgroup'); group.label = label;
    for (const [key, info] of Object.entries(engine.SUBGENRES)) if (info.style === style) group.append(new Option(info.name, key));
    favoriteSelect.append(group);
  }
  // Estils de batucada (samba, samba-reggae, ijexá, Percudium...).
  const batucadaGroup = document.createElement('optgroup'); batucadaGroup.label = 'Batucada';
  for (const [key, rhythm] of Object.entries(engine.BATUCADA_RHYTHMS)) batucadaGroup.append(new Option(rhythm.name, `batucada:${key}`));
  favoriteSelect.append(batucadaGroup);
  if (!engine.SUBGENRES[favorite] && !engine.BATUCADA_RHYTHMS[favorite.startsWith('batucada:') ? favorite.slice(9) : '']) favorite = '';
  favoriteSelect.value = favorite;
  favoriteSelect.addEventListener('change', () => {
    favorite = favoriteSelect.value;
    try { localStorage.setItem(FAVORITE_KEY, favorite); } catch {}
    if (station) showAddress(false);
  });
  $('radio-share').addEventListener('click', shareStation);
  // Enllaç compartit (?emissora=...): la ràdio obre la pantalla d'inici amb un avís i un botó per escoltar-la
  // (el navegador no deixa sonar res sense un toc). L'estil de batucada de l'enllaç passa a ser el triat.
  function openSharedStation() {
    const params = new URLSearchParams(location.search), style = fromSlug(STATION_SLUGS, params.get('emissora'));
    if (!style) { $('radio-invite').hidden = true; return null; }
    const rhythm = style === 'batucada' ? fromSlug(STYLE_SLUGS, params.get('estil')) : null;
    if (rhythm) { favorite = `batucada:${rhythm}`; favoriteSelect.value = favorite; try { localStorage.setItem(FAVORITE_KEY, favorite); } catch {} }
    const genre = style === 'piano' ? pianoGenreBySlug(params.get('estil')) : null;
    if (genre) setPianoGenre(genre);
    $('radio-invite-name').textContent = `Emissora ${stationName(style)}`;
    $('radio-invite').hidden = false;
    $('radio-invite').dataset.station = style;
    document.title = `${stationName(style)} · Radio Spam`;
    return style;
  }
  $('radio-invite-go').addEventListener('click', () => chooseStation($('radio-invite').dataset.station));
  // Enrere / endavant del navegador: entra o surt de l'emissora.
  window.addEventListener('popstate', () => {
    const style = fromSlug(STATION_SLUGS, new URLSearchParams(location.search).get('emissora'));
    if (style === station) return;
    if (station) leaveStation();
    if (style) openSharedStation();
  });
  if (new URLSearchParams(location.search).has('emissora')) setView('radio');
  openSharedStation();
  for (const button of document.querySelectorAll('[data-filter]')) button.addEventListener('click', () => { filter = button.dataset.filter; renderHistory(); });
  $('history-search').addEventListener('input', event => { query = event.target.value; renderHistory(); });
  $('history-sort').value = SORTS[sortBy] ? sortBy : 'recent';
  $('history-sort').addEventListener('change', event => { sortBy = event.target.value; try { localStorage.setItem(SORT_KEY, sortBy); } catch {} renderHistory(); });
  $('history-select').addEventListener('click', () => { selecting = !selecting; if (!selecting) selected.clear(); renderHistory(); });
  $('history-bulk-done').addEventListener('click', () => { selecting = false; selected.clear(); renderHistory(); });
  $('history-bulk-all').addEventListener('click', () => { for (const id of JSON.parse($('history-bulk-all').dataset.ids || '[]')) selected.add(id); renderHistory(); });
  $('history-bulk-none').addEventListener('click', () => { selected.clear(); renderHistory(); });
  $('history-bulk-delete').addEventListener('click', () => removeSongs(new Set(selected)));
  $('history-bulk-list').addEventListener('change', event => {
    let name = event.target.value; event.target.value = '';
    if (!name || !selected.size) return;
    if (name === '__out__') { const from = filter.slice(5); setLists(new Set(selected), from, false); toast(`${selected.size} tretes de «${from}».`); renderHistory(); return; }
    if (name === '__new__') { name = askListName('Nom de la llista nova:'); if (!name) return; saveListNames([...listNames(), name]); }
    setLists(new Set(selected), name, true); toast(`${selected.size} afegides a «${name}».`); renderHistory();
  });
  $('history-new-list').addEventListener('click', () => {
    const name = askListName('Nom de la llista nova:');
    if (!name) return;
    saveListNames([...listNames(), name]); filter = `list:${name}`; renderHistory();
    toast(`Llista «${name}» creada: afegeix-hi cançons amb el menú 📁 de cada una o amb «Selecciona».`);
  });
  $('history-list-rename').addEventListener('click', () => {
    const from = filter.slice(5), to = askListName('Nou nom de la llista:', from);
    if (!to || to === from) return;
    const list = readHistory();
    for (const entry of list) if (entry.lists?.includes(from)) entry.lists = [...new Set(entry.lists.map(n => n === from ? to : n))];
    writeHistory(list); saveListNames(listNames().filter(n => n !== from).concat(to)); filter = `list:${to}`; renderHistory();
  });
  $('history-list-delete').addEventListener('click', () => {
    const name = filter.slice(5);
    if (!window.confirm(`Esborrar la llista «${name}»? Les cançons es queden a l’historial.`)) return;
    const list = readHistory();
    for (const entry of list) if (entry.lists?.includes(name)) { entry.lists = entry.lists.filter(n => n !== name); if (!entry.lists.length) delete entry.lists; }
    writeHistory(list); saveListNames(listNames().filter(n => n !== name)); filter = 'all'; renderHistory();
  });
  $('history-undo-go').addEventListener('click', undoRemove);
  $('radio-back').addEventListener('click', () => { if (historyOpen) openHistory(false); else if (!$('radio-batucada').hidden) showScreen('home'); else leaveStation(); });
  $('radio-play').addEventListener('click', togglePlay);
  $('radio-skip').addEventListener('click', skip);
  $('radio-retry').addEventListener('click', () => { failures = 0; setPrep({ stage: 'compose', value: 0 }); if (waiting) playSilence(); fill(session); });
  for (const [key, info] of Object.entries(engine.SUBGENRES)) if (info.style === 'ska' && (!info.experimental || key === 'pianoska')) $('melody-genre').append(new Option(info.name, key));
  $('melody-open').addEventListener('click', () => showMelodyTest());
  $('melody-new').addEventListener('click', generateMelodyTest);
  $('melody-response').addEventListener('submit', event => { event.preventDefault(); saveMelodyResponse(); });
  $('melody-vote').addEventListener('change', event => {
    if (MELODY_LABELS.includes(event.target.value)) $('melody-full-version').value = event.target.value;
  });
  melodyAudio.addEventListener('ended', () => {
    if (melodyTest && fragment && !melodyTest.heard.includes(fragment)) {
      melodyTest.heard.push(fragment);
      saveMelodyTest(melodyTest);
    }
  });
  $('melody-full').addEventListener('click', () => {
    const test = melodyTest, variant = test?.variants.find(item => item.label === $('melody-full-version').value);
    if (!variant) return;
    try {
      const song = melodySong(test, variant);
      chooseStation('ska', { id: melodySongId(test, variant.label), replay: false, song });
    } catch (error) { $('melody-status').textContent = reasonOf(error); }
  });
  $('melody-export').addEventListener('click', () => {
    const tests = exportMelodyTests(readMelodyTests(), readHistory());
    if (!tests.length) return;
    const report = { format: 'radiospam-melody-tests', version: 1, exported: new Date().toISOString(),
      about: 'Cada prova conté el projecte comú i tres variants. Les notes són [compàs del fragment, temps, nota MIDI, durada en temps]. Els compassos es compten des de zero.', tests };
    studio.download(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }), `radiospam-proves-melodia-${report.exported.slice(0, 10)}.json`);
    toast(`Proves exportades: ${tests.length}.`);
  });
  $('radio-history-open').addEventListener('click', () => openHistory(!historyOpen));
  $('radio-history-close').addEventListener('click', () => openHistory(false));
  $('radio-export').addEventListener('click', () => exportHistory(false));
  $('radio-export-all').addEventListener('click', () => exportHistory(true));
  document.addEventListener('keydown', event => {
    if (!root.classList.contains('radio-on') || /^(TEXTAREA|INPUT|SELECT|BUTTON)$/.test(event.target.tagName)) return;
    if (event.key === ' ' && station === 'piano') { event.preventDefault(); togglePiano(); }
    else if (event.key === ' ' && current) { event.preventDefault(); togglePlay(); }
    else if (event.key === 'Escape' && historyOpen) openHistory(false);
  });
  // En tornar a la pàgina, es reprèn el que el navegador hagi aturat pel seu compte.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !station) return;
    if (station === 'piano') { pianoPlayer?.wake(); renderPiano(); return; }
    if (waiting && audio.paused) playSilence();
    else if (onTrack && audio.paused && !userPaused && !audio.ended) audio.play().catch(() => { needsTap = true; renderPlayer(); });
    renderPlayer();
  });

  $('radio-history-count').textContent = readHistory().length + readMelodyTests().length + 1;
  if (root.classList.contains('radio-on')) $('theme-color').content = '#0c0b12';
  showScreen('home');
  window.RadioSpam = { get state() { return { station, piano: pianoPlayer?.state || null, waiting, filling, current: current && { id: current.id, title: current.song.title, seconds: current.seconds, replay: current.replay }, queued: queue.length, singing: parked && { title: parked.title, progress: parked.progress }, takes: savedTakes.size, repertoire: likedSung(), upcoming: queue[0] && { id: queue[0].id, title: queue[0].song.title }, prep }; } };
})();

