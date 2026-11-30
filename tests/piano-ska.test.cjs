'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const engine=require('../radioambient.js'),builder=require('../song-builder.js'),piano=require('../piano-ska.js'),{createPerformance}=require('../audio/performance.cjs');
const quartet=['piano','bass','drums','synthLead','sax','trumpet','trombone'], opts={seed:88371,key:[7,'major'],bpm:140,comp:0,bass:0,form:['I','A','B','A','C','B','O']};
const song=builder.createAutoSong(engine,'pianoska',opts);
function checkSong(s){assert.deepEqual(s.base.instruments,quartet);let cursor=0,counts={};
 for(const sec of s.sections){assert.equal(sec.start,cursor);cursor+=sec.bars;assert(piano.validScore(sec.pianoSka,sec.bars));assert.equal(sec.pianoSka.version,2);const part={type:sec.type,bars:sec.bars,energy:sec.energy,revision:1,instruments:quartet,pianoSka:sec.pianoSka};const spec=engine.composeSongPart(s.settings,part),perf=createPerformance(spec);
 assert.deepEqual(new Set(perf.channels.map(c=>c.instrument)),new Set(quartet));assert.equal(perf.channels.find(c=>c.channel===5).program,81);assert.deepEqual(spec.chords,sec.pianoSka.chords);
 for(const e of perf.events){assert(e.time>=0&&e.time<=spec.seconds);if(e.type==='on')counts[e.channel]=(counts[e.channel]||0)+1;}
 for(const name of quartet){const expected=sec.pianoSka.notes.filter(n=>n[4]===name);assert.deepEqual(spec.pianoSkaQuartet[name],expected);}
 const muted=createPerformance(engine.composeSongPart(s.settings,{...part,instruments:['bass','drums','piano']}));assert(!muted.events.some(e=>e.channel===5));
 const trans=engine.composeSongPart(s.settings,{...part,transpose:2});assert.deepEqual(trans.pianoSkaQuartet.drums,spec.pianoSkaQuartet.drums);
 }assert.equal(cursor,s.settings.bars);assert(Object.keys(counts).length===7);return counts;}
test('Experiment 24: el saxo respon durant els silencis de la tornada',()=>{assert.equal(song.settings.bars,48);assert.equal(song.pianoSkaAnalysis.tested,167580);const counts=checkSong(song);assert.equal(counts[2],200);assert.equal(counts[9],593);assert.equal(counts[8],24);for (const sec of song.sections) {const notes=sec.pianoSka.notes;for(const [t,,d] of notes.filter(n=>n[4]==='sax'))assert(!notes.some(n=>n[4]==='synthLead' && n[0]<t+d && t<n[0]+n[2]));}});
test('La mescla de Piano Ska reforça el piano sense sobreescriure els controls de mescla', () => {
 const section = song.sections.find(part => part.type === 'chorus');
 const pianoMix = { low: -2, mid: 0, high: 0, volume: -5 };
 const spec = engine.composeSongPart(song.settings, {
  ...section, revision: 1, instruments: quartet, mix: { piano: pianoMix },
 });
 const performance = createPerformance(spec);
 assert.deepEqual(Object.fromEntries(performance.channels.map(track => [track.instrument, track.gainDb])),
  { piano: 9, synthLead: 1.1, bass: -2, drums: 7.4, sax: 3, trumpet: 4, trombone: 4 });
 assert.deepEqual(performance.mix.piano, pianoMix);
});
test('Experiment 22: llavor determinista i JSON',()=>{assert.deepEqual(builder.createAutoSong(engine,'pianoska',opts),song);assert.deepEqual(JSON.parse(JSON.stringify(song)),song);});
test('Experiment 22: durada de quatre minuts en menor',()=>{const s=builder.createAutoSong(engine,'pianoska',{seed:991,key:[9,'minor'],minutes:4});assert.equal(s.settings.mode,'minor');assert(s.settings.bars*240/s.settings.bpm>=225);assert(s.sections.length<=32);checkSong(s);});
test('Compatibilitat amb les partitures de piano sol',()=>{const s=piano.createLegacySong(engine,()=>0,{seed:18821,key:[7,'major'],bpm:148,minutes:1.4});const sec=s.sections[0];assert(piano.validScore(sec.pianoSka,sec.bars));const spec=engine.composeSongPart({...s.settings,pianoSkaVersion:1},{type:sec.type,bars:sec.bars,energy:sec.energy,revision:1,instruments:['piano'],pianoSka:sec.pianoSka});assert.deepEqual(createPerformance(spec).channels.map(c=>c.instrument),['piano']);});

