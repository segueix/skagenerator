'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../radioambient.js');
const builder = require('../song-builder.js');
const { createPerformance } = require('../audio/performance.cjs');

test('acords per símbols: prestats, dominants secundàries i setenes', () => {
  const pcs = s => engine.chordFromSymbol(0, s).pcs;
  assert.deepEqual(pcs('V7/vi'), [4, 8, 11, 2]);
  assert.deepEqual(pcs('bVII'), [10, 2, 5]);
  assert.deepEqual(pcs('iv'), [5, 8, 0]);
  assert.deepEqual(pcs('ii7'), [2, 5, 9, 0]);
  assert.deepEqual(pcs('Imaj7'), [0, 4, 7, 11]);
  assert.deepEqual(pcs('vii°'), [11, 2, 5]);
  assert.throws(() => engine.chordFromSymbol(0, 'X7'));
});

test('cada subgènere fa servir el seu llenguatge harmònic', () => {
  const symbols = {};
  for (const [key, sg] of Object.entries(engine.SUBGENRES).filter(([, sg]) => !sg.experimental)) {
    const [tonic, mode] = sg.keys[0], set = new Set();
    for (const type of ['verse', 'chorus', 'bridge']) for (let rev = 1; rev <= 5; rev++) {
      const spec = engine.composeSongPart({ seed: 3, style: sg.style, bpm: sg.bpm[0], tonic, mode, subgenre: key }, { type, bars: 4, energy: 60, revision: rev, instruments: ['bass'] });
      spec.chords.forEach(c => set.add(c.symbol));
    }
    symbols[key] = set;
  }
  assert(symbols.jamaican.has('V7') && symbols.jamaican.has('ii7'), 'jazz jamaicà amb setenes');
  assert(symbols.hardcore.has('bII'), 'hardcore amb el bII frigi');
  assert(symbols.horrorpunk.has('bVI'), 'horror punk amb acords prestats foscos');
  assert(!symbols.punk77.has('ii7'));
  assert.throws(() => engine.composeSongPart({ seed: 3, style: 'ska', bpm: 140, tonic: 0, mode: 'major', subgenre: 'hardcore' }, { type: 'verse', bars: 4, energy: 60, revision: 1 }), /Subgènere/);
});

test('el balanceig endarrereix les corxeres a contratemps', () => {
  const sp = swing => engine.composeSongPart({ seed: 3, style: 'ska', bpm: 120, tonic: 5, mode: 'major', ...(swing ? { swing } : {}) }, { type: 'verse', bars: 2, energy: 60, revision: 1, instruments: ['guitar'] });
  // (El primer cop de corda de cada rasgueig: l'skank recorre les quatre cordes en uns 30–45 ms.)
  const offbeats = s => createPerformance(s).events.filter(e => e.type === 'on' && e.channel === 0).map(e => e.time).sort((a, b) => a - b)
    .filter((t, i, all) => !i || t - all[i - 1] > .06).map(t => (t / s.beat) % 1);
  const straight = offbeats(sp()), swung = offbeats(sp(.45));
  assert(straight.every(f => Math.abs(f - .5) < .05));
  assert(swung.every(f => f > .53 && f < .63), swung.slice(0, 4).join(','));
});

test('el riff identifica la cançó: es repeteix, s’harmonitza i les respostes no trepitgen la veu', () => {
  const settings = { seed: 4242, style: 'ska', bpm: 140, tonic: 0, mode: 'major', subgenre: 'twotone' };
  const chorus = rev => engine.composeSongPart(settings, { type: 'chorus', bars: 8, energy: 90, revision: rev, instruments: ['trumpet', 'trombone'],
    layers: { trumpet: 1, trombone: 1 }, lineModes: { trumpet: 'riff', trombone: 'riff' } });
  const a = chorus(1), b = chorus(3), rhythm = s => s.lines.trumpet.map(n => [n[0] % 2, n[1], n[3]]);
  assert.deepEqual(rhythm(a), rhythm(b), 'mateix ritme de riff amb acords diferents');
  assert.notDeepEqual(rhythm(a), rhythm(engine.composeSongPart({ ...settings, seed: 777 }, { type: 'chorus', bars: 8, energy: 90, revision: 1, instruments: ['trumpet'], layers: { trumpet: 1 }, lineModes: { trumpet: 'riff' } })));
  a.lines.trumpet.forEach((n, i) => { const d = n[2] - a.lines.trombone[i][2]; assert(d >= 3 && d <= 5, `tercera per sota: ${d}`); });
  const verse = engine.composeSongPart(settings, { type: 'verse', bars: 8, energy: 60, revision: 2, instruments: ['vocal', 'trumpet'],
    layers: { vocal: 2, trumpet: 1 }, lineModes: { trumpet: 'answer' } });
  const span = ([b, t, , d]) => [b * 4 + t, b * 4 + t + d];
  assert(verse.lines.trumpet.length > 0);
  for (const horn of verse.lines.trumpet.map(span)) for (const voice of verse.lines.vocal.map(span))
    assert(horn[0] >= voice[1] - 1e-6 || horn[1] <= voice[0] + 1e-6, 'la resposta sona als silencis de la veu');
});

test('la cançó automàtica compon cançons senceres de 2 a 4 minuts per a cada subgènere', () => {
  const titles = new Set(), fingerprints = new Set();
  for (const key of Object.keys(engine.SUBGENRES).filter(k => !engine.SUBGENRES[k].experimental)) for (const [seed, minutes] of [[11, 2], [22, 3], [33, 4]]) {
    const song = builder.createAutoSong(engine, key, { seed, minutes });
    const seconds = song.sections.reduce((t, s) => t + s.bars * 240 / (s.bpm || song.settings.bpm), 0);
    assert(seconds >= 110 && seconds <= 255, `${key} ${minutes} min: ${seconds.toFixed(0)} s`);
    assert(Math.abs(seconds - minutes * 60) < 75, `${key}: ${seconds.toFixed(0)} s per a ${minutes} min`);
    let at = 0; for (const s of song.sections) { assert.equal(s.start, at); assert(s.bars <= 32); at += s.bars; }
    assert.equal(at, song.settings.bars);
    for (const c of song.clips) {
      assert(!song.base.instruments.includes(c.instrument));
      assert(!song.clips.some(o => o !== c && o.instrument === c.instrument && o.start < c.start + c.bars && c.start < o.start + o.bars));
    }
    assert(song.clips.some(c => c.line === 'riff'), 'té riff');
    for (const sec of song.sections) {
      const active = song.clips.filter(c => c.start < sec.start + sec.bars && sec.start < c.start + c.bars);
      const h = song.harmony[sec.type] || 1, lineModes = Object.fromEntries(active.filter(c => c.line).map(c => [c.instrument, c.line]));
      const part = { type: sec.type, bars: sec.bars, energy: sec.energy, revision: h, groove: { ...song.settings.groove, ...(sec.groove || {}) },
        instruments: [...song.base.instruments.filter(n => !(sec.mute || []).includes(n)), ...active.map(c => c.instrument)], layers: Object.fromEntries(active.map(c => [c.instrument, c.revision])) };
      if (['intro', 'verse', 'chorus'].includes(sec.type)) part.variantIndex = (h - 1) % 5;
      for (const f of ['bpm', 'transpose', 'feel', 'cymbals', 'ending', 'entrance', 'exit']) if (sec[f] !== undefined) part[f] = sec[f];
      if (sec.closing && sec.type === 'outro') part.closing = sec.closing;
      if (Object.keys(lineModes).length) part.lineModes = lineModes;
      const spec = engine.composeSongPart(song.settings, part);
      if (spec.instruments.length) assert(createPerformance(spec).events.length > 0);
    }
    titles.add(song.title);
    fingerprints.add(JSON.stringify([song.settings.subgenre, song.settings.bpm, song.settings.tonic, song.settings.mode]));
  }
  assert(fingerprints.size >= 20, 'cançons diferents entre elles');
  assert.deepEqual(builder.createAutoSong(engine, 'poppunk', { seed: 9 }), builder.createAutoSong(engine, 'poppunk', { seed: 9 }), 'reproduïble');
});

