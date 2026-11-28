'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const engine = require('../radioambient.js');
const builder = require('../song-builder.js');
const bands = require('../ska-bands.js');
const { createPerformance } = require('../audio/performance.cjs');

test('la ràdio alterna formacions i manté un perfil per cançó', () => {
  const recentPrints = [];
  const ids = new Set();
  for (let i = 0; i < 7; i++) {
    const id = bands.choose('twotone', recentPrints, () => 0);
    assert.ok(bands.get(id));
    assert.ok(!ids.has(id));
    ids.add(id);
    recentPrints.unshift({ bandProfile: id });
  }
  assert.equal(bands.choose('twotone', recentPrints, () => 0), [...ids][0]);
  const options = { seed: 122, bandProfiles: true, vocal: false, candidates: 1, recentPrints };
  const song = builder.createAutoSong(engine, 'twotone', options);
  assert.equal(song.settings.bandProfile, [...ids][0]);
  assert.equal(builder.fingerprintOf(engine, song).bandProfile, song.settings.bandProfile);
  const restored = JSON.parse(JSON.stringify(song));
  for (const revision of [1, 2]) {
    const spec = engine.composeSongPart(restored.settings, { type: 'verse', bars: 4, energy: 65, revision });
    assert.deepEqual(spec.saturation, { seed: song.settings.seed, amount: song.settings.saturation });
  }
});

test('els vents d’una formació petita sonen sols fins i tot amb una entrada de vents', () => {
  const settings = { style: 'ska', bpm: 128, tonic: 0, mode: 'major', seed: 17 };
  const part = { type: 'intro', bars: 4, energy: 70, revision: 1, instruments: ['trumpet'], lineModes: { trumpet: 'riff' }, pickup: true };
  const spec = engine.composeSongPart({ ...settings, bandProfile: 'muted' }, part);
  const profiled = createPerformance(spec);
  assert.ok(profiled.events.some(event => event.type === 'on'));
  assert.ok(profiled.events.filter(event => event.type === 'on').every(event => [3, 12].includes(event.channel)));
  const legacy = createPerformance(engine.composeSongPart(settings, part));
  assert.ok(legacy.events.some(event => event.type === 'on' && event.channel === 4));
});

test('el baix amb pua recull el final de frase del saxo en el 2-tone nerviós', () => {
  const spec = engine.composeSongPart({ style: 'ska', bpm: 144, tonic: 0, mode: 'major', seed: 17, humanize: 0, bandProfile: 'angular', timbres: { bass: 'pick' } },
    { type: 'verse', bars: 8, energy: 70, revision: 1, instruments: ['bass', 'sax'], lineModes: { sax: 'theme' } });
  spec.lines.sax = [[3, 2.5, 64, .5]];
  const orig = createPerformance({ ...spec, bandProfile: undefined });
  const answer = createPerformance(spec);
  const at = 14.5 * spec.beat;
  const notes = performance => performance.events.filter(event => event.type === 'on' && Math.abs(event.time - at) < .001);
  assert.ok(notes(orig).some(event => event.channel === 8));
  assert.ok(notes(answer).some(event => event.channel === 2 && event.note === 40));
  assert.ok(notes(answer).every(event => event.channel === 2));
});

