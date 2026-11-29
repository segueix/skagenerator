'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../radioambient.js');
const { createPerformance } = require('../audio/performance.cjs');
const builder = require('../song-builder.js');
const fs = require('node:fs');
const path = require('node:path');
const config = { seed: 771, style: 'ska', bpm: 128, tonic: 0, mode: 'major',
  instruments: ['guitar', 'bass', 'drums'] };
const part = { type: 'verse', bars: 4, energy: 60, revision: 1 };
const patch = (performance, channel) => performance.channels.find(p => p.channel === channel).program;

test('per defecte els presets mantenen l’estil original', () => {
  assert.equal(patch(createPerformance(engine.composeSongPart(config, part)), 0), 27);
  assert.equal(patch(createPerformance(engine.composeSongPart(config, part)), 2), 33);
  assert.equal(patch(createPerformance(engine.composeSongPart(config, part)), 9), 69);
  const punk = engine.composeSongPart({ ...config, style: 'punk', bpm: 180 }, part);
  assert.equal(patch(createPerformance(punk), 0), 30);
  assert.equal(patch(createPerformance(punk), 2), 34);
  assert.equal(patch(createPerformance(punk), 9), 69);
});

test('els presets triats canvien els tres instruments i la guitarra secundària', () => {
  const spec = engine.composeSongPart({ ...config, timbres: {
    guitar: 'muted', bass: 'pick', drums: 'electronic'
  } }, part);
  const music = createPerformance(spec);
  assert.equal(patch(music, 0), 28);
  assert.equal(patch(music, 1), 28);
  assert.equal(patch(music, 2), 34);
  assert.equal(patch(music, 9), 24);
});

test('els sons de la part substitueixen només els sons base indicats', () => {
  const spec = engine.composeSongPart({ ...config, timbres: {
    guitar: 'clean', bass: 'finger', drums: 'rock'
  } }, { ...part, timbres: { guitar: 'distortion', drums: 'standard' } });
  const performance = createPerformance(spec);
  assert.deepEqual(spec.timbres, { guitar: 'distortion', bass: 'finger', drums: 'standard' });
  assert.equal(patch(performance, 0), 30);
  assert.equal(patch(performance, 2), 33);
  assert.equal(patch(performance, 9), 0);
});

test('es rebutgen els sons desconeguts', () => {
  const spec = engine.composeSongPart(config, part);
  for (const timbres of [{ guitar: 'piano' }, { bass: 'slap' }, { drums: 'disco' }, { cello: 'auto' }]) {
    assert.throws(() => createPerformance({ ...spec, timbres }), /Timbres no vàlids/);
  }
});

test('metalls amb variacions de banc, saxo, orgue i articulació', () => {
  const spec = engine.composeSongPart({ ...config, instruments: ['trumpet', 'trombone', 'sax', 'organ'],
    timbres: { trumpet: 'bright', trombone: 'warm' } }, { ...part, layers: { trumpet: 2, trombone: 3, sax: 4, organ: 2 } });
  const music = createPerformance(spec), entry = channel => music.channels.find(p => p.channel === channel);
  assert.deepEqual([entry(3).bank, entry(3).program, entry(4).bank, entry(4).program], [1, 56, 1, 57]);
  assert.deepEqual([entry(8).program, entry(8).instrument, entry(11).program, entry(11).instrument], [66, 'sax', 16, 'organ']);
  assert.equal(createPerformance(engine.composeSongPart({ ...config, timbres: { trumpet: 'muted' } }, part)).channels.find(p => p.channel === 3).program, 59);
  const on = channel => music.events.filter(e => e.type === 'on' && e.channel === channel);
  assert(on(8).length > 0 && on(11).length > 0);
  // Cada nota de metall porta expressió i inflexió (pujada d'afinació o centre).
  assert(music.events.some(e => e.type === 'pitch' && e.channel === 3 && e.value < 8192));
  assert(music.events.some(e => e.type === 'cc' && e.controller === 11 && e.channel === 8));
  assert(music.events.every((e, i, all) => !i || all[i - 1].time <= e.time));
  assert(music.events.filter(e => e.type === 'pitch').every(e => e.value >= 0 && e.value <= 16383));
  // L'orgue té cinc patrons i el saxo una línia pròpia, una octava sota.
  const organs = [1, 2, 3].map(rev => createPerformance(engine.composeSongPart({ ...config, instruments: ['organ'] }, { ...part, layers: { organ: rev } }))
    .events.filter(e => e.type === 'on').length);
  assert(new Set(organs).size > 1);
  assert(Math.max(...on(8).map(e => e.note)) < Math.max(...on(3).map(e => e.note)));
});

