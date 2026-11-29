// Piano Ska — port del prototip de Piano Ska, experiment 11, variant 3 (expressiu).
// Composició simbòlica local, sense models generatius ni material de Madness.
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
function createSong(engine,lineScore,options={}){
 const sg=engine.SUBGENRES.pianoska,seed=seedOf(options.seed),r=rng(seed),pick=a=>a[Math.floor(r()*a.length)],key=sg.keys.find(k=>Array.isArray(options.key)&&k[0]===options.key[0]&&k[1]===options.key[1])||pick(sg.keys);
 const bpm=clamp(Number.isInteger(options.bpm)?options.bpm:Math.round(sg.bpm[0]+r()*(sg.bpm[1]-sg.bpm[0])),sg.bpm[0],sg.bpm[1]),p={seed,bpm,tonic:key[0],mode:key[1],architecture:pick(['double','double','ascending','triple'])};
 const minutes=clamp(Number(options.minutes)||3,1.4,4),target=Math.max(54,Math.round(minutes*bpm/8)*2);
 const piece=develop(independentHands(baseline(engine,lineScore,p,target)),engine,lineScore);
 const round=x=>Math.round(x*1e6)/1e6,sectionType=n=>n==='Introducció'?'intro':n.startsWith('Clímax')?'chorus':n.startsWith('Preparació')?'prechorus':n==='Baixada'||n==='Resolució'?'bridge':n==='Final'||n==='Retorn i coda'?'outro':'verse';
 const sections=piece.sections.map((s,i)=>{let from=s.bar*4,to=(s.bar+s.bars)*4,type=sectionType(s.name),notes=piece.notes.filter(n=>n.time>=from-1e-6&&n.time<to-1e-6).sort((a,b)=>a.time-b.time||b.velocity-a.velocity).map(n=>[round(Math.max(0,n.time-from)),n.pitch,round(Math.min(n.duration,to-n.time)),n.velocity,n.role]);return {id:'ps-'+seed+'-'+i,type,start:s.bar,bars:s.bars,lyrics:'',energy:type==='chorus'?90:type==='bridge'?55:type==='intro'?70:78,pianoSka:{version:1,label:s.name,chords:piece.harmonyBars.slice(s.bar,s.bar+s.bars).map(cleanChord),notes}};});
 let names=['Saltirons','Passeig','Camins','Contratemps','Diumenge','Passos','Aires','Racons','Voltes','Espurnes'],ends=['de matinada','al carrer','de paper','de plaça','de nit','d’estiu','a la fresca','de colors','del barri','de diumenge'],title=pick(names)+' '+pick(ends),avoid=new Set((options.avoidTitles||[]).map(t=>String(t).toLowerCase()));for(let i=0;i<40&&avoid.has(title.toLowerCase());i++)title=pick(names)+' '+pick(ends);
 return {version:3,title,settings:{style:'ska',subgenre:'pianoska',bpm,tonic:p.tonic,mode:p.mode,seed,bars:piece.bars,swing:0,harmony:3,riffSeed:seed,humanize:.35,groove:{drums:0,bass:0,guitar:0},pianoSkaVersion:2},base:{instruments:['piano','bass','drums','synthLead'],revision:1,generated:true},harmony:{},sections,clips:[],edges:{opening:'band',closing:'hit',middle:'none'},pianoSkaAnalysis:{architecture:p.architecture,tested:piece.tested,pool:piece.pool,adaptedBars:piece.adaptedBars,changedChords:piece.changedChords,motifs:piece.motifs}};
}
function validScore(score,bars){return !!score&&score.version===1&&typeof score.label==='string'&&score.label.length<=80&&Array.isArray(score.chords)&&score.chords.length===bars&&score.chords.every(c=>c&&Number.isInteger(c.root)&&c.root>=0&&c.root<=127&&Array.isArray(c.pcs)&&c.pcs.length>=2&&c.pcs.length<=12&&c.pcs.every(x=>Number.isInteger(x)&&x>=0&&x<=11)&&Array.isArray(c.notes)&&c.notes.length>=2&&c.notes.length<=12&&c.notes.every(x=>Number.isInteger(x)&&x>=0&&x<=127)&&typeof c.symbol==='string'&&c.symbol.length<=30)&&Array.isArray(score.notes)&&score.notes.length<=bars*64&&score.notes.every(n=>Array.isArray(n)&&n.length===5&&Number.isFinite(n[0])&&n[0]>=0&&n[0]<bars*4&&Number.isInteger(n[1])&&n[1]>=0&&n[1]<=127&&Number.isFinite(n[2])&&n[2]>0&&n[0]+n[2]<=bars*4+1e-5&&Number.isInteger(n[3])&&n[3]>=1&&n[3]<=127&&['melody','rhythm','bassAccent','final'].includes(n[4]));}
return {createSong,validScore};
});