test('Experiment 25: trets del nutty sound (dues melodies, oom-pah, uníson de saxo i escalada)',()=>{
 const intro=song.sections[0].pianoSka.notes,introPiano=intro.filter(n=>n[4]==='piano'&&n[1]>=60);
 const firstRight = introPiano.find(n => n[0] === 0);
 assert(firstRight);
 assert(intro.some(n => n[4] === 'piano' && n[0] === 0 && n[1] < 60 && (firstRight[1]-n[1]) % 12 !== 0));
 assert(intro.some(n => n[4] === 'piano' && n[0] === 1.75 && n[1] < 60));
 assert(intro.some(n=>n[4]==='sax'),'el saxo dobla el riff d\'entrada');
 const chorus=song.sections.find(s=>s.type==='chorus').pianoSka.notes;
 for(const t of [0,2])assert(chorus.some(n=>n[4]==='piano'&&n[0]===t&&n[1]<50),'oom-pah al temps '+(t+1));
 const before=song.sections[1],end=before.bars*4,top=new Map();for(const n of before.pianoSka.notes)if(n[4]==='piano'&&n[0]>=end-2&&n[2]<=.2)top.set(n[0],Math.max(top.get(n[0])??0,n[1]));const run=[...top].sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
 assert(run.length>=6&&run.every((p,i)=>!i||p>=run[i-1]),'escalada ascendent abans de la tornada');
});
test('La veu de Piano Ska pot fer servir l\'instrument de la referència fixa',()=>{
 const reference={performance:{channels:[{channel:0,bank:2,program:0,instrument:'piano',pan:64,volume:100},{channel:3,bank:0,program:65,instrument:'vocal',pan:60,volume:110,gainDb:2}],events:[{type:'on',channel:3,note:67,velocity:90,time:0}]},tracks:[]};
 const voice=piano.referenceVoice(reference);assert.deepEqual(voice,{channel:3,bank:0,program:65,instrument:'vocal',volume:110,pan:60,gainDb:2,layers:[]});
 const named={performance:{channels:[{channel:1,bank:0,program:73,instrument:'trumpet'},{channel:2,bank:2,program:66,instrument:'sax'}],events:[{type:'on',channel:1,note:70,velocity:90,time:0},{type:'on',channel:2,note:62,velocity:90,time:1}]},tracks:[{name:'Lead vocal',channel:2,notes:[]}]};
 assert.equal(piano.referenceVoice(named).program,66);
 const on=(c,n,t)=>({type:'on',channel:c,note:n,velocity:90,time:t});
 const guess={performance:{channels:[{channel:0,bank:2,program:0,instrument:'piano'},{channel:4,bank:0,program:56,instrument:'trumpet'}],events:[...Array.from({length:20},(_,i)=>[on(0,48,i),on(0,52,i),on(0,55,i)]).flat(),...Array.from({length:20},(_,i)=>on(4,67+i%5,i+.5))]}};
 assert.equal(piano.referenceVoice(guess).program,56);
 const sec=song.sections[2],spec=engine.composeSongPart(song.settings,{type:sec.type,bars:sec.bars,energy:sec.energy,revision:1,instruments:quartet,pianoSka:sec.pianoSka});
 const perf=createPerformance({...spec,pianoSkaVoice:voice}),lead=perf.channels.find(c=>c.instrument==='synthLead');
 assert.deepEqual([lead.bank,lead.program,lead.gainDb,lead.volume,lead.pan,lead.tone],[0,65,2,110,60,'vocal']);
 assert.deepEqual(perf.mix.synthLead,{low:0,mid:0,high:0,volume:0});assert.deepEqual(createPerformance(spec).mix.synthLead,song.settings.mix.synthLead);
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
 assert(!createPerformance(engine.composeSongPart(song.settings,{type:sec.type,bars:sec.bars,energy:sec.energy,revision:1,instruments:['piano','bass','drums'],pianoSka:sec.pianoSka,pianoSkaVoice:v2})).events.some(e=>e.channel===18));
 assert.equal(createPerformance(spec).channels.find(c=>c.instrument==='synthLead').program,81);
});

