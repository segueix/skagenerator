import { SoundBankLoader, SpessaSynthProcessor, SpessaLog } from 'spessasynth_core';
import performance from './performance.cjs';
import audioUtils from '../audio-utils.js';

SpessaLog.setLogLevel(false, false, false);
export function parseSoundBank(buffer) { return SoundBankLoader.fromArrayBuffer(buffer); }

// Cada secció es lliura amb una cua: la reverberació i els plats continuen
// sonant sobre l'inici de la secció següent en lloc de tallar-se en sec.
export const TAIL_SECONDS = 1.5;

// Corba de partida de cada instrument (greus, mitjos, aguts en dB), pensada
// per a una mescla de banda: baix rodó, guitarra prima i brillant, metalls
// presents. L'equalitzador de l'usuari se suma a aquesta corba.
export const EQ_PRESETS = {
  vocal: [-4, 3, 2],
  guitar2: [-6, 1, 4], guitar3: [-5, 2, 3],
  drums: [2, -2, 2], electronicDrums: [2, -1, 1], bass: [3, -2, -2], synthBass: [2, 0, -3],
  guitar: [-6, 1, 3], skank: [-11, 2, 6], skankAcord: [-3, 2, 3], trumpet: [-4, 2, 2], trombone: [-3, 3, 1], sax: [-5, 3, 3], organ: [-5, 1, 1], piano: [-3, 0, 3],
  synthLead: [-3, 0, 2], synthPad: [-4, 0, 1], master: [1, 0, 1]
};
// Presència de la trompeta (gravat VSCO i alternatives GM): el volum MIDI
// ja és gairebé al màxim, així que es reforça el senyal sec sense saturar-lo.
// El compressor i el limitador final continuen protegint la mescla.
// La guitarra solista (punteig) quedava tapada per les guitarres rítmiques distorsionades.
// L'skank (guitarra rítmica de l'ska) quedava tapat pel baix i la bateria: les cordes soltes i els acords gravats, més forts.
export const INSTRUMENT_GAIN_DB = { trumpet: 3, guitar3: 3, skank: 4, skankAcord: 5 };
export const SONG_GAIN = 10 ** (5.5 / 20);
export const EQ_BANDS = { low: 120, mid: 900, high: 6000 };
// Reverberació: el baix sec, la bateria curta, metalls i orgue amb sala.
export const REVERB = { vocal: 34, guitar2: 30, guitar3: 34, drums: 14, electronicDrums: 8, bass: 4, synthBass: 0, guitar: 30, trumpet: 58, trombone: 38, sax: 40, organ: 30, piano: 26, synthLead: 32, synthPad: 40 };

// Filtres biquadràtics (Robert Bristow-Johnson, «Audio EQ Cookbook»).
function biquad(type, frequency, gainDb, sampleRate, q = .8) {
  const A = 10 ** (gainDb / 40), w = 2 * Math.PI * frequency / sampleRate, cos = Math.cos(w), sin = Math.sin(w);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lowpass' || type === 'highpass') {
    const alpha = sin / (2 * q), lp = type === 'lowpass';
    [b0, b1, b2] = lp ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2] : [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
    [a0, a1, a2] = [1 + alpha, -2 * cos, 1 - alpha];
  } else if (type === 'peak') {
    const alpha = sin / (2 * q);
    [b0, b1, b2, a0, a1, a2] = [1 + alpha * A, -2 * cos, 1 - alpha * A, 1 + alpha / A, -2 * cos, 1 - alpha / A];
  } else {
    const alpha = sin / 2 * Math.SQRT2, root = 2 * Math.sqrt(A) * alpha, sign = type === 'low' ? 1 : -1;
    b0 = A * ((A + 1) - sign * (A - 1) * cos + root); b1 = 2 * sign * A * ((A - 1) - sign * (A + 1) * cos);
    b2 = A * ((A + 1) - sign * (A - 1) * cos - root); a0 = (A + 1) + sign * (A - 1) * cos + root;
    a1 = -2 * sign * ((A - 1) + sign * (A + 1) * cos); a2 = (A + 1) + sign * (A - 1) * cos - root;
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
}
function run(filter, x) {
  const y = filter.b0 * x + filter.b1 * filter.x1 + filter.b2 * filter.x2 - filter.a1 * filter.y1 - filter.a2 * filter.y2;
  filter.x2 = filter.x1; filter.x1 = x; filter.y2 = filter.y1; filter.y1 = y;
  return y;
}
// Equalitzador estèreo: corba de l'instrument + ajust de l'usuari.
export function createEqualizer(name, user, sampleRate) {
  const preset = EQ_PRESETS[name] || [0, 0, 0], band = user || {};
  const gains = [preset[0] + (band.low || 0), preset[1] + (band.mid || 0), preset[2] + (band.high || 0)];
  const gain = 10 ** (((band.volume || 0) + (INSTRUMENT_GAIN_DB[name] || 0)) / 20);
  if (gains.every(g => g === 0) && gain === 1) return null;
  const chain = () => [biquad('low', EQ_BANDS.low, gains[0], sampleRate), biquad('peak', EQ_BANDS.mid, gains[1], sampleRate), biquad('high', EQ_BANDS.high, gains[2], sampleRate)];
  const sides = [chain(), chain()];
  return {
    gain,
    process(side, x) { const [low, mid, high] = sides[side]; return run(high, run(mid, run(low, x))) * gain; }
  };
}

