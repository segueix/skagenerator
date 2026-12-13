import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import piano from '../piano-newage.js';
import { parseSoundBank, renderSampledPart, referencePerformance, TAIL_SECONDS } from '../audio/render.mjs';

const fragments = (seed, count) => { const state = piano.createState(seed); return Array.from({ length: count }, () => piano.composeFragment(state)); };

test('Piano · Relax-New Age: cada fragment és una partitura vàlida per al motor, amb el piano gravat i el pad', () => {
  for (const { performance, info } of fragments(4242, 40)) {
    const score = referencePerformance(performance);
    assert.equal(score.events.length, performance.events.length);
    const channels = Object.fromEntries(performance.channels.map(c => [c.instrument, c]));
    assert.deepEqual([channels.piano.bank, channels.piano.program], [0, 0]);
    assert.deepEqual([channels.synthPad.bank, channels.synthPad.program], [0, 94]);
    assert(info.seconds > 15 && info.seconds < 45, `durada ${info.seconds}`);
    // Cap nota no queda penjada: totes les que comencen s'acaben dins del fragment.
    const open = new Map();
    for (const e of performance.events) {
      const key = `${e.channel}:${e.note}`;
      if (e.type === 'on') open.set(key, (open.get(key) || 0) + 1);
      if (e.type === 'off' && open.get(key)) open.set(key, open.get(key) - 1);
    }
    assert([...open.values()].every(n => n === 0));
    // Melodia al registre de la mà dreta i mà esquerra per sota.
    for (const n of info.melody) assert(n.note >= 55 && n.note <= 88, `nota ${n.note}`);
    assert(info.chords.length >= 8 && info.chords.every(c => typeof c.label === 'string' && c.label));
  }
});

test('la peça és infinita i evoluciona: cada melodia és nova, enganxa amb l’anterior i la tonalitat canvia', () => {
  const list = fragments(1234, 60);
  const melodies = list.map(f => f.info.melody.map(n => n.note).join(','));
  for (let i = 1; i < melodies.length; i++) assert.notEqual(melodies[i], melodies[i - 1], `fragment ${i} repeteix l’anterior`);
  assert(new Set(melodies).size === melodies.length);
  let jumps = 0;
  for (let i = 1; i < list.length; i++) {
    const before = list[i - 1].info.lastNote, first = list[i].info.firstNote;
    if (before == null || first == null) continue;
    assert(Math.abs(first - before) <= 9, `salt de ${before} a ${first} al fragment ${i}`);
    if (Math.abs(first - before) > 5) jumps++;
  }
  assert(jumps <= 6, `${jumps} salts grans`);
  const keys = new Set(list.map(f => f.info.key)), textures = new Set(list.map(f => f.info.texture));
  assert(keys.size >= 4, `tonalitats: ${[...keys]}`);
  assert(textures.size >= 4, `textures: ${[...textures]}`);
  // Abans de modular, el fragment acaba a la dominant de la tonalitat nova i el següent ja hi és.
  for (let i = 0; i < list.length - 1; i++) if (list[i].info.nextKey) assert.equal(list[i + 1].info.key, list[i].info.nextKey);
  // L'energia puja i baixa.
  const energy = list.map(f => f.info.energy);
  assert(Math.min(...energy) < .3 && Math.max(...energy) > .75);
});

test('la mateixa llavor dona la mateixa peça', () => {
  const a = fragments(99, 6).map(f => JSON.stringify(f.performance)), b = fragments(99, 6).map(f => JSON.stringify(f.performance));
  assert.deepEqual(a, b);
  assert.notDeepEqual(fragments(100, 1)[0].info.melody, fragments(99, 1)[0].info.melody);
});