test('l’equalitzador es valida i arriba a la interpretació', () => {
  const flat = { low: 0, mid: 0, high: 0, volume: 0 };
  const spec = engine.composeSongPart({ ...config, mix: { bass: { ...flat, low: 4 }, master: { ...flat, high: -3 } } },
    { ...part, mix: { bass: { ...flat, volume: -6 } } });
  assert.deepEqual(spec.mix, { bass: { ...flat, volume: -6 }, master: { ...flat, high: -3 } });
  assert.deepEqual(createPerformance(spec).mix, spec.mix);
  for (const mix of [{ banjo: flat }, { bass: { ...flat, low: 13 } }, { bass: { ...flat, volume: -25 } }, { bass: { low: 0 } }, { bass: { ...flat, mid: NaN } }, [], null])
    assert.throws(() => engine.composeSongPart({ ...config, mix }, part), /Equalitzador/);
});

test('per defecte sonen els instruments gravats i les notes curtes dels metalls van a l’staccato', () => {
  const spec = engine.composeSongPart({ ...config, instruments: ['guitar', 'bass', 'drums', 'trumpet', 'trombone', 'sax'] },
    { ...part, type: 'chorus', layers: { trumpet: 2, trombone: 3, sax: 4 } });
  spec.lines.trumpet = [[0, 0, 67, .25], [0, 1, 69, 1]]; // accent aïllat i nota sostinguda
  const music = createPerformance(spec), entry = channel => music.channels.find(p => p.channel === channel);
  assert.deepEqual([0, 2, 3, 4, 8, 12, 13].map(c => `${entry(c).bank}:${entry(c).program}`), ['2:27', '2:33', '2:56', '2:57', '2:66', '3:56', '3:57']);
  assert.equal(entry(9).program, 69);
  const notes = channel => music.events.filter(e => e.type === 'on' && e.channel === channel);
  const off = e => music.events.find(o => o.type === 'off' && o.channel === e.channel && o.note === e.note && o.time >= e.time);
  assert(notes(12).length + notes(13).length > 0, 'hi ha notes en staccato');
  assert(notes(12).every(e => off(e).time - e.time < .31));
  assert(notes(3).every(e => off(e).time - e.time >= .29));
  // Les inflexions van al mateix canal que la nota.
  // (També els segons músics de la secció de l'ska, als seus canals de vent.)
  const horns = new Set(music.channels.filter(p => ['trumpet', 'trombone', 'sax'].includes(p.instrument)).map(p => p.channel));
  assert(music.events.filter(e => e.type === 'pitch').every(e => horns.has(e.channel)));
  // Amb el so GM no hi ha staccato separat.
  const gm = createPerformance(engine.composeSongPart({ ...config, instruments: ['trumpet'], timbres: { trumpet: 'gm' } }, { ...part, layers: { trumpet: 2 } }));
  // Cap nota a l'staccato gravat (12); la segona trompeta GM tampoc en fa servir.
  const gmStaccato = new Set(gm.channels.filter(p => p.bank === 3).map(p => p.channel));
  assert(gm.events.every(e => e.type !== 'on' || !gmStaccato.has(e.channel)));
  assert(gm.events.some(e => e.channel === 3));
  assert.equal(gm.channels.find(p => p.channel === 3).bank, 0);
});

test('la força dels metalls s’allunya del canvi de dinàmica perquè no salti de mostra', () => {
  for (const type of ['intro', 'verse', 'bridge', 'chorus', 'outro']) {
    const spec = engine.composeSongPart({ ...config, instruments: ['trumpet', 'trombone'] },
      { type, bars: 8, energy: engine.SONG_PARTS[type].energy, revision: 4, layers: { trumpet: 2, trombone: 3 } });
    const velocities = createPerformance(spec).events.filter(e => e.type === 'on').map(e => e.velocity);
    assert(velocities.every(v => v <= 60 || v >= 68), `${type}: ${velocities.filter(v => v > 60 && v < 68)}`);
    assert(Math.max(...velocities) - Math.min(...velocities) <= 25);
  }
});

test('la força dels metalls depèn de la intensitat, no del tipus de secció', () => {
  const velocities = (type, energy) => createPerformance(engine.composeSongPart({ ...config, instruments: ['trumpet'] },
    { type, bars: 4, energy, revision: 2, layers: { trumpet: 3 } })).events.filter(e => e.type === 'on').map(e => e.velocity);
  const mean = list => list.reduce((a, b) => a + b) / list.length;
  assert(Math.abs(mean(velocities('verse', 80)) - mean(velocities('chorus', 80))) < 3, 'estrofa i tornada iguals amb la mateixa intensitat');
  assert(mean(velocities('verse', 90)) > mean(velocities('verse', 30)) + 10, 'la intensitat canvia la força');
});