// Volums additius de la base: independents dels EQ de cada secció i
// comuns a bateria i baix acústics i electrònics.
export function baseVolumeDb(score, instrument) {
  const family = instrument === 'drums' || instrument === 'electronicDrums' ? 'drums'
    : instrument === 'bass' || instrument === 'synthBass' ? 'bass' : null;
  return family ? (score.baseVolume?.[family] || 0) : 0;
}

// ── Efectes de guitarra ───────────────────────────────────────────────
// Cadena de pedal i amplificador: filtre d'entrada → guany → saturació (amb
// sobremostreig ×2 per evitar sorolls digitals) → pantalla d'altaveu (pas alt,
// to, pas baix) → nivell compensat perquè sonin tan fort com la guitarra neta.
const FX = {
  boost: { gain: [6, 18], curve: x => Math.tanh(x), tight: 80, mid: 0, scoop: 0, cab: 9000 },
  tape: { gain: [12, 28], curve: x => x / (1 + Math.abs(x) * .6), tight: 60, mid: 0, scoop: 0, cab: 7000 },
  crunch: { gain: [30, 46], curve: x => Math.tanh(x), tight: 120, mid: 3, scoop: 0, cab: 6000 },
  overdrive: { gain: [34, 52], curve: x => x > 0 ? Math.tanh(x) : Math.tanh(x * .7) / .7 * .85, tight: 200, mid: 8, scoop: 0, cab: 5500 },
  distortion: { gain: [38, 58], curve: x => 2 / Math.PI * Math.atan(x * 1.6), tight: 150, mid: 4, scoop: 0, cab: 5000 },
  metal: { gain: [46, 66], curve: x => Math.tanh(x * 1.4), tight: 220, mid: 2, scoop: -7, cab: 6000 },
  fuzz: { gain: [48, 68], curve: x => { const h = Math.max(-.62, Math.min(.62, x)); return h * .8 + Math.abs(Math.tanh(x)) * .25; }, tight: 90, mid: 0, scoop: 0, cab: 4200 },
  lofi: { gain: [10, 24], curve: x => Math.tanh(x), tight: 120, mid: 0, scoop: 0, cab: 4500, bits: true },
  // Horror punk a l'estil dels Misfits: distorsió «serra mecànica» molt saturada,
  // amb un punt de fuzz (part rectificada que fa brunzir), mitjos plens (sense el
  // buit del metal), greus ajustats i presència a 2,5 kHz per tallar la mescla.
  horrorpunk: { gain: [40, 58], curve: x => { const soft = Math.tanh(x * 1.2), hard = Math.max(-.8, Math.min(.8, x)); return .6 * soft + .4 * hard + .08 * Math.abs(soft); },
    tight: 140, mid: 5, scoop: 0, presence: 4, cab: 5200 },
  // Quatre variants ajustades a una gravació de referència d'horror punk (guitarres
  // fosques i gruixudes, poca presència a 2 kHz i brunzit a 3,5-6 kHz). Comparant
  // l'espectre de la banda (bateria, baix i guitarres) amb la referència, l'efecte
  // original quedava a 3,0 dB de mitjana; aquestes, entre 1,3 i 2,2 dB.
  // A: la més fidel a l'espectre de la referència.
  horrorpunkFidel: { gain: [40, 58], curve: x => { const soft = Math.tanh(x * 1.2), hard = Math.max(-.8, Math.min(.8, x)); return .6 * soft + .4 * hard + .08 * Math.abs(soft); },
    tight: 140, mid: 8, scoop: 0, presence: -5, presenceHz: 1900, fizz: [3400, 5], cab: 5600, level: 4 },
  // B: fuzz retallat amb part rectificada, brunzidor i agressiu.
  horrorpunkFuzz: { gain: [48, 66], curve: x => { const h = Math.max(-.6, Math.min(.6, x * 1.1)); return h * .85 + Math.abs(Math.tanh(x)) * .22; },
    tight: 160, mid: 6, scoop: 0, presence: -3, presenceHz: 1900, fizz: [3800, 5], cab: 5800, level: 4 },
  // C: doble saturació, paret de guitarres gruixuda i fosca.
  horrorpunkGruixut: { gain: [44, 62], curve: x => Math.tanh(Math.tanh(x * 1.6) * 2.2) * .95,
    tight: 90, mid: 7, scoop: 0, presence: -6, presenceHz: 1900, body: [230, 4], fizz: [3400, 3], cab: 4600, level: 4 },
  // D: menys guany i més mitjos: garatge cru, s'hi senten més les notes.
  horrorpunkGaratge: { gain: [28, 44], curve: x => x > 0 ? Math.tanh(x) : Math.tanh(x * .8) / .8 * .9,
    tight: 150, mid: 10, scoop: 0, presence: -5, presenceHz: 1900, body: [900, 2], fizz: [3600, 7], cab: 6000, level: 4 }
};
export const GUITAR_FX_TYPES = Object.keys(FX);
export const GUITAR_FX_DEFS = FX;
export function createGuitarFx(fx, sampleRate) {
  const def = fx && FX[fx.type];
  if (!def) return null;
  const drive = fx.drive / 100, tone = fx.tone / 100;
  const pre = 10 ** ((def.gain[0] + (def.gain[1] - def.gain[0]) * drive) / 20);
  const cutoff = Math.min(sampleRate * .45, def.cab * (.45 + tone * 1.1));
  const side = () => ({
    tight: biquad('highpass', def.tight, 0, sampleRate, .7), mid: biquad('peak', 720, def.mid, sampleRate, .9),
    scoop: biquad('peak', 500, def.scoop, sampleRate, .7), low: biquad('highpass', 90, 0, sampleRate, .7),
    presence: biquad('peak', def.presenceHz || 2500, def.presence || 0, sampleRate, .9),
    // Cos (greus-mitjos després de la saturació) i brunzit (aguts després de la pantalla).
    body: biquad('peak', def.body?.[0] || 220, def.body?.[1] || 0, sampleRate, .8),
    fizz: biquad('high', def.fizz?.[0] || 4000, def.fizz?.[1] || 0, sampleRate),
    cab1: biquad('lowpass', cutoff, 0, sampleRate, .7), cab2: biquad('lowpass', cutoff * 1.15, 0, sampleRate, .6),
    last: 0, hold: 0, count: 0, inLevel: 1e-6, outLevel: 1e-6
  });
  const sides = [side(), side()], smooth = Math.exp(-1 / (.06 * sampleRate)), level = 10 ** ((def.level || 0) / 20);
  const bitStep = 2 / (2 ** (8 - drive * 4)), crushEvery = Math.max(1, Math.round(sampleRate / (8000 + tone * 14000)));
  return {
    reverb: def.gain[1] > 42 ? .3 : .6,
    process(index, x) {
      const s = sides[index];
      let y = run(s.mid, run(s.tight, x)) * pre;
      // Sobremostreig ×2: la mostra intermèdia redueix l'aliasing de la saturació.
      const mid = (s.last + y) / 2; s.last = y;
      y = (def.curve(mid) + def.curve(y)) / 2;
      if (def.bits) {
        if (s.count++ % crushEvery === 0) s.hold = Math.round(y / bitStep) * bitStep;
        y = s.hold;
      }
      y = run(s.cab2, run(s.cab1, run(s.low, run(s.presence, run(s.scoop, def.body ? run(s.body, y) : y)))));
      if (def.fizz) y = run(s.fizz, y);
      // Nivell compensat: segueix la sonoritat de la guitarra sense efecte.
      s.inLevel = smooth * s.inLevel + (1 - smooth) * x * x;
      s.outLevel = smooth * s.outLevel + (1 - smooth) * y * y;
      return y * Math.min(8, Math.sqrt(s.inLevel / s.outLevel)) * level;
    }
  };
}

