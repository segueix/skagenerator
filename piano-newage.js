// Piano · Relax-New Age: una peça infinita de piano.
// Es compon fragment a fragment (8 compassos, uns 25–35 s) mentre sona l'anterior. Cada fragment té una
// melodia nova que neix del motiu de l'anterior (el varia: interval, ritme, inversió), comença a prop de
// l'última nota que ha sonat i continua l'harmonia on l'havia deixada. La peça evoluciona: l'energia puja i
// baixa a onades (acords oberts → arpegis → arpegis amplis amb la melodia en octaves), i cada pocs
// fragments modula a una tonalitat veïna passant per la seva dominant, de vegades amb un canvi de compàs i de tempo.
// Els fragments es renderitzen amb el piano vertical gravat (VSCO 2 CE) i un pad càlid, i s'encadenen al
// mateix rellotge d'àudio: la cua de reverberació de cada fragment sona damunt de l'inici del següent.
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PianoNewAge = api; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // Noms de les notes: amb diesis a les tonalitats de diesis i amb bemolls a la resta (Do major: Si♭).
  const SHARPS = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
  const FLATS = ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
  const flatKey = key => !(key.mode === 'major' ? [2, 4, 7, 9, 11] : [1, 4, 6, 8, 11]).includes(key.tonic);
  const NAMES = FLATS;
  const noteName = (pitch, key) => (key && !flatKey(key) ? SHARPS : FLATS)[pitch];
  const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
  const BARS = 8;
  const GENRE = { key: 'relax-new-age', name: 'Relax-New Age' };
  const pc = x => ((x % 12) + 12) % 12;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function rng(seed) {
    let a = seed >>> 0 || 1;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const pick = (r, list) => list[Math.floor(r() * list.length)];
  function weighted(r, table) {
    const entries = Object.entries(table).filter(([, w]) => w > 0);
    let total = entries.reduce((s, [, w]) => s + w, 0), x = r() * total;
    for (const [key, w] of entries) { x -= w; if (x <= 0) return key; }
    return entries[entries.length - 1][0];
  }

  // ── Harmonia ─────────────────────────────────────────────────────────
  // Graus de cada mode: distància a la tònica i colors d'acord (intervals des de la fonamental).
  const MAJ7 = [0, 4, 7, 11], ADD9 = [0, 4, 7, 14], M7 = [0, 3, 7, 10], M9 = [0, 3, 7, 10, 14], MADD9 = [0, 3, 7, 14], SUS4 = [0, 5, 7, 14], SUS2 = [0, 2, 7, 12];
  const DEGREES = {
    major: { I: [0, [ADD9, MAJ7, SUS2]], ii: [2, [M7, M9]], iii: [4, [M7]], IV: [5, [MAJ7, ADD9]], V: [7, [SUS4, ADD9]], vi: [9, [M7, M9, MADD9]], bVII: [10, [ADD9]] },
    minor: { i: [0, [M9, MADD9, M7]], bIII: [3, [MAJ7, ADD9]], iv: [5, [M7, M9]], v: [7, [M7]], bVI: [8, [MAJ7, ADD9]], bVII: [10, [ADD9, SUS2]] }
  };
  const MOVES = {
    major: { I: { IV: 3, vi: 3, V: 2, ii: 1.5, iii: 1, bVII: .6 }, ii: { V: 3, IV: 1.5, vi: 1, I: .7 }, iii: { vi: 3, IV: 2.5, ii: .8 },
      IV: { I: 2.5, V: 2, ii: 1, vi: 1.6, iii: .6 }, V: { vi: 2.5, I: 2.5, IV: 1.5 }, vi: { IV: 3, ii: 1.5, V: 1.5, iii: 1, I: 1 }, bVII: { IV: 2, I: 2 } },
    minor: { i: { bVI: 3, bVII: 2, iv: 2, bIII: 2, v: 1 }, bIII: { bVII: 2, bVI: 2, iv: 1.5, i: 1 }, iv: { bVII: 2, i: 2, bVI: 1, v: 1 },
      v: { bVI: 2.5, i: 2, iv: 1 }, bVI: { bVII: 3, bIII: 2, i: 1.5, iv: 1.5 }, bVII: { i: 3, bIII: 2, bVI: 1 } }
  };
  // On ha de caure la frase: al compàs 4 (semicadència), al 8 (acord que demana continuar) i on comença.
  const CADENCE = {
    major: { mid: ['V', 'IV', 'iii', 'ii'], end: ['V', 'IV', 'ii', 'bVII'], start: ['I', 'vi', 'IV'] },
    minor: { mid: ['v', 'bVII', 'iv', 'bVI'], end: ['bVII', 'v', 'iv', 'bVI'], start: ['i', 'bVI', 'bIII', 'iv'] }
  };
  const TONIC = { major: 'I', minor: 'i' };
  const QUALITY = tones => {
    const key = tones.join(',');
    return { '0,4,7,11': 'maj7', '0,4,7,14': 'add9', '0,3,7,10': 'm7', '0,3,7,10,14': 'm9', '0,3,7,14': 'm(add9)', '0,5,7,14': 'sus4', '0,2,7,12': 'sus2', '0,4,7': '', '0,4,7,10': '7' }[key] ?? '';
  };
  const chordLabel = chord => `${noteName(chord.root, chord.key)}${chord.quality ? ' ' + chord.quality : ''}`;
  function makeChord(key, degree, r, keep) {
    const [offset, colors] = DEGREES[key.mode][degree];
    const tones = keep && DEGREES[key.mode][degree][1].includes(keep) ? keep : pick(r, colors);
    return { degree, root: pc(key.tonic + offset), tones, quality: QUALITY(tones), key: { ...key } };
  }
  // Progressió de 8 compassos amb les cadències al seu lloc i que continuï des de l'acord anterior.
  function progression(r, mode, from) {
    const moves = MOVES[mode], cad = CADENCE[mode];
    for (let attempt = 0; attempt < 400; attempt++) {
      const list = [];
      const starts = cad.start.filter(d => !from || moves[from]?.[d]);
      let degree = from ? weighted(r, Object.fromEntries(starts.map(d => [d, moves[from][d]]))) : TONIC[mode];
      list.push(degree);
      for (let bar = 1; bar < BARS; bar++) { degree = weighted(r, moves[degree]); list.push(degree); }
      if (!cad.mid.includes(list[3]) || !cad.end.includes(list[7])) continue;
      if (list[4] !== list[0] && r() < .5) continue; // la segona frase sol tornar a començar com la primera
      if (new Set(list).size < 3) continue;
      return list;
    }
    return mode === 'major' ? ['I', 'V', 'vi', 'IV', 'I', 'iii', 'IV', 'V'] : ['i', 'bVI', 'bIII', 'bVII', 'i', 'iv', 'bVI', 'bVII'];
  }
  // Varia una progressió coneguda (un o dos acords) sense trencar les cadències ni l'encadenament.
  function varyProgression(r, mode, list, from) {
    const moves = MOVES[mode], cad = CADENCE[mode];
    for (let attempt = 0; attempt < 60; attempt++) {
      const next = list.slice();
      const changes = 1 + (r() < .4 ? 1 : 0);
      for (let n = 0; n < changes; n++) {
        const bar = 1 + Math.floor(r() * (BARS - 1));
        const before = next[bar - 1];
        next[bar] = weighted(r, moves[before]);
      }
      const ok = next.every((d, i) => i === 0 || moves[next[i - 1]][d]) && cad.mid.includes(next[3]) && cad.end.includes(next[7]) && (!from || moves[from]?.[next[0]]);
      if (ok) return next;
    }
    return list;
  }

  // ── Melodia ──────────────────────────────────────────────────────────
  // Ritmes d'un compàs (en temps; negatiu = silenci). Cap nota no passa de 3 temps (el piano gravat dura ~2,6 s).
  const CELLS = {
    4: { flow: [[2, 1, 1], [1, 1, 2], [1.5, .5, 2], [1, .5, .5, 2], [.5, .5, 1, 2], [1, 1, 1, 1], [1.5, .5, 1, 1], [1, 2, 1], [2, .5, .5, 1], [.5, 1, .5, 2]],
      calm: [[2, 2], [3, 1], [2, 1, 1], [1.5, .5, 2], [1, 3]],
      half: [[1, 1, 2], [2, 2], [1.5, .5, 2], [.5, .5, 1, 2], [3, 1]],
      end: [[3, -1], [2, 1, -1], [2, -2], [1, 2, -1], [1.5, .5, -2]] },
    3: { flow: [[2, 1], [1, 1, 1], [1.5, .5, 1], [1, 2], [.5, .5, 2], [1, .5, .5]],
      calm: [[2, 1], [3], [1, 2]],
      half: [[1, 2], [2, 1], [.5, .5, 2], [3]],
      end: [[2, -1], [1, 1, -1], [3]] }
  };
  const noteCount = cell => cell.filter(d => d > 0).length;
  function randomSteps(r, count) {
    const steps = [0];
    const shape = r();
    for (let i = 1; i < count; i++) {
      const size = r() < .58 ? 1 : r() < .7 ? 2 : r() < .5 ? 0 : 3 + Math.floor(r() * 2);
      // Forma: arc (puja i baixa), descendent o ona.
      const up = shape < .45 ? i < count * .55 : shape < .75 ? r() < .3 : i % 3 !== 0;
      steps.push(up ? size : -size);
    }
    return steps;
  }
  function newMotif(r, meter, calm) {
    const pool = CELLS[meter][calm ? 'calm' : 'flow'];
    const cells = [pick(r, pool), pick(r, pool)];
    return { meter, cells, steps: randomSteps(r, noteCount(cells[0]) + noteCount(cells[1])) };
  }
  // Cada fragment, una melodia nova: el motiu de l'anterior amb una o dues transformacions.
  function mutateMotif(r, motif, calm) {
    const m = { meter: motif.meter, cells: motif.cells.map(c => c.slice()), steps: motif.steps.slice() };
    const ops = [];
    const count = 1 + (r() < .45 ? 1 : 0);
    for (let n = 0; n < count; n++) ops.push(weighted(r, { interval: 4, rhythm: 3, invert: 1.2, answer: 1.5 }));
    for (const op of ops) {
      if (op === 'interval') {
        for (let k = 0; k < 1 + Math.floor(r() * 2); k++) {
          const i = 1 + Math.floor(r() * Math.max(1, m.steps.length - 1));
          if (i < m.steps.length) m.steps[i] = clamp(m.steps[i] + (r() < .5 ? -1 : 1), -4, 4);
        }
      } else if (op === 'rhythm') {
        const bar = r() < .5 ? 0 : 1;
        const pool = CELLS[m.meter][calm ? 'calm' : 'flow'];
        let cell = pick(r, pool);
        for (let k = 0; k < 6 && cell.join() === m.cells[bar].join(); k++) cell = pick(r, pool);
        const before = noteCount(m.cells[0]);
        const old = bar === 0 ? m.steps.slice(0, before) : m.steps.slice(before);
        const fresh = randomSteps(r, noteCount(cell));
        const merged = fresh.map((s, i) => i < old.length && r() < .7 ? old[i] : s);
        m.cells[bar] = cell;
        m.steps = bar === 0 ? [...merged, ...m.steps.slice(before)] : [...m.steps.slice(0, before), ...merged];
        m.steps[0] = 0;
      } else if (op === 'invert') {
        m.steps = m.steps.map((s, i) => i ? -s : 0);
      } else {
        // Resposta: el segon compàs del motiu passa a ser el primer, i se'n fa un de nou.
        const pool = CELLS[m.meter][calm ? 'calm' : 'flow'];
        const before = noteCount(m.cells[0]);
        const tail = m.steps.slice(before);
        m.cells = [m.cells[1], pick(r, pool)];
        m.steps = [0, ...tail.slice(1), ...randomSteps(r, noteCount(m.cells[1]))].slice(0, noteCount(m.cells[0]) + noteCount(m.cells[1]));
        while (m.steps.length < noteCount(m.cells[0]) + noteCount(m.cells[1])) m.steps.push(r() < .5 ? 1 : -1);
      }
    }
    if (m.steps.join() === motif.steps.join() && m.cells.map(c => c.join()).join('|') === motif.cells.map(c => c.join()).join('|')) {
      const i = Math.max(1, m.steps.length - 1); m.steps[i] = clamp(m.steps[i] + (m.steps[i] > 0 ? -1 : 1), -4, 4);
    }
    return m;
  }
  // Graus de l'escala ↔ notes MIDI (grau 0 = la tònica al voltant del Do central).
  function scaleMap(key) {
    const scale = SCALES[key.mode], base = 60 + (key.tonic > 6 ? key.tonic - 12 : key.tonic);
    const toMidi = deg => base + 12 * Math.floor(deg / 7) + scale[((deg % 7) + 7) % 7];
    const toDeg = midi => {
      let best = 0, gap = Infinity;
      const guess = Math.round((midi - base) * 7 / 12);
      for (let d = guess - 3; d <= guess + 3; d++) { const g = Math.abs(toMidi(d) - midi); if (g < gap) { gap = g; best = d; } }
      return best;
    };
    return { toMidi, toDeg };
  }
  const chordPcs = chord => chord.tones.map(t => pc(chord.root + t));
  // Nota de l'acord més propera (preferint la direcció del moviment).
  function snapToChord(midi, chord, direction) {
    const pcs = chordPcs(chord);
    let best = midi, gap = Infinity;
    for (let m = midi - 4; m <= midi + 4; m++) {
      if (!pcs.includes(pc(m))) continue;
      const g = Math.abs(m - midi) + (direction && Math.sign(m - midi) === -Math.sign(direction) ? .4 : 0);
      if (g < gap) { gap = g; best = m; }
    }
    return best;
  }
  // Dissonància dura: mig to per sobre d'una nota de l'acord (p. ex. Fa damunt de Mi).
  const harsh = (midi, chord) => chordPcs(chord).some(p => pc(midi - p) === 1);

  // ── Estat de la peça ─────────────────────────────────────────────────
  function createState(seed = Math.floor(Math.random() * 2 ** 31)) {
    const r = rng(seed);
    const mode = r() < .72 ? 'major' : 'minor';
    const tonic = pick(r, mode === 'major' ? [0, 2, 3, 5, 7, 8, 10] : [2, 4, 7, 9, 0]);
    const meter = r() < .78 ? 4 : 3;
    return {
      seed: seed >>> 0, index: 0, key: { tonic, mode }, meter, bpm: 62 + Math.floor(r() * 12),
      chapter: 1, chapterLeft: 3 + Math.floor(r() * 3), progression: null, lastChord: null,
      motif: null, lastNote: null, register: 67, phase: -Math.PI / 2 + r() * .6, wave: 8 + r() * 5,
      pad: r() < .7, bass: null, pendingKey: null
    };
  }
  const keyName = key => `${noteName(key.tonic, key)} ${key.mode === 'major' ? 'major' : 'menor'}`;
  function nextKey(r, key) {
    const options = key.mode === 'major'
      ? [[5, 'major', 3], [7, 'major', 2.5], [9, 'minor', 2.5], [2, 'major', 1.5], [8, 'major', 1], [10, 'major', 1]]
      : [[3, 'major', 3], [5, 'minor', 2], [7, 'minor', 1.5], [0, 'major', 1.2], [2, 'minor', 1]];
    const choice = options[Number(weighted(r, Object.fromEntries(options.map((o, i) => [i, o[2]]))))];
    return { tonic: pc(key.tonic + choice[0]), mode: choice[1] };
  }
  const TEXTURES = { open: 'Acords oberts', roll: 'Acords arpegiats', arp: 'Arpegis', arpHarmony: 'Arpegis i melodia harmonitzada', wide: 'Arpegis amplis i melodia en octaves' };

  // ── Un fragment ──────────────────────────────────────────────────────
  // Retorna la partitura (format importedPerformance del motor) i la informació per a la pantalla.
  function composeFragment(state) {
    const r = rng((state.seed ^ Math.imul(state.index + 1, 0x9E3779B1)) >>> 0);
    const index = state.index, key = { ...state.key }, meter = state.meter, bpm = state.bpm;
    const spb = 60 / bpm, barBeats = meter, total = BARS * barBeats;
    // Energia a onades lentes: de calma a plenitud i tornada, amb una mica d'atzar.
    const energy = clamp(.5 + .36 * Math.sin(state.phase + index * 2 * Math.PI / state.wave) + (r() - .5) * .14, .08, .97);
    const calm = energy < .32;
    const interlude = index > 2 && calm && r() < .25;
    const texture = energy < .22 ? 'open' : energy < .36 ? 'roll' : energy < .62 ? 'arp' : energy < .82 ? 'arpHarmony' : 'wide';
    // Harmonia: la de l'últim capítol (variada) o una de nova, sempre continuant des de l'acord anterior.
    const from = state.lastChord && state.lastChord.key.tonic === key.tonic && state.lastChord.key.mode === key.mode ? state.lastChord.degree : null;
    let degrees;
    if (state.progression && from && r() < .7) degrees = varyProgression(r, key.mode, state.progression, from);
    else degrees = progression(r, key.mode, from);
    const chords = degrees.map(d => makeChord(key, d, r));
    // L'últim fragment del capítol acaba a la dominant de la tonalitat nova (primer suspesa i després resolta).
    const modulating = state.chapterLeft <= 1;
    const upcoming = modulating ? nextKey(r, key) : null;
    const halves = chords.map(c => [c]);
    if (upcoming) {
      const dom = pc(upcoming.tonic + 7);
      halves[BARS - 1] = [{ degree: 'V', root: dom, tones: SUS4, quality: 'sus4', key: upcoming }, { degree: 'V', root: dom, tones: upcoming.mode === 'major' ? [0, 4, 7, 14] : [0, 4, 7, 10], quality: upcoming.mode === 'major' ? 'add9' : '7', key: upcoming }];
    } else if (r() < .35) {
      // De tant en tant, el darrer compàs es parteix en dos acords (p. ex. ii–V).
      const last = chords[BARS - 1], before = Object.keys(MOVES[key.mode]).filter(d => MOVES[key.mode][d][last.degree] && d !== last.degree);
      if (before.length) halves[BARS - 1] = [makeChord(key, pick(r, before), r), last];
    }
    const bars = halves.map((list, bar) => list.map((chord, i) => ({ chord, start: bar * barBeats + i * barBeats / list.length, beats: barBeats / list.length })));
    const chordAt = beat => { const bar = bars[Math.min(BARS - 1, Math.floor(beat / barBeats))]; return (bar.find(h => beat >= h.start - 1e-6 && beat < h.start + h.beats - 1e-6) || bar[bar.length - 1]).chord; };

    // Motiu: el de l'anterior transformat (o un de nou en començar un capítol nou o canviar de compàs).
    let motif;
    if (!state.motif || state.motif.meter !== meter) motif = newMotif(r, meter, calm);
    else if (state.freshMotif && r() < .55) motif = newMotif(r, meter, calm);
    else motif = mutateMotif(r, state.motif, calm);

    const { toMidi, toDeg } = scaleMap(key);
    const register = clamp(Math.round(state.register + (energy - .5) * 6 + (r() - .5) * 3), 64, 74);
    const low = Math.max(60, register - 8), high = register + 11;
    const melody = [];
    let deg = toDeg(state.lastNote != null ? clamp(state.lastNote, low + 2, high - 2) : register);
    // Comença a prop de l'última nota (una mica cap al registre del fragment) i en una nota de l'acord.
    if (state.lastNote != null) { const gap = toDeg(register) - deg; if (Math.abs(gap) > 2) deg += Math.sign(gap); }
    const startDeg = deg;
    const segments = [
      { bars: [0, 1], cells: motif.cells, steps: motif.steps, anchor: startDeg },
      { bars: [2, 3], cells: [motif.cells[0], pick(r, CELLS[meter].half)], steps: motif.steps, anchor: startDeg + pick(r, [0, 0, 1, -1]), target: 'mid' },
      { bars: [4, 5], cells: r() < .7 ? motif.cells : [motif.cells[1], motif.cells[0]], steps: r() < .3 ? motif.steps.map((s, i) => i ? -s : 0) : motif.steps, anchor: startDeg + pick(r, [2, 1, 3, -1, 2]) },
      { bars: [6, 7], cells: [pick(r, CELLS[meter][calm ? 'calm' : 'flow']), pick(r, CELLS[meter].end)], steps: null, anchor: null, target: 'end' }
    ];
    if (interlude) segments[0].rest = segments[1].rest = true; // interludi: la mà esquerra sola, la melodia entra a la segona frase
    let prev = toMidi(startDeg), lastDir = 0;
    for (const seg of segments) {
      let beat = seg.bars[0] * barBeats, noteIndex = 0;
      const flat = seg.cells.flatMap((cell, ci) => cell.map(d => ({ d, bar: seg.bars[ci] })));
      const notes = flat.filter(x => x.d > 0).length;
      let d = seg.anchor != null ? seg.anchor : toDeg(prev);
      for (let k = 0; k < flat.length; k++) {
        const { d: dur } = flat[k];
        if (dur < 0 || seg.rest) { beat += Math.abs(dur); continue; }
        const chord = chordAt(beat);
        const finalBar = seg.target && flat[k].bar === seg.bars[1];
        if (seg.steps && !(finalBar && seg.target)) d += noteIndex === 0 && seg.anchor != null ? 0 : (seg.steps[noteIndex] ?? (r() < .5 ? 1 : -1));
        else if (!seg.steps && !finalBar) d += pick(r, [1, -1, -1, 2, -2, 0]);
        else {
          // Aproximació a la nota de repòs: per graus conjunts cap a una nota de l'acord del compàs.
          const goal = seg.target === 'end' ? toDeg(register) + pick(r, [0, -1, 1, -2]) : toDeg(register) + pick(r, [1, 2, 0, 3]);
          const remaining = flat.slice(k).filter(x => x.d > 0).length;
          d += clamp(Math.round((goal - d) / Math.max(1, remaining)), -2, 2) || (remaining > 1 ? pick(r, [1, -1]) : 0);
        }
        let midi = toMidi(d);
        if (midi > high) { d -= 7; midi = toMidi(d); }
        if (midi < low) { d += 7; midi = toMidi(d); }
        const onBeat = Math.abs(beat - Math.round(beat)) < 1e-6 && (Math.round(beat) % barBeats === 0 || (barBeats === 4 && Math.round(beat) % barBeats === 2));
        const isLast = finalBar && flat.slice(k + 1).every(x => x.d < 0);
        if (onBeat || dur >= 1.5 || isLast || harsh(midi, chord) && dur >= .75) midi = snapToChord(midi, chord, midi - prev);
        if (Math.abs(midi - prev) > 9) { midi = snapToChord(midi + (midi > prev ? -12 : 12), chord, 0); }
        // Tres notes iguals seguides només si el motiu ho demana: si no, la nota de l'acord següent en la direcció del pas.
        const repeated = melody.length >= 2 && melody[melody.length - 1].note === prev && melody[melody.length - 2].note === prev;
        if (midi === prev && repeated) {
          const dir = lastDir || (r() < .5 ? 1 : -1), pcs = chordPcs(chord);
          for (let m = prev + dir; Math.abs(m - prev) <= 5; m += dir) if (pcs.includes(pc(m))) { midi = m; break; }
        }
        midi = clamp(midi, low - 2, high + 2);
        // La primera nota del fragment, a prop de l'última que ha sonat (si cal, una octava més amunt o més avall).
        if (!melody.length && state.lastNote != null && Math.abs(midi - state.lastNote) > 7) {
          const alt = midi + (midi > state.lastNote ? -12 : 12);
          if (alt >= low - 3 && alt <= high + 3) midi = alt;
        }
        d = toDeg(midi);
        lastDir = Math.sign(midi - prev) || lastDir;
        melody.push({ beat, dur, note: midi, bar: Math.floor(beat / barBeats), strong: onBeat });
        prev = midi; beat += dur; noteIndex++;
      }
      void notes;
    }

    // Mà esquerra: baix (a prop de l'anterior) i arpegi o acords oberts, amb el pedal canviat a cada acord.
    const left = [], pedal = [];
    let bass = state.bass ?? 43;
    for (const bar of bars) for (const half of bar) {
      const c = half.chord;
      let root = 36 + pc(c.root - 36);
      if (root < 38) root += 12;
      const options = [root - 12, root, root + 12].filter(n => n >= 36 && n <= 52);
      bass = options.reduce((b, n) => Math.abs(n - bass) < Math.abs(b - bass) ? n : b, options[0]);
      const third = c.tones.includes(4) ? 4 : c.tones.includes(3) ? 3 : c.tones.includes(5) ? 5 : 2;
      const color = c.tones.includes(14) ? 14 : c.tones.includes(11) ? 11 : c.tones.includes(10) ? 10 : 12;
      const tones = [bass, bass + 7, bass + color, bass + 12 + third, bass + 19, bass + 24].filter(n => n <= 67);
      const start = half.start, beats = half.beats;
      pedal.push(start);
      const vel = (base, accent = 0) => clamp(Math.round(base + energy * 16 + accent + (r() - .5) * 8), 22, 96);
      left.push({ beat: start, dur: beats, note: bass, velocity: vel(46, 6) });
      if (texture === 'open') {
        left.push({ beat: start, dur: beats, note: tones[1], velocity: vel(34) });
        if (beats >= 2) left.push({ beat: start + (barBeats === 3 ? 1 : beats / 2), dur: beats / 2, note: tones[3] ?? tones[2], velocity: vel(32) });
      } else if (texture === 'roll') {
        tones.slice(1, 4).forEach((n, i) => left.push({ beat: start + .12 * (i + 1), dur: beats - .12 * (i + 1), note: n, velocity: vel(32 - i * 2) }));
        if (beats >= 2 && barBeats === 4) left.push({ beat: start + 2.5, dur: 1.5, note: tones[2], velocity: vel(28) });
      } else {
        const sixteenth = texture === 'wide' && bpm <= 74;
        const step = sixteenth ? .25 : .5, count = Math.round(beats / step);
        const shapes = barBeats === 3
          ? [[0, 1, 2, 3, 2, 1], [0, 1, 3, 2, 3, 1], [0, 2, 3, 4, 3, 2]]
          : [[0, 1, 2, 3, 4, 3, 2, 1], [0, 1, 2, 1, 3, 1, 2, 1], [0, 2, 3, 4, 1, 2, 3, 2], [0, 1, 3, 4, 5, 4, 3, 1]];
        const shape = sixteenth ? [0, 1, 2, 3, 4, 5, 4, 3, 2, 3, 4, 5, 4, 3, 2, 1] : shapes[(state.chapter + index) % shapes.length];
        for (let i = 1; i < count; i++) {
          const n = tones[Math.min(tones.length - 1, shape[i % shape.length])];
          left.push({ beat: start + i * step, dur: step * 1.6, note: n, velocity: vel(30, i % (barBeats === 3 ? 2 : 4) === 0 ? 4 : 0) });
        }
      }
    }
    // Mà dreta harmonitzada (una nota de l'acord per sota) o en octaves quan l'energia és alta.
    const right = [];
    const shapeVel = beat => { const x = beat / total; return Math.sin(Math.PI * Math.min(1, x * 1.1)) * 10; };
    for (const n of melody) {
      const velocity = clamp(Math.round(58 + energy * 20 + shapeVel(n.beat) + (n.strong ? 5 : 0) + (r() - .5) * 8), 30, 112);
      right.push({ beat: n.beat, dur: n.dur, note: n.note, velocity });
      const chord = chordAt(n.beat);
      if ((texture === 'arpHarmony' || texture === 'wide') && n.dur >= 1 && n.strong) {
        const below = [3, 4, 5, 7, 8, 9].map(i => n.note - i).find(m => chordPcs(chord).includes(pc(m)) && m > 55);
        if (below) right.push({ beat: n.beat + .02, dur: n.dur, note: below, velocity: velocity - 16 });
      }
      if (texture === 'wide' && n.dur >= .5 && n.note - 12 > 55) right.push({ beat: n.beat, dur: n.dur, note: n.note - 12, velocity: velocity - 12 });
    }
    // Pad càlid de fons amb les notes de l'acord (entra i surt per capítols).
    const pad = [];
    if (state.pad || interlude) for (const bar of bars) for (const half of bar) {
      const c = half.chord, base = 48 + pc(c.root - 48);
      const third = c.tones.includes(4) ? 4 : c.tones.includes(3) ? 3 : 5;
      for (const n of [base, base + 7, base + 12 + third]) pad.push({ beat: half.start, dur: half.beats, note: n, velocity: clamp(Math.round(40 + energy * 22), 30, 70) });
    }

    // ── Partitura en segons ──
    const seconds = total * spb;
    const at = beat => clamp(beat * spb, 0, seconds);
    const jitter = amount => (r() - .5) * 2 * amount;
    const events = [];
    const add = (channel, list, swing) => {
      for (const n of list) {
        const on = clamp(at(n.beat) + (n.beat > 0 ? jitter(swing) : 0), 0, seconds - .05);
        const off = clamp(at(n.beat + n.dur) - .01, on + .05, seconds);
        events.push({ type: 'on', channel, note: n.note, velocity: n.velocity, time: on }, { type: 'off', channel, note: n.note, time: off });
      }
    };
    add(0, left, .008); add(0, right, .012); add(1, pad, 0);
    // Pedal de sosteniment: s'aixeca just després de cada canvi d'acord i es torna a prémer (pedal sincopat).
    for (const beat of pedal) {
      const t = at(beat);
      if (t > 0) events.push({ type: 'cc', channel: 0, controller: 64, value: 0, time: Math.min(seconds, t + .015) });
      events.push({ type: 'cc', channel: 0, controller: 64, value: 127, time: Math.min(seconds, t + .1) });
    }
    events.push({ type: 'cc', channel: 0, controller: 64, value: 0, time: seconds });
    events.sort((a, b) => a.time - b.time || (a.type === 'off' ? -1 : 0));
    const performance = {
      seconds,
      channels: [
        { channel: 0, bank: 2, program: 0, pan: 64, volume: 112, instrument: 'piano', reverb: 70 },
        { channel: 1, bank: 0, program: 89, pan: 64, volume: Math.round(50 + energy * 16), instrument: 'synthPad', reverb: 96 }
      ],
      events,
      mix: { piano: { low: 3, mid: -1, high: -2, volume: 0 }, synthPad: { low: -2, mid: -2, high: -4, volume: -3 }, master: { low: 0, mid: 0, high: -1, volume: 8 } },
      baseVolume: {}
    };

    // ── Estat per al fragment següent ──
    const lastMelody = melody[melody.length - 1];
    const lastHalf = bars[BARS - 1][bars[BARS - 1].length - 1];
    const info = {
      index, chapter: state.chapter, key: keyName(key), nextKey: upcoming ? keyName(upcoming) : null, bpm, meter, energy: Math.round(energy * 100) / 100,
      texture: interlude ? 'Interludi' : TEXTURES[texture], pad: !!pad.length, seconds,
      chords: bars.flatMap(bar => bar.map(h => ({ time: h.start * spb, label: chordLabel(h.chord) }))),
      melody: melody.map(n => ({ time: n.beat * spb, dur: n.dur * spb, note: n.note })),
      notes: [...left, ...right].map(n => ({ time: n.beat * spb, dur: n.dur * spb, note: n.note })).sort((a, b) => a.time - b.time),
      firstNote: melody[0]?.note ?? null, lastNote: lastMelody?.note ?? null
    };
    state.index++;
    state.motif = motif; state.freshMotif = false;
    state.lastNote = lastMelody ? lastMelody.note : state.lastNote;
    state.bass = bass;
    state.register = clamp(Math.round(register * .7 + 67 * .3), 64, 72);
    state.progression = degrees;
    state.lastChord = lastHalf.chord;
    state.chapterLeft--;
    if (upcoming) {
      // Capítol nou: tonalitat nova (el primer acord serà la tònica), de vegades amb un altre compàs i tempo.
      state.key = upcoming; state.chapter++; state.chapterLeft = 3 + Math.floor(r() * 4);
      state.progression = null; state.freshMotif = true;
      state.lastChord = { degree: upcoming.mode === 'major' ? 'V' : 'v', key: upcoming, root: pc(upcoming.tonic + 7), tones: SUS4 };
      if (r() < .2) state.meter = state.meter === 4 ? 3 : 4;
      state.bpm = clamp(state.bpm + pick(r, [-3, -2, 2, 3, 0]), 58, 78);
      if (r() < .35) state.pad = !state.pad;
      state.wave = clamp(state.wave + (r() - .5) * 3, 7, 14);
    }
    return { performance, info };
  }

  // ── Reproductor (navegador) ──────────────────────────────────────────
  // Encadena els fragments al rellotge d'un AudioContext: sempre n'hi ha un parell preparats per endavant.
  function createPlayer({ render, rate = 44100, ahead = 50, onChange = () => {}, onError = () => {} }) {
    let ctx = null, out = null, state = null, session = 0, timer = null, busy = false, failures = 0;
    let nextStart = null, fragments = [], status = { stage: 'idle', value: 0 }, paused = false, underruns = 0, origin = null, halted = false;
    const now = () => ctx ? ctx.currentTime : 0;
    function report(stage, value = 0) { status = { stage, value }; onChange(); }
    async function step(mine) {
      if (busy || halted || mine !== session || !ctx) return;
      const queued = nextStart == null ? 0 : nextStart - now();
      if (nextStart != null && queued > ahead) return;
      busy = mine;
      try {
        const { performance, info } = composeFragment(state);
        report(fragments.length ? 'next' : 'loading', 0);
        const channels = await render({ importedPerformance: performance }, rate, { onProgress: p => { if (mine === session) report(p?.stage === 'loading' ? 'bank' : fragments.length ? 'next' : 'loading', p?.value ?? null); } });
        if (mine !== session || !ctx) return;
        const buffer = ctx.createBuffer(2, channels[0].length, rate);
        buffer.copyToChannel(channels[0], 0); buffer.copyToChannel(channels[1], 1);
        const source = ctx.createBufferSource(); source.buffer = buffer; source.connect(out);
        // Si la generació no ha arribat a temps, el fragment comença ara (amb un petit silenci).
        if (nextStart == null || nextStart < now() + .08) { if (nextStart != null) underruns++; nextStart = now() + .12; }
        const start = nextStart;
        if (origin == null) origin = start;
        source.start(start);
        const entry = { start, end: start + info.seconds, info, source };
        source.onended = () => { fragments = fragments.filter(f => f !== entry); onChange(); };
        fragments.push(entry);
        nextStart = start + info.seconds;
        failures = 0;
        report('ready', 1);
      } catch (error) {
        if (mine !== session) return;
        console.error(error);
        if (++failures >= 3) { halted = true; report('error', 0); onError(error); return; }
      } finally { if (busy === mine) busy = false; }
      if (mine === session && !halted) setTimeout(() => step(mine), 50);
    }
    return {
      // S'ha de cridar dins d'un toc (el navegador només deixa engegar el so així).
      start(seed) {
        this.stop();
        const Context = window.AudioContext || window.webkitAudioContext;
        ctx = new Context({ latencyHint: 'playback' });
        out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination);
        ctx.resume?.().catch(() => {});
        state = createState(seed); paused = false; failures = 0; underruns = 0; nextStart = null; fragments = []; origin = null; halted = false;
        const mine = ++session;
        report('loading', 0);
        timer = setInterval(() => step(mine), 1000);
        step(mine);
      },
      stop() {
        session++; clearInterval(timer); timer = null;
        for (const f of fragments) { try { f.source.stop(); } catch {} }
        fragments = []; nextStart = null; busy = false;
        if (ctx) { const old = ctx; ctx = null; out = null; old.close?.().catch(() => {}); }
        status = { stage: 'idle', value: 0 };
      },
      retry() { if (!ctx) return; failures = 0; halted = false; report(fragments.length ? 'next' : 'loading', 0); step(session); },
      pause() { if (!ctx) return; paused = true; ctx.suspend?.(); onChange(); },
      resume() { if (!ctx) return; paused = false; ctx.resume?.().catch(() => {}); onChange(); },
      // Torna a engegar el so si el navegador l'ha aturat pel seu compte (p. ex. en tornar a la pàgina).
      wake() { if (ctx && !paused && ctx.state !== 'running') ctx.resume?.().catch(() => {}); },
      get state() {
        const t = now();
        const current = fragments.find(f => t >= f.start && t < f.end) || null;
        return {
          active: !!ctx, paused, status, time: t, underruns, running: ctx?.state === 'running', elapsed: origin == null ? 0 : Math.max(0, t - origin),
          current: current && { ...current.info, offset: t - current.start },
          ready: fragments.filter(f => f.start > t).length,
          started: fragments.length ? Math.min(...fragments.map(f => f.start)) : null
        };
      }
    };
  }

  return { GENRE, BARS, NAMES, createState, composeFragment, createPlayer, keyName };
});