test('els fragments sonen amb el piano gravat i s’encadenen sense saturar', async () => {
  const load = async name => { const raw = await readFile(new URL(`../dist/assets/${name}`, import.meta.url)); return parseSoundBank(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)); };
  const bank = await load('piano-newage.sf2');
  for (const program of [0, 88, 94]) assert(bank.presets.some(p => !p.isGMGSDrum && p.program === program && p.bankMSB === 0));
  assert(bank.presets.some(p => p.isGMGSDrum && p.program === 0));
  const rate = 16000;
  const epic = piano.createState(777, 'epic');
  const theme = Array.from({ length: 3 }, () => piano.composeFragment(epic))[2];
  assert(theme.performance.channels.some(c => c.instrument === 'synthLead' && c.program === 88));
  for (const { performance, info } of [...fragments(777, 6).filter((_, i) => i % 2 === 0), theme]) {
    let least = 1;
    const pcm = await renderSampledPart(bank, { importedPerformance: performance }, rate, { onLimit: g => { least = g; } });
    assert.equal(pcm[0].length, Math.round((info.seconds + TAIL_SECONDS) * rate));
    let peak = 0, sum = 0;
    for (const channel of pcm) for (const x of channel) { assert(Number.isFinite(x)); peak = Math.max(peak, Math.abs(x)); sum += x * x; }
    const rms = 20 * Math.log10(Math.sqrt(sum / (pcm[0].length * 2)));
    assert(peak > .2 && peak <= .95, `pic ${peak}`);
    assert(rms > -36 && rms < -14, `nivell ${rms} dB`);
    assert(least > .7, `limitador ${least}`);
  }
});

test('Èpic-New Age: més ràpid, amb pols de piano, synth i percussió quan l’energia puja, i el mateix encadenament', () => {
  const state = piano.createState(5, 'epic'), list = Array.from({ length: 40 }, () => piano.composeFragment(state));
  const relax = fragments(5, 40);
  const mean = items => items.reduce((s, f) => s + f.info.bpm, 0) / items.length;
  assert(mean(list) >= mean(relax) + 18, `tempo ${mean(list)} vs ${mean(relax)}`);
  for (const { performance, info } of list) {
    referencePerformance(performance);
    assert.equal(info.genre, 'Èpic-New Age');
    assert(info.bpm >= 84 && info.bpm <= 112);
    // Pols: moltes més notes a la mà esquerra que al Relax (repetides a cada subdivisió).
    assert(info.notes.length > info.melody.length * 3);
    if (info.drums) assert(performance.channels.some(c => c.drums && c.channel === 9));
    for (const n of info.melody) assert(n.note >= 58 && n.note <= 88, `nota ${n.note}`);
  }
  assert(list.some(f => f.info.drums) && list.some(f => !f.info.drums) && list.some(f => f.info.lead));
  for (let i = 1; i < list.length; i++) {
    const before = list[i - 1].info.lastNote, first = list[i].info.firstNote;
    // (L'entrada del tema, després del compàs buit que el prepara, pot venir de més lluny.)
    if (before != null && first != null && !list[i].info.theme) assert(Math.abs(first - before) <= 12, `salt de ${before} a ${first}`);
    if (list[i - 1].info.nextKey) assert.equal(list[i].info.key, list[i - 1].info.nextKey);
  }
  assert(new Set(list.map(f => f.info.key)).size >= 3);
});