// ── Efectes de color (vents i guitarres) ──────────────────────────────
// El so de l'instrument passa per un aparell: filtres de banda (pas alt i pas
// baix de 12 dB/oct), la ressonància de l'altaveu o de la botzina i una
// saturació pròpia. El nivell es compensa com als efectes de guitarra i la
// reverberació es redueix (l'aparell sona sec i a prop).
const COLORS = {
  // Ràdio de vàlvules: banda de 320 Hz a 3,4 kHz i saturació suau.
  radio: { hp: 320, lp: 3400, peak: [1400, 5, 1.1], drive: 2.2, curve: x => Math.tanh(x), reverb: .35 },
  // Megàfon: molt estret, botzina a 2 kHz i saturació dura.
  megaphone: { hp: 650, lp: 4200, peak: [2000, 9, 1.4], drive: 4, curve: x => Math.max(-.7, Math.min(.7, x)) * 1.2, reverb: .25 },
  // Telèfon: de 420 Hz a 2,9 kHz, prim i sec.
  telephone: { hp: 420, lp: 2900, peak: [1800, 3, 1], drive: 1.6, curve: x => Math.tanh(x), reverb: .15 },
  // Gramòfon (disc antic): sense greus ni aguts, botzina a 1 kHz.
  gramophone: { hp: 220, lp: 4800, peak: [1000, 6, .8], drive: 1.8, curve: x => x / (1 + Math.abs(x)), reverb: .5 }
};
export const COLOR_TYPES = Object.keys(COLORS);
export function createColorFx(type, sampleRate) {
  const def = COLORS[type];
  if (!def) return null;
  const lp = Math.min(sampleRate * .45, def.lp);
  const side = () => ({
    hp1: biquad('highpass', def.hp, 0, sampleRate, .7), hp2: biquad('highpass', def.hp, 0, sampleRate, .7),
    lp1: biquad('lowpass', lp, 0, sampleRate, .7), lp2: biquad('lowpass', lp, 0, sampleRate, .7),
    peak: biquad('peak', def.peak[0], def.peak[1], sampleRate, def.peak[2]), inLevel: 1e-6, outLevel: 1e-6
  });
  const sides = [side(), side()], smooth = Math.exp(-1 / (.06 * sampleRate));
  return {
    reverb: def.reverb,
    process(index, x) {
      const s = sides[index];
      let y = run(s.peak, run(s.hp2, run(s.hp1, x)));
      y = run(s.lp2, run(s.lp1, def.curve(y * def.drive)));
      s.inLevel = smooth * s.inLevel + (1 - smooth) * x * x;
      s.outLevel = smooth * s.outLevel + (1 - smooth) * y * y;
      return y * Math.min(8, Math.sqrt(s.inLevel / s.outLevel));
    }
  };
}
// ── Altaveu rotatori (Leslie) per a l'orgue ──────────────────────────
// Preamplificador de vàlvules (saturació suau) → cruïlla a 800 Hz → botzina (aguts)
// i tambor (greus) que giren a velocitats diferents. Cada rotor fa variar el volum
// (la boca s'acosta i s'allunya del micròfon) i el retard (efecte Doppler). Els dos
// micròfons (esquerra i dreta) són a angles diferents: el so gira d'un costat a l'altre.
// 'slow' = coral (~0,8 Hz), 'fast' = trèmolo (~6,7 Hz).
export const LESLIE_SPEEDS = { slow: { horn: .83, drum: .7 }, fast: { horn: 6.7, drum: 5.9 } };
export function createLeslie(speed, sampleRate) {
  const rates = LESLIE_SPEEDS[speed];
  if (!rates) return null;
  const size = 2048, mask = size - 1, drive = 1.8, norm = 1 / Math.tanh(drive);
  const horn = { rate: rates.horn, depth: .5, delay: .00045 * sampleRate, base: .0012 * sampleRate };
  const drum = { rate: rates.drum, depth: .22, delay: .00012 * sampleRate, base: .0006 * sampleRate };
  const side = angle => ({
    angle, low: biquad('lowpass', 800, 0, sampleRate, .707), hornHp: biquad('highpass', 800, 0, sampleRate, .707),
    hornBuffer: new Float32Array(size), drumBuffer: new Float32Array(size), write: 0, phaseHorn: 0, phaseDrum: 0
  });
  // La botzina i el tambor giren en sentits oposats; el micròfon dret és a 110°.
  const sides = [side(0), side(Math.PI * .61)];
  const read = (buffer, write, delay) => {
    const at = write - delay, i = Math.floor(at), f = at - i;
    return buffer[i & mask] * (1 - f) + buffer[(i + 1) & mask] * f;
  };
  return {
    process(index, x) {
      const s = sides[index];
      const pre = Math.tanh(x * drive) * norm * .9 + x * .1;
      const low = run(s.low, pre), high = run(s.hornHp, pre);
      s.hornBuffer[s.write & mask] = high; s.drumBuffer[s.write & mask] = low;
      const h = s.phaseHorn + s.angle, d = -s.phaseDrum + s.angle;
      const hornOut = read(s.hornBuffer, s.write, horn.base + horn.delay * Math.sin(h)) * (1 - horn.depth * (1 - Math.cos(h)) / 2);
      const drumOut = read(s.drumBuffer, s.write, drum.base + drum.delay * Math.sin(d)) * (1 - drum.depth * (1 - Math.cos(d)) / 2);
      s.write++;
      s.phaseHorn += 2 * Math.PI * horn.rate / sampleRate; s.phaseDrum += 2 * Math.PI * drum.rate / sampleRate;
      if (s.phaseHorn > 2 * Math.PI) s.phaseHorn -= 2 * Math.PI;
      if (s.phaseDrum > 2 * Math.PI) s.phaseDrum -= 2 * Math.PI;
      // La modulació treu de mitjana uns 2-3 dB: es compensa.
      return (hornOut * 1.35 + drumOut * 1.12);
    }
  };
}
const colorFor = (score, patch) => patch.clipColor ?? score.colors?.[patch.instrument];