test('els volums generals de bateria i baix són independents del volum de cada secció', () => {
  const adjusted = engine.composeSongPart({ ...config, baseVolume: { drums: -8, bass: 4 },
    mix: { bass: { low: 0, mid: 0, high: 0, volume: -3 } } },
    { ...part, mix: { bass: { low: 0, mid: 0, high: 0, volume: 2 } } });
  assert.deepEqual(adjusted.baseVolume, { drums: -8, bass: 4 });
  assert.equal(adjusted.mix.bass.volume, 2, 'el retoc de secció continua intacte');
  assert.deepEqual(createPerformance(adjusted).baseVolume, adjusted.baseVolume);
  for (const value of [-25, 7, 1.5, NaN, null])
    assert.throws(() => engine.composeSongPart({ ...config, baseVolume: { drums: value } }, part), /Volums generals/);
  for (const invalid of [{ guitar: 3 }, [], 'silent', null])
    assert.throws(() => engine.composeSongPart({ ...config, baseVolume: invalid }, part), /Volums generals/);
});

test('tres guitarres poden sonar a la mateixa secció amb sons i efectes propis', () => {
  const spec = engine.composeSongPart({ ...config, instruments: ['guitar', 'guitar2', 'guitar3'],
    fx: { guitar2: { type: 'distortion', drive: 70, tone: 40 } } },
    { ...part, layers: { guitar: 1, guitar2: 2, guitar3: 3 }, timbres: { guitar3: 'muted' }, fx: { guitar: { type: 'fuzz', drive: 30, tone: 60 } } });
  const music = createPerformance(spec), on = channel => music.events.filter(e => e.type === 'on' && e.channel === channel);
  assert(on(0).length && on(14).length && on(15).length);
  assert(Math.min(...on(14).map(e => e.note)) > Math.min(...on(0).map(e => e.note)), 'la guitarra 2 sona més aguda');
  assert(new Set(on(15).map(e => e.time.toFixed(2))).size === on(15).length, 'la guitarra 3 fa notes soltes (arpegis)');
  assert.equal(music.channels.find(c => c.channel === 15).program, 28);
  assert.deepEqual(music.fx, { guitar: { type: 'fuzz', drive: 30, tone: 60 }, guitar2: { type: 'distortion', drive: 70, tone: 40 } });
  for (const fx of [{ guitar: { type: 'wah', drive: 1, tone: 1 } }, { bass: { type: 'fuzz', drive: 1, tone: 1 } }, { guitar: { type: 'fuzz', drive: 101, tone: 1 } }, { guitar: null }])
    assert.throws(() => engine.composeSongPart({ ...config, fx }, part), /Efecte/);
});

test('dues guitarres 1 i dues guitarres 2 toquen alhora sense perdre cap presa', () => {
  const spec = engine.composeSongPart({ ...config, instruments: ['guitar', 'guitar2', 'bass'], humanize: 0 },
    { ...part, guitarBase: true, guitarTakes: [
      { id: 'g1a', instrument: 'guitar', revision: 2, from: 0, to: 4, sound: 'clean' },
      { id: 'g1b', instrument: 'guitar', revision: 3, from: 1, to: 3, sound: 'muted' },
      { id: 'g2a', instrument: 'guitar2', revision: 1, from: 0, to: 4, sound: 'distortion' },
      { id: 'g2b', instrument: 'guitar2', revision: 4, from: 2, to: 4, fx: { type: 'fuzz', drive: 45, tone: 55 } }
    ] });
  const music = createPerformance(spec);
  const events = channel => music.events.filter(e => e.type === 'on' && e.channel === channel);
  for (const channel of [0, 17, 18, 19, 20]) assert(events(channel).length > 0, `la guitarra ${channel} ha de sonar`);
  assert.equal(music.channels.find(c => c.channel === 17).program, 27);
  assert.equal(music.channels.find(c => c.channel === 18).program, 28);
  assert.equal(music.channels.find(c => c.channel === 19).program, 30);
  assert(music.channels.find(c => c.channel === 20).clipFx?.type === 'fuzz');
  const bar = spec.beat * 4;
  assert(events(18).every(e => e.time >= bar && e.time < 3 * bar), 'la presa curta sona només al seu interval');
  assert(events(20).every(e => e.time >= 2 * bar), 'les preses simultànies mantenen intervals independents');
  assert.equal(events(14).length, 0, 'la guitarra 2 no es duplica al canal antic');
  assert(events(17).some(e => spec.chords[Math.floor(e.time / bar)].pcs.includes(e.note % 12)), 'les notes segueixen els acords');
  const onlyClip = createPerformance(engine.composeSongPart({ ...config, instruments: ['guitar'], humanize: 0 },
    { ...part, guitarBase: false, guitarTakes: [{ id: 'sole', instrument: 'guitar', revision: 2, from: 0, to: 4 }] }));
  assert.equal(onlyClip.events.filter(e => e.type === 'on' && (e.channel === 0 || e.channel === 1)).length, 0,
    'sense guitarra a la base només s’escolta la guitarra afegida');
  assert(onlyClip.events.some(e => e.type === 'on' && e.channel === 17));
});