test('una secció pot quedar sense cap instrument (base silenciada) i continua tenint acords i durada', () => {
  const spec = engine.composeSongPart({ seed: 5, style: 'ska', bpm: 140, tonic: 0, mode: 'major' }, { type: 'intro', bars: 4, energy: 50, revision: 1, instruments: [] });
  assert.equal(spec.instruments.length, 0); assert.equal(spec.chords.length, 4); assert(spec.seconds > 6);
  // Patró propi de l'orgue de la base en una secció.
  const organ = engine.composeSongPart({ seed: 5, style: 'ska', bpm: 140, tonic: 0, mode: 'major' }, { type: 'verse', bars: 2, energy: 50, revision: 1, instruments: ['organ'], layers: { organ: 3 } });
  assert.equal(organ.layers.organ, 2);
});

test('el selector de qualitat puntua l’harmonia, el clímax, les cadències i els xocs entre línies', () => {
  const C = engine.chordFromSymbol(0, 'I'), chords = Array(4).fill(C);
  // Mateix contorn: notes de l'acord a temps (do-mi-sol) contra notes de fora (re-fa-la).
  const line = pitches => pitches.map((p, i) => [Math.floor(i / 4), i % 4, p, i === pitches.length - 1 ? 2 : 1]);
  const inside = line([60, 62, 64, 65, 67, 65, 64, 62, 60, 62, 64, 62, 60]), outside = line([62, 64, 65, 67, 69, 67, 65, 64, 62, 64, 65, 64, 62]);
  assert(builder.lineScore(inside, { chords }) > builder.lineScore(outside, { chords }) + 1, 'encaix amb els acords');
  // Una segona menor sostinguda contra una altra línia resta punts.
  const clash = inside.map(([b, t, , d]) => [b, t, 61, d]), unison = inside.map(([b, t, p, d]) => [b, t, p - 12, d]);
  assert(builder.lineScore(inside, { chords, others: [unison] }) > builder.lineScore(inside, { chords, others: [clash] }) + 3, 'xocs');
  // Un sol clímax per frase.
  const one = line([60, 62, 64, 67, 72, 67, 64, 62, 60]), many = line([60, 72, 64, 72, 62, 72, 64, 72, 60]);
  assert(builder.lineScore(one) > builder.lineScore(many));
  // La forma de la cançó: estrofa i tornada diferents i arribada a la tornada des de la dominant.
  const form = map => builder.harmonyScore(type => map[type] || null);
  assert(form({ verse: ['vi', 'IV', 'ii', 'V'], chorus: ['I', 'V', 'vi', 'IV'] }) > form({ verse: ['I', 'V', 'vi', 'IV'], chorus: ['I', 'V', 'vi', 'IV'] }) + 3);
});

test('la cançó automàtica tria versions sense xocs i amb la veu de la tornada més aguda', () => {
  for (const key of ['twotone', 'poppunk', 'rocksteady']) {
    const song = builder.createAutoSong(engine, key, { seed: 31 });
    const voice = type => {
      const sec = song.sections.find(s => s.type === type), clip = song.clips.find(c => c.instrument === 'vocal' && c.start === sec.start);
      const h = song.harmony[type] || 1, p = { type, bars: sec.bars, energy: sec.energy, revision: h, instruments: ['vocal'], layers: { vocal: clip.revision } };
      if (['intro', 'verse', 'chorus'].includes(type)) p.variantIndex = (h - 1) % 5;
      for (const f of ['bpm', 'transpose']) if (sec[f] !== undefined) p[f] = sec[f];
      const line = engine.composeSongPart(song.settings, p).lines.vocal;
      return line.reduce((t, n) => t + n[2], 0) / line.length;
    };
    assert(voice('chorus') > voice('verse') + 1, `${key}: tornada més aguda que l’estrofa`);
  }
});

test('inicis, finals i silencis: cada clic en tria uns altres i la cançó continua sent vàlida', () => {
  const song = builder.createAutoSong(engine, 'punk77', { seed: 77 });
  assert(song.edges && builder.OPENINGS[song.edges.opening] && builder.CLOSINGS[song.edges.closing], 'la cançó automàtica en porta');
  const seen = { opening: new Set(), closing: new Set(), middle: new Set() };
  let previous = song.edges;
  for (let seed = 1; seed <= 30; seed++) {
    const result = builder.designEdges(engine, song, { seed });
    assert.notEqual(result.opening, previous.opening, 'no repeteix l’inici');
    assert.notEqual(result.closing, previous.closing, 'no repeteix el final');
    for (const k of ['opening', 'closing', 'middle']) seen[k].add(result[k]);
    previous = song.edges;
    // Només hi ha un silenci al mig, just abans d'una tornada, i els clips afegits no es dupliquen.
    const silent = song.sections.filter(s => ['break', 'silence'].includes(s.ending));
    assert(silent.length <= 1);
    for (const sec of silent) assert.equal(song.sections[song.sections.indexOf(sec) + 1].type, 'chorus');
    assert(song.clips.filter(c => c.edge).length <= 2);
    for (const sec of song.sections) {
      const active = song.clips.filter(c => c.start < sec.start + sec.bars && sec.start < c.start + c.bars && !(sec.mute || []).includes(c.instrument));
      const part = { type: sec.type, bars: sec.bars, energy: sec.energy, revision: 1, instruments: [...song.base.instruments.filter(n => !(sec.mute || []).includes(n)), ...new Set(active.map(c => c.instrument))],
        layers: Object.fromEntries(active.map(c => [c.instrument, c.revision])) };
      for (const f of ['bpm', 'feel', 'ending', 'entrance', 'exit']) if (sec[f] !== undefined) part[f] = sec[f];
      if (sec.closing) part.closing = sec.closing;
      const spec = engine.composeSongPart(song.settings, part);
      if (spec.instruments.length) createPerformance(spec);
    }
  }
  assert(seen.opening.size >= 7, `inicis diferents: ${[...seen.opening]}`);
  assert(seen.closing.size >= 6, `finals diferents: ${[...seen.closing]}`);
  assert(seen.middle.has('break') && seen.middle.has('silence') && seen.middle.has('none'));
  // Triats a mà: bateria sola a l'inici i la banda que calla per capes al final.
  builder.designEdges(engine, song, { seed: 3, opening: 'drums', closing: 'breakdown', middle: 'none' });
  const first = song.sections[0], last = song.sections.at(-1);
  assert.deepEqual(first.mute, song.base.instruments.filter(n => n !== 'drums').concat(first.mute.filter(n => !song.base.instruments.includes(n))));
  assert(!('drums' in last.exit) && Object.values(last.exit).every(b => b >= 1 && b <= last.bars));
  // El fos d'entrada es desfà en triar-ne un altre.
  builder.designEdges(engine, song, { seed: 4, opening: 'fadein', closing: 'fadeout', middle: 'none' });
  assert.equal(song.sections[0].fade, 'in'); assert.equal(song.sections.at(-1).fade, 'out'); assert.equal(song.sections.at(-1).closing, 'fade');
  builder.designEdges(engine, song, { seed: 5, opening: 'band', closing: 'hit', middle: 'none' });
  assert.equal(song.sections[0].fade, undefined); assert.equal(song.sections.at(-1).fade, undefined); assert.equal(song.sections.at(-1).closing, undefined);
});