// Efecte d'un canal: el de l'instrument, amb el retoc propi de la segona presa d'una guitarra doblada.
function fxFor(score, patch) {
  const fx = patch.clipFx ?? score.fx?.[patch.instrument];
  if (!fx || !patch.fxTweak) return fx;
  const clampPct = v => Math.max(0, Math.min(100, v));
  return { ...fx, drive: clampPct(fx.drive + patch.fxTweak.drive), tone: clampPct(fx.tone + patch.fxTweak.tone) };
}
// Limitador de pics (estèreo enllaçat): el guany necessari en cada punt és el mínim dels 16 ms següents
// (anticipació) i es recupera en uns 200 ms; una mitjana mòbil de 8 ms el fa baixar sense salts i, quan
// arriba el pic, ja és tan baix com cal.
export function limitPeaks(left, right, sampleRate, ceiling = .8) {
  // (Transicions de 8 ms i recuperació de 200 ms: més ràpid, el guany seguiria cada cop i el deformaria.)
  const length = left.length, ahead = Math.max(1, Math.round(.008 * sampleRate)), release = 1 - Math.exp(-1 / (.2 * sampleRate));
  const need = new Float32Array(length);
  let over = false;
  for (let i = 0; i < length; i++) {
    const peak = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    need[i] = peak > ceiling ? ceiling / peak : 1;
    if (need[i] < 1) over = true;
  }
  if (!over) return null;
  // Mínim en una finestra que mira endavant (cua monòtona).
  const target = new Float32Array(length), queue = new Int32Array(length);
  let head = 0, tail = 0;
  for (let i = length - 1; i >= 0; i--) {
    while (tail > head && need[queue[tail - 1]] >= need[i]) tail--;
    queue[tail++] = i;
    while (queue[head] > i + 2 * ahead) head++;
    target[i] = need[queue[head]];
  }
  // Recuperació lenta (cap endavant) i mitjana mòbil de la mateixa longitud que l'anticipació.
  let g = 1;
  for (let i = 0; i < length; i++) { g = target[i] < g ? target[i] : g + (target[i] - g) * release; target[i] = g; }
  let sum = 0; const smooth = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    sum += target[i]; if (i >= ahead) sum -= target[i - ahead];
    smooth[i] = sum / Math.min(i + 1, ahead);
  }
  for (let i = 0; i < length; i++) { left[i] *= smooth[i]; right[i] *= smooth[i]; }
  return smooth;
}