test('guitarra 3: arpegis, riffs i respostes sempre harmonitzen amb els acords', () => {
  // Els acords prestats de diversos estils són especialment importants:
  // la melodia de l'escala no sempre encaixa en el tercer grau de l'acord.
  for (const style of ['ska', 'punk']) for (const mode of ['major', 'minor']) {
    const tonic = style === 'ska' ? (mode === 'major' ? 0 : 9) : (mode === 'major' ? 2 : 9);
    if (!engine.SONG_STYLES[style].keys.some(([k, m]) => k === tonic && m === mode)) continue;
    const cfg = { ...config, style, bpm: engine.SONG_STYLES[style].bpm.default, tonic, mode,
      instruments: ['guitar', 'guitar2', 'guitar3'], humanize: 0 };
    for (const line of ['own', 'riff', 'answer']) {
      const section = { ...part, type: 'chorus', bars: 8, layers: { guitar3: 3 },
        ...(line === 'own' ? {} : { lineModes: { guitar3: line } }) };
      const spec = engine.composeSongPart(cfg, section), music = createPerformance(spec);
      const notes = music.events.filter(e => e.type === 'on' && e.channel === 15);
      assert(notes.length > 0, `calen notes per a ${style}/${mode}/${line}`);
      for (const event of notes) {
        const chord = spec.chords[Math.min(spec.chords.length - 1, Math.floor(event.time / (spec.beat * 4) + 1e-6))];
        assert(chord.pcs.includes(event.note % 12),
          `guitarra 3 desentonada a ${style}/${mode}/${line}: ${event.note} fora de ${chord.pcs}`);
        assert(event.note >= 62 && event.note <= 79, `registre excessiu a ${line}: ${event.note}`);
      }
    }
  }
});

test('el trombó toca la seva línia tal com està composta, una octava avall', () => {
  const spec = engine.composeSongPart({ ...config, instruments: ['trombone'] }, { ...part, type: 'chorus', layers: { trombone: 3 } });
  // (Les notes lligades les toca el trombó legato gravat, banc 5 programa 58.)
  const perf = createPerformance(spec), legato = perf.channels.find(p => p.bank === 5 && p.program === 58)?.channel;
  const notes = perf.events.filter(e => e.type === 'on' && [4, 13, legato].includes(e.channel)).map(e => e.note);
  const line = spec.lines.trombone.map(([, , pitch]) => { let low = pitch - 12; while (low > 67) low -= 12; while (low < 45) low += 12; return low; });
  assert.deepEqual(notes, line);
});

test('la segona veu de vent és un trombó gravat amb staccato i el saxo tenor és opcional', () => {
  const sp = timbres => engine.composeSongPart({ ...config, instruments: ['trombone'], timbres }, { ...part, type: 'chorus', layers: { trombone: 3 } });
  for (const timbres of [undefined, { trombone: 'auto' }, { trombone: 'vsco' }]) {
    const detached = sp(timbres);
    detached.lines.trombone = [[0, 0, 67, .25], [0, 1, 69, 1]];
    const trombone = createPerformance(detached), channel = trombone.channels.find(p => p.channel === 4);
    assert.deepEqual([channel.bank, channel.program], [2, 57]);
    assert(trombone.events.some(e => e.type === 'on' && e.channel === 13), 'el trombó gravat fa servir l’staccato');
  }
  const sax = sp({ trombone: 'sax' });
  sax.lines.trombone = [[0, 0, 67, .25], [0, 1, 69, 1]];
  const music = createPerformance(sax);
  assert.deepEqual([music.channels.find(p => p.channel === 4).bank, music.channels.find(p => p.channel === 4).program], [2, 66]);
  // Primer i segon trombó amb so de saxo: cap nota a cap canal d'staccato.
  const saxChannels = new Set(music.channels.filter(p => p.instrument === 'trombone' && p.bank === 2 && p.program === 66).map(p => p.channel));
  assert(music.events.filter(e => e.type === 'on').every(e => saxChannels.has(e.channel)), 'el saxo no fa servir l’staccato del trombó');
  assert.equal(createPerformance(sp({ trombone: 'gm' })).channels.find(p => p.channel === 4).bank, 0);
});