test('El piano pren la melodia durant un compàs de cada frase cantada', () => {
 for (const section of song.sections.filter(s => ['verse', 'chorus', 'bridge'].includes(s.type))) {
  const notes = section.pianoSka.notes;
  for (let at = 8; at < section.bars * 4; at += 16) {
   assert(notes.some(([t,p,,,instrument]) => t >= at && t < at+4 && p >= 60 && instrument === 'piano'));
   assert(notes.some(([t,p,,,instrument]) => t === at+1.75 && p < 60 && instrument === 'piano'));
   assert(!notes.some(([t,,d,,instrument]) => t < at+4 && t+d > at+1e-6 && instrument === 'synthLead'));
  }
 }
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
 const riff = riffAt(intro, 0);
 assert(riff.length >= 3);
 assert.deepEqual(riffAt(first, 16), riff);
 assert.deepEqual(riffAt(second, 16), riff);
 const openings = [first, second, third].map(section => notesOf(section, 'synthLead').filter(n => n[0] < 8));
 assert.deepEqual(openings[1].slice(0, -1), openings[0].slice(0, -1));
 assert.deepEqual(openings[2].slice(0, -1), openings[0].slice(0, -1));
 assert.equal(new Set(openings.map(notes => notes.at(-1)[1])).size, 3);
 for (const section of [first, second, third]) {
  assert(notesOf(section, 'synthLead').every(([t, , d]) => t + d <= 14));
  assert(notesOf(section, 'piano').some(([t, p]) => t >= 8 && t < 12 && p >= 60));
 }
 const hook = notesOf(chorus, 'synthLead').slice(0, 5);
 assert.equal(new Set(hook.slice(0, 4).map(n => n[1])).size, 1);
 assert.notEqual(hook[4][1], hook[0][1]);
 checkSong(generated);
});

test('La trompeta i el trombó es reparteixen les respostes a la veu', () => {
 const section = song.sections.find(s => s.type === 'verse');
 const notes = section.pianoSka.notes;
 for (const [instrument, start] of [['trumpet',14], ['trombone',30]]) {
  const reply = notes.filter(n => n[4] === instrument);
  assert.equal(reply.length, 8);
  assert(reply.every(([t,,d], i) => t === start + i * .25 && t + d <= start + 2));
  assert.equal(reply[0][0], start);
  assert(!notes.some(([t,,d,,name]) => name === 'synthLead' && t < start+2 && t+d > start+1e-6));
 }
});

test('Algunes peces tenen un passatge de 32 notes amb els dos metalls', () => {
 const song = builder.createAutoSong(engine, 'pianoska', { ...opts, seed: 88372, form: ['I', 'A', 'X', 'B', 'O'] });
 const notes = song.sections.find(s => s.type === 'solo').pianoSka.notes;
 const trumpet = notes.filter(n => n[4] === 'trumpet');
 const trombone = notes.filter(n => n[4] === 'trombone');
 assert.equal(trumpet.length, 32);
 assert.equal(trombone.length, 32);
 assert(trumpet.every(([time, pitch], i) => time === trombone[i][0] && pitch > trombone[i][1]));
});