test('Èpic-New Age: cada 5–7 fragments la resposta obre la parella següent', () => {
  const state = piano.createState(11, 'epic'), theme = state.theme, list = Array.from({ length: 40 }, () => piano.composeFragment(state));
  // Tema memorable: salt amunt al començament, nota més alta única i extensió cantable.
  const pitches = theme.notes.map(n => n.offset);
  assert(pitches[1] - pitches[0] >= 4, `salt inicial ${pitches[1] - pitches[0]}`);
  assert.equal(pitches.filter(p => p === Math.max(...pitches)).length, 1);
  assert(Math.max(...pitches) - Math.min(...pitches) <= 16);
  assert.equal(theme.notes.reduce((sum, n) => sum + n.dur, 0), 16);
  const at = list.map((f, i) => f.info.theme ? i : -1).filter(i => i >= 0);
  assert.equal(at[0], 2);
  for (let k = 1; k < at.length; k++) assert(at[k] - at[k - 1] >= 5 && at[k] - at[k - 1] <= 7, `retorns ${at}`);
  for (const i of at) {
    const { info } = list[i], prev = list[i - 1].info;
    assert.equal(info.texture, 'Tema principal');
    assert(info.lead && info.drums);
    assert.equal(prev.texture, 'Preparant el tema…');
    // El fragment anterior deixa buit l'últim compàs (sense melodia).
    assert(prev.melody.every(n => n.time < prev.seconds * 7 / 8 - 1e-6));
    const rhythm = (f, half) => f.melody.filter(n => Math.floor(n.time * 2 / f.seconds + 1e-6) === half)
      .map(n => Math.round(n.dur * f.bpm / 60 * 4));
    const turn = at.indexOf(i);
    if (turn) assert.deepEqual(rhythm(info, 0), rhythm(list[at[turn - 1]].info, 1));
    assert.notDeepEqual(rhythm(info, 0), rhythm(info, 1));
    if (turn % 4 === 0) {
      const first = info.melody.slice(0, theme.notes.length);
      assert.deepEqual(rhythm(info, 0), theme.notes.map(n => Math.round(n.dur * 4)));
      if (info.key.endsWith('major')) assert.deepEqual(first.slice(1).map((n, j) => n.note - first[j].note), pitches.slice(1).map((p, j) => p - pitches[j]));
    }
    const next = list[i + 1]?.info;
    if (next) {
      const echo = next.melody.filter(n => n.time < next.seconds / 4 - 1e-6);
      const hook = info.melody.filter(n => n.time >= info.seconds / 2 - 1e-6 && n.time < info.seconds * 5 / 8 - 1e-6);
      assert.deepEqual(echo.map(n => Math.round(n.dur * next.bpm / 60 * 4)), hook.map(n => Math.round(n.dur * info.bpm / 60 * 8)));
    }
  }
  const openings = at.slice(0, 4).map(i => {
    const f = list[i].info;
    return f.melody.filter(n => n.time < f.seconds / 8 - 1e-6).map(n => Math.round(n.dur * f.bpm / 60 * 4)).join();
  });
  assert.equal(new Set(openings).size, 4);
  // Seeds diferents, temes diferents.
  const themes = new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(piano.createState(100 + i, 'epic').theme.notes)));
  assert(themes.size >= 25);
});

test('Relax i Èpic conserven notes del pad i eviten salts bruscos en el desenvolupament', () => {
  for (const genre of ['relax', 'epic']) {
    let leaps = 0, intervals = 0, sustained = 0;
    for (let seed = 0; seed < 10; seed++) {
      const state = piano.createState(seed, genre);
      for (let i = 0; i < 12; i++) {
        const { info, performance } = piano.composeFragment(state);
        if (info.theme) continue;
        const held = new Map();
        for (const e of performance.events.filter(e => e.channel === 1)) {
          if (e.type === 'on') {
            assert(!held.has(e.note));
            held.set(e.note, e.time);
          } else if (e.type === 'off') {
            if (e.time - held.get(e.note) > info.seconds / 8) sustained++;
            held.delete(e.note);
          }
        }
        assert.equal(held.size, 0);
        const notes = info.melody.map(n => n.note);
        for (let j = 1; j < notes.length; j++) {
          intervals++;
          if (Math.abs(notes[j] - notes[j - 1]) > 7) leaps++;
        }
      }
    }
    assert(sustained > 0);
    assert(leaps < intervals * .01);
  }
});

test('Èpic manté el pols a l’entrada del tema i recull el ritme del setè compàs', () => {
  for (const seed of [2, 11, 777, 1234]) {
    const state = piano.createState(seed, 'epic');
    let previous;
    for (let i = 0; i < 50; i++) {
      const pulse = state.pulse;
      const { info } = piano.composeFragment(state);
      if (info.texture === 'Preparant el tema…') assert.equal(state.pulse, pulse);
      if (previous) {
        assert(Math.abs(previous.bpm - info.bpm) <= 4);
        assert(Math.abs(previous.lastNote - info.firstNote) <= 7);
        if (!previous.theme && !info.theme) {
          const rhythm = (f, bar) => f.melody.filter(n => Math.floor(n.time * 8 / f.seconds + 1e-6) === bar)
            .map(n => Math.round(n.dur * f.bpm / 60 * 4));
          assert.deepEqual(rhythm(info, info.melody[0].time > 0 ? 4 : 0), rhythm(previous, 6));
        }
      }
      previous = info;
    }
  }
});
