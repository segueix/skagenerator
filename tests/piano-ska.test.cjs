'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const engine=require('../radioambient.js'),builder=require('../song-builder.js'),piano=require('../piano-ska.js'),{createPerformance}=require('../audio/performance.cjs');
const options={seed:18821,key:[7,'major'],bpm:148,minutes:1.4,vocal:true};
const song=builder.createAutoSong(engine,'pianoska',options);
test('Piano Ska: només piano, memòria temàtica, clímax i partitures persistents',()=>{
 assert.deepEqual(song.base.instruments,['piano']);assert.equal(song.clips.length,0);assert(song.sections.every(s=>!s.lyrics));
 const a=song.sections.find(s=>s.pianoSka.label==='Tema A'),ret=song.sections.find(s=>s.pianoSka.label==='Retorn literal del tema A');
 assert.deepEqual(a.pianoSka.notes.filter(n=>n[4]==='melody'),ret.pianoSka.notes.filter(n=>n[4]==='melody'));
 assert(song.sections.filter(s=>s.pianoSka.label.startsWith('Clímax')).length>=4);
 let at=0;for(const sec of song.sections){assert.equal(sec.start,at);at+=sec.bars;assert(piano.validScore(sec.pianoSka,sec.bars));const spec=engine.composeSongPart(song.settings,{type:sec.type,bars:sec.bars,energy:sec.energy,revision:1,instruments:['piano'],pianoSka:sec.pianoSka});const perf=createPerformance(spec);assert.deepEqual(perf.channels.map(c=>c.instrument),['piano']);assert(perf.events.length>0);assert(perf.events.every(e=>e.channel===17&&e.time>=0&&e.time<=spec.seconds));}
 assert.equal(at,song.settings.bars);assert(song.pianoSkaAnalysis.tested>0);assert(song.pianoSkaAnalysis.pool>0);
});
test('Piano Ska: la llavor es reprodueix i les notes sobreviuen a JSON',()=>{assert.deepEqual(builder.createAutoSong(engine,'pianoska',options),song);assert.deepEqual(JSON.parse(JSON.stringify(song)),song);});
test('Piano Ska: tonalitat menor i durada llarga, sense instruments addicionals',()=>{const s=builder.createAutoSong(engine,'pianoska',{seed:991,key:[9,'minor'],minutes:4});assert.equal(s.settings.tonic,9);assert.equal(s.settings.mode,'minor');assert(s.settings.bars*240/s.settings.bpm>=200);assert(s.sections.length<=32);assert(s.sections.every(x=>piano.validScore(x.pianoSka,x.bars)));assert.deepEqual(s.base.instruments,['piano']);});