test('la cançó automàtica tria la millor de diverses candidates i fa créixer les estrofes', () => {
  const one = builder.createAutoSong(engine, 'poppunk', { seed: 12, candidates: 1 }), three = builder.createAutoSong(engine, 'poppunk', { seed: 12 });
  assert.deepEqual(builder.createAutoSong(engine, 'poppunk', { seed: 12 }), three, 'reproduïble');
  for (const song of [one, three]) {
    const verses = song.sections.filter(s => s.type === 'verse');
    for (let i = 1; i < verses.length; i++) assert(verses[i].energy > verses[i - 1].energy, 'cada estrofa més plena');
  }
});

test('la cançó automàtica fa servir els recursos especials amb mesura i als millors moments', () => {
  const counts = {};
  for (const key of Object.keys(engine.SUBGENRES).filter(k => !engine.SUBGENRES[k].experimental)) for (let seed = 1; seed <= 6; seed++) for (const minutes of [2, 4]) {
    const song = builder.createAutoSong(engine, key, { seed: seed * 13 + minutes, minutes });
    const seconds = song.sections.reduce((t, s) => t + s.bars * 240 / (s.bpm || song.settings.bpm), 0);
    const stops = song.sections.filter(s => s.ending === 'stop'), silent = song.sections.filter(s => ['break', 'silence'].includes(s.ending));
    const fades = song.sections.filter(s => s.fade), colors = song.clips.filter(c => c.color);
    const used = (song.edges.opening !== 'band') + (song.edges.closing !== 'hit') + stops.length + silent.length + colors.length;
    assert(used <= (seconds < 150 ? 2 : seconds < 210 ? 3 : 4), `${key} ${seed}: ${used} recursos en ${seconds.toFixed(0)} s`);
    assert(stops.length <= 1 && silent.length <= 1 && fades.length <= 1 && colors.length <= 1, `${key} ${seed}: sense abusar`);
    // Silencis i aturades només abans d'una tornada, i mai seguits.
    for (const sec of [...stops, ...silent]) assert.equal(song.sections[song.sections.indexOf(sec) + 1].type, 'chorus');
    if (stops.length && silent.length) assert(Math.abs(song.sections.indexOf(stops[0]) - song.sections.indexOf(silent[0])) >= 2);
    // El fos de sortida només en un final prou llarg; el color, a la intro o al pont.
    if (song.sections.at(-1).fade === 'out') assert(song.sections.at(-1).bars >= 4);
    for (const c of colors) assert(['intro', 'bridge', 'solo'].includes(song.sections.find(s => s.start === c.start).type));
    counts[used] = (counts[used] || 0) + 1;
  }
  assert(Object.keys(counts).length >= 3, `quantitats variades: ${JSON.stringify(counts)}`);
  // Els subgèneres lents tendeixen al fos; el hardcore, al tall en sec.
  const closings = (key, n = 8) => Array.from({ length: n }, (_, i) => builder.createAutoSong(engine, key, { seed: 100 + i, candidates: 1 }).edges.closing);
  // (Amb les formes noves —dub, tag i les del corpus—, el rocksteady fa menys fosos, però encara n'hi ha sovint i mai un tall en sec.)
  const rocksteady = closings('rocksteady', 16);
  assert(rocksteady.filter(c => c === 'fadeout').length >= 5, JSON.stringify(rocksteady));
  assert(!rocksteady.includes('cold'));
  assert(closings('hardcore').filter(c => c === 'cold').length >= 5);
  assert(!closings('hardcore').includes('fadeout'));
});

test('comentaris de les cançons i informe exportable per analitzar-les', () => {
  const song = builder.createAutoSong(engine, 'poppunk', { seed: 8 });
  const chorus = song.sections.find(s => s.type === 'chorus');
  song.comments = [
    { id: 'c1', text: '  La tornada enganxa  ', bar: chorus.start, tag: 'melody', mood: 'good', created: 1 },
    { id: 'c2', text: 'Final massa sobtat', bar: null, tag: 'closing', mood: 'bad', created: 2 },
    { id: 'c3', text: 'Fora de la cançó', bar: 9999, tag: 'other', mood: 'idea', created: 3 },
    { id: 'c1', text: 'repetit', bar: null, tag: 'general', mood: 'good' },
    { id: 'c4', text: '   ', bar: null, tag: 'general', mood: 'good' },
    { id: 'c5', text: 'tema dolent', bar: null, tag: 'kazoo', mood: 'good' }];
  const clean = builder.cleanComments(song.comments, song.settings.bars);
  assert.deepEqual(clean.map(c => c.id), ['c1', 'c2', 'c3']);
  assert.equal(clean[0].text, 'La tornada enganxa');
  assert.equal(clean[2].bar, song.settings.bars - 1, 'el compàs es limita a la cançó');
  const report = builder.feedbackReport(engine, [{ rating: 4, created: 5, song }, { rating: 0, created: 6, song: { ...song, comments: [] } }], 0);
  assert.equal(report.format, 'skagenerator-feedback');
  assert.deepEqual(report.totals, { songs: 2, rated: 1, comments: 3 });
  const first = report.songs[0];
  assert.equal(first.rating, 4);
  assert.match(first.comments[0].where, /^Tornada \(compassos \d+–\d+\) · compàs \d+ · \d+:\d\d$/);
  assert.equal(first.comments[0].mood, '👍 M’agrada'); assert.equal(first.comments[1].where, 'Tota la cançó');
  assert.equal(first.summary.sections.length, song.sections.length);
  assert.equal(first.summary.resources.opening, song.edges.opening);
  assert.equal(first.project.title, song.title);
  assert(!('libraryId' in first.project));
  assert.doesNotThrow(() => JSON.stringify(report));
});

