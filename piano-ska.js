// Piano Ska — port del prototip de Piano Ska, experiment 11, variant 3 (expressiu).
// Composició simbòlica local, sense models generatius ni material de Madness:
// se n'imiten trets d'estil (piano en octaves, oom-pah, saxo a l'uníson), no pas notes.
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SkaPianoSka=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
const pc=x=>(x%12+12)%12, mean=a=>a.reduce((s,x)=>s+x,0)/Math.max(1,a.length), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const range=(a,b)=>Array.from({length:Math.max(0,b-a+1)},(_,i)=>a+i), nearest=(a,x)=>a.reduce((b,v)=>Math.abs(v-x)<Math.abs(b-x)?v:b,a[0]??x);
const seedOf=x=>(x>>>0)||1;
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function shape(line){let ps=line.map(n=>n[2]),d=ps.slice(1).map((p,i)=>p-ps[i]);return {span:Math.max(...ps)-Math.min(...ps),steps:d.filter(x=>Math.abs(x)<=2).length/Math.max(1,d.length),leaps:d.filter(x=>Math.abs(x)>7).length};}
function native(engine,p,type,i,offset=0){
 return engine.composeSongPart({style:'ska',subgenre:'nutty',bpm:p.bpm,tonic:p.tonic,mode:p.mode,seed:seedOf(p.seed+offset+101*i+(type==='chorus'?20119:0)),riffSeed:seedOf(p.seed+offset+79*i),humanize:.35,swing:.12,harmony:3,picks:{verse:i%16,chorus:(i*3)%16}}, {type,bars:8,energy:type==='chorus'?90:78,instruments:['piano'],lineModes:{piano:['theme','lead','riff'][i%3]},revision:1,texture:'harmony'});
}
function candidates(engine,lineScore,p,type){let pool=[];for(let i=0;i<180;i++){
 const spec=native(engine,p,type,i),line=spec.lines.piano||[];
 if(line.length<14||line.length>48||line[0][0]>0||!spec.chords?.length)continue;
 const f=shape(line),q=lineScore(line,{chords:spec.chords})+2*f.steps-.55*f.leaps-.10*Math.abs(f.span-12)-.06*Math.abs(line.length-30)+.5*(pc(spec.chords[0].root)===p.tonic)+.45*(pc(spec.chords[7].root)===p.tonic);
 pool.push({spec,line,q,i});
 }return pool.sort((a,b)=>b.q-a.q);}
function hookCandidates(pool){let all=[];for(const c of pool)for(let st=0;st<=6;st+=2){
 let line=c.line.filter(n=>n[0]>=st&&n[0]<st+2).map(n=>[n[0]-st,n[1],n[2],n[3]]);
 if(line.length<4||line.length>9||line[0][0]!==0||line[0][1]>.5)continue;
 let f=shape(line),d=line.slice(1).map((n,i)=>n[2]-line[i][2]);
 let q=c.q*.12+1.4*f.steps-1.6*f.leaps-.28*Math.abs(line.length-6)-.16*Math.abs(f.span-7)+.4*Math.min(2,d.filter(x=>x===0).length)+.3*(line.at(-1)[3]>=.75);
 all.push({line,chords:c.spec.chords.slice(st,st+2),q,i:c.i,st});
 }return all.sort((a,b)=>b.q-a.q);}
