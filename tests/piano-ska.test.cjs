'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const engine=require('../radioambient.js'),builder=require('../song-builder.js'),piano=require('../piano-ska.js'),{createPerformance}=require('../audio/performance.cjs');
const quartet=['piano','bass','drums','synthLead'], opts={seed:88371,key:[7,'major'],bpm:140,comp:0,bass:0,form:['I','A','B','A','C','B','O']};
const song=builder.createAutoSong(engine,'pianoska',opts);
function checkSong(s){assert.deepEqual(s.base.instruments,quartet);let cursor=0,counts={};
 for(const sec of s.sections){assert.equal(sec.start,cursor);cursor+=sec.bars;assert(piano.validScore(sec.pianoSka,sec.bars));assert.equal(sec.pianoSka.version,2);const part={type:sec.type,bars:sec.bars,energy:sec.energy,revision:1,instruments:quartet,pianoSka:sec.pianoSka};const spec=engine.composeSongPart(s.settings,part),perf=createPerformance(spec);
 assert.deepEqual(new Set(perf.channels.map(c=>c.instrument)),new Set(quartet));assert.equal(perf.channels.find(c=>c.channel===5).program,81);assert.deepEqual(spec.chords,sec.pianoSka.chords);
 for(const e of perf.events){assert(e.time>=0&&e.time<=spec.seconds);if(e.type==='on')counts[e.channel]=(counts[e.channel]||0)+1;}
 for(const name of quartet){const expected=sec.pianoSka.notes.filter(n=>n[4]===name);assert.deepEqual(spec.pianoSkaQuartet[name],expected);}
 const muted=createPerformance(engine.composeSongPart(s.settings,{...part,instruments:['bass','drums','piano']}));assert(!muted.events.some(e=>e.channel===5));
 const trans=engine.composeSongPart(s.settings,{...part,transpose:2});assert.deepEqual(trans.pianoSkaQuartet.drums,spec.pianoSkaQuartet.drums);
 }assert.equal(cursor,s.settings.bars);assert(Object.keys(counts).length===4);return counts;}
test('Experiment 22: les quatre pistes originals es conserven',()=>{assert.equal(song.settings.bars,48);assert.equal(song.pianoSkaAnalysis.tested,167580);assert.deepEqual(checkSong(song),{2:200,5:114,9:593,17:484});});
test('Experiment 22: llavor determinista i JSON',()=>{assert.deepEqual(builder.createAutoSong(engine,'pianoska',opts),song);assert.deepEqual(JSON.parse(JSON.stringify(song)),song);});
test('Experiment 22: durada de quatre minuts en menor',()=>{const s=builder.createAutoSong(engine,'pianoska',{seed:991,key:[9,'minor'],minutes:4});assert.equal(s.settings.mode,'minor');assert(s.settings.bars*240/s.settings.bpm>=225);assert(s.sections.length<=32);checkSong(s);});
test('Compatibilitat amb les partitures de piano sol',()=>{const s=piano.createLegacySong(engine,()=>0,{seed:18821,key:[7,'major'],bpm:148,minutes:1.4});const sec=s.sections[0];assert(piano.validScore(sec.pianoSka,sec.bars));const spec=engine.composeSongPart({...s.settings,pianoSkaVersion:1},{type:sec.type,bars:sec.bars,energy:sec.energy,revision:1,instruments:['piano'],pianoSka:sec.pianoSka});assert.deepEqual(createPerformance(spec).channels.map(c=>c.instrument),['piano']);});