test('millores dels comentaris: transicions suaus, guitarra 2, varietat al punk i compensació de volum', () => {
  // Canvis de tempo de la cançó automàtica: com a molt un 7 % (abans hi havia salts del 35 %).
  for (const key of Object.keys(engine.SUBGENRES).filter(k => !engine.SUBGENRES[k].experimental)) for (let seed = 1; seed <= 4; seed++) {
    const song = builder.createAutoSong(engine, key, { seed: seed * 17 });
    for (const sec of song.sections) if (sec.bpm) assert(Math.abs(sec.bpm / song.settings.bpm - 1) <= .071, `${key}: ${sec.type} a ${sec.bpm} (cançó ${song.settings.bpm})`);
    // Una intro on la bateria no toca: entra a l'últim compàs amb un redoble.
    const intro = song.sections[0];
    if (intro.entrance?.drums !== undefined) assert.equal(intro.entrance.drums, intro.bars - 1);
    assert(!(intro.mute || []).includes('drums') || intro.bars < 2 || song.edges.opening === 'band', `${key}: la bateria no queda muda a la intro`);
    // Els subgèneres més densos mantenen la segona rítmica a les estrofes.
    if (['hardcore', 'horrorpunk'].includes(key)) for (const verse of song.sections.filter(s => s.type === 'verse'))
      assert(song.clips.some(c => c.instrument === 'guitar2' && c.start === verse.start), `${key}: guitarra 2 a l’estrofa`);
  }
  // El punk del 77 ja no surt sempre igual.
  const prints = new Set(), sounds = new Set();
  for (let seed = 1; seed <= 10; seed++) {
    const song = builder.createAutoSong(engine, 'punk77', { seed: seed * 31 });
    prints.add(JSON.stringify([song.settings.tonic, song.settings.mode, song.settings.groove, song.sections.map(s => s.type + s.bars).join()]));
    sounds.add(song.settings.fx.guitar.type);
  }
  assert(prints.size >= 8, `punk del 77 variat: ${prints.size}`); assert(sounds.size >= 3, `sons de guitarra: ${[...sounds]}`);
  // Ska jamaicà: baix més suau i vents més presents.
  const jamaican = builder.createAutoSong(engine, 'jamaican', { seed: 5 });
  assert(jamaican.settings.baseVolume.bass < 0 && jamaican.settings.volumes.trumpet > 0);
  // Reforç quan la cançó s'alenteix: un instrument que sosté el so.
  const song = builder.createAutoSong(engine, 'punk77', { seed: 3 });
  // Una secció del mig (no totes les formes tenen pont), sense guitarra 2, que s'alenteix.
  const bridge = song.sections.find((s, i) => i > 1 && s.type === 'verse');
  song.clips = song.clips.filter(c => !(c.instrument === 'guitar2' && c.start === bridge.start));
  bridge.bpm = Math.round(song.settings.bpm * .9);
  const added = builder.reinforceSlowdowns(song);
  assert.deepEqual(added.map(a => [a.section.id, a.instrument]), [[bridge.id, 'guitar2']]);
  assert.equal(builder.reinforceSlowdowns(song).length, 0, 'no es duplica');
  // Compensació: si calla una guitarra forta, la resta puja una mica (com a molt 3 dB).
  const verse = song.sections.find(s => s.type === 'verse');
  assert.equal(builder.densityBoost(song, song.sections.find(s => s.type === 'chorus')), 0);
  const before = builder.densityBoost(song, verse);
  verse.mute = ['guitar', 'guitar2'];
  const after = builder.densityBoost(song, verse);
  assert(after > before && after <= 3, `${before} → ${after}`);
});

test('la cançó automàtica deixa triar la tonalitat entre les del subgènere', () => {
  for (const [key, sg] of Object.entries(engine.SUBGENRES).filter(([, sg]) => !sg.experimental)) {
    assert(sg.keys.length >= 4, `${key}: diverses tonalitats`);
    for (const [tonic, mode] of sg.keys) {
      assert(sg.harmony[mode], `${key}: hi ha acords per al mode ${mode}`);
      const song = builder.createAutoSong(engine, key, { seed: 7, key: [tonic, mode], candidates: 1 });
      assert.deepEqual([song.settings.tonic, song.settings.mode], [tonic, mode]);
    }
    // Una tonalitat que no és del subgènere s'ignora (es tria a l'atzar entre les seves).
    const other = builder.createAutoSong(engine, key, { seed: 7, key: [1, 'major'], candidates: 1 });
    assert(sg.keys.some(([t, m]) => t === other.settings.tonic && m === other.settings.mode));
  }
});

test('estructures variades: es penalitza repetir la forma de les últimes cançons (sobretot al punk)', () => {
  const plan = s => s.sections.map(x => [x.type, x.bars]);
  assert.equal(builder.formSimilarity(plan({ sections: [{ type: 'intro', bars: 4 }, { type: 'verse', bars: 16 }] }), [['intro', 4], ['verse', 16]]), 1);
  assert(builder.formSimilarity([['intro', 4], ['verse', 16], ['chorus', 16]], [['chorus', 8], ['bridge', 8]]) < .4);
  for (const key of ['punk77', 'hardcore', 'horrorpunk', 'twotone']) {
    const measure = vary => {
      const recent = [], forms = new Set(); let sim = 0, n = 0;
      for (let i = 0; i < 10; i++) {
        const song = builder.createAutoSong(engine, key, { seed: 500 + i, recent: vary ? recent : [], vary });
        const p = plan(song);
        // Durada dins de 2–4 minuts i seccions vàlides.
        const seconds = song.sections.reduce((t, s) => t + s.bars * 240 / (s.bpm || song.settings.bpm), 0);
        assert(seconds >= 120 && seconds <= 240, `${key}: ${seconds.toFixed(0)} s`);
        for (const r of recent.slice(0, 3)) { sim += builder.formSimilarity(p, r.plan); n++; }
        recent.unshift({ subgenre: key, style: song.settings.style, plan: p });
        forms.add(p.map(([t]) => t).join());
      }
      return { forms: forms.size, sim: sim / n };
    };
    const off = measure(false), on = measure(true);
    assert(on.sim < off.sim, `${key}: menys semblança (${off.sim.toFixed(2)} → ${on.sim.toFixed(2)})`);
    assert(on.forms >= 6, `${key}: ${on.forms} formes diferents de 10`);
  }
  // Pont trencat a mig temps i riff curt entre blocs: tenen arranjament propi.
  let breakdown = false, riff = false;
  for (let seed = 1; seed <= 40 && !(breakdown && riff); seed++) {
    const song = builder.createAutoSong(engine, 'punk77', { seed, candidates: 1 });
    for (const sec of song.sections) {
      const clips = song.clips.filter(c => c.start === sec.start);
      if (sec.type === 'bridge' && sec.feel?.bass === .5) { breakdown = true; assert(clips.some(c => c.instrument === 'guitar2')); }
      if (sec.type === 'solo' && sec.bars === 4) { riff = true; assert(clips.some(c => c.line === 'riff')); }
    }
  }
  assert(breakdown && riff);
});

test('punk: es tria quantes guitarres té la cançó (1, 2 o 3)', () => {
  const guitarsOf = song => new Set(song.clips.map(c => c.instrument).filter(n => n.startsWith('guitar')));
  for (const key of ['punk77', 'hardcore', 'horrorpunk', 'poppunk']) for (let seed = 1; seed <= 6; seed++) {
    const one = builder.createAutoSong(engine, key, { seed, guitars: 1 }), two = builder.createAutoSong(engine, key, { seed, guitars: 2 });
    const three = builder.createAutoSong(engine, key, { seed, guitars: 3 });
    assert.equal(one.settings.guitars, 1); assert.equal(guitarsOf(one).size, 0, `${key}: només la rítmica de la base`);
    assert(!guitarsOf(two).has('guitar2'), `${key}: sense segona rítmica`);
    assert(three.clips.some(c => c.instrument === 'guitar2') && three.clips.some(c => c.instrument === 'guitar3'));
    // Sense solista, no hi ha inici ni final amb el riff sol.
    assert(one.edges.opening !== 'riff' && one.edges.closing !== 'riff');
    // «Inici i final nous» i el reforç de tempo també ho respecten.
    builder.designEdges(engine, one, { seed: seed + 9, opening: 'riff', closing: 'riff' });
    assert.equal(guitarsOf(one).size, 0);
    one.sections[2].bpm = Math.round(one.settings.bpm * .9);
    assert.equal(builder.reinforceSlowdowns(one).length, 0);
  }
  // Per defecte, tres guitarres; a l'ska l'opció no s'aplica.
  assert.equal(builder.createAutoSong(engine, 'punk77', { seed: 4 }).settings.guitars, 3);
  assert.equal(builder.createAutoSong(engine, 'twotone', { seed: 4, guitars: 1 }).settings.guitars, undefined);
});