const chord=(root,minor=false)=>({root,pcs:[pc(root),pc(root+(minor?3:4)),pc(root+7)]});
function baseline(engine,lineScore,p,targetBars){
 const A=candidates(engine,lineScore,p,'verse'),B=candidates(engine,lineScore,p,'chorus'),theme=A[0],hook=hookCandidates(B)[0];
 if(!theme||!hook)throw Error('Piano Ska: no hi ha candidats musicals vàlids');
 const notes=[],sections=[],harmonyBars=[],key=p.tonic,scale=(p.mode==='minor'?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]).map(x=>pc(x+key)),tonic=chord(key,p.mode==='minor'),dominant=chord(key+7);
 let cursor=0;
 const add=(pitch,t,d,v,role)=>notes.push({pitch,time:t,duration:d,velocity:Math.round(clamp(v,1,127)),role});
 function section(name,cs,line,kind,shift=0){
  sections.push({name,bar:cursor,bars:cs.length});for(let b=0;b<cs.length;b++){
   harmonyBars[cursor+b]={...cs[b],pcs:[...cs[b].pcs]};let base=(cursor+b)*4,isPeak=kind==='peak',quiet=kind==='valley',intro=kind==='intro',v=quiet?75:intro?89:isPeak?111:100;
   let ns=line.filter(n=>n[0]===b);
   for(let j=0;j<ns.length;j++){let n=ns[j];if(quiet&&j%2===1)continue;let d=Math.max(.08,Math.min(n[3]*(isPeak?.91:.79),4-n[1]-.02));add(n[2]+shift,base+n[1],d,v+((j===0||n[1]===2)?6:0),'melody');}
  }cursor+=cs.length;
 }
 const ac=theme.spec.chords,al=theme.line,slice=(line,st,len)=>line.filter(n=>n[0]>=st&&n[0]<st+len).map(n=>[n[0]-st,n[1],n[2],n[3]]);
 section('Introducció',ac.slice(0,4),slice(al,0,4),'intro');section('Tema A',ac,al,'theme');
 const variation=al.map(n=>{if(n[0]<4)return n.slice();let target=n[2]+(n[0]===7?0:(n[0]%2?2:-2));return [n[0],n[1],nearest(range(60,86).filter(x=>(n[1]%2===0?ac[n[0]].pcs:scale).includes(pc(x))),target),n[3]];});
 section('Tema A variat',ac,variation,'theme');
 let hc=hook.chords,hl=hook.line,transpose=(line,delta,cs)=>line.map(n=>[n[0],n[1],nearest(range(64,90).filter(x=>(n[1]%2===0?cs[n[0]].pcs:scale).includes(pc(x))),n[2]+delta),n[3]]);
 const peak=transpose(hl,Math.round(mean(al.map(n=>n[2]))+5-mean(hl.map(n=>n[2]))),hc),valleyCh=[ac[2],dominant],valleyLine=slice(al,2,2).map(n=>[n[0],n[1],nearest(range(58,78).filter(x=>valleyCh[n[0]].pcs.includes(pc(x))),n[2]-3),n[3]]);
 function climax(second=false){
  section(second?'Preparació II':'Preparació',[ac[6],dominant],slice(al,6,2).map(n=>[n[0],n[1],nearest(range(60,84).filter(x=>(n[0]===1?dominant:ac[6]).pcs.includes(pc(x))),n[2]),n[3]]),'theme');
  section('Clímax 1',hc,peak,'peak');section('Baixada',valleyCh,valleyLine,'valley');
  section('Clímax 2',hc,p.architecture==='ascending'?transpose(peak,3,hc):peak,'peak');
  if(p.architecture==='triple'&&!second){section('Baixada',valleyCh,valleyLine,'valley');section('Clímax 3',hc,transpose(peak,2,hc),'peak');}
  section('Resolució',[dominant,tonic],[],'valley');
 }
 climax();section('Retorn literal del tema A',ac,al,'theme');
 // El prototip feia 54 compassos (58 amb triple clímax). El control de durada
 // allarga el desenvolupament, no els clímax; cada tema A continua recognoscible.
 let extra=Math.max(0,targetBars-(cursor+16)),round=0,addedClimax=false;
 while(extra>=8&&sections.length<23){
  if(extra>=26&&round>=2&&!addedClimax){climax(true);extra-=10;addedClimax=true;continue;}
  section(round%2?'Retorn literal del tema A':'Tema A variat',ac,round%2?al:variation,'theme');extra-=8;round++;
 }
 while(extra>=2&&sections.length<24){let len=Math.min(8,extra);section('Tema A variat',ac.slice(0,len),slice(variation,0,len),'theme');extra-=len;}
 climax(true);section('Retorn i coda',ac.slice(0,4),slice(al,0,4),'theme');section('Final',[dominant,tonic],[],'valley');
 add(nearest(range(45,57).filter(x=>pc(x)===key),48),(cursor-1)*4,1.6,100,'final');for(const q of tonic.pcs)add(nearest(range(60,76).filter(x=>pc(x)===q),67),(cursor-1)*4,1.6,103,'final');
 return {notes,sections,harmonyBars,bars:cursor,profile:p,theme,hook};
}
function pair(c,prev,alternative=false){
 const r=pc(c.root),pcs=c.pcs.map(pc),third=pcs.find(x=>[3,4].includes(pc(x-r))),seventh=pcs.find(x=>[10,11].includes(pc(x-r)));
 const a=alternative&&seventh!==undefined?seventh:r,b=third??pcs.find(x=>x!==r)??r;
 let best=null,cost=Infinity;for(let l=45;l<=57;l++)for(let h=l+3;h<=63&&h<=l+10;h++){
 if(!((pc(l)===a&&pc(h)===b)||(pc(l)===b&&pc(h)===a)))continue;
 let q=(prev?Math.abs(l-prev[0])+Math.abs(h-prev[1]):Math.abs(l-50)+Math.abs(h-56))+.3*Math.abs((l+h)/2-54);if(q<cost){best=[l,h];cost=q;}
 }return best??[48+r,55+r].map(x=>x>63?x-12:x).sort((a,b)=>a-b);
}
function independentHands(piece){
 const notes=[...piece.notes],rhythm=[];let prev=null;
 const add=(pitch,b,t,d,v,role='rhythm')=>notes.push({pitch,time:b*4+t,duration:d,velocity:Math.round(clamp(v,1,127)),role});
 for(let b=0;b<piece.harmonyBars.length;b++){
 const c=piece.harmonyBars[b],sec=piece.sections.find(s=>b>=s.bar&&b<s.bar+s.bars),name=sec.name,peak=name.startsWith('Clímax'),valley=name.startsWith('Baixada')||name==='Resolució',end=b===piece.harmonyBars.length-1,relative=b-sec.bar,turnaround=(relative+1)%4===0,prepare=name.startsWith('Preparació'),base=peak?89:valley?68:prepare?81:76;
 let hits=[.5,1.5,2.5,3.5];if(end)hits=hits.filter(t=>t<2);const v=pair(c,prev,turnaround||peak);prev=v;
 for(let j=0;j<hits.length;j++){let t=hits[j],velocity=base+(t===1.5||t===3.5?5:0)+(j%2?1:-1),duration=valley?.24:.30;for(const pitch of v)add(pitch,b,t,duration,velocity+(pitch===v[1]?2:0));rhythm.push({bar:b,beat:t,pitches:v,velocity,duration});}
 if(!end&&(peak||prepare||turnaround)){const roots=range(40,52).filter(x=>pc(x)===pc(c.root));if(roots.length)add(roots[0],b,peak?2:0,.31,base-2,'bassAccent');}
 }return {...piece,notes,rhythm};
}
// Experiment 11, v.3: puntuació conjunta, memòria de motius complementaris,
// substitucions harmòniques i adaptació rítmica temporal. Sense tocar A ni el clímax.
function develop(piece,engine,lineScore){
 const w={contrast:1.6,harm:1.3,change:.3},p=piece.profile,scale=(p.mode==='minor'?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]).map(x=>pc(x+p.tonic)),notes=piece.notes.map(n=>({...n})),chords=piece.harmonyBars.map(c=>({...c,pcs:[...c.pcs]})),rhythm=piece.rhythm.map(h=>({...h,pitches:[...h.pitches]}));
 const block=(b,len=2)=>notes.filter(n=>n.role==='melody'&&n.time>=b*4-1e-5&&n.time<(b+len)*4-1e-5).map(n=>({t:n.time-b*4,p:n.pitch,d:n.duration,v:n.velocity})).sort((a,b)=>a.t-b.t);
 const ref=Array.from({length:4},(_,i)=>block(4+i*2)),target=mean(ref.flat().map(n=>n.p));
 const intervals=z=>z.slice(1).map((n,i)=>n.p-z[i].p),similarity=(x,y)=>{let a=intervals(x),b=intervals(y);return a.filter((v,i)=>v===b[i]).length/Math.max(a.length,b.length,1);};
 const pool=[];for(let i=0;i<180;i++){
  const spec=engine.composeSongPart({style:'ska',subgenre:'nutty',bpm:p.bpm,tonic:p.tonic,mode:p.mode,seed:seedOf(p.seed+95000+i*107),riffSeed:seedOf(p.seed+7000+i*83),humanize:.35,swing:.12,harmony:3,picks:{verse:i%16,chorus:(i*5)%16}},{type:i%2?'verse':'chorus',bars:8,energy:78,instruments:['piano'],lineModes:{piano:['theme','lead','riff'][i%3]},revision:1,texture:'harmony'});
  for(let j=0;j<8;j+=2){let z=(spec.lines.piano||[]).filter(n=>n[0]>=j&&n[0]<j+2).map(n=>({t:(n[0]-j)*4+n[1],p:n[2],d:n[3],v:98})).sort((a,b)=>a.t-b.t);if(z.length>=4&&z.length<=9&&z[0].t<=2&&z.at(-1).t>=4)pool.push({z,i,j});}
 }
 const near=(n,pcs)=>nearest(range(58,88).filter(x=>pcs.includes(pc(x))),n);
 const triads=scale.map((r,i)=>({root:r,pcs:[r,scale[(i+2)%7],scale[(i+4)%7]]}));
 const same=(a,b)=>pc(a.root)===pc(b.root)&&a.pcs.length===b.pcs.length&&a.pcs.every(x=>b.pcs.includes(x));
 const harmonicOptions=c=>[c,...triads.filter(t=>!same(t,c)&&t.pcs.filter(x=>c.pcs.includes(x)).length>=2)].slice(0,3);
 const patterns=[[.5,1.5,2.5,3.5],[.5,1.5,2,3.5],[0,1.5,2.5,3.5],[.5,1.5,3.5],[.5,2.5,3.25,3.5],[.5,1.5,2.5,3],[.5,1.5,2.5,3.5,3.75]];
 function voicing(c,prev,ceiling){let best=null,q=Infinity;for(let l=43;l<=56;l++)for(let h=l+3;h<=62&&h<=l+12;h++){if(h>ceiling||!c.pcs.includes(pc(l))||!c.pcs.includes(pc(h))||pc(l)===pc(h))continue;let r=pc(c.root),third=c.pcs.find(x=>[3,4].includes(pc(x-r)));let v=Math.abs(l-prev[0])+Math.abs(h-prev[1])+.8*(![pc(l),pc(h)].includes(third))+1.2*(![pc(l),pc(h)].includes(r));if(v<q){best=[l,h];q=v;}}return best??pair(c,prev);}
 let current=0,tested=0,decisions=[],mem=[],changedChords=0,adaptedBars=0;
 function fit(z,cs,original){let shift=original?0:12*Math.round((target-mean(z.map(n=>n.p)))/12);return z.map((n,i)=>{let c=cs[Math.min(1,Math.floor(n.t/4))],strong=Math.abs(n.t-Math.round(n.t))<.06&&Math.round(n.t)%2===0;let pitch=original&&cs.every((c,j)=>same(c,chords[current+j]))?n.p:near(n.p+shift,strong||i===z.length-1?c.pcs:scale);return {...n,p:pitch,d:original?n.d:Math.max(.09,Math.min(n.d*.80,(z[i+1]?.t??8)-n.t-.04,4-n.t%4-.02)),v:original?n.v:99+(strong?7:0)};});}
 const eligible=piece.sections.filter(s=>s.name==='Tema A variat'||s.name.startsWith('Preparació')||s.name==='Baixada');
 for(const section of eligible)for(let b=section.bar;b<section.bar+section.bars;b+=2){
  current=b;let base=block(b),prev=block(b-2).at(-1),next=block(b+2)[0],isValley=section.name==='Baixada',isPrep=section.name.startsWith('Preparació');
  let old=chords.slice(b,b+2),baseRh=rhythm.filter(h=>h.bar===b||h.bar===b+1),leftBefore=rhythm.filter(h=>h.bar<b).sort((a,b)=>a.bar-b.bar||a.beat-b.beat).at(-1)?.pitches??[48,55];
  function getRh(z,cs,baseOnly){let hs=[],q=0,prior=leftBefore;for(let j=0;j<2;j++){let mel=z.filter(n=>Math.floor(n.t/4)===j),options=baseOnly?[baseRh.filter(h=>h.bar===b+j).map(h=>h.beat)]:patterns,best=null;
   for(let pat of options){let local=0,ind=0;for(let t of pat){let m=mel.find(n=>Math.abs(n.t-j*4-t)<.12);if(m){local+=t%1===0?.65:.15;}else ind++;if(m&&m.d>.9)local-=.15;if(t%1===.5)local+=.12;}local-=.9*Math.max(0,2-ind);local-=.40*Math.abs(pat.length-(isValley?3:4));if(!baseOnly)local-=w.change*.23*pat.filter(t=>!baseRh.some(h=>h.bar===b+j&&Math.abs(h.beat-t)<.02)).length;let vs=voicing(cs[j],prior,Math.min(62,...mel.map(n=>n.p-3)));local-=.045*(Math.abs(vs[0]-prior[0])+Math.abs(vs[1]-prior[1]));if(!best||local>best.local)best={pat,local,vs};}
   q+=best.local;prior=best.vs;for(let t of best.pat){let simultaneous=mel.some(n=>Math.abs(n.t-j*4-t)<.12);hs.push({bar:b+j,beat:t,pitches:best.vs,velocity:(isValley?70:isPrep?81:76)+(simultaneous&&t%1===0?10:0)+(t===1.5||t===3.5?5:0),duration:isValley?.24:.30});}
  }return {hs,q};}
  function score(z,cs,r,src){if(!z.length)return -100;let ints=intervals(z),span=Math.max(...z.map(n=>n.p))-Math.min(...z.map(n=>n.p)),similarityRef=Math.max(...ref.map(a=>similarity(a,z))),cadence=cs[1].pcs.includes(pc(z.at(-1).p)),harmonic=z.reduce((s,n)=>s+(cs[Math.floor(n.t/4)].pcs.includes(pc(n.p))?1:0),0)/z.length,nChanges=cs.filter((c,j)=>!same(c,old[j])).length,nativeScore=lineScore(z.map(n=>[Math.floor(n.t/4),n.t%4,n.p,n.d]),{chords:cs}),complement=src.original?0:w.contrast*(1-Math.abs(similarityRef-.28))+(src.recall?.45:0);
   let q=.65*nativeScore+1.25*harmonic+.6*cadence+complement-.25*Math.abs(z.length-(isValley?5:6))-.13*Math.abs(span-7)-ints.filter(x=>Math.abs(x)>8).length-.16*Math.abs(z[0].p-(prev?.p??z[0].p))-.16*Math.abs(z.at(-1).p-(next?.p??z.at(-1).p))+.30*ints.filter(x=>Math.abs(x)<=2).length+w.harm*.38*nChanges-w.change*.7*nChanges+.65*r.q;if(isPrep)q+=.45*(pc(cs[1].root)===pc(p.tonic+7));return q;}
  const baseSource={z:base,original:true},baseQ=score(base,old,getRh(base,old,true),baseSource);
  const shortlist=pool.map(src=>({src,q:score(fit(src.z,old,false),old,{q:0},src)})).sort((a,b)=>b.q-a.q).slice(0,32).map(x=>x.src);
  let best=null;for(let src of [baseSource,...mem.map(src=>({...src,recall:true})),...shortlist])for(let c0 of harmonicOptions(old[0]))for(let c1 of harmonicOptions(old[1])){let cs=[c0,c1];if(isPrep&&!same(c1,old[1]))continue;let z=fit(src.z,cs,src.original),r=getRh(z,cs,false),q=score(z,cs,r,src);tested++;if(!best||q>best.q)best={z,cs,r,q,src};}
  if(!best||best.q<baseQ+.25)continue;
  for(let i=notes.length-1;i>=0;i--){let n=notes[i],bar=Math.floor(n.time/4+1e-6);if(bar>=b&&bar<b+2&&['melody','rhythm','bassAccent'].includes(n.role))notes.splice(i,1);}
  for(let i=rhythm.length-1;i>=0;i--)if(rhythm[i].bar>=b&&rhythm[i].bar<b+2)rhythm.splice(i,1);
  for(let n of best.z)notes.push({time:b*4+n.t,pitch:n.p,duration:n.d,velocity:n.v,role:'melody'});
  for(let h of best.r.hs){rhythm.push(h);for(let pitch of h.pitches)notes.push({time:h.bar*4+h.beat,pitch,duration:h.duration,velocity:h.velocity,role:'rhythm'});}
  for(let j=0;j<2;j++){if(!same(old[j],best.cs[j]))changedChords++;chords[b+j]=best.cs[j];let oldHits=baseRh.filter(h=>h.bar===b+j).map(h=>h.beat).join(','),newHits=best.r.hs.filter(h=>h.bar===b+j).map(h=>h.beat).join(',');if(oldHits!==newHits)adaptedBars++;}
  if(!best.src.original&&!best.src.recall)mem.push(best.src);
  decisions.push({bar:b+1,source:best.src.original?'base':best.src.recall?'recall':'native',delta:+(best.q-baseQ).toFixed(3)});
 }
 return {...piece,notes,rhythm,harmonyBars:chords,tested,pool:pool.length,decisions,adaptedBars,changedChords,motifs:mem.length};
}
function cleanChord(c){let pcs=c.pcs.map(pc),root=pc(c.root),base=48+root,notes=pcs.map(p=>base+pc(p-root));let third=pcs.includes(pc(root+3))?'m':'',seven=pcs.includes(pc(root+10))?'7':'';return {root:36+root,pcs,notes,symbol:c.symbol||['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'][root]+third+seven};}
function createLegacySong(engine,lineScore,options={}){
 const sg=engine.SUBGENRES.pianoska,seed=seedOf(options.seed),r=rng(seed),pick=a=>a[Math.floor(r()*a.length)],key=sg.keys.find(k=>Array.isArray(options.key)&&k[0]===options.key[0]&&k[1]===options.key[1])||pick(sg.keys);
 const bpm=clamp(Number.isInteger(options.bpm)?options.bpm:Math.round(sg.bpm[0]+r()*(sg.bpm[1]-sg.bpm[0])),sg.bpm[0],sg.bpm[1]),p={seed,bpm,tonic:key[0],mode:key[1],architecture:pick(['double','double','ascending','triple'])};
 const minutes=clamp(Number(options.minutes)||3,1.4,4),target=Math.max(54,Math.round(minutes*bpm/8)*2);
 const piece=develop(independentHands(baseline(engine,lineScore,p,target)),engine,lineScore);
 const round=x=>Math.round(x*1e6)/1e6,sectionType=n=>n==='Introducció'?'intro':n.startsWith('Clímax')?'chorus':n.startsWith('Preparació')?'prechorus':n==='Baixada'||n==='Resolució'?'bridge':n==='Final'||n==='Retorn i coda'?'outro':'verse';
 const sections=piece.sections.map((s,i)=>{let from=s.bar*4,to=(s.bar+s.bars)*4,type=sectionType(s.name),notes=piece.notes.filter(n=>n.time>=from-1e-6&&n.time<to-1e-6).sort((a,b)=>a.time-b.time||b.velocity-a.velocity).map(n=>[round(Math.max(0,n.time-from)),n.pitch,round(Math.min(n.duration,to-n.time)),n.velocity,n.role]);return {id:'ps-'+seed+'-'+i,type,start:s.bar,bars:s.bars,lyrics:'',energy:type==='chorus'?90:type==='bridge'?55:type==='intro'?70:78,pianoSka:{version:1,label:s.name,chords:piece.harmonyBars.slice(s.bar,s.bar+s.bars).map(cleanChord),notes}};});
 let names=['Saltirons','Passeig','Camins','Contratemps','Diumenge','Passos','Aires','Racons','Voltes','Espurnes'],ends=['de matinada','al carrer','de paper','de plaça','de nit','d’estiu','a la fresca','de colors','del barri','de diumenge'],title=pick(names)+' '+pick(ends),avoid=new Set((options.avoidTitles||[]).map(t=>String(t).toLowerCase()));for(let i=0;i<40&&avoid.has(title.toLowerCase());i++)title=pick(names)+' '+pick(ends);
 return {version:3,title,settings:{style:'ska',subgenre:'pianoska',bpm,tonic:p.tonic,mode:p.mode,seed,bars:piece.bars,swing:0,harmony:3,riffSeed:seed,humanize:.35,groove:{drums:0,bass:0,guitar:0},pianoSkaVersion:2},base:{instruments:['piano','bass','drums','synthLead'],revision:1,generated:true},harmony:{},sections,clips:[],edges:{opening:'band',closing:'hit',middle:'none'},pianoSkaAnalysis:{architecture:p.architecture,tested:piece.tested,pool:piece.pool,adaptedBars:piece.adaptedBars,changedChords:piece.changedChords,motifs:piece.motifs}};
}
// Experiment 22: melody-first, joint harmonic search, four independent instrumental roles.
// All times in quarter-note beats. No borrowed melody or MIDI.
const isVerse = role => ['A', 'A2', 'A3'].includes(role);
const quartetSectionBars = (role, useRecurringTheme) => {
 if (role === 'I') return useRecurringTheme ? 6 : 4;
 return ['A3', 'X', 'O'].includes(role) ? 4 : 8;
};

