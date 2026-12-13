import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { BasicSoundBank, SoundBankLoader, SpessaLog } from 'spessasynth_core';
import { buildGuitarInstruments, buildRealInstruments } from './real-instruments.mjs';
import { buildExtraInstruments, loadBank } from './extra-instruments.mjs';
import extra from '../extra-instruments.json' with { type: 'json' };
import real from '../real-instruments.json' with { type: 'json' };
import source from '../soundbank-source.json' with { type: 'json' };

// Banc independent per a l’emissora Piano, amb el kit estàndard de l’Èpic.
export function newAgeBank(raw) {
  const bank = SoundBankLoader.fromArrayBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  for (const preset of [...bank.presets]) {
    const keep = preset.bankMSB === 0 && preset.bankLSB === 0 &&
      (preset.isGMGSDrum ? preset.program === 0 : source.newAgePrograms.includes(preset.program));
    if (!keep) bank.deletePreset(preset);
  }
  bank.removeUnusedElements();
  return new Uint8Array(bank.writeSF2());
}

export async function prepareSoundBank() {
  await mkdir('.cache', { recursive: true });
  await mkdir('dist/assets', { recursive: true });
  let raw;
  try { raw = await readFile('.cache/GeneralUser-GS.sf2'); } catch { /* Download below. */ }
  const valid = data => data && createHash('sha256').update(data).digest('hex') === source.sha256;
  if (!valid(raw)) {
    console.log('Descarregant GeneralUser GS des de la versió fixada…');
    const response = await fetch(source.url, { signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(`No s’ha pogut obtenir el banc: HTTP ${response.status}`);
    raw = Buffer.from(await response.arrayBuffer());
    if (!valid(raw)) throw new Error('La verificació SHA-256 del banc ha fallat');
    await writeFile('.cache/GeneralUser-GS.sf2', raw);
  }
  SpessaLog.setLogLevel(false, false, false);
  const grand = newAgeBank(raw);
  await writeFile('dist/assets/piano-newage.sf2', grand);
  const bank = SoundBankLoader.fromArrayBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  for (const preset of [...bank.presets]) {
    // Variacions GS (banc 1): trompeta i trombó alternatius.
    const variation = !preset.isGMGSDrum && preset.bankLSB === 0
      && (source.variations || []).some(([msb, program]) => msb === preset.bankMSB && program === preset.program);
    const keep = variation || preset.bankMSB === 0 && preset.bankLSB === 0
      && (preset.isGMGSDrum ? source.drumPrograms : source.programs).includes(preset.program);
    if (!keep) bank.deletePreset(preset);
  }
  bank.removeUnusedElements();
  // Instruments gravats nota a nota (VSCO 2 CE, FreePats, Muldjord), en bancs propis.
  const merged = BasicSoundBank.mergeSoundBanks(bank, await buildRealInstruments(real));
  const subset = merged.writeSF2();
  if (subset.byteLength >= 40 * 1024 * 1024) throw new Error('El banc reduït supera el límit dels recursos estàtics');
  await writeFile('dist/assets/generaluser-ska-punk.sf2', new Uint8Array(subset));
  const info = { name: source.name, version: source.version, bytes: subset.byteLength,
    sha256: createHash('sha256').update(new Uint8Array(subset)).digest('hex'),
    sourceCommit: source.commit, presets: merged.presets.map(({ name, program, isGMGSDrum }) => ({ name, program, drums: isGMGSDrum })) };
  // Bateries i baixos addicionals: fitxer a part, carregat només si la cançó els fa servir.
  const extraBinary = await buildExtraInstruments(structuredClone(extra));
  if (extraBinary.byteLength >= 20 * 1024 * 1024) throw new Error('El banc addicional supera el límit');
  await writeFile('dist/assets/extra-instruments.sf2', extraBinary);
  info.extra = { bytes: extraBinary.byteLength, sha256: createHash('sha256').update(extraBinary).digest('hex'),
    presets: loadBank(Buffer.from(extraBinary)).presets.map(({ name, program, bankMSB, isGMGSDrum }) => ({ name, program, bank: bankMSB, drums: isGMGSDrum })) };
  // Guitarres solistes gravades i acords de l'skank: un altre fitxer a part, només per a les cançons que les fan servir.
  const guitarBinary = await buildGuitarInstruments(structuredClone(real.guitars || []), console.log, real.skankChords ? structuredClone(real.skankChords) : null, real.rotorOrgan ? structuredClone(real.rotorOrgan) : null);
  if (guitarBinary.byteLength >= 20 * 1024 * 1024) throw new Error('El banc de guitarres supera el límit');
  await writeFile('dist/assets/guitar-instruments.sf2', guitarBinary);
  info.guitars = { bytes: guitarBinary.byteLength, sha256: createHash('sha256').update(guitarBinary).digest('hex'),
    presets: loadBank(Buffer.from(guitarBinary)).presets.map(({ name, program, bankMSB }) => ({ name, program, bank: bankMSB })) };
  // Un sol complement per a Piano Ska. Reutilitza les fonts verificades del build.
  const select = (data, keep) => {
    const sourceBank = loadBank(data);
    for (const p of [...sourceBank.presets]) if (!keep(p)) sourceBank.deletePreset(p);
    sourceBank.removeUnusedElements();
    return sourceBank;
  };
  const skaBank = BasicSoundBank.mergeSoundBanks(
    select(grand, p => !p.isGMGSDrum && p.program === 0),
    select(extraBinary, p => p.isGMGSDrum ? p.program === 66 : p.bankMSB === 4 && p.program === 33),
    select(guitarBinary, p => p.bankMSB === 7 && p.program === 16 || p.bankMSB === 2 && p.program === 26)
  );
  await writeFile('dist/assets/piano-ska.sf2', new Uint8Array(skaBank.writeSF2()));
  await writeFile('dist/assets/soundbank.json', JSON.stringify(info, null, 2));
  console.log(`Mostres preparades: ${(subset.byteLength / 1024 / 1024).toFixed(1)} MB, ${merged.presets.length} instruments i kits; banc addicional ${(extraBinary.byteLength / 1024 / 1024).toFixed(1)} MB; guitarres ${(guitarBinary.byteLength / 1024 / 1024).toFixed(1)} MB.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) await prepareSoundBank();
