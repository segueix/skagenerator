'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const engine=require('../radioambient.js'),builder=require('../song-builder.js'),piano=require('../piano-ska.js'),{createPerformance}=require('../audio/performance.cjs');
const quartet=['piano','bass','drums','sax','trumpet','trombone'], opts={pianoOnly:false,seed:88371,key:[7,'major'],bpm:140,comp:0,bass:0,form:['I','A','B','A','C','B','O']};
const song=builder.createAutoSong(engine,'pianoska',opts);
function checkSong(s){assert.deepEqual(s.base.instruments,quartet);let cursor=0,counts={};
 for(const sec of s.sections){assert.equal(sec.start,cursor);cursor+=sec.bars;assert(piano.validScore(sec.pianoSka,sec.bars));assert.equal(sec.pianoSka.version,2);const part={type:sec.type,bars:sec.bars,energy:sec.energy,revision:1,instruments:quartet,pianoSka:sec.pianoSka};const spec=engine.composeSongPart(s.settings,part),perf=createPerformance(spec);
 assert.deepEqual(new Set(perf.channels.map(c=>c.instrument)),new Set(quartet));assert.equal(perf.channels.find(c=>c.instrument==='piano').program,0);assert.deepEqual(spec.chords,sec.pianoSka.chords);
 for(const e of perf.events){assert(e.time>=0&&e.time<=spec.seconds);if(e.type==='on')counts[e.channel]=(counts[e.channel]||0)+1;}
 for(const name of quartet){const expected=sec.pianoSka.notes.filter(n=>n[4]===name || name==='piano' && n[4]==='pianoLead').map(n=>[...n.slice(0,4),name]);assert.deepEqual(spec.pianoSkaQuartet[name],expected);}
 const muted=createPerformance(engine.composeSongPart(s.settings,{...part,instruments:['bass','drums','piano']}));assert(!muted.events.some(e=>e.channel===5));
 const trans=engine.composeSongPart(s.settings,{...part,transpose:2});assert.deepEqual(trans.pianoSkaQuartet.drums,spec.pianoSkaQuartet.drums);
 }assert.equal(cursor,s.settings.bars);assert(Object.keys(counts).length===6);return counts;}
test('El grup entra per etapes i els primers vents fan un acord sostingut', () => {
 checkSong(song);
 const notes = song.sections.flatMap(s => s.pianoSka.notes.map(([t, ...n]) => [s.start * 4 + t, ...n]));
 const first = name => notes.find(n => n[4] === name);
 assert(first('drums')[0] < first('piano')[0]);
 assert(first('piano')[0] < first('pianoLead')[0]);
 assert(first('pianoLead')[0] < first('bass')[0]);
 const winds = ['trombone', 'trumpet', 'sax'].map(first);
 assert(winds.every(n => n[0] === winds[0][0] && n[0] > first('bass')[0] && n[2] >= 3.8));
 assert.equal(new Set(winds.map(n => n[1] % 12)).size, 3);
});
test('La mescla de Piano Ska reforça el piano sense sobreescriure els controls de mescla', () => {
 const section = song.sections.find(part => part.type === 'chorus');
 const pianoMix = { low: -2, mid: 0, high: 0, volume: -5 };
 const spec = engine.composeSongPart(song.settings, {
  ...section, revision: 1, instruments: quartet, mix: { piano: pianoMix },
 });
 const performance = createPerformance(spec);
 assert.deepEqual(Object.fromEntries(performance.channels.map(track => [track.instrument, track.gainDb])),
  { piano: 9, bass: -2, drums: 7.4, sax: 3, trumpet: 4, trombone: 4 });
 assert.deepEqual(performance.mix.piano, pianoMix);
});
test('Experiment 22: llavor determinista i JSON',()=>{assert.deepEqual(builder.createAutoSong(engine,'pianoska',opts),song);assert.deepEqual(JSON.parse(JSON.stringify(song)),song);});
test('Experiment 22: durada de quatre minuts en menor',()=>{const s=builder.createAutoSong(engine,'pianoska',{pianoOnly:false,seed:991,key:[9,'minor'],minutes:4});assert.equal(s.settings.mode,'minor');assert(s.settings.bars*240/s.settings.bpm>=225);assert(s.sections.length<=32);checkSong(s);});
test('Compatibilitat amb les partitures de piano sol',()=>{const s=piano.createLegacySong(engine,()=>0,{seed:18821,key:[7,'major'],bpm:148,minutes:1.4});const sec=s.sections[0];assert(piano.validScore(sec.pianoSka,sec.bars));const spec=engine.composeSongPart({...s.settings,pianoSkaVersion:1},{type:sec.type,bars:sec.bars,energy:sec.energy,revision:1,instruments:['piano'],pianoSka:sec.pianoSka});assert.deepEqual(createPerformance(spec).channels.map(c=>c.instrument),['piano']);});