// Empremta independent de la tonalitat per aprendre preferències musicals.
function motifFeatures(motif) {
 const pitches = motif.map(n => n.p);
 const intervals = pitches.slice(1).map((pitch, i) => pitch - pitches[i]);
 const gaps = motif.slice(1).map((note, i) => note.t - motif[i].t);
 return [
  (pitches.length - 4) / 3,
  Math.min(1, (Math.max(...pitches) - Math.min(...pitches)) / 12),
  intervals.filter(i => i === 0).length / intervals.length,
  intervals.filter(i => Math.abs(i) > 3).length / intervals.length,
  gaps.filter(gap => gap >= 1.5).length / gaps.length,
  gaps.filter(gap => gap % 1 !== 0).length / gaps.length,
 ];
}

function validMotif(motif) {
 return Array.isArray(motif) && motif.length >= 4 && motif.length <= 7 && motif.every((n, i) =>
  n && Number.isInteger(n.p) && n.p >= 50 && n.p <= 82 && Number.isFinite(n.t) &&
  n.t >= 0 && n.t < 8 && (!i || n.t > motif[i - 1].t));
}

function melodyPreferences(tests) {
 if (tests === undefined) {
  try { tests = JSON.parse(localStorage.getItem('radiospam.melodyTests')); }
  catch { return []; }
 }
 if (!Array.isArray(tests)) return [];
 const weights = Array(6).fill(0);
 let votes = 0;
 for (const test of tests.slice(0, 60)) {
  const variants = test?.variants;
  if (!Array.isArray(variants) || variants.length !== 3 ||
      !variants.every(v => validMotif(v?.motif) && Array.isArray(test.heard) && test.heard.includes(v.label))) continue;
  const features = variants.map(v => motifFeatures(v.motif));
  for (const [vote, strength] of [[test.recall, 1], [test.vote, .5]]) {
   const winner = variants.findIndex(v => v.label === vote);
   if (winner < 0) continue;
   votes++;
   const others = features.filter((_, i) => i !== winner);
   features[winner].forEach((value, i) => {
    weights[i] += strength * (value - mean(others.map(row => row[i])));
   });
  }
 }
 return weights.map(weight => 2 * weight / (votes + 2));
}

// Presentació, repetició curta i resposta amb cadència. Es deixa lloc per al saxo.
function legacyChorusPhrase(motif, chords, final) {
 const first = motif[0].t, span = motif.at(-1).t - first;
 const notes = [];
 const shift = mean(motif.map(n => n.p)) < 58 ? 12 : 0;
 for (const [bar, offset] of [[0, 0], [1, 0], [2, final ? 3 : -2]]) {
  const chord = chords[bar];
  const tones = range(53, 81).filter(p => chord.pcs.includes(pc(p)));
  for (const [i, note] of motif.entries()) {
   const last = i === motif.length - 1;
   const beat = (note.t - first) / span * 2.85;
   const nextBeat = last ? 4 : (motif[i + 1].t - first) / span * 2.85;
   const target = note.p + shift;
   const landing = nearest(tones, target);
   const cadence = offset && last ? tones.filter(p => p !== landing && Math.sign(p - landing) === Math.sign(offset)) : [];
   const p = cadence.length ? nearest(cadence, landing + offset)
    : i === 0 || last ? landing : target;
   const d = last ? (bar === 2 ? 1 : .58) : Math.min(.38, (nextBeat - beat) * .8);
   notes.push({ t: bar * 4 + beat, p, d, v: i === 0 || last ? 96 : 86 });
  }
 }
 return notes;
}

function chorusPhrase(motif, chords, final) {
 const shift = mean(motif.map(n => n.p)) < 58 ? 12 : 0;
 return [0, 8].flatMap(start => motif.map((note, i) => {
  const t = start + note.t;
  const last = i === motif.length - 1;
  const tones = range(53, 84).filter(p => chords[Math.floor(t / 4)].pcs.includes(pc(p)));
  const target = note.p + shift;
  const end = last && start === 8;
  const p = i === 0 || last ? nearest(tones, target + (end ? (final ? 3 : -2) : 0)) : target;
  return { t, p, d: note.d, v: i === 0 || last ? 96 : note.v };
 }));
}

function leftHandReply(phrase, chords) {
 const notes = [];
 let previous = 50;
 for (const [i, note] of phrase.entries()) {
  const gap = (phrase[i + 1]?.t ?? 16) - (note.t + note.d);
  if (gap < .24) continue;
  const t = note.t + note.d + .07;
  const pcs = chords[Math.floor(t / 4)].pcs;
  const tones = range(43, 58).filter(p => pcs.includes(pc(p)) && pc(p) !== pc(note.p));
  const direction = Math.sign(note.p - (phrase[i - 1]?.p ?? note.p));
  const p = nearest(tones, previous - direction * 3);
  notes.push({ t, p, d: Math.min(.48, gap - .12), v: 77 });
  previous = p;
 }
 return notes;
}

const roundScore = x => Math.round(x * 1e6) / 1e6;