test('saxo i trombó toquen en registres separats i amb volum suficient', () => {
  const spec = engine.composeSongPart({ ...config, instruments: ['trombone', 'sax'] }, { ...part, type: 'chorus', layers: { trombone: 3, sax: 4 } });
  const music = createPerformance(spec), notes = c => music.events.filter(e => e.type === 'on' && e.channel === c).map(e => e.note);
  assert(notes(8).every(n => n >= 55 && n <= 74), 'saxo: registre agut del tenor');
  assert(notes(4).every(n => n >= 45 && n <= 67), 'segona veu: per sota');
  const mean = list => list.reduce((a, b) => a + b) / list.length;
  assert(mean(notes(8)) > mean(notes(4)) + 3, 'el saxo queda per sobre de la segona veu');
  const volume = c => music.channels.find(p => p.channel === c).volume;
  assert(volume(4) >= 100 && volume(8) >= 90);
});

test('guitarra horror punk (estil Misfits): quintes a cops avall, apagades a l’estrofa i dues guitarres', () => {
  const fx = { guitar: { type: 'horrorpunk', drive: 70, tone: 60 } };
  const sp = type => engine.composeSongPart({ ...config, style: 'punk', bpm: 180, tonic: 4, instruments: ['guitar'], fx }, { ...part, type });
  const verse = createPerformance(sp('verse')), chorus = createPerformance(sp('chorus'));
  const on = (m, c) => m.events.filter(e => e.type === 'on' && e.channel === c);
  const length = (m, e) => m.events.find(o => o.type === 'off' && o.channel === e.channel && o.note === e.note && o.time >= e.time).time - e.time;
  // Corxeres seguides: 8 cops per compàs, cadascun un acord de quinta (fonamental, quinta, octava).
  const bar = verse.events.length && sp('verse').beat * 4;
  assert.equal(on(verse, 0).filter(e => e.time < bar - .01).length, 24);
  const chord = on(verse, 0).slice(0, 3).map(e => e.note).sort((a, b) => a - b);
  assert.deepEqual([chord[1] - chord[0], chord[2] - chord[0]], [7, 12]);
  // Apagades a l'estrofa, obertes a la tornada.
  assert(length(verse, on(verse, 0)[0]) < length(chorus, on(chorus, 0)[0]) * .6);
  // Dues guitarres iguals, obertes a banda i banda, i sense distorsionar dues vegades.
  assert.equal(on(verse, 1).length, on(verse, 0).length);
  const ch = c => verse.channels.find(p => p.channel === c);
  assert(ch(0).pan < 30 && ch(1).pan > 100 && ch(0).volume === ch(1).volume);
  assert.deepEqual([ch(0).bank, ch(0).program], [2, 27], 'entra el so net a l’amplificador');
  assert.equal(verse.fx.guitar.type, 'horrorpunk');
});

test('ska: secció de vents doblada (segona veu una tercera per sota) i vents que responen junts', () => {
  const spec = engine.composeSongPart({ ...config, instruments: ['trumpet', 'trombone', 'sax'] }, { ...part, type: 'chorus', layers: { trumpet: 2, trombone: 3, sax: 4 } });
  const music = createPerformance(spec);
  const byInstrument = name => music.channels.filter(p => p.instrument === name).map(p => p.channel);
  for (const name of ['trumpet', 'trombone', 'sax']) assert(byInstrument(name).length >= 2, `${name}: segon músic`);
  const second = music.channels.find(p => p.instrument === 'trumpet' && p.channel > 16).channel;
  const lead = music.events.filter(e => e.type === 'on' && (e.channel === 3 || e.channel === 12));
  const harmony = music.events.filter(e => e.type === 'on' && (e.channel === second || e.channel === second + 3));
  assert.equal(harmony.length, lead.length, 'la segona trompeta toca cada nota de la primera');
  const intervals = harmony.map((e, i) => lead[i].note - e.note);
  assert(intervals.every(d => [0, 3, 4, 12].includes(d)), `intervals: ${[...new Set(intervals)]}`);
  assert(intervals.filter(d => d === 3 || d === 4).length >= intervals.length * .8, 'sobretot terceres');
  // Al punk no hi ha segons músics.
  const punk = createPerformance(engine.composeSongPart({ ...config, style: 'punk', bpm: 180, instruments: ['trumpet'] }, { ...part, layers: { trumpet: 2 } }));
  assert.equal(punk.channels.filter(p => p.instrument === 'trumpet' && p.channel > 16).length, 0);
  // Les tornades amb veu: trompeta i trombó responen junts.
  for (const seed of [3, 9, 27]) {
    const song = builder.createAutoSong(engine, 'twotone', { seed, minutes: 3 });
    for (const sec of song.sections.filter(s => s.type === 'chorus')) {
      const horns = song.clips.filter(c => c.start === sec.start && ['trumpet', 'trombone', 'sax'].includes(c.instrument)).map(c => c.instrument);
      assert(horns.includes('trumpet') && horns.includes('trombone'), `tornada amb secció: ${horns}`);
    }
  }
});