test('esquema de la lletra: versos, síl·labes i tòniques de cada secció a partir de la melodia de veu', () => {
  const song = builder.createAutoSong(engine, 'punk77', { seed: 12 });
  const sections = song.sections.map(sec => {
    const voice = song.clips.find(c => c.instrument === 'vocal' && c.start === sec.start);
    let notes = null;
    if (voice) {
      const h = song.harmony[sec.type] || 1, p = { type: sec.type, bars: sec.bars, energy: sec.energy, revision: h, instruments: ['vocal'], layers: { vocal: voice.revision } };
      if (['intro', 'verse', 'chorus'].includes(sec.type)) p.variantIndex = (h - 1) % 5;
      notes = engine.composeSongPart(song.settings, p).lines.vocal;
    }
    return { label: engine.SONG_PARTS[sec.type].name, type: sec.type, start: sec.start, bars: sec.bars, notes };
  });
  const text = builder.lyricsTemplate({ title: song.title, style: 'Punk del 77', key: 'La major', bpm: song.settings.bpm, duration: '3:00', sections });
  // Cada vers té tantes síl·labes com notes té la frase de la melodia.
  const first = sections.find(s => s.notes?.length), phrases = builder.phrasesOf(first.notes);
  assert(phrases.length >= 2 && phrases.reduce((t, p) => t + p.length, 0) === first.notes.length);
  phrases.forEach((p, i) => assert(text.includes(`  ${i + 1}. ${String(p.length).padStart(2)} síl·labes`), `vers ${i + 1}`));
  // Les tornades repetides remeten a la primera; les seccions sense veu es llisten.
  const choruses = sections.filter(s => s.type === 'chorus' && s.notes?.length).length;
  assert.equal((text.match(/Igual que Tornada: repeteix-ne la lletra/g) || []).length, choruses - 1);
  assert.match(text, /Sense veu: .*Intro/);
  assert.match(text, /Total: \d+ versos/);
  assert.match(text, /TA/);
  // Les frases es tallen pels silencis de la melodia.
  assert.deepEqual(builder.phrasesOf([[0, 0, 60, 1], [0, 1, 62, 1], [0, 3, 64, 1], [1, 0, 65, 1]]).map(p => p.length), [2, 2]);
});

test('lletra enganxada: reconeix les seccions i fa la cançó a la mida dels versos', () => {
  const chorus = 'Rude boys del Raval\nballant a contratemps\nrude boys del Raval\nningú no ens atura avui';
  const pre = 'Puja el volum\ntothom a la pista';
  const plain = ['Baixo pel carrer amb sabates de xarol\nla ciutat fa olor de mar i de cafè\nel bus de nit ja no passa pel barri\nperò el ritme m’empeny endavant',
    pre, chorus, 'La mare em diu que torni aviat\nperò la banda encara no ha acabat\nel trombó riu i la trompeta crida\ni jo segueixo el baix fins a l’alba',
    pre, chorus, 'Quan s’apaguen els llums\nencara sentim el ritme', chorus].join('\n\n');
  assert.deepEqual(builder.parseLyricsSheet(plain).map(s => s.type), ['verse', 'prechorus', 'chorus', 'verse', 'prechorus', 'chorus', 'bridge', 'chorus']);
  // Amb títols (també en anglès), tornada sense text i «x2».
  const labelled = '[Estrofa 1]\nCendres al terrat\nsirenes a mitjanit\n\nTornada:\nNo tornarem a casa\nfins que caigui el sol\n\nVerse 2\nVidres al metro\ncrits contra el vent\n\n[Chorus]\n\nPont\nRes no s’acaba avui\n\nTornada x2';
  const sheet = builder.parseLyricsSheet(labelled);
  assert.deepEqual(sheet.map(s => s.type), ['verse', 'chorus', 'verse', 'chorus', 'bridge', 'chorus', 'chorus']);
  assert.equal(sheet[3].text, 'No tornarem a casa\nfins que caigui el sol');
  // La cançó: una secció per estrofa, amb la lletra, la melodia de veu i una nota per síl·laba.
  for (const key of ['twotone', 'punk77']) {
    const stanzas = builder.parseLyricsSheet(plain);
    const song = builder.createAutoSong(engine, key, { seed: 5, lyrics: stanzas, vocal: false });
    const sung = song.sections.filter(s => s.lyrics);
    // Totes les estrofes de la lletra, en ordre (de vegades amb la tornada final repetida).
    assert.deepEqual(sung.map(s => s.type).slice(0, stanzas.length), stanzas.map(s => s.type));
    assert(sung.slice(stanzas.length).every(s => s.type === 'chorus'));
    assert.equal(song.title, 'Rude boys del Raval');
    assert.equal(song.sections[0].type, 'intro'); assert.equal(song.sections.at(-1).type, 'outro');
    for (const sec of sung) {
      const voice = song.clips.find(c => c.instrument === 'vocal' && c.start === sec.start);
      assert(voice, `${key}: veu a ${sec.type}`);
      const info = engine.analyzeLyrics(sec.lyrics), h = song.harmony[sec.type] || 1;
      const part = { type: sec.type, bars: sec.bars, energy: sec.energy, revision: h, instruments: ['vocal'], layers: { vocal: voice.revision }, ...info };
      if (['intro', 'verse', 'chorus'].includes(sec.type)) part.variantIndex = (h - 1) % 5;
      for (const f of ['bpm', 'transpose', 'feel']) if (sec[f] !== undefined) part[f] = sec[f];
      const notes = engine.composeSongPart(song.settings, part).lines.vocal;
      assert.equal(notes.length, info.syllables.reduce((t, n) => t + n, 0), `${key}: una nota per síl·laba a ${sec.type}`);
    }
    // Totes les tornades fan la mateixa llargada.
    assert.equal(new Set(song.sections.filter(s => s.type === 'chorus').map(s => s.bars)).size, 1);
  }
});