function applyMelodyVariant(song, motif) {
 if (!validMotif(motif) || song.settings.subgenre !== 'pianoska') return song;
 return {
  ...song,
  sections: song.sections.map(section => {
   if (section.type !== 'chorus' || section.pianoSka?.version !== 2 || section.bars % 4) return section;
   const score = section.pianoSka;
   const band = song.settings.pianoSkaVersion === 7;
   const melodyTrack = !band && song.settings.pianoSkaVersion >= 4 ? 'pianoLead' : 'synthLead';
   const responsive = song.settings.pianoSkaVersion >= 5;
   if (responsive && !motif.every(n => Number.isFinite(n.d) && n.d > 0 && n.t + n.d <= 8 && Number.isInteger(n.v) && n.v >= 1 && n.v <= 127)) return section;
   const notes = score.notes.filter(n => n[4] !== melodyTrack && !(responsive && !band && n[4] === 'piano' && n[1] < 60));
   for (let bar = 0; bar < section.bars; bar += 4) {
    const chords = score.chords.slice(bar, bar + 4);
    const phrase = (responsive ? chorusPhrase : legacyChorusPhrase)(motif, chords, bar > 0);
    if (responsive && !band) for (const n of leftHandReply(phrase, chords)) {
     notes.push([roundScore(bar * 4 + n.t), n.p, roundScore(n.d), n.v, 'piano']);
    }
    for (const n of phrase) {
     notes.push([roundScore(bar * 4 + n.t), n.p, roundScore(n.d), n.v, melodyTrack]);
    }
   }
   notes.sort((a, b) => a[0] - b[0] || b[3] - a[3]);
   return { ...section, pianoSka: { ...score, notes } };
  }),
 };
}

const composeQuartet = (() => {
const pc=x=>(x%12+12)%12, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function rng(s){return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i), mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length);
const near=(p,ns)=>ns.reduce((a,b)=>Math.abs(a-p)<=Math.abs(b-p)?a:b);
const rhythmCells=[
 [0,.5,1.5,2.5,4,5,6.5],[.5,1,2,3.5,4.5,5,6],[0,1.5,3,4,4.5,6],[1,1.5,2,3.5,5,5.5,6.5],
 [0,.75,1.5,3,4.5,6],[.5,2,2.5,3,4.5,5.5,7],[0,1,2.5,3.5,4,6],[0,2,3,4.5,5,5.5,6.5],
 [0,.5,1,2,4,5.5,6.5],[.5,1.5,3,4,5,6.5],[0,1.5,2,4.5,5.5,6],[1,2,2.5,4,4.5,6.5],
 [0,1,1.5,3,4.5,5,6],[.5,1,2.5,4,5.5,6.5],[0,2,2.5,3.5,4.5,6],[0,.5,2,3,4,5,6.5]];
const contours=[[0,1,2,1,-1,0,1],[0,0,2,1,0,-1,0],[0,2,1,-1,0,2,1],[0,-1,-2,0,1,0,-1],[0,3,2,1,0,1,0],[0,1,0,2,3,1,0],[0,-2,-1,1,0,-1,-2],[0,2,3,1,2,0,1],[0,0,-1,2,1,-1,0],[0,-1,1,2,0,-2,-1]];
const forms=[['I','A','B','A','C','B','O'],['I','A','A2','B','X','A','B','O'],['I','A','B','X','C','A','B','O'],['I','B','A','C','A','B','O'],['I','A','C','B','A2','B','O']];
const compCells=[
 [[.5,'C'],[1.5,'C'],[2.5,'C'],[3.5,'C']], [[.5,'C'],[1.5,'C'],[3.5,'C']], [[.5,'C'],[1.5,'C'],[2.5,'C'],[3.25,'R'],[3.5,'C']],
 [[.5,'C'],[1.5,'C'],[2,'L'],[2.5,'C'],[3.5,'C']], [[.5,'C'],[2.5,'C'],[3.5,'C']], [[.5,'C'],[1.5,'C'],[2.75,'C'],[3.5,'C']],
 [[0,'L'],[.5,'C'],[1.5,'C'],[2.5,'C'],[3.5,'C']], [[.5,'C'],[1.5,'C'],[2.5,'C'],[3,'R'],[3.5,'C']], [[.5,'C'],[1.5,'C'],[2.5,'C']],
 [[.5,'C'],[1.5,'C'],[2.5,'C'],[3.5,'C'],[3.75,'R']], [[.5,'C'],[1.5,'C'],[2.25,'R'],[3.5,'C']], [[.5,'C'],[2,'R'],[2.5,'C'],[3.5,'C']]];
function composeQuartet(engine,options={},history=[]){
 const seed=options.seed>>>0||1,r=rng(seed),pick=a=>a[Math.floor(r()*a.length)],tonic=options.tonic??7,mode=options.mode||'major',bpm=options.bpm||140;
 const scale=(mode==='minor'?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]).map(x=>pc(x+tonic)), tones=range(50,82).filter(p=>scale.includes(pc(p)));
 const diat=scale.map((root,i)=>({degree:i,root,pcs:[root,scale[(i+2)%7],scale[(i+4)%7]],symbol:['I','II','III','IV','V','VI','VII'][i]}));
 const dom={degree:4,root:pc(tonic+7),pcs:[pc(tonic+7),pc(tonic+11),pc(tonic+2)],symbol:'V'};
 diat[4]=dom;const palette=diat.slice(0,6);if(mode==='major')palette.push({degree:8,root:pc(tonic+2),pcs:[pc(tonic+2),pc(tonic+6),pc(tonic+9)],symbol:'V/V'});
 let tested=0; const sig=line=>line.map((n,i)=>`${i?n.p-line[i-1].p:0}:${Math.round((i?n.t-line[i-1].t:n.t)*4)}`).join(',');
 const rhythmSig=line=>line.map(n=>Math.round(n.t*4)).join(',');
 const harmonicFit=(line,c,b)=>line.filter(n=>Math.floor(n.t/4)===b).reduce((s,n,i,ls)=>{let hit=c.pcs.includes(pc(n.p)),strong=n.t%2===0,weight=(strong?1.5:.65)+n.d*.32;return s+(hit?weight:-(strong?1.25:.25)*weight)+(i===ls.length-1&&n.d>=.8&&hit?.55:0);},0);
 function harmonize(line,bars,kind){let dp=palette.map(c=>({q:harmonicFit(line,c,0)+(c.degree===0?.8:0),cs:[c]}));
  for(let b=1;b<bars;b++){let end=b===bars-1;dp=palette.map(c=>{let best=null;for(let prev of dp){let p=prev.cs.at(-1),q=prev.q+harmonicFit(line,c,b);let d=(c.degree-p.degree+7)%7;
   q+=(p.degree===4&&c.degree===0?1.25:p.degree===8&&c.degree===4?1.3:[3,4].includes(d)?.45:0);if(p.degree===c.degree)q-=.26;if(p.degree===8&&c.degree!==4)q-=1.5;
   if(end)q+=kind==='A'?(c.degree===4?.85:0):c.degree===0?1.4:c.degree===4?.25:0;
   if(b===bars-2&&kind!=='A'&&c.degree===4)q+=.45;
   if(!best||q>best.q)best={q,cs:[...prev.cs,c]};tested++;}return best;});}return dp.sort((a,b)=>b.q-a.q)[0];}
 function candidate(kind,model=null){const isHook=kind==='B',rh=pick(rhythmCells),shape=pick(contours),center=(isHook?69:63)+(options.register||0),start=near(center+(r()-.5)*8,tones),ix=tones.indexOf(start),first=[];
  for(let i=0;i<rh.length;i++){let p=tones[clamp(ix+shape[i%shape.length]+(r()<.21?pick([-1,1]):0),0,tones.length-1)];let gap=(rh[i+1]??8)-rh[i];let d=Math.min(gap-.045,i===rh.length-1?Math.min(1.45,gap-.35):gap*(isHook?.88:.75));first.push({t:rh[i],p,d:Math.max(.15,d),v:84+(rh[i]%1===0?8:0)});}
  let ans=first.map((n,i)=>{let t=n.t+8+(i===0&&r()<.25?Math.min(.5,(first[1].t-n.t)*.45):0),p=tones[clamp(tones.indexOf(n.p)+(i===first.length-1?pick([-2,-1,0,1]):i>=first.length-3?pick([-1,0,1]):0),0,tones.length-1)];return {...n,t,p};});
  if(r()<.4&&ans.length>5)ans.splice(ans.length-2,1);
  ans.sort((a,b)=>a.t-b.t);for(let i=0;i<ans.length;i++)ans[i].d=Math.min(ans[i].d,(ans[i+1]?.t??16)-ans[i].t-.04);
  let line=[...first,...ans],h=harmonize(line,4,kind),pitches=line.map(n=>n.p),intervals=pitches.slice(1).map((p,i)=>p-pitches[i]),span=Math.max(...pitches)-Math.min(...pitches);
  let q=h.q/line.length*2.7-0.18*Math.abs(span-(isHook?8:7));q+=.45*(new Set(first.map(n=>n.p)).size>=3);
  const answerStarts = ans[0].t - (first.at(-1).t + first.at(-1).d);
  q += .75 * Number(answerStarts >= 1);
  q += .55 * Number(first.some((n, i) => i && n.p === first[i - 1].p &&
   Math.abs(n.t - first[i - 1].t - 1) > .2));
  q-=intervals.filter(d=>Math.abs(d)>7).length*1.1;q-=intervals.slice(1).filter((d,i)=>d!==0&&d===intervals[i]).length*.5;
  q+=.45*Number(first.at(-1).d>.65)+.5*Number(ans.at(-1).d>.8);q+=.6*Number(first[0].p!==ans.at(-1).p);
  if(model){q-=rhythmSig(first)===rhythmSig(model.line.slice(0,model.firstCount))?3:0;q+=Math.min(1.5,Math.abs(mean(pitches)-mean(model.line.map(n=>n.p)))*.16);}
  if(history.some(h=>h.rh===rh.join(',')))q-=3.5;if(history.some(h=>h.sig===sig(first)))q-=9;const direction=first.slice(1).map((n,i)=>Math.sign(n.p-first[i].p));for(const old of history){if(!old.sig)continue;let d=old.sig.split(',').slice(1).map(z=>Math.sign(+z.split(':')[0]));if(d.length===direction.length&&d.every((v,i)=>v===direction[i]))q-=1.3;}
  return {line,cs:h.cs,q,firstCount:first.length,rh:rh.join(','),sig:sig(first)};
 }
 function shortlist(kind, model) {
  const candidates = Array.from({ length: 380 }, () => candidate(kind, model));
  candidates.sort((a, b) => b.q - a.q);
  const rhythms = new Set();
  return candidates.filter(item => {
   if (rhythms.has(item.rh)) return false;
   rhythms.add(item.rh);
   return true;
  }).slice(0, 5);
 }
 const finalists = shortlist('A').map(candidate => {
  const motif = candidate.line.slice(0, candidate.firstCount);
  const response = candidate.line.slice(candidate.firstCount);
  const features = motifFeatures(motif);
  const retained = motif.filter(n => response.some(m => m.p === n.p && Math.abs(m.t - n.t - 8) < .51)).length / motif.length;
  const contrast = response.at(-1).p !== motif.at(-1).p ? .55 : 0;
  const personal = features.reduce((sum, value, i) => sum + value * (options.preference?.[i] ?? 0), 0);
  return { ...candidate, motif, recallScore: candidate.q + retained * 1.4 + contrast -
   features[1] * .6 - features[3] * .45 + personal };
 }).sort((a, b) => b.recallScore - a.recallScore);
 const A = finalists[0];
 const B = shortlist('B', A)[0];
 B.cs = harmonize(chorusPhrase(A.motif, B.cs, false), 4, 'B').cs;
 const C = shortlist('C', B)[0];
 const theme = { A, B, C };
 const form=options.form||pick(forms),sections=[],chords=[],lead=[],piano=[],bass=[],drums=[];let cursor=0;
 function section(role,material,bars=4){let start=cursor,cs=Array.from({length:bars},(_,i)=>material.cs[i%material.cs.length]);if(role==='O')cs[bars-1]=diat[0];chords.push(...cs);sections.push({role,start,bars});
  if (!['I', 'X', 'O'].includes(role)) {
   const repeats = options.useRecurringTheme && isVerse(role) ? 1 : bars / 4;
   const variesOpening = options.useRecurringTheme && ['A2', 'A3'].includes(role);
   for (let repeat = 0; repeat < repeats; repeat++) {
    for (const [index, note] of material.line.entries()) {
     const t = note.t + repeat * 16;
     let { p, d } = note;
     if (t >= bars * 4) continue;
     if (variesOpening && index === material.firstCount - 1) {
      const chord = cs[Math.floor(t / 4)];
      const direction = role === 'A2' ? 1 : -1;
      const choices = tones.filter(pitch => chord.pcs.includes(pc(pitch)) && (pitch - p) * direction > 0);
      if (choices.length) p = near(p + 4 * direction, choices);
      if (role === 'A3') d = Math.min(d, .7);
     }
     if ((role === 'A2' || role === 'A3' || repeat === 1) && note.t >= 8 && note.t < 13) {
      const chord = cs[Math.floor(t / 4)];
      const shift = role === 'A3' ? -4 : Math.floor(note.t) % 2 === 0 ? 2 : -2;
      p = near(p + shift, tones.filter(pitch => chord.pcs.includes(pc(pitch))));
     }
     lead.push({ t: start * 4 + t, p, d, v: note.v + (role === 'B' ? 8 : 0), role: 'lead' });
    }
   }
  }
  cursor+=bars;
 }
 for(let role of form){let material=role==='B'?B:role==='C'?C:A;section(role,material,quartetSectionBars(role,options.useRecurringTheme));}
 const chAt=t=>chords[Math.min(chords.length-1,Math.floor(t/4))],isLead=t=>lead.some(n=>n.t<=t+.03&&n.t+n.d>t-.03);
 let lastVoicing=[52,57,62],lastBass=40;const primary=options.comp??Math.floor(r()*compCells.length),secondary=(primary+3+Math.floor(r()*7))%compCells.length,third=(secondary+5)%compCells.length;
 const add=(arr,t,p,d,v,role)=>arr.push({t,p,d:Math.max(.04,d),v:clamp(Math.round(v),1,127),role});
 function voicing(c,full){let best=null;const low=range(48,57).filter(p=>c.pcs.includes(pc(p))),upper=range(52,67).filter(p=>c.pcs.includes(pc(p)));for(let a of low)for(let b of upper)for(let d of upper){if(b<a+3||d<b+3||d-a>13||new Set([pc(a),pc(b),pc(d)]).size!==3)continue;let v=[a,b,d],q=v.reduce((s,p,i)=>s+Math.abs(p-lastVoicing[i]),0)+Math.abs(mean(v)-57)*.25;if(!best||q<best.q)best={v,q};}let v=best?.v||[near(51,low),near(58,upper),near(64,upper)];lastVoicing=v;return full?v:v.slice(1);}
 const bassPatterns=[[[0,0],[1,2],[2,1],[3,3]],[[0,0],[.75,0],[1.5,1],[2.5,2],[3.5,3]],[[0,0],[1,1],[2.5,2],[3.5,3]],[[0,0],[1.5,2],[2,1],[3,3]],[[0,0],[1,1],[2,2],[2.75,1],[3.5,3]]];
 for(let s of sections){let material=s.role==='B'?B:s.role==='C'?C:A;let energy=s.role==='B'?88:s.role==='X'?53:s.role==='I'?64:72;
  for(let j=0;j<s.bars;j++){let b=s.start+j,c=chords[b],next=chords[Math.min(chords.length-1,b+1)],end=b===chords.length-1,peak=s.role==='B';let pattern=compCells[s.role==='X'?secondary:peak?third:j%4===3?secondary:primary];
   if(end){for(let p of voicing(c,true))add(piano,b*4,p,2.8,94,'final');}else{
    const v=voicing(c,peak||j%4===0||!isLead(b*4+1));for(let [t,k] of pattern){if(k==='C'){let d=peak?.25:s.role==='X'?.4:.29;for(let p of v)add(piano,b*4+t,p,d,peak?80:72+(t===1.5?5:0),'skank');}else if(k==='L'&&!isLead(b*4+t)){add(piano,b*4+t,v[0],.22,66,'accent');}else if(k==='R'&&!isLead(b*4+t)){let p=near(72,range(67,77).filter(n=>c.pcs.includes(pc(n))));add(piano,b*4+t,p,.23,77,'reply');}}
    if(s.role==='I'||s.role==='X'){let line=material.line.filter(n=>Math.floor(n.t/4)===j%4);for(let n of line){let p=near(n.p,range(63,84).filter(p=>c.pcs.includes(pc(p))||scale.includes(pc(p))));add(piano,b*4+n.t%4,p,Math.min(n.d,.85),86,'pianoTheme');}}
    else if(j%2===1&&!isLead(b*4+3.0)&&!isLead(b*4+3.5)){let opts=range(67,76).filter(p=>c.pcs.includes(pc(p))),p=near(71,opts);add(piano,b*4+3,p,.22,78,'reply');add(piano,b*4+3.5,near(p-3,opts),.28,74,'reply');}
   }
   const roots=range(36,48).filter(p=>pc(p)===c.root),root=near(lastBass,roots),thirdP=near(root+3.5,range(root+1,root+9).filter(p=>pc(p)===c.pcs[1])),fifth=near(root+7,range(root+1,root+11).filter(p=>pc(p)===c.pcs[2])),nextR=near(root,range(36,48).filter(p=>pc(p)===next.root));
   const patternB=end?[[0,0]]:bassPatterns[(options.bass??(seed%5))+(j%4===3?1:0)>=5?0:(options.bass??(seed%5))+(j%4===3?1:0)];
   let pitches=[root,thirdP,fifth,nextR+(nextR>root?-1:1)];if(nextR===root)pitches[3]=fifth;
   for(let i=0;i<patternB.length;i++){let [t,k]=patternB[i],p=pitches[k];while(p>53)p-=12;add(bass,b*4+t,p,end?2.8:Math.min(.83,(patternB[i+1]?.[0]??4)-t-.04),t===0?100:87,'bass');lastBass=p;}
  }
  let type=s.role==='I'?'intro':s.role==='O'?'outro':s.role==='B'?'chorus':s.role==='X'?'bridge':'verse';
  let native=engine.composeSongPart({style:'ska',subgenre:'nutty',seed,bpm,tonic,mode,groove:{drums:0,bass:0,guitar:0}}, {type,bars:s.bars,energy,revision:1,instruments:['drums'],fill:s.start,next:s.role==='O'?'end':sections[sections.indexOf(s)+1]?.role==='B'?'chorus':'verse',...(s.role==='O'?{closing:'hit'}:{})});
  for(let [b,t,p,v] of native.drumLine)add(drums,(s.start+b)*4+t,p,p===49?.42:.09,v*.78,'drums');
 }
 return {seed,bpm,tonic,mode,bars:cursor,seconds:cursor*240/bpm,sections,chords,lead,piano,bass,drums,tested,theme,motifs:finalists.map(item => item.motif),signature:{rh:A.rh,sig:A.sig},comp:[primary,secondary,third]};
}
return composeQuartet;
})();