test('ska: una segona trompeta gravada dobla la principal a l\'uníson (més volum), i al punk no hi és', () => {
  const real = require('../real-instruments.json').localHorns.find(h => h.name === 'Trompeta 2 (gravada)');
  assert.deepEqual([real.bank, real.program], [5, 56]);
  assert.deepEqual(real.notes.map(n => n.key), [58, 60, 62, 63, 65, 67, 69, 70]);
  for (const n of real.notes) assert(fs.existsSync(path.join(__dirname, '..', real.directory, n.file)), n.file);
  const spec = engine.composeSongPart({ ...config, instruments: ['trumpet', 'trombone', 'sax'] }, { ...part, type: 'chorus', layers: { trumpet: 2, trombone: 3, sax: 4 } });
  const music = createPerformance(spec);
  const extra = music.channels.filter(p => p.bank === 5 && p.program === 56);
  assert.equal(extra.length, 1);
  assert.equal(extra[0].instrument, 'trumpet');
  const lead = music.channels.find(p => p.channel === 3);
  assert(Math.sign(extra[0].pan - 64) !== Math.sign(lead.pan - 64), 'a l\'altre costat');
  const on = channels => music.events.filter(e => e.type === 'on' && channels.includes(e.channel));
  const first = on([3, 12]), doubled = on([extra[0].channel]);
  assert.equal(doubled.length, first.length, 'cada nota de la principal');
  doubled.forEach((e, i) => {
    assert(Math.abs(e.time - first[i].time) < .03, 'alhora');
    assert.equal(e.note, first[i].note > 74 ? first[i].note - 12 : first[i].note, 'uníson (o octava avall a dalt de tot)');
    assert(e.note <= 74, 'dins del registre de les gravacions');
  });
  assert(doubled.some(e => e.note === first[doubled.indexOf(e)].note), 'sobretot a l\'uníson');
  // Amb un altre so de trompeta triat, o al punk, la secció queda com era.
  for (const other of [{ ...config, instruments: ['trumpet'], timbres: { trumpet: 'muted' } }, { ...config, style: 'punk', bpm: 180, instruments: ['trumpet'] }]) {
    const perf = createPerformance(engine.composeSongPart(other, { ...part, layers: { trumpet: 2 } }));
    assert(!perf.channels.some(p => p.bank === 5), JSON.stringify(other.timbres || other.style));
  }
});

test('ska: amb les dues trompetes sempre sonen dos trombons (el principal i el gravat, a l\'uníson)', () => {
  const real = require('../real-instruments.json').localHorns.find(h => h.name === 'Trombó 2 (gravat)');
  assert.deepEqual([real.bank, real.program], [5, 57]);
  assert.deepEqual(real.notes.map(n => n.key), [48, 50, 52, 53, 55, 57, 59, 60]);
  for (const n of real.notes) assert(fs.existsSync(path.join(__dirname, '..', real.directory, n.file)), n.file);
  const on = (music, channels) => music.events.filter(e => e.type === 'on' && channels.includes(e.channel));
  const recorded = music => music.channels.find(p => p.bank === 5 && p.program === 57);
  for (const instruments of [['trumpet', 'trombone'], ['trumpet']]) {
    const spec = engine.composeSongPart({ ...config, instruments }, { ...part, type: 'chorus', layers: { trumpet: 2, trombone: 3 } });
    const music = createPerformance(spec), tb = recorded(music);
    assert(tb && tb.instrument === 'trombone', `${instruments}: trombó gravat`);
    const legato = music.channels.find(p => p.bank === 5 && p.program === 58)?.channel;
    const lead = on(music, [4, 13, legato]), doubled = on(music, [tb.channel]);
    assert(lead.length > 0, `${instruments}: el trombó principal sona`);
    assert.equal(doubled.length, lead.length, 'el segon trombó toca cada nota del principal');
    doubled.forEach((e, i) => { assert(Math.abs(e.time - lead[i].time) < .03); assert.equal(e.note, lead[i].note > 67 ? lead[i].note - 12 : lead[i].note); });
    // Sense trombó a la secció, el trombó segueix la trompeta nota a nota (amb trombó, toca la seva línia).
    if (instruments.length === 1) assert.equal(lead.length, on(music, [3, 12]).length, 'un trombó per cada nota de trompeta');
    assert(Math.sign(tb.pan - 64) !== Math.sign(music.channels.find(p => p.channel === 4).pan - 64), 'a l\'altre costat');
  }
  // Sense trombó a la secció, el trombó afegit harmonitza la trompeta per sota i segueix el seu volum.
  const solo = engine.composeSongPart({ ...config, instruments: ['trumpet'], mix: { trumpet: { low: 0, mid: 0, high: 0, volume: -6 } } }, { ...part, type: 'chorus', layers: { trumpet: 2 } });
  const music = createPerformance(solo), trumpet = on(music, [3, 12]), trombone = on(music, [4, 13]);
  trombone.forEach((e, i) => assert(e.note < trumpet[i].note && e.note >= 45 && e.note <= 67));
  assert.equal(music.mix.trombone.volume, -6);
  // Sense les dues trompetes (un altre so de trompeta, o al punk), cap trombó afegit.
  for (const other of [{ ...config, instruments: ['trumpet'], timbres: { trumpet: 'muted' } }, { ...config, style: 'punk', bpm: 180, instruments: ['trumpet'] }]) {
    const perf = createPerformance(engine.composeSongPart(other, { ...part, layers: { trumpet: 2 } }));
    assert(!perf.channels.some(p => p.bank === 5) && !perf.events.some(e => e.type === 'on' && e.channel === 4));
  }
});