test('La mà esquerra respon a la melodia de la tornada', () => {
 const intro = song.sections[0].pianoSka.notes;
 const chorus = song.sections.find(s => s.type === 'chorus').pianoSka.notes;
 const rhythm = (notes, from, high) => [...new Set(notes.filter(([t,p,,,name]) =>
  name === 'piano' && t >= from && t < from + 8 && (p >= 60) === high
 ).map(([t]) => +(t - from).toFixed(5)))];
 const left = rhythm(intro, 4, false);
 const right = rhythm(intro, 4, true);
 assert.equal(left.length, 8);
 assert.equal(right.length, 8);
 assert.notDeepEqual(left, right);
 const replies = chorus.filter(n => n[4] === 'piano' && n[1] < 60);
 const lead = chorus.filter(n => n[4] === 'pianoLead');
 assert(replies.length > 0);
 assert(replies.every(([t]) => lead.some(([at, , duration]) => Math.abs(t - at - duration - .07) < 1e-5)));
});
test('La veu de Piano Ska pot fer servir l\'instrument de la referència fixa',()=>{
 const reference={performance:{channels:[{channel:0,bank:2,program:0,instrument:'piano',pan:64,volume:100},{channel:3,bank:0,program:65,instrument:'vocal',pan:60,volume:110,gainDb:2}],events:[{type:'on',channel:3,note:67,velocity:90,time:0}]},tracks:[]};
 const voice=piano.referenceVoice(reference);assert.deepEqual(voice,{channel:3,bank:0,program:65,instrument:'vocal',volume:110,pan:60,gainDb:2,layers:[]});
 const named={performance:{channels:[{channel:1,bank:0,program:73,instrument:'trumpet'},{channel:2,bank:2,program:66,instrument:'sax'}],events:[{type:'on',channel:1,note:70,velocity:90,time:0},{type:'on',channel:2,note:62,velocity:90,time:1}]},tracks:[{name:'Lead vocal',channel:2,notes:[]}]};
 assert.equal(piano.referenceVoice(named).program,66);
 const on=(c,n,t)=>({type:'on',channel:c,note:n,velocity:90,time:t});
 const guess={performance:{channels:[{channel:0,bank:2,program:0,instrument:'piano'},{channel:4,bank:0,program:56,instrument:'trumpet'}],events:[...Array.from({length:20},(_,i)=>[on(0,48,i),on(0,52,i),on(0,55,i)]).flat(),...Array.from({length:20},(_,i)=>on(4,67+i%5,i+.5))]}};
 assert.equal(piano.referenceVoice(guess).program,56);
 const sec=song.sections[2];
 const legacyScore={...sec.pianoSka,notes:sec.pianoSka.notes.map(n=>n[4]==='pianoLead'?[...n.slice(0,4),'synthLead']:n)};
 const legacyMix={...song.settings.mix,synthLead:{low:0,mid:-1,high:-2,volume:-4}};
 const spec=engine.composeSongPart({...song.settings,mix:legacyMix,pianoSkaVersion:3},
  {type:sec.type,bars:sec.bars,energy:sec.energy,revision:1,instruments:[...quartet,'synthLead'],pianoSka:legacyScore});
 const perf=createPerformance({...spec,pianoSkaVoice:voice}),lead=perf.channels.find(c=>c.instrument==='synthLead');
 assert.deepEqual([lead.bank,lead.program,lead.gainDb,lead.volume,lead.pan,lead.tone],[0,65,2,110,60,'vocal']);
 assert.deepEqual(perf.mix.synthLead,{low:0,mid:0,high:0,volume:0});assert.deepEqual(createPerformance(spec).mix.synthLead,legacyMix.synthLead);
 const both={performance:{channels:[{channel:3,bank:0,program:73,instrument:'vocal'},{channel:5,bank:0,program:81,instrument:'synthLead'}],events:[on(3,72,0),on(5,67,1)]}};assert.equal(piano.referenceVoice(both).program,81);
 // Pistes que doblen la melodia, controladors inicials i canal triat a mà.
 const notes=Array.from({length:12},(_,i)=>[on(3,67+i%3,i),on(6,55+i%3,i),on(7,40,i)]).flat();
 const doubled={performance:{channels:[{channel:3,bank:0,program:65,instrument:'vocal',pan:64,volume:100},{channel:6,bank:2,program:66,instrument:'sax',pan:70,volume:90},{channel:7,bank:0,program:56,instrument:'trumpet',pan:64,volume:90}],events:[{type:'cc',channel:3,controller:11,value:120,time:0},...notes]}};
 const v2=piano.referenceVoice(doubled);assert.deepEqual(v2.cc,{11:120});assert.equal(v2.layers.length,1);assert.equal(v2.layers[0].channel,6);assert.equal(v2.layers[0].transpose,-12);
 assert.equal(piano.referenceVoice(doubled,7).program,56);assert.equal(piano.referenceChannels(doubled).length,3);
 const p2=createPerformance({...spec,pianoSkaVoice:v2}),layer=p2.channels.find(c=>c.channel===18);assert.equal(layer.program,66);assert.equal(layer.instrument,'synthLead');
 const leadOn=p2.events.filter(e=>e.type==='on'&&e.channel===5),layerOn=p2.events.filter(e=>e.type==='on'&&e.channel===18);
 assert.equal(layerOn.length,leadOn.length);assert(layerOn.every((e,i)=>e.note===leadOn[i].note-12));
 assert(p2.events.some(e=>e.type==='cc'&&e.channel===5&&e.controller===11&&e.value===120&&e.time===0));
 assert(!createPerformance(engine.composeSongPart(song.settings,{type:sec.type,bars:sec.bars,energy:sec.energy,revision:1,instruments:['piano','bass','drums'],pianoSka:legacyScore,pianoSkaVoice:v2})).events.some(e=>e.channel===18));
 assert.equal(createPerformance(spec).channels.find(c=>c.instrument==='synthLead').program,81);
});