// Cada cançó té un motiu de dos compassos que es pot harmonitzar de nou.
function pianoMotif(piece) {
 const patterns = [
  [[0, 1, 2, 3], [0, 2/3, 5/3, 11/3], [0, 2, 1, 3]],
  [[0, 1, 2, 3.5], [0, 2/3, 7/3, 3], [0, 1, 2, 3]],
  [[0, 1.5, 2, 3], [0, 2/3, 5/3, 11/3], [0, 1, 0, 2]],
  [[0, 1, 2.5, 3], [0, 2/3, 7/3, 11/3], [0, 2, 3, 1]],
 ];
 const [right, left, degrees] = patterns[(piece.seed + piece.comp[0]) % patterns.length];
 const theme = piece.theme.A.line;
 const top = theme.slice(0, 4).map(n => n.p + (n.p < 69 ? 12 : 0));
 const scale = (piece.mode === 'minor' ? [0,2,3,5,7,8,10] : [0,2,4,5,7,9,11]).map(x => pc(x + piece.tonic));
 const passing = range(45, 59).filter(p => scale.includes(pc(p)));

 return (bar, second, quiet = false) => {
  const chord = piece.chords[bar];
  const next = piece.chords[bar + 1] ?? chord;
  const upper = range(65, 87).filter(p => chord.pcs.includes(pc(p)));
  const lower = range(44, 58).filter(p => chord.pcs.includes(pc(p)));
  const root = nearest(lower.filter(p => pc(p) === chord.root), 52);
  const target = nearest(range(44, 58).filter(p => pc(p) === next.root), root);
  for (const [i, beat] of right.entries()) {
   const pitch = nearest(upper, top[i] + (second && i === right.length - 1 ? -4 : 0));
   const inner = upper.findLast(p => p <= pitch - 3);
   const v = (quiet ? 73 : 91) - (i % 2) * 7;
   const d = i === right.length - 1 && second ? .35 : .24;
   piece.piano.push({ t: bar * 4 + beat, p: pitch, d, v, role: 'motif' });
   if (inner !== undefined) piece.piano.push({ t: bar * 4 + beat, p: inner, d, v: v - 10, role: 'motif' });
  }
  for (const [i, beat] of left.entries()) {
   const pitch = i === 0 ? root : i === left.length - 1
    ? nearest(passing.filter(p => p !== target), target + (second ? -2 : 2))
    : nearest(lower, root + degrees[i] * (second ? -2 : 2));
   piece.piano.push({ t: bar * 4 + beat, p: pitch, d: .25, v: (quiet ? 66 : 83) - i * 2, role: 'motif' });
  }
 };
}