test('el baix presenta el riff i el trombó el recupera a la tornada', () => {
  const song = builder.createAutoSong(engine, 'rocksteady', {
    seed: 7, vocal: false, bandProfiles: true, candidates: 1,
    recentPrints: ['hammond', 'dub', 'muted', 'steppers', 'rockers'].map(bandProfile => ({ bandProfile }))
  });
  const [intro, verse, chorus] = song.sections;
  assert.equal(song.settings.bandProfile, 'rocksteady');
  assert.equal(song.edges.opening, 'bass');
  assert.equal(intro.bassSolo, 2);
  assert.equal(verse.lines.bass, 'riff');
  assert.ok(song.clips.some(c => c.start === verse.start && c.instrument === 'trombone' && c.line === 'riff-tail'));
  assert.ok(song.clips.some(c => c.start === chorus.start && c.instrument === 'trombone' && c.line === 'riff'));
  const spec = (section, lineModes) => engine.composeSongPart({ ...song.settings, humanize: 0 }, {
    type: section.type, bars: section.bars, energy: section.energy, revision: song.harmony[section.type],
    instruments: ['bass', 'drums', 'guitar', 'trombone'], lineModes, ...(section.bassSolo ? { bassSolo: section.bassSolo } : {})
  });
  const introSpec = spec(intro, intro.lines);
  const sounded = createPerformance(introSpec).events.filter(e => e.type === 'on' && e.time < 8 * introSpec.beat);
  assert.ok(sounded.length > 0 && sounded.every(e => e.channel === 2));
  const voice = spec(verse, { bass: 'riff', trombone: 'riff-tail' });
  const refrain = spec(chorus, { trombone: 'riff' });
  const head = line => line.filter(([bar]) => bar === 0).map(([, time, pitch]) => [time, pitch % 12]);
  assert.deepEqual(head(introSpec.lines.bass), head(voice.lines.bass));
  assert.deepEqual(head(introSpec.lines.bass), head(refrain.lines.trombone));
  assert.equal(voice.lines.trombone.length, 3);
  assert.ok(voice.lines.trombone.every(([bar]) => bar === 3));
});

test('el 2-tone presenta una tornada curta i el dub reserva un compàs al baix', () => {
  const generate = (genre, profile) => builder.createAutoSong(engine, genre, {
    seed: 7, vocal: false, bandProfiles: true, candidates: 1,
    recentPrints: ['hammond', 'street', 'angular', 'orchestra', 'dub', 'rocksteady', 'muted', 'jump',
      'piano', 'surf', 'skaJazz', 'steppers', 'brassPunk', 'garage', 'rockers', 'dancehall']
      .filter(bandProfile => bandProfile !== profile).map(bandProfile => ({ bandProfile }))
  });
  const twoTone = generate('twotone', 'angular');
  assert.deepEqual(twoTone.sections.slice(0, 2).map(s => [s.type, s.bars]), [['intro', 4], ['chorus', 4]]);
  const dub = generate('bossreggae', 'dub');
  const index = dub.sections.findIndex(s => s.bassBreak);
  assert.ok(index > 0);
  const breakSection = dub.sections[index];
  assert.ok(breakSection.mute.includes('guitar') && breakSection.mute.includes('organ'));
  assert.equal(dub.sections[index + 1].type, 'chorus');
  const spec = engine.composeSongPart(dub.settings, {
    type: 'bridge', bars: breakSection.bars, energy: breakSection.energy, revision: 1, instruments: ['bass', 'drums'], bassBreak: true
  });
  const firstBeat = createPerformance(spec).events.filter(e => e.type === 'on' && e.time >= (spec.bars - 1) * 4 * spec.beat);
  assert.ok(firstBeat.length > 0 && firstBeat.every(e => e.channel === 2));
});

test('una prova compara tres riffs sobre els mateixos acords, baix i bateria', () => {
  const settings = {
    style: 'ska', subgenre: 'twotone', skaArrangement: 1, tonic: 0, mode: 'major',
    harmony: 3, picks: { chorus: 0 }, bpm: 144, seed: 17
  };
  const part = {
    type: 'chorus', bars: 8, energy: 90, revision: 1,
    instruments: ['bass', 'drums', 'guitar', 'sax'], lineModes: { sax: 'theme' },
    ranges: { sax: [[0, 4]] }
  };
  const variants = builder.melodyTestVariants(engine, settings, part, 6, 729);
  assert.equal(variants.length, 3);
  assert.equal(new Set(variants.map(variant => JSON.stringify(variant.notes.sax))).size, 3);
  assert.deepEqual(variants, builder.melodyTestVariants(engine, settings, part, 6, 729));
  const original = engine.composeSongPart(settings, part);
  for (const variant of variants) {
    const edited = engine.composeSongPart({ ...settings, riffSeed: variant.riffSeed }, part);
    assert.deepEqual(edited.chords, original.chords);
    assert.deepEqual(edited.drumLine, original.drumLine);
    assert.deepEqual(edited.bassLine, original.bassLine);
    assert.deepEqual(edited.lines.sax.filter(([bar]) => bar < 4), variant.notes.sax);
  }
});