test('lletra curta: frases amples i seccions afegides per acostar-se a la durada triada', () => {
  const text = 'Cendres al terrat\nsirenes a mitjanit\n\nNo tornarem a casa\nfins que caigui el sol\n\nVidres al metro\ncrits contra el vent\n\nNo tornarem a casa\nfins que caigui el sol';
  const seconds = s => s.sections.reduce((t, x) => t + x.bars * 240 / (x.bpm || s.settings.bpm), 0);
  const short = builder.createAutoSong(engine, 'punk77', { seed: 2, minutes: 2, lyrics: builder.parseLyricsSheet(text) });
  const long = builder.createAutoSong(engine, 'punk77', { seed: 2, minutes: 3, lyrics: builder.parseLyricsSheet(text) });
  assert.deepEqual(builder.parseLyricsSheet(text).map(s => s.type), ['verse', 'chorus', 'verse', 'chorus'], 'amb dues tornades, l’estrofa del mig no és un pont');
  assert(seconds(long) >= seconds(short) && seconds(long) > 70, `${seconds(long).toFixed(0)} s`);
  assert(long.sections.some(s => s.type === 'solo'), 'instrumental afegit');
  assert(long.sections.some(s => s.phraseBars === 4), 'frases de 4 compassos');
  // Amb frases amples, cada vers ocupa 4 compassos (una frase per vers).
  const verse = long.sections.find(s => s.type === 'verse' && s.phraseBars === 4), voice = long.clips.find(c => c.instrument === 'vocal' && c.start === verse.start);
  const h = long.harmony.verse || 1;
  const notes = engine.composeSongPart(long.settings, { type: 'verse', bars: verse.bars, energy: 60, revision: h, variantIndex: (h - 1) % 5, instruments: ['vocal'],
    layers: { vocal: voice.revision }, phraseBars: 4, ...engine.analyzeLyrics(verse.lyrics) }).lines.vocal;
  assert(notes.filter(n => n[0] < 4).length === engine.analyzeLyrics(verse.lyrics).syllables[0], 'el primer vers ocupa els 4 primers compassos');
  assert.throws(() => engine.composeSongPart(long.settings, { type: 'verse', bars: 8, energy: 60, revision: 1, instruments: ['vocal'], layers: { vocal: 1 }, phraseBars: 3 }), /frase/);
});

test('subgèneres nous de ska: nutty (Madness), early reggae i ska-swing porten el piano gravat a la base', () => {
  const patterns = { nutty: 1, skaswing: 2 };
  for (const key of ['nutty', 'bossreggae', 'skaswing']) {
    const sg = engine.SUBGENRES[key];
    assert.equal(sg.style, 'ska');
    assert(sg.base.includes('piano'));
    assert(sg.keys.every(([tonic, mode]) => engine.SONG_STYLES.ska.keys.some(([t, m]) => t === tonic && m === mode)), `${key}: tonalitats de l'estil`);
    for (const seed of [3, 41, 977]) {
      const song = builder.createAutoSong(engine, key, { minutes: 2.5, seed, recent: [], liked: [] });
      assert.equal(song.settings.subgenre, key);
      assert(song.settings.bpm >= sg.bpm[0] && song.settings.bpm <= sg.bpm[1]);
      assert(song.base.instruments.includes('piano'));
      const verse = song.sections.find(s => s.type === 'verse');
      if (patterns[key] !== undefined) assert.equal(verse.patterns.piano, patterns[key]);
      if (key === 'bossreggae') assert.equal(verse.patterns.organ, 1);
      // Nutty: el saxo al davant i l'orgue només a la tornada.
      if (key === 'nutty') {
        assert(song.clips.some(c => c.instrument === 'sax'));
        assert(song.clips.filter(c => c.instrument === 'organ').every(c => song.sections.some(s => s.type === 'chorus' && c.start >= s.start && c.start < s.start + s.bars)));
      }
    }
  }
});

test('el piano té canal propi, cinc patrons diferents i no trepitja les preses de guitarra', () => {
  const settings = { seed: 9, style: 'ska', bpm: 140, tonic: 0, mode: 'major', instruments: ['piano', 'guitar'] };
  const notes = layers => {
    const music = createPerformance(engine.composeSongPart(settings, { type: 'verse', bars: 4, energy: 70, revision: 1, layers }));
    const channel = music.channels.find(c => c.instrument === 'piano');
    assert.deepEqual([channel.bank, channel.program], [2, 0]);
    return music.events.filter(e => e.type === 'on' && e.channel === channel.channel).map(e => `${e.time.toFixed(2)}:${e.note}`).join(' ');
  };
  const all = [1, 2, 3, 4, 5].map(revision => notes({ piano: revision }));
  assert.equal(new Set(all).size, 5);
  assert(all.every(text => text.length > 0));
  const takes = createPerformance(engine.composeSongPart(settings, { type: 'verse', bars: 4, energy: 70, revision: 1,
    guitarTakes: [{ id: 'a', instrument: 'guitar', revision: 1, from: 0, to: 4 }, { id: 'b', instrument: 'guitar2', revision: 1, from: 0, to: 4 }] }));
  assert.equal(takes.channels.find(c => c.instrument === 'piano').channel, 19);
});

test('el baix protagonista queda clarament per sota de la veu solista i els vents', () => {
  for (const key of Object.keys(engine.SUBGENRES).filter(k => !engine.SUBGENRES[k].experimental)) for (const seed of [5, 60, 700]) {
    const { settings } = builder.createAutoSong(engine, key, { minutes: 2, seed, recent: [], liked: [] });
    const ska = settings.style === 'ska';
    assert.equal(settings.volumes.vocal, ska ? 3 : 2);
    if (['rocksteady', 'bossreggae'].includes(key)) {
      assert.equal(settings.baseVolume.bass, -21, key);
      for (const instrument of ['trumpet', 'trombone', 'sax']) assert.equal(settings.volumes[instrument], 6, key);
    } else if (key === 'postpunk') {
      assert.equal(settings.baseVolume.bass, -17, key);
    } else if (key === 'jamaican' || (ska && [1, 3].includes(settings.groove.bass))) {
      assert.equal(settings.baseVolume.bass, key === 'jamaican' ? -17 : -15, key);
      for (const instrument of ['trumpet', 'trombone', 'sax']) assert.equal(settings.volumes[instrument], 5, key);
    } else {
      // La resta: el baix sempre una mica avall perquè no saturi (més al punk i amb el Growlybass).
      const growly = settings.timbres.bass === 'growly';
      assert.equal(settings.baseVolume.bass, ska ? (growly ? -6 : -4) : key === 'hardcore' ? -10 : growly ? -8 : -6, key);
    }
  }
});

test('subgèneres nous de punk: street punk, skate punk, garage, post-punk i punk californià componen cançons vàlides amb 1, 2 o 3 guitarres', () => {
  for (const key of ['oi', 'skatepunk', 'garage', 'postpunk', 'eastbay']) {
    const sg = engine.SUBGENRES[key];
    assert.equal(sg.style, 'punk');
    assert(sg.keys.every(([tonic, mode]) => engine.SONG_STYLES.punk.keys.some(([t, m]) => t === tonic && m === mode)), `${key}: tonalitats de l'estil`);
    for (const guitars of [1, 2, 3]) {
      const song = builder.createAutoSong(engine, key, { minutes: 2.5, seed: 31 * guitars + key.length, guitars, recent: [], liked: [] });
      assert(song.settings.bpm >= sg.bpm[0] && song.settings.bpm <= sg.bpm[1]);
      const used = new Set(song.clips.map(c => c.instrument));
      if (guitars < 3) assert(!used.has('guitar2'), `${key}: sense guitarra 2`);
      if (guitars < 2) assert(!used.has('guitar3'), `${key}: sense guitarra 3`);
      if (key === 'garage') assert(song.base.instruments.includes('organ'));
    }
  }
});