function arrangePianoSka(piece, useRecurringTheme) {
 const playMotif = pianoMotif(piece);
 const chordTone = (chord, target) => nearest(range(48, 83).filter(p => chord.pcs.includes(pc(p))), target);
 piece.sax = [];
 piece.trumpet = [];
 piece.trombone = [];
 for (const section of piece.sections) {
  const start = section.start * 4;
  const end = start + section.bars * 4;
  const add = (track, t, p, d, v) => track.push({ t: start + t, p, d, v });
  const verse = isVerse(section.role);
  if (section.role === 'I' || (verse && useRecurringTheme && section.bars > 4)) {
   const opening = section.role === 'I';
   const from = opening ? start : start + 16;
   piece.piano = piece.piano.filter(n => n.t < from || n.t >= end);
   const first = opening ? 1 : 4;
   if (opening) {
    for (let bar = first; bar < section.bars; bar++) {
     piece.chords[section.start + bar] = piece.theme.A.cs[(bar - first) % 4];
    }
   }
   for (let bar = first; bar < section.bars; bar++) playMotif(section.start + bar, (bar - first) % 2 === 1);
  }
  if (section.role === 'B') {
   piece.piano = piece.piano.filter(n => n.t < start || n.t >= start + 8 || n.role === 'final');

  }
  if (verse || section.role === 'B') {
   const sungBars = useRecurringTheme && verse ? 4 : section.bars;
   for (let bar = 0; bar < sungBars; bar += 4) {
    const at = bar * 4, answer = at + 14;
    const phraseStart = start + at;
    const original = piece.lead.filter(n => n.t >= phraseStart && n.t < phraseStart + 16);
    if (section.role === 'B') {
     piece.lead = piece.lead.filter(n => n.t < phraseStart || n.t >= phraseStart + 16);
     const chords = piece.chords.slice(section.start + bar, section.start + bar + 4);
     for (const n of chorusPhrase(piece.theme.A.motif, chords, bar > 0)) {
      add(piece.lead, at + n.t, n.p, n.d, n.v);
     }
     continue;
    }
    const phraseEnd = section.role === 'A3' ? 12 : 14;
    const gap = phraseStart + phraseEnd;
    piece.lead = piece.lead.filter(n => n.t < gap || n.t >= phraseStart + 16);
    for (const n of piece.lead) if (n.t < gap && n.t + n.d > gap) n.d = gap - n.t;
    if (section.role !== 'A3') {
     piece.piano = piece.piano.filter(n => n.t < gap || n.t >= phraseStart + 16 || n.p < 60);
     // La veu deixa dues pulsacions als metalls després de la resposta del piano.
     const last = piece.chords[section.start + bar + 3];
     const isTrumpet = (bar % 8 === 0) !== (useRecurringTheme && section.role === 'A2');
     const brass = isTrumpet ? piece.trumpet : piece.trombone;
     const pitch = chordTone(last, original.at(-1).p + (isTrumpet ? 0 : -12));
     const lower = chordTone(last, pitch - 5);
     const upper = chordTone(last, pitch + 5);
     const step = piece.mode === 'minor' ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
     const neighbor = (from, direction) => {
      const next = from + direction;
      return step.includes(pc(next - piece.tonic)) ? next : from + 2 * direction;
     };
     const pitches = isTrumpet
      ? [pitch, neighbor(pitch, 1), upper, pitch, lower, neighbor(lower, 1), pitch, lower]
      : [pitch, neighbor(pitch, -1), lower, neighbor(lower, -1), lower, neighbor(lower, 1), pitch, lower];
     pitches.forEach((note, i) => {
      add(brass, answer + i * .25, note, isTrumpet ? .19 : .24, i % 4 === 0 ? 93 : 86);
     });
    }
   }
  }
 }
}

// La tornada canvia el pes de la mà esquerra. El saxo reforça el pont.
function reinforceChorusAndBridge(piece) {
 const scale = (piece.mode === 'minor' ? [0,2,3,5,7,8,10] : [0,2,4,5,7,9,11]).map(x => pc(x + piece.tonic));
 const leadAt = (from, to) => piece.lead.some(n => n.t < to && n.t + n.d > from);
 const add = (track, t, p, d, v, role) => track.push({ t, p, d, v: Math.round(clamp(v, 1, 127)), ...(role ? { role } : {}) });
 for (const [k, s] of piece.sections.entries()) {
  const start = s.start * 4, end = start + s.bars * 4, next = piece.sections[k + 1];
  const inside = n => n.t >= start - 1e-6 && n.t < end - 1e-6;
  // Tornada: la mà esquerra fa l'«oom-pah» (fonamental i quinta en octaves als temps 1 i 3) sota l'skank.
  if (s.role === 'B') {
   piece.piano = piece.piano.filter(n => !inside(n) || n.role !== 'accent');
   for (let bar = 2; bar < s.bars; bar++) {
    const b = s.start + bar, c = piece.chords[b], last = b === piece.chords.length - 1;
    if (last) continue;
    const root = nearest(range(38, 49).filter(x => pc(x) === pc(c.root)), 43), fifth = nearest(range(root + 5, root + 8).filter(x => c.pcs.includes(pc(x))), root + 7);
    for (const [t, low] of [[0, root], [2, bar % 2 ? fifth : root]]) { add(piece.piano, b * 4 + t, low, .42, 84, 'stomp'); add(piece.piano, b * 4 + t, low + 12, .42, 78, 'stomp'); }
   }
  }
  // Pont instrumental: el saxo toca el tema A a l'uníson amb el piano, una octava més avall.
  if (s.role === 'X') {
   for (const n of piece.piano.filter(n => inside(n) && n.role === 'pianoTheme')) if (!leadAt(n.t, n.t + n.d)) add(piece.sax, n.t, n.p - 12 >= 52 ? n.p - 12 : n.p, n.d, 82);
  }
  // Escalada de piano en semicorxeres als dos últims temps abans de cada tornada.
  if (next?.role === 'B' && s.role !== 'I') {
   const from = end - 2, target = piece.lead.filter(n => n.t >= end - 1e-6).sort((a, b) => a.t - b.t)[0]?.p ?? 72;
   if (!leadAt(from, end) && !piece.sax.some(n => n.t < end && n.t + n.d > from)) {
    piece.piano = piece.piano.filter(n => !(n.t >= from - 1e-6 && n.t < end && n.p >= 60));
    const tones = range(55, 90).filter(x => scale.includes(pc(x)) && x < target), top = tones.length - 1;
    for (let i = 0; i < 8; i++) {
     const p = tones[Math.max(0, top - 7 + i)];
     add(piece.piano, from + i * .25, p, .2, 74 + i * 3, 'run');
     if (i % 2 === 0) add(piece.piano, from + i * .25, p - 12, .2, 66 + i * 3, 'run');
    }
   }
  }
 }
}

// Varia el registre del final o dobla la nota a l’octava.
function varyPianoEndings(piece, comparison) {
 const sung = piece.sections.filter(section => isVerse(section.role) || section.role === 'C' || (!comparison && section.role === 'B'));
 for (const [index, section] of sung.entries()) {
  for (let bar = 0; bar < section.bars; bar += 4) {
   const start = (section.start + bar) * 4;
   const phrase = piece.lead.filter(note => note.t >= start && note.t < start + 16).sort((a, b) => a.t - b.t);
   const mode = (piece.seed + index + bar / 4) % 3;
   if (mode === 0 || phrase.length < 4) continue;
   const answer = mode === 1 ? phrase.slice(-2) : phrase.slice(-1);
   const from = answer[0].t;
   const to = answer.at(-1).t + answer.at(-1).d;
   piece.piano = piece.piano.filter(n => n.t < from || n.t >= to || n.p < 60 || n.role === 'motif');
   for (const note of answer) {
    piece.piano.push({ ...note, p: mode === 2 || note.p < 65 ? note.p + 12 : note.p,
     v: mode === 1 ? 93 : 79, role: 'melodicAnswer' });
   }
   if (mode === 1) piece.lead = piece.lead.filter(note => !answer.includes(note));
  }
 }
}

function stageBandEntries(piece, useRecurringTheme) {
 const sung = piece.sections.filter(section => isVerse(section.role) || ['B', 'C'].includes(section.role));
 const first = sung[0] ?? piece.sections[1];
 const bassEntry = first.start * 4 + 8;
 piece.bass = piece.bass.filter(n => n.t >= bassEntry);

 const secondVerse = sung.filter(section => isVerse(section.role) && section.bars > 4)[1];
 const chorus = sung.find(section => section.role === 'B');
 const bridge = piece.sections.find(section => section.role === 'X' && section.start > first.start);
 const entry = (useRecurringTheme && secondVerse)
  || (bridge && chorus && bridge.start < chorus.start ? first : chorus)
  || first;
 const firstBar = entry.start + Math.min(4, entry.bars - 1);
 const endBar = Math.min(firstBar + 3, entry.start + entry.bars);
 const windEnd = endBar * 4;
 const voices = [
  { track: 'trombone', low: 48, high: 59, center: 54 },
  { track: 'trumpet', low: 60, high: 71, center: 65 },
  { track: 'sax', low: 72, high: 83, center: 75 },
 ];
 for (const voice of voices) {
  piece[voice.track] = piece[voice.track].filter(n => n.t >= windEnd);
 }
 let previousPitches = voices.map(voice => voice.center);
 const held = [];
 for (let bar = firstBar; bar < endBar; bar++) {
  const chord = piece.chords[bar];
  const used = new Set();
  previousPitches = voices.map((voice, i) => {
   const choices = range(voice.low, voice.high).filter(p => chord.pcs.includes(pc(p)) && !used.has(pc(p)));
   const pitch = nearest(choices, Math.max(previousPitches[i], i ? held[i - 1].p + 3 : voice.low));
   used.add(pc(pitch));
   if (held[i]?.p === pitch) {
    held[i].d += 4;
   } else {
    held[i] = { t: bar * 4, p: pitch, d: 3.8, v: bar === firstBar ? 80 : 74, role: 'heldChord' };
    piece[voice.track].push(held[i]);
   }
   return pitch;
  });
 }
}

