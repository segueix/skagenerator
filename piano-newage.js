// Piano · Relax-New Age: una peça infinita de piano.
// Es compon fragment a fragment (8 compassos, uns 25–35 s) mentre sona l'anterior. Cada fragment té una
// melodia nova que neix del motiu de l'anterior (el varia: interval, ritme, inversió), comença a prop de
// l'última nota que ha sonat i continua l'harmonia on l'havia deixada. La peça evoluciona: l'energia puja i
// baixa a onades (acords oberts → arpegis → arpegis amplis amb la melodia en octaves), i cada pocs
// fragments modula a una tonalitat veïna passant per la seva dominant, de vegades amb un canvi de compàs i de tempo.
// Els fragments es renderitzen amb el piano de cua i el Halo Pad de GeneralUser GS, i s'encadenen al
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
  // Dos gèneres: Relax (lent, arpegis i pedal) i Èpic (més ràpid i enèrgic: pols de piano que empeny, melodia
  // heroica doblada per un synth, pad i percussió quan l'energia puja). Cap dels dos no copia cap peça existent.
  const GENRES = {
    relax: { key: 'relax', name: 'Relax-New Age', slug: 'relax-new-age' },
    epic: { key: 'epic', name: 'Èpic-New Age', slug: 'epic-new-age' }
  };
  const GENRE = GENRES.relax;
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
  const TRIAD = [0, 4, 7], MINOR = [0, 3, 7], SUS4T = [0, 5, 7];
  const MAJ7 = [0, 4, 7, 11], ADD9 = [0, 4, 7, 14], M7 = [0, 3, 7, 10], M9 = [0, 3, 7, 10, 14], MADD9 = [0, 3, 7, 14], SUS4 = [0, 5, 7, 14], SUS2 = [0, 2, 7, 12];
  const DEGREES = {
    major: { I: [0, [ADD9, MAJ7, SUS2]], ii: [2, [M7, M9]], iii: [4, [M7]], IV: [5, [MAJ7, ADD9]], V: [7, [SUS4, ADD9]], vi: [9, [M7, M9, MADD9]], bVII: [10, [ADD9]] },
    minor: { i: [0, [M9, MADD9, M7]], bIII: [3, [MAJ7, ADD9]], iv: [5, [M7, M9]], v: [7, [M7]], bVI: [8, [MAJ7, ADD9]], bVII: [10, [ADD9, SUS2]] }
  };
  // Èpic: tríades netes (i la quarta suspesa que es resol), com una fanfàrria.
  const DEGREES_EPIC = {
    major: { I: [0, [TRIAD]], ii: [2, [MINOR]], iii: [4, [MINOR]], IV: [5, [TRIAD]], V: [7, [TRIAD, SUS4T]], vi: [9, [MINOR]], bVII: [10, [TRIAD]] },
    minor: { i: [0, [MINOR]], bIII: [3, [TRIAD]], iv: [5, [MINOR]], v: [7, [MINOR]], bVI: [8, [TRIAD]], bVII: [10, [TRIAD]] }
  };
  const MOVES = {
    major: { I: { IV: 3, vi: 3, V: 2, ii: 1.5, iii: 1, bVII: .6 }, ii: { V: 3, IV: 1.5, vi: 1, I: .7 }, iii: { vi: 3, IV: 2.5, ii: .8 },
      IV: { I: 2.5, V: 2, ii: 1, vi: 1.6, iii: .6 }, V: { vi: 2.5, I: 2.5, IV: 1.5 }, vi: { IV: 3, ii: 1.5, V: 1.5, iii: 1, I: 1 }, bVII: { IV: 2, I: 2 } },
    minor: { i: { bVI: 3, bVII: 2, iv: 2, bIII: 2, v: 1 }, bIII: { bVII: 2, bVI: 2, iv: 1.5, i: 1 }, iv: { bVII: 2, i: 2, bVI: 1, v: 1 },
      v: { bVI: 2.5, i: 2, iv: 1 }, bVI: { bVII: 3, bIII: 2, i: 1.5, iv: 1.5 }, bVII: { i: 3, bIII: 2, bVI: 1 } }
  };
  // Èpic: més IV, V i ♭VII (el gir mixolidi de les fanfàrries).
  const MOVES_EPIC = {
    major: { ...MOVES.major, I: { IV: 3, V: 2.5, vi: 2, bVII: 1.5, ii: .5, iii: .4 }, IV: { I: 2.5, V: 2.5, vi: 1.4, ii: .6, bVII: .8 }, bVII: { IV: 2, I: 2.5 } },
    minor: { ...MOVES.minor, i: { bVI: 3, bVII: 2.5, iv: 1.5, bIII: 2, v: .6 } }
  };
  // On ha de caure la frase: al compàs 4 (semicadència), al 8 (acord que demana continuar) i on comença.
  const CADENCE = {
    major: { mid: ['V', 'IV', 'iii', 'ii'], end: ['V', 'IV', 'ii', 'bVII'], start: ['I', 'vi', 'IV'] },
    minor: { mid: ['v', 'bVII', 'iv', 'bVI'], end: ['bVII', 'v', 'iv', 'bVI'], start: ['i', 'bVI', 'bIII', 'iv'] }
  };
  const TONIC = { major: 'I', minor: 'i' };
  const QUALITY = tones => {
    const key = tones.join(',');
    return { '0,4,7,11': 'maj7', '0,4,7,14': 'add9', '0,3,7,10': 'm7', '0,3,7,10,14': 'm9', '0,3,7,14': 'm(add9)', '0,5,7,14': 'sus4', '0,2,7,12': 'sus2', '0,4,7': '', '0,4,7,10': '7', '0,3,7': 'm', '0,5,7': 'sus4' }[key] ?? '';
  };
  const chordLabel = chord => `${noteName(chord.root, chord.key)}${chord.quality ? ' ' + chord.quality : ''}`;
  function makeChord(key, degree, r, keep, table = DEGREES) {
    const [offset, colors] = table[key.mode][degree];
    const tones = keep && colors.includes(keep) ? keep : pick(r, colors);
    return { degree, root: pc(key.tonic + offset), tones, quality: QUALITY(tones), key: { ...key } };
  }
  // Progressió de 8 compassos amb les cadències al seu lloc i que continuï des de l'acord anterior.
  function progression(r, mode, from, table = MOVES) {
    const moves = table[mode], cad = CADENCE[mode];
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
  function varyProgression(r, mode, list, from, table = MOVES) {
    const moves = table[mode], cad = CADENCE[mode];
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
  // Ritmes d'un compàs (en temps; negatiu = silenci).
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
  // Èpic: notes llargues als temps forts i anacrusis, gairebé sense silencis (la música no s'atura).
  const EPIC_CELLS = {
    4: { flow: [[3, 1], [2, 1, 1], [1.5, .5, 2], [1, 1, 2], [2, 2], [.5, .5, 1, 2], [1, .5, .5, 2], [2, .5, .5, 1]],
      calm: [[3, 1], [2, 2], [2, 1, 1], [1.5, .5, 2]],
      half: [[2, 2], [3, 1], [1, 1, 2], [1.5, .5, 2]],
      end: [[3, 1], [2, 1, 1], [2, 2], [3, -1]] }
  };
  const noteCount = cell => cell.filter(d => d > 0).length;
  function randomSteps(r, count, leapy = false) {
    const steps = [0];
    const shape = r();
    for (let i = 1; i < count; i++) {
      // Èpic: més salts (quarta, quinta, octava) i comença sovint amb una quinta amunt.
      if (leapy && i === 1 && r() < .5) { steps.push(pick(r, [4, 4, 3, 7])); continue; }
      const size = leapy ? (r() < .45 ? 1 : r() < .45 ? 2 : r() < .8 ? 3 + Math.floor(r() * 2) : 0)
        : r() < .58 ? 1 : r() < .7 ? 2 : r() < .5 ? 0 : 3 + Math.floor(r() * 2);
      // Forma: arc (puja i baixa), descendent o ona.
      const up = shape < .45 ? i < count * .55 : shape < .75 ? r() < .3 : i % 3 !== 0;
      steps.push(up ? size : -size);
    }
    return steps;
  }
  function newMotif(r, meter, calm, table = CELLS) {
    const pool = table[meter][calm ? 'calm' : 'flow'];
    const cells = [pick(r, pool), pick(r, pool)];
    return { meter, cells, steps: randomSteps(r, noteCount(cells[0]) + noteCount(cells[1]), table === EPIC_CELLS) };
  }
  // Cada fragment, una melodia nova: el motiu de l'anterior amb una o dues transformacions.
  function mutateMotif(r, motif, calm, table = CELLS) {
    const leapy = table === EPIC_CELLS;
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
        const pool = table[m.meter][calm ? 'calm' : 'flow'];
        let cell = pick(r, pool);
        for (let k = 0; k < 6 && cell.join() === m.cells[bar].join(); k++) cell = pick(r, pool);
        const before = noteCount(m.cells[0]);
        const old = bar === 0 ? m.steps.slice(0, before) : m.steps.slice(before);
        const fresh = randomSteps(r, noteCount(cell), leapy);
        const merged = fresh.map((s, i) => i < old.length && r() < .7 ? old[i] : s);
        m.cells[bar] = cell;
        m.steps = bar === 0 ? [...merged, ...m.steps.slice(before)] : [...m.steps.slice(0, before), ...merged];
        m.steps[0] = 0;
      } else if (op === 'invert') {
        m.steps = m.steps.map((s, i) => i ? -s : 0);
      } else {
        // Resposta: el segon compàs del motiu passa a ser el primer, i se'n fa un de nou.
        const pool = table[m.meter][calm ? 'calm' : 'flow'];
        const before = noteCount(m.cells[0]);
        const tail = m.steps.slice(before);
        m.cells = [m.cells[1], pick(r, pool)];
        m.steps = [0, ...tail.slice(1), ...randomSteps(r, noteCount(m.cells[1]), leapy)].slice(0, noteCount(m.cells[0]) + noteCount(m.cells[1]));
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
  // Tema principal de l'Èpic: sona per primer cop al tercer fragment; els dos primers ja en fan servir el motiu.
  const withTheme = seed => { const theme = createTheme(seed >>> 0); return { theme, motif: theme.motif, themeIn: 2 }; };
  function createState(seed = Math.floor(Math.random() * 2 ** 31), genre = 'relax') {
    const r = rng(seed);
    if (genre === 'epic') {
      // Èpic: gairebé sempre major, 4/4, més ràpid (i cada capítol una mica més), pols en tresets, corxeres o semicorxeres.
      const mode = r() < .85 ? 'major' : 'minor';
      return {
        genre, seed: seed >>> 0, index: 0, key: { tonic: pick(r, mode === 'major' ? [0, 2, 3, 5, 7, 10] : [2, 4, 9, 0]), mode }, meter: 4,
        bpm: 90 + Math.floor(r() * 12), pulse: pick(r, ['triplet', 'triplet', 'eighth', 'sixteenth']),
        chapter: 1, chapterLeft: 3 + Math.floor(r() * 3), progression: null, lastChord: null,
        motif: null, lastNote: null, register: 70, phase: -Math.PI / 2 + r() * .8, wave: 7 + r() * 4,
        pad: true, bass: null, pendingKey: null, ...withTheme(seed)
      };
    }
    const mode = r() < .72 ? 'major' : 'minor';
    const tonic = pick(r, mode === 'major' ? [0, 2, 3, 5, 7, 8, 10] : [2, 4, 7, 9, 0]);
    const meter = r() < .78 ? 4 : 3;
    return {
      genre: 'relax', seed: seed >>> 0, index: 0, key: { tonic, mode }, meter, bpm: 62 + Math.floor(r() * 12),
      chapter: 1, chapterLeft: 3 + Math.floor(r() * 3), progression: null, lastChord: null,
      motif: null, lastNote: null, register: 67, phase: -Math.PI / 2 + r() * .6, wave: 8 + r() * 5,
      pad: r() < .7, bass: null, pendingKey: null
    };
  }
  const keyName = key => `${noteName(key.tonic, key)} ${key.mode === 'major' ? 'major' : 'menor'}`;
  function nextKey(r, key, epic = false) {
    // Èpic: sovint puja un to (el canvi de to que encén la tornada final).
    const options = epic ? (key.mode === 'major'
      ? [[2, 'major', 3], [5, 'major', 2], [7, 'major', 2], [9, 'minor', 1], [10, 'major', 1], [3, 'major', 1]]
      : [[3, 'major', 3], [2, 'minor', 1.5], [8, 'major', 1.5], [5, 'minor', 1]])
      : key.mode === 'major'
      ? [[5, 'major', 3], [7, 'major', 2.5], [9, 'minor', 2.5], [2, 'major', 1.5], [8, 'major', 1], [10, 'major', 1]]
      : [[3, 'major', 3], [5, 'minor', 2], [7, 'minor', 1.5], [0, 'major', 1.2], [2, 'minor', 1]];
    const choice = options[Number(weighted(r, Object.fromEntries(options.map((o, i) => [i, o[2]]))))];
    return { tonic: pc(key.tonic + choice[0]), mode: choice[1] };
  }
  const EPIC_TEXTURES = { pulse: 'Pols de piano', pulseChords: 'Pols i acords', full: 'Tota la força: pols, acords, synth i percussió' };
  const TEXTURES = { open: 'Acords oberts', roll: 'Acords arpegiats', arp: 'Arpegis', arpHarmony: 'Arpegis i melodia harmonitzada', wide: 'Arpegis amplis i melodia en octaves' };

  // ── Èpic: el tema principal ──────────────────────────────────────────
  // Cada 5–7 fragments s'encadenen dues frases de quatre compassos. La segona
  // passa a obrir la parella següent. Abans de cada retorn, la música es
  // buida (el pols sol i un redoble de timbales) i, de vegades, puja un to.
  // Forma del tema: motiu (ritme reconeixible, salt amunt i baixada per graus), el motiu repetit un grau més
  // avall, una resposta que puja fins a la nota més alta (un sol cop, cap als dos terços) i una cadència.
  const THEME_CHORDS = { major: ['I', 'bVII', 'IV', 'V'], minor: ['i', 'bVI', 'bVII', 'v'] };
  const HOOK_CELLS = [[1.5, .5, 2], [1, .5, .5, 2], [.5, .5, 1, 2], [1.5, .5, 1, 1], [2, 1, 1], [1, 1, 2], [.75, .25, 1, 2]];
  const RESPONSE_CELLS = [[1, .5, .5, 1, 1], [.5, .5, 1, .5, .5, 1], [1, 1, 1, 1], [.5, .5, 1, 1, 1], [1.5, .5, 1, 1], [1, .5, .5, .5, .5, 1]];
  const CADENCE_CELLS = [[2, 2], [3, 1], [1, 1, 2], [1.5, .5, 2]];
  function themeCandidate(r) {
    const key = { tonic: 0, mode: 'major' }, { toMidi, toDeg } = scaleMap(key);
    const harmony = [[0, TRIAD], [10, TRIAD], [5, TRIAD], [7, TRIAD]].map(([root, tones]) => ({ root, tones }));
    const cellA = pick(r, HOOK_CELLS), cellC = pick(r, RESPONSE_CELLS), cellD = pick(r, CADENCE_CELLS);
    const degs = [];
    // Compàs 1: comença en una nota de l'acord de tònica, salta amunt (quarta, quinta, sexta o octava) i baixa per graus.
    let d = toDeg(pick(r, [64, 67, 67, 72]));
    cellA.forEach((_, i) => { if (i === 1) d += pick(r, [4, 4, 5, 3, 7]); else if (i > 1) d -= pick(r, [1, 1, 1, 2]); degs.push(d); });
    // Compàs 2: el mateix motiu, un grau més avall (o igual, o dos graus).
    const shift = pick(r, [-1, -1, 0, -2, 1]);
    const bar2 = degs.slice(0, cellA.length).map(x => x + shift);
    degs.push(...bar2);
    // Compàs 3: la resposta puja fins al punt culminant.
    const top = Math.max(...degs) + pick(r, [1, 1, 2, 3]);
    d = degs[degs.length - 1];
    const climb = cellC.length, peakAt = Math.min(climb - 1, Math.max(1, Math.round(climb * pick(r, [.6, .7, .8]))));
    for (let i = 0; i < climb; i++) { d = i === peakAt ? top : i < peakAt ? d + Math.max(1, Math.round((top - d) / (peakAt - i + 1))) : d - pick(r, [1, 2]); if (i < peakAt && d >= top) d = top - 1; degs.push(d); }
    // Compàs 4: baixa fins a una nota de la dominant (la cinquena o la segona).
    const goal = pick(r, [4, 4, 1, 6, 8]);
    for (let i = 0; i < cellD.length; i++) { const left = cellD.length - i; d = i === cellD.length - 1 ? goal : d + Math.round((goal - d) / left) || -1; degs.push(d); }
    const rhythm = [...cellA, ...cellA, ...cellC, ...cellD];
    const notes = [];
    let beat = 0;
    rhythm.forEach((dur, i) => {
      const bar = Math.floor(beat / 4), chord = harmony[bar];
      let midi = toMidi(degs[i]);
      const strong = Math.abs(beat - Math.round(beat)) < 1e-6 && Math.round(beat) % 2 === 0;
      // Notes de l'acord als temps forts i a les llargues; a la resta, res que fregui l'acord (p. ex. Si damunt de Si♭).
      const clash = chordPcs(chord).some(p => pc(midi - p) === 1 || pc(p - midi) === 1 && !SCALES.major.includes(pc(midi)) );
      if (strong || dur >= 1.5 || harsh(midi, chord) || clash) midi = snapToChord(midi, chord, notes.length ? midi - notes[notes.length - 1].midi : 0);
      notes.push({ beat, dur, midi });
      beat += dur;
    });
    return { notes, cells: [cellA, cellA], hook: cellA.length };
  }
  // Puntuació de memorabilitat: extensió cantable, salt inicial, pic únic als dos terços, salts compensats, pocs girs.
  function themeScore(theme) {
    const p = theme.notes.map(n => n.midi), iv = p.slice(1).map((x, i) => x - p[i]);
    const range = Math.max(...p) - Math.min(...p);
    let score = -Math.max(0, range - 14) * .6 - Math.max(0, 7 - range) * .6;
    const steps = iv.filter(x => Math.abs(x) <= 2).length / iv.length;
    score += steps >= .5 ? 1 : -(.5 - steps) * 8;
    if (iv[0] >= 5 && iv[0] <= 9) score += 2;
    const peak = Math.max(...p), at = p.indexOf(peak), pos = theme.notes[at].beat / 16;
    if (p.filter(x => x === peak).length === 1) score += 1.5;
    if (pos >= .5 && pos <= .8) score += 1.5;
    let turns = 0, last = 0;
    iv.forEach((x, i) => {
      if (Math.abs(x) >= 5 && i + 1 < iv.length && Math.sign(iv[i + 1]) === -Math.sign(x) && Math.abs(iv[i + 1]) <= 2) score += .6;
      if (Math.abs(x) === 6) score -= 1.5;
      if (Math.abs(x) > 9) score -= 1;
      if (x && last && Math.sign(x) !== Math.sign(last)) turns++;
      if (x) last = x;
    });
    score -= Math.max(0, turns - 5) * .5;
    for (let i = 2; i < p.length; i++) if (p[i] === p[i - 1] && p[i] === p[i - 2]) score -= 1;
    if (pc(p[p.length - 1]) === 7) score += 1;
    // Ritme del motiu amb caràcter (puntejat o sincopat) i varietat d'intervals.
    if (theme.cells[0].some(d => d === 1.5 || d === .75)) score += .5;
    score += Math.min(1, new Set(iv.map(Math.abs)).size / 6);
    return score;
  }
  function createTheme(seed, excluded = []) {
    const r = rng((seed ^ 0x7E3A11) >>> 0);
    let best = null, bestScore = -Infinity;
    // (Una mica d'atzar desempata els millors: cada peça té el seu tema.)
    for (let i = 0; i < 400; i++) {
      const c = themeCandidate(r), score = themeScore(c) + r() * 1.2;
      if (excluded.includes(c.cells[0].join()) || c.notes[1].midi <= c.notes[0].midi) continue;
      if (score > bestScore) { best = c; bestScore = score; }
    }
    // El motiu (compassos 1 i 2) és la llavor de les melodies de desenvolupament.
    const { toDeg } = scaleMap({ tonic: 0, mode: 'major' });
    const head = best.notes.slice(0, best.hook * 2).map(n => toDeg(n.midi));
    return {
      score: Math.round(bestScore * 10) / 10,
      notes: best.notes.map(n => ({ beat: n.beat, dur: n.dur, offset: n.midi - 60 })),
      motif: { meter: 4, cells: best.cells.map(c => c.slice()), steps: head.map((x, i) => i ? x - head[i - 1] : 0) }
    };
  }
  // El tema a la tonalitat del moment (en menor, amb la tercera, la sexta i la sèptima baixes), a l'octava
  // que el deixa al registre de la melodia i més a prop de l'última nota que ha sonat.
  function themeNotes(theme, key, lastNote) {
    const base = 60 + (key.tonic > 6 ? key.tonic - 12 : key.tonic);
    const minor = { 4: 3, 9: 8, 11: 10 };
    const raw = theme.notes.map(n => {
      let off = n.offset;
      if (key.mode === 'minor') { const o = Math.floor(off / 12), p = pc(off); off = o * 12 + (minor[p] ?? p); }
      let midi = base + off;
      if (key.mode === 'minor' && (n.beat % 2 === 0 || n.dur >= 1.5)) {
        const degree = THEME_CHORDS.minor[Math.floor(n.beat / 4)];
        const [distance, colors] = DEGREES_EPIC.minor[degree];
        midi = snapToChord(midi, { root: key.tonic + distance, tones: colors[0] }, 0);
      }
      return { ...n, midi };
    });
    const mean = raw.reduce((s, n) => s + n.midi, 0) / raw.length;
    const options = [-12, 0, 12, 24].filter(k => raw.every(n => n.midi + k >= 58 && n.midi + k <= 88));
    const shift = (options.length ? options : [0]).reduce((a, k) => {
      const cost = x => lastNote != null ? Math.abs(raw[0].midi + x - lastNote) : Math.abs(mean + x - 72);
      return cost(k) < cost(a) ? k : a;
    }, (options.length ? options : [0])[0]);
    return raw.map(n => ({ beat: n.beat, dur: n.dur, midi: n.midi + shift }));
  }

  // ── Un fragment ──────────────────────────────────────────────────────
  // Tria un camí per la frase sencera. Conserva el dibuix del motiu, però anticipa
  // la cadència i evita quedar atrapat en una mateixa nota o saltar de registre.
  function shapePhrase(melody, chordAt, key, low, high, lastNote, epic, destination) {
    let paths = [{ pitch: lastNote, cost: 0, step: 0 }];
    for (const [i, n] of melody.entries()) {
      const chord = chordAt(n.beat), tones = chordPcs(chord);
      const end = !melody[i + 1] || (n.bar < 4 && melody[i + 1].bar >= 4);
      const held = chordAt(n.beat + n.dur - .001);
      const contour = i ? Math.sign(n.note - melody[i - 1].note) : 0;
      const next = [];
      for (let pitch = low - 2; pitch <= high + 2; pitch++) {
        const member = tones.includes(pc(pitch));
        if (!member && (end || n.strong || n.dur >= 1 || harsh(pitch, chord)
          || !SCALES[key.mode].includes(pc(pitch - key.tonic)))) continue;
        let cost = Math.abs(pitch - n.note);
        if (destination && i === melody.length - 1) {
          const gap = Math.min(...destination.map(p => Math.abs(p - pitch)));
          cost += Math.max(0, gap - 3) ** 2;
        }
        if (held !== chord && !chordPcs(held).includes(pc(pitch))) cost += 9;
        if (end && !chord.tones.slice(0, 3).includes(pc(pitch - chord.root))) cost += 4;
        let best;
        for (const prev of paths) {
          const step = pitch - (prev.pitch ?? pitch), span = Math.abs(step);
          // Reservem la quinta per obrir una resposta o donar relleu al pols èpic.
          const allowLeap = epic || (n.strong && n.bar % 2 === 0 && n.dur >= 1);
          let score = prev.cost + cost + Math.max(0, span - (allowLeap ? 5 : 3)) ** 2 * .7;
          if (epic && i === 0 && span > 7) score += 12;
          if (span === 7 && allowLeap && i > 0) score -= 2;
          if (span === 6) score += 5;
          if (prev.pitch != null && !step) score += prev.prev && !prev.step ? 12 : 1.8;
          if (contour && Math.sign(step) !== contour) score += 1.3;
          if (Math.abs(prev.step) >= 5 && (step * prev.step >= 0 || span > 3)) score += 3;
          if (!best || score < best.cost) best = { pitch, cost: score, step, prev };
        }
        next.push(best);
      }
      paths = next;
    }
    let path = paths.reduce((a, b) => a.cost <= b.cost ? a : b);
    for (let i = melody.length - 1; i >= 0; i--, path = path.prev) melody[i].note = path.pitch;
  }

  // Inversions properes, amb la mateixa veu sostinguda si dos acords comparteixen nota.
  function padNotes(bars, epic, energy, previousVoices) {
    const notes = [];
    let previous = previousVoices ?? (epic ? [49, 56, 64, 69] : [50, 57, 64]);
    const velocity = Math.round((epic ? 46 : 40) + energy * 22);
    for (const { chord, start, beats } of bars.flat()) {
      const triad = chord.tones.slice(0, 3).map(t => pc(chord.root + t));
      const pitches = [];
      for (let p = 46; p <= 74; p++) if (triad.includes(pc(p))) pitches.push(p);
      let best, least = Infinity;
      for (let i = 0; i + 4 < pitches.length; i++) {
        const voices = [pitches[i], pitches[i + 2], pitches[i + 4]];
        if (epic) {
          if (!pitches[i + 5]) continue;
          voices.push(pitches[i + 5]);
        }
        const cost = voices.reduce((s, p, j) => s + Math.abs(p - previous[j]), 0);
        if (cost < least) { best = voices; least = cost; }
      }
      for (const note of best) {
        const held = notes.find(n => n.note === note && n.beat + n.dur === start);
        if (held) held.dur += beats;
        else notes.push({ beat: start, dur: beats, note, velocity });
      }
      previous = best;
    }
    return { notes, voices: previous };
  }

  // Retorna la partitura (format importedPerformance del motor) i la informació per a la pantalla.
  function composeFragment(state) {
    const r = rng((state.seed ^ Math.imul(state.index + 1, 0x9E3779B1)) >>> 0);
    const index = state.index, key = { ...state.key }, meter = state.meter, bpm = state.bpm, epic = state.genre === 'epic';
    const chordTable = epic ? DEGREES_EPIC : DEGREES, moveTable = epic ? MOVES_EPIC : MOVES, cellTable = epic ? EPIC_CELLS : CELLS;
    const spb = 60 / bpm, barBeats = meter, total = BARS * barBeats;
    // Energia a onades lentes: de calma a plenitud i tornada, amb una mica d'atzar.
    // Èpic: el fragment del tema (amb tota la força) i el que el prepara.
    const themeNow = epic && !!state.theme && state.themeIn <= 0, buildUp = epic && !!state.theme && state.themeIn === 1;
    const wave = epic ? clamp(.64 + .3 * Math.sin(state.phase + index * 2 * Math.PI / state.wave) + (r() - .5) * .14, .3, .98)
      : clamp(.5 + .36 * Math.sin(state.phase + index * 2 * Math.PI / state.wave) + (r() - .5) * .14, .08, .97);
    // La primera resposta eixampla el motiu. Reservem el tutti per al retorn.
    const echo = epic && state.afterTheme;
    // A → B, B → C, C → D, D → A. La resposta esdevé la nova crida.
    const call = state.currentTheme || state.theme;
    const turn = state.themeCount || 0;
    const hooks = state.hooks || (epic && [call.motif.cells[0].join()]);
    const answerTheme = themeNow && (turn % 4 === 3 ? state.theme
      : createTheme(state.seed ^ Math.imul(turn + 1, 0x85ebca6b), hooks));
    const energy = !epic ? wave : themeNow ? Math.max(.92, wave)
      : buildUp ? .58 + .14 * wave : echo ? .53 + .13 * wave : Math.min(.74, wave);
    const calm = energy < (epic ? .45 : .32);
    const interlude = index > 2 && calm && r() < .25 && !buildUp;
    const texture = epic ? (energy < .52 ? 'pulse' : energy < .76 ? 'pulseChords' : 'full')
      : energy < .22 ? 'open' : energy < .36 ? 'roll' : energy < .62 ? 'arp' : energy < .82 ? 'arpHarmony' : 'wide';
    // Harmonia: la de l'últim capítol (variada) o una de nova, sempre continuant des de l'acord anterior.
    const from = state.lastChord && state.lastChord.key.tonic === key.tonic && state.lastChord.key.mode === key.mode ? state.lastChord.degree : null;
    let degrees;
    // El tema sempre sona sobre la seva progressió (dues vegades: antecedent i conseqüent).
    if (themeNow) degrees = [...THEME_CHORDS[key.mode], ...THEME_CHORDS[key.mode]];
    else if (epic && (echo || state.pendingKey)) degrees = progression(r, key.mode, null, moveTable);
    else if (state.progression && from && r() < .7) degrees = varyProgression(r, key.mode, state.progression, from, moveTable);
    else degrees = progression(r, key.mode, from, moveTable);
    const chords = degrees.map(d => makeChord(key, d, r, themeNow ? chordTable[key.mode][d][1][0] : null, chordTable));
    // L'últim fragment del capítol acaba a la dominant de la tonalitat nova (primer suspesa i després resolta).
    // Abans del tema, de vegades puja un to (el tema arriba més amunt).
    const lift = buildUp && state.chapterLeft > 1 && key.mode === 'major' && r() < .45;
    const modulating = state.chapterLeft <= 1 || lift;
    const upcoming = lift ? { tonic: pc(key.tonic + 2), mode: 'major' } : modulating ? nextKey(r, key, epic) : null;
    const halves = chords.map(c => [c]);
    if (upcoming || buildUp) {
      // Fins i tot sense modular, la quarta suspesa es resol just abans de la tònica.
      const destination = upcoming || key;
      const dom = pc(destination.tonic + 7);
      halves[BARS - 1] = epic
        ? [{ degree: 'V', root: dom, tones: SUS4T, quality: 'sus4', key: destination }, { degree: 'V', root: dom, tones: TRIAD, quality: '', key: destination }]
        : [{ degree: 'V', root: dom, tones: SUS4, quality: 'sus4', key: destination }, { degree: 'V', root: dom, tones: upcoming.mode === 'major' ? [0, 4, 7, 14] : [0, 4, 7, 10], quality: upcoming.mode === 'major' ? 'add9' : '7', key: destination }];
    } else if (!themeNow && r() < .35) {
      // De tant en tant, el darrer compàs es parteix en dos acords (p. ex. ii–V).
      const last = chords[BARS - 1], before = Object.keys(moveTable[key.mode]).filter(d => moveTable[key.mode][d][last.degree] && d !== last.degree);
      if (before.length) halves[BARS - 1] = [makeChord(key, pick(r, before), r, null, chordTable), last];
    }
    // Èpic: la semicadència sovint fa la quarta suspesa que es resol (sus4 → acord).
    if (epic && !themeNow && chords[3].tones === TRIAD && ['V', 'IV', 'bVII'].includes(chords[3].degree) && r() < .5) halves[3] = [{ ...chords[3], tones: SUS4T, quality: 'sus4' }, chords[3]];
    const bars = halves.map((list, bar) => list.map((chord, i) => ({ chord, start: bar * barBeats + i * barBeats / list.length, beats: barBeats / list.length })));
    const chordAt = beat => { const bar = bars[Math.min(BARS - 1, Math.floor(beat / barBeats))]; return (bar.find(h => beat >= h.start - 1e-6 && beat < h.start + h.beats - 1e-6) || bar[bar.length - 1]).chord; };

    // Motiu: el de l'anterior transformat (o un de nou en començar un capítol nou o canviar de compàs).
    let motif;
    if (!state.motif || state.motif.meter !== meter) motif = newMotif(r, meter, calm, cellTable);
    else if (state.freshMotif && r() < .55) motif = newMotif(r, meter, calm, cellTable);
    else motif = mutateMotif(r, state.motif, calm, cellTable);

    const { toMidi, toDeg } = scaleMap(key);
    const register = epic ? clamp(Math.round(state.register + (energy - .5) * 6 + (r() - .5) * 3), 66, 74)
      : clamp(Math.round(state.register + (energy - .5) * 6 + (r() - .5) * 3), 64, 74);
    const low = Math.max(epic ? 62 : 60, register - 8), high = register + (epic ? 10 : 11);
    const melody = [];
    let deg = toDeg(state.lastNote != null ? clamp(state.lastNote, low + 2, high - 2) : register);
    // Comença a prop de l'última nota (una mica cap al registre del fragment) i en una nota de l'acord.
    if (state.lastNote != null) { const gap = toDeg(register) - deg; if (Math.abs(gap) > 2) deg += Math.sign(gap); }
    const startDeg = deg;
    const segments = [
      { bars: [0, 1], cells: motif.cells, steps: motif.steps, anchor: startDeg },
      { bars: [2, 3], cells: [motif.cells[0], pick(r, cellTable[meter].half)], steps: motif.steps, anchor: startDeg + pick(r, [0, 0, 1, -1]), target: 'mid' },
      { bars: [4, 5], cells: r() < .7 ? motif.cells : [motif.cells[1], motif.cells[0]], steps: r() < .3 ? motif.steps.map((s, i) => i ? -s : 0) : motif.steps, anchor: startDeg + pick(r, [2, 1, 3, -1, 2]) },
      { bars: [6, 7], cells: [pick(r, cellTable[meter][calm ? 'calm' : 'flow']), pick(r, cellTable[meter].end)], steps: null, anchor: null, target: 'end' }
    ];
    if (epic && !themeNow) {
      // El setè compàs deixa el ritme que recollirà el fragment següent.
      if (state.link && !echo) {
        const entry = segments[interlude ? 2 : 0];
        entry.cells = [state.link.cell, motif.cells[1]];
        entry.steps = [...state.link.steps, ...motif.steps.slice(1)];
      }
      if (buildUp) {
        segments[2].cells = call.motif.cells;
        segments[2].steps = call.motif.steps;
      }
      const lastCell = segments[3].cells[0];
      if (state.link && lastCell.join() === state.link.cell.join())
        segments[3].cells[0] = pick(r, HOOK_CELLS.filter(c => c.join() !== lastCell.join()));
    }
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
        if (Math.abs(midi - prev) > (epic ? 12 : 9)) { midi = snapToChord(midi + (midi > prev ? -12 : 12), chord, 0); }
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

    if (themeNow) {
      melody.length = 0;
      const first = themeNotes(call, key, state.lastNote);
      const second = themeNotes(answerTheme, key, first.at(-1).midi);
      for (const [half, notes] of [first, second].entries()) {
        const phrase = notes.map(n => {
          const beat = n.beat + half * 16;
          return { beat, dur: n.dur, note: n.midi, bar: Math.floor(beat / 4), strong: beat % 2 === 0 };
        });
        // Ajustem l'enllaç, mantenint el ritme de la resposta en canviar de tonalitat.
        if (half) shapePhrase(phrase, chordAt, key, 60, 86, melody.at(-1).note, true);
        melody.push(...phrase);
      }
    }
    // Abans del tema, l'últim compàs es queda sense melodia.
    if (buildUp) for (let i = melody.length - 1; i >= 0; i--) if (melody[i].beat >= total - barBeats) melody.splice(i, 1);

    if (echo) {
      // Augmentació del primer compàs del tema: el piano el canta al doble de
      // durada i el segon acord en modifica el final. Després segueix la resposta.
      const opening = themeNotes(call, key, state.lastNote).filter(n => n.beat < 4);
      const answer = opening.map(n => ({
        beat: n.beat * 2, dur: n.dur * 2, note: n.midi,
        bar: Math.floor(n.beat / 2), strong: Number.isInteger(n.beat)
      }));
      melody.splice(0, melody.findIndex(n => n.beat >= 8), ...answer);
    }
    if (!themeNow) {
      const destination = buildUp ? [58, 88].map(p => themeNotes(call, upcoming || key, p)[0].midi) : null;
      shapePhrase(melody, chordAt, key, low, high, state.lastNote, epic, destination);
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
      if (!epic) pedal.push(start);
      const vel = (base, accent = 0) => clamp(Math.round(base + energy * 16 + accent + (r() - .5) * 8), 22, 96);
      if (epic) {
        // Pols de piano: l'octava del baix repetida a cada subdivisió (tresets, corxeres o semicorxeres), el
        // baix a cada temps i, amb més energia, acords tancats al registre mitjà.
        const sub = state.pulse === 'triplet' ? 1 / 3 : state.pulse === 'sixteenth' ? .25 : .5, count = Math.round(beats / sub);
        const pcs = chordPcs(c), stab = [];
        for (let n = 53; n <= 66 && stab.length < 3; n++) if (pcs.includes(pc(n)) && (!stab.length || n - stab[stab.length - 1] >= 3)) stab.push(n);
        for (let i = 0; i < count; i++) {
          const t = start + i * sub, onBeat = Math.abs(t - Math.round(t)) < 1e-6;
          // (Abans del tema, els dos últims compassos creixen i es queden sense acords.)
          const rise = buildUp && t >= total - 2 * barBeats, swell = rise ? Math.round((t - (total - 2 * barBeats)) * 2.6) : 0;
          left.push({ beat: t, dur: sub * .85, note: bass + 12, velocity: vel(onBeat ? 42 : 33, (i === 0 ? 6 : 0) + swell) });
          if (onBeat || texture === 'full') left.push({ beat: t, dur: onBeat ? Math.min(1, beats) * .95 : sub * .85, note: bass, velocity: vel(onBeat ? 46 : 30, (i === 0 ? 6 : 0) + swell) });
          if (!rise && texture !== 'pulse' && (onBeat || texture === 'full' && Math.abs((t - start) % 1 - .5) < 1e-6))
            for (const n of stab) left.push({ beat: t + .01, dur: (onBeat ? .45 : .3), note: n, velocity: vel(onBeat ? 34 : 28) });
        }
        continue;
      }
      left.push({ beat: start, dur: beats, note: bass, velocity: vel(46, 6) });
      if (texture === 'open') {
        left.push({ beat: start, dur: beats, note: tones[1], velocity: vel(34) });
        if (beats >= 2) left.push({ beat: start + (barBeats === 3 ? 1 : beats / 2), dur: beats / 2, note: tones[3] ?? tones[2], velocity: vel(32) });
      } else if (texture === 'roll') {
        tones.slice(1, 4).forEach((n, i) => left.push({ beat: start + .12 * (i + 1), dur: beats - .12 * (i + 1), note: n, velocity: vel(32 - i * 2) }));
        if (beats === 4) left.push({ beat: start + 2.5, dur: 1.5, note: tones[2], velocity: vel(28) });
      } else {
        const sixteenth = texture === 'wide' && bpm <= 74;
        const step = sixteenth ? .25 : .5, count = Math.round(beats / step);
        const shapes = barBeats === 3
          ? [[0, 1, 2, 3, 2, 1], [0, 1, 3, 2, 3, 1], [0, 2, 3, 4, 3, 2]]
          : [[0, 1, 2, 3, 4, 3, 2, 1], [0, 1, 2, 1, 3, 1, 2, 1], [0, 2, 3, 4, 1, 2, 3, 2], [0, 1, 3, 4, 5, 4, 3, 1]];
        const shape = sixteenth ? [0, 1, 2, 3, 4, 5, 4, 3, 2, 3, 4, 5, 4, 3, 2, 1] : shapes[(state.chapter + index) % shapes.length];
        for (let i = 1; i < count; i++) {
          const n = tones[Math.min(tones.length - 1, shape[i % shape.length])];
          left.push({ beat: start + i * step, dur: Math.min(step * 1.6, beats - i * step), note: n, velocity: vel(30, i % (barBeats === 3 ? 2 : 4) === 0 ? 4 : 0) });
        }
      }
    }
    // Mà dreta harmonitzada (una nota de l'acord per sota) o en octaves quan l'energia és alta.
    const right = [];
    // Dues respiracions de quatre compassos. La resposta creix una mica més.
    const shapeVel = beat => {
      const x = (beat % (total / 2)) / (total / 2);
      return Math.sin(Math.PI * x) * (beat < total / 2 ? 8 : 11) - 5 * x ** 4;
    };
    for (const n of melody) {
      const phrasing = themeNow ? (n.beat < 16 ? -5 : 4) : echo && n.beat < 8 ? -4 : 0;
      const velocity = clamp(Math.round((epic ? 64 : 58) + phrasing + energy * 20 + shapeVel(n.beat) + (n.strong ? 5 : 0) + (r() - .5) * 8), 30, 118);
      right.push({ beat: n.beat, dur: n.dur, note: n.note, velocity });
      const chord = chordAt(n.beat);
      if (epic) {
        if (texture !== 'pulse' && n.dur >= 1 && n.strong) {
          const below = [3, 4, 5, 7, 8, 9].map(i => n.note - i).find(m => chordPcs(chord).includes(pc(m)) && m > 57);
          if (below) right.push({ beat: n.beat + .01, dur: n.dur, note: below, velocity: velocity - 14 });
        }
        if (texture === 'full' && n.note - 12 > 57) right.push({ beat: n.beat, dur: n.dur, note: n.note - 12, velocity: velocity - 10 });
        continue;
      }
      if ((texture === 'arpHarmony' || texture === 'wide') && n.dur >= 1 && n.strong) {
        const below = [3, 4, 5, 7, 8, 9].map(i => n.note - i).find(m => chordPcs(chord).includes(pc(m)) && m > 55);
        if (below) right.push({ beat: n.beat + .02, dur: n.dur, note: below, velocity: velocity - 16 });
      }
      if (texture === 'wide' && n.dur >= .5 && n.note - 12 > 55) right.push({ beat: n.beat, dur: n.dur, note: n.note - 12, velocity: velocity - 12 });
    }
    const { notes: pad, voices } = state.pad || interlude
      ? padNotes(bars, epic, energy, state.padVoices) : { notes: [] };
    if (epic) state.padVoices = voices;
    // Èpic: el synth dobla la melodia quan l'energia puja, i la percussió marca el pols (bombo, timbales i plat).
    const lead = [];
    if (epic && texture !== 'pulse') for (const n of melody) {
      if ((buildUp && n.beat >= total - 2 * barBeats) || (echo && n.beat < 8)) continue;
      const reprise = themeNow && n.beat >= 16;
      if (!reprise && !n.strong && n.dur < 1) continue;
      const velocity = Math.round(56 + energy * 20 + (reprise ? 10 : 0));
      lead.push({ beat: n.beat, dur: n.dur, note: n.note, velocity });
    }
    const drums = [];
    if (epic && (texture !== 'pulse' || buildUp) && !interlude) for (let bar = 0; bar < BARS; bar++) {
      const b = bar * barBeats;
      // Abans del tema: redoble de timbales que creix durant tot l'últim compàs.
      if (buildUp && bar === BARS - 1) {
        for (let i = 0; i < 16; i++) drums.push({ beat: b + i * .25, dur: .25, note: [41, 43, 45, 47][Math.floor(i / 4)], velocity: clamp(44 + i * 4, 40, 112) });
        continue;
      }
      if (texture === 'pulse') continue;
      drums.push({ beat: b, dur: .25, note: 36, velocity: clamp(Math.round(78 + energy * 20), 60, 110) });
      if (texture === 'full') drums.push({ beat: b + 2, dur: .25, note: 36, velocity: clamp(Math.round(62 + energy * 16), 50, 96) });
      if (texture === 'full' && (bar === 0 || bar === 4)) drums.push({ beat: b, dur: 1, note: 49, velocity: bar === 0 ? 84 : 70 });
      // Redoble de timbales al final de cada frase de quatre compassos.
      if (bar % 4 === 3 && !echo && (bar === 7 || themeNow)) [50, 48, 47, 45, 43, 41].slice(texture === 'full' ? 0 : 3).forEach((note, i, list) => drums.push({ beat: b + 4 - (list.length - i) * .25, dur: .25, note, velocity: clamp(60 + i * 8 + Math.round(energy * 12), 50, 112) }));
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
    add(0, left, epic ? .004 : .008); add(0, right, .012); add(1, pad, 0); add(2, lead, .006); add(9, drums, .003);
    // Pedal de sosteniment: s'aixeca just després de cada canvi d'acord i es torna a prémer (pedal sincopat).
    for (const beat of pedal) {
      const t = at(beat);
      if (t > 0) events.push({ type: 'cc', channel: 0, controller: 64, value: 0, time: Math.min(seconds, t + .015) });
      events.push({ type: 'cc', channel: 0, controller: 64, value: 127, time: Math.min(seconds, t + .1) });
    }
    events.push({ type: 'cc', channel: 0, controller: 64, value: 0, time: seconds });
    events.sort((a, b) => a.time - b.time || (a.type === 'off' ? -1 : 0));
    const channels = [
      { channel: 0, bank: 0, program: 0, pan: 64, volume: 112, instrument: 'piano', reverb: epic ? 52 : 70 },
      { channel: 1, bank: 0, program: 94, pan: 64, volume: Math.round((epic ? 56 : 50) + energy * 16), instrument: 'synthPad', reverb: 96 }
    ];
    if (lead.length) channels.push({ channel: 2, bank: 0, program: 88, pan: 70, volume: 84, instrument: 'synthLead', reverb: 100 });
    if (drums.length) channels.push({ channel: 9, bank: 0, program: 0, pan: 64, volume: 100, instrument: 'drums', drums: true, reverb: 70 });
    const performance = {
      seconds,
      channels,
      events,
      mix: epic
        ? { piano: { low: 1, mid: 0, high: 1, volume: 0 }, synthPad: { low: -2, mid: -1, high: -3, volume: -1 }, synthLead: { low: -8, mid: -2, high: -9, volume: -1 },
          drums: { low: 3, mid: -3, high: -5, volume: -5 }, master: { low: 0, mid: 0, high: 0, volume: 2 } }
        : { piano: { low: 3, mid: -1, high: -2, volume: 0 }, synthPad: { low: -2, mid: -2, high: -4, volume: -3 }, master: { low: 0, mid: 0, high: -1, volume: 6 } },
      baseVolume: {}
    };

    // ── Estat per al fragment següent ──
    const lastMelody = melody[melody.length - 1];
    const lastHalf = bars[BARS - 1][bars[BARS - 1].length - 1];
    const info = {
      index, genre: (GENRES[state.genre] || GENRE).name, chapter: state.chapter, key: keyName(key), nextKey: upcoming ? keyName(upcoming) : null, bpm, meter, energy: Math.round(energy * 100) / 100,
      theme: themeNow, texture: themeNow ? 'Tema principal' : buildUp ? 'Preparant el tema…' : interlude ? (epic ? 'Pausa: el pols sol' : 'Interludi') : (epic ? EPIC_TEXTURES : TEXTURES)[texture], pad: !!pad.length, lead: !!lead.length, drums: !!drums.length, seconds,
      chords: bars.flatMap(bar => bar.map(h => ({ time: h.start * spb, label: chordLabel(h.chord) }))),
      melody: melody.map(n => ({ time: n.beat * spb, dur: n.dur * spb, note: n.note })),
      notes: [...left, ...right].map(n => ({ time: n.beat * spb, dur: n.dur * spb, note: n.note })).sort((a, b) => a.time - b.time),
      firstNote: melody[0]?.note ?? null, lastNote: lastMelody?.note ?? null
    };
    state.index++;
    state.motif = themeNow ? answerTheme.motif : motif; state.freshMotif = false;
    if (epic) {
      if (themeNow) {
        const rhythm = answerTheme.motif.cells[0].join();
        state.hooks = answerTheme === state.theme ? [rhythm] : [...hooks, rhythm];
        state.currentTheme = answerTheme;
        state.themeCount = turn + 1;
      }
      const link = melody.filter(n => n.bar === 6);
      state.link = {
        cell: link.map(n => n.dur),
        steps: link.map((n, i) => i ? toDeg(n.note) - toDeg(link[i - 1].note) : 0)
      };
      state.afterTheme = themeNow;
      state.pendingKey = upcoming;
    }
    if (epic && state.theme) state.themeIn = themeNow ? 4 + Math.floor(r() * 3) : state.themeIn - 1;
    state.lastNote = lastMelody ? lastMelody.note : state.lastNote;
    state.bass = bass;
    state.register = epic ? clamp(Math.round(register * .7 + 70 * .3), 66, 75) : clamp(Math.round(register * .7 + 67 * .3), 64, 72);
    state.progression = degrees;
    state.lastChord = lastHalf.chord;
    state.chapterLeft--;
    if (upcoming) {
      // Capítol nou: tonalitat nova (el primer acord serà la tònica), de vegades amb un altre compàs i tempo.
      state.key = upcoming; state.chapter++; state.chapterLeft = 3 + Math.floor(r() * 4);
      state.progression = null; state.freshMotif = !epic;
      state.lastChord = { degree: upcoming.mode === 'major' ? 'V' : 'v', key: upcoming, root: pc(upcoming.tonic + 7), tones: epic ? TRIAD : SUS4 };
      if (epic) {
        // Cada capítol una mica més ràpid (amb algun respir), i de tant en tant un altre pols.
        state.bpm = clamp(state.bpm + pick(r, [2, 3, 4, -3, 0]), 84, 112);
        if (bpm >= 108) state.bpm = bpm - 3;
        if (!buildUp && !themeNow && r() < .35) state.pulse = pick(r, ['triplet', 'eighth', 'sixteenth'].filter(p => p !== state.pulse));
      } else {
      if (r() < .2) state.meter = state.meter === 4 ? 3 : 4;
      state.bpm = clamp(state.bpm + pick(r, [-3, -2, 2, 3, 0]), 58, 78);
      if (r() < .35) state.pad = !state.pad;
      }
      state.wave = clamp(state.wave + (r() - .5) * 3, 7, 14);
    }
    return { performance, info };
  }

  // ── Reproductor (navegador) ──────────────────────────────────────────
  // Els fragments se sumen en una sola ona contínua (la cua de cada un, damunt de l'inici del següent) i sonen
  // per un element <audio>, com qualsevol ràdio: així el mòbil els deixa sonar amb la pantalla apagada.
  //  · «stream»: l'ona es codifica en MP3 en un worker i s'afegeix a una MediaSource (sense cap tall).
  //  · «chunks» (si el navegador no té MediaSource per a MP3): cada fragment és un WAV i es posen l'un rere l'altre.
  // Sempre n'hi ha un parell de compostos per endavant; la generació la mouen un temporitzador i els
  // «timeupdate» de l'àudio (que continuen arribant amb la pantalla apagada).
  const softClip = x => { const a = Math.abs(x); return a < .9 ? x : Math.sign(x) * (.9 + .1 * Math.tanh((a - .9) / .1)); };
  function createPlayer({ render, media, encoderUrl, wav, rate = 44100, ahead = 70, kbps = 160, onChange = () => {}, onError = () => {} }) {
    const MSE = typeof window !== 'undefined' ? window.ManagedMediaSource || window.MediaSource : null;
    const streamable = () => !!(MSE?.isTypeSupported?.('audio/mpeg') && typeof Worker !== 'undefined' && encoderUrl);
    let session = 0, state = null, genre = 'relax', busy = false, failures = 0, halted = false, timer = null, paused = false, underruns = 0;
    let mode = null, carry = null, produced = 0, fragments = [], status = { stage: 'idle', value: 0 };
    let source = null, buffer = null, pending = [], encoder = null, serial = 0, objectUrl = null, forceChunks = false;
    const waits = new Map();
    let chunks = [], chunk = null, clockEnd = 0, silence = null;
    const report = (stage, value = 0) => { status = { stage, value }; onChange(); };
    const streamTime = () => mode === 'stream' ? media.currentTime || 0 : chunk ? chunk.start + (media.currentTime || 0) : clockEnd;
    // Un instant de silenci per desbloquejar l'element dins del toc (iOS no deixa sonar res més tard si no).
    const unlock = () => {
      if (!silence && wav) silence = URL.createObjectURL(new Blob([wav([new Float32Array(2205), new Float32Array(2205)], 44100)], { type: 'audio/wav' }));
      if (silence) { media.src = silence; media.play().catch(() => {}); }
    };
    function encode(left, right) {
      const id = ++serial;
      return new Promise((resolve, reject) => { waits.set(id, { resolve, reject }); encoder.postMessage({ type: 'encode', id, left, right }, [left.buffer, right.buffer]); });
    }
    function pump() {
      if (!buffer || buffer.updating || mode !== 'stream') return;
      if (pending.length) { try { buffer.appendBuffer(pending.shift()); } catch (error) { fallback(error); } return; }
      // L'àudio que ja ha sonat fa més d'un minut es treu de la memòria.
      const t = media.currentTime || 0;
      if (buffer.buffered.length && t - buffer.buffered.start(0) > 90) { try { buffer.remove(0, t - 45); } catch {} }
    }
    function playNextChunk() {
      if (chunk) { URL.revokeObjectURL(chunk.url); clockEnd = chunk.start + chunk.seconds; }
      chunk = chunks.shift() || null;
      if (!chunk) { if (fragments.length) underruns++; onChange(); return; }
      media.src = chunk.url;
      if (!paused) media.play().catch(() => {});
      onChange();
    }
    media.addEventListener('ended', () => { if (mode === 'chunks' && session) { playNextChunk(); step(session); } });
    media.addEventListener('timeupdate', () => { if (mode && state) step(session); });
    media.addEventListener('waiting', () => { if (mode === 'stream' && fragments.length && !paused) { underruns++; onChange(); } });
    media.addEventListener('error', () => { if (mode === 'stream' && media.error) fallback(media.error); });
    for (const type of ['play', 'pause', 'playing']) media.addEventListener(type, () => onChange());
    // Si MediaSource o el codificador fallen, es torna a començar encadenant WAV.
    function fallback(error) {
      if (mode !== 'stream' || forceChunks) return;
      console.warn('Piano: es passa a fragments WAV', error);
      forceChunks = true;
      const seed = (state?.seed ?? 1) + 1;
      start(seed, genre, true);
    }
    async function step(mine) {
      if (busy || halted || mine !== session || !state || (mode === 'stream' && !buffer)) return;
      if (produced / rate - streamTime() > ahead) return;
      busy = mine;
      try {
        const { performance, info } = composeFragment(state);
        report(fragments.length ? 'next' : 'loading', 0);
        const channels = await render({ importedPerformance: performance }, rate, { onProgress: p => { if (mine === session) report(p?.stage === 'loading' ? 'bank' : fragments.length ? 'next' : 'loading', p?.value ?? null); } });
        if (mine !== session) return;
        const [left, right] = channels, body = Math.min(left.length, Math.round(info.seconds * rate));
        if (carry) for (let i = 0; i < carry[0].length && i < left.length; i++) { left[i] += carry[0][i]; right[i] += carry[1][i]; }
        const outL = left.slice(0, body), outR = right.slice(0, body);
        for (let i = 0; i < body; i++) { outL[i] = softClip(outL[i]); outR[i] = softClip(outR[i]); }
        carry = [left.slice(body), right.slice(body)];
        const entry = { start: produced / rate, end: (produced + body) / rate, info };
        produced += body;
        if (mode === 'stream') {
          const bytes = await encode(outL, outR);
          if (mine !== session) return;
          if (bytes.length) { pending.push(bytes); pump(); }
        } else {
          chunks.push({ url: URL.createObjectURL(new Blob([wav([outL, outR], rate)], { type: 'audio/wav' })), start: entry.start, seconds: body / rate });
          if (!chunk || chunk.url === silence) playNextChunk();
        }
        fragments.push(entry);
        const t = streamTime();
        fragments = fragments.filter(f => f.end > t - 5);
        failures = 0;
        report('ready', 1);
      } catch (error) {
        if (mine !== session) return;
        console.error(error);
        if (++failures >= 3) { halted = true; report('error', 0); onError(error); return; }
      } finally { if (busy === mine) busy = false; }
      if (mine === session && !halted) setTimeout(() => step(mine), 50);
    }
    // S'ha de cridar dins d'un toc (el navegador només deixa engegar el so així).
    function start(seed, kind = genre, keepFallback = false) {
      stop(keepFallback);
      genre = GENRES[kind] ? kind : 'relax';
      state = createState(seed, genre);
      const mine = ++session;
      mode = !forceChunks && streamable() ? 'stream' : 'chunks';
      if (mode === 'stream') {
        source = new MSE();
        if (window.ManagedMediaSource && MSE === window.ManagedMediaSource) media.disableRemotePlayback = true;
        objectUrl = URL.createObjectURL(source);
        media.src = objectUrl;
        source.addEventListener('sourceopen', () => {
          if (mine !== session) return;
          try { buffer = source.addSourceBuffer('audio/mpeg'); buffer.mode = 'sequence'; }
          catch (error) { fallback(error); return; }
          buffer.addEventListener('updateend', pump);
          step(mine);
        }, { once: true });
        encoder = new Worker(encoderUrl);
        encoder.onmessage = ({ data }) => {
          const wait = waits.get(data.id); if (!wait) return;
          waits.delete(data.id);
          if (data.type === 'error') wait.reject(new Error(data.message)); else wait.resolve(data.bytes);
        };
        encoder.onerror = event => { event.preventDefault?.(); for (const wait of waits.values()) wait.reject(new Error('codificador')); waits.clear(); fallback(new Error('No s’ha pogut iniciar el codificador MP3')); };
        encoder.postMessage({ type: 'init', rate, kbps });
        media.play().catch(() => {});
      } else unlock();
      report('loading', 0);
      timer = setInterval(() => step(mine), 1000);
      if (mode === 'chunks') step(mine);
    }
    function stop(keepFallback = false) {
      session++; clearInterval(timer); timer = null;
      if (!keepFallback) forceChunks = false;
      media.pause(); media.removeAttribute('src'); media.load();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      for (const c of [chunk, ...chunks]) if (c && c.url !== silence) URL.revokeObjectURL(c.url);
      encoder?.terminate();
      for (const wait of waits.values()) wait.reject(new Error('aturat'));
      waits.clear();
      source = null; buffer = null; pending = []; encoder = null; objectUrl = null; chunks = []; chunk = null; clockEnd = 0;
      fragments = []; produced = 0; carry = null; busy = false; failures = 0; halted = false; paused = false; underruns = 0;
      mode = null; state = null;
      status = { stage: 'idle', value: 0 };
    }
    return {
      start: (seed, kind) => start(seed, kind),
      stop: () => stop(),
      retry() { if (!state) return; failures = 0; halted = false; report(fragments.length ? 'next' : 'loading', 0); step(session); },
      pause() { if (!state) return; paused = true; media.pause(); onChange(); },
      resume() { if (!state) return; paused = false; media.play().catch(() => {}); onChange(); },
      // Torna a engegar el so si el sistema l'ha aturat pel seu compte (una trucada, una altra app…).
      wake() { if (state && !paused && media.paused && (mode === 'stream' || chunk)) media.play().catch(() => {}); step(session); },
      get state() {
        const t = streamTime();
        const current = fragments.find(f => t >= f.start && t < f.end) || null;
        const playing = !!current && !media.paused && (mode === 'stream' || !!chunk);
        return {
          active: !!state, mode, genre, paused, playing, status, time: t, elapsed: t, underruns,
          current: current && { ...current.info, offset: t - current.start },
          ready: fragments.filter(f => f.start > t).length,
          ahead: Math.max(0, produced / rate - t)
        };
      }
    };
  }

  return { GENRE, GENRES, BARS, NAMES, createState, composeFragment, createPlayer, keyName };
});