test('ska: respostes variades a la segona estrofa i a l’última tornada, i de vegades pont al IV grau', () => {
  const settings = { seed: 4242, style: 'ska', bpm: 140, tonic: 0, mode: 'major', subgenre: 'twotone' };
  const answer = revision => engine.composeSongPart(settings, { type: 'verse', bars: 8, energy: 60, revision: 2, instruments: ['trumpet'],
    layers: { trumpet: revision }, lineModes: { trumpet: 'answer' } }).lines.trumpet.map(n => n[2]);
  const pitches = [1, 2, 3, 4].map(answer);
  assert.equal(new Set(pitches.map(p => p.join())).size, 4, 'cada variant de resposta és diferent');
  let varied = 0, modulated = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const song = builder.createAutoSong(engine, 'twotone', { seed: seed * 37, minutes: 3 });
    const answers = song.clips.filter(c => c.line === 'answer').map(c => c.revision);
    if (new Set(answers).size > 1) varied++;
    if (song.sections.some(s => ['bridge', 'solo'].includes(s.type) && s.transpose === 5)) modulated++;
  }
  assert(varied >= 10, `respostes variades: ${varied}`);
  assert(modulated >= 2 && modulated <= 16, `ponts al IV grau: ${modulated}`);
});

test('punk: les guitarres solistes triades es poden fer sonar per torns', () => {
  assert.deepEqual(builder.PUNK_LEAD_GUITARS.map(g => `${g.sound}:${g.fx[0]}`), ['direct:overdrive', 'clean:metal', 'overdrive:boost']);
  const leadOf = song => song.clips.find(c => c.instrument === 'guitar3' && c.sound)?.sound;
  // Mateixa cançó (mateixa llavor) amb cada guitarra: només canvia la solista.
  const base = builder.createAutoSong(engine, 'eastbay', { seed: 99, guitars: 3, leadGuitar: 0 });
  for (const [i, guitar] of builder.PUNK_LEAD_GUITARS.entries()) {
    const song = builder.createAutoSong(engine, 'eastbay', { seed: 99, guitars: 3, leadGuitar: i });
    assert.equal(leadOf(song), guitar.sound);
    assert.equal(song.settings.fx.guitar3.type, guitar.fx[0]);
    assert.deepEqual(song.sections.map(s => s.type + s.bars), base.sections.map(s => s.type + s.bars));
  }
  // Les guitarres gravades del banc a part tenen so a la interpretació (banc 2).
  const presets = { jazz: 26, direct: 28, dist1: 29, dist2: 30 };
  for (const [sound, program] of Object.entries(presets)) {
    const spec = engine.composeSongPart({ seed: 5, style: 'punk', bpm: 180, tonic: 4, mode: 'major' }, { type: 'chorus', bars: 2, energy: 80, revision: 1, instruments: ['guitar3'], timbres: { guitar3: sound } });
    const patch = createPerformance(spec).channels.find(c => c.channel === 15);
    assert.deepEqual([patch.bank, patch.program], [2, program], sound);
  }
});

test('ska instrumental: els vents porten la melodia entre el 50 i el 80 % (uns 65 % de mitjana) i la resta es reparteix com una banda', () => {
  const shares = [], bars = Object.fromEntries(builder.LEAD_ROLES.map(role => [role, 0]));
  let total = 0;
  for (const key of ['jamaican', 'rocksteady', 'twotone', 'nutty', 'bossreggae', 'skaswing', 'skapunk']) for (let seed = 1; seed <= 12; seed++) {
    const song = builder.createAutoSong(engine, key, { seed: seed * 7, vocal: false, minutes: 2 + seed % 3, candidates: 1 });
    const leads = song.sections.flatMap(sec => sec.leads);
    // Cada compàs té un protagonista (o és un passatge rítmic), sense forats ni encavalcaments.
    for (const sec of song.sections) {
      const covered = sec.leads.map(([offset, n]) => [offset, offset + n]).sort((a, b) => a[0] - b[0]);
      assert.equal(covered[0][0], 0); assert.equal(covered.at(-1)[1], sec.bars);
      covered.forEach(([from], i) => i && assert.equal(from, covered[i - 1][1]));
    }
    const share = builder.windShareOf(leads);
    assert(share >= .5 && share <= .8, `${key} ${seed}: vents ${(share * 100).toFixed(0)} %`);
    shares.push(share);
    for (const [, n, role] of leads) { bars[role] += n; total += n; }
  }
  const mean = shares.reduce((a, b) => a + b) / shares.length;
  assert(mean > .6 && mean < .7, `mitjana dels vents: ${(mean * 100).toFixed(1)} %`);
  assert(Math.max(...shares) - Math.min(...shares) > .15, 'el pes dels vents varia d\'una cançó a l\'altra');
  // Repartiment de referència (en % de compassos), amb marge.
  for (const [role, share] of Object.entries(builder.LEAD_SHARE)) {
    const got = 100 * bars[role] / total;
    assert(Math.abs(got - share) <= (role === 'section' ? 7 : 4), `${role}: ${got.toFixed(1)} % (referència ${share} %)`);
  }
});

test('punk instrumental: la guitarra solista ocupa entre el 75 i el 90 % dels compassos', () => {
  const occupancy = song => {
    let total = 0, on = 0;
    for (const sec of song.sections) for (let b = 0; b < sec.bars; b++) {
      total++;
      const bar = sec.start + b;
      if (song.clips.some(c => c.instrument === 'guitar3' && c.start <= bar && bar < c.start + c.bars && !(sec.mute || []).includes('guitar3')
        && (sec.entrance?.guitar3 ?? 0) <= b && b < (sec.exit?.guitar3 ?? sec.bars))) on++;
    }
    return on / total;
  };
  for (const key of ['punk77', 'oi', 'skatepunk', 'garage', 'postpunk', 'hardcore', 'poppunk', 'eastbay', 'horrorpunk']) for (const seed of [7, 70, 700]) {
    const value = occupancy(builder.createAutoSong(engine, key, { seed, vocal: false, guitars: 2, minutes: 3 }));
    assert(value >= .74 && value <= .91, `${key} ${seed}: ${(value * 100).toFixed(0)} %`);
  }
});

