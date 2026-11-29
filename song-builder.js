(function (root, factory) {
  // Les lletres automàtiques (lyrics.js) s'obtenen del mòdul de Node o de la pàgina.
  const lyrics = () => (typeof module !== 'undefined' && module.exports ? require('./lyrics.js') : root.SkaLyrics);
  const bands = () => (typeof module !== 'undefined' && module.exports ? require('./ska-bands.js') : root.SkaBands);
  const piano = () => (typeof module !== 'undefined' && module.exports ? require('./piano-ska.js') : root.SkaPianoSka);
  const api = factory(lyrics, bands, piano);
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SkaSongBuilder = api;
})(typeof self !== 'undefined' ? self : this, function (lyricsModule, bandsModule, pianoModule) {
  'use strict';
  // Cançó automàtica: a partir d'un subgènere, compon una cançó sencera de
  // 2 a 4 minuts (estructura, harmonia, arranjament, riff, respostes, canvis
  // de tempo i de to) i tria les millors melodies.
  const bandName = id => bandsModule().get(id)?.name;
  const MELODIC = ['vocal', 'trumpet', 'trombone', 'sax', 'synthLead'];
  // La intro de ska la fa la secció de vents sencera (trompeta, saxo i trombó) amb el riff de la cançó.
  const SKA_OPENING_WINDS = ['trumpet', 'sax', 'trombone'];
  const SOLO_OPENINGS = ['drums', 'voice', 'riddim'];
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  // Qualitat d'una línia [compàs, temps, nota, durada]. Contorn: graus conjunts,
  // salts compensats, registre equilibrat i poques notes repetides mecànicament.
  // Amb context ({ chords, others }) també puntua l'encaix amb l'harmonia, un sol
  // clímax per frase, l'equilibri entre repetició i novetat rítmica, les
  // cadències de final de frase i els xocs amb les altres línies que sonen alhora.
  const CLASH = new Set([1, 6, 11]); // segona menor, trító i setena major
  function lineScore(notes, context = {}) {
    if (!notes || notes.length < 3) return -100;
    const p = notes.map(n => n[2]), range = Math.max(...p) - Math.min(...p);
    let steps = 0, leaps = 0, recovered = 0, stuck = 0, run = 1, turns = 0;
    for (let i = 1; i < p.length; i++) {
      const d = p[i] - p[i - 1], a = Math.abs(d);
      if (a > 0 && a <= 2) steps++;
      if (a >= 5) { leaps++; const next = p[i + 1] - p[i]; if (next !== undefined && Math.sign(next) === -Math.sign(d) && Math.abs(next) <= 2) recovered++; }
      if (d === 0) { run++; if (run >= 3) stuck++; } else run = 1;
      if (i > 1 && Math.sign(d) && Math.sign(p[i - 1] - p[i - 2]) && Math.sign(d) !== Math.sign(p[i - 1] - p[i - 2])) turns++;
    }
    const n = p.length - 1;
    let score = 5 * steps / n - 3 * leaps / n + 1.5 * recovered / Math.max(1, leaps) - 1.2 * stuck - Math.abs(range - 10) * .35 - Math.abs(turns / n - .35) * 2;
    const { chords, others = [] } = context;
    const fits = (note, which) => !chords?.[note[0]] || (which || chords[note[0]].pcs).includes(note[2] % 12);
    // Encaix amb l'harmonia: notes de l'acord als temps.
    if (chords) {
      const on = notes.filter(note => note[1] % 1 === 0);
      if (on.length) score += 3 * on.filter(note => fits(note)).length / on.length - 1.5;
    }
    // Frases de quatre compassos: un sol clímax i un final que reposa (nota de l'acord, prou llarga).
    const phrases = new Map();
    for (const note of notes) { const k = Math.floor(note[0] / 4); if (!phrases.has(k)) phrases.set(k, []); phrases.get(k).push(note); }
    let climax = 0, cadence = 0;
    for (const list of phrases.values()) {
      const top = Math.max(...list.map(note => note[2])), tops = list.filter(note => note[2] === top).length;
      climax += list.length < 3 ? 0 : tops === 1 ? 1 : -.4 * (tops - 1);
      const end = list[list.length - 1];
      cadence += (end[3] >= 1 ? .5 : 0) + (chords ? (fits(end) ? .5 : -.3) : 0);
    }
    score += .6 * climax / phrases.size + 1.5 * cadence / phrases.size;
    // Repetició i novetat rítmica: ni tots els compassos iguals ni tots diferents.
    const bars = new Map();
    for (const note of notes) bars.set(note[0], `${bars.get(note[0]) || ''}${note[1]}:${note[3]},`);
    if (bars.size >= 4) score -= 2.5 * Math.abs(new Set(bars.values()).size / bars.size - .5);
    // Xocs: intervals dissonants entre notes que sonen alhora amb una altra línia.
    if (others.length) {
      let clashes = 0;
      const span = ([b, t, , d]) => [b * 4 + t, b * 4 + t + d];
      for (const note of notes) {
        const [s0, e0] = span(note);
        for (const line of others) for (const other of line) {
          const [s1, e1] = span(other);
          if (Math.min(e0, e1) - Math.max(s0, s1) >= .25 && CLASH.has(Math.abs(note[2] - other[2]) % 12)) clashes++;
        }
      }
      score -= 6 * clashes / notes.length;
    }
    return score;
  }
  const mean = line => line.reduce((t, note) => t + note[2], 0) / Math.max(1, line.length);
  // Harmonia de la cançó sencera: estrofa i tornada contrastades, tornada que
  // comença a la tònica, arribada a la tornada des de la dominant i pont diferent.
  function harmonyScore(chordsOf) {
    const cycle = type => chordsOf(type)?.slice(0, 4).join(' ');
    const verse = chordsOf('verse'), chorus = chordsOf('chorus'), lead = chordsOf('prechorus') || verse, middle = chordsOf('bridge') || chordsOf('solo');
    let score = 0;
    if (verse && chorus) {
      const known = new Set(verse.slice(0, 4));
      score += .6 * new Set(chorus.slice(0, 4).filter(c => !known.has(c))).size;
      if (cycle('verse') === cycle('chorus')) score -= 3;
      if (/^(I|i|Imaj7|i7)$/.test(chorus[0])) score += 1;
    }
    if (lead) { const end = lead[lead.length - 1]; score += /^V7?$/.test(end) ? 1.5 : /^(v7?|IV|iv|bVII|ii7)$/.test(end) ? .6 : 0; }
    if (middle) score += [verse, chorus].every(list => !list || list.slice(0, 4).join(' ') !== middle.slice(0, 4).join(' ')) ? .5 : 0;
    return score;
  }
  const TITLES = {
    ska: [['Ball', 'Nit', 'Festa', 'Passeig', 'Revetlla', 'Matinada', 'Rumbeta', 'Vermut', 'Contratemps', 'Rude boy'],
      ['al port', 'de barri', 'a la Rambla', 'sense son', 'de dissabte', 'a contratemps', 'del Raval', 'de Gràcia', 'a la platja', 'de les sis']],
    punk: [['Crits', 'Soroll', 'Ràbia', 'Fum', 'Ferro', 'Vidres', 'Ombres', 'Sirenes', 'Cendres', 'Asfalt'],
      ['de barri', 'a mitjanit', 'sense nom', 'al terrat', 'contra el vent', 'de diumenge', 'de neó', 'al metro', 'i benzina', 'a tot drap']],
    horror: [['Tombes', 'Lluna', 'Vampirs', 'Difunts', 'Calaveres', 'Espectres', 'Corbs'], ['a mitjanit', 'de cementiri', 'sense ànima', 'de Tots Sants', 'i ossos', 'al soterrani']]
  };

  // ── Guitarres del punk ───────────────────────────────────────────────
  // 1: només la rítmica (la de la base); 2: rítmica i solista (guitarra 3, que fa el riff
  // i les respostes); 3: dues rítmiques (guitarra 1 i 2) i solista.
  const GUITAR_SETUPS = { 1: 'una guitarra (rítmica)', 2: 'dues guitarres (rítmica i solista)', 3: 'tres guitarres (dues rítmiques i solista)' };
  function excludedBy(song) {
    const n = song?.settings?.style === 'punk' ? song.settings.guitars : undefined;
    return new Set(n === 1 ? ['guitar2', 'guitar3'] : n === 2 ? ['guitar2'] : []);
  }

  // ── Inicis i finals de cançó, i silencis al mig ────────────────────
  // ── Recursos especials, amb mesura ─────────────────────────────────
  // La cançó automàtica té tots els recursos a l'abast (inicis i finals
  // especials, aturades, silencis, fosos i efectes de color), però cadascun té
  // un valor segons el subgènere i el moment. Només s'apliquen els que
  // superen un llindar, de més valuós a menys, fins a un pressupost que depèn
  // de la durada: un recurs llueix quan és escàs. Regles extres: com a molt un
  // fos per cançó, un sol efecte de color, i aturada i silenci mai seguits.
  const FIT = {
    jamaican: { open: { riff: .8, riddim: .7, fadein: .65, buildup: .55, drums: .3 }, close: { fadeout: .8, riff: .7, ritard: .6, hit: .5, breakdown: .4 }, silence: .35, stop: .5, color: .7 },
    rocksteady: { open: { riddim: .85, fadein: .8, riff: .6, buildup: .6, voice: .4 }, close: { fadeout: .9, ritard: .55, riff: .6, breakdown: .45 }, silence: .3, stop: .35, color: .65 },
    twotone: { open: { riff: .8, buildup: .7, drums: .6, countin: .45, halftime: .35 }, close: { hit: .8, cold: .65, riff: .6, ring: .5, ritard: .4 }, silence: .55, stop: .65, color: .55 },
    nutty: { open: { riff: .8, voice: .6, drums: .6, countin: .55, buildup: .5 }, close: { hit: .8, cold: .7, riff: .6, ritard: .55, ring: .5 }, silence: .6, stop: .8, color: .6 },
    bossreggae: { open: { riddim: .85, fadein: .7, riff: .6, drums: .5 }, close: { fadeout: .9, riff: .6, ritard: .5, hit: .4 }, silence: .3, stop: .4, color: .7 },
    skaswing: { open: { riff: .8, drums: .75, buildup: .65, countin: .5 }, close: { hit: .85, ring: .7, ritard: .65, riff: .5 }, silence: .5, stop: .75, color: .5 },
    skapunk: { open: { drums: .7, halftime: .65, buildup: .6, riff: .6, countin: .5 }, close: { cold: .8, ring: .7, hit: .7, breakdown: .35 }, silence: .7, stop: .7, color: .45 },
    punk77: { open: { countin: .8, drums: .7, riff: .7, voice: .45, buildup: .4 }, close: { hit: .8, cold: .8, ring: .6 }, silence: .6, stop: .7, color: .45 },
    oi: { open: { countin: .8, drums: .7, voice: .65, riff: .6, buildup: .5 }, close: { hit: .85, ring: .7, cold: .6, ritard: .4 }, silence: .55, stop: .75, color: .35 },
    skatepunk: { open: { countin: .8, riff: .75, drums: .65, halftime: .5 }, close: { cold: .85, hit: .75, ring: .55 }, silence: .75, stop: .7, color: .3 },
    garage: { open: { riff: .8, drums: .7, countin: .65, voice: .4 }, close: { cold: .8, ring: .7, hit: .7 }, silence: .5, stop: .7, color: .7 },
    postpunk: { open: { riddim: .85, drums: .7, buildup: .7, fadein: .5, riff: .5 }, close: { cold: .75, fadeout: .7, ring: .6, breakdown: .5 }, silence: .65, stop: .5, color: .65 },
    hardcore: { open: { countin: .8, drums: .7, riff: .5 }, close: { cold: .9, hit: .7, ring: .4 }, silence: .8, stop: .75, color: .25 },
    poppunk: { open: { riff: .8, voice: .7, buildup: .6, drums: .6, countin: .4 }, close: { ring: .8, hit: .7, cold: .55, riff: .5, ritard: .4 }, silence: .7, stop: .6, color: .55 },
    eastbay: { open: { drums: .72, buildup: .68, voice: .62, riff: .5, countin: .75 }, close: { hit: .8, ring: .75, cold: .7, riff: .45 }, silence: .65, stop: .7, color: .4 },
    horrorpunk: { open: { drums: .7, riff: .7, voice: .6, buildup: .6, fadein: .5 }, close: { ring: .8, cold: .7, ritard: .6, breakdown: .5 }, silence: .6, stop: .55, color: .65 }
  };
  const THRESHOLD = .55;
  // Sons de la guitarra solista del punk: efecte [tipus, guany, to] i, de vegades, una altra guitarra
  // (les GM saturades porten la distorsió a la mostra: s'hi afegeix només un boost o res).
  // Probabilitat que la guitarra solista toqui el riff a la intro (punk amb veu).
  const LEAD_INTRO = { eastbay: .35, poppunk: .5, punk77: .55, oi: .45, skatepunk: .6, garage: .6, postpunk: .55, hardcore: .45, horrorpunk: .7 };
  // Guitarres solistes del punk (triades escoltant deu solos de prova): cadascuna amb la seva
  // cadena d'efectes. La ràdio les va alternant d'una cançó a l'altra (opció «leadGuitar»);
  // si no, a l'atzar.
  const PUNK_LEAD_GUITARS = [
    { name: 'Directa amb overdrive', sound: 'direct', fx: ['overdrive', 65, 48] },
    { name: 'Neta amb guany alt (metal)', sound: 'clean', fx: ['metal', 40, 50] },
    { name: 'Saturada GM amb boost', sound: 'overdrive', fx: ['boost', 30, 46] }
  ];
  function planHighlights(song, key, r, options = {}) {
    const fit0 = FIT[key] || FIT.twotone, sections = song.sections, st = song.settings, excluded = excludedBy(song);
    // Sense guitarra solista (punk amb una o dues guitarres), no hi ha riff sol a l'inici ni al final.
    // Si la intro no porta la solista, tampoc s'hi afegeix per obrir amb el riff sol.
    const leadIntro = sections[0]?.type !== 'intro' || song.clips.some(c => c.instrument === 'guitar3' && c.start === sections[0].start);
    const noRiff = st.style === 'punk' && (excluded.has('guitar3') || !leadIntro);
    const without = table => Object.fromEntries(Object.entries(table).filter(([name]) => !(noRiff && name === 'riff')));
    const fit = { ...fit0, open: without(fit0.open), close: without(fit0.close) };
    const first = sections[0], last = sections.at(-1), outro = last.type === 'outro', punk = st.style === 'punk';
    const seconds = sections.reduce((t, s) => t + s.bars * 240 / (s.bpm || st.bpm), 0);
    const budget = seconds < 150 ? 2 : seconds < 210 ? 3 : 4;
    const vary = () => .8 + r() * .4; // una mica d’atzar perquè no sigui sempre el mateix
    const best = (table, context) => Object.entries(table).map(([name, v]) => [name, v * context(name) * vary()]).sort((a, b) => b[1] - a[1])[0] || [null, 0];
    const candidates = [];
    // Si la cançó comença directament per la tornada, no es buida: com a molt, compte de baquetes.
    const openTable = first.type === 'intro' ? fit.open : { countin: fit.open.countin || .5 };
    const [opening, openValue] = best(openTable, name => st.style === 'ska' && SOLO_OPENINGS.includes(name) ? 0 : ({
      fadein: first.bars >= 8 || st.bpm <= 125 ? 1 : .3, voice: options.vocal ? 1 : 0, countin: st.countIn ? 0 : 1,
      halftime: first.bpm ? 0 : 1, buildup: first.bars >= 4 ? 1 : .4 })[name] ?? 1);
    if (opening) candidates.push({ kind: 'opening', name: opening, value: openValue });
    const [closing, closeValue] = best(Object.fromEntries(Object.entries(fit.close).filter(([name]) => name !== 'hit')), name => ({
      fadeout: outro && last.bars >= 8 ? 1 : outro && last.bars >= 4 ? .5 : .2, cold: outro ? 1 : 0, ring: outro ? 1 : 0, riff: outro ? 1 : 0,
      ritard: last.bpm ? 0 : 1, breakdown: last.bars >= 4 ? 1 : .3 })[name] ?? 1);
    // El cop final és el final natural: un final especial només si val més que ell.
    if (closing && closeValue > (fit.close.hit || 0)) candidates.push({ kind: 'closing', name: closing, value: closeValue });
    // Silenci abans de l'última tornada (més valuós després d'un pont o un solo) i aturada abans d'una tornada anterior.
    // (No abans d'un tag: el tag és la tornada curta que continua l'última, sense silenci entremig.)
    const before = sections.map((sec, i) => sections[i + 1]?.type === 'chorus' && !sections[i + 1].tag && sec !== first && sec.bars >= 2 ? sec : null).filter(Boolean);
    const choruses = sections.filter(s => s.type === 'chorus').length;
    if (before.length) {
      const target = before.at(-1);
      candidates.push({ kind: 'middle', name: punk || r() < .5 ? 'break' : 'silence', target,
        value: fit.silence * (['bridge', 'solo', 'prechorus'].includes(target.type) ? 1.1 : .85) * (choruses >= 3 ? 1 : .8) * vary() });
    }
    if (before.length >= 2) candidates.push({ kind: 'stop', target: before.at(-2), value: fit.stop * (choruses >= 3 ? 1 : .85) * vary() });
    const chosen = [];
    for (const c of candidates.sort((a, b) => b.value - a.value)) {
      if (chosen.length >= budget || c.value < THRESHOLD) break;
      if (c.kind === 'stop' && chosen.some(o => o.kind === 'middle' && Math.abs(sections.indexOf(o.target) - sections.indexOf(c.target)) < 2)) continue;
      if (c.kind === 'middle' && chosen.some(o => o.kind === 'stop' && Math.abs(sections.indexOf(o.target) - sections.indexOf(c.target)) < 2)) continue;
      if ((c.name === 'fadein' || c.name === 'fadeout') && chosen.some(o => o.name === 'fadein' || o.name === 'fadeout')) continue;
      chosen.push(c);
    }
    const pick = kind => chosen.find(c => c.kind === kind);
    const plan = { opening: pick('opening')?.name || 'band', closing: pick('closing')?.name || 'hit', middle: pick('middle')?.name || 'none',
      stop: pick('stop')?.target || null, chosen };
    // Efecte de color: un sol moment. L'intro amb el riff sol sona com un disc antic
    // o una ràdio i la banda entra neta; si no, un instrument del pont pel megàfon o el telèfon.
    if (chosen.length < budget) {
      const riffer = punk ? 'guitar3' : 'sax';
      const bridge = sections.find(s => s.type === 'bridge' || s.type === 'solo');
      const options2 = [
        ...(excluded.has(riffer) || (punk && noRiff) ? [] : [{ where: first, instrument: riffer, color: punk ? (r() < .5 ? 'radio' : 'megaphone') : (r() < .6 ? 'gramophone' : 'radio'),
          value: fit.color * (plan.opening === 'riff' ? 1.2 : first.bars >= 8 ? .8 : .6) * vary() }]),
        ...(bridge ? song.clips.filter(c => c.start === bridge.start && ['trumpet', 'trombone', 'sax', 'guitar3', 'guitar2'].includes(c.instrument) && !c.line).slice(0, 1)
          .map(c => ({ where: bridge, instrument: c.instrument, color: punk ? 'megaphone' : r() < .5 ? 'telephone' : 'radio', value: fit.color * .85 * vary() })) : [])
      ].sort((a, b) => b.value - a.value);
      if (options2[0] && options2[0].value >= THRESHOLD) { plan.color = options2[0]; chosen.push({ kind: 'color', ...options2[0] }); }
    }
    return plan;
  }

  // Catàleg de maneres d'entrar i de sortir. designEdges en tria una de cada
  // (diferent de l'anterior), de vegades hi afegeix un silenci abans d'una
  // tornada i ho aplica a la primera i a l'última secció amb les eines del
  // motor: instruments silenciats, entrada i sortida per capes, fos d'entrada
  // o de sortida, compte de baquetes, tempo i tancaments de l'outro.
  const OPENINGS = { band: 'tota la banda de cop', bass: 'el baix sol amb el riff', drums: 'bateria sola', buildup: 'entrada per capes', countin: 'compte de baquetes',
    fadein: 'fos d’entrada', riff: 'el riff sol', voice: 'veu i guitarra', riddim: 'baix i bateria', halftime: 'a mig temps i més lenta' };
  const CLOSINGS = { hit: 'cop final de tota la banda', fadeout: 'fos de sortida', cold: 'tall en sec', ritard: 'final que s’alenteix',
    ring: 'redoble i acord llarg', breakdown: 'la banda calla per capes', riff: 'acaba amb el riff sol' };
  const MIDDLES = { none: 'sense silenci', break: 'cop i silenci', silence: 'un compàs de silenci' };
  const LAYER_ORDER = ['drums', 'electronicDrums', 'bass', 'synthBass', 'guitar', 'organ', 'piano', 'synthPad', 'guitar2', 'guitar3', 'trumpet', 'trombone', 'sax', 'synthLead', 'vocal'];
  function shuffle(list, r) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
  function designEdges(engine, song, options = {}) {
    const r = rng((options.seed >>> 0) || 1), st = song.settings, previous = song.edges || {};
    const sections = [...song.sections].sort((a, b) => a.start - b.start);
    if (sections.length < 2) throw new Error('Calen com a mínim dues seccions per fer l’inici i el final');
    const first = sections[0], last = sections.at(-1), base = song.base.instruments, punk = st.style === 'punk';
    // Es desfà el disseny anterior (només el que havia fet aquest algorisme).
    for (const sec of [first, last]) for (const field of ['mute', 'entrance', 'exit', 'fade', 'closing']) delete sec[field];
    if (previous.opening === 'halftime') { delete first.bpm; delete first.feel; }
    if (previous.closing === 'ritard') delete last.bpm;
    if (previous.opening === 'countin') delete st.countIn;
    if (previous.opening === 'bass') delete first.bassSolo;
    const marked = sections.find(sec => sec.id === previous.middleId);
    if (marked && ['break', 'silence'].includes(marked.ending)) delete marked.ending;
    song.clips = song.clips.filter(c => !c.edge);

    const inside = (c, sec) => c.start < sec.start + sec.bars && sec.start < c.start + c.bars;
    const playing = sec => [...new Set([...base, ...song.clips.filter(c => c.generated && inside(c, sec)).map(c => c.instrument)])]
      .sort((a, b) => LAYER_ORDER.indexOf(a) - LAYER_ORDER.indexOf(b));
    const drums = base.find(name => name === 'drums' || name === 'electronicDrums');
    const band = bandsModule().get(st.bandProfile);
    const riffer = punk ? 'guitar3' : band?.leads[0] ?? 'trumpet', voice = options.vocal ?? song.clips.some(c => c.instrument === 'vocal');
    // La formació determina qui toca el riff d'entrada i de sortida.
    const planned = !punk && sections.some(sec => Array.isArray(sec.leads));
    const openingRiff = punk || band ? [riffer] : planned ? ['sax', 'trombone'] : SKA_OPENING_WINDS;
    // Només sonen els instruments triats. La bateria no calla del tot: entra a l'últim compàs amb
    // un redoble, perquè el pas a la secció següent no sigui brusc.
    const only = (sec, keep) => {
      const fill = drums && !keep.includes(drums) && sec.bars >= 2;
      const mute = playing(sec).filter(name => !keep.includes(name) && !(fill && name === drums));
      if (mute.length) sec.mute = mute;
      if (fill) sec.entrance = { ...(sec.entrance || {}), [drums]: sec.bars - 1 };
      return true;
    };
    // Un instrument que ha de sonar a tota la secció: si no hi és, s'hi afegeix un clip (marcat per poder-lo desfer).
    const excluded = excludedBy(song);
    const ensure = (sec, instrument, extra = {}) => {
      if (excluded.has(instrument)) return false; // p. ex. punk sense guitarra solista
      if (base.includes(instrument)) return true;
      const same = song.clips.filter(c => c.instrument === instrument && inside(c, sec));
      if (same.some(c => c.generated && c.start <= sec.start && c.start + c.bars >= sec.start + sec.bars)) return true;
      if (same.length) return false;
      song.clips.push({ id: `edge-${instrument}-${sec.id}`.slice(0, 64), instrument, start: sec.start, bars: sec.bars,
        revision: options.revisions?.[instrument] || 1, generated: true, edge: true, ...extra });
      return true;
    };
    if (!punk && !planned && !band) for (const instrument of SKA_OPENING_WINDS) ensure(first, instrument, { line: 'riff' });
    const outro = last.type === 'outro';
    const openings = {
      band: () => true,
      bass: () => {
        if (options.opening !== 'bass' || first.bars < 2 || !base.includes('bass')) return false;
        first.bassSolo = 2;
        delete st.countIn;
        return true;
      },
      drums: () => !!drums && only(first, [drums]),
      buildup: () => {
        const list = playing(first).filter(name => punk || !SKA_OPENING_WINDS.includes(name));
        if (first.bars < 2 || list.length < 2) return false;
        first.entrance = {};
        list.forEach((name, i) => { const at = name === drums ? 0 : Math.min(first.bars - 1, Math.floor((i + (punk ? 0 : 1)) * first.bars / list.length)); if (at > 0) first.entrance[name] = at; });
        return true;
      },
      countin: () => !st.countIn && first.start === 0 && (st.countIn = true),
      fadein: () => first.bars >= 2 && (first.fade = 'in', true),
      riff: () => openingRiff.every(name => ensure(first, name, { line: 'riff' })) && only(first, openingRiff),
      voice: () => voice && base.includes('guitar') && ensure(first, 'vocal') && only(first, ['vocal', 'guitar']),
      riddim: () => base.includes('bass') && !!drums && only(first, ['bass', drums]),
      halftime: () => {
        if (first.feel || first.bpm) return false;
        first.feel = { drums: .5, bass: .5 }; first.bpm = Math.max(40, Math.round(st.bpm * .94));
        return true;
      }
    };
    const closings = {
      hit: () => true,
      fadeout: () => { last.fade = 'out'; if (outro) last.closing = 'fade'; return true; },
      cold: () => outro && (last.closing = 'cold', true),
      // (Arrodonit cap al tempo de la cançó: el canvi no passa mai del 7 %.)
      ritard: () => !last.bpm && (last.bpm = Math.max(40, Math.ceil(st.bpm * .93)), true),
      ring: () => outro && last.bars >= 2 && (last.closing = 'ring', true),
      breakdown: () => {
        // Primer callen les capes de dalt, després la guitarra i el baix; la bateria fa el cop final.
        const list = playing(last).filter(name => name !== drums).reverse();
        if (last.bars < 2 || !list.length || !drums) return false;
        last.exit = {};
        list.forEach((name, i) => { last.exit[name] = Math.max(1, Math.min(last.bars, Math.round((i + 1) * last.bars / (list.length + 1)))); });
        return true;
      },
      riff: () => {
        if (!outro || last.bars < 2 || !ensure(last, riffer, { line: 'riff' })) return false;
        const at = Math.max(1, Math.floor(last.bars / 2));
        last.exit = Object.fromEntries(playing(last).filter(name => name !== riffer).map(name => [name, at]));
        last.closing = 'fade';
        return true;
      }
    };
    const choose = (table, wanted, avoid) => {
      const order = wanted && table[wanted] ? [wanted] : shuffle(Object.keys(table).filter(key => key !== avoid), r);
      for (const key of order) if (table[key]()) return key;
      return Object.keys(table)[0];
    };
    if (!punk) for (const name of SOLO_OPENINGS) delete openings[name];
    // Amb protagonisme repartit, la intro ja la decideix el pla.
    if (planned) delete openings.riff;
    const opening = choose(openings, options.opening, previous.opening);
    const closing = choose(closings, options.closing, previous.closing);
    // Silenci al mig: la secció que porta a una tornada (preferiblement l'última) acaba
    // amb un cop i silenci, o amb un compàs sencer de silenci; la tornada entra amb més força.
    let middle = options.middle ?? (r() < .6 ? (r() < .5 ? 'break' : 'silence') : 'none'), middleId;
    if (middle !== 'none') {
      const before = sections.map((sec, i) => sections[i + 1]?.type === 'chorus' ? sec : null).filter(sec => sec && sec !== first && sec.bars >= 2 && !sec.ending && !sec.bassBreak);
      const target = before.at(-1);
      if (target) { target.ending = middle; middleId = target.id; } else middle = 'none';
    }
    song.edges = { opening, closing, middle, ...(middleId ? { middleId } : {}) };
    const where = middleId ? ` abans de la tornada del compàs ${sections[sections.findIndex(sec => sec.id === middleId) + 1].start + 1}` : '';
    return { opening, closing, middle, middleId,
      text: `Inici: ${OPENINGS[opening]}. Final: ${CLOSINGS[closing]}.${middle !== 'none' ? ` Al mig: ${MIDDLES[middle]}${where}.` : ''}` };
  }

  function balanceProminentBass(settings) {
    const { subgenre, style, groove } = settings;
    const mutedWinds = subgenre === 'rocksteady' || subgenre === 'bossreggae';
    const leadBass = subgenre === 'jamaican' || subgenre === 'postpunk';
    const melodicSka = style === 'ska' && [1, 3].includes(groove?.bass);
    // El baix saturava sovint la mescla i tapava les guitarres: sempre una mica avall
    // (més al punk, i encara més amb el Growlybass o al hardcore).
    const growly = settings.timbres?.bass === 'growly';
    const general = style === 'punk' ? (subgenre === 'hardcore' ? -10 : growly ? -8 : -6) : growly ? -6 : -4;
    settings.baseVolume = { drums: 0, ...settings.baseVolume, bass: Math.min(settings.baseVolume?.bass ?? 0, general) };
    if (!mutedWinds && !leadBass && !melodicSka) return;
    const bass = mutedWinds ? -21 : leadBass ? -17 : -15;
    settings.baseVolume = { drums: 0, ...settings.baseVolume, bass: Math.min(settings.baseVolume?.bass ?? 0, bass) };
    if (style !== 'ska') return;
    const volumes = { ...settings.volumes }, wind = mutedWinds ? 6 : 5;
    for (const instrument of ['trumpet', 'trombone', 'sax']) volumes[instrument] = Math.max(volumes[instrument] ?? 0, wind);
    settings.volumes = volumes;
  }

  function composeAuto(engine, key, options = {}) {
    const sg = engine.SUBGENRES[key];
    if (!sg) throw new Error('Subgènere desconegut');
    const seed = (options.seed >>> 0) || 1, r = rng(seed), pick = list => list[Math.floor(r() * list.length)];
    const minutes = Math.max(2, Math.min(4, Number(options.minutes) || 3));
    // Amb lletra enganxada, la cançó la canta (melodia de veu sempre) i en surt la forma.
    const sheet = Array.isArray(options.lyrics) ? options.lyrics.filter(s => s && engine.SONG_PARTS[s.type] && String(s.text || '').trim()) : [];
    const vocal = sheet.length ? true : options.vocal !== false;
    const punk = sg.style === 'punk', TYPES = engine.SONG_PARTS;
    // Preferències: de vegades parteix d'una cançó d'aquest subgènere que t'ha agradat (★4 o més).
    const liked = (options.liked || []).filter(Boolean), model = liked.length && r() < .5 ? pick(liked).settings : null;
    let bpm = model ? model.bpm + Math.round((r() - .5) * 8) : sg.bpm[0] + Math.round(r() * (sg.bpm[1] - sg.bpm[0]));
    bpm = Math.max(sg.bpm[0], Math.min(sg.bpm[1], bpm, engine.SONG_STYLES[sg.style].bpm.max));
    // Tonalitat: la triada (si és una de les del subgènere); si no, la d'una cançó que t'ha agradat o una a l'atzar.
    const chosenKey = Array.isArray(options.key) && sg.keys.find(([t, m]) => t === options.key[0] && m === options.key[1]);
    const fromModel = model && sg.keys.some(([t, m]) => t === model.tonic && m === model.mode) ? [model.tonic, model.mode] : null;
    // Memòria: les últimes cançons d'aquest subgènere (tonalitat, ritme i harmonia que cal evitar repetir).
    const recentSame = (options.recentPrints || []).filter(p => p && p.subgenre === key).slice(0, 3);
    const fresh = (list, used) => { const rest = list.filter(x => !used.includes(x)); return rest.length ? rest : list; };
    const freshKeys = fresh(sg.keys.map(([t, m]) => `${t}:${m}`), recentSame.slice(0, 2).map(p => p.key)).map(k => sg.keys.find(([t, m]) => `${t}:${m}` === k));
    const [tonic, mode] = chosenKey || fromModel || pick(freshKeys);
    const groove = model?.groove && sg.groove.drums.includes(model.groove.drums) ? { ...model.groove }
      : (() => {
        // La combinació de bateria, baix i guitarra que menys s'assembla a les tres últimes cançons del subgènere.
        const combos = [];
        for (const drums of sg.groove.drums) for (const bass of sg.groove.bass) for (const guitar of sg.groove.guitar) {
          // (Una combinació idèntica a una de recent pesa el doble: si no, alternava entre dues d'oposades.)
          const likeness = recentSame.reduce((t, p, i) => { const m = (p.drums === drums) + (p.bass === bass) + (p.guitar === guitar); return t + [1, .7, .5][i] * (m === 3 ? 6 : m); }, 0);
          combos.push({ drums, bass, guitar, likeness });
        }
        const least = Math.min(...combos.map(c => c.likeness)), best = combos.filter(c => c.likeness <= least + .01);
        const { drums, bass, guitar } = pick(best);
        r(); r(); // abans es feien tres tirades (una per família): la resta de la cançó no canvia
        return { drums, bass, guitar };
      })();
    // (Ska: harmony 3: les progressions de la v2 —acords partits i girs de final de frase— i les del corpus de 50 cançons; vegeu radioambient.js.)
    const settings = { style: sg.style, subgenre: key, ...(sg.style === 'ska' ? { harmony: 3, skaArrangement: 1 } : {}), bpm, tonic, mode, seed: (seed * 2654435761 >>> 0) || 7, bars: 0, swing: sg.swing || 0,
      timbres: { guitar: 'auto', bass: 'auto', drums: 'auto', trumpet: 'auto', trombone: 'auto', vocal: 'auto', ...(sg.timbres || {}) }, groove };
    // La llavor del riff de la cançó, desada explícitament (la mateixa que la de la cançó: sona igual): així cada cançó i
    // cada exportació diuen quin riff fa, i les proves de melodia el poden comparar amb el de les variants.
    settings.riffSeed = settings.seed;
    const band = bandsModule().get(options.bandProfile);
    if (band) {
      settings.bandProfile = options.bandProfile;
      settings.saturation = band.saturation ?? .85;
      [groove.drums, groove.bass, groove.guitar] = band.groove;
      settings.timbres = { ...settings.timbres, drums: band.drums, bass: band.bass, trumpet: band.trumpet || 'auto', trombone: 'auto' };
      if (band.swing !== undefined) settings.swing = band.swing;
    }
    // So de guitarra: alguns subgèneres en tenen diversos (el punk del 77 no ha de sonar sempre igual).
    const fx = sg.fxChoices ? (([type, drive, tone]) => ({ type, drive, tone }))(pick(sg.fxChoices)) : sg.fx;
    if (fx) settings.fx = { guitar: { ...fx }, guitar2: { ...fx }, guitar3: { ...fx } };
    // Punk: la segona rítmica no és un calc de la primera (una mica més o menys de guany i de to),
    // i la solista és una de les guitarres solistes del punk (l'horror punk manté el so Misfits).
    let leadSound = null;
    if (punk && fx && key !== 'horrorpunk') {
      const nudge = (n, d) => Math.max(0, Math.min(100, n + Math.round((r() - .5) * 2 * d)));
      settings.fx.guitar2 = { ...fx, drive: nudge(fx.drive, 12), tone: nudge(fx.tone, 10) };
      const chosenLead = Number.isInteger(options.leadGuitar) ? ((options.leadGuitar % PUNK_LEAD_GUITARS.length) + PUNK_LEAD_GUITARS.length) % PUNK_LEAD_GUITARS.length : null;
      const lead = pick(PUNK_LEAD_GUITARS); // (es tira igualment: la resta de la cançó no canvia)
      const guitar = chosenLead === null ? lead : PUNK_LEAD_GUITARS[chosenLead];
      settings.fx.guitar3 = { type: guitar.fx[0], drive: nudge(guitar.fx[1], 6), tone: nudge(guitar.fx[2], 6) };
      leadSound = guitar.sound;
    }
    // El baix manté el paper melòdic amb marge perquè destaquin la veu i els vents.
    balanceProminentBass(settings);
    // Punk: la veu solista una mica per davant de les guitarres.
    if (punk && vocal) settings.volumes = { ...(settings.volumes || {}), vocal: 2 };
    // Punk instrumental: la guitarra solista porta el tema i ha de quedar per davant de les rítmiques.
    if (punk && !vocal) settings.volumes = { ...(settings.volumes || {}), guitar3: 2 };
    // Hardcore: el baix Growlybass saturava el limitador i enterrava les guitarres (comentaris de la ràdio):
    // baix 10 dB avall (vegeu balanceProminentBass) i guitarres rítmiques 3 dB amunt.
    if (key === 'hardcore') { settings.volumes = { ...settings.volumes, guitar: 3, guitar2: 3 }; }
    if (!punk && vocal) {
      // Ska: el clarinet que fa la melodia de veu és el solista i ha de quedar per davant de la banda.
      settings.volumes = { ...(settings.volumes || {}), vocal: 3 };
    }
    // Ska instrumental: el saxo i el trombó fan el tema i han de quedar per davant de la banda.
    if (!punk && !vocal) settings.volumes = { ...(settings.volumes || {}), sax: 2, trombone: 1 };
    for (const option of ['drumTune', 'humanize', 'cymbals', 'countIn']) if (sg[option] !== undefined) settings[option] = sg[option];
    if (band?.cymbals) settings.cymbals = band.cymbals;
    if (settings.swing === 0) delete settings.swing;

    // ── Estructura de 2 a 4 minuts ────────────────────────────────────
    // Es proven moltes formes (catàleg de plantilles i llargades variables) i es tria la que
    // s'acosta a la durada demanada i s'assembla menys a les estructures de les últimes cançons.
    const target = minutes * 60;
    const form = sheet.length ? { plan: lyricsPlan(engine, sheet, { bpm, target, punk }), penalty: 0 }
      : chooseForm({ key, style: sg.style, bpm, target, r, recent: options.recent || [], vary: options.vary !== false, vocal, preferredForm: band?.form });
    let plan = form.plan;
    // Sense veu, sempre hi ha com a mínim un solo: el pont passa a ser-ho o se n'afegeix un.
    const instrumental = !vocal && !punk, instrumentalPunk = !vocal && punk;
    if ((instrumental || instrumentalPunk) && !plan.some(([type, , role]) => type === 'solo' && !role)) {
      const bridge = plan.findIndex(([type, , role]) => type === 'bridge' && !role);
      if (bridge >= 0) plan = plan.map((entry, i) => i === bridge ? ['solo', ...entry.slice(1)] : entry);
      // Sense pont: s'afegeix un solo de 8 compassos abans de l'última tornada.
      else { const last = plan.map(([type]) => type).lastIndexOf('chorus'); if (last > 0) plan = [...plan.slice(0, last), ['solo', 8], ...plan.slice(last)]; }
    }
    // Tema, solos i represa per a les formacions de jazz i ball. Al dub i al 2-tone preval la seva forma.
    const soloChance = band?.soloForm ?? (band?.form ? 0 : ({ jamaican: .45, skaswing: .65, rocksteady: .12 }[key] ?? .08));
    const skatalites = instrumental && rng((seed ^ 0x7f4a7c15) >>> 0)() < soloChance;
    if (skatalites) plan = skatalitesPlan(bpm, target, rng((seed ^ 0x5851f42d) >>> 0));
    const formPenalty = options.vary === false || sheet.length ? 0 : formPenaltyOf(plan, options.recent || [], key, sg.style);

    const id = `auto-${seed.toString(36)}`, sections = [];
    let at = 0;
    const energy = { intro: 55, verse: 62, prechorus: 76, chorus: 90, bridge: 55, solo: 82, outro: 60 };
    // Corba d'energia: cada estrofa i cada tornada una mica més plenes que l'anterior.
    const seen = {}, roles = new Map();
    plan.forEach(([type, bars, role, words, phraseBars], i) => {
      const n = seen[type] = (seen[type] || 0) + 1, grow = type === 'verse' ? (n - 1) * 6 : type === 'chorus' ? (n - 1) * 3 : 0;
      const sec = { id: `${id}-s${i + 1}`, type, start: at, bars, lyrics: '', energy: Math.min(100, energy[type] + grow + (type === 'chorus' && i > plan.length - 4 ? 6 : 0)) };
      // Pont trencat («breakdown»): bateria i baix a mig temps, pesant. Riff: interludi curt amb el riff de la cançó.
      if (role === 'breakdown') { sec.feel = { drums: .5, bass: .5 }; sec.energy = 80; }
      if (role === 'riff') sec.energy = 85;
      // Dub: bateria i baix sols (la resta de la banda calla), més fluix; blues: 12 compassos amb els acords del blues;
      // tag: la tornada curta que es repeteix abans del final, amb força.
      if (role === 'dub') {
        if (band?.form === 'dub') sec.bassBreak = true;
        sec.mute = ['guitar', 'guitar2', 'guitar3', 'organ', 'piano', 'trumpet', 'trombone', 'sax', 'vocal', 'synthPad', 'synthLead'];
        sec.energy = 50;
      }
      if (role === 'blues') sec.form = 'blues';
      if (role === 'tag') { sec.energy = 96; sec.tag = true; }
      if (role && role !== 'blues') roles.set(sec, role);
      if (words) sec.lyrics = words;
      if (phraseBars) sec.phraseBars = phraseBars;
      sections.push(sec);
      at += bars;
    });
    settings.bars = at;
    // Lletra automàtica (de moment en anglès): es posa a les seccions que es cantaran i la
    // melodia de veu la segueix (síl·labes, tòniques als temps forts i tornades iguals).
    if (!sheet.length && vocal && ['en', 'ca'].includes(options.autoLyrics)) {
      const writer = lyricsModule?.();
      if (writer) {
        const singer = sec => !roles.get(sec) && (['verse', 'prechorus', 'chorus'].includes(sec.type) || key === 'horrorpunk' && sec.type === 'bridge');
        const written = writer.writeLyrics({ subgenre: key, style: sg.style, seed: (seed ^ 0x5bd1e995) >>> 0, sections, sung: type => true, lang: options.autoLyrics, avoid: options.avoidTitles || [] });
        written.sections.forEach((entry, i) => {
          const sec = sections[i];
          if (!singer(sec) || !entry.text) return;
          sec.lyrics = entry.text;
          if (entry.phraseBars === 4) sec.phraseBars = 4;
        });
        settings.lang = options.autoLyrics;
      }
    }
    // (L'última tornada de debò: no el tag, la tornada curta que la repeteix abans del final.)
    const of = type => sections.filter(s => s.type === type), lastChorus = of('chorus').filter(s => !s.tag).at(-1);
    if (skatalites) {
      // Solos sobre una base diferent: un altre ritme de bateria i una altra línia de baix (els acords
      // ja són els propis del solo). Els vents entren al tema just abans del temps, amb el redoble.
      const kinds = engine.SONG_GROOVES[sg.style];
      for (const sec of of('solo')) sec.groove = { drums: (groove.drums + 1) % kinds.drums.length, bass: (groove.bass + 1) % kinds.bass.length };
      sections.forEach((sec, i) => {
        const next = sections[i + 1];
        if ((!band || band.chorus) && next?.type === 'verse' && (sec.type === 'intro' || sec.type === 'solo')) sec.pickup = true;
      });
    }
    // ── Moviments propis del subgènere (tempo, to, ritme) ─────────────
    const tempo = (sec, factor) => { if (sec) sec.bpm = Math.max(40, Math.min(240, (factor < 1 ? Math.ceil : Math.floor)(bpm * factor))); };
    // Canvis de tempo suaus (els salts grans sonaven bruscos): com a molt un 7 %. Per sonar
    // «més lent» sense canviar de tempo, la bateria i el baix van a mig temps.
    if (key === 'jamaican') { tempo(of('intro')[0], .94); }
    // Rocksteady: estrofes amb cops d'aro en lloc de charles (sense platets); horror punk: intro de toms sense platets.
    // Piano de la base: cada secció toca el seu patró (0 contratemps, 1 «bounce», 2 boogie, 3 llargs, 4 corxeres).
    const pianoBy = { nutty: { intro: 0, verse: 1, prechorus: 4, chorus: 4, bridge: 3, solo: 2, outro: 1 },
      skaswing: { intro: 2, verse: 2, prechorus: 0, chorus: 2, bridge: 3, solo: 2, outro: 2 }, bossreggae: { bridge: 3 } }[key];
    if (pianoBy) for (const s of sections) if (pianoBy[s.type] !== undefined) s.patterns = { ...(s.patterns || {}), piano: pianoBy[s.type] };
    // Early reggae: l'orgue fa el «bubble» tota la cançó i el final es relaxa.
    if (key === 'bossreggae') { sections.forEach(s => { s.patterns = { ...(s.patterns || {}), organ: s.type === 'bridge' ? 2 : 1 }; }); tempo(of('outro')[0], .95); }
    // Nutty: de vegades l'última tornada puja un to, com al 2-tone.
    if (key === 'nutty' && r() < .5) sections.filter(s => s.start >= lastChorus.start).forEach(s => { s.transpose = 2; });
    if (key === 'rocksteady') { tempo(of('bridge')[0], .93); tempo(of('outro')[0], .95); of('verse').forEach(s => { s.cymbals = 'rim'; }); }
    if (key === 'horrorpunk' && of('intro')[0]) of('intro')[0].cymbals = 'none';
    // Un altre ritme de bateria a la segona estrofa (de vegades), com fa «Dona-li varietat».
    const drumCount = engine.SONG_GROOVES[sg.style].drums.length;
    if (of('verse').length > 1 && key !== 'hardcore' && r() < .5) of('verse')[1].groove = { drums: (groove.drums + 1 + Math.floor(r() * (drumCount - 1))) % drumCount };
    // Ska: les estrofes i tornades que es repeteixen no sonen calcades: la guitarra i, de vegades,
    // el baix hi fan un altre patró (dels del subgènere). Atzar propi: la resta no canvia.
    if (!punk) {
      const variety = rng((seed ^ 0x045d9f3b) >>> 0);
      const other = (list, now) => { const rest = list.filter(x => x !== now); return rest.length ? rest[Math.floor(variety() * rest.length)] : now; };
      for (const type of ['verse', 'chorus']) of(type).forEach((sec, n) => {
        if (n === 0) return;
        const next = { ...(sec.groove || {}) };
        if (variety() < .7) next.guitar = other(sg.groove.guitar, groove.guitar);
        if (variety() < .5) next.bass = other(sg.groove.bass, groove.bass);
        for (const family of ['guitar', 'bass']) if (next[family] === groove[family]) delete next[family];
        if (Object.keys(next).length) sec.groove = next;
      });
    }
    if (key === 'jamaican') of('bridge').forEach(s => { s.cymbals = 'hats'; });
    // Ska: de vegades el pont (o el solo) se'n va a la tonalitat del IV grau i torna a la tornada,
    // com als instrumentals jamaicans. (El ska-punk ja té el seu canvi de to a l'última tornada.)
    if (!punk && key !== 'skapunk' && rng((seed ^ 0x2545f491) >>> 0)() < .5) {
      const away = of('bridge')[0] || of('solo')[0];
      if (away && away !== lastChorus && !away.transpose && away.start < (lastChorus?.start ?? Infinity)) away.transpose = 5;
    }
    if (key === 'twotone' || key === 'punk77') sections.filter(s => s.start >= lastChorus.start).forEach(s => { s.transpose = 2; });
    if (key === 'skapunk') { const b = of('bridge')[0] || of('solo')[0]; if (b) b.feel = { drums: .5 }; tempo(lastChorus, 1.04); sections.filter(s => s.start >= lastChorus.start).forEach(s => { s.transpose = 1; }); }
    // Skate punk: tornades a doble temps i pont a mig temps; street punk: de vegades l'última tornada puja un to.
    if (key === 'skatepunk') { of('chorus').forEach(s => { s.groove = { drums: 3 }; }); const b = of('bridge')[0]; if (b) b.feel = { drums: .5, bass: .5 }; }
    if (key === 'oi' && r() < .4) sections.filter(s => s.start >= lastChorus.start).forEach(s => { s.transpose = 2; });
    // Garage: l'orgue de combo fa blanques a l'estrofa i s'obre a la tornada; post-punk: ponts a mig temps.
    if (key === 'garage') sections.forEach(s => { s.patterns = { ...(s.patterns || {}), organ: s.type === 'chorus' ? 4 : s.type === 'verse' ? 3 : 2 }; });
    if (key === 'postpunk') { const b = of('bridge')[0]; if (b) b.feel = { drums: .5 }; of('intro').forEach(s => { s.cymbals = 'hats'; }); }
    // Hardcore: d-beat a les estrofes i «skank beat» (2-step) a les tornades.
    if (key === 'hardcore') { of('verse').forEach(s => { s.groove = { ...(s.groove || {}), drums: 6 }; }); of('chorus').forEach(s => { s.groove = { drums: 3 }; }); const b = of('bridge')[0]; if (b) b.feel = { drums: .5, bass: .5 }; }
    // Skate punk: «skank beat» a les estrofes. Post-punk: estrofes tribals amb timbals; horror punk: intro tribal.
    if (key === 'skatepunk') of('verse').forEach(s => { s.groove = { ...(s.groove || {}), drums: 3 }; });
    if (key === 'postpunk') of('verse').forEach(s => { s.groove = { ...(s.groove || {}), drums: 7 }; });
    if (key === 'horrorpunk' && of('intro')[0]) of('intro')[0].groove = { ...(of('intro')[0].groove || {}), drums: 7 };
    if (key === 'poppunk') { of('prechorus').forEach(s => tempo(s, 1.04)); const b = of('bridge')[0]; if (b) b.feel = { drums: .5 }; sections.filter(s => s.start >= lastChorus.start).forEach(s => { s.transpose = 2; }); }
    // Punk californià (East Bay): el baix fa riff a l'estrofa i al pont, pont a mig temps, de vegades
    // tornades a doble temps i, de vegades, l'última tornada un to amunt.
    if (key === 'eastbay') {
      for (const sec of sections) if (['verse', 'bridge'].includes(sec.type)) sec.groove = { ...(sec.groove || {}), bass: 3 };
      if (r() < .35) of('chorus').forEach(s => { s.groove = { ...(s.groove || {}), drums: 3 }; });
      const b = of('bridge')[0]; if (b) b.feel = { drums: .5 };
      if (r() < .35) sections.filter(s => s.start >= lastChorus.start).forEach(s => { s.transpose = 2; });
    }
    if (key === 'horrorpunk') { if (of('intro')[0]) of('intro')[0].feel = { drums: .5, bass: .5 }; const b = of('bridge')[0]; if (b) b.feel = { drums: .5 }; }
    // Harmonia punk (atzar propi, per no canviar la resta de la cançó):
    //  · pujada de to a l'última tornada també als subgèneres que no en tenien;
    //  · pedal de tònica a les estrofes (el baix fix i els acords per sobre) al punk més melòdic.
    if (punk) {
      const harmonyDice = rng((seed ^ 0x6c8e9cf5) >>> 0);
      const lift = { skatepunk: [.4, 2], garage: [.3, 1], hardcore: [.25, 1], postpunk: [.25, 2], horrorpunk: [.3, 2] }[key];
      if (lift && lastChorus && harmonyDice() < lift[0] && !sections.some(s => s.transpose)) sections.filter(s => s.start >= lastChorus.start).forEach(s => { s.transpose = lift[1]; });
      const pedalChance = { punk77: .4, oi: .35, poppunk: .5, eastbay: .45, skatepunk: .3, garage: .3 }[key] ?? 0;
      if (harmonyDice() < pedalChance) of('verse').forEach(s => { s.pedal = true; });
    }
    // Punk: de vegades una segona bateria a contratemps a partir de la segona tornada.
    if (['punk77', 'hardcore', 'horrorpunk'].includes(key) && r() < .55) of('chorus').slice(1).forEach(s => { s.offbeat = true; });
    if (key === 'punk77' || key === 'skapunk') for (const sec of sections) {
      if (['verse', 'bridge'].includes(sec.type)) sec.groove = { ...(sec.groove || {}), bass: 3 };
    }
    const harmony = {};
    for (const type of new Set(sections.map(s => s.type))) harmony[type] = 1 + Math.floor(r() * 5);

    // ── Arranjament: el riff identifica la cançó; els vents responen a la veu ──
    const register = key === 'rocksteady' || key === 'horrorpunk' || key === 'postpunk' ? -1 : key === 'poppunk' ? 1 : 0;
    const base = band ? sg.base.filter(name => !['organ', 'piano'].includes(name)) : sg.base, layersOf = [];
    // Subgèneres lents: vents més escassos, excepte el duet inicial.
    const mellow = key === 'rocksteady' || key === 'bossreggae';
    // Punk: nombre de guitarres triat (1, 2 o 3); les que no hi són no s'afegeixen enlloc.
    if (punk) settings.guitars = [1, 2, 3].includes(Number(options.guitars)) ? Number(options.guitars) : 3;
    // Sense veu cal una guitarra solista que faci el tema: com a mínim dues guitarres.
    if (punk && !vocal && settings.guitars === 1) settings.guitars = 2;
    const excluded = excludedBy({ settings });
    const add = (sec, instrument, extra = {}) => {
      // Cada instrument, una sola vegada per secció (la primera capa és la que mana). Un tram (offset i length)
      // que continua el mateix paper just on acaba l'anterior l'allarga.
      const same = layersOf.find(layer => layer.sec === sec && layer.instrument === instrument);
      if (same) {
        if (extra.offset !== undefined && same.line === extra.line && (same.offset ?? 0) + (same.length ?? sec.bars) === extra.offset) same.length = (same.length ?? sec.bars) + (extra.length ?? sec.bars - extra.offset);
        return;
      }
      if (!base.includes(instrument) && !excluded.has(instrument)) layersOf.push({ sec, instrument, ...extra });
    };
    let verses = 0;
    // Ska instrumental: el protagonisme es reparteix per blocs (vegeu planInstrumentalSka) i cada bloc es
    // realitza amb els instruments, les línies i l'acompanyament que li toquen. (Atzar propi: amb veu, res no canvia.)
    const leadPlan = instrumental ? planInstrumentalSka({ sections, key, base, r: rng((seed ^ 0x51ed270b) >>> 0), roles, lastChorus }) : [];
    const instrumentalSka = () => {
      const play = rng((seed ^ 0x2f8a1c3d) >>> 0), pickOf = list => list[Math.floor(play() * list.length)];
      const textures = ['harmony', 'unison', 'counter'].sort(() => play() - .5);
      let sections3 = 0, firstLead = true;
      const themeCount = {}, themeShift = Math.floor(play() * 3);
      const volume = (sec, name, db) => { sec.volumes = { ...(sec.volumes || {}), [name]: Math.max(sec.volumes?.[name] ?? 0, db) }; };
      // Línia d'un instrument de la base (orgue, piano o baix) per a tota la secció.
      const baseLine = (sec, name, mode) => { sec.lines = { ...(sec.lines || {}), [name]: mode }; };
      for (const unit of leadPlan) {
        const { sec, kind, offset, bars, role } = unit, span = { offset, length: bars };
        sec.leads = [...(sec.leads || []), [offset, bars, role]];
        if (role === 'rhythm') continue;
        const mode = kind === 'solo' ? 'lead' : kind === 'theme' ? 'theme' : 'riff';
        if (mode === 'theme') {
          const n = themeCount[sec.type] = (themeCount[sec.type] ?? -1) + 1;
          if (n > 0 && sec.themeVariant === undefined) sec.themeVariant = 1 + (n - 1 + themeShift) % 3;
        }
        const winds = ['trumpet', 'sax', 'trombone'];
        // Diàleg: un vent que no porta la melodia respon amb frases breus als seus silencis.
        const answer = (leader, chance) => {
          if (mode === 'riff' || play() >= chance) return;
          const who = pickOf(winds.filter(name => name !== leader && !(firstLead && name === 'trumpet')));
          if (who) add(sec, who, { line: 'answer', ...span });
        };
        if (role === 'section') {
          // Secció de vents: a l'uníson, harmonitzada a veus o amb contrapunt (el trombó). Al primer bloc, sense trompeta.
          const texture = sec === lastChorus || kind === 'riff' || kind === 'outro' ? 'harmony' : textures[sections3++ % textures.length];
          const players = firstLead ? ['sax', 'trombone'] : texture === 'unison' && play() < .5 ? pickOf([['trumpet', 'sax'], ['sax', 'trombone']]) : winds;
          if (texture === 'counter' && mode !== 'riff') {
            const top = firstLead ? 'sax' : pickOf(['trumpet', 'sax']);
            add(sec, top, { line: mode, ...span }); add(sec, 'trombone', { line: 'counter', ...span });
          } else {
            for (const name of players) add(sec, name, { line: mode, ...span });
            if (mode === 'theme') sec.texture = texture === 'unison' ? 'unison' : 'harmony';
          }
        } else if (winds.includes(role)) {
          add(sec, role, { line: mode, ...span });
          answer(role, kind === 'theme' ? .5 : 0);
        } else if (role === 'keys') {
          const name = unit.keys;
          if (base.includes(name)) baseLine(sec, name, mode); else add(sec, name, { line: mode, ...span });
          volume(sec, name, 3);
          // L'orgue deixa el «bubble» per fer la melodia: el contratemps el mantenen la guitarra i, si no hi és, el piano.
          if (name === 'organ' && !base.includes('piano') && play() < .6) add(sec, 'piano', { revision: 1, ...span });
          if (name === 'piano' && !base.includes('organ')) add(sec, 'organ', { revision: 2, ...span });
          answer(null, .75);
        } else if (role === 'guitar') {
          add(sec, 'guitar3', { line: mode, ...span });
          volume(sec, 'guitar3', 3);
          // (Si a l'altra meitat de la secció l'orgue fa la melodia, aquí no fa el «bubble»: la primera capa de cada
          // instrument mana a tota la secció, i la melodia es perdria.)
          const organLeads = leadPlan.some(u => u.sec === sec && u.role === 'keys' && u.keys === 'organ');
          if (!base.includes('organ') && !organLeads && play() < .5) add(sec, 'organ', { revision: 2, ...span });
          answer(null, .6);
        } else if (role === 'bass') {
          baseLine(sec, 'bass', mode);
          volume(sec, 'bass', 6);
          // El baix canta i l'orgue (si hi és) li respon; si no, un vent.
          if (base.includes('organ') && play() < .6) baseLine(sec, 'organ', 'answer'); else answer(null, .5);
        }
        firstLead = false;
      }
    };
    // Punk instrumental (a l'estil del surf punk i dels instrumentals de garatge): la guitarra solista
    // toca un tema a l'estrofa i un altre a la tornada, amb el riff a la intro, la pretornada i el final;
    // els solos són seus i, si la guitarra 2 hi és, la doblen les rítmiques a la tornada final.
    const instrumentalPunkSection = sec => {
      if (sec.type === 'intro') { add(sec, 'guitar3', { line: 'riff' }); if (key === 'horrorpunk') add(sec, 'organ', { revision: 3 }); }
      if (sec.type === 'verse') {
        verses++;
        add(sec, 'guitar3', { line: 'lead' });
        if (key === 'horrorpunk' || key === 'hardcore' || verses > 1) add(sec, 'guitar2', { revision: 2 });
      }
      if (sec.type === 'prechorus') { add(sec, 'guitar2', { revision: 2 }); add(sec, 'guitar3', { line: 'riff' }); }
      if (sec.type === 'chorus') { add(sec, 'guitar2', { revision: 2 }); add(sec, 'guitar3', { line: 'lead' }); if (key === 'horrorpunk' || key === 'garage') add(sec, 'organ', { revision: key === 'garage' ? 4 : 3 }); }
      if (sec.type === 'solo') { add(sec, 'guitar3', { line: 'lead' }); add(sec, 'guitar2', { revision: 2 }); if (key === 'garage') add(sec, 'organ', { revision: 2 }); }
      if (sec.type === 'bridge') {
        // Pont: la solista respon i les rítmiques canvien de so.
        add(sec, 'guitar3', { line: 'answer' });
        if (key === 'hardcore') add(sec, 'guitar2', { fx: { type: 'metal', drive: 80, tone: 50 } });
        if (key === 'horrorpunk') add(sec, 'organ', { revision: 3 });
        if (key === 'poppunk') add(sec, 'guitar2', { revision: 3, fx: { type: 'none', drive: 50, tone: 50 } });
      }
      if (sec.type === 'outro') { add(sec, 'guitar3', { line: 'riff' }); add(sec, 'guitar2', { revision: 2 }); }
    };
    const bassMotif = instrumental && band && sections[0]?.type === 'intro' && sections[0].bars >= 4
      && of('verse').some(sec => sec.bars >= 4) && of('chorus').length > 0
      && rng((seed ^ 0x92db6147) >>> 0)() < (band.bassIntro ?? 0);
    if (band) {
      arrangeSkaBand({ band, sections, leadPlan, roles, lastChorus, add, sheet, vocal, bassMotif });
    } else if (instrumental) instrumentalSka();
    for (const sec of sections) {
      if (band || instrumental) break;
      // Amb lletra, canten les seccions que en tenen; sense, les estrofes, pretornades i tornades.
      const sing = sheet.length ? !!sec.lyrics : vocal && ['verse', 'prechorus', 'chorus'].includes(sec.type) || vocal && key === 'horrorpunk' && sec.type === 'bridge';
      const role = roles.get(sec);
      if (role === 'riff') {
        if (punk) { add(sec, 'guitar3', { line: 'riff' }); add(sec, 'guitar2', { revision: 2 }); }
        else { add(sec, 'trumpet', { line: 'riff' }); add(sec, 'trombone', { line: 'riff' }); if (!mellow) add(sec, 'sax', { line: 'riff' }); }
        continue;
      }
      if (role === 'breakdown' && punk) {
        add(sec, 'guitar2', { revision: 2 });
        // Sense veu, la solista fa un solo damunt del pont trencat a mig temps.
        if (instrumentalPunk) add(sec, 'guitar3', { line: 'lead' });
        continue;
      }
      if (sing) add(sec, 'vocal', register ? { register } : {});
      if (instrumentalPunk) instrumentalPunkSection(sec);
      else if (!punk) {
        if (sec.type === 'intro' || sec.type === 'outro') { add(sec, 'trumpet', { line: 'riff' }); add(sec, 'trombone', { line: 'riff' }); if (!mellow || sec.type === 'intro') add(sec, 'sax', { line: 'riff' }); }
        // Nutty: el piano ja omple l'estrofa i hi respon el saxo; l'orgue entra a la tornada.
        // Els vents responen com a secció (no la trompeta sola): trompeta i trombó junts, i el saxo
        // s'hi suma excepte als subgèneres lents; a l'última tornada, sempre tots tres.
        const section = (sec, line, full) => { add(sec, 'trumpet', { line }); add(sec, 'trombone', { line }); if (full) add(sec, 'sax', { line }); };
        if (sec.type === 'verse') {
          verses++; if (key !== 'nutty') add(sec, 'organ', { revision: 2 });
          if (verses > 1) { if (key === 'nutty') add(sec, 'sax', { line: 'answer' }); section(sec, 'answer', !mellow); }
        }
        if (sec.type === 'prechorus') { add(sec, 'trombone', { line: 'answer' }); add(sec, 'sax', { line: 'answer' }); }
        if (sec.type === 'chorus') {
          section(sec, sing ? 'answer' : 'riff', !mellow || sec === lastChorus);
          // L'última tornada, més plena: també l'orgue.
          if (key === 'nutty' || sec === lastChorus) add(sec, 'organ', { revision: 1 });
          if (key === 'skapunk') add(sec, 'guitar2', { fx: { type: 'distortion', drive: 65, tone: 55 }, revision: 2 });
        }
        if (sec.type === 'solo') {
          const soloist = r() < .5 ? 'trumpet' : 'sax';
          add(sec, key === 'twotone' ? 'trumpet' : soloist);
        }
        if (sec.type === 'bridge') { if (key === 'rocksteady') add(sec, 'synthPad', { revision: 1 }); else add(sec, 'trombone'); if (key === 'skapunk') add(sec, 'guitar3', { revision: 4, fx: { type: 'crunch', drive: 40, tone: 50 } }); }
      } else {
        // La solista no sempre obre la cançó: sovint la intro és de les rítmiques, el baix i la bateria.
        if (sec.type === 'intro') { if (r() < (LEAD_INTRO[key] ?? .55)) add(sec, 'guitar3', { line: 'riff' }); if (key === 'horrorpunk') add(sec, 'organ', { revision: 3 }); }
        if (sec.type === 'verse') {
          verses++;
          // Reservem la segona rítmica per a la tornada; els estils més densos la mantenen.
          // Pop-punk i post-punk: estrofes més buides, amb arpegis nets en lloc de la segona rítmica.
          const airy = key === 'poppunk' || key === 'postpunk';
          if (key === 'horrorpunk' || key === 'hardcore') add(sec, 'guitar2', { revision: 2 });
          if (airy) add(sec, 'guitar3', { revision: key === 'postpunk' ? 3 : 1, fx: { type: 'none', drive: 50, tone: 50 } }); else if (verses > 1) add(sec, 'guitar3', { line: 'answer' });
        }
        if (sec.type === 'prechorus') add(sec, 'guitar2', { revision: 2 });
        if (sec.type === 'chorus') { add(sec, 'guitar2', { revision: 2 }); if (key !== 'hardcore') add(sec, 'guitar3', { line: sing ? 'answer' : 'riff' }); }
        if (sec.type === 'bridge') {
          if (key === 'hardcore') add(sec, 'guitar2', { fx: { type: 'metal', drive: 80, tone: 50 } });
          if (key === 'horrorpunk') add(sec, 'organ', { revision: 3 });
          if (key === 'poppunk') add(sec, 'guitar3', { revision: 3, fx: { type: 'none', drive: 50, tone: 50 } });
          if (key === 'eastbay') add(sec, 'guitar3', { line: 'answer' });
        }
        if (sec.type === 'outro') { add(sec, 'guitar3', { line: 'riff' }); add(sec, 'guitar2', { revision: 2 }); }
      }
    }
    // També les formes que comencen directament per estrofa o tornada obren amb el duet.
    if (!band && !punk && !instrumental) for (const instrument of SKA_OPENING_WINDS) {
      if (!layersOf.some(layer => layer.sec === sections[0] && layer.instrument === instrument)) add(sections[0], instrument, { line: 'riff' });
    }
    // ── Millor versió de cada línia pròpia (la mateixa per a seccions iguals) ──
    const partFor = (sec, layers, extra, h = harmony[sec.type] || 1) => {
      const part = { type: sec.type, bars: sec.bars, energy: sec.energy ?? TYPES[sec.type].energy, revision: h,
        groove: { ...groove, ...(sec.groove || {}) }, instruments: [...base, ...Object.keys(layers)], layers };
      if (['intro', 'verse', 'chorus'].includes(sec.type)) part.variantIndex = (h - 1) % 5;
      for (const field of ['bpm', 'transpose', 'feel']) if (sec[field] !== undefined) part[field] = sec[field];
      if (extra?.register) part.register = extra.register;
      // La melodia de veu segueix la lletra de la secció (síl·labes, tòniques i versos repetits).
      if (layers.vocal !== undefined && sec.lyrics) { const info = engine.analyzeLyrics(sec.lyrics, settings.lang); if (info.syllables.length) Object.assign(part, info); }
      if (sec.phraseBars) part.phraseBars = sec.phraseBars;
      // Ska instrumental: línies dels instruments de la base, textura dels vents i variació del tema.
      if (sec.lines) part.lineModes = { ...sec.lines };
      if (sec.texture) part.texture = sec.texture;
      if (sec.themeVariant) part.themeVariant = sec.themeVariant;
      return part;
    };
    // ── Harmonia: es proven diverses combinacions i es queda la que dona més forma a la cançó ──
    const kinds = Object.keys(harmony);
    // (Harmonia v3: a més de la versió, es prova quina progressió de la paleta fa cada tipus de secció —settings.picks—;
    // la paleta inclou les del corpus, i les progressions que han sonat a les últimes cançons resten molts punts.)
    const corpusHarmony = settings.harmony === 3, paletteSize = type => engine.paletteFor(key, mode, type, 3)?.length || 1;
    const cycleOf = list => list?.slice(0, 4).join(' ');
    const recentChords = (options.recentPrints || []).filter(p => p && p.key?.endsWith(`:${mode}`)).slice(0, 8);
    let bestHarmony = { ...harmony }, bestPicks = null, bestForm = -Infinity;
    for (let c = 0; c < (corpusHarmony ? 24 : 8); c++) {
      const trial = c === 0 || corpusHarmony ? { ...harmony } : Object.fromEntries(kinds.map(type => [type, 1 + Math.floor(r() * 5)]));
      const picks = corpusHarmony ? Object.fromEntries(kinds.map(type => [type, Math.floor(r() * paletteSize(type))])) : null;
      const trialSettings = picks ? { ...settings, picks } : settings;
      const chordsOf = type => {
        const sec = of(type)[0];
        return sec ? engine.composeSongPart(trialSettings, { ...partFor(sec, {}, null, trial[type]), instruments: [] }).chords.map(ch => ch.symbol || ch.pcs.join('-')) : null;
      };
      // Les progressions de les últimes cançons del subgènere resten punts (si la tonalitat de mode coincideix).
      const reused = recentSame.filter(p => p.key?.endsWith(`:${mode}`));
      let form = harmonyScore(chordsOf);
      if (corpusHarmony) {
        // (Els acords de veritat, en graus: una estrofa o una tornada que ja ha sonat en una de les últimes cançons, de
        // qualsevol subgènere, gairebé no pot guanyar.)
        const verse = cycleOf(chordsOf('verse')), chorus = cycleOf(chordsOf('chorus'));
        form -= recentChords.reduce((t, p, i) => t + .9 ** i * ((chorus && [p.chorusChords, p.verseChords].includes(chorus) ? 2.5 : 0)
          + (verse && [p.chorusChords, p.verseChords].includes(verse) ? 1.8 : 0)), 0);
      } else form -= (reused.some(p => p.chorus === trial.chorus) ? 1.2 : 0) + (reused.some(p => p.verse === trial.verse) ? .7 : 0);
      if (form > bestForm) { bestForm = form; bestHarmony = trial; bestPicks = picks; }
    }
    Object.assign(harmony, bestHarmony);
    if (bestPicks) settings.picks = bestPicks;

    // ── Millor versió de cada línia pròpia (la mateixa per a seccions iguals) ──
    // Cada candidata es puntua dins de la seva secció: amb els acords i amb les
    // línies que ja hi sonen (riffs i línies triades abans), per evitar xocs.
    // La veu de la tornada, a més, ha de quedar per sobre de la de l'estrofa.
    const chosen = new Map(), clips = [], revisions = [], voiceMean = {};
    let quality = 0, judged = 0;
    // Ska: les estrofes a partir de la segona i l'última tornada no repeteixen calcades les línies
    // dels vents: en fan una variant (una altra versió, mai la mateixa que la primera).
    // La veu no canvia: la tornada s'ha de poder cantar igual.
    const choruses = sections.filter(s => s.type === 'chorus'), finalChorus = choruses.length > 1 ? choruses.at(-1) : null;
    const variantOf = layer => {
      if (punk || layer.instrument === 'vocal') return '';
      if (layer.sec.type === 'verse' && sections.some(s => s.type === 'verse' && s.start < layer.sec.start)) return ':b';
      if (layer.sec === finalChorus) return ':last';
      return '';
    };
    // Les respostes dels vents (fragments del riff) també canvien: una variant per a les estrofes
    // següents i una altra per a l'última tornada (mirall, seqüència amunt o avall; vegeu answerLine).
    const answerRandom = rng((seed ^ 0x68e31da4) >>> 0), answerVariant = {};
    for (const layer of layersOf) if (layer.line === 'answer' && layer.revision === undefined) {
      const variant = variantOf(layer);
      if (variant) layer.revision = answerVariant[variant] ??= 2 + Math.floor(answerRandom() * 3);
    }
    layersOf.forEach((layer, i) => {
      let revision = layer.revision;
      if (revision === undefined && (MELODIC.includes(layer.instrument) && !layer.line || layer.line === 'lead')) {
        const plain = `${layer.instrument}:${layer.sec.type}`, variant = variantOf(layer), memo = plain + variant;
        const avoid = variant ? chosen.get(plain) : undefined;
        if (chosen.has(memo)) revision = chosen.get(memo);
        else {
          const company = layersOf.map((o, j) => [o, j]).filter(([o, j]) => o.sec === layer.sec && o.instrument !== layer.instrument
            && (MELODIC.includes(o.instrument) || o.line) && (o.line === 'riff' || j < i));
          const layers = Object.fromEntries(company.map(([o, j]) => [o.instrument, revisions[j] || 1]));
          const lineModes = Object.fromEntries(company.filter(([o]) => o.line).map(([o]) => [o.instrument, o.line]));
          if (layer.line === 'lead') lineModes[layer.instrument] = 'lead';
          let best = -Infinity, bestLine = null;
          for (let rev = 1; rev <= 30; rev++) {
            if (rev === avoid) continue;
            const part = partFor(layer.sec, { ...layers, [layer.instrument]: rev }, layer);
            if (Object.keys(lineModes).length) part.lineModes = { ...(part.lineModes || {}), ...lineModes };
            const spec = engine.composeSongPart(settings, part), line = spec.lines[layer.instrument];
            const others = Object.entries(spec.lines).filter(([name]) => name !== layer.instrument).map(([, l]) => l);
            let score = lineScore(line, { chords: spec.chords, others });
            if (layer.instrument === 'vocal' && layer.sec.type === 'chorus' && voiceMean.verse !== undefined) score += mean(line) >= voiceMean.verse + 2 ? 1.5 : -1.5;
            if (score > best) { best = score; revision = rev; bestLine = line; }
          }
          chosen.set(memo, revision); quality += best; judged++;
          if (layer.instrument === 'vocal' && bestLine) voiceMean[layer.sec.type] = mean(bestLine);
        }
      }
      revisions[i] = revision;
      const clip = { id: `${id}-c${i + 1}`, instrument: layer.instrument, start: layer.sec.start + (layer.offset || 0), bars: layer.length ?? layer.sec.bars, revision: revision || 1, generated: true };
      for (const field of ['line', 'fx', 'register', 'feel']) if (layer[field] !== undefined) clip[field] = layer[field];
      clips.push(clip);
    });
    const words = TITLES[key === 'horrorpunk' ? 'horror' : punk ? 'punk' : 'ska'];
    // Amb lletra, el títol és el primer vers de la tornada (o de la cançó).
    const hook = (sections.find(s => s.type === 'chorus' && s.lyrics) || sections.find(s => s.lyrics))?.lyrics.split('\n')[0].replace(/[.,;:!?¡¿«»"]+$/g, '').trim();
    // Sense lletra, el títol es tria evitant els de les últimes cançons.
    const taken = new Set((options.avoidTitles || []).map(t => String(t).toLowerCase()));
    let title = hook ? (hook[0].toUpperCase() + hook.slice(1)).slice(0, 60) : `${pick(words[0])} ${pick(words[1])}`;
    for (let tries = 0; !hook && taken.has(title.toLowerCase()) && tries < 40; tries++) title = `${pick(words[0])} ${pick(words[1])}`;
    const song = { version: 3, title, settings, base: { instruments: base.slice(), revision: 1 + Math.floor(r() * 50), generated: true }, harmony, sections, clips };
    // Si alguna secció s'alenteix, s'hi afegeix un instrument que sosté el so.
    if (!band) reinforceSlowdowns(song);
    // ── Inici, final i silencis: una manera diferent a cada cançó ──
    const revisionsOf = Object.fromEntries(MELODIC.map(name => [name, chosen.get(`${name}:intro`) || chosen.get(`${name}:verse`) || chosen.get(`${name}:chorus`) || 1]));
    // Recursos especials: només els que aporten més en aquesta cançó (vegeu planHighlights).
    const highlights = planHighlights(song, key, r, { vocal });
    if (highlights.stop && !highlights.stop.bassBreak) highlights.stop.ending = 'stop';
    // Punk: de vegades la intro comença amb el baix sol (a l'estil Rancid o Ramones) i la banda entra
    // a la meitat. Es decideix abans de l'inici de la cançó, que llavors és amb tota la banda.
    const firstSection = [...sections].sort((a, b) => a.start - b.start)[0];
    const bassIntro = punk && firstSection?.type === 'intro' && firstSection.bars >= 4
      && rng((seed ^ 0x2c1b3c6d) >>> 0)() < ({ eastbay: .5, punk77: .4, poppunk: .3, oi: .3, skatepunk: .25, garage: .3, hardcore: .15 }[key] ?? 0);
    if (bassIntro) highlights.opening = 'band';
    if (bassMotif) highlights.opening = 'bass';
    designEdges(engine, song, { seed: Math.floor(r() * 4294967295) + 1, vocal, revisions: revisionsOf, opening: highlights.opening, closing: highlights.closing, middle: highlights.middle });
    // Corba d'intensitat (ska i punk): abans de l'última tornada, una baixada (només baix i bateria,
    // i la veu si n'hi ha) als últims compassos de la secció anterior; l'última tornada, més plena.
    const droppedBefore = new Set();
    if (lastChorus) {
      const drop = rng((seed ^ 0x0bf58476) >>> 0), ordered = [...sections].sort((a, b) => a.start - b.start), index = ordered.indexOf(lastChorus);
      const before = ordered[index - 1];
      if (before?.bassBreak) droppedBefore.add(before);
      if (before && !before.bassBreak && index > 1 && before.bars >= 4 && !before.ending && !before.stopTime && drop() < .75) {
        const bars = Math.min(4, Math.floor(before.bars / 2)), from = before.bars - bars;
        const inside = c => c.start < before.start + before.bars && before.start < c.start + c.bars;
        const playing = new Set([...song.base.instruments, ...song.clips.filter(inside).map(c => c.instrument)]);
        before.exit = { ...(before.exit || {}) };
        for (const name of playing) if (!['drums', 'electronicDrums', 'bass', 'synthBass', 'vocal'].includes(name)) before.exit[name] = Math.min(before.exit[name] ?? before.bars, from);
        // Punk: l'últim compàs, el baix sol (la bateria també calla) abans que entri tota la banda.
        if (punk) before.bassBreak = true;
        droppedBefore.add(before);
      }
      // Intro amb el baix sol (vegeu més amunt).
      const intro = ordered[0];
      if (bassIntro && !intro.mute && !intro.entrance) intro.bassSolo = intro.bars >= 8 ? 4 : 2;
      lastChorus.energy = Math.min(100, (lastChorus.energy ?? 90) + 8);
      // Les tornades anteriors queden per sota: l'última ha de ser la més plena.
      for (const sec of of('chorus')) if (sec !== lastChorus) sec.energy = Math.min(sec.energy ?? 90, lastChorus.energy - 4);
    }
    // Cançons instrumentals: el tema no ha de sonar tota l'estona (quedava saturat). Els vents de
    // l'ska i la guitarra solista del punk ocupen entre el 75 i el 90 % dels compassos: callen uns
    // compassos a l'inici de les estrofes (només la base, com un «riddim»), a la primera meitat del
    // pont, etc. Es calcula amb la cançó ja acabada (inici i final inclosos, que també poden fer
    // callar el tema). Atzar propi: la resta de la cançó no canvia.
    // (L'ska instrumental ja reparteix el protagonisme amb els seus passatges rítmics: vegeu planInstrumentalSka.)
    if (instrumentalPunk) {
      const breathe = rng((seed ^ 0x3c6ef372) >>> 0), target = .75 + breathe() * .15;
      const THEME = punk ? ['guitar3'] : ['trumpet', 'trombone', 'sax'];
      const inside = (c, sec) => c.start < sec.start + sec.bars && sec.start < c.start + c.bars;
      const themeIn = sec => [...new Set(song.clips.filter(c => THEME.includes(c.instrument) && inside(c, sec) && !(sec.mute || []).includes(c.instrument)).map(c => c.instrument))];
      const quietBars = sec => {
        const players = themeIn(sec);
        let quiet = 0;
        for (let b = 0; b < sec.bars; b++) {
          const bar = sec.start + b;
          if (!players.some(name => song.clips.some(c => c.instrument === name && c.start <= bar && bar < c.start + c.bars)
            && (sec.entrance?.[name] ?? 0) <= b && b < (sec.exit?.[name] ?? sec.bars))) quiet++;
        }
        return quiet;
      };
      const total = sections.reduce((t, s) => t + s.bars, 0);
      let occupied = total - sections.reduce((t, s) => t + quietBars(s), 0);
      // Finestres de descans, per ordre: inici de les estrofes (4 compassos si són llargues, 2 si són
      // curtes), primera meitat del pont, inici de la pretornada, els 2 últims compassos de les estrofes
      // llargues i dels solos (la base fa de pont cap a la secció següent) i, en últim terme, els 2
      // últims compassos de les tornades que no són l'última.
      const first = sections[0];
      const windows = [
        ...of('verse').filter(sec => sec !== first).map(sec => [sec, sec.bars >= 8 ? 4 : 2, 'start']),
        ...of('bridge').filter(sec => sec !== first).map(sec => [sec, Math.floor(sec.bars / 2), 'start']),
        ...of('prechorus').filter(sec => sec !== first).map(sec => [sec, Math.min(2, Math.floor(sec.bars / 2)), 'start']),
        ...of('verse').filter(sec => sec.bars >= 8).map(sec => [sec, 2, 'end']),
        ...of('solo').filter(sec => sec.bars >= 8).map(sec => [sec, 2, 'end']),
        ...of('chorus').filter(sec => sec !== lastChorus && sec.bars >= 8).map(sec => [sec, 2, 'end'])
      ].filter(([sec, n]) => n > 0 && themeIn(sec).length);
      for (const [sec, n, where] of windows) {
        const room = occupied - Math.ceil(target * total);
        if (room <= 0) break;
        const cut = Math.min(n, room), before = quietBars(sec);
        if (where === 'start') {
          sec.entrance = { ...(sec.entrance || {}) };
          for (const name of themeIn(sec)) sec.entrance[name] = Math.max(sec.entrance[name] ?? 0, cut);
        } else {
          sec.exit = { ...(sec.exit || {}) };
          for (const name of themeIn(sec)) sec.exit[name] = Math.min(sec.exit[name] ?? sec.bars, sec.bars - cut);
        }
        occupied -= quietBars(sec) - before;
      }
    }
    // ── Arranjament de la banda (ska i punk): tornada «shout», cops de secció («stop and go» al
    // punk) i «stop time». (Atzar propi, per no canviar la resta de la cançó.)
    {
      const band = rng((seed ^ 0x1b873593) >>> 0), ordered = [...sections].sort((a, b) => a.start - b.start);
      // L'última tornada: tota la secció de vents forta.
      if (lastChorus && sections.filter(s => s.type === 'chorus').length > 1) lastChorus.shout = true;
      // Cops de secció a l'últim compàs d'una secció que porta a una tornada (sense aturada ni silenci propis).
      const intoChorus = ordered.filter((sec, i) => i > 0 && ordered[i + 1]?.type === 'chorus' && sec.type !== 'chorus' && sec.bars >= 2 && !sec.ending && !sec.bassBreak && !droppedBefore.has(sec));
      if (intoChorus.length && band() < (instrumental ? .8 : .55)) {
        intoChorus.at(-1).hits = true;
        if (intoChorus.length > 2 && band() < .4) intoChorus[0].hits = true;
      }
      // «Stop time»: la banda fa un cop a l'u de cada compàs i calla mentre la melodia continua.
      // Amb veu, al començament de la segona estrofa; sense veu, al començament d'un solo.
      const stopTarget = vocal ? ordered.filter(sec => sec.type === 'verse')[1] : ordered.find(sec => sec.type === 'solo');
      if (stopTarget && stopTarget.bars >= 8 && band() < .45) stopTarget.stopTime = band() < .5 ? 2 : 4;
    }
    // ── Gestos de canvi de secció (ska): baix, bombo i guitarra preparen junts l'entrada de la secció següent.
    // Cada pas (p. ex. estrofa → tornada) tria un gest una sola vegada i el repeteix sempre que torna: sona assajat.
    // (Atzar propi; no hi va on ja hi ha una aturada, un tall de vents, l'entrada dels vents o el baix sol.)
    if (sg.style === 'ska') {
      const pushRng = rng((seed ^ 0x2f6b5c11) >>> 0), chosen = new Map(), ordered = [...sections].sort((a, b) => a.start - b.start);
      ordered.forEach((sec, i) => {
        const next = ordered[i + 1];
        if (!next || next.type === sec.type || sec.type === 'outro' || sec.bars < 2 || sec.ending || sec.hits || sec.pickup || sec.bassBreak) return;
        const key = `${sec.type}>${next.type}`;
        if (!chosen.has(key)) chosen.set(key, engine.SECTION_PUSHES[Math.floor(pushRng() * engine.SECTION_PUSHES.length)]);
        sec.push = band?.push ?? chosen.get(key);
      });
    }
    if (band?.guitarLead) for (const c of song.clips) if (c.instrument === 'guitar3') c.sound = band.guitarLead;
    // La solista amb una altra guitarra: tots els seus clips sense so ni efecte propis.
    if (leadSound) for (const c of song.clips) if (c.instrument === 'guitar3' && !c.fx && !c.sound) c.sound = leadSound;
    if (highlights.color) {
      const clip = song.clips.find(c => c.instrument === highlights.color.instrument && c.start <= highlights.color.where.start && c.start + c.bars > highlights.color.where.start);
      if (clip) clip.color = highlights.color.color;
    }
    // Puntuació de la cançó: forma harmònica, qualitat mitjana de les línies i varietat d'inici, final i silencis.
    // La forma que s'assembla a les últimes cançons resta punts.
    // Memòria de les últimes cançons: com més s'assembla a les que han sonat (riff, tonalitat,
    // tempo, ritmes, harmonia, inici i final), menys punts.
    const novelty = noveltyPenalty(fingerprintOf(engine, song), options.recentPrints || []);
    const rating = bestForm + quality / Math.max(1, judged) - 1.5 * formPenalty - 2 * novelty + 
      // Premia que els recursos aplicats encaixin bé (no que n'hi hagi molts).
      + (highlights.chosen.length ? .3 * highlights.chosen.reduce((t, c) => t + c.value, 0) / highlights.chosen.length : .2);
    return { song, score: rating };
  }
  function arrangeSkaBand({ band, sections, leadPlan, roles, lastChorus, add, sheet, vocal, bassMotif }) {
    const leadRole = name => name === 'organ' || name === 'piano' ? 'keys' : name === 'guitar3' ? 'guitar' : name;
    let turn = 0;
    const bassVerse = bassMotif ? sections.find(sec => sec.type === 'verse' && sec.bars >= 4) : null;
    for (const [index, sec] of sections.entries()) {
      if (roles.get(sec) === 'dub') continue;
      const intro = index === 0 || sec.type === 'intro';
      const finale = sec.type === 'outro';
      const sings = vocal && (sheet.length ? !!sec.lyrics : ['verse', 'prechorus', 'chorus'].includes(sec.type));
      if (sings) add(sec, 'vocal');
      if (band.heavy && sec.type === 'chorus') add(sec, 'guitar2', { revision: 2, fx: { type: 'distortion', drive: 60, tone: 55 } });

      const slots = leadPlan.filter(unit => unit.sec === sec && unit.role !== 'rhythm');
      const leader = band.leads[(intro || finale ? 0 : turn++) % band.leads.length];
      const ensemble = band.chorus && sec.type === 'chorus';
      const first = slots[0];
      const offset = first?.offset ?? 0, length = slots.length ? slots.at(-1).offset + slots.at(-1).bars - offset : sec.bars;
      const line = sings ? 'answer' : intro || finale || roles.get(sec) === 'riff' ? 'riff' : sec.type === 'solo' ? 'lead' : 'theme';
      const solo = !vocal ? intro || finale || slots.length > 0 : !sings || ensemble || sec.type === 'chorus' || turn % 2 === 0;

      if (bassMotif && (index === 0 || sec === bassVerse)) {
        sec.lines = { ...sec.lines, bass: 'riff' };
        sec.leads = [[0, sec.bars, 'bass']];
        if (sec === bassVerse) add(sec, 'trombone', { line: 'riff-tail', length: 4 });
      } else if (bassMotif && sec.type === 'chorus') {
        add(sec, 'trombone', { line: 'riff' });
        sec.leads = [[0, sec.bars, 'trombone']];
        sec.volumes = { ...sec.volumes, trombone: 2 };
      } else if (solo) {
        if (ensemble) {
          sec.texture = sec === lastChorus ? 'harmony' : 'unison';
          for (const instrument of band.leads) add(sec, instrument, { line, offset, length });
        } else if (band.dialogue && length >= 4 && !sings) {
          const half = Math.ceil(length / 2);
          const other = band.leads[(band.leads.indexOf(leader) + 1) % band.leads.length];
          add(sec, leader, { line, offset, length: half });
          add(sec, other, { line, offset: offset + half, length: length - half });
        } else {
          add(sec, leader, { line, offset, length });
          if (band.reply && !sings && sec.type !== 'outro') add(sec, band.reply, { line: 'answer', offset, length });
        }
        if (!vocal) sec.leads = [[offset, length, ensemble ? 'section' : leadRole(leader)]];
        if (!sings) {
          const levels = ensemble ? {} : { [leader]: 3 };
          sec.volumes = { ...(sec.volumes || {}), ...levels };
        }
      } else if (!vocal) {
        sec.leads = [[0, sec.bars, 'rhythm']];
      }
      if (band.keys) add(sec, band.keys, { revision: (sec.patterns?.[band.keys] ?? (sec.type === 'verse' ? 1 : 0)) + 1 });
    }
  }

  // ── Transicions i densitat (a partir dels comentaris de les cançons) ──
  // Quan la cançó s'alenteix d'una secció a l'altra, s'hi afegeix un instrument que
  // sosté el so (guitarra 2 al punk, orgue sostingut a l'ska o coixí si l'orgue ja
  // és a la base) perquè el canvi no buidi la cançó.
  function reinforceSlowdowns(song) {
    const st = song.settings, sections = [...song.sections].sort((a, b) => a.start - b.start), added = [];
    const inside = (c, sec) => c.start < sec.start + sec.bars && sec.start < c.start + c.bars;
    sections.forEach((sec, i) => {
      const prev = sections[i - 1];
      if (!prev || (sec.bpm || st.bpm) >= (prev.bpm || st.bpm) * .95) return;
      const instrument = st.style === 'punk' ? 'guitar2' : song.base.instruments.includes('organ') ? 'synthPad' : st.style === 'ska' ? 'organ' : 'synthPad';
      if (excludedBy(song).has(instrument) || song.base.instruments.includes(instrument) || song.clips.some(c => c.instrument === instrument && inside(c, sec))) return;
      song.clips.push({ id: `slow-${instrument}-${sec.id}`.slice(0, 64), instrument, start: sec.start, bars: sec.bars,
        revision: instrument === 'organ' ? 3 : instrument === 'guitar2' ? 2 : 1, generated: true });
      added.push({ section: sec, instrument });
    });
    return added;
  }
  // ── Formes de cançó ────────────────────────────────────────────────
  // Plantilles: I intro, V estrofa, P pretornada, C tornada, B pont, K pont trencat a mig temps
  // («breakdown»), S instrumental (solo), R riff curt entre blocs, O final. Algunes comencen
  // directament per la tornada o no tenen pont; el punk en té més perquè és on les cançons
  // s'assemblaven més.
  const FORMS = {
    punk: ['IVCVCBCO', 'IVCVCCO', 'CVCVCBCO', 'IVPCVPCBCO', 'IVVCVCSCCO', 'IVCVCSCO', 'IVCSVCBCO', 'ICVCVCBCO', 'IVCVCBCCO',
      'IVCRVCKCO', 'VCVCKCCO', 'IVCVCKCO', 'IVVCVVCBCO', 'ICVCRVCCO', 'IVPCVPCSCO',
      'IVCVCRVCKCCO', 'IVVCVCKCCO', 'IVCVCKVCCO', 'ICVCVCKCCO', 'IVCRVCRVCBCO'],
    // (Ska: també AABA —estrofa, estrofa, pont, estrofa—, una secció «dub» —D: bateria i baix sols— i un «tag» final
    // —T: la tornada curta, repetida, abans del final—.)
    ska: ['IVPCVPCSCO', 'IVCVCBSCO', 'IVCVCSCO', 'ICVCSVCCO', 'IVVCSVCO', 'IVPCVPCBCO', 'IVCSVCBCO', 'IVCRVCSCO', 'IVCVCBCCO', 'IVCVCRVCSCO',
      'IVVBVCSVBVCO', 'IVCVCDCO', 'IVCSVCDCTO', 'IVCVCDCTO', 'IVVBVCDCO', 'ICVCDVCTO'],
    urban: ['IVCVCBCO', 'IVCVCCO']
  };
  // Formes de cançons reals del corpus de 50 cançons d'ska (data/corpus-ska/): les documentades i les parcials que en
  // tenen prou (l'«interludi» és R, un passatge curt de vents entre blocs; el «tema instrumental», S).
  const CORPUS_FORMS = ['ICVCVCCO', 'ICVCVCSCVCSCO', 'IVCRVCCO', 'IVCRVCO', 'IVCRVCSVCVCO', 'IVCSVCO', 'IVCVCO', 'IVCVCSCO', 'IVCVCSSVCO',
    'IVPCRVCRO', 'IVRVCRVCBCO', 'IVVCVCRVVCO'];
  // Transicions entre seccions de les formes documentades del corpus (quantes vegades una secció va després d'una altra).
  const CORPUS_TRANSITIONS = { I: { C: 1, V: 6 }, C: { V: 6, S: 5, O: 3, R: 3, C: 1, B: 1 }, V: { C: 16, S: 1, R: 1 }, S: { C: 3, O: 1, V: 2, S: 1 }, R: { V: 4 }, B: { C: 1 } };
  // Una forma nova que segueix les transicions del corpus: comença per la intro, acaba amb tornada i final, té entre
  // 6 i 12 seccions i com a mínim dues estrofes i dues tornades (cap secció no es repeteix més de dues vegades seguides).
  function corpusWalk(r) {
    for (let guard = 0; guard < 40; guard++) {
      let form = 'I', at = 'I';
      while (form.length < 13) {
        const options = Object.entries(CORPUS_TRANSITIONS[at] || { C: 1 }).filter(([next]) => !(next === at && form.at(-2) === at));
        const total = options.reduce((t, [, w]) => t + w, 0);
        let roll = r() * total, next = options[0][0];
        for (const [name, w] of options) { roll -= w; if (roll <= 0) { next = name; break; } }
        if (next === 'O') break;
        form += next; at = next;
      }
      const count = ch => [...form].filter(c => c === ch).length;
      if (form.at(-1) !== 'C' || form.length < 6 || form.length > 12 || count('V') < 2 || count('C') < 2) continue;
      return form + 'O';
    }
    return 'IVCVCSCO';
  }
  const FORM_TYPES = { I: 'intro', V: 'verse', P: 'prechorus', C: 'chorus', B: 'bridge', K: 'bridge', S: 'solo', R: 'solo', O: 'outro', D: 'bridge', T: 'chorus' };
  // Paper especial de cada lletra de la plantilla (pont trencat, riff, dub i tag).
  const FORM_ROLES = { K: 'breakdown', R: 'riff', D: 'dub', T: 'tag' };
  // Semblança entre dues estructures (0 = res a veure, 1 = idèntiques): ordre de les seccions i llargades.
  function editDistance(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function formSimilarity(a, b) {
    if (!a.length || !b.length) return 0;
    const types = x => x.map(([t]) => t), full = x => x.map(([t, n]) => `${t}${n}`), n = Math.max(a.length, b.length);
    return .7 * (1 - editDistance(types(a), types(b)) / n) + .3 * (1 - editDistance(full(a), full(b)) / n);
  }
  // Penalització per repetir: les cançons més recents i del mateix subgènere (o estil) pesen més.
  function formPenaltyOf(plan, recent, key, style) {
    return recent.slice(0, 12).reduce((t, song, i) => {
      const weight = .85 ** i * (song.subgenre === key ? 1 : song.style === style ? .7 : .3);
      return t + weight * formSimilarity(plan, song.plan) ** 3;
    }, 0);
  }
  // Forma Skatalites: intro, tema A (estrofa) i B (tornada), d'un a tres solos, tema i coda.
  // Es tria la combinació de llargades que s'acosta més a la durada demanada.

  // ── Ska instrumental: qui porta la melodia a cada moment ────────────
  // Com una banda de ska jamaicà, la melodia passa d'un músic a l'altre per frases senceres (blocs de 4, 8 o
  // 16 compassos, que coincideixen amb les seccions o amb les seves meitats). Repartiment de referència:
  // secció de vents 30 %, saxo 15 %, trombó 10 %, trompeta 10 %, orgue o piano 15 %, guitarra 10 %, baix 5 %
  // i passatges només rítmics 5 %. Els vents en porten entre el 50 i el 80 % segons la cançó (uns 65 % de mitjana).
  const LEAD_SHARE = { section: 30, sax: 15, trombone: 10, trumpet: 10, keys: 15, guitar: 10, bass: 5, rhythm: 5 };
  const WIND_ROLES = ['section', 'sax', 'trombone', 'trumpet'];
  const LEAD_ROLES = Object.keys(LEAD_SHARE);
  function windShareOf(leads) {
    let wind = 0, total = 0;
    for (const [, bars, role] of leads) { total += bars; if (WIND_ROLES.includes(role)) wind += bars; }
    return total ? wind / total : 0;
  }
  function planInstrumentalSka({ sections, key, base, r, roles, lastChorus }) {
    const ordered = [...sections].sort((a, b) => a.start - b.start), total = ordered.reduce((t, s) => t + s.bars, 0);
    // Pes dels vents d'aquesta cançó, més sovint al voltant de 0,6: amb els blocs que sempre són de la secció
    // (última tornada, interludis de riff), el resultat queda entre el 50 i el 80 %, amb una mitjana d'uns 65 %.
    const wind = .44 + .32 * ((r() + r() + r()) / 3);
    const target = Object.fromEntries(LEAD_ROLES.map(role => [role, total * (WIND_ROLES.includes(role) ? wind * LEAD_SHARE[role] / 65 : (1 - wind) * LEAD_SHARE[role] / 35)]));
    const kindOf = sec => roles.get(sec) === 'riff' ? 'riff' : sec.type === 'intro' ? 'intro' : sec.type === 'outro' ? 'outro'
      : sec.type === 'solo' || sec.type === 'bridge' ? 'solo' : 'theme';
    // Orgue o piano: el que hi ha a la base (o el del subgènere); si hi són tots dos, s'alternen.
    const keysPool = ['organ', 'piano'].filter(name => base.includes(name));
    if (!keysPool.length) keysPool.push(['jamaican', 'rocksteady', 'bossreggae'].includes(key) ? 'organ' : ['nutty', 'skaswing'].includes(key) ? 'piano' : r() < .5 ? 'organ' : 'piano');
    let keysTurn = Math.floor(r() * keysPool.length);
    // Blocs: cada secció, o les seves dues meitats si és llarga (el protagonisme canvia a mitja secció, en una frase).
    const units = [];
    for (const sec of ordered) {
      const kind = kindOf(sec);
      if (sec.bars >= 16 && (kind === 'theme' || kind === 'solo') && sec !== lastChorus && r() < .5) {
        const half = sec.bars / 2;
        units.push({ sec, kind, offset: 0, bars: half, split: true }, { sec, kind, offset: half, bars: half, split: true });
      } else units.push({ sec, kind, offset: 0, bars: sec.bars });
    }
    const assigned = Object.fromEntries(LEAD_ROLES.map(role => [role, 0]));
    const allowed = (unit, first) => {
      let list = unit.kind === 'intro' ? ['rhythm', 'keys', 'guitar', 'bass', 'section', 'sax', 'trombone']
        : unit.kind === 'riff' ? ['section'] : unit.kind === 'outro' ? ['section', 'keys', 'guitar', 'sax', 'trombone']
          : unit.kind === 'solo' ? ['sax', 'trombone', 'trumpet', 'keys', 'guitar', 'bass']
            : unit.sec === lastChorus ? ['section'] : ['section', 'sax', 'trombone', 'trumpet', 'keys', 'guitar', ...(unit.sec.type === 'verse' ? ['bass'] : [])];
      // Cap cançó no comença amb la trompeta de protagonista.
      if (first) list = list.filter(role => role !== 'trumpet');
      // Un instrument de la base (baix, i l'orgue o el piano si en formen part) porta la melodia de tota la secció.
      if (unit.offset > 0 || unit.bars < unit.sec.bars) list = list.filter(role => role !== 'bass' && !(role === 'keys' && base.includes(keysPool[keysTurn % keysPool.length])));
      return list.length ? list : ['section'];
    };
    const plan = [];
    let previous = null, started = false;
    for (let i = 0; i < units.length; i++) {
      const unit = units[i];
      // Passatges només rítmics: de vegades els 4 primers compassos d'una estrofa o tornada són només la base («riddim»).
      // (Només en blocs de 8: queden dues frases de 4.)
      if (started && unit.kind === 'theme' && unit.offset === 0 && unit.bars === 8 && unit.sec !== lastChorus
        && target.rhythm - assigned.rhythm >= 3 && r() < .65) {
        plan.push({ ...unit, bars: 4, role: 'rhythm' }); assigned.rhythm += 4;
        unit.offset += 4; unit.bars -= 4;
        previous = 'rhythm';
      }
      const first = !started;
      let best = null, bestScore = -Infinity;
      for (const role of allowed(unit, first)) {
        // Fracció que encara li falta al seu objectiu (si se'l passa, negativa), amb una mica d'atzar.
        let score = 2 * (target[role] - assigned[role] - unit.bars / 2) / Math.max(4, target[role]) + r() * .9;
        if (role === previous) score -= 2.5;
        // El baix, puntualment: si encara no ha cantat, té una mica més de possibilitats.
        if (role === 'bass' && !assigned.bass && unit.kind !== 'intro') score += .9;
        if (unit.kind === 'theme' && unit.sec.type === 'chorus' && role === 'section') score += .4;
        if (unit.kind === 'solo' && ['sax', 'trombone', 'trumpet'].includes(role)) score += .4;
        // Introduccions variades: sovint les obre la base, l'orgue o el piano, la guitarra o el baix.
        if (unit.kind === 'intro') score += role === 'section' ? -.2 : role === 'rhythm' ? .9 : ['keys', 'guitar', 'bass'].includes(role) ? .3 : 0;
        if (unit.kind === 'outro' && role === 'section') score += .6;
        if (score > bestScore) { bestScore = score; best = role; }
      }
      plan.push({ ...unit, role: best }); assigned[best] += unit.bars;
      if (best !== 'rhythm') started = true;
      previous = best;
    }
    // Els vents, dins dels límits (50–80 %): si cal, es canvia el protagonista dels blocs més adequats.
    const share = () => windShareOf(plan.map(u => [0, u.bars, u.role]));
    const firstLead = () => plan.findIndex(u => u.role !== 'rhythm');
    for (let tries = 0; tries < plan.length * 2 && (share() < .5 || share() > .8); tries++) {
      const low = share() < .5;
      const options = plan.map((u, i) => [u, i]).filter(([u, i]) => {
        if (low === WIND_ROLES.includes(u.role) || u.sec === lastChorus) return false;
        return allowed(u, i <= firstLead()).some(role => low === WIND_ROLES.includes(role));
      }).sort((a, b) => b[0].bars - a[0].bars);
      if (!options.length) break;
      const [u, i] = options[0];
      const choices = allowed(u, i <= firstLead()).filter(role => low === WIND_ROLES.includes(role) && role !== 'rhythm');
      const pickRole = (choices.length ? choices : allowed(u, i <= firstLead()).filter(role => low === WIND_ROLES.includes(role)))
        .sort((a, b) => (target[b] - assigned[b]) - (target[a] - assigned[a]))[0];
      if (!pickRole) break;
      assigned[u.role] -= u.bars; assigned[pickRole] += u.bars; u.role = pickRole;
    }
    // Dues meitats seguides amb el mateix protagonista són un sol bloc (no hi ha relleu).
    for (let i = plan.length - 1; i > 0; i--) {
      const a = plan[i - 1], b = plan[i];
      if (a.sec === b.sec && a.role === b.role && a.offset + a.bars === b.offset) { a.bars += b.bars; plan.splice(i, 1); }
    }
    plan.forEach(u => { if (u.role === 'keys') u.keys = keysPool[keysTurn++ % keysPool.length]; });
    return plan;
  }
  function skatalitesPlan(bpm, target, r) {
    const seconds = bars => bars * 240 / bpm;
    // Una de cada tres vegades, sobre el blues de 12 compassos (com tants temes dels Skatalites): el tema A i els
    // solos són blues; el B, una tornada normal.
    const blues = r() < .35;
    const A = bars => blues ? ['verse', 12, 'blues'] : ['verse', bars], SOLO = bars => blues ? ['solo', 12, 'blues'] : ['solo', bars];
    let best = null;
    for (const intro of [4, 8]) for (const a of [8, 16]) for (const b of [8, 16]) for (const solo of [8, 16]) for (const solos of [1, 2, 3]) for (const coda of [4, 8]) {
      const plan = [['intro', intro], A(a), ['chorus', b], ...Array.from({ length: solos }, () => SOLO(solo)), A(a), ['chorus', b], ['outro', coda]];
      const total = plan.reduce((t, [, bars]) => t + bars, 0);
      if (total > 256) continue;
      const score = Math.abs(seconds(total) - target) + r() * 12;
      if (!best || score < best.score) best = { plan, score };
    }
    return best.plan;
  }
  function chooseForm({ key, style, bpm, target, r, recent = [], vary = true, vocal = true, preferredForm }) {
    const fast = bpm >= 160, punk = style === 'punk', pick = list => list[Math.floor(r() * list.length)];
    const lengths = {
      I: fast ? [4, 4, 8] : [4, 8, 8], V: fast ? [8, 16, 16] : [8, 8, 16], P: fast ? [4, 8] : [4, 4, 8], C: fast ? [8, 16, 16] : [8, 8, 16],
      B: [8, 8, 16], K: fast ? [8, 16] : [8], S: fast ? [8, 16] : [8, 16], R: [4], O: fast ? [4, 4, 8] : [4, 8, 8], D: [8], T: [4]
    };
    // Ska sense veu: de vegades estrofes i tornades de 12 compassos (frases de tres) en lloc de 8 o 16.
    if (!punk && !vocal) { lengths.V = [...lengths.V, 12]; lengths.C = [...lengths.C, 12]; }
    // Gèneres: el hardcore sense pretornada i amb breakdown; el rocksteady sense solos ràpids.
    let templates = FORMS[style] || FORMS.punk;
    if (key === 'hardcore') templates = templates.filter(t => !t.includes('P'));
    if (key === 'rocksteady' || key === 'bossreggae') templates = templates.filter(t => !t.includes('R'));
    // L'ska-punk no fa dub; el rocksteady i l'early reggae, més sovint (hi és dues vegades).
    if (key === 'skapunk') templates = templates.filter(t => !t.includes('D'));
    if (key === 'rocksteady' || key === 'bossreggae') templates = [...templates, ...templates.filter(t => t.includes('D'))];
    // Ska: també les formes del corpus i quatre de noves fetes amb les seves transicions (cada cançó, unes altres).
    if (style === 'ska') {
      const corpus = [...CORPUS_FORMS, ...Array.from({ length: 4 }, () => corpusWalk(r))]
        .filter(t => !(key === 'rocksteady' || key === 'bossreggae') || !t.includes('R'));
      templates = [...templates, ...new Set(corpus)];
    }
    if (preferredForm === 'dub') templates = templates.filter(t => t.includes('DC'));
    else if (preferredForm === 'early-chorus') templates = [...new Set([...templates, 'ICVCVSCCO', 'ICVCVCSCO'])];
    const seconds = plan => plan.reduce((t, [, bars]) => t + bars * 240 / bpm, 0);
    const candidates = [];
    for (let k = 0; k < 160; k++) {
      const template = pick(templates), sizes = {};
      // Cada tipus de secció té la mateixa llargada a tota la cançó (com en una cançó real).
      // K i R porten un paper especial: pont trencat a mig temps i riff curt entre blocs.
      const plan = [...template].map(token => [FORM_TYPES[token], sizes[token] ??= pick(lengths[token]), ...(FORM_ROLES[token] ? [FORM_ROLES[token]] : [])]);
      const opensWithChorus = preferredForm === 'early-chorus' && template.startsWith('IC');
      if (opensWithChorus && !vocal) {
        plan[0][1] = 4;
        plan[1][1] = 4;
      }
      // De vegades l'última tornada és doble (el doble de llarga), per acabar amb força.
      // (La tornada de veritat, no el tag; i les formes AABA no en tenen.)
      if (r() < .25) { const last = plan.map(([t, , role]) => role ? '' : t).lastIndexOf('chorus'); if (last >= 0 && plan[last][1] <= 16) plan[last] = ['chorus', plan[last][1] * 2]; }
      const total = plan.reduce((t, [, bars]) => t + bars, 0), time = seconds(plan);
      if (plan.length > 24 || total > 256 || time < 125 || time > 235) continue;
      const penalty = vary ? formPenaltyOf(plan, recent, key, style) : 0;
      // Dins de ±20 s de la durada demanada, qualsevol forma serveix: així no guanya sempre la mateixa.
      // Més de 45 s lluny de la durada demanada ja no compensa. Al punk, repetir forma pesa més.
      const off = Math.abs(time - target);
      candidates.push({ plan, penalty, template, score: Math.max(0, off - 20) / 30 + Math.max(0, off - 45) / 8 + (punk ? 6 : 4) * penalty + r() * .6 - (opensWithChorus ? 1.05 : 0) });
    }
    // Si cap forma no encaixa amb la durada, la clàssica ajustada.
    if (!candidates.length) {
      const len = fast ? 16 : 8;
      return { plan: [['intro', 4], ['verse', len], ['chorus', len], ['verse', len], ['chorus', len], ['bridge', 8], ['chorus', len], ['outro', 4]], penalty: 0 };
    }
    // La millor versió de cada plantilla, i després la millor plantilla: així totes les formes
    // tenen les mateixes opcions (abans guanyaven les que tenien més versions dins de la durada).
    const byTemplate = new Map();
    for (const c of candidates) if (!byTemplate.has(c.template) || c.score < byTemplate.get(c.template).score) byTemplate.set(c.template, c);
    return [...byTemplate.values()].map(c => ({ ...c, score: c.score + r() * .8 })).sort((a, b) => a.score - b.score)[0];
  }

  // Pes sonor de cada instrument dins de la banda (les guitarres distorsionades pesen més).
  const WEIGHT = { drums: 3, electronicDrums: 3, bass: 2, synthBass: 2, guitar: 2, guitar2: 2, guitar3: 1.5, trumpet: 1.2, trombone: 1.2, sax: 1.2,
    organ: 1, piano: 1.2, synthPad: 1, synthLead: 1, vocal: .8 };
  const CLEAN_FX = ['none', 'boost', 'tape', 'lofi'];
  function sectionWeight(song, sec) {
    const mute = sec.mute || [], st = song.settings;
    const loud = name => ['guitar', 'guitar2'].includes(name) && st.fx?.[name] && !CLEAN_FX.includes(st.fx[name].type);
    const weight = name => (WEIGHT[name] || 1) + (loud(name) ? 1 : 0);
    let total = song.base.instruments.filter(name => !mute.includes(name)).reduce((t, name) => t + weight(name), 0);
    const seen = new Set();
    for (const c of song.clips) {
      if (!c.generated || mute.includes(c.instrument) || !(c.start < sec.start + sec.bars && sec.start < c.start + c.bars)) continue;
      // Cada presa de guitarra 1 o 2 suma; la resta d'instruments, un cop.
      if (['guitar', 'guitar2'].includes(c.instrument) || !seen.has(c.instrument)) { total += weight(c.instrument); seen.add(c.instrument); }
    }
    return total;
  }
  // Si en una secció en desapareixen instruments (sobretot guitarres fortes), la resta puja una mica:
  // fins a 3 dB, segons el pes que falta respecte de la secció més plena de la cançó.
  function densityBoost(song, sec) {
    const weight = sectionWeight(song, sec), full = Math.max(...song.sections.map(s => sectionWeight(song, s)));
    if (!weight || weight >= full) return 0;
    return Math.min(3, Math.round(5 * Math.log10(full / weight)));
  }

  // ── Lletra enganxada abans de crear la cançó ─────────────────────────
  // Reconeix les seccions d'una lletra: per títols («Tornada:», «[Chorus]», «Estrofa 2»,
  // «Pont»…) o, si no n'hi ha, per la forma: l'estrofa que es repeteix és la tornada, una
  // estrofa curta just abans de la tornada és la pretornada i una estrofa única entre les
  // últimes tornades és el pont. Un títol de tornada sense text repeteix l'última tornada.
  const HEADINGS = [
    ['prechorus', /^(pre[\s-]*tornada|pre[\s-]*chorus|pre[\s-]*coro|pre[\s-]*estribillo)/],
    ['chorus', /^(tornada|refrany|chorus|coro|estribillo|hook)/],
    ['verse', /^(estrofa|verse|verso|vers|strophe)/],
    ['bridge', /^(pont|bridge|puente)/],
    ['intro', /^(intro|introducció|introduccion)/],
    ['outro', /^(final|outro|coda|cierre|tancament)/],
    ['solo', /^(solo|instrumental)/]
  ];
  function headingOf(line) {
    const clean = line.trim().toLowerCase().replace(/^[\[\(\*#\s]+|[\]\)\*:\s.]+$/g, '').replace(/\s*(\d+|x\s*\d+|\d+\s*x)$/, '').trim();
    if (!clean || clean.length > 24) return null;
    for (const [type, re] of HEADINGS) if (re.test(clean) && clean.replace(re, '').trim().length <= 3) return type;
    return null;
  }
  const normalLine = line => line.toLowerCase().replace(/[^a-zàèéíïòóúüç\s]/g, '').replace(/\s+/g, ' ').trim();
  function stanzaSimilarity(a, b) {
    const x = a.split('\n').map(normalLine).filter(Boolean), y = b.split('\n').map(normalLine).filter(Boolean);
    if (!x.length || !y.length) return 0;
    return x.filter(line => y.includes(line)).length / Math.max(x.length, y.length);
  }
  function parseLyricsSheet(text) {
    const blocks = [];
    let current = null;
    const close = () => { if (current && (current.lines.length || current.type)) blocks.push(current); current = null; };
    for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
      const line = raw.trim(), heading = line ? headingOf(line) : null;
      if (!line) { if (current?.lines.length) close(); continue; }
      // «Tornada x2»: la secció es repeteix.
      if (heading) { close(); current = { type: heading, lines: [], labelled: true, repeat: Math.min(4, Number(line.toLowerCase().match(/x\s*(\d)|(\d)\s*x/)?.slice(1).find(Boolean) || 1)) }; continue; }
      if (!current) current = { type: null, lines: [], labelled: false };
      current.lines.push(line);
    }
    close();
    // Títol de tornada sense text: es repeteix l'última tornada.
    let lastChorus = null;
    for (const block of blocks) {
      if (block.type === 'chorus' && !block.lines.length && lastChorus) block.lines = lastChorus.lines.slice();
      if (block.type === 'chorus' && block.lines.length) lastChorus = block;
    }
    const stanzas = blocks.filter(b => b.lines.length).flatMap(b => Array.from({ length: b.repeat || 1 }, () => ({ type: b.type, text: b.lines.join('\n'), labelled: b.labelled })));
    // Sense títols: la forma ho diu.
    const lines = st => st.text.split('\n').length;
    if (stanzas.some(st => !st.type)) {
      // Grups d'estrofes que es repeteixen (el mateix text, o gairebé).
      const groups = [];
      stanzas.forEach((st, i) => {
        if (st.type) return;
        const group = groups.find(g => stanzaSimilarity(stanzas[g[0]].text, st.text) >= .6);
        if (group) group.push(i); else groups.push([i]);
      });
      const repeated = groups.filter(g => g.length >= 2);
      if (repeated.length) {
        // La tornada és el grup repetit que tanca la cançó o, si no, el de més versos.
        const lastIndex = stanzas.length - 1;
        const chorus = repeated.find(g => g.includes(lastIndex)) || [...repeated].sort((a, b) => lines(stanzas[b[0]]) - lines(stanzas[a[0]]))[0];
        chorus.forEach(i => { stanzas[i].type = 'chorus'; });
        // Un altre grup repetit que sempre va just abans de la tornada és la pretornada.
        for (const group of repeated) if (group !== chorus && group.every(i => chorus.includes(i + 1))) group.forEach(i => { stanzas[i].type = 'prechorus'; });
      } else if (!stanzas.some(st => st.type === 'chorus')) {
        // Cap estrofa repetida: estrofa i tornada alternades (la segona estrofa fa de tornada).
        let k = 0; stanzas.forEach(st => { if (!st.type) st.type = k++ % 2 ? 'chorus' : 'verse'; });
      }
      const verseLines = stanzas.filter(st => !st.type).map(lines).sort((a, b) => b - a)[0] || 4;
      const choruses = stanzas.map((st, i) => st.type === 'chorus' ? i : -1).filter(i => i >= 0);
      stanzas.forEach((st, i) => {
        if (st.type) return;
        // Única entre les dues últimes tornades: pont (si hi ha tres tornades o més, o si no fa
        // la mateixa llargada que les estrofes; si no, és una estrofa més).
        const firstVerse = stanzas.find((o, j) => j < i && (o.type === 'verse' || !o.type) && o !== st);
        if (choruses.length >= 2 && i > choruses.at(-2) && i < choruses.at(-1) && (choruses.length >= 3 || !firstVerse || lines(firstVerse) !== lines(st))) st.type = 'bridge';
        // Curta i just abans d'una tornada: pretornada (si les estrofes són més llargues).
        else if (stanzas[i + 1]?.type === 'chorus' && lines(st) <= 2 && verseLines > 2) st.type = 'prechorus';
        else st.type = 'verse';
      });
    }
    return stanzas.map(({ type, text, labelled }) => ({ type, text, labelled }));
  }
  // Forma de la cançó a partir de la lletra: cada estrofa és una secció i cada vers una frase de
  // 2 compassos (4 si algun vers passa d'11 síl·labes), com fa la melodia de veu. Les seccions
  // d'una mateixa mena tenen la mateixa llargada. S'hi afegeix intro, final i, si la cançó queda
  // curta, un instrumental abans de l'última tornada.
  function lyricsPlan(engine, stanzas, { bpm, target, punk }) {
    const seconds = list => list.reduce((t, [, bars]) => t + bars * 240 / bpm, 0);
    const build = wide => {
      const phrase = text => wide || Math.max(...engine.analyzeLyrics(text).syllables, 0) > 11 ? 4 : 2;
      const barsOf = text => { const n = engine.analyzeLyrics(text).syllables.length; return Math.max(4, Math.min(32, Math.ceil(n * phrase(text) / 4) * 4)); };
      const size = {};
      for (const s of stanzas) size[s.type] = Math.max(size[s.type] || 0, barsOf(s.text));
      const plan = [];
      if (stanzas[0]?.type !== 'intro') plan.push(['intro', bpm >= 160 ? 4 : 8]);
      for (const s of stanzas) {
        // Més versos dels que caben en 32 compassos: es parteix en seccions iguals.
        const lines = s.text.split('\n'), per = Math.max(1, Math.floor(32 / phrase(s.text)));
        for (let k = 0; k < lines.length; k += per) {
          const chunk = lines.slice(k, k + per).join('\n');
          plan.push([s.type, lines.length > per ? barsOf(chunk) : size[s.type], undefined, chunk, wide ? 4 : undefined]);
        }
      }
      return plan;
    };
    // Lletra curta per a la durada triada: cada vers ocupa 4 compassos (frases amples).
    let plan = build(false);
    if (seconds(plan) < target * .7) plan = build(true);
    // Encara curta: instrumental abans de l'última tornada, tornada final repetida i intro llarga.
    const short = () => seconds(plan) < target - 25;
    const lastChorus = () => plan.map(([t]) => t).lastIndexOf('chorus');
    if (short() && lastChorus() > 0 && !plan.some(([t]) => t === 'solo')) plan.splice(lastChorus(), 0, ['solo', bpm >= 160 ? 16 : 8]);
    if (short() && lastChorus() > 0) plan.splice(lastChorus() + 1, 0, [...plan[lastChorus()]]);
    if (short() && plan[0][0] === 'intro' && plan[0][1] < 8) plan[0] = ['intro', 8];
    if (plan.at(-1)[0] !== 'outro') plan.push(['outro', punk ? 4 : 8]);
    return plan.slice(0, 24);
  }


  // ── Esquema per escriure la lletra ───────────────────────────────────
  // A partir de la melodia de veu de cada secció: quants versos, quantes síl·labes té cada
  // vers (una nota per síl·laba) i on cauen les tòniques (notes a temps). Les frases se
  // separen pels silencis de la melodia (respiracions de com a mínim un temps).
  function phrasesOf(notes) {
    const sorted = [...notes].sort((a, b) => a[0] * 4 + a[1] - (b[0] * 4 + b[1])), out = [];
    let current = [], end = -Infinity;
    for (const note of sorted) {
      const at = note[0] * 4 + note[1];
      if (current.length && at - end >= .9) { out.push(current); current = []; }
      current.push(note); end = at + note[3];
    }
    if (current.length) out.push(current);
    return out;
  }
  // Patró rítmic d'un vers: «TA» a les síl·labes que cauen a temps (tòniques), «ta» a la resta.
  const stressPattern = phrase => phrase.map(([, t]) => (t % 1 === 0 ? 'TA' : 'ta')).join('-');
  const phraseKey = phrase => phrase.map(([b, t, p, d]) => `${(b % 2) * 4 + t}:${p}:${d}`).join();
  function lyricsTemplate(info) {
    const lines = [`Esquema de la lletra · «${info.title}»`, `${info.style} · ${info.key} · ${info.bpm} BPM · ${info.duration}`, '',
      'Escriu un vers per línia, amb el nombre de síl·labes indicat (una nota per síl·laba).',
      'Al patró, TA és una síl·laba que cau a temps: hi va bé una síl·laba tònica.',
      'Les tornades es canten igual: fes-ne servir la mateixa lletra. Cada estrofa porta lletra nova amb el mateix patró.', ''];
    const seen = new Map(), silent = [];
    for (const sec of info.sections) {
      if (!sec.notes || !sec.notes.length) { silent.push(sec.label); continue; }
      const phrases = phrasesOf(sec.notes), shape = phrases.map(p => p.length).join('-'), pattern = phrases.map(stressPattern).join('|');
      const twin = seen.get(`${sec.type}:${pattern}`);
      lines.push(`${sec.label} (compassos ${sec.start + 1}–${sec.start + sec.bars}) · ${phrases.length} vers${phrases.length === 1 ? '' : 'os'}${sec.hasLyrics ? ' · ja té lletra' : ''}${sec.guess ? ' · sense melodia de veu (esquema orientatiu)' : ''}`);
      // Tornades iguals: la mateixa lletra. Estrofes amb el mateix patró: lletra nova amb les mateixes síl·labes.
      if (twin) {
        lines.push(sec.type === 'chorus' ? `  Igual que ${twin}: repeteix-ne la lletra.` : `  Mateix patró que ${twin} (${shape} síl·labes): escriu-hi lletra nova.`, '');
        continue;
      }
      seen.set(`${sec.type}:${pattern}`, sec.label);
      const keys = phrases.map(phraseKey);
      phrases.forEach((phrase, i) => {
        const same = keys.indexOf(keys[i]);
        lines.push(`  ${i + 1}. ${String(phrase.length).padStart(2)} síl·labes  ${stressPattern(phrase)}${same < i ? `  (melodia igual que el vers ${same + 1}: pot repetir el text)` : ''}`);
      });
      lines.push('');
    }
    if (silent.length) lines.push(`Sense veu: ${silent.join(', ')}.`, '');
    const total = info.sections.filter(s => s.notes?.length).reduce((t, s) => t + phrasesOf(s.notes).length, 0);
    lines.push(`Total: ${total} versos.`, '',
      'Per demanar la lletra a una IA: «Escriu en català la lletra d’una cançó de ' + info.style.toLowerCase() + ' que segueixi exactament aquest esquema: el mateix nombre de versos per secció i de síl·labes per vers, amb rima (AABB o ABAB) i una tornada fàcil de recordar.»');
    return lines.join('\n');
  }

  // ── Comentaris de les cançons i informe per analitzar-les ─────────
  // Cada comentari és de tota la cançó (bar null) o d'un compàs concret, amb
  // un tema i una valoració. L'informe exportat recull, per a cada cançó, la
  // puntuació, els comentaris situats (secció, compàs i segon), un resum de les
  // decisions del taller (estructura, recursos especials, efectes...) i el
  // projecte complet per poder-la reproduir exactament.
  const COMMENT_TAGS = { general: 'General', opening: 'Inici', closing: 'Final', silence: 'Silencis i aturades', fade: 'Fosos',
    color: 'Efectes de so', melody: 'Melodia', vocal: 'Veu', harmony: 'Acords', rhythm: 'Ritme i bateria', bass: 'Baix',
    guitar: 'Guitarres', horns: 'Vents', mix: 'Mescla i volums', structure: 'Estructura', other: 'Altres' };
  const COMMENT_MOODS = { good: '👍 M’agrada', bad: '👎 Cal millorar', idea: '💡 Idea' };
  const COMMENT_MAX = 200, COMMENT_TEXT = 1000;
  function cleanComments(list, bars) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    return list.filter(c => c && typeof c === 'object' && typeof c.id === 'string' && /^[a-zA-Z0-9-]{1,64}$/.test(c.id) && !seen.has(c.id)
      && typeof c.text === 'string' && c.text.trim() && Object.hasOwn(COMMENT_TAGS, c.tag) && Object.hasOwn(COMMENT_MOODS, c.mood)
      && (c.bar === null || Number.isInteger(c.bar)) && seen.add(c.id))
      .slice(0, COMMENT_MAX)
      .map(c => ({ id: c.id, text: c.text.trim().slice(0, COMMENT_TEXT), bar: c.bar === null ? null : Math.max(0, Math.min(bars - 1, c.bar)),
        tag: c.tag, mood: c.mood, created: Number.isFinite(c.created) ? c.created : 0 }));
  }
  const NOTE_NAMES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
  // Segon de la cançó on comença un compàs (segueix els canvis de tempo de les seccions).
  function secondsAtBar(song, bar) {
    let t = 0;
    for (let b = 0; b < bar; b++) { const sec = song.sections.find(s => b >= s.start && b < s.start + s.bars); t += 240 / (sec?.bpm || song.settings.bpm); }
    return t;
  }
  function describeSong(engine, song) {
    const st = song.settings, sections = [...song.sections].sort((a, b) => a.start - b.start);
    const typeOf = bar => sections.find(s => bar >= s.start && bar < s.start + s.bars);
    const label = sec => sec ? `${engine.SONG_PARTS[sec.type]?.name || sec.type} (compassos ${sec.start + 1}–${sec.start + sec.bars})` : 'Base sola';
    const fields = ['bpm', 'transpose', 'energy', 'ending', 'closing', 'fade', 'mute', 'entrance', 'exit', 'feel', 'cymbals', 'groove', 'patterns', 'timbres'];
    const instruments = {};
    for (const c of song.clips) instruments[c.instrument] = (instruments[c.instrument] || 0) + 1;
    return {
      subgenre: engine.SUBGENRES[st.subgenre]?.name || st.style, style: st.style, bpm: st.bpm, key: `${NOTE_NAMES[st.tonic]} ${st.mode === 'major' ? 'major' : 'menor'}`,
      seconds: Math.round(secondsAtBar(song, st.bars)), bars: st.bars, base: song.base.instruments.slice(),
      sections: sections.map(sec => Object.assign({ where: label(sec), type: sec.type, lyrics: !!sec.lyrics?.trim() },
        ...fields.filter(f => sec[f] !== undefined).map(f => ({ [f]: sec[f] })))),
      instruments,
      resources: {
        opening: song.edges?.opening ?? null, closing: song.edges?.closing ?? null, middle: song.edges?.middle ?? null,
        stops: sections.filter(s => s.ending === 'stop').map(label),
        silences: sections.filter(s => ['break', 'silence'].includes(s.ending)).map(label),
        fades: sections.filter(s => s.fade).map(s => `${s.fade === 'in' ? 'entrada' : 'sortida'}: ${label(s)}`),
        colors: song.clips.filter(c => c.color).map(c => `${c.instrument} · ${engine.COLOR_FX[c.color] || c.color} · ${label(typeOf(c.start))}`)
      },
      where: bar => bar === null ? 'Tota la cançó' : `${label(typeOf(bar))} · compàs ${bar + 1} · ${Math.floor(secondsAtBar(song, bar) / 60)}:${String(Math.round(secondsAtBar(song, bar) % 60)).padStart(2, '0')}`
    };
  }
  function feedbackReport(engine, entries, now = Date.now()) {
    const songs = entries.filter(e => e && e.song).map(e => {
      const song = JSON.parse(JSON.stringify(e.song)), summary = describeSong(engine, song), where = summary.where;
      delete summary.where; delete song.libraryId;
      const comments = cleanComments(song.comments, song.settings.bars).map(c => ({ where: where(c.bar), bar: c.bar === null ? null : c.bar + 1,
        tag: COMMENT_TAGS[c.tag], mood: COMMENT_MOODS[c.mood], text: c.text, date: c.created ? new Date(c.created).toISOString() : null }));
      return { title: song.title, rating: e.rating || 0, created: e.created ? new Date(e.created).toISOString() : null, comments, summary, project: song };
    });
    return {
      format: 'skagenerator-feedback', version: 1, exported: new Date(now).toISOString(),
      about: 'Cançons del taller amb puntuació (0–5 estrelles), comentaris situats a la cançó, resum de les decisions del taller i projecte complet.',
      totals: { songs: songs.length, rated: songs.filter(s => s.rating).length, comments: songs.reduce((t, s) => t + s.comments.length, 0) },
      songs
    };
  }

  // Cançó automàtica: es componen tres candidates (amb tot el que sap fer el
  // taller) i es queda la que puntua millor.
  // ── Memòria de les últimes cançons ─────────────────────────────────
  // L'«empremta» d'una cançó: el que fa que dues cançons sonin semblants.
  function fingerprintOf(engine, song) {
    const st = song?.settings || {};
    let riff = null, riffContour;
    try {
      const phrase = engine.composeRiff((st.riffSeed ?? st.seed) >>> 0, st.style === 'punk', st.subgenre, st.skaArrangement);
      riff = JSON.stringify(phrase.rhythm);
      if (phrase.motif) riffContour = phrase.steps.slice(1, 4).join(',');
    } catch { /* sense riff */ }
    return { ...(Array.isArray(song?.pianoSkaAnalysis?.signatures)?{pianoSkaSignatures:song.pianoSkaAnalysis.signatures}:{}), subgenre: st.subgenre, style: st.style, bandProfile: st.bandProfile, key: `${st.tonic}:${st.mode}`, bpm: st.bpm, drums: st.groove?.drums, bass: st.groove?.bass, guitar: st.groove?.guitar,
      riff, riffContour, verse: song?.harmony?.verse, chorus: song?.harmony?.chorus, opening: song?.edges?.opening, closing: song?.edges?.closing,
      // (Els acords de l'estrofa i la tornada, en graus: amb la harmonia v3 n'hi ha prou amb la versió per saber-los.)
      ...(st.harmony === 3 ? progressionPrint(engine, song) : {}) };
  }
  function progressionPrint(engine, song) {
    const out = {};
    for (const type of ['verse', 'chorus']) {
      const sec = song.sections?.find(s => s.type === type && !s.form);
      if (!sec) continue;
      try {
        const part = { type, bars: sec.bars, energy: sec.energy ?? 50, revision: song.harmony?.[type] || 1, variantIndex: ((song.harmony?.[type] || 1) - 1) % 5, instruments: [], ...(sec.pianoSka?{pianoSka:sec.pianoSka}:{}) };
        out[`${type}Chords`] = engine.composeSongPart(song.settings, part).chords.slice(0, 4).map(ch => ch.symbol).join(' ');
      } catch { /* cançó antiga o incompleta */ }
    }
    return out;
  }
  // Semblança amb les últimes cançons (0 = cap, 1 = calcada a l'última), pesant més les més recents.
  function noveltyPenalty(print, recent) {
    const same = (a, b) => a !== undefined && a !== null && a === b ? 1 : 0;
    return recent.slice(0, 12).reduce((total, other, i) => {
      if (!other) return total;
      const sameSub = print.subgenre && print.subgenre === other.subgenre;
      const score = 5 * same(print.riff, other.riff) + 1.4 * same(print.riffContour, other.riffContour) + same(print.key, other.key) + (Math.abs((print.bpm || 0) - (other.bpm || 0)) <= 4 ? .5 : 0)
        + .4 * same(print.drums, other.drums) + .4 * same(print.bass, other.bass) + .3 * same(print.guitar, other.guitar)
        + (sameSub ? .7 * same(print.verse, other.verse) + .9 * same(print.chorus, other.chorus) : 0)
        + .3 * same(print.opening, other.opening) + .3 * same(print.closing, other.closing)
        // (Mateixos acords, en graus, encara que sigui en un altre subgènere: sona a la mateixa cançó.)
        + .8 * same(print.verseChords, other.verseChords) + same(print.chorusChords, other.chorusChords);
      const weight = .85 ** i * (sameSub ? 1 : print.style === other.style ? .5 : .2);
      return total + weight * score / 6.3;
    }, 0);
  }
  // ── Batucada ───────────────────────────────────────────────────────
  // Cançons només de percussió (kit de batucada), amb la forma d'una batucada de carrer:
  // crida del repique i entrada de tots, ritme base, variacions, «paradinha» (només surdos,
  // agogô i xocalho), solo de repique, breques (cop de tots i silenci) i cop final.
  // Cada ritme té el seu tempo (el compàs de 16 caselles són dos compassos de 2/4).
  const BATUCADA_STYLES = {
    samba: { bpm: [124, 144], weight: 3 },
    reggae: { bpm: [106, 118], weight: 2 },
    ijexa: { bpm: [108, 122], weight: 1 },
    // Ritmes brasilers amb una altra base de surdos i bombo, perquè les cançons no sonin totes iguals.
    maracatu: { bpm: [96, 112], weight: 2 },
    baiao: { bpm: [112, 128], weight: 2 },
    funk: { bpm: [100, 112], weight: 2 },
    // Percudium: més lent i molt dens, sense canvis de ritme (el groove és el protagonista).
    percudium: { bpm: [94, 102], weight: 2, alone: true }
  };
  const BATUCADA_TITLES = [['Tambors', 'Batec', 'Cercavila', 'Rua', 'Carnaval', 'Repicada', 'Tabalada', 'Pells', 'Surdos', 'Xaranga'],
    ['de la plaça', 'del barri', 'de mitjanit', 'al carrer', 'de foc', 'del port', 'de la Rambla', 'sense fre', 'de festa major', 'del sud']];
  // Figures de solo del repique: denses, amb accents desplaçats.
  const REPIQUE_SOLOS = ['1011011010110111', '1111101110111011', '1011101101101111', '1101101101011011'];
  // Compassos de l'inici escollit: els que fan uns 6 segons al tempo de la cançó (entre 2 i 4).
  const openingBars = bpm => Math.max(2, Math.min(4, Math.round(6 * bpm / 240)));
  // Inici compost sense haver d'editar cops: es tria el timbal de fons, un ritme fet i un patró de xiulets.
  // Ritmes del timbal (setze caixetes per compàs, el mateix a tots els compassos de l'inici).
  const OPENING_RHYTHMS = [
    ['negres', 'Negres (un cop a cada temps)', '1000100010001000'], ['samba', 'Samba', '1000101010001010'],
    ['samba2', 'Samba amb síncopa', '1001101010011010'], ['marxa', 'Marxa', '1000100010101010'],
    ['corxeres', 'Corxeres', '1010101010101010'], ['reggae', 'Samba-reggae', '1000000010001000'],
    ['ijexa', 'Ijexá', '1010110101011010'], ['maracatu', 'Maracatu', '1000001000100010'],
    ['baiao', 'Baião', '1001001010010010'], ['funk', 'Samba-funk', '1000000010100000'],
    ['clau', 'Clau', '1001001000101000'], ['sincopat', 'Sincopat', '1001001001001010'],
    ['contratemps', 'Contratemps', '0010001000100010'], ['galop', 'Galop', '1011101110111011'],
    ['semicorxeres', 'Semicorxeres (redoble continu)', '1111111111111111']
  ];
  // Patrons de xiulets del mestre: [compàs ('first' el primer, 'prev' el penúltim, 'last' l'últim), caixeta, curt o llarg].
  // Els llargs duren temps i mig. Cada xiulet s'ajusta al cop del timbal més proper (vegeu openingFrom).
  const OPENING_WHISTLES = [
    ['dos-curts-llarg', 'Dos curts i un llarg', [['last', 0, 'short'], ['last', 4, 'short'], ['last', 8, 'long']]],
    ['llarg-dos-curts', 'Un llarg i dos curts', [['last', 0, 'long'], ['last', 8, 'short'], ['last', 12, 'short']]],
    ['llarg', 'Un llarg a l’inici', [['first', 0, 'long']]],
    ['llarg-compte', 'Un llarg i el compte de quatre', [['first', 0, 'long'], ['last', 0, 'short'], ['last', 4, 'short'], ['last', 8, 'short'], ['last', 12, 'short']]],
    ['compte', 'Compte de quatre curts', [['last', 0, 'short'], ['last', 4, 'short'], ['last', 8, 'short'], ['last', 12, 'short']]],
    ['tres-curts', 'Tres curts abans d’entrar', [['last', 8, 'short'], ['last', 10, 'short'], ['last', 12, 'short']]],
    ['dos-llargs', 'Dos llargs', [['first', 0, 'long'], ['last', 8, 'long']]],
    ['pregunta', 'Pregunta i resposta', [['first', 0, 'long'], ['first', 8, 'short'], ['first', 10, 'short'], ['last', 8, 'long']]],
    ['crida', 'Crida de samba (curt, curt, llarg a cada compàs)', [['prev', 0, 'short'], ['prev', 2, 'short'], ['prev', 4, 'long'], ['last', 0, 'short'], ['last', 2, 'short'], ['last', 4, 'long']]],
    ['cap', 'Sense xiulets', []]
  ];
  // ── Ritme gravat amb la veu («ta ta ta taaa») ─────────────────────
  // extractVoiceRhythm: de l'àudio (mono, mostres en coma flotant) als cops: on comença cada «ta» (pujades de
  // l'envolupant), la seva força (fluix, normal o fort, respecte del més fort) i si és llarg. El tempo és el que fa
  // encaixar millor els intervals entre cops a la graella de semicorxeres (entre 80 i 150 BPM, preferint els
  // propers a 120), i cada cop s'hi col·loca. La frase dura un o dos compassos. El timbal: amb molts cops seguits,
  // caixa o repique (segons el to de la veu); amb pocs, bombo, surdo o tabal (veu greu, mitjana o aguda).
  function extractVoiceRhythm(samples, rate) {
    const hop = Math.max(1, Math.round(rate * .01)), frames = Math.floor(samples.length / hop), env = new Float32Array(frames);
    for (let f = 0; f < frames; f++) { let e = 0; for (let i = f * hop; i < (f + 1) * hop; i++) e += samples[i] * samples[i]; env[f] = Math.sqrt(e / hop); }
    const sorted = Float32Array.from(env).sort(), floor = sorted[Math.floor(frames * .3)] || 0, top = sorted[Math.floor(frames * .98)] || 0;
    if (!top || top < floor * 3 || top < .005) return null;
    const threshold = Math.max(floor * 3, top * .12);
    // Inicis: on l'envolupant puja de cop (respecte del mínim dels últims 40 ms) per sobre del llindar, i com a mínim
    // 60 ms després de l'anterior (així també es detecten els «tatata» seguits, sense silenci entre mig).
    const hits = [];
    for (let f = 4; f < frames - 1; f++) {
      const before = Math.min(env[f - 1], env[f - 2], env[f - 3], env[f - 4]), rise = env[f] - before;
      if (env[f] < threshold || rise < top * .07 || env[f] < before * 1.35) continue;
      if (hits.length && f - hits.at(-1).frame < 6) continue;
      // Força: el màxim dels primers 80 ms. Durada i to: de la vocal (a partir dels 30 ms, després de la consonant).
      let peak = 0, vowel = 0;
      for (let g = f; g < Math.min(frames, f + 8); g++) peak = Math.max(peak, env[g]);
      for (let g = f + 3; g < Math.min(frames, f + 10); g++) vowel = Math.max(vowel, env[g]);
      let end = f + 3;
      while (end < frames - 1 && env[end] > vowel * .4) end++;
      let zc = 0; const a = Math.min(samples.length - 1, (f + 3) * hop), b = Math.min(samples.length - 1, a + Math.round(rate * .05));
      for (let i = a + 1; i <= b; i++) if ((samples[i - 1] < 0) !== (samples[i] < 0)) zc++;
      hits.push({ frame: f, time: f * hop / rate, peak, length: (end - f) * hop / rate, pitch: zc * rate / 2 / Math.max(1, b - a) });
    }
    if (hits.length < 2) return null;
    // (Un cop no dura més enllà de l'inici del següent: als «tatata» seguits, la vocal d'un s'encavalca amb l'altre.)
    hits.forEach((h, i) => { if (hits[i + 1]) h.length = Math.min(h.length, hits[i + 1].time - h.time); });
    // Tempo: la graella de semicorxeres que deixa els cops més a prop, tots alhora (no interval a interval: així els
    // petits errors de temps d'una persona no s'acumulen). Per a cada tempo es prova d'on surt la graella (petits
    // desplaçaments del primer cop) i es tria el que deixa menys error; a igualtat, el més proper a 120 BPM.
    const times = hits.map(h => h.time - hits[0].time);
    let best = null;
    for (let bpm = 80; bpm <= 150; bpm++) {
      const step = 60 / bpm / 4;
      for (let shift = -.3; shift <= .3001; shift += .1) {
        let error = 0;
        const slots = new Set();
        for (const t of times) { const x = t / step + shift, n = Math.round(x); error += Math.abs(x - n); slots.add(n); }
        // (Dos cops a la mateixa caixeta no pot ser: penalitza.)
        const score = error / times.length + (times.length - slots.size) * .5 + Math.abs(bpm - 120) / 900;
        if (!best || score < best.score) best = { bpm, step, shift, score };
      }
    }
    // Posicions a la graella (cada cop en una semicorxera pròpia), comptades des del primer cop.
    const steps = [];
    const first = Math.round(best.shift);
    for (const t of times) {
      let at = Math.round(t / best.step + best.shift) - first;
      if (steps.length && at <= steps.at(-1)) at = steps.at(-1) + 1;
      steps.push(at);
    }
    // Llargada de la frase: fins a l'últim cop (la cua d'un «taaa» final no la fa passar al compàs següent).
    const used = Math.ceil((steps.at(-1) + 1) / 4) * 4, length = used <= 16 ? 16 : 32;
    const strongest = Math.max(...hits.map(h => h.peak));
    const notes = hits.map((h, i) => ({ step: steps[i], strength: h.peak / strongest > .78 ? 3 : h.peak / strongest < .5 ? 1 : 2, long: h.length / best.step >= 2.5 }))
      .filter(n => n.step < length);
    const pitch = hits.reduce((t, h) => t + h.pitch, 0) / hits.length, density = notes.length / (length / 4);
    const row = density >= 2.2 ? (pitch > 900 ? 4 : 3) : pitch < 450 ? 11 : pitch < 650 ? 0 : 10;
    return { bpm: best.bpm, length, notes, row, pitch: Math.round(pitch) };
  }
  // L'inici a partir del ritme gravat: la frase (un o dos compassos) es repeteix tres vegades si és d'un compàs i dues si
  // és de dos, amb la força de cada cop, i un sol xiulet llarg abans d'acabar (a la segona meitat de l'últim compàs).
  function voiceOpening(rhythm, { row = rhythm.row, level = 3, whistleLevel = 4 } = {}) {
    const bars = rhythm.length / 16, reps = bars === 1 ? 3 : 2, steps = [], accents = [];
    for (let rep = 0; rep < reps; rep++) for (let b = 0; b < bars; b++) {
      let hit = '', accent = '';
      for (let step = 0; step < 16; step++) {
        const note = rhythm.notes.find(n => n.step === b * 16 + step);
        hit += note ? '1' : '0'; accent += note ? String(note.strength) : '0';
      }
      steps.push(hit); accents.push(accent);
    }
    return { row, steps, accents, whistles: [[steps.length - 1, 8, 'long']], roll: false, level, whistleLevel };
  }
  // Construeix l'inici (vegeu engine.validBatucadaOpening) a partir de les tries: timbal (fila), ritme, redoble
  // final i patró de xiulets. Els xiulets es col·loquen on cau un cop del timbal (a la mateixa caixeta o la més
  // propera, fins a dues), perquè sonin junts amb el fons sigui quin sigui el ritme.
  function openingFrom(engine, { row = 0, rhythm = 'samba', roll = true, whistles = 'dos-curts-llarg', level = 3, whistleLevel = 4 } = {}, bpm = 120) {
    const bars = openingBars(bpm), figure = (OPENING_RHYTHMS.find(([key]) => key === rhythm) || OPENING_RHYTHMS[1])[2];
    const pattern = (OPENING_WHISTLES.find(([key]) => key === whistles) || OPENING_WHISTLES[0])[2];
    const barOf = ref => ref === 'first' ? 0 : ref === 'prev' ? Math.max(0, bars - 2) : bars - 1;
    const hitsOf = bar => roll && bar === bars - 1 ? engine.OPENING_ROLL : figure;
    // (Si el cop més proper ja té xiulet, aquest es queda a la seva caixeta, que també cau a la graella del ritme.)
    const placed = new Map();
    for (const [ref, step, kind] of pattern) {
      const bar = barOf(ref), hits = hitsOf(bar), free = at => at >= 0 && at < 16 && !placed.has(`${bar}:${at}`);
      let at = [0, 1, -1, 2, -2].map(d => step + d).find(n => free(n) && hits[n] === '1');
      if (at === undefined) at = [0, 1, -1, 2, -2].map(d => step + d).find(free);
      if (at !== undefined) placed.set(`${bar}:${at}`, [bar, at, kind]);
    }
    return { row, steps: Array.from({ length: bars }, () => figure), whistles: [...placed.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]), roll: !!roll, level, whistleLevel };
  }
  function createBatucadaSong(engine, options = {}) {
    const seed = (options.seed >>> 0) || 1, r = rng(seed), pick = list => list[Math.floor(r() * list.length)];
    const rhythms = Object.keys(BATUCADA_STYLES).filter(key => engine.BATUCADA_RHYTHMS[key]);
    // El ritme triat, o un a l'atzar (segons el pes de cada un) diferent de l'anterior.
    let rhythm = engine.BATUCADA_RHYTHMS[options.rhythm] ? options.rhythm : null;
    if (!rhythm) {
      const pool = rhythms.filter(key => key !== options.avoidRhythm);
      const total = pool.reduce((n, key) => n + BATUCADA_STYLES[key].weight, 0);
      let roll = r() * total;
      rhythm = pool.find(key => (roll -= BATUCADA_STYLES[key].weight) < 0) || pool[0];
    }
    // (Un tempo triat es manté dins del de l'estil; la tirada es fa igualment perquè la resta de la cançó no canviï.)
    const [low, high] = BATUCADA_STYLES[rhythm].bpm, drawn = low + Math.floor(r() * (high - low + 1));
    const bpm = Number.isInteger(options.bpm) ? Math.max(low, Math.min(high, options.bpm)) : drawn;
    // Inici escollit (vegeu openingBars): uns 6 segons amb l'instrument, el ritme i els xiulets triats.
    const opening = options.opening && engine.validBatucadaOpening(options.opening) ? options.opening : null;
    if (options.opening && !opening) throw new Error('Inici de batucada no vàlid');
    // La cuíca de la graella no sona: la cuíca només toca als seus arranjaments (solos de cuíca).
    // Al Percudium, la caixa (contínua) no canvia: la densitat és el seu caràcter.
    const variation = (key = rhythm) => engine.generateBatucadaPattern(key, Math.floor(r() * 4294967295) + 1)
      .map((row, i) => i === 8 ? '0'.repeat(16) : i === 3 && BATUCADA_STYLES[key]?.alone ? engine.BATUCADA_RHYTHMS[key].steps[3] : row);
    const base = variation(), groove = variation();
    const solo = variation(); solo[4] = pick(REPIQUE_SOLOS);
    // Canvis de ritme: la cançó passa per un o dos ritmes més (cadascun amb el seu tempo) i torna al principal.
    const alone = !!BATUCADA_STYLES[rhythm].alone;
    // (El Percudium també canvia de ritme, però manté el seu tempo i el seu so.)
    const others = shuffle(rhythms.filter(key => key !== rhythm && !BATUCADA_STYLES[key].alone), r).slice(0, r() < .5 ? 2 : 1);
    const otherPattern = Object.fromEntries(others.map(key => [key, variation(key)]));
    const tempoOf = key => { if (alone) return bpm; const [a, b] = BATUCADA_STYLES[key].bpm; return Math.max(a, Math.min(b, bpm)); };
    // Algunes cançons són compactes: convenções en què tota la batucada toca la mateixa figura, molt junta.
    const compact = r() < .35;
    // Cuíca: només als solos de cuíca, amb les frases enregistrades (cadenes de cops). El primer solo fa
    // servir la cadena principal de la cançó i els altres alternen amb les altres cadenes.
    const chains = shuffle(engine.CUICA_CHAINS.map((_, i) => i), r), chain = chains[0];
    const otherChain = () => chains[1 + Math.floor(r() * (chains.length - 1))];
    // Banda: cada peça doblada o triplicada (dos o tres músics), perquè soni com una batucada de debò.
    const band = alone || r() >= .35 ? 3 : 2;
    // Durada: entre 2 i 4 minuts (o la que es demani), sense passar dels límits de la cançó.
    const minutes = Math.max(1.5, Math.min(5, options.minutes ?? 2 + r() * 2));
    const barSeconds = 240 / bpm, target = Math.min(240, Math.round(minutes * 60 / barSeconds));
    const openingBlock = () => ({ type: 'intro', bars: opening.steps.length, energy: 90, pattern: base, rhythm, opening });
    const plan = [opening ? openingBlock() : { type: 'intro', bars: 4, energy: 84, pattern: base, rhythm }];
    // Forma Short: inici curt, el groove, un canvi de ritme, un respir de dos compassos (aturada), una convenção de
    // tots, un altre canvi de ritme i la tornada final al màxim. Blocs de 4 i 8 compassos (cada ritme dura poc: la
    // cançó no para de moure's) i, si cal, se n'afegeixen o s'escurcen fins que tot plegat (amb el final de quatre
    // compassos) dura entre 60 i 90 segons. Intensa (energia alta) però no esgotadora (el respir del mig).
    function shortPlan() {
      const first = opening ? openingBlock() : alone ? { type: 'intro', bars: 2, energy: 94, pattern: base, rhythm, intro: r() < .5 ? 'caixa' : 'repique' }
        : { type: 'intro', bars: 2, energy: 90, pattern: base, rhythm };
      const one = others[0], two = others[1] ?? others[0];
      const body = [
        { type: 'verse', bars: 8, energy: 92, pattern: base, rhythm },
        { type: 'chorus', bars: 8, energy: 96, pattern: otherPattern[one], rhythm: one },
        { type: 'bridge', bars: 2, energy: 62, pattern: base, rhythm, ending: pick(['break', 'stop', 'silence']) },
        { ...soloBlock('dialog'), bars: 4, turn: 1 },
        { type: 'chorus', bars: 8, energy: 98, pattern: otherPattern[two], rhythm: two },
        { type: 'chorus', bars: 8, energy: 100, pattern: groove, rhythm }
      ];
      // (De vegades la convenção va abans del primer canvi de ritme: no totes les Short tenen el mateix ordre.)
      if (r() < .4) body.splice(1, 0, ...body.splice(3, 1));
      const secondsOf = list => [...list, { bars: 4, rhythm }].reduce((t, b) => t + b.bars * 240 / tempoOf(b.rhythm), 0);
      // Massa llarga: s'escurcen els blocs de vuit (primer els del mig) i, si cal, el respir passa a fer-se amb la convenção.
      for (const i of [1, 4, 0, 5]) if (secondsOf([first, ...body]) > 88) body[i].bars = 4;
      if (secondsOf([first, ...body]) > 90) body.splice(3, 1);
      // Massa curta: un canvi de ritme més abans de la tornada final.
      for (let k = 0; secondsOf([first, ...body]) < 62 && k < 4; k++) body.splice(body.length - 1, 0, { type: 'chorus', bars: 4, energy: 96, pattern: otherPattern[others[k % others.length]], rhythm: others[k % others.length] });
      // De vegades, un solo curt (un instrument sol o amb fons) abans de la tornada final, si hi cap.
      if (sr() < .6) {
        const block = { ...soloBlock('bed'), bars: 4 };
        body.splice(body.length - 1, 0, block);
        if (secondsOf([first, ...body]) > 90) body.splice(body.indexOf(block), 1);
      }
      return [first, ...body];
    }
    // Entre volta i volta: canvi de ritme, paradinha, solo de repique, solo de cuíca o convenção.
    const change = others.map(key => () => ({ type: 'verse', bars: 8, energy: 90, pattern: otherPattern[key], rhythm: key }));
    // Solo de cuíca: les frases enregistrades, amb la batucada al darrere.
    // (Ja no hi ha solos de cuíca: al seu lloc, solos d'instruments amb fons de surdos o de bombo.)
    const cuicaSolo = () => soloBlock();
    // La paradinha (només surdos, agogô, caixa i xocalho) és curta i surt poc: la batucada no s'apaga.
    let paradinhas = 0;
    const extras = [
      ...change, ...change, ...(alone ? [() => ({ type: 'verse', bars: 8, energy: 92, pattern: variation(), rhythm })] : []),
      () => paradinhas++ ? (change[0] || (() => ({ type: 'solo', bars: 8, energy: 92, pattern: solo, rhythm })))() : { type: 'bridge', bars: 2, energy: 44, pattern: base, rhythm, ending: r() < .5 ? 'break' : 'stop' },
      () => ({ type: 'solo', bars: 8, energy: 92, pattern: solo, rhythm }),
      cuicaSolo, cuicaSolo, () => soloBlock(), () => soloBlock(),
      ...(compact ? [0, 1, 2].map(() => () => ({ type: 'verse', bars: 4, energy: 94, pattern: groove, rhythm, ending: 'break' })) : [])
    ];
    // Solos d'instruments (amb un generador a part: la resta de la cançó no canvia): sempre amb el fons dels surdos o del
    // bombo. Un solista (8 compassos) o dos o tres d'enllaçats que dialoguen passant-se la paraula (8 compassos).
    // Només hi toquen instruments que sonen a la cançó, i mai la cuíca. Tots junts, al final del solo, només dos cops.
    const sr = rng(seed ^ 0x5010ab);
    const soloists = [3, 4, 5, 6, 7, 10].filter(row => base[row]?.includes('1'));
    const bomboBed = base[11]?.includes('1');
    let soloCount = 0;
    const soloBlock = (kind = soloCount++ % 3 === 1 ? 'bed' : 'dialog') => {
      const players = shuffle(soloists, sr).slice(0, kind === 'dialog' ? (sr() < .5 ? 2 : 3) : 1);
      const bed = bomboBed && sr() < .5 ? 'bombo' : 'surdos';
      return { type: 'solo', bars: 8, energy: 88, pattern: base, rhythm, solos: { players, bed, turn: kind === 'dialog' && sr() < .6 ? 1 : 2 } };
    };
    let bars = 4, round = 0, last = null;
    // Percudium: forma pròpia. Comença amb la caixa o el repique fent un ritme i, alhora, el xiulet del mestre
    // (dos curts i un de llarg), uns 5 segons; després entren tots alhora (sense cuíca: al Percudium no n'hi ha).
    // Diàlegs en què el grup que parla puja el volum i el que replica també (entre dos grups o afegint-n'hi un
    // tercer), aturades i represes amb tota la potència, canvis de ritme (amb el mateix tempo) i un final de
    // tots els instruments al màxim volum.
    // Short: 60–90 segons, intensa i amb canvis de ritme, però amb un respir al mig perquè no cansi (vegeu shortPlan).
    if (options.short) {
      plan.splice(0, plan.length, ...shortPlan());
      bars = Infinity; // (cap volta més)
    }
    if (alone && !options.short) {
      plan.length = 0;
      const soloIntro = r() < .5 ? 'caixa' : 'repique';
      plan.push(opening ? openingBlock() : { type: 'intro', bars: 2, energy: 92, pattern: base, rhythm, intro: soloIntro });
      bars = plan[0].bars;
      let dialogs = Math.floor(r() * 3), changes = 0;
      const dialog = (pattern, ending) => ({ type: 'bridge', bars: 8, energy: 92, pattern, rhythm, dialog: 1 + dialogs++ % 3, ending });
      const rhythmChange = () => { const key = others[changes++ % others.length]; return { type: 'verse', bars: 8, energy: 94, pattern: otherPattern[key], rhythm: key }; };
      const cycle = [
        () => ({ type: 'verse', bars: 8, energy: 92, pattern: base, rhythm }),
        () => ({ type: 'chorus', bars: 8, energy: 96, pattern: groove, rhythm }),
        () => dialog(groove, 'break'),
        () => ({ type: 'chorus', bars: 8, energy: 98, pattern: variation(), rhythm }),
        rhythmChange,
        () => ({ type: 'verse', bars: 4, energy: 96, pattern: groove, rhythm, ending: pick(['break', 'silence']) }),
        () => dialog(base, pick(['break', 'stop'])),
        () => ({ type: 'solo', bars: 8, energy: 94, pattern: solo, rhythm }),
        () => soloBlock(),
        rhythmChange,
        () => ({ type: 'chorus', bars: 8, energy: 100, pattern: groove, rhythm })
      ];
      for (let k = 0; bars + 4 < target && plan.length < 24; k++) {
        const block = cycle[k % cycle.length]();
        plan.push(block); bars += block.bars;
      }
      // Sempre hi ha algun canvi de ritme (també a les cançons curtes).
      if (!plan.some(block => block.rhythm !== rhythm)) { const block = rhythmChange(); plan.splice(Math.min(plan.length, 4), 0, block); bars += block.bars; }
    }
    // Es van afegint voltes fins a arribar a la durada (amb l'outro de quatre compassos).
    while (!alone && !options.short && bars + 4 < target && plan.length < 24) {
      plan.push({ type: 'verse', bars: 8, energy: (alone ? 88 : 84) + round * 3, pattern: base, rhythm });
      plan.push({ type: 'chorus', bars: 8, energy: 92 + round * 2, pattern: groove, rhythm });
      bars += 16;
      // Un o dos blocs entre volta i volta (sense repetir el mateix just després).
      for (let k = 0; k < (r() < .45 ? 2 : 1) && bars + 4 < target; k++) {
        // Una volta de cada dues comença amb un canvi de ritme; la segona volta, amb un solo de cuíca.
        let make = k === 0 && round % 2 === 0 && change.length ? change[(round / 2) % change.length] : k === 0 && round === 1 ? cuicaSolo : pick(extras);
        for (let tries = 0; make === last && tries < 5; tries++) make = pick(extras);
        last = make;
        const block = make(); plan.push(block); bars += block.bars;
      }
      round++;
    }
    // Totes les cançons llargues tenen almenys un moment de solos (després de la primera tornada).
    if (!options.short && !plan.some(block => block.solos)) {
      const at = plan.findIndex(block => block.type === 'chorus');
      if (at > 0) { const block = soloBlock(); plan.splice(at + 1, 0, block); bars += block.bars; }
    }
    // Una breca abans de l'última tornada.
    const lastChorus = plan.map(b => b.type).lastIndexOf('chorus');
    if (lastChorus > 1 && !plan[lastChorus - 1].ending && !plan[lastChorus - 1].solos) plan[lastChorus - 1].ending = r() < .5 ? 'break' : 'stop';
    const closing = alone ? 'hit' : pick(['hit', 'hit', 'ring', 'cold']);
    plan.push({ type: 'outro', bars: 4, energy: alone ? 100 : 98, pattern: groove, rhythm, ...(alone ? { finale: true } : {}) });
    // Moments clau, on la batucada puja molt: l'entrada de tots, la represa després de cada breca,
    // l'última tornada i el final. La resta de canvis de volum són petits.
    plan.forEach((block, i) => {
      const previous = plan[i - 1];
      block.peak = i === 1 || !!previous?.ending || i === lastChorus || block.type === 'outro' || block.type === 'chorus';
      block.master = i === 1 || !!previous?.ending || i === lastChorus || block.type === 'outro';
    });
    const id = `batucada-${seed.toString(36)}`, sections = [];
    let at = 0;
    plan.forEach((block, i) => {
      const next = plan[i + 1];
      const sec = { id: `${id}-s${i + 1}`, type: block.type, start: at, bars: block.bars, lyrics: '', energy: Math.max(10, Math.min(100, Math.round(block.energy))) };
      if (block.pattern !== base) sec.batucadaPattern = block.pattern.slice();
      if (block.ending) sec.ending = block.ending;
      if (block.type === 'outro' && closing !== 'hit') sec.closing = closing;
      if (tempoOf(block.rhythm) !== Math.max(100, bpm)) sec.bpm = tempoOf(block.rhythm);
      // El mestre xiula a l'inici i, com a senyal fort i llarg, abans de cada canvi de ritme (vegeu signal).
      // (Abans el mestre xiulava també abans de cada breca, al final i a l'atzar; ara només a l'inici. La tirada
      // es manté perquè la resta de la cançó no canviï.)
      const whistle = i === 0; r();
      // Abans d'un canvi de ritme, el mestre ho avisa amb un xiulet llarg i fort.
      const signal = !!next && next.rhythm !== block.rhythm;
      const fx = { ...(block.peak ? { peak: true } : {}), ...(whistle ? { whistle: true } : {}), ...(signal ? { signal: true } : {}), ...(block.tutti ? { tutti: block.tutti } : {}),
        ...(block.intro ? { intro: block.intro } : {}), ...(block.opening ? { opening: block.opening } : {}), ...(block.dialog ? { dialog: block.dialog } : {}), ...(block.solos ? { solos: block.turn ? { ...block.solos, turn: block.turn } : block.solos } : {}), ...(block.finale ? { finale: true } : {}),
        ...(block.cuica !== undefined && !block.tutti ? { cuica: block.cuica } : {}),
        // Contraritmes: a la meitat de les seccions fortes, el segon músic fa una altra figura.
        // (Al Percudium, a totes: ritmes diferents alhora.)
        ...(band > 1 && !block.tutti && !block.finale && !block.solos && block.energy >= 84 && block.type !== 'intro' && (alone || r() < .5) ? { counter: Math.floor(r() * 4) } : {}) };
      if (Object.keys(fx).length) sec.batucada = fx;
      // Als moments clau també puja el volum general de la secció.
      // (+1 dB: la batucada ja és molt plena i, més fort, el limitador hauria d'aixafar el final i els cops de tots.)
      if (block.master) sec.volumes = { master: 1 };
      sections.push(sec); at += block.bars;
    });
    // De vegades l'última tornada s'accelera una mica, com quan la batucada s'escalfa.
    const final = sections[lastChorus];
    if (final && r() < .4) { final.bpm = Math.min(high + 6, bpm + 4); sections.at(-1).bpm = final.bpm; }
    const taken = new Set((options.avoidTitles || []).map(t => String(t).toLowerCase()));
    let title = `${pick(BATUCADA_TITLES[0])} ${pick(BATUCADA_TITLES[1])}`;
    for (let tries = 0; taken.has(title.toLowerCase()) && tries < 40; tries++) title = `${pick(BATUCADA_TITLES[0])} ${pick(BATUCADA_TITLES[1])}`;
    // L'estil ska no baixa de 100 BPM: si el ritme va més lent (Percudium), cada secció porta el seu tempo.
    // Frase de la cançó (tabal, A A A B) i el seu final, que el repique recupera abans de cada tornada.
    // (Amb un generador a part: la resta de la cançó no canvia.)
    const own = rng(seed ^ 0x6d07a5), figure = engine.BATUCADA_MOTIFS[Math.floor(own() * engine.BATUCADA_MOTIFS.length)];
    const endings = engine.BATUCADA_ENDINGS.filter(e => e !== figure.slice(8));
    const motif = { figure, ending: endings[Math.floor(own() * endings.length)] };
    const settings = { style: 'ska', bpm: Math.max(100, bpm), tonic: 0, mode: 'major', seed, bars: at, timbres: { drums: 'batucada' },
      batucadaRhythm: rhythm, batucadaPattern: base, batucadaBand: band, batucadaSurdo3: 'improv', batucadaMotif: motif, countIn: !alone && !opening,
      // Percudium: brillant, amb més caixa, repique i tamborim, però amb els surdos al seu so original (sense retallar-ne els greus).
      // Les altres batucades, 2 dB per sota: amb tres músics per peça i el mode «foc», el final i els cops de tots
      // arribaven massa forts al limitador i es distorsionaven.
      mix: alone ? { drums: { low: 0, mid: 0, high: 2, volume: -3 } } : { drums: { low: 0, mid: 0, high: 0, volume: -3 } }, humanize: compact ? .1 : .3 };
    // Inici compost amb volums propis: tota la colla s'adapta al volum del timbal i els xiulets de la cançó, al del xiulet.
    if (opening?.level) settings.mix.drums.volume += [-9, -5, 0, 2, 4][opening.level - 1];
    if (opening?.whistleLevel) settings.batucadaWhistleLevel = opening.whistleLevel;
    return { version: 3, title, settings, base: { instruments: ['drums'], revision: 1, generated: true }, harmony: {}, sections, clips: [] };
  }
  // Una cançó és de batucada si només hi sona el kit de batucada.
  const isBatucadaSong = song => song?.settings?.timbres?.drums === 'batucada' && Array.isArray(song?.base?.instruments)
    && song.base.instruments.length === 1 && song.base.instruments[0] === 'drums' && !(song.clips || []).length;

  // Candidats per comparar la melodia en una tornada real del mateix projecte.
  function melodyTestVariants(engine, settings, part, bars, seed) {
    const modes = Object.entries(part.lineModes || {}).filter(([, mode]) => mode === 'theme' || mode === 'riff');
    if (!modes.length) return [];
    const signatures = new Set(), variants = [];
    for (let i = 0; i < 32 && variants.length < 3; i++) {
      const riffSeed = ((seed + Math.imul(i, 2654435761)) >>> 0) || 1;
      const spec = engine.composeSongPart({ ...settings, riffSeed }, part);
      const notes = Object.fromEntries(modes.flatMap(([instrument]) => {
        const ranges = spec.ranges[instrument] || [[0, bars]];
        const line = spec.lines[instrument]?.filter(([bar]) => bar < bars && ranges.some(([start, end]) => bar >= start && bar < end));
        return line?.length ? [[instrument, line]] : [];
      }));
      // Busquem inicis diferents que se sentin dins del fragment, encara que després coincideixin en la cadència.
      const opening = Object.values(notes).flatMap(line => line.filter(([bar]) => bar < 2));
      if (opening.length < 3) continue;
      const signature = JSON.stringify(opening.map(([bar, beat, pitch]) => [bar, beat, pitch]));
      if (signatures.has(signature)) continue;
      signatures.add(signature);
      variants.push({ riffSeed, notes });
    }
    return variants;
  }

  function createAutoSong(engine, key, options = {}) {
    if (key === 'pianoska') return pianoModule().createSong(engine, lineScore, options);
    const seed = (options.seed >>> 0) || 1, candidates = Math.max(1, Math.min(6, options.candidates ?? 3));
    // Empremtes de les últimes cançons (es calculen un sol cop per a tots els candidats).
    const recentPrints = options.recentPrints || (options.recent || []).map(entry => entry?.song ? fingerprintOf(engine, entry.song) : null);
    const bandProfile = options.bandProfiles && engine.SUBGENRES[key]?.style === 'ska'
      ? bandsModule().choose(key, recentPrints, rng(seed ^ 0xf4a61b3d)) : undefined;
    let best = null;
    for (let k = 0; k < candidates; k++) {
      const attempt = composeAuto(engine, key, { ...options, recentPrints, bandProfile, seed: k ? (Math.imul(seed, 2246822519) + Math.imul(k, 3266489917)) >>> 0 || 1 : seed });
      if (!best || attempt.score > best.score) best = attempt;
    }
    return best.song;
  }
  return { bandName, extractVoiceRhythm, voiceOpening, openingBars, OPENING_RHYTHMS, OPENING_WHISTLES, openingFrom, LEAD_ROLES, LEAD_SHARE, WIND_ROLES, windShareOf, BATUCADA_STYLES, createBatucadaSong, isBatucadaSong, PUNK_LEAD_GUITARS, fingerprintOf, noveltyPenalty, createAutoSong, balanceProminentBass, parseLyricsSheet, lyricsPlan, GUITAR_SETUPS, lyricsTemplate, phrasesOf, chooseForm, formSimilarity, melodyTestVariants, designEdges, planHighlights, reinforceSlowdowns, densityBoost, sectionWeight, cleanComments, feedbackReport, describeSong, COMMENT_TAGS, COMMENT_MOODS, lineScore, harmonyScore, OPENINGS, CLOSINGS, MIDDLES, MELODIC };
});
