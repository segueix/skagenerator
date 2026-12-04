// Codificador MP3 de l'emissora Piano: rep l'ona en blocs (estèreo, Float32) i en torna els fotogrames MP3.
// Un sol codificador per a tota la peça: els blocs s'enganxen sense cap tall (lamejs, LGPL-3.0).
self.importScripts('vendor/lame/lame.min.js');
let encoder = null;
const toInt16 = samples => {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) { const x = Math.max(-1, Math.min(1, samples[i])); out[i] = x < 0 ? x * 0x8000 : x * 0x7fff; }
  return out;
};
self.onmessage = ({ data }) => {
  try {
    if (data.type === 'init') { encoder = new self.lamejs.Mp3Encoder(2, data.rate, data.kbps || 160); return; }
    if (data.type !== 'encode') return;
    const left = toInt16(data.left), right = toInt16(data.right), parts = [];
    let size = 0;
    for (let i = 0; i < left.length; i += 1152 * 32) {
      const frame = encoder.encodeBuffer(left.subarray(i, i + 1152 * 32), right.subarray(i, i + 1152 * 32));
      if (frame.length) { parts.push(new Uint8Array(frame.buffer, frame.byteOffset, frame.length).slice()); size += frame.length; }
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const part of parts) { bytes.set(part, offset); offset += part.length; }
    self.postMessage({ id: data.id, type: 'done', bytes }, [bytes.buffer]);
  } catch (error) {
    self.postMessage({ id: data.id, type: 'error', message: String(error?.message || error) });
  }
};