// Un passatge de quatre compassos amb dues veus en harmonia al piano.
function addPianoDuet(piece) {
 if (piece.seed % 3 !== 1) return;
 const windEnd = Math.max(...[piece.sax, piece.trumpet, piece.trombone].flat()
  .filter(n => n.role === 'heldChord').map(n => n.t + n.d));
 const afterEntrance = s => s.start * 4 >= windEnd;
 const section = piece.sections.find(s => s.role === 'X' && afterEntrance(s))
  ?? piece.sections.find(s => s.role === 'C' && afterEntrance(s));
 if (!section) return;
 const start = section.start * 4;
 const end = start + 16;
 const outside = n => n.t >= end || n.t + n.d <= start;
 piece.lead = piece.lead.filter(outside);
 piece.sax = piece.sax.filter(outside);
 piece.piano = piece.piano.filter(n => outside(n) || n.role === 'skank');
 const contours = [[0, 2, 4, 5, 7, 5, 4, 2], [0, -2, -3, 0, 4, 2, 0, -2]];
 let previous = 70;
 for (let bar = 0; bar < 4; bar++) {
  const chord = piece.chords[section.start + bar];
  const high = range(65, 82).filter(p => chord.pcs.includes(pc(p)));
  const low = range(48, 67).filter(p => chord.pcs.includes(pc(p)));
  const anchor = nearest(high, previous);
  const contour = contours[bar % contours.length];
  for (const [i, offset] of contour.entries()) {
   const t = start + bar * 4 + i * .5;
   const p = nearest(high, anchor + offset);
   const harmony = nearest(low.filter(n => n < p && pc(n) !== pc(p)), p - 8);
   piece.piano.push({ t, p, d: .42, v: i % 4 === 0 ? 91 : 84 });
   piece.piano.push({ t, p: harmony, d: .47, v: i % 4 === 0 ? 87 : 81 });
   previous = p;
  }
 }
}

// La melodia de veu de la partitura de referència: el canal triat o, automàticament, el
// sintetitzador solista, el canal marcat com a veu, una pista anomenada veu/lead/melodia i, si no,
// el canal melòdic més agut i menys acordal. Es copien el so (banc, programa, equalització,
// controladors inicials i mescla) i les pistes que doblen la melodia a l'uníson o a l'octava.
const NON_MELODIC = ['drums','electronicDrums','bass','synthBass'];
function referenceChannels(data) {
 const channels = data?.performance?.channels, events = data?.performance?.events;
 if (!Array.isArray(channels) || !Array.isArray(events)) return [];
 return channels.filter(c => c && !c.drums && Number.isInteger(c.channel) && Number.isInteger(c.bank) && Number.isInteger(c.program) && !NON_MELODIC.includes(c.instrument)).map(c => {
  const on = events.filter(e => e?.type === 'on' && e.channel === c.channel && Number.isFinite(e.time) && Number.isInteger(e.note));
  const times = new Map(); for (const e of on) { const k = Math.round(e.time * 50); times.set(k, (times.get(k) || 0) + 1); }
  const track = (data.tracks || []).find(t => t?.channel === c.channel);
  return { channel: c.channel, bank: c.bank, program: c.program, instrument: c.instrument, name: typeof track?.name === 'string' ? track.name.slice(0, 60) : '', notes: on.length, pitch: on.length ? Math.round(mean(on.map(e => e.note))) : 0, mono: times.size ? [...times.values()].filter(v => v === 1).length / times.size : 0, on };
 });
}
function referenceVoice(data, wanted) {
 const list = referenceChannels(data), events = data?.performance?.events || [];
 if (!list.length) return null;
 let main = Number.isInteger(wanted) ? list.find(c => c.channel === wanted) : null;
 // (A «It Must Be Love», la melodia que se sent és el sintetitzador solista, no el canal «vocal».)
 main ||= list.find(c => c.instrument === 'synthLead' && c.notes);
 main ||= list.find(c => c.instrument === 'vocal' && c.notes);
 main ||= list.find(c => c.notes && /vo[cz]|voice|veu|sing|cant|lead|melod/i.test(c.name));
 if (!main) {
  let best = null;
  for (const c of list) {
   if (c.notes < 8) continue;
   const q = c.mono * 2 + (c.pitch >= 58 && c.pitch <= 82 ? 1 : 0) + Math.min(1, c.notes / 200) - (['piano','organ','guitar','guitar2','guitar3','synthPad'].includes(c.instrument) ? 1.2 : 0);
   if (!best || q > best.q) best = { c, q };
  }
  main = best?.c;
 }
 if (!main) return null;
 const patchOf = c => {
  const src = data.performance.channels.find(x => x.channel === c.channel), out = { bank: c.bank, program: c.program, instrument: c.instrument };
  for (const k of ['volume','pan','reverb']) if (Number.isInteger(src[k]) && src[k] >= 0 && src[k] <= 127) out[k] = src[k];
  if (Number.isFinite(src.gainDb)) out.gainDb = src.gainDb;
  const m = data.mix?.[c.instrument]; if (m && Number.isFinite(m.volume)) out.mixVolume = clamp(m.volume, -24, 24);
  // Controladors abans de la primera nota (volum, expressió, modulació, brillantor…).
  const first = c.on.length ? Math.min(...c.on.map(e => e.time)) : 0, cc = {};
  for (const e of events) if (e?.type === 'cc' && e.channel === c.channel && e.time <= first + .001 && [1,7,11,71,72,73,74,91,93].includes(e.controller) && Number.isInteger(e.value)) cc[e.controller] = clamp(e.value, 0, 127);
  if (Object.keys(cc).length) out.cc = cc;
  return out;
 };
 const voice = { channel: main.channel, ...patchOf(main), layers: [] };
 // Pistes que doblen la melodia: la majoria de les notes coincideixen en el temps.
 const onsets = new Map(main.on.map(e => [Math.round(e.time * 40), e.note]));
 for (const c of list) {
  if (c === main || c.notes < 8 || voice.layers.length >= 2) continue;
  const diffs = c.on.map(e => { const m = onsets.get(Math.round(e.time * 40)); return m === undefined ? null : e.note - m; }).filter(d => d !== null && d % 12 === 0 && Math.abs(d) <= 24);
  if (diffs.length < .6 * c.notes || diffs.length < .5 * main.notes) continue;
  const count = new Map(); for (const d of diffs) count.set(d, (count.get(d) || 0) + 1);
  voice.layers.push({ ...patchOf(c), channel: c.channel, transpose: [...count].sort((a, b) => b[1] - a[1])[0][0] });
 }
 return voice;
}

// Adapter: el projecte conserva les quatre pistes originals de l'experiment 22.
// Piano Ska 7. El piano marca el temps, el baix i la mà esquerra anticipen
// l'acord següent. Les respostes de la banda deixen espai a la veu solista.
function arrangePopBand(piece) {
 const r = rng(piece.seed ^ 0x6ba912);
 const first = piece.sections[1].start;
 const bassIn = first + 4, windsIn = first + 12;
 const count = piece.bars;
 const pitch = (c, ref) => nearest(range(ref - 6, ref + 6).filter(n => c.pcs.includes(pc(n))), ref);
 const root = c => nearest(range(34, 45).filter(n => pc(n) === pc(c.root)), 40);
 const hit = (name, t, p, d, v) => piece[name].push({ t, p, d, v: clamp(Math.round(v + r() * 6 - 3), 1, 127) });
 // La veu entra lleugerament tard a les corxeres de l'estrofa, sobre el
 // mateix treset del baix. La tornada recupera les corxeres rectes.
 for (const n of piece.lead) {
  const section = piece.sections.find(s => n.t >= s.start*4 && n.t < (s.start+s.bars)*4);
  if (section && isVerse(section.role) && n.t % 1 === .5 && n.d > .25) {
   n.t += 1/6;
   n.d -= 1/6;
  }
 }
 const fills = piece.piano.filter(n => n.role === 'pianoTheme' || n.role === 'reply');
 for (const name of ['piano','drums','bass','sax','trombone','trumpet','organ','guitar']) piece[name] = [];
 let previous = [68, 72, 76];
 for (const section of piece.sections) for (let j = 0; j < section.bars; j++) {
  const bar = section.start + j, t = bar * 4, c = piece.chords[bar], next = piece.chords[bar + 1] ?? c;
  const chorus = section.role === 'B', end = bar === count - 1, bridge = section.role === 'X';
  const full = bar >= windsIn || chorus || end;
  // Primer compàs de xarles, sense silenci inicial.
  if (!bar) {
   for (let i = 0; i < 4; i++) hit('drums', i, 42, .1, i ? 68 : 98);
   continue;
  }
  const bass = root(c), fifth = nearest(range(32, 47).filter(n => pc(n) === c.pcs[2]), bass - 4);
  // El xarles continua sota el piano. Abans dels tresets, el baix marca la fonamental.
  if (bar < bassIn && !end) {
   for (let i = 0; i < 4; i++) hit('drums', t+i, 42, .12, i%2 ? 72 : 87);
   hit('bass', t, bass, .75, 90);
   if (bar >= first) hit('bass', t+2, fifth, .48, 83);
  }
  const target = root(next), approach = target + (bass > target ? 1 : -1);
  // Tres inversions possibles, amb preferència per la més propera a l'anterior.
  const choices = range(62, 74).filter(n => c.pcs.includes(pc(n))).map(lo =>
   c.pcs.map(x => lo + pc(x - lo)).sort((a,b) => a-b));
  const cost = v => v.reduce((sum,n,i) => sum + Math.abs(n - previous[i]), 0) +
   Math.abs(v[2] - (chorus ? 80 : 76)) * 1.4;
  const chord = choices.reduce((a,b) => cost(a) < cost(b) ? a : b);
  previous = chord;
  const pickup = j % 4 === 3;
  const accents = end ? [0] : bridge ? [.5,1.5,2.5,3.5] : pickup ? [0,1,2.5,3] : [0,1,2,3];
  for (const beat of accents) chord.forEach((p,i) => {
   const accent = beat === 0 || beat === 2 ? 6 : 0;
   hit('piano', t + beat + i * .009, p, end ? 2.8 : .32 + r() * .09,
    (bar < first ? 94 : chorus ? 91 : 83) + accent + i * 3);
  });
  const walk = end ? [[0,bass]] : chorus ? [[0,bass],[2,fifth],[3.5,approach]]
   : [[0,bass],[5/3,bass],[8/3,fifth],[3,pitch(c,fifth+3)],[11/3,pickup ? approach : fifth]];
  for (let k = 0; k < walk.length; k++) {
   const [beat, p] = walk[k], d = end ? 2.8 : Math.min(.61, (walk[k+1]?.[0] ?? 4) - beat - .045);
   hit('piano', t + beat, p + 12, d, bar < bassIn ? 100 : 80);
   if (bar >= bassIn || end) hit('bass', t + beat, p, d, k ? 97 : 110);
  }
  if (bar >= bassIn || end) {
   if (end || (chorus && !j)) hit('drums',t,49,.55,87);
   if (!full) {
    for (let i = 0; i < 4; i++) hit('drums',t+i,i%2 ? 46 : 44,.16,i%2 ? 66 : 91);
   } else {
    hit('drums',t,36,.18,108);
    if (!end) {
     for (let i = 0; i < 8; i++) hit('drums',t+i/2,42,.09,i%2 ? 53 : 78);
     hit('drums',t+2,chorus ? 38 : 37,.13,103);
     if (pickup || chorus) hit('drums',t+3.5,36,.13,83);
    }
   }
  }
  if (!full) continue;
  if (j % 4 === 0 || pickup || end) {
   const beats = end ? [0] : pickup ? [2,2.5,3,3.5] : [0];
   for (const beat of beats) {
    const d = end ? 2.8 : pickup ? .24 : 2.4;
    hit('trombone',t+beat,chord[0]-12,d,80);
    hit('sax',t+beat,chord[1],d,78);
    hit('trumpet',t+beat,chord[2],d,74);
   }
  }
  if (bar >= windsIn + 3 || chorus) {
   if (!pickup || end) for (const p of chord.slice(1)) hit('organ',t,p, end ? 2.6 : 1.7,66);
   if (!end) for (const beat of chorus || bridge ? [.5,1.5,2.5,3.5] : [1.5,3.5])
    for (const p of chord.slice(0,2)) hit('guitar',t+beat,p-12,.16,75);
  }
 }
 for (const n of fills) if (piece.sections.some(s => s.role === 'X' && n.t >= s.start*4 && n.t < (s.start+s.bars)*4)) piece.piano.push(n);
}