test('ska: riffs de la biblioteca, vents a tres veus, cops de secció, stop time i tornada shout', () => {
  const base = { seed: 4242, style: 'ska', bpm: 140, tonic: 0, mode: 'major', subgenre: 'twotone' };
  const horns = { instruments: ['trumpet', 'sax', 'trombone'], layers: { trumpet: 1, sax: 1, trombone: 1 }, lineModes: { trumpet: 'riff', sax: 'riff', trombone: 'riff' } };
  const chorus = engine.composeSongPart(base, { type: 'chorus', bars: 4, energy: 85, revision: 1, ...horns });
  // El ritme del riff és un patró de la biblioteca: totes les notes cauen a la graella de corxeres.
  assert(chorus.lines.trumpet.every(([, t]) => (t * 2) % 1 === 0));
  // Tres veus: a cada moment, saxo i trombó toquen per sota de la trompeta, en notes diferents.
  chorus.lines.trumpet.forEach(([b, t, p], i) => {
    const s = chorus.lines.sax[i], tb = chorus.lines.trombone[i];
    assert.deepEqual([s[0], s[1], tb[0], tb[1]], [b, t, b, t]);
    assert(s[2] < p && tb[2] < s[2], `veus per sota: ${p} ${s[2]} ${tb[2]}`);
  });
  // Cops de secció: a l'últim compàs, la banda només toca els cops (bombo i plat amb els vents).
  const all = ['drums', 'bass', 'guitar', 'trumpet', 'sax', 'trombone'];
  const hitsSpec = engine.composeSongPart(base, { type: 'prechorus', bars: 4, energy: 75, revision: 1, ...horns, instruments: all, hits: true });
  const hits = createPerformance(hitsSpec), lastBar = 3 * hitsSpec.beat * 4;
  const ons = hits.events.filter(e => e.type === 'on' && e.time >= lastBar - .03);
  const moments = [...new Set(ons.map(e => Math.round((e.time - lastBar) / hitsSpec.beat * 2) / 2))];
  assert(moments.length >= 2 && moments.length <= 3, `cops: ${moments}`);
  // (Cops curts: la trompeta i el trombó gravats van als canals d'staccato, 12 i 13.)
  assert(ons.some(e => e.channel === 9) && ons.some(e => [3, 12].includes(e.channel)) && ons.some(e => [4, 13].includes(e.channel)) && ons.some(e => e.channel === 8));
  // Stop time: als dos primers compassos, la banda només fa el cop de l'u; la veu continua.
  const stopSpec = engine.composeSongPart(base, { type: 'verse', bars: 4, energy: 60, revision: 1, instruments: ['drums', 'bass', 'guitar', 'vocal'], layers: { vocal: 2 }, stopTime: 2 });
  const stop = createPerformance(stopSpec), barLength = stopSpec.beat * 4;
  const band = stop.events.filter(e => e.type === 'on' && e.channel !== 16 && e.time < 2 * barLength - .03);
  // (La humanització pot avançar el cop uns mil·lisegons: es mesura la distància a la barra més propera.)
  assert(band.every(e => Math.abs(e.time / barLength - Math.round(e.time / barLength)) * barLength < .05), 'només el cop de l’u');
  assert(stop.events.some(e => e.type === 'on' && e.channel !== 16 && e.time > 2 * barLength), 'la banda torna a entrar');
  // Shout: els vents més forts que a la tornada normal.
  const loud = createPerformance(engine.composeSongPart(base, { type: 'chorus', bars: 4, energy: 85, revision: 1, ...horns, shout: true }));
  const mean = music => { const v = music.events.filter(e => e.type === 'on' && [3, 12].includes(e.channel)).map(e => e.velocity); return v.reduce((a, b) => a + b, 0) / v.length; };
  assert(mean(loud) > mean(createPerformance(chorus)) + 5);
});