test('El piano pot tancar, doblar o acompanyar la frase sencera', () => {
 const leadEnding = tracks => tracks.filter(n => n[4] === 'pianoLead' && n[0] < 16).at(-1);
 const compare = seed => {
  const part = builder.createAutoSong(engine, 'pianoska', { ...opts, seed }).sections[1];
  const notes = part.pianoSka.notes;
  const [time, pitch] = leadEnding(notes);
  return { notes, time, doubled: notes.some(n => n[4] === 'piano' && n[0] === time &&
   n[1] % 12 === pitch % 12 && n[3] === 79) };
 };
 const complete = compare(88371);
 const answer = compare(88372);
 const doubled = compare(88373);
 assert(!complete.notes.some(n => n[4] === 'piano' && n[0] < 16 && n[3] === 93));
 assert.equal(answer.notes.filter(n => n[4] === 'piano' && n[3] === 93 &&
  n[0] > answer.time && n[0] < 16).length, 2);
 assert(doubled.doubled);
});
test('Piano Ska obre amb el motiu de piano, tres frases emparentades i una tornada nova', () => {
 const generated = builder.createAutoSong(engine, 'pianoska', { ...opts, bpm: 145, form: undefined });
 const [intro, first, second, third, chorus] = generated.sections;
 assert.deepEqual(generated.pianoSkaAnalysis.form.slice(0, 5), ['I', 'A', 'A2', 'A3', 'B']);
 assert.deepEqual([intro, first, second, third, chorus].map(s => s.start), [0, 6, 14, 22, 26]);
 const notesOf = (section, instrument) => section.pianoSka.notes.filter(n => n[4] === instrument);
 const riffAt = (section, start) => notesOf(section, 'piano')
  .filter(([t, p]) => t >= start && t < start + 2 && p >= 60)
  .map(([t, p]) => [+(t - start).toFixed(5), p]);
 const riff = riffAt(intro, 4);
 assert(riff.length >= 3);
 assert.deepEqual(riffAt(first, 16), riff);
 assert.deepEqual(riffAt(second, 16), riff);
 const openings = [first, second, third].map(section => notesOf(section, 'pianoLead').filter(n => n[0] < 8));
 assert.deepEqual(openings[1].slice(0, -1), openings[0].slice(0, -1));
 assert.deepEqual(openings[2].slice(0, -1), openings[0].slice(0, -1));
 assert.equal(new Set(openings.map(notes => notes.at(-1)[1])).size, 3);
 for (const section of [first, second, third]) {
  assert(notesOf(section, 'pianoLead').every(([t, , d]) => t + d <= 14));
 }
 const hook = notesOf(chorus, 'pianoLead');
 const motifRhythm = start => hook.filter(n => n[0] >= start && n[0] < start + 8)
  .map(n => +(n[0] - start).toFixed(5));
 assert(motifRhythm(0).length >= 4);
 assert.deepEqual(motifRhythm(0), motifRhythm(8));
 assert.deepEqual(motifRhythm(0), generated.pianoSkaAnalysis.motifs[0].map(n => n.t));
 checkSong(generated);
});