function createSong(engine,lineScore,options={}){
 // La ràdio, el taller i les comparacions comparteixen el mateix grup.
 const band = options.pianoOnly === undefined;
 const pianoOnly = !band && options.pianoOnly !== false;
 const sg=engine.SUBGENRES.pianoska,seed=seedOf(options.seed),r=rng(seed),pick=a=>a[Math.floor(r()*a.length)];
 const key=sg.keys.find(k=>Array.isArray(options.key)&&k[0]===options.key[0]&&k[1]===options.key[1])||pick(sg.keys);
 const bpm=clamp(Number.isInteger(options.bpm)?options.bpm:band ? 142 + Math.floor(r()*7) : Math.round(sg.bpm[0]+r()*(sg.bpm[1]-sg.bpm[0])),sg.bpm[0],sg.bpm[1]);
 const endings = [['X', 'B', 'O'], ['C', 'A', 'B', 'O'], ['X', 'A2', 'B', 'O']];
 const explicit=Array.isArray(options.form)&&options.form.length>=3&&options.form.length<=32&&options.form[0]==='I'&&options.form.at(-1)==='O'&&options.form.every(k=>['I','A','A2','B','C','X','O'].includes(k));
 const useRecurringTheme = !explicit;
 const form = explicit ? [...options.form] : ['I', 'A', 'A2', 'A3', 'B', ...pick(endings)];
 const length = roles => roles.reduce((bars, role) => bars + quartetSectionBars(role, useRecurringTheme), 0);
 const target=Math.round(clamp(Number(options.minutes)||3,1.4,4)*bpm/4);
 const expansions=[['X','A2','B'],['C','A2','B'],['A2','X','B']];
 if(!explicit){let i=0,extra=pick(expansions);while(length(form)+4<target&&form.length<32){let role=extra[i++%extra.length];if(length(form)+8>target)role='X';const at=Math.max(1,form.length-2);if(role===form[at-1])role=role==='X'?'A2':'X';form.splice(at,0,role);}}
 const history=(options.recent||[]).slice(0,12).flatMap(h=>Array.isArray(h?.pianoSkaSignatures)?h.pianoSkaSignatures:[]).filter(h=>h&&typeof h.rh==='string'&&typeof h.sig==='string');
 const piece=composeQuartet(engine,{seed,tonic:key[0],mode:key[1],bpm,form,useRecurringTheme,preference:options.melodyComparison ? [] : options.melodyPreference ?? melodyPreferences(),...(Number.isInteger(options.comp)&&options.comp>=0&&options.comp<12?{comp:options.comp}:{}),...(Number.isInteger(options.bass)&&options.bass>=0&&options.bass<5?{bass:options.bass}:{})},history);
 if (band) arrangePopBand(piece);
 else {
  arrangePianoSka(piece, useRecurringTheme);
  reinforceChorusAndBridge(piece);
  varyPianoEndings(piece, options.melodyComparison);
  stageBandEntries(piece, useRecurringTheme);
  addPianoDuet(piece);
  // El piano també toca les respostes. Els vents sostenen els acords.
  for (const instrument of ['sax', 'trumpet', 'trombone']) {
   piece.piano.push(...piece[instrument].filter(n => n.role !== 'heldChord'));
   piece[instrument] = piece[instrument].filter(n => n.role === 'heldChord');
  }
  if (pianoOnly) pianoMotif(piece)(0, false);
 }
 const info={I:['intro','Introducció',64],A:['verse','Tema A',72],A2:['verse','Tema A variat',72],A3:['verse','Tema A amb final curt',72],B:['chorus','Tornada',88],C:['bridge','Contrast',72],X:['solo','Pont instrumental',53],O:['outro','Final',72]};
 const sections=piece.sections.map((s,i)=>{const from=s.start*4,to=(s.start+s.bars)*4,[type,label,energy]=info[s.role],notes=[];
 for(const [instrument,track] of [['piano',piece.piano],[band ? 'synthLead' : 'pianoLead',piece.lead],['organ',piece.organ || []],['guitar',piece.guitar || []],['bass',piece.bass],['drums',piece.drums],['sax',piece.sax],['trumpet',piece.trumpet],['trombone',piece.trombone]])if(!pianoOnly || instrument === 'piano' || instrument === 'pianoLead')for(const n of track){if(n.t<from||n.t>=to)continue;let d=roundScore(Math.min(n.d,to-n.t));if(d>0)notes.push([roundScore(n.t-from),n.p,d,n.v,instrument]);}
 notes.sort((a,b)=>a[0]-b[0]||b[3]-a[3]);
 return {id:'pq-'+seed+'-'+i,type,start:s.start,bars:s.bars,lyrics:'',energy,pianoSka:{version:2,label,chords:piece.chords.slice(s.start,s.start+s.bars).map(c=>cleanChord({...c,symbol:undefined})),notes}};
 });
 let names=['Saltirons','Passeig','Camins','Contratemps','Diumenge','Passos','Aires','Racons','Voltes','Espurnes'],ends=['de matinada','al carrer','de paper','de plaça','de nit','d’estiu','a la fresca','de colors','del barri','de diumenge'],title=pick(names)+' '+pick(ends),avoid=new Set((options.avoidTitles||[]).map(t=>String(t).toLowerCase()));for(let i=0;i<40&&avoid.has(title.toLowerCase());i++)title=pick(names)+' '+pick(ends);
 return applyMelodyVariant({version:3,title,settings:{style:'ska',subgenre:'pianoska',bpm,tonic:key[0],mode:key[1],seed,bars:piece.bars,swing:0,harmony:3,riffSeed:seed,humanize:.35,groove:{drums:0,bass:0,guitar:0},pianoSkaVersion:band?7:pianoOnly?6:5,mix:{piano:{low:-2,mid:0,high:0,volume:-1},bass:{low:0,mid:0,high:0,volume:-1},drums:{low:0,mid:0,high:0,volume:-3}}},base:{instruments:band?[...sg.base]:pianoOnly?['piano']:['piano','bass','drums','sax','trumpet','trombone'],revision:1,generated:true},harmony:{},sections,clips:[],edges:{opening:'band',closing:'hit',middle:'none'},pianoSkaAnalysis:{experiment:band?31:30,motifs:piece.motifs,tested:piece.tested,candidates:1140,form,comp:piece.comp,signatures:Object.values(piece.theme).map(z=>({rh:z.rh,sig:z.sig}))}}, piece.theme.A.motif);
}

function validScore(score,bars){return !!score&&[1,2].includes(score.version)&&typeof score.label==='string'&&score.label.length<=80&&Array.isArray(score.chords)&&score.chords.length===bars&&score.chords.every(c=>c&&Number.isInteger(c.root)&&c.root>=0&&c.root<=127&&Array.isArray(c.pcs)&&c.pcs.length>=2&&c.pcs.length<=12&&c.pcs.every(x=>Number.isInteger(x)&&x>=0&&x<=11)&&Array.isArray(c.notes)&&c.notes.length>=2&&c.notes.length<=12&&c.notes.every(x=>Number.isInteger(x)&&x>=0&&x<=127)&&typeof c.symbol==='string'&&c.symbol.length<=30)&&Array.isArray(score.notes)&&score.notes.length<=bars*(score.version===2?128:64)&&score.notes.every(n=>Array.isArray(n)&&n.length===5&&Number.isFinite(n[0])&&n[0]>=0&&n[0]<bars*4&&Number.isInteger(n[1])&&n[1]>=0&&n[1]<=127&&Number.isFinite(n[2])&&n[2]>0&&n[0]+n[2]<=bars*4+1e-5&&Number.isInteger(n[3])&&n[3]>=1&&n[3]<=127&&(score.version===2?['piano','pianoLead','synthLead','bass','drums','sax','trumpet','trombone','organ','guitar']:['melody','rhythm','bassAccent','final']).includes(n[4]));}
return {createSong,createLegacySong,composeQuartet,validScore,applyMelodyVariant,melodyPreferences,referenceVoice,referenceChannels:data=>referenceChannels(data).map(({on,...c})=>c)};
});