// Partitura externa: només dades MIDI explícites, mai codi ni generació nova.
export function referencePerformance(data) {
  const fail=()=>{throw new Error('Partitura de referència no vàlida');};
  const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  const finite=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
  const names=new Set(['piano','synthLead','bass','drums','trumpet','trombone','sax','organ','guitar','guitar2','guitar3','vocal','synthPad','synthBass','electronicDrums']);
  if(!data||!finite(data.seconds,.01,600)||!Array.isArray(data.channels)||!data.channels.length||data.channels.length>64||!Array.isArray(data.events)||data.events.length>200000)fail();
  const ids=new Set();
  const channels=data.channels.map(c=>{
    if(!c||!integer(c.channel,0,63)||ids.has(c.channel)||!integer(c.bank,0,127)||!integer(c.program,0,127)||!integer(c.pan,0,127)||!integer(c.volume,0,127)||!names.has(c.instrument))fail();
    ids.add(c.channel);
    return {channel:c.channel,bank:c.bank,program:c.program,pan:c.pan,volume:c.volume,instrument:c.instrument,...(c.drums===true?{drums:true}:{}),...(finite(c.gainDb,-24,24)?{gainDb:c.gainDb}:{}),...(integer(c.reverb,0,127)?{reverb:c.reverb}:{})};
  });
  const events=data.events.map(e=>{
    if(!e||!ids.has(e.channel)||!finite(e.time,0,data.seconds))fail();
    const base={channel:e.channel,time:e.time,type:e.type};
    if(e.type==='on'&&integer(e.note,0,127)&&integer(e.velocity,1,127))return {...base,note:e.note,velocity:e.velocity};
    if(e.type==='off'&&integer(e.note,0,127))return {...base,note:e.note};
    if(e.type==='cc'&&integer(e.controller,0,127)&&integer(e.value,0,127))return {...base,controller:e.controller,value:e.value};
    if(e.type==='pitch'&&integer(e.value,0,16383))return {...base,value:e.value};
    return fail();
  }).sort((a,b)=>a.time-b.time);
  const mix={};
  for(const name of [...names,'master']){const m=data.mix?.[name];if(m&&['low','mid','high','volume'].every(k=>finite(m[k],-48,24)))mix[name]=Object.fromEntries(['low','mid','high','volume'].map(k=>[k,m[k]]));}
  const baseVolume={};for(const name of ['bass','drums'])if(finite(data.baseVolume?.[name],-24,6))baseVolume[name]=data.baseVolume[name];
  return {channels,events,seconds:data.seconds,mix,baseVolume,fx:{},colors:{}};
}

