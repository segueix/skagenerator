'use strict';
// Cada cançó nova desa la llavor del riff (settings.riffSeed) i sona igual que sense.
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../radioambient.js');
const builder = require('../song-builder.js');

test('les cançons noves desen la llavor del riff i sonen igual que abans', () => {
  for (const key of ['jamaican', 'twotone', 'punk77', 'eastbay']) {
    const song = builder.createAutoSong(engine, key, { seed: 11, minutes: 2, candidates: 1 });
    assert.equal(song.settings.riffSeed, song.settings.seed, key);
    const sec = song.sections.find(s => s.type === 'chorus');
    const part = { type: sec.type, bars: sec.bars, energy: sec.energy ?? 80, revision: song.harmony.chorus || 1, instruments: ['guitar', 'trumpet'] };
    const old = { ...song.settings }; delete old.riffSeed;
    assert.deepEqual(engine.composeSongPart(song.settings, part).lines, engine.composeSongPart(old, part).lines, `${key}: el riff no canvia`);
  }
});