test('El piano toca les respostes ràpides i els vents sostenen acords', () => {
 const section = song.sections.filter(s => s.type === 'verse')[1];
 const notes = section.pianoSka.notes;
 for (const start of [14, 30]) {
  const reply = notes.filter(n => n[4] === 'piano' && n[0] >= start && n[0] < start + 2);
  assert(Array.from({ length: 8 }, (_, i) => start + i * .25).every(t => reply.some(n => n[0] === t)));
  assert(!notes.some(([t,,d,,name]) => name === 'pianoLead' && t < start+2 && t+d > start+1e-6));
 }
 for (const note of song.sections.flatMap(s => s.pianoSka.notes)) {
  if (['sax', 'trumpet', 'trombone'].includes(note[4])) assert(note[2] >= 3.8);
 }
});

test('El passatge de 32 notes a dues veus sona al piano', () => {
 const generated = builder.createAutoSong(engine, 'pianoska', { ...opts, seed: 88372, form: ['I', 'A', 'X', 'B', 'O'] });
 const notes = generated.sections.find(s => s.type === 'solo').pianoSka.notes;
 assert(!notes.some(n => n[4] === 'trumpet' || n[4] === 'trombone'));
 for (let i = 0; i < 32; i++) {
  const fingers = notes.filter(n => n[4] === 'piano' && n[0] === i * .5);
  assert(fingers.some(n => n[2] === .42) && fingers.some(n => n[2] === .47));
 }
});

test('Les proves Piano Ska comparteixen l’acompanyament i les respostes modifiquen la selecció', () => {
 const base = builder.createAutoSong(engine, 'pianoska', { ...opts, melodyComparison: true });
 const motifs = base.pianoSkaAnalysis.motifs.slice(0, 3);
 const variants = motifs.map((motif, i) => ({ motif, label: 'ABC'[i] }));
 const chorus = s => s.sections.find(section => section.type === 'chorus').pianoSka.notes;
 const lead = s => chorus(s).filter(n => n[4] === 'pianoLead');
 const band = s => chorus(s).filter(n => n[4] !== 'pianoLead' && !(n[4] === 'piano' && n[1] < 60));
 const versions = motifs.map(motif => piano.applyMelodyVariant(base, motif));
 assert.equal(new Set(versions.map(s => JSON.stringify(lead(s)))).size, 3);
 assert.deepEqual(lead(base), lead(versions[0]));
 const leftHand = song => chorus(song).filter(n => n[4] === 'piano' && n[1] < 60);
 assert.equal(new Set(versions.map(s => JSON.stringify(leftHand(s)))).size, 3);
 for (const version of versions) {
  assert.deepEqual(band(version), band(base));
  assert(version.sections.every(s => piano.validScore(s.pianoSka, s.bars)));
 }
 const vote = { variants, heard: ['A', 'B', 'C'], recall: 'B' };
 const weights = piano.melodyPreferences([vote]);
 assert(weights.some(weight => weight !== 0));
 assert(piano.melodyPreferences([{ ...vote, heard: ['B'] }]).every(weight => weight === 0));
 const learned = Array.from({ length: 10 }, (_, i) => builder.createAutoSong(engine, 'pianoska', {
  ...opts, seed: i + 1, melodyPreference: weights,
 }));
 const untrained = Array.from({ length: 10 }, (_, i) => builder.createAutoSong(engine, 'pianoska', {
  ...opts, seed: i + 1, melodyPreference: [],
 }));
 assert(learned.some((s, i) => JSON.stringify(lead(s)) !== JSON.stringify(lead(untrained[i]))));
});