test('ska: forma Skatalites, girs de jazz, tema que es desenvolupa i corba d’intensitat', () => {
  // 1. Forma Skatalites a la majoria de cançons instrumentals: intro, tema, solos, tema i coda.
  let skatalites = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const song = builder.createAutoSong(engine, 'jamaican', { seed: seed * 41, vocal: false, minutes: 3 });
    const form = song.sections.map(s => s.type[0]).join('');
    if (/^ivcs+vco$/.test(form)) {
      skatalites++;
      const solos = song.sections.filter(s => s.type === 'solo');
      assert(solos.every(s => s.groove && (s.groove.drums !== song.settings.groove.drums || s.groove.bass !== song.settings.groove.bass)), 'solos sobre una altra base');
      assert(song.sections[0].pickup && solos.at(-1).pickup, 'els vents entren abans del temps');
    }
  }
  assert(skatalites >= 5, `forma Skatalites: ${skatalites} de 12`);
  // 2. Ska jamaicà: les seccions llargues acaben amb ii–V; el solo té acords propis; rocksteady amb i, iv i bVII.
  const verse = engine.composeSongPart({ seed: 7, style: 'ska', bpm: 120, tonic: 5, mode: 'major', subgenre: 'jamaican' }, { type: 'verse', bars: 8, energy: 60, revision: 1, instruments: ['bass'] });
  assert.deepEqual(verse.chords.slice(-2).map(c => c.symbol), ['ii7', 'V7']);
  const solo = engine.composeSongPart({ seed: 7, style: 'ska', bpm: 120, tonic: 5, mode: 'major', subgenre: 'twotone' }, { type: 'solo', bars: 4, energy: 60, revision: 1, instruments: ['bass'] });
  const twotoneVerse = engine.composeSongPart({ seed: 7, style: 'ska', bpm: 120, tonic: 5, mode: 'major', subgenre: 'twotone' }, { type: 'verse', bars: 4, energy: 60, revision: 1, instruments: ['bass'] });
  assert.notDeepEqual(solo.chords.map(c => c.symbol), twotoneVerse.chords.map(c => c.symbol), 'el solo no repeteix els acords de l’estrofa');
  const minor = new Set();
  for (let rev = 1; rev <= 5; rev++) for (const type of ['verse', 'chorus'])
    engine.composeSongPart({ seed: 3, style: 'ska', bpm: 104, tonic: 9, mode: 'minor', subgenre: 'rocksteady' }, { type, bars: 4, energy: 60, revision: rev, instruments: ['bass'] }).chords.forEach(c => minor.add(c.symbol));
  for (const symbol of ['i', 'iv', 'bVII']) assert(minor.has(symbol), `rocksteady: ${symbol}`);
  // 3. Tema de vent: als compassos 3-4 hi ha la resposta (mateix ritme que els compassos 1-2).
  const theme = engine.composeSongPart({ seed: 3, style: 'ska', bpm: 160, tonic: 5, mode: 'major', subgenre: 'skaswing' }, { type: 'verse', bars: 8, energy: 60, revision: 2, instruments: ['trumpet'], layers: { trumpet: 3 } }).lines.trumpet;
  const rhythm = (from, to) => theme.filter(n => n[0] >= from && n[0] < to).map(n => [n[0] - from, n[1], n[3]]);
  assert.deepEqual(rhythm(2, 4), rhythm(0, 2), 'la segona meitat respon amb el mateix ritme');
  assert.notDeepEqual(theme.filter(n => n[0] >= 2 && n[0] < 4).map(n => n[2]), theme.filter(n => n[0] < 2).map(n => n[2]), 'però amb altres notes');
  // 4. Abans de l'última tornada, una baixada (només baix i bateria); l'última tornada, més plena i forta.
  let drops = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const song = builder.createAutoSong(engine, 'twotone', { seed: seed * 13, minutes: 3 });
    // (L'última tornada de debò, no el tag.)
    const ordered = [...song.sections].sort((a, b) => a.start - b.start), last = ordered.filter(s => s.type === 'chorus' && !s.tag).at(-1), before = ordered[ordered.indexOf(last) - 1];
    // (Una secció «dub» —bateria i baix sols— abans de l'última tornada també és una baixada.)
    // (I una aturada o un silenci just abans de l'última tornada també ho són: la tornada entra sobre el buit.)
    if (before?.mute?.includes('guitar') && !before.mute.includes('drums') && !before.mute.includes('bass')) drops++;
    else if (['break', 'silence', 'stop'].includes(before?.ending)) drops++;
    else if (before?.exit && Object.keys(before.exit).length) {
      drops++;
      assert(!['drums', 'bass', 'vocal'].some(name => name in before.exit), 'el baix, la bateria i la veu continuen');
    }
    const others = ordered.filter(s => s.type === 'chorus' && s !== last && !s.tag);
    assert(others.every(s => (last.energy ?? 0) > (s.energy ?? 0)), 'l’última tornada és la més forta');
    assert(song.clips.some(c => c.instrument === 'organ' && c.start === last.start) || song.base.instruments.includes('organ'), 'l’última tornada porta orgue');
  }
  assert(drops >= 3, `baixades: ${drops} de 8`);
});

test('ska: els vents entren just abans del temps a la secció marcada amb «pickup»', () => {
  const spec = engine.composeSongPart({ seed: 5, style: 'ska', bpm: 120, tonic: 7, mode: 'major', subgenre: 'jamaican' }, { type: 'intro', bars: 4, energy: 55, revision: 1, instruments: ['drums', 'bass', 'guitar'], pickup: true });
  const music = createPerformance(spec), lastBar = 3 * 4 * spec.beat;
  const horns = music.events.filter(e => e.type === 'on' && [3, 12, 4, 13, 8].includes(e.channel) && e.time >= lastBar + 2.8 * spec.beat);
  assert(horns.length >= 4, `notes d'entrada: ${horns.length}`);
  const trumpet = horns.filter(e => [3, 12].includes(e.channel)).map(e => e.note);
  assert(trumpet.length === 2 && trumpet[1] > trumpet[0], 'dues corxeres que pugen');
});

test('ska: les cançons no es repeteixen entre elles i les seccions repetides no són calcades', () => {
  // Una ràdio de 12 cançons de 2-tone: cap no repeteix el riff ni la combinació de ritmes de les tres anteriors.
  const history = [];
  let riffs = 0, grooves = 0, keys = 0;
  for (let i = 0; i < 12; i++) {
    const recent = history.slice(0, 12).map(song => ({ subgenre: song.settings.subgenre, style: song.settings.style, song, plan: song.sections.map(s => [s.type, s.bars]) }));
    const song = builder.createAutoSong(engine, 'twotone', { seed: 300 + i * 7919, minutes: 3, recent });
    const print = builder.fingerprintOf(engine, song), last = history.slice(0, 3).map(s => builder.fingerprintOf(engine, s));
    if (last.some(p => p.riff === print.riff)) riffs++;
    if (last.some(p => p.drums === print.drums && p.bass === print.bass && p.guitar === print.guitar)) grooves++;
    if (last.slice(0, 2).some(p => p.key === print.key)) keys++;
    history.unshift(song);
  }
  assert(riffs <= 1 && grooves <= 1 && keys <= 2, `riffs ${riffs}, ritmes ${grooves}, tonalitats ${keys}`);
  // La semblança puja com més s'assembla a la cançó anterior.
  const a = builder.fingerprintOf(engine, history[0]);
  assert(builder.noveltyPenalty(a, [a]) > builder.noveltyPenalty(a, [builder.fingerprintOf(engine, history[5])]));
  // Dins de la cançó: la segona estrofa no és calcada de la primera (patró de guitarra o baix, respostes...).
  let varied = 0, total = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const song = builder.createAutoSong(engine, 'jamaican', { seed: seed * 23, minutes: 3 });
    const verses = song.sections.filter(s => s.type === 'verse');
    if (verses.length < 2) continue;
    total++;
    const sig = sec => JSON.stringify([sec.groove || {}, song.clips.filter(c => c.start === sec.start).map(c => c.instrument + (c.line || '') + c.revision).sort()]);
    if (sig(verses[0]) !== sig(verses[1])) varied++;
  }
  assert(varied === total, `estrofes variades ${varied} de ${total}`);
  // El riff es desenvolupa dins de la secció: la tercera vegada comença més amunt.
  const riff = engine.composeSongPart({ seed: 9, style: 'ska', bpm: 140, tonic: 0, mode: 'major', subgenre: 'twotone' }, { type: 'chorus', bars: 8, energy: 85, revision: 1, instruments: ['trumpet'], layers: { trumpet: 1 }, lineModes: { trumpet: 'riff' } }).lines.trumpet;
  const startOf = bar => riff.find(n => n[0] === bar)[2];
  assert(startOf(4) > startOf(0));
});