export async function renderSampledPart(bank, spec, sampleRate = 44100, options = {}) {
  if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 96000) throw new Error('Freqüència de mostreig no vàlida');
  // (Amb el banc de guitarres, la guitarra de l'ska fa servir els acords gravats i l'orgue, el Hammond gravat.)
  const score = spec.importedPerformance ? referencePerformance(spec.importedPerformance) : performance.createPerformance(spec, { chords: !!options.guitars, organ: !!options.guitars });
  const synth = new SpessaSynthProcessor(sampleRate, { eventsEnabled: false });
  try {
    synth.soundBankManager.addSoundBank(bank, 'generaluser');
    if (spec.pianoSkaBand && options.band) synth.soundBankManager.addSoundBank(options.band, 'band');
    // Banc addicional (bateries i baixos gravats que es baixen a part).
    if (options.extra) synth.soundBankManager.addSoundBank(options.extra, 'extra');
    // Guitarres solistes gravades (banc a part).
    if (options.guitars) synth.soundBankManager.addSoundBank(options.guitars, 'guitars');
    await synth.ready;
    // La melodia de veu fa servir un canal més enllà dels 16 del MIDI.
    while (synth.midiChannels.length <= Math.max(...score.channels.map(c => c.channel))) synth.createMIDIChannel();
    for (const patch of score.channels) {
      if (patch.drums) synth.midiChannels[patch.channel].setDrums(true);
      if (patch.bank) synth.controllerChange(patch.channel, 0, patch.bank);
      synth.programChange(patch.channel, patch.program);
      // Bateria més greu: s'afina cada peça del kit (paràmetres de bateria GS/XG).
      if (patch.drums && patch.tune) for (const param of synth.midiChannels[patch.channel].drumParams) param.pitchCoarse = patch.tune;
      // Músics de la batucada: cada un amb l'afinació una mica diferent (cents).
      if (patch.drums && patch.tuneFine) for (const param of synth.midiChannels[patch.channel].drumParams) param.pitchFine = patch.tuneFine;
      // Peces sense reverberació (els surdos de la batucada): el so de la sala els feia ressonar com un to metàl·lic.
      // (I al nivell màxim del kit, 127 en lloc de 120: recuperen el cos que els donava la sala.)
      if (patch.drums && patch.dryKeys) for (const key of patch.dryKeys) Object.assign(synth.midiChannels[patch.channel].drumParams[key], { reverbSend: 0, level: 127 });
      synth.controllerChange(patch.channel, 7, patch.volume);
      synth.controllerChange(patch.channel, 10, patch.pan);
      // L'enviament a la reverberació segueix el volum de l'instrument.
      const level = Math.min(1, 10 ** (((score.mix[patch.instrument]?.volume || 0) + baseVolumeDb(score, patch.instrument)) / 20));
      // Amb distorsió, menys sala: la reverberació surt de la guitarra neta.
      const wet = (createGuitarFx(fxFor(score, patch), sampleRate)?.reverb ?? 1) * (createColorFx(colorFor(score, patch), sampleRate)?.reverb ?? 1);
      synth.controllerChange(patch.channel, 91, Math.round((patch.reverb ?? REVERB[patch.tone] ?? REVERB[patch.instrument] ?? 20) * (score.room ?? 1) * level * wet));
      synth.controllerChange(patch.channel, 93, 0);
    }
    // El xiulet sosté la nota fins al Note Off, que la percussió ignora per defecte.
    const sustainedDrums = new Set((spec.batucadaLine || []).filter(hit => hit[4] != null).map(hit => hit[2]));
    for (const pitch of sustainedDrums) synth.midiChannels[9].drumParams[pitch].rxNoteOff = true;
    const body = Math.round(score.seconds * sampleRate), tail = Math.round(TAIL_SECONDS * sampleRate);
    const length = body + tail, left = new Float32Array(length), right = new Float32Array(length);
    // Es capta la sortida seca de cada canal i s'hi aplica el seu equalitzador.
    // La diferència (equalitzat − sec) se suma a la mescla, que ja conté la
    // reverberació: així l'equalitzador no deixa la sala sense efecte.
    const BLOCK = 128, eqs = new Map(), dummy = [new Float32Array(BLOCK), new Float32Array(BLOCK)];
    const sounding = spec.saturation ? new Set(score.events.filter(event => event.type === 'on').map(event => event.channel)) : null;
    for (const patch of score.channels) {
      // La segona veu de vent amb saxo fa servir la corba del saxo.
      // gainDb: guany fix del so triat (calibrat perquè tots els kits i baixos sonin al mateix nivell).
      const totalTrim = (patch.gainDb || 0) + baseVolumeDb(score, patch.instrument);
      const user = totalTrim ? { ...(score.mix[patch.instrument] || {}), volume: (score.mix[patch.instrument]?.volume || 0) + totalTrim } : score.mix[patch.instrument];
      const eq = createEqualizer(patch.tone || (patch.instrument === 'trombone' && patch.bank === 2 && patch.program === 66 ? 'sax' : patch.instrument), user, sampleRate);
      // El color propi de la cançó s'aplica al senyal sec abans de l'equalitzador i del volum.
      const saturation = sounding?.has(patch.channel)
        ? audioUtils.createSaturation(patch.instrument, sampleRate, spec.saturation) : null;
      const chain = [createGuitarFx(fxFor(score, patch), sampleRate), createLeslie(patch.leslie, sampleRate),
        createColorFx(colorFor(score, patch), sampleRate), saturation, eq].filter(Boolean);
      if (chain.length) eqs.set(patch.channel, chain.length === 1 ? chain[0] : { process: (side, x) => chain.reduce((y, stage) => stage.process(side, y), x) });
    }
    const outputs = Array.from({ length: synth.midiChannels.length }, (_, channel) => eqs.has(channel) ? [new Float32Array(BLOCK), new Float32Array(BLOCK)] : dummy);
    const blockL = new Float32Array(BLOCK), blockR = new Float32Array(BLOCK);
    let event = 0, offset = 0, lastProgress = 0;
    const scheduled = score.events.map(e => ({ ...e, frame: Math.round(e.time * sampleRate) }));
    while (offset < length) {
      if (options.cancelled?.()) throw new Error('cancelled');
      while (event < scheduled.length && scheduled[event].frame <= offset) {
        const e = scheduled[event++];
        if (e.type === 'on') synth.noteOn(e.channel, e.note, e.velocity);
        else if (e.type === 'off') synth.noteOff(e.channel, e.note);
        else if (e.type === 'cc') synth.controllerChange(e.channel, e.controller, e.value);
        else if (e.type === 'pitch') synth.pitchWheel(e.channel, e.value);
      }
      const next = scheduled[event]?.frame ?? length;
      const count = Math.min(BLOCK, length - offset, Math.max(1, next - offset));
      blockL.fill(0); blockR.fill(0);
      for (const channel of eqs.keys()) { outputs[channel][0].fill(0); outputs[channel][1].fill(0); }
      synth.process(blockL, blockR, 0, count, eqs.size ? outputs : undefined);
      for (const [channel, eq] of eqs) {
        const [dryL, dryR] = outputs[channel];
        for (let i = 0; i < count; i++) {
          blockL[i] += eq.process(0, dryL[i]) - dryL[i];
          blockR[i] += eq.process(1, dryR[i]) - dryR[i];
        }
      }
      left.set(blockL.subarray(0, count), offset); right.set(blockR.subarray(0, count), offset);
      offset += count;
      if (offset - lastProgress > sampleRate * .5) { lastProgress = offset; options.onProgress?.(offset / length); }
    }
    // Equalitzador de la mescla (sense el volum, que s'aplica al final).
    const master = score.mix.master || {}, masterEq = createEqualizer('master', { ...master, volume: 0 }, sampleRate);
    if (masterEq) for (let i = 0; i < length; i++) { left[i] = masterEq.process(0, left[i]); right[i] = masterEq.process(1, right[i]); }
    if (options.raw) return [left, right]; // Només per a proves: sense dinàmica ni nivell.
    // Compressor de bus suau (2,5:1) per cohesionar la banda.
    // (Un compressor més ràpid o més fort, com el que havia tingut el Percudium, mou el guany al ritme de l'ona
    // dels surdos quan tot pica al màxim i distorsiona el final i els cops de tots.)
    const attack = Math.exp(-1 / (.012 * sampleRate)), release = Math.exp(-1 / (.3 * sampleRate));
    const threshold = .16, ratio = 2.2;
    let envelope = 0, peak = 0;
    for (let i = 0; i < length; i++) {
      if (!Number.isFinite(left[i]) || !Number.isFinite(right[i])) throw new Error('El motor ha produït àudio no vàlid');
      const level = Math.max(Math.abs(left[i]), Math.abs(right[i]));
      envelope = level > envelope ? attack * envelope + (1 - attack) * level : release * envelope + (1 - release) * level;
      const reduction = envelope > threshold ? (threshold * (envelope / threshold) ** (1 / ratio)) / envelope : 1;
      left[i] *= reduction; right[i] *= reduction;
      peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
    }
    // Nivell fix per a tota la cançó: cada secció rep el mateix guany, de manera
    // que un instrument que passa d'una secció a l'altra no canvia de volum. Les
    // seccions plenes sonen més fortes perquè hi toquen més instruments.
    const gain = SONG_GAIN * 10 ** ((master.volume || 0) / 20);
    const fade = Math.round(.4 * sampleRate);
    const soft = x => { const a = Math.abs(x); return a < .82 ? x : Math.sign(x) * (.82 + .11 * Math.tanh((a - .82) / .11)); };
    for (let i = 0; i < length; i++) {
      const envelopeGain = gain * Math.min(1, i / 64, (length - 1 - i) / fade);
      left[i] *= envelopeGain; right[i] *= envelopeGain;
    }
    // Limitador amb anticipació: abans d'un pic que passaria del sostre, abaixa el volum de mica en mica
    // (sense deformar l'ona) i el recupera després. Sense ell, els atacs forts (cops de tots, percussió
    // amb molts músics) arribaven al saturador final i sonaven distorsionats. El saturador queda de seguretat.
    const limited = limitPeaks(left, right, sampleRate, .8);
    // (Per a les proves: quant ha hagut d'abaixar el limitador, com a molt.)
    if (options.onLimit) { let least = 1; if (limited) for (const g of limited) if (g < least) least = g; options.onLimit(least); }
    for (let i = 0; i < length; i++) { left[i] = soft(left[i]); right[i] = soft(right[i]); }
    options.onProgress?.(1);
    return [left, right];
  } finally {
    // destroy() també buida els bancs que encara pertanyen al processador.
    // Desvincula el banc compartit perquè la secció següent conservi les mostres.
    synth.soundBankManager.deleteSoundBank('generaluser', false);
    if (spec.pianoSkaBand && options.band) synth.soundBankManager.deleteSoundBank('band', false);
    if (options.extra) synth.soundBankManager.deleteSoundBank('extra', false);
    if (options.guitars) synth.soundBankManager.deleteSoundBank('guitars', false);
    synth.destroy();
  }
}