test('Piano Ska en mode solista: només piano des del primer temps, també a les proves de melodia', () => {
 const { pianoOnly, ...soloOpts } = opts;
 for (const melodyComparison of [false, true]) {
  const solo = builder.createAutoSong(engine, 'pianoska', { ...soloOpts, melodyComparison, pianoOnly: true });
  const band = builder.createAutoSong(engine, 'pianoska', { ...soloOpts, melodyComparison, pianoOnly: false });
  assert.deepEqual(solo.base.instruments, ['piano']);
  assert.equal(solo.settings.pianoSkaVersion, 6);
  assert(solo.sections[0].pianoSka.notes.some(n => n[0] === 0));
  for (const [i, section] of solo.sections.entries()) {
   assert(piano.validScore(section.pianoSka, section.bars));
   assert(section.pianoSka.notes.every(n => ['piano','pianoLead'].includes(n[4])));
   const from = i === 0 ? 4 : 0;
   assert.deepEqual(section.pianoSka.notes.filter(n => n[0] >= from), band.sections[i].pianoSka.notes.filter(n => n[0] >= from && ['piano','pianoLead'].includes(n[4])));
   for (const instruments of [undefined, solo.base.instruments]) {
    const spec = engine.composeSongPart(solo.settings, { ...section, revision: 1, ...(instruments ? { instruments } : {}) });
    const performance = createPerformance(spec);
    assert.deepEqual(performance.channels.map(c => c.instrument), ['piano']);
    assert(performance.events.some(e => e.type === 'on'));
    assert(performance.events.every(e => e.channel === performance.channels[0].channel));
   }
  }
  const variant = piano.applyMelodyVariant(solo, solo.pianoSkaAnalysis.motifs[1]);
  assert(variant.sections.every(s => piano.validScore(s.pianoSka, s.bars) && s.pianoSka.notes.every(n => ['piano','pianoLead'].includes(n[4]))));
 }
});

test('Piano Ska 7: el grup entra per capes i la veu es manté independent del piano', () => {
 for (const seed of [777, 105, 311, 5042]) {
  const s = builder.createAutoSong(engine, 'pianoska', { seed, minutes: 2 });
  assert.equal(s.settings.pianoSkaVersion, 7);
  assert(s.settings.bpm >= 142 && s.settings.bpm <= 148);
  const first = {};
  for (const sec of s.sections) {
   assert(piano.validScore(sec.pianoSka, sec.bars));
   const spec = engine.composeSongPart(s.settings, { ...sec, revision: 1 });
   assert(spec.pianoSkaBand);
   const perf = createPerformance(spec);
   for (const e of perf.events.filter(e => e.type === 'on')) {
    const name = perf.channels.find(c => c.channel === e.channel).instrument;
    first[name] ??= sec.start * 4 + e.time / spec.beat;
   }
   const muted = engine.composeSongPart(s.settings, { ...sec, revision: 1, instruments: ['piano'] });
   assert(createPerformance(muted).events.every(e => e.channel === 17));
  }
  assert.equal(first.drums, 0);
  assert.equal(first.piano, 4);
  assert(first.synthLead >= 24 && first.synthLead < first.sax);
  assert.equal(first.bass, 4);
  assert.equal(first.sax, 72);
  assert(first.guitar > first.sax && first.organ > first.sax);
  assert.deepEqual(Object.keys(first).sort(), [...s.base.instruments].sort());
 }
 const compare = builder.createAutoSong(engine, 'pianoska', { seed: 777, melodyComparison: true });
 assert.deepEqual(compare.base.instruments, engine.SUBGENRES.pianoska.base);
 const variants = compare.pianoSkaAnalysis.motifs.slice(0, 3).map(motif =>
  piano.applyMelodyVariant(compare, motif).sections.find(sec => sec.type === 'chorus').pianoSka.notes);
 const accompaniment = notes => notes.filter(n => n[4] !== 'synthLead');
 for (const notes of variants) {
  assert.deepEqual(accompaniment(notes), accompaniment(variants[0]));
  assert.deepEqual(new Set(notes.map(n => n[4])), new Set(compare.base.instruments));
 }
 assert.equal(new Set(variants.map(notes => JSON.stringify(notes.filter(n => n[4] === 'synthLead')))).size, 3);
});

test('El banc de Piano Ska conté totes les mostres assignades a la banda', async () => {
 const { parseSoundBank } = await import('../audio/render.mjs');
 const banks = ['generaluser-ska-punk', 'piano-ska'].map(name => {
  const raw = require('node:fs').readFileSync(require('node:path').join(__dirname, '../dist/assets', name + '.sf2'));
  return parseSoundBank(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
 });
 const s = builder.createAutoSong(engine, 'pianoska', { seed: 777 });
 const section = s.sections.find(sec => sec.type === 'chorus');
 const spec = engine.composeSongPart(s.settings, { ...section, revision: 1 });
 const { channels } = createPerformance(spec);
 for (const c of channels) assert(banks.some(b => b.presets.some(p =>
  p.bankMSB === c.bank && p.program === c.program && !!p.isGMGSDrum === !!c.drums)), c.instrument);
 const preset = name => channels.find(c => c.instrument === name);
 assert.equal(preset('piano').bank, 0);
 assert.equal(preset('bass').bank, 4);
 assert.equal(preset('drums').program, 66);
 assert.equal(preset('organ').bank, 7);
});