test('punk: riffs de la biblioteca, rítmiques apagades a l’estrofa, cops, stop and go i tornada final', () => {
  // 1. Riffs de guitarra de la biblioteca: graella de semicorxeres i galops al skate punk.
  const skate = engine.composeRiff(5, true, 'skatepunk').rhythm;
  assert(skate.every(([t]) => (t * 4) % 1 === 0));
  // 2. Estrofa apagada (guitarra apagada, corxeres curtes) i tornada oberta (el primer cop ressona).
  const settings = { seed: 9, style: 'punk', bpm: 180, tonic: 4, mode: 'major', subgenre: 'eastbay', fx: { guitar: { type: 'crunch', drive: 75, tone: 60 } } };
  const sp = (type, extra = {}) => engine.composeSongPart(settings, { type, bars: 4, energy: 70, revision: 1, instruments: ['drums', 'bass', 'guitar'], ...extra });
  const verse = createPerformance(sp('verse')), chorus = createPerformance(sp('chorus'));
  const ch0 = verse.channels.find(c => c.channel === 0);
  assert.deepEqual([ch0.bank, ch0.program], [0, 28], 'guitarra apagada a l’estrofa');
  assert.notDeepEqual([chorus.channels.find(c => c.channel === 0).program], [28], 'oberta a la tornada');
  const length = (m, e) => m.events.find(o => o.type === 'off' && o.channel === e.channel && o.note === e.note && o.time >= e.time).time - e.time;
  const first = m => m.events.find(e => e.type === 'on' && e.channel === 0);
  assert(length(verse, first(verse)) * 3 < length(chorus, first(chorus)));
  const beat = sp('verse').beat;
  const strokes = new Set(verse.events.filter(e => e.type === 'on' && e.channel === 0 && e.time < 4 * beat - .03).map(e => Math.round(e.time / beat * 2)));
  assert.equal(strokes.size, 8, 'corxeres seguides');
  // 3. Cops de secció: a l'últim compàs, només cops (o «stop and go»: un cop i un redoble de caixa).
  let rolls = 0, patterns = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const spec = engine.composeSongPart({ ...settings, seed }, { type: 'prechorus', bars: 4, energy: 75, revision: 1, instruments: ['drums', 'bass', 'guitar'], hits: true });
    const music = createPerformance(spec), last = 3 * 4 * spec.beat;
    const band = music.events.filter(e => e.type === 'on' && e.time >= last - .02 && e.channel !== 9);
    // (La caixa fa servir gravacions alternades: altres números de nota.)
    const snares = music.events.filter(e => e.type === 'on' && e.channel === 9 && e.time >= last + 1.9 * spec.beat && e.time < last + 3.9 * spec.beat);
    if (snares.length >= 6) { rolls++; assert(band.every(e => e.time < last + .1), 'stop and go: només el cop de l’u'); } else patterns++;
  }
  assert(rolls >= 2 && patterns >= 2, `stop and go ${rolls}, cops ${patterns}`);
  // Tornada final: plat a l'u de cada compàs.
  const shout = createPerformance(sp('chorus', { shout: true }));
  for (let b = 0; b < 4; b++) assert(shout.events.some(e => e.type === 'on' && e.channel === 9 && e.note === 49 && Math.abs(e.time - b * 4 * beat) < .03), `plat al compàs ${b + 1}`);
  // 4. Cançons de punk: última tornada «shout» i, sovint, baixada abans.
  let drops = 0, shouts = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const song = builder.createAutoSong(engine, 'poppunk', { seed: seed * 7, guitars: 2, minutes: 3 });
    const ordered = [...song.sections].sort((a, b) => a.start - b.start), last = ordered.filter(s => s.type === 'chorus').at(-1), before = ordered[ordered.indexOf(last) - 1];
    if (last.shout) shouts++;
    if (before?.exit && Object.keys(before.exit).length) drops++;
  }
  assert(shouts >= 8 && drops >= 3, `shout ${shouts}, baixades ${drops}`);
});


test('la melodia de veu admet el Saw Lead del banc GM sense canviar les notes', () => {
  const cfg = { ...config, instruments: ['vocal'], humanize: 0 };
  const section = { ...part, layers: { vocal: 2 } };
  const a = createPerformance(engine.composeSongPart(cfg, section));
  const b = createPerformance(engine.composeSongPart({ ...cfg, timbres: { vocal: 'sawLead' } }, section));
  const voice = music => music.channels.find(p => p.channel === 16);
  assert.deepEqual([voice(a).bank, voice(a).program], [2, 71]);
  assert.deepEqual([voice(b).bank, voice(b).program, voice(b).instrument], [0, 81, 'vocal']);
  const notes = music => music.events.filter(e => e.channel === 16 && e.type === 'on');
  assert(notes(b).length > 0);
  assert.deepEqual(notes(a), notes(b));
});
