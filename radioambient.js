// Música de fons original generada al dispositiu: la de Matxa Ràdio a la TV i
// la que acompanya la veu a tota l'app (musicafons.js).
(function (root, factory) {
    const api = factory(root);
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.ElTaulerRadioAmbient = api;
})(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';
    // 'music': a cada partida sona una melodia triada a l'atzar. Els sons
    // antics (aire d'estudi, ràdio clàssica i sintonia fixa) es llegeixen com
    // a música.
    const SOUNDS = ['off', 'music'];
    const LEGACY_SOUNDS = ['studio', 'tuning', 'theme'];
    function normalize(raw) {
        const r = raw || {};
        const sound = SOUNDS.includes(r.sound) ? r.sound : (LEGACY_SOUNDS.includes(r.sound) ? 'music' : 'off');
        return { sound,
            volume: typeof r.volume === 'number' && Number.isFinite(r.volume) ? Math.max(0, Math.min(100, r.volume)) : 20 };
    }
    function canPlay(s) {
        return !!(s && s.matxa && s.profile === 'radio' && s.voiceOn && s.engine === 'neural'
            && !s.blocked && s.open && s.visible && !s.hidden && !s.paused && !s.error);
    }
    // Totes les melodies duren 32 s i es repeteixen sense tall.
    const THEME_SECONDS = 32;
    const MELODY_SECONDS = 32;
    const MELODIES = [
        { id: 'theme', name: 'Sintonia suau', description: 'piano elèctric, baix i escombretes' },
        { id: 'oriental', name: 'Jardí oriental', description: 'koto, flauta de bambú i campana de temple en escala pentatònica japonesa' },
        { id: 'bossa', name: 'Bossa del tauler', description: 'guitarra de niló, flauta i percussió de bossa nova' },
        { id: 'vals', name: 'Vals de la capsa de música', description: 'capsa de música, pizzicato i cordes en tres temps' },
        { id: 'capvespre', name: 'Capvespre', description: 'arpa, cordes i campanetes en calma' },
        { id: 'havanera', name: 'Havanera del port', description: 'acordió, guitarra i baix amb el ritme d’havanera' },
        { id: 'celta', name: 'Dansa celta', description: 'xiulet, arpa, bordó i bodhran en sis per vuit' },
        { id: 'nocturn', name: 'Nocturn', description: 'piano en arpegis i cordes suaus' },
        { id: 'marimba', name: 'Illa de marimba', description: 'marimba, steel drum, baix i maraca de calipso' },
        { id: 'lofi', name: 'Estudi lo-fi', description: 'piano elèctric, bateria mandrosa i cruixit de vinil' }
    ];
    function melodyId(id) {
        if (parseComposedId(id)) return String(id);
        return MELODIES.some(m => m.id === id) ? id : MELODIES[0].id;
    }
    function melodyInfo(id) {
        const spec = composedLoopSpec(id);
        if (spec) return { id: String(id), name: jingleTitle(spec), description: 'composta ara per l’app', composed: true, style: spec.style, seed: spec.seed };
        return MELODIES.find(m => m.id === melodyId(id));
    }
    // Una melodia a l'atzar per a cada partida; si n'hi ha més d'una, mai la
    // mateixa que la partida anterior.
    function pickMelody(random = Math.random, previous = null) {
        const pool = MELODIES.filter(m => m.id !== previous);
        const list = pool.length ? pool : MELODIES;
        const r = Math.max(0, Math.min(0.999999, Number(random()) || 0));
        return list[Math.floor(r * list.length)].id;
    }

    // ── Sintonia suau ────────────────────────────────────────────────────
    // Una peça curta i tranquil·la de ràdio, sintetitzada aquí mateix: piano
    // elèctric, coixí d'acords, baix, un motiu de vibràfon i percussió
    // d'escombretes. Vuit compassos a 60 ppm (32 s) en do major:
    // Fa7M · Mi m7 · Re m7 · Do7M · Fa7M · Mi m7 · Re m7 · Sol7sus4.
    // Tot s'escriu en un bucle circular (les cues de l'últim compàs continuen
    // al principi), de manera que la repetició no té cap tall ni cap forat.
    // Els timbres porten harmònics a la zona de 200-2000 Hz perquè se sentin
    // en altaveus petits (mòbil, portàtil) sense tapar la veu.
    const THEME = {
        beat: 1,          // 60 ppm: una negra per segon
        swing: 0.06,      // corxeres lleugerament endarrerides
        chords: [
            { bass: 41, notes: [57, 60, 64, 67] },   // Fa7M(9)
            { bass: 40, notes: [55, 59, 62, 64] },   // Mi m7
            { bass: 38, notes: [53, 57, 60, 64] },   // Re m7(9)
            { bass: 36, notes: [52, 55, 59, 62] },   // Do7M(9)
            { bass: 41, notes: [57, 60, 64, 67] },
            { bass: 40, notes: [55, 59, 62, 64] },
            { bass: 38, notes: [53, 57, 60, 64] },
            { bass: 43, notes: [53, 57, 60, 62] }    // Sol7sus4(9)
        ],
        // Motiu de vibràfon (compàs, temps, nota MIDI, durada): pentatònica de do.
        melody: [
            [0, 0.5, 76, 1], [0, 1, 79, 1], [0, 1.5, 81, 1.5], [0, 2.5, 79, 2],
            [1, 0.5, 76, 1], [1, 1.5, 74, 3],
            [4, 0.5, 76, 1], [4, 1, 79, 1], [4, 1.5, 84, 1.5], [4, 2.5, 81, 2],
            [5, 0.5, 79, 1], [5, 1.5, 76, 3],
            [7, 2, 74, 1], [7, 3, 76, 1.5]
        ]
    };
    const TABLE_SIZE = 4096;
    const SINE = new Float32Array(TABLE_SIZE + 1);
    for (let i = 0; i <= TABLE_SIZE; i++) SINE[i] = Math.sin(2 * Math.PI * i / TABLE_SIZE);
    // Sinus per taula (fase en cicles, sempre positiva i petita): ràpid i
    // prou fi per a un fons. La part entera es descarta amb una màscara.
    function sin1(phase) {
        const x = phase * TABLE_SIZE, i = x | 0, k = i & (TABLE_SIZE - 1);
        return SINE[k] + (SINE[k + 1] - SINE[k]) * (x - i);
    }
    function midiHz(n) { return 440 * Math.pow(2, (n - 69) / 12); }

    // Instruments que escriuen sobre un bucle circular de `seconds` segons.
    // Cada instrument té el seu bucle amb variables locals (res de clausures
    // per sample) i les envolupants es calculen multiplicant (sense cap exp
    // per sample). L'índex dona la volta (j - length) perquè les cues del
    // final sonin sobre el principi.
    function createSynth(sampleRate, seconds, random) {
        const sr = sampleRate, length = sr * seconds, data = new Float32Array(length);
        // Factor per sample d'una caiguda exponencial de constant `tau` (s).
        const decay = (tau) => Math.exp(-1 / (sr * tau));
        const at = (sec) => ((Math.round(sec * sr) % length) + length) % length;

        // Piano elèctric (FM 1:1 amb un toc de llengüeta a l'atac).
        function epiano(start, midi, vel) {
            const f = midiHz(midi) / sr, kA = decay(0.004), kE = decay(1.1), kI = decay(0.3), kT = decay(0.09);
            const n = Math.round(2.2 * sr);
            let j = at(start), atk = 1, env = vel * 0.2, ix = 1.4, tn = 0.2;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                atk *= kA; env *= kE; ix *= kI; tn *= kT;
                const p = f * i;
                const body = sin1(p + (ix + 0.25) * sin1(p) * 0.159);
                data[j] += (1 - atk) * env * (tn > 0.002 ? body + tn * sin1(p * 4.02) : body);
            }
        }
        // Coixí: dos osciŀladors lleugerament desafinats, amb el segon harmònic.
        function pad(start, midi, dur, level = 0.024, attackSec = 0.8) {
            const fa = midiHz(midi) * 1.003 / sr, fb = midiHz(midi) * 0.997 / sr, kR = decay(0.3);
            const aN = Math.round(attackSec * sr), hold = Math.round(dur * sr), n = hold + Math.round(0.9 * sr);
            let j = at(start), rel = level;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                const attack = i < aN ? (1 - Math.cos(Math.PI * i / aN)) / 2 : 1;
                if (i > hold) rel *= kR;
                data[j] += attack * rel * (sin1(fa * i) + sin1(fb * i + 0.3) + 0.6 * sin1(2 * fa * i + 0.6));
            }
        }
        // Cordes: com el coixí, però amb més harmònics i un vibrato lent.
        function strings(start, midi, dur, level = 0.018, attackSec = 0.7) {
            const f = midiHz(midi) / sr, vr = 4.6 / sr, kR = decay(0.4);
            const aN = Math.round(attackSec * sr), hold = Math.round(dur * sr), n = hold + Math.round(1.4 * sr);
            let j = at(start), rel = level, pa = 0, pb = 0.37;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                const attack = i < aN ? (1 - Math.cos(Math.PI * i / aN)) / 2 : 1;
                if (i > hold) rel *= kR;
                const vib = 1 + 0.0025 * sin1(vr * i);
                pa += f * 1.002 * vib; pb += f * 0.998 * vib;
                const s1 = sin1(pa), c2 = 2 * sin1(pa + 0.25), s2 = c2 * s1, s3 = c2 * s2 - s1, s4 = c2 * s3 - s2;
                data[j] += attack * rel * (s1 + sin1(pb) + 0.5 * s2 + 0.32 * s3 + 0.2 * s4);
            }
        }
        // Baix rodó amb harmònics (perquè s'intueixi també en altaveus petits).
        function bass(start, midi, vel, tau = 0.75) {
            const f = midiHz(midi) / sr, kA = decay(0.008), kE = decay(tau), n = Math.round(Math.max(1.8, tau * 2.4) * sr);
            let j = at(start), atk = 1, env = vel * 0.11;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                atk *= kA; env *= kE;
                const p = f * i;
                data[j] += (1 - atk) * env * (0.7 * sin1(p) + 0.55 * sin1(2 * p) + 0.32 * sin1(3 * p) + 0.15 * sin1(4 * p));
            }
        }
        // Vibràfon: parcial fonamental i el quart parcial (≈ 4 × f), amb trèmolo.
        function vibes(start, midi, dur) {
            const f = midiHz(midi) / sr, tr = 5.2 / sr, kA = decay(0.003), kE = decay(1.4), kP = decay(0.25), kR = decay(0.3);
            const hold = Math.round(dur * sr), n = hold + Math.round(1.2 * sr);
            let j = at(start), atk = 1, env = 0.12, part = 0.22, rel = 1;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                atk *= kA; env *= kE; part *= kP;
                if (i > hold) rel *= kR;
                const trem = 1 - 0.18 * (0.5 + 0.5 * sin1(tr * i));
                data[j] += (1 - atk) * env * rel * trem * (sin1(f * i) + part * sin1(3.93 * f * i));
            }
        }
        // Bombo suau: sinus amb el to que cau de pressa.
        function kick(start, vel, base = 48) {
            const kE = decay(0.16), kP = decay(0.045), n = Math.round(0.42 * sr);
            let j = at(start), phase = 0, env = vel * 0.16, sweep = 70;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                sweep *= kP; env *= kE;
                phase += (base + sweep) / sr;
                data[j] += env * sin1(phase);
            }
        }
        // Escombreta (cop de caixa amb raspall) i maraca: soroll filtrat.
        function brush(start, vel, tau, bright) {
            const a = bright ? 0.55 : 0.25, kA = decay(0.002), kE = decay(tau), n = Math.round(tau * 6 * sr);
            let j = at(start), lp = 0, hp = 0, prev = 0, atk = 1, env = vel * 0.22;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                lp += a * ((random() * 2 - 1) - lp);
                hp = 0.92 * (hp + lp - prev); prev = lp;
                atk *= kA; env *= kE;
                data[j] += (1 - atk) * env * hp;
            }
        }
        // Corda pinçada (koto, guitarra de niló, arpa, pizzicato): parcials
        // harmònics que s'apaguen més de pressa com més aguts són, amb una
        // entrada de to opcional (cents per sota) i un vibrato que apareix tard.
        function pluck(start, midi, vel, o) {
            const p = o || {};
            const f0 = midiHz(midi) / sr, tau = p.decay || 1.2;
            const parts = p.partials || [1, 0.45, 0.25, 0.12];
            const K = parts.length, env = new Float64Array(K), ks = new Float64Array(K);
            for (let k = 0; k < K; k++) {
                env[k] = parts[k] * vel * (p.gain || 0.14);
                ks[k] = decay(tau / (1 + k * (p.damp === undefined ? 0.8 : p.damp)));
            }
            const n = Math.round((p.len || tau * 3.2) * sr), kA = decay(p.attack || 0.0025), kB = decay(0.07);
            const vr = (p.vibRate || 5.5) / sr, vd = (p.vib || 0) / 12 * 0.693, vOn = 0.3 * sr;
            let j = at(start), atk = 1, bend = (p.bend || 0) / 1200 * 0.693, ph = 0, live = K;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                // Els parcials aguts s'apaguen abans: es deixen de calcular.
                if ((i & 255) === 0) { while (live > 1 && env[live - 1] < 2e-5) live--; if (env[0] < 2e-5) break; }
                atk *= kA; bend *= kB;
                const vib = vd ? vd * Math.min(1, i / vOn) * sin1(vr * i + 0.75) : 0;
                ph += f0 * (1 + vib - bend);
                // sin((k+1)·x) per recurrència: dues consultes a la taula per
                // sample, sigui quin sigui el nombre de parcials.
                const s1 = sin1(ph), c2 = 2 * sin1(ph + 0.25);
                env[0] *= ks[0];
                let sum = env[0] * s1, prev2 = 0, prev1 = s1;
                for (let k = 1; k < live; k++) {
                    const sk = c2 * prev1 - prev2;
                    prev2 = prev1; prev1 = sk;
                    env[k] *= ks[k]; sum += env[k] * sk;
                }
                data[j] += (1 - atk) * sum;
            }
        }
        // Metalls: síntesi harmònica amb atac d’alè i obertura gradual.
        function brass(start, midi, dur, vel, kind) {
            const trumpet = kind === 'trumpet', f = midiHz(midi) / sr;
            const hold = Math.max(0.05, dur), release = trumpet ? 0.09 : 0.14;
            const count = Math.round((hold + release) * sr), attack = trumpet ? 0.018 : 0.045;
            let j = at(start), phase = 0;
            for (let i = 0; i < count; i++, j++) {
                if (j >= length) j -= length;
                const t = i / sr;
                const envelope = Math.min(1, t / attack) * (t <= hold ? 1 : Math.max(0, 1 - (t - hold) / release));
                const vibrato = Math.min(1, t / 0.25) * 0.0025 * sin1(t * (trumpet ? 5.4 : 4.7));
                phase += f * (1 + vibrato);
                const brightness = Math.min(1, t / 0.065);
                const tone = sin1(phase) + (trumpet ? 0.72 : 0.48) * sin1(phase * 2)
                    + brightness * ((trumpet ? 0.48 : 0.22) * sin1(phase * 3) + 0.16 * sin1(phase * 4));
                data[j] += envelope * vel * (trumpet ? 0.048 : 0.062) * tone;
            }
        }
        // Flauta (de bambú o travessera): fonamental amb dos harmònics, alè
        // filtrat, entrada lliscada opcional i vibrato que creix.
        function flute(start, midi, dur, vel, o) {
            const p = o || {};
            const f0 = midiHz(midi) / sr, vr = (p.vibRate || 5) / sr, vd = (p.vib === undefined ? 0.2 : p.vib) / 12 * 0.693;
            const aN = Math.round((p.attack || 0.09) * sr), hold = Math.round(dur * sr), n = hold + Math.round(0.6 * sr);
            const kR = decay(p.release || 0.12), kS = decay(0.06), breath = p.breath === undefined ? 0.12 : p.breath;
            let j = at(start), rel = vel * (p.gain || 0.1), slide = (p.slide || 0) / 1200 * 0.693, ph = 0, lp = 0, hp = 0, prev = 0;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                const attack = i < aN ? (1 - Math.cos(Math.PI * i / aN)) / 2 : 1;
                if (i > hold) rel *= kR;
                slide *= kS;
                const grow = Math.min(1, i / (0.4 * sr));
                ph += f0 * (1 + vd * grow * sin1(vr * i) + slide);
                lp += 0.3 * ((random() * 2 - 1) - lp);
                hp = 0.85 * (hp + lp - prev); prev = lp;
                const tone = sin1(ph) + 0.22 * sin1(2 * ph + 0.1) + 0.07 * sin1(3 * ph + 0.2);
                data[j] += attack * rel * (tone + breath * hp * (0.6 + 0.4 * (1 - grow)));
            }
        }
        // Percussió afinada amb parcials inharmònics: campana de temple,
        // capsa de música, celesta i campanetes.
        function struck(start, midi, vel, ratios, amps, taus, o) {
            const p = o || {};
            const f0 = midiHz(midi) / sr, K = ratios.length;
            const env = new Float64Array(K), ks = new Float64Array(K);
            // Cap parcial per sobre de Nyquist (sonaria com un xiulet replegat).
            for (let k = 0; k < K; k++) { env[k] = f0 * ratios[k] < 0.45 ? amps[k] * vel * (p.gain || 0.1) : 0; ks[k] = decay(taus[k]); }
            const n = Math.round((p.len || Math.max(...taus) * 3.5) * sr), kA = decay(p.attack || 0.0015);
            const tr = (p.trem || 0) / sr;
            let j = at(start), atk = 1, live = K;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                if ((i & 255) === 0) { while (live > 1 && env[live - 1] < 2e-5) live--; if (live === 1 && env[0] < 2e-5) break; }
                atk *= kA;
                let sum = 0;
                for (let k = 0; k < live; k++) { env[k] *= ks[k]; sum += env[k] * sin1(f0 * ratios[k] * i + k * 0.13); }
                data[j] += (1 - atk) * (tr ? sum * (1 - 0.15 * (0.5 + 0.5 * sin1(tr * i))) : sum);
            }
        }
        // Bloc de fusta, cop de vora i tambor de mà: sinus esmorteït amb un
        // bri de soroll a l'atac.
        function block(start, vel, hz, tau, noise = 0.2) {
            const f = hz / sr, kE = decay(tau), kN = decay(0.004), kA = decay(0.0008), n = Math.round(tau * 7 * sr);
            let j = at(start), env = vel * 0.12, nz = noise, atk = 1, lp = 0;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                env *= kE; nz *= kN; atk *= kA;
                lp += 0.5 * ((random() * 2 - 1) - lp);
                data[j] += (1 - atk) * env * (sin1(f * i) + nz * lp);
            }
        }
        // Acordió: dues llengüetes desafinades (musette) amb molts harmònics i
        // una manxa que respira.
        function reed(start, midi, dur, vel, o) {
            const p = o || {};
            const f = midiHz(midi) / sr, cents = (p.detune === undefined ? 7 : p.detune) / 1200 * 0.693;
            const aN = Math.round((p.attack || 0.05) * sr), hold = Math.round(dur * sr), n = hold + Math.round(0.5 * sr);
            const kR = decay(p.release || 0.08), sw = 1.3 / sr;
            let j = at(start), rel = vel * (p.gain || 0.05), pa = 0, pb = 0.21;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                const attack = i < aN ? (1 - Math.cos(Math.PI * i / aN)) / 2 : 1;
                if (i > hold) rel *= kR;
                pa += f * (1 + cents); pb += f * (1 - cents);
                const a1 = sin1(pa), ca = 2 * sin1(pa + 0.25), a2 = ca * a1, a3 = ca * a2 - a1, a4 = ca * a3 - a2;
                const b1 = sin1(pb), cb = 2 * sin1(pb + 0.25), b2 = cb * b1, b3 = cb * b2 - b1;
                const swell = 1 - 0.08 * sin1(sw * i);
                data[j] += attack * rel * swell * (a1 + 0.55 * a2 + 0.4 * a3 + 0.22 * a4 + b1 + 0.5 * b2 + 0.35 * b3);
            }
        }
        // Cruixit de vinil: un fil de soroll i petits espetecs a l'atzar.
        function crackle(start, dur, level) {
            const n = Math.round(dur * sr), kC = decay(0.0012);
            let j = at(start), lp = 0, hp = 0, prev = 0, click = 0;
            for (let i = 0; i < n; i++, j++) {
                if (j >= length) j -= length;
                const r = random();
                if (r < 7 / sr) click = (random() < 0.5 ? -1 : 1) * (0.4 + 0.6 * random());
                click *= kC;
                lp += 0.35 * ((random() * 2 - 1) - lp);
                hp = 0.9 * (hp + lp - prev); prev = lp;
                data[j] += level * (0.25 * hp + click);
            }
        }
        // Marge fix: el pic queda per sota de 0,72 i el volum mitjà és el de
        // la sintonia suau, perquè totes les melodies sonin igual de fort.
        function finish(targetRms) {
            let peak = 0, sum = 0;
            for (let i = 0; i < length; i++) { const v = data[i]; peak = Math.max(peak, Math.abs(v)); sum += v * v; }
            const rms = Math.sqrt(sum / length);
            let k = peak > 0 ? 0.72 / peak : 0;
            if (targetRms && rms > 0) k = Math.min(k, targetRms / rms);
            for (let i = 0; i < length; i++) data[i] *= k;
            return data;
        }
        return { sr, length, data, epiano, pad, strings, bass, vibes, kick, brush, pluck, flute, struck, block, reed, crackle, brass, finish };
    }

    function themeScore(syn) {
        const { epiano, pad, bass, vibes, kick, brush } = syn;
        const beat = THEME.beat, bar = beat * 4, sw = THEME.swing;
        THEME.chords.forEach((chord, b) => {
            const t0 = b * bar;
            chord.notes.forEach((n) => pad(t0, n, bar));
            chord.notes.forEach((n, j) => {
                epiano(t0 + j * 0.012, n + 12, 0.85);
                epiano(t0 + 1.5 * beat + sw + j * 0.01, n + 12, 0.45);
                if (j >= 2) epiano(t0 + 3 * beat, n + 12, 0.34);
            });
            bass(t0, chord.bass, 1);
            bass(t0 + 2 * beat, chord.bass + 7, 0.75);
            bass(t0 + 3.5 * beat + sw, chord.bass + 12, 0.5);
            kick(t0, 1);
            kick(t0 + 2 * beat, 0.7);
            brush(t0 + beat, 0.8, 0.09, false);
            brush(t0 + 3 * beat, 0.8, 0.09, false);
            for (let e = 0; e < 8; e++) {
                const off = e % 2 ? sw : 0;
                brush(t0 + e * beat / 2 + off, e % 2 ? 0.55 : 0.32, 0.022, true);
            }
        });
        THEME.melody.forEach(([b, at, n, dur]) => vibes(b * bar + at * beat, n, dur * beat));
        // La sintonia només s'ajusta pel pic (és la referència de volum).
        return null;
    }
    // Volum mitjà de referència (el de la sintonia suau amb el pic a 0,72).
    const TARGET_RMS = 0.105;

    // ── Jardí oriental ───────────────────────────────────────────────────
    // Escala japonesa «in» (miyako-bushi) sobre re: re · mi♭ · sol · la · si♭.
    // Koto amb arpegis i notes doblegades, flauta de bambú (shakuhachi) amb
    // entrades lliscades, bordó de quinta buida, campana de temple i bloc de
    // fusta. Deu compassos de 3,2 s (75 ppm).
    const ORIENTAL = {
        beat: 0.8,
        // Arpegis de koto per compàs: [corxera, nota]. Notes de l'escala in.
        koto: [
            [[0, 62], [1, 69], [2, 74], [3, 70], [4, 69], [6, 67], [7, 63]],
            [[0, 62], [2, 67], [3, 69], [4, 74], [5, 75], [6, 74]],
            [[0, 57], [1, 62], [2, 67], [3, 69], [4, 70], [6, 69], [7, 67]],
            [[0, 63], [2, 62], [3, 57], [4, 55], [6, 57]],
            [[0, 62], [1, 69], [2, 74], [3, 75], [4, 79], [6, 75], [7, 74]],
            [[0, 62], [1, 67], [2, 70], [3, 69], [4, 67], [6, 63]],
            [[0, 55], [1, 62], [2, 63], [3, 67], [4, 69], [5, 70], [6, 74]],
            [[0, 75], [1, 74], [2, 70], [3, 69], [4, 67], [6, 63], [7, 62]],
            [[0, 57], [2, 62], [3, 63], [4, 67], [6, 69]],
            [[0, 62], [2, 69], [4, 63], [5, 62], [6, 57]]
        ],
        // Flauta: [compàs, temps, nota, durada en temps, lliscada en cents].
        flute: [
            [0, 1, 74, 2.5, -80], [1, 0, 75, 1, 0], [1, 1, 74, 2, -40], [1, 3, 70, 1, 0],
            [2, 0, 69, 3, -60], [3, 0, 67, 1.5, 0], [3, 1.5, 69, 2.5, -50],
            [5, 1, 79, 2, -90], [5, 3, 75, 1, 0], [6, 0, 74, 3, -40], [6, 3, 75, 1, 0],
            [7, 0, 74, 1, 0], [7, 1, 70, 2, -60], [8, 0, 69, 2, -40], [8, 2, 67, 2, 0],
            [9, 0, 62, 3.5, -70]
        ]
    };
    function orientalScore(syn) {
        const beat = ORIENTAL.beat, bar = beat * 4, eighth = beat / 2;
        const kotoTone = { decay: 1.1, partials: [1, 0.55, 0.3, 0.18, 0.08], damp: 1.1, gain: 0.13 };
        ORIENTAL.koto.forEach((notes, b) => {
            const t0 = b * bar;
            notes.forEach(([e, n], k) => {
                // Algunes notes es doblegen cap amunt (oshi-de) i vibren.
                const bent = (b + k) % 4 === 1;
                syn.pluck(t0 + e * eighth, n, k === 0 ? 1 : 0.75, Object.assign({}, kotoTone,
                    { bend: bent ? 70 : 0, vib: bent ? 0.35 : 0.12, vibRate: 6 }));
            });
            // Bordó de quinta buida (re-la) que no s'atura mai.
            syn.pad(t0, 50, bar, 0.016, 1.2);
            syn.pad(t0, 57, bar, 0.012, 1.2);
            // Bloc de fusta suau al tercer temps, tambor de mà al primer.
            syn.block(t0, 0.9, 140, 0.09, 0.1);
            syn.block(t0 + 2 * beat, 0.45, 920, 0.03, 0.3);
            if (b % 2) syn.block(t0 + 3.5 * beat, 0.3, 980, 0.025, 0.3);
        });
        ORIENTAL.flute.forEach(([b, t, n, dur, slide]) => syn.flute(b * bar + t * beat, n, dur * beat - 0.05, 1,
            { slide, breath: 0.32, vib: 0.28, vibRate: 4.6, attack: 0.14, gain: 0.085, release: 0.18 }));
        // Campana de temple: parcials inharmònics llargs.
        [0, 5].forEach(b => syn.struck(b * bar, 62, 1, [1, 2.01, 2.76, 4.07, 5.4], [1, 0.5, 0.42, 0.22, 0.12],
            [4, 2.5, 1.8, 1.1, 0.7], { gain: 0.07, len: 8 }));
        return TARGET_RMS;
    }

    // ── Bossa del tauler ─────────────────────────────────────────────────
    // Bossa nova a 120 ppm: guitarra de niló amb el polze al baix i els acords
    // sincopats, flauta, maraca en semicorxeres i cop de vora seguint la
    // clave. Setze compassos de 2 s: Re m9 · Sol13 · Do7M(9) · La7(♭13), dues voltes.
    const BOSSA = {
        beat: 0.5,
        chords: [
            { root: 38, fifth: 45, notes: [53, 57, 60, 64] },   // Re m9
            { root: 43, fifth: 38, notes: [53, 59, 64, 65] },   // Sol13
            { root: 36, fifth: 43, notes: [52, 55, 59, 62] },   // Do7M(9)
            { root: 45, fifth: 40, notes: [55, 61, 65, 67] }    // La7(♭13)
        ],
        // Cops d'acord per compàs (en corxeres): patró de dos compassos.
        comp: [[0, 3, 6], [2, 5]],
        clave: [[0, 3, 6], [2, 4]],
        // Melodia de flauta: [compàs, corxera, nota, durada en corxeres].
        melody: [
            [0, 1, 76, 2], [0, 3, 74, 1], [0, 4, 72, 3], [1, 0, 71, 2], [1, 2, 74, 2], [1, 4, 77, 4],
            [2, 2, 76, 2], [2, 4, 74, 2], [2, 6, 71, 2], [3, 0, 73, 4], [3, 5, 76, 3],
            [4, 1, 77, 2], [4, 3, 76, 1], [4, 4, 74, 3], [5, 0, 72, 2], [5, 2, 71, 2], [5, 4, 67, 4],
            [6, 0, 71, 3], [6, 3, 72, 1], [6, 4, 74, 4], [7, 2, 73, 6],
            [8, 1, 81, 2], [8, 3, 79, 1], [8, 4, 77, 3], [9, 0, 76, 2], [9, 2, 74, 2], [9, 4, 77, 4],
            [10, 2, 79, 2], [10, 4, 76, 2], [10, 6, 74, 2], [11, 0, 73, 3], [11, 4, 69, 4],
            [12, 1, 74, 2], [12, 3, 76, 1], [12, 4, 77, 3], [13, 0, 76, 2], [13, 2, 74, 2], [13, 4, 71, 4],
            [14, 0, 72, 3], [14, 3, 71, 1], [14, 4, 69, 4], [15, 0, 73, 6]
        ]
    };
    function bossaScore(syn) {
        const beat = BOSSA.beat, bar = beat * 4, eighth = beat / 2;
        const nylon = { decay: 0.9, partials: [1, 0.5, 0.28, 0.14], damp: 1.3, gain: 0.1, attack: 0.004 };
        for (let b = 0; b < 16; b++) {
            const t0 = b * bar, chord = BOSSA.chords[b % 4];
            // Polze: fonamental al primer temps i quinta al tercer.
            syn.pluck(t0, chord.root + 12, 1, { decay: 0.8, partials: [1, 0.6, 0.3], damp: 1, gain: 0.12, attack: 0.004 });
            syn.pluck(t0 + 2 * beat, chord.fifth + 12, 0.85, { decay: 0.8, partials: [1, 0.6, 0.3], damp: 1, gain: 0.12, attack: 0.004 });
            syn.bass(t0, chord.root, 0.4, 0.5);
            syn.bass(t0 + 2 * beat, chord.fifth, 0.32, 0.5);
            // Acords rasguejats (cada corda una mica després de l'anterior).
            BOSSA.comp[b % 2].forEach(e => chord.notes.forEach((n, k) =>
                syn.pluck(t0 + e * eighth + k * 0.008, n + 12, 0.55, nylon)));
            // Coixí molt suau perquè mai no quedi buit.
            chord.notes.forEach(n => syn.pad(t0, n, bar, 0.006, 0.4));
            // Maraca (semicorxeres) i cop de vora (clave).
            for (let s16 = 0; s16 < 8; s16++) syn.brush(t0 + s16 * beat / 2, s16 % 2 ? 0.28 : 0.45, 0.018, true);
            BOSSA.clave[b % 2].forEach(e => syn.block(t0 + e * eighth, 0.45, 1750, 0.012, 0.6));
        }
        BOSSA.melody.forEach(([b, e, n, d]) => syn.flute(b * bar + e * eighth, n, d * eighth - 0.03, 0.9,
            { breath: 0.1, vib: 0.18, vibRate: 5.2, attack: 0.05, gain: 0.07 }));
        return TARGET_RMS;
    }

    // ── Vals de la capsa de música ───────────────────────────────────────
    // Tres temps a 90 ppm: capsa de música a la melodia, pizzicato «um-pa-pa»
    // i cordes llargues. Setze compassos de 2 s en sol major.
    const VALS = {
        beat: 2 / 3,
        chords: [
            { root: 43, notes: [59, 62, 67] },   // Sol
            { root: 40, notes: [59, 64, 67] },   // Mi m
            { root: 36, notes: [60, 64, 67] },   // Do
            { root: 38, notes: [60, 62, 66] },   // Re7
            { root: 43, notes: [59, 62, 67] },   // Sol
            { root: 47, notes: [59, 62, 66] },   // Si m
            { root: 36, notes: [60, 64, 67] },   // Do
            { root: 38, notes: [57, 62, 66] },   // Re
            { root: 40, notes: [59, 64, 67] },   // Mi m
            { root: 45, notes: [60, 64, 69] },   // La m
            { root: 38, notes: [60, 62, 66] },   // Re7
            { root: 43, notes: [59, 62, 67] },   // Sol
            { root: 36, notes: [60, 64, 67] },   // Do
            { root: 36, notes: [60, 63, 67] },   // Do m
            { root: 38, notes: [57, 60, 66] },   // Re7
            { root: 43, notes: [59, 62, 67] }    // Sol
        ],
        // [compàs, temps, nota, durada en temps]
        melody: [
            [0, 0, 79, 2], [0, 2, 78, 1], [1, 0, 76, 2], [1, 2, 79, 1], [2, 0, 84, 2], [2, 2, 83, 1], [3, 0, 81, 3],
            [4, 0, 79, 1], [4, 1, 83, 1], [4, 2, 86, 1], [5, 0, 86, 2], [5, 2, 83, 1], [6, 0, 84, 1], [6, 1, 83, 1], [6, 2, 81, 1],
            [7, 0, 78, 3],
            [8, 0, 79, 2], [8, 2, 83, 1], [9, 0, 84, 2], [9, 2, 81, 1], [10, 0, 78, 1], [10, 1, 81, 1], [10, 2, 84, 1],
            [11, 0, 83, 3], [12, 0, 88, 2], [12, 2, 84, 1], [13, 0, 87, 2], [13, 2, 84, 1], [14, 0, 81, 1], [14, 1, 84, 1],
            [14, 2, 78, 1], [15, 0, 79, 2.5]
        ]
    };
    function valsScore(syn) {
        const beat = VALS.beat, bar = beat * 3;
        const pizz = { decay: 0.28, partials: [1, 0.5, 0.3, 0.15], damp: 0.9, gain: 0.13, attack: 0.003 };
        VALS.chords.forEach((chord, b) => {
            const t0 = b * bar;
            syn.pluck(t0, chord.root + 12, 1, Object.assign({}, pizz, { decay: 0.4, gain: 0.16 }));
            syn.bass(t0, chord.root, 0.5, 0.45);
            [1, 2].forEach(t => chord.notes.forEach((n, k) => syn.pluck(t0 + t * beat + k * 0.006, n, t === 1 ? 0.6 : 0.5, pizz)));
            chord.notes.forEach(n => syn.strings(t0, n, bar, 0.0085, 0.6));
        });
        // Capsa de música: llengüetes metàl·liques (parcials 1 · 3 · 5,8 · 9,2).
        VALS.melody.forEach(([b, t, n, d]) => {
            syn.struck(b * bar + t * beat, n, 1, [1, 3.01, 5.8, 9.2], [1, 0.3, 0.12, 0.05], [Math.min(1.6, 0.6 + d * 0.3), 0.5, 0.25, 0.12],
                { gain: 0.11, trem: 0 });
            // Una octava avall, molt suau, per fer-la més rodona.
            syn.struck(b * bar + t * beat + 0.004, n - 12, 0.4, [1, 2.0, 3.0], [1, 0.25, 0.08], [1.2, 0.5, 0.3], { gain: 0.08 });
        });
        return TARGET_RMS;
    }

    // ── Capvespre ────────────────────────────────────────────────────────
    // Ambient tranquil a 60 ppm: cordes amples, arpa en arpegis de corxeres,
    // campanetes esparses i un baix que respira. Vuit compassos de 4 s:
    // La m(9) · Fa7M · Do · Sol/Si · La m · Fa7M · Re m9 · Mi sus4 → Mi.
    const CAPVESPRE = {
        beat: 1,
        chords: [
            { root: 45, pad: [57, 60, 64, 71], arp: [57, 64, 69, 71, 72, 71, 69, 64] },
            { root: 41, pad: [57, 60, 64, 65], arp: [53, 60, 64, 69, 72, 69, 64, 60] },
            { root: 36, pad: [55, 60, 64, 67], arp: [48, 55, 64, 67, 72, 67, 64, 55] },
            { root: 47, pad: [55, 59, 62, 67], arp: [47, 55, 62, 67, 71, 67, 62, 55] },
            { root: 45, pad: [57, 60, 64, 69], arp: [57, 64, 69, 72, 76, 72, 69, 64] },
            { root: 41, pad: [57, 60, 64, 65], arp: [53, 60, 65, 69, 72, 69, 65, 60] },
            { root: 38, pad: [57, 60, 64, 65], arp: [50, 57, 64, 65, 69, 65, 64, 57] },
            { root: 40, pad: [56, 59, 64, 71], arp: [52, 59, 64, 69, 71, 68, 64, 59] }
        ],
        // Campanetes: [compàs, temps, nota]
        bells: [[0, 1, 88], [0, 2.5, 84], [1, 1.5, 81], [2, 0.5, 84], [2, 2, 88], [3, 1, 86], [3, 3, 83],
            [4, 1, 88], [4, 2.5, 91], [5, 1.5, 89], [6, 0.5, 88], [6, 2, 84], [7, 1, 83], [7, 2.5, 80]]
    };
    function capvespreScore(syn) {
        const beat = CAPVESPRE.beat, bar = beat * 4, eighth = beat / 2;
        const harp = { decay: 1.5, partials: [1, 0.35, 0.18, 0.06], damp: 1.4, gain: 0.11, attack: 0.003 };
        CAPVESPRE.chords.forEach((chord, b) => {
            const t0 = b * bar;
            chord.pad.forEach(n => syn.strings(t0, n, bar, 0.011, 1.4));
            chord.arp.forEach((n, k) => syn.pluck(t0 + k * eighth, n + 12, k % 4 === 0 ? 0.9 : 0.65, harp));
            syn.bass(t0, chord.root, 0.7, 1.4);
            syn.bass(t0 + 2.5 * beat, chord.root + 12, 0.35, 0.8);
        });
        CAPVESPRE.bells.forEach(([b, t, n]) => syn.struck(b * bar + t * beat, n, 0.9, [1, 2.76, 5.4], [1, 0.3, 0.1],
            [1.4, 0.6, 0.3], { gain: 0.07, trem: 3.5 }));
        return TARGET_RMS;
    }

    // ── Havanera del port ────────────────────────────────────────────────
    // Dos per quatre a 75 ppm amb el ritme d'havanera al baix (corxera amb
    // punt, semicorxera i dues corxeres), guitarra als contratemps, acordió a
    // la melodia i un coixí d'acordió molt suau. Vint compassos de 1,6 s en
    // re menor.
    const HAVANERA = {
        beat: 0.8,
        harmony: {
            Dm: { bass: [38, 45], notes: [57, 62, 65] },
            A7: { bass: [45, 40], notes: [55, 61, 64] },
            D7: { bass: [38, 45], notes: [57, 60, 66] },
            Gm: { bass: [43, 50], notes: [55, 58, 62] }
        },
        chords: ['Dm', 'Dm', 'A7', 'A7', 'A7', 'A7', 'Dm', 'Dm', 'D7', 'D7',
            'Gm', 'Gm', 'Dm', 'Dm', 'A7', 'A7', 'Gm', 'A7', 'Dm', 'A7'],
        // [compàs, temps, nota, durada en temps]
        melody: [
            [0, 0, 69, 0.75], [0, 0.75, 70, 0.25], [0, 1, 69, 0.5], [0, 1.5, 67, 0.5], [1, 0, 65, 1], [1, 1, 62, 1],
            [2, 0, 64, 0.75], [2, 0.75, 65, 0.25], [2, 1, 67, 0.5], [2, 1.5, 69, 0.5], [3, 0, 73, 1.5], [3, 1.5, 69, 0.5],
            [4, 0, 70, 1 / 3], [4, 1 / 3, 69, 1 / 3], [4, 2 / 3, 67, 1 / 3], [4, 1, 69, 1], [5, 0, 64, 1], [5, 1, 61, 1],
            [6, 0, 62, 0.75], [6, 0.75, 64, 0.25], [6, 1, 65, 0.5], [6, 1.5, 69, 0.5], [7, 0, 74, 2],
            [8, 0, 72, 0.75], [8, 0.75, 74, 0.25], [8, 1, 72, 0.5], [8, 1.5, 69, 0.5], [9, 0, 66, 1], [9, 1, 69, 1],
            [10, 0, 70, 0.75], [10, 0.75, 69, 0.25], [10, 1, 67, 0.5], [10, 1.5, 70, 0.5], [11, 0, 74, 1.5], [11, 1.5, 70, 0.5],
            [12, 0, 69, 0.75], [12, 0.75, 70, 0.25], [12, 1, 69, 0.5], [12, 1.5, 65, 0.5], [13, 0, 62, 1], [13, 1, 65, 1],
            [14, 0, 64, 1 / 3], [14, 1 / 3, 65, 1 / 3], [14, 2 / 3, 67, 1 / 3], [14, 1, 69, 0.5], [14, 1.5, 73, 0.5],
            [15, 0, 76, 1.5], [15, 1.5, 73, 0.5], [16, 0, 74, 0.75], [16, 0.75, 70, 0.25], [16, 1, 67, 1],
            [17, 0, 69, 0.75], [17, 0.75, 67, 0.25], [17, 1, 64, 1], [18, 0, 62, 2],
            [19, 0, 61, 0.5], [19, 0.5, 64, 0.5], [19, 1, 67, 0.5], [19, 1.5, 69, 0.5]
        ]
    };
    function havaneraScore(syn) {
        const beat = HAVANERA.beat, bar = beat * 2;
        const guitar = { decay: 0.45, partials: [1, 0.5, 0.28, 0.14], damp: 1.2, gain: 0.1, attack: 0.004 };
        const thumb = { decay: 0.7, partials: [1, 0.7, 0.45, 0.25], damp: 0.9, gain: 0.08, attack: 0.004 };
        HAVANERA.chords.forEach((name, b) => {
            const t0 = b * bar, chord = HAVANERA.harmony[name], [root, fifth] = chord.bass;
            // Ritme d'havanera al baix.
            [[0, root, 1], [0.75, root, 0.55], [1, fifth, 0.8], [1.5, fifth, 0.6]].forEach(([t, n, v]) => {
                syn.pluck(t0 + t * beat, n + 12, v, thumb);
                syn.bass(t0 + t * beat, n, v * 0.2, 0.35);
            });
            [1, 1.5].forEach(t => chord.notes.forEach((n, k) => syn.pluck(t0 + t * beat + k * 0.01, n + 12, t === 1 ? 0.6 : 0.45, guitar)));
            chord.notes.forEach(n => syn.reed(t0, n, bar, 0.35, { gain: 0.012, attack: 0.25, release: 0.2, detune: 5 }));
            // Pandereta discreta als contratemps.
            syn.brush(t0 + 0.75 * beat, 0.3, 0.03, true);
            syn.brush(t0 + 1.5 * beat, 0.4, 0.03, true);
        });
        HAVANERA.melody.forEach(([b, t, n, d]) => syn.reed(b * bar + t * beat, n + 12, d * beat - 0.04, 1,
            { gain: 0.04, attack: 0.04, release: 0.1 }));
        return TARGET_RMS;
    }

    // ── Dansa celta ──────────────────────────────────────────────────────
    // Sis per vuit (60 negres amb punt per minut): xiulet irlandès a la
    // melodia, arpa en arpegis de corxeres, bordó de re-la i bodhran.
    // Setze compassos de 2 s en re major.
    const CELTA = {
        beat: 1,
        arps: {
            D: [50, 57, 62, 66, 62, 57], G: [43, 50, 55, 59, 55, 50], A: [45, 52, 57, 61, 57, 52],
            Em: [52, 59, 64, 67, 64, 59], Bm: [47, 54, 59, 62, 59, 54]
        },
        chords: ['D', 'G', 'D', 'A', 'D', 'G', 'Em', 'A', 'Bm', 'G', 'D', 'A', 'Bm', 'G', 'A', 'A'],
        // [compàs, corxera, nota, durada en corxeres]
        whistle: [
            [0, 0, 74, 2], [0, 2, 78, 1], [0, 3, 81, 2], [0, 5, 78, 1], [1, 0, 79, 1], [1, 1, 78, 1], [1, 2, 76, 1], [1, 3, 74, 3],
            [2, 0, 78, 2], [2, 2, 81, 1], [2, 3, 86, 2], [2, 5, 83, 1], [3, 0, 81, 3], [3, 3, 76, 2], [3, 5, 78, 1],
            [4, 0, 74, 2], [4, 2, 78, 1], [4, 3, 81, 2], [4, 5, 83, 1], [5, 0, 86, 1], [5, 1, 83, 1], [5, 2, 79, 1], [5, 3, 83, 2], [5, 5, 81, 1],
            [6, 0, 79, 2], [6, 2, 78, 1], [6, 3, 76, 2], [6, 5, 79, 1], [7, 0, 76, 3], [7, 3, 73, 2], [7, 5, 76, 1],
            [8, 0, 78, 2], [8, 2, 74, 1], [8, 3, 71, 2], [8, 5, 74, 1], [9, 0, 79, 2], [9, 2, 83, 1], [9, 3, 86, 3],
            [10, 0, 81, 2], [10, 2, 78, 1], [10, 3, 74, 2], [10, 5, 78, 1], [11, 0, 76, 3], [11, 3, 81, 3],
            [12, 0, 83, 2], [12, 2, 81, 1], [12, 3, 78, 2], [12, 5, 74, 1], [13, 0, 79, 1], [13, 1, 81, 1], [13, 2, 83, 1], [13, 3, 86, 2], [13, 5, 83, 1],
            [14, 0, 81, 2], [14, 2, 79, 1], [14, 3, 76, 2], [14, 5, 73, 1], [15, 0, 76, 3], [15, 3, 69, 1], [15, 4, 71, 1], [15, 5, 73, 1]
        ]
    };
    function celtaScore(syn) {
        const bar = CELTA.beat * 2, eighth = bar / 6;
        const harp = { decay: 1.2, partials: [1, 0.4, 0.2, 0.08], damp: 1.3, gain: 0.1, attack: 0.003 };
        CELTA.chords.forEach((name, b) => {
            const t0 = b * bar;
            CELTA.arps[name].forEach((n, k) => syn.pluck(t0 + k * eighth, n + 12, k % 3 === 0 ? 0.85 : 0.6, harp));
            // Bordó de re-la que no s'atura mai (com una gaita llunyana).
            syn.reed(t0, 50, bar, 0.5, { gain: 0.01, attack: 0.6, release: 0.5, detune: 3 });
            syn.reed(t0, 57, bar, 0.5, { gain: 0.008, attack: 0.6, release: 0.5, detune: 3 });
            // Bodhran: cop greu als dos temps i fregats suaus entremig.
            syn.block(t0, 1, 95, 0.12, 0.45);
            syn.block(t0 + 3 * eighth, 0.75, 105, 0.1, 0.45);
            [2, 5].forEach(e => syn.block(t0 + e * eighth, 0.35, 180, 0.05, 0.6));
        });
        CELTA.whistle.forEach(([b, e, n, d], k) => syn.flute(b * bar + e * eighth, n, d * eighth - 0.03, 1,
            { breath: 0.12, vib: d >= 3 ? 0.22 : 0.08, vibRate: 5.8, attack: 0.03, gain: 0.075, release: 0.08,
                slide: d >= 2 && k % 3 === 0 ? -70 : 0 }));
        return TARGET_RMS;
    }

    // ── Nocturn ──────────────────────────────────────────────────────────
    // Piano a 60 ppm: la mà esquerra en arpegis de corxeres i la dreta
    // cantant, amb un coixí de cordes molt suau. Vuit compassos de 4 s en
    // la♭ major: La♭ · Fa m · Re♭ · Mi♭7 · La♭ · Do m · Si♭ m7 · Mi♭7.
    const NOCTURN = {
        beat: 1,
        chords: [
            { root: 44, arp: [51, 56, 60, 63, 68, 63, 60, 56], pad: [60, 63, 68] },
            { root: 41, arp: [48, 53, 56, 60, 65, 60, 56, 53], pad: [60, 65, 68] },
            { root: 37, arp: [49, 53, 56, 61, 65, 61, 56, 53], pad: [61, 65, 68] },
            { root: 39, arp: [46, 51, 55, 58, 61, 58, 55, 51], pad: [58, 61, 67] },
            { root: 44, arp: [51, 56, 60, 63, 68, 63, 60, 56], pad: [60, 63, 68] },
            { root: 48, arp: [48, 55, 60, 63, 67, 63, 60, 55], pad: [60, 63, 67] },
            { root: 46, arp: [49, 53, 56, 61, 65, 61, 56, 53], pad: [61, 65, 68] },
            { root: 39, arp: [46, 51, 55, 61, 63, 61, 55, 51], pad: [58, 61, 67] }
        ],
        // [compàs, temps, nota, durada en temps]
        melody: [
            [0, 0, 75, 1.5], [0, 1.5, 77, 0.5], [0, 2, 75, 1], [0, 3, 72, 1],
            [1, 0, 77, 2], [1, 2, 80, 1], [1, 3, 77, 1],
            [2, 0, 77, 1.5], [2, 1.5, 75, 0.5], [2, 2, 73, 1], [2, 3, 72, 1],
            [3, 0, 70, 2], [3, 2, 67, 1], [3, 3, 70, 1],
            [4, 0, 72, 1.5], [4, 1.5, 75, 0.5], [4, 2, 80, 1.5], [4, 3.5, 79, 0.5],
            [5, 0, 79, 2], [5, 2, 75, 1], [5, 3, 72, 1],
            [6, 0, 73, 1], [6, 1, 77, 1], [6, 2, 80, 1], [6, 3, 77, 0.5], [6, 3.5, 73, 0.5],
            [7, 0, 72, 1.5], [7, 1.5, 70, 0.5], [7, 2, 67, 1], [7, 3, 70, 1]
        ]
    };
    function nocturnScore(syn) {
        const beat = NOCTURN.beat, bar = beat * 4, eighth = beat / 2;
        const piano = { decay: 2, partials: [1, 0.55, 0.32, 0.22, 0.14, 0.09, 0.05], damp: 0.7, gain: 0.1, attack: 0.005 };
        NOCTURN.chords.forEach((chord, b) => {
            const t0 = b * bar;
            syn.pluck(t0, chord.root, 0.8, Object.assign({}, piano, { decay: 2.6, gain: 0.08 }));
            chord.arp.forEach((n, k) => syn.pluck(t0 + k * eighth, n + 12, k === 0 ? 0.7 : 0.5, piano));
            chord.pad.forEach(n => syn.strings(t0, n, bar, 0.006, 1.6));
        });
                // La mà dreta, una octava amunt i amb menys parcials (cap per sobre
        // de Nyquist).
        NOCTURN.melody.forEach(([b, t, n, d]) => syn.pluck(b * bar + t * beat, n + 12, 0.95,
            Object.assign({}, piano, { partials: [1, 0.5, 0.25, 0.12], decay: 1.4 + 0.4 * d, gain: 0.15, attack: 0.008 })));
        return TARGET_RMS;
    }

    // ── Illa de marimba ──────────────────────────────────────────────────
    // Calipso a 120 ppm: marimba en ostinato de corxeres, steel drum a la
    // melodia, baix pinçat, maraca i bombo suau. Setze compassos de 2 s en
    // fa major.
    const MARIMBA = {
        beat: 0.5,
        harmony: {
            F: { root: 41, notes: [65, 69, 72] }, Bb: { root: 46, notes: [65, 70, 74] },
            C7: { root: 48, notes: [64, 67, 70] }, Dm: { root: 50, notes: [62, 65, 69] }, Gm: { root: 43, notes: [62, 67, 70] }
        },
        chords: ['F', 'Bb', 'C7', 'F', 'F', 'Bb', 'C7', 'F', 'Bb', 'F', 'C7', 'F', 'Dm', 'Gm', 'C7', 'F'],
        ostinato: [0, 2, 1, 2, 0, 2, 1, 2],
        // [compàs, corxera, nota, durada en corxeres]
        melody: [
            [0, 0, 81, 1], [0, 1, 84, 2], [0, 3, 81, 1], [0, 4, 77, 2], [0, 6, 79, 2],
            [1, 0, 82, 1], [1, 1, 86, 2], [1, 3, 82, 1], [1, 4, 77, 2], [1, 6, 74, 2],
            [2, 0, 76, 1], [2, 1, 79, 2], [2, 3, 82, 1], [2, 4, 81, 2], [2, 6, 79, 2],
            [3, 0, 77, 3], [3, 3, 72, 1], [3, 4, 74, 1], [3, 5, 76, 1], [3, 6, 77, 2],
            [4, 0, 81, 1], [4, 1, 84, 2], [4, 3, 86, 1], [4, 4, 84, 2], [4, 6, 81, 2],
            [5, 0, 82, 1], [5, 1, 86, 2], [5, 3, 89, 1], [5, 4, 86, 2], [5, 6, 82, 2],
            [6, 0, 84, 1], [6, 1, 82, 2], [6, 3, 79, 1], [6, 4, 76, 2], [6, 6, 79, 2],
            [7, 0, 77, 4], [7, 5, 81, 1], [7, 6, 84, 2],
            [8, 0, 86, 1], [8, 1, 82, 2], [8, 3, 86, 1], [8, 4, 89, 2], [8, 6, 86, 2],
            [9, 0, 84, 1], [9, 1, 81, 2], [9, 3, 77, 1], [9, 4, 81, 2], [9, 6, 84, 2],
            [10, 0, 82, 1], [10, 1, 79, 2], [10, 3, 76, 1], [10, 4, 79, 2], [10, 6, 82, 2],
            [11, 0, 81, 3], [11, 3, 77, 1], [11, 4, 72, 4],
            [12, 0, 74, 1], [12, 1, 77, 2], [12, 3, 81, 1], [12, 4, 86, 2], [12, 6, 84, 2],
            [13, 0, 82, 1], [13, 1, 79, 2], [13, 3, 74, 1], [13, 4, 79, 2], [13, 6, 82, 2],
            [14, 0, 84, 1], [14, 1, 82, 2], [14, 3, 79, 1], [14, 4, 76, 2], [14, 6, 72, 2],
            [15, 0, 77, 4], [15, 4, 76, 1], [15, 5, 77, 1], [15, 6, 79, 2]
        ]
    };
    function marimbaScore(syn) {
        const beat = MARIMBA.beat, bar = beat * 4, eighth = beat / 2;
        const thumb = { decay: 0.6, partials: [1, 0.55, 0.3, 0.12], damp: 1, gain: 0.13, attack: 0.004 };
        MARIMBA.chords.forEach((name, b) => {
            const t0 = b * bar, chord = MARIMBA.harmony[name];
            // Marimba: barres de fusta (parcials 1 · 4 · 10) que s'apaguen de pressa.
            MARIMBA.ostinato.forEach((idx, e) => syn.struck(t0 + e * eighth, chord.notes[idx], e % 2 ? 0.6 : 0.85,
                [1, 3.98, 9.9], [1, 0.22, 0.05], [0.5, 0.12, 0.04], { gain: 0.11 }));
            [[0, 0, 1], [1.5, 0, 0.7], [2, 7, 0.85], [3, 0, 0.7]].forEach(([t, iv, v]) => {
                syn.pluck(t0 + t * beat, chord.root + iv + 12, v, thumb);
                syn.bass(t0 + t * beat, chord.root + iv, v * 0.35, 0.35);
            });
            syn.kick(t0, 0.7, 52);
            syn.kick(t0 + 2 * beat, 0.55, 52);
            for (let s16 = 0; s16 < 8; s16++) syn.brush(t0 + s16 * eighth, s16 % 2 ? 0.25 : 0.4, 0.016, true);
            [1, 3].forEach(t => syn.block(t0 + t * beat + eighth, 0.35, 1500, 0.012, 0.5));
        });
        // Steel drum: parcials gairebé harmònics amb una mica de trèmolo.
        MARIMBA.melody.forEach(([b, e, n, d]) => syn.struck(b * bar + e * eighth, n, 1, [1, 2.0, 3.01, 4.16],
            [1, 0.5, 0.22, 0.1], [0.5 + 0.12 * d, 0.35, 0.22, 0.14], { gain: 0.1, trem: 6 }));
        return TARGET_RMS;
    }

    // ── Estudi lo-fi ─────────────────────────────────────────────────────
    // Hip-hop tranquil a 90 ppm: acords de piano elèctric endarrerits, baix
    // rodó, bombo i caixa mandrosos, xarleston amb swing, un vibràfon
    // espaiat i el cruixit d'un vinil. Dotze compassos (2,67 s) en mi♭:
    // Mi♭7M(9) · Do m9 · Fa m9 · Si♭13, tres voltes.
    const LOFI = {
        beat: 2 / 3,
        swing: 0.09,
        chords: [
            { root: 39, notes: [55, 58, 62, 65] },   // Mi♭7M(9)
            { root: 36, notes: [58, 62, 63, 67] },   // Do m9
            { root: 41, notes: [56, 60, 63, 67] },   // Fa m9
            { root: 46, notes: [56, 60, 62, 67] }    // Si♭13
        ],
        // [compàs, temps, nota, durada en temps]
        melody: [
            [0, 0.5, 79, 1], [0, 1.5, 82, 1], [0, 2.5, 84, 1.5], [1, 1, 82, 1], [1, 2, 79, 2],
            [2, 0.5, 77, 1], [2, 1.5, 79, 1], [2, 2.5, 75, 1.5], [3, 2, 74, 1], [3, 3, 77, 1],
            [4, 0.5, 79, 1], [4, 1.5, 82, 1], [4, 2.5, 87, 1.5], [5, 1, 84, 1], [5, 2, 82, 2],
            [6, 0.5, 84, 1], [6, 1.5, 82, 1], [6, 2.5, 79, 1.5], [7, 2, 77, 2],
            [8, 0, 75, 1], [8, 1, 79, 1], [8, 2, 82, 1], [8, 3, 84, 1], [9, 0.5, 87, 1.5], [9, 2, 84, 2],
            [10, 0.5, 82, 1], [10, 1.5, 79, 1], [10, 2.5, 77, 1.5], [11, 1, 79, 1], [11, 2, 77, 1], [11, 3, 74, 1]
        ]
    };
    function lofiScore(syn) {
        const beat = LOFI.beat, bar = beat * 4, sw = LOFI.swing;
        for (let b = 0; b < 12; b++) {
            const t0 = b * bar, chord = LOFI.chords[b % 4];
            chord.notes.forEach((n, k) => {
                syn.epiano(t0 + 0.03 + k * 0.018, n + 12, 0.7);
                syn.epiano(t0 + 2.5 * beat + sw + k * 0.012, n + 12, 0.4);
                syn.pad(t0, n, bar, 0.009, 0.5);
            });
            syn.bass(t0, chord.root, 1, 0.9);
            syn.bass(t0 + 2.5 * beat + sw, chord.root + 7, 0.6, 0.5);
            syn.kick(t0, 1, 50);
            syn.kick(t0 + 2.5 * beat + sw, 0.75, 50);
            if (b % 2) syn.kick(t0 + 1.75 * beat, 0.45, 50);
            // Caixa (escombreta greu amb una mica de cos) als temps dos i quatre.
            [1, 3].forEach(t => { syn.brush(t0 + t * beat + 0.02, 0.9, 0.11, false); syn.block(t0 + t * beat + 0.02, 0.4, 190, 0.05, 0.4); });
            for (let e = 0; e < 8; e++) syn.brush(t0 + e * beat / 2 + (e % 2 ? sw : 0), e % 2 ? 0.3 : 0.45, 0.02, true);
        }
        LOFI.melody.forEach(([b, t, n, d]) => syn.vibes(b * bar + t * beat + sw * (t % 1 ? 1 : 0), n, d * beat));
        syn.crackle(0, MELODY_SECONDS, 0.05);
        return TARGET_RMS;
    }

    const SCORES = { theme: themeScore, oriental: orientalScore, bossa: bossaScore, vals: valsScore, capvespre: capvespreScore,
        havanera: havaneraScore, celta: celtaScore, nocturn: nocturnScore, marimba: marimbaScore, lofi: lofiScore };
    const INSTRUMENTS = ['brass', 'epiano', 'pad', 'strings', 'bass', 'vibes', 'kick', 'brush', 'pluck', 'flute', 'struck', 'block', 'reed', 'crackle'];
    // Mostres d'una melodia (Float32Array, 32 s, a `sampleRate`). No hi ha
    // enregistraments, veus ni xarxa: tot es calcula aquí.
    function samples(melody, sampleRate = 22050, random = Math.random) {
        const composed = composedLoopSpec(melody);
        if (composed) return jingleSamples(composed, sampleRate, random);
        const syn = createSynth(sampleRate, MELODY_SECONDS, random);
        return syn.finish(SCORES[melodyId(melody)](syn));
    }
    // El mateix càlcul a trossos de pocs mil·lisegons (nota a nota), perquè
    // generar una melodia nova a cada partida no deixi la pantalla glaçada.
    // El resultat és idèntic al de samples() amb la mateixa font d'atzar.
    function samplesAsync(melody, sampleRate = 22050, random = Math.random, opts = {}) {
        const composed = composedLoopSpec(melody);
        if (composed) return jingleSamplesAsync(composed, sampleRate, random, opts);
        return renderAsync(SCORES[melodyId(melody)], MELODY_SECONDS, sampleRate, random, opts);
    }
    function renderAsync(scoreFn, seconds, sampleRate, random, opts = {}) {
        const syn = createSynth(sampleRate, seconds, random), jobs = [], score = {};
        INSTRUMENTS.forEach(name => { score[name] = (...args) => { jobs.push(() => syn[name](...args)); }; });
        const target = scoreFn(score);
        const budget = opts.budgetMs || 8, clock = opts.now || (() => Date.now());
        const later = opts.later || (fn => setTimeout(fn, 0));
        return new Promise((resolve, reject) => {
            let k = 0;
            const step = () => {
                try {
                    if (opts.cancelled && opts.cancelled()) { reject(new Error('cancelled')); return; }
                    const t0 = clock();
                    do { jobs[k++](); } while (k < jobs.length && clock() - t0 < budget);
                    if (k < jobs.length) later(step); else resolve(syn.finish(target));
                } catch (err) { reject(err); }
            };
            later(step);
        });
    }

    // ══ Tornades de la lliga ═════════════════════════════════════════════
    // Peces de 30 s que sonen UNA vegada a la pantalla entre partida i partida
    // de la lliga amb rellotge (el compte enrere de 30 s): comencen amb el
    // compte i acaben amb un acord final just quan comença la partida
    // següent. Els cinc estils són ARRANJAMENTS (acompanyament i ritme, a
    // tempo tranquil); la música (tonalitat, tempo, acords, melodia, solista i
    // variant) la compon l'app cada vegada.
    const JINGLE_SECONDS = 30;
    const JINGLES = [
        { id: 'fanfarria', name: 'Passeig de jornada', description: 'marxa tranquil·la: trompa, clarinet o cordes amb timbal suau' },
        { id: 'galop', name: 'Tic-tac del rellotge', description: 'arpegis de marimba, celesta, arpa o vibràfon sobre el tic-tac d’un rellotge' },
        { id: 'rumba', name: 'Rumba de la classificació', description: 'rumba catalana tranquil·la: guitarra, palmes suaus i acordió, flauta o vibràfon' },
        { id: 'funk', name: 'Groove de la jugada', description: 'piano elèctric, baix i bateria suaus, amb vibràfon, flauta o cordes' },
        { id: 'himne', name: 'Himne de la lliga', description: 'cordes, arpa, celesta o trompa, solemne i calmat' }
    ];
    function jingleId(id) { return JINGLES.some(j => j.id === id) ? id : JINGLES[0].id; }
    function jingleInfo(id) { return JINGLES.find(j => j.id === jingleId(id)); }
    function pickJingle(random = Math.random, previous = null) {
        const pool = JINGLES.filter(j => j.id !== previous);
        const list = pool.length ? pool : JINGLES;
        const r = Math.max(0, Math.min(0.999999, Number(random()) || 0));
        return list[Math.floor(r * list.length)].id;
    }
    // Crescendo molt suau al llarg de la peça (0,88 al principi, 1 al final):
    // acompanya, no s'enfila.
    const cresc = (t, end) => 0.88 + 0.12 * Math.min(1, Math.max(0, t / end));
    // Cop final amable: acord llarg, timbal suau, plat fregat i campana.
    function jingleFinal(syn, t, notes, root, o) {
        const p = o || {};
        notes.forEach(n => syn.strings(t, n, p.hold || 1.3, 0.022, 0.12));
        notes.forEach(n => syn.pad(t, n, p.hold || 1.3, 0.012, 0.15));
        syn.bass(t, root, 0.9, 1.0);
        syn.kick(t, 0.6, 44);
        syn.brush(t, 0.45, 0.5, true);
        syn.struck(t, notes[notes.length - 1] + 12, 0.6, [1, 2.76, 5.4], [1, 0.4, 0.15], [1.4, 0.6, 0.25], { gain: 0.05, len: 2.4 });
    }

    // ── El compositor ────────────────────────────────────────────────────
    // Cada tornada és una peça NOVA i tranquil·la: l'app tria la tonalitat,
    // un tempo calmat, l'instrument solista i la variant d'acompanyament, la
    // progressió d'acords (frases A · A' · B i cadència) i compon la melodia
    // amb regles de l'ofici: notes de l'acord als temps forts, passos per
    // l'escala entre mig, salts curts, un contorn de frase, el motiu de la
    // primera frase que torna a la segona i el final a la tònica. Tot surt
    // d'una llavor (un enter): la mateixa llavor dona la mateixa peça.
    function seededRng(seed) {
        let a = (seed >>> 0) || 1;
        return () => {
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    const pickOf = (r, list) => list[Math.floor(r() * list.length) % list.length];
    const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };
    const PC_NAMES = ['do', 'do♯', 're', 'mi♭', 'mi', 'fa', 'fa♯', 'sol', 'la♭', 'la', 'si♭', 'si'];
    const MODE_NAMES = { major: 'major', minor: 'menor', dorian: 'menor' };
    // Progressions (graus 0-6) en frases de quatre compassos.
    const PHRASES = {
        major: {
            a: [[0, 4, 5, 3], [0, 3, 4, 0], [0, 5, 1, 4], [5, 3, 0, 4], [0, 2, 3, 4], [3, 0, 4, 0], [0, 3, 5, 4], [0, 5, 3, 4]],
            b: [[3, 4, 2, 5], [5, 3, 1, 4], [3, 0, 3, 4], [1, 4, 0, 5], [5, 2, 3, 4], [3, 4, 5, 1]]
        },
        minor: {
            a: [[0, 3, 4, 0], [0, 5, 2, 6], [0, 3, 6, 2], [5, 6, 0, 0], [0, 4, 0, 3], [0, 6, 5, 4], [0, 3, 0, 4]],
            b: [[5, 6, 2, 4], [2, 6, 0, 4], [3, 6, 2, 5], [5, 3, 4, 4], [3, 4, 0, 5]]
        },
        dorian: {
            a: [[0, 0, 3, 3], [0, 3, 0, 3], [0, 0, 6, 3], [0, 6, 0, 3]],
            b: [[5, 4, 0, 3], [2, 3, 5, 4], [5, 5, 4, 4]]
        }
    };
    // Ritmes de melodia d'un compàs: [temps, durada]. Predominen les notes
    // llargues: és música per descansar entre partides.
    const RHYTHMS = {
        r1: [[0, 0.5], [0.5, 0.5], [1, 1], [2, 1.5], [3.5, 0.5]],
        r2: [[0, 1], [1, 1], [2, 2]],
        r3: [[0, 1.5], [1.5, 0.5], [2, 2]],
        r4: [[0, 1.5], [1.5, 0.5], [2, 1], [3, 1]],
        r5: [[0, 1], [1, 0.5], [1.5, 0.5], [2, 1], [3, 1]],
        r6: [[0.5, 0.5], [1, 1], [2.5, 0.5], [3, 1]],
        r7: [[0, 2], [2, 2]],
        r8: [[0, 3], [3, 1]],
        r9: [[0.5, 0.5], [1, 1], [2, 2]]
    };
    const CADENCE_RHYTHMS = [RHYTHMS.r2, RHYTHMS.r3, RHYTHMS.r7];
    // Instruments solistes possibles (nom en català per a la pantalla).
    const LEAD_NAMES = {
        flute: 'flauta', vibes: 'vibràfon', epiano: 'piano elèctric', accordion: 'acordió', clarinet: 'clarinet',
        horn: 'trompa', strings: 'cordes', harp: 'arpa', guitar: 'guitarra', marimba: 'marimba', celesta: 'celesta'
    };
    // Cada estil: mode, tonalitats, tempo (durada del temps, s), registres,
    // ritmes de melodia, salt màxim, solistes i nombre de variants
    // d'acompanyament.
    const STYLES = {
        fanfarria: { mode: 'major', keys: [0, 2, 3, 5, 7, 10], beat: [0.6, 0.68], chordBase: 61, seventh: false, mel: [65, 84], maxJump: 3,
            rhythms: ['r2', 'r3', 'r4', 'r5', 'r7', 'r9'], leads: ['horn', 'clarinet', 'strings', 'flute'], variants: 2 },
        galop: { mode: 'minor', keys: [9, 4, 2, 7, 0, 11], beat: [0.58, 0.65], chordBase: 67, seventh: false, mel: null, maxJump: 3,
            rhythms: [], leads: ['marimba', 'celesta', 'harp', 'vibes'], variants: 2 },
        rumba: { mode: 'minor', keys: [9, 4, 2, 7, 11, 5], beat: [0.58, 0.65], chordBase: 55, seventh: false, four: true, mel: [64, 84], maxJump: 3,
            rhythms: ['r1', 'r2', 'r4', 'r5', 'r6', 'r9'], leads: ['accordion', 'flute', 'guitar', 'vibes'], variants: 2 },
        funk: { mode: 'dorian', keys: [4, 9, 2, 7, 0, 5], beat: [0.62, 0.71], chordBase: 59, seventh: true, mel: [69, 86], maxJump: 3,
            rhythms: ['r6', 'r5', 'r9', 'r2', 'r3'], leads: ['vibes', 'epiano', 'flute', 'strings'], variants: 2 },
        himne: { mode: 'major', keys: [0, 2, 5, 7, 10, 3], beat: [0.71, 0.83], chordBase: 59, seventh: false, mel: [65, 84], maxJump: 4,
            rhythms: ['r2', 'r3', 'r7', 'r8', 'r4'], leads: ['strings', 'celesta', 'horn', 'flute'], variants: 2 }
    };
    // Arpegis del rellotge (índexs de l'acord; -1 = silenci): quatre patrons.
    const GALOP_PATTERNS = [[0, 1, 2, 3, 2, 1, 0, -1], [3, 2, 1, 0, 1, 2, 3, -1], [0, 2, 1, 3, 2, 3, 1, -1], [0, 1, 2, 1, 3, 2, 1, -1]];

    // Notes d'un acord (classes de to) sobre un grau de l'escala. El cinquè grau
    // en mode menor és major (sensible), com a la música tonal.
    function chordPcs(tonic, mode, degree, seventh) {
        const sc = SCALES[mode];
        const pcs = [0, 2, 4].concat(seventh ? [6] : []).map(k => (tonic + sc[(degree + k) % 7]) % 12);
        if ((mode === 'minor' || mode === 'dorian') && degree === 4) pcs[1] = (tonic + 11) % 12;
        return pcs;
    }
    function voice(pcs, base, four) {
        const notes = pcs.map(pc => base + ((pc - base) % 12 + 12) % 12).sort((a, b) => a - b);
        if (four && notes.length === 3) notes.push(notes[0] + 12);
        return notes;
    }
    // Acord en estat fonamental (la fonamental a baix): el de l'acord final.
    function voiceRoot(pcs, base) {
        const root = base + ((pcs[0] - base) % 12 + 12) % 12;
        const notes = [root];
        pcs.slice(1).forEach(pc => notes.push(root + ((pc - root) % 12 + 12) % 12));
        notes.sort((x, y) => x - y);
        notes.push(root + 12);
        return notes;
    }
    function bassOf(pc) { return 33 + ((pc - 33) % 12 + 12) % 12; }
    function buildChord(tonic, mode, degree, st, seventh) {
        const pcs = chordPcs(tonic, mode, degree, seventh);
        return { degree, pcs, root: bassOf(pcs[0]), notes: voice(pcs, st.chordBase, !!st.four) };
    }

    // La melodia: una nota per cada cop de ritme. Als temps forts, una nota de
    // l'acord a prop de la direcció de la frase (salts curts); als febles, un
    // pas per l'escala. `dirs` (opcional) repeteix el contorn d'una frase.
    function composePhrase(r, ctx, bars, rhythms, dirs) {
        const out = [], usedDirs = [];
        let di = 0;
        bars.forEach((bar, bi) => {
            const chord = ctx.chords[bar];
            rhythms[bi].forEach(([t, d]) => {
                let dir = dirs && di < dirs.length ? dirs[di] : (ctx.prev > ctx.center + 5 ? -1 : (ctx.prev < ctx.center - 5 ? 1 : (r() < 0.5 ? -1 : 1)));
                di++;
                const strong = t === 0 || t === 2 || d >= 1;
                let n;
                if (strong) {
                    const jump = 1 + Math.floor(r() * ctx.maxJump);
                    n = nearestTone(ctx.prev + dir * jump, chord.pcs, ctx.lo, ctx.hi);
                    if (n === ctx.prev && r() < 0.6) n = nearestTone(ctx.prev + dir * 3, chord.pcs, ctx.lo, ctx.hi);
                } else {
                    n = stepScale(ctx.prev, dir, ctx.scalePcs, chord, ctx.lo, ctx.hi);
                }
                if (n < ctx.lo || n > ctx.hi) { dir = -dir; n = nearestTone(ctx.prev + dir * 2, chord.pcs, ctx.lo, ctx.hi); }
                usedDirs.push(dir);
                out.push([bar, t, n, d]);
                ctx.prev = n;
            });
        });
        return { notes: out, dirs: usedDirs };
    }
    function nearestTone(target, pcs, lo, hi) {
        let best = null;
        for (let n = lo; n <= hi; n++) {
            if (pcs.indexOf(n % 12) < 0) continue;
            if (best === null || Math.abs(n - target) < Math.abs(best - target)) best = n;
        }
        return best === null ? Math.max(lo, Math.min(hi, target)) : best;
    }
    // Un pas per l'escala; sobre l'acord de dominant en menor, amb la sensible.
    function stepScale(from, dir, scalePcs, chord, lo, hi) {
        const pcs = scalePcs.slice();
        chord.pcs.forEach(pc => { if (pcs.indexOf(pc) < 0) pcs.push(pc); });
        let n = from + dir;
        for (let k = 0; k < 3 && pcs.indexOf(((n % 12) + 12) % 12) < 0; k++) n += dir;
        if (n < lo || n > hi) return n < lo ? stepScale(from, 1, scalePcs, chord, lo, hi) : stepScale(from, -1, scalePcs, chord, lo, hi);
        return n;
    }

    // El cop final arriba entre el segon 24,5 i el 26,5 del compte enrere: es
    // calcula quants compassos hi caben al tempo triat i s'hi ajusta el tempo.
    const JINGLE_END = [24.5, 26.5];
    // opts.loop: bucle de fons de 32 s per a la TV (sense cop final; l'últim
    // compàs és la dominant, que torna a la tònica en començar de nou).
    function composeJingle(style, seed, opts) {
        const loop = !!(opts && opts.loop);
        const id = jingleId(style);
        const st = STYLES[id];
        const s = (seed >>> 0) || 1;
        const r = seededRng(s);
        const tonic = pickOf(r, st.keys);
        const mode = st.mode;
        const wanted = st.beat[0] + r() * (st.beat[1] - st.beat[0]);
        const target = loop ? MELODY_SECONDS : JINGLE_END[0] + r() * (JINGLE_END[1] - JINGLE_END[0]);
        const bars = Math.max(6, Math.round(target / (wanted * 4)));
        const beat = target / (bars * 4);
        const lead = pickOf(r, st.leads);
        const variant = Math.floor(r() * st.variants);
        const phrases = PHRASES[mode];
        const a = pickOf(r, phrases.a);
        const a2 = r() < 0.5 ? a : a.slice(0, 2).concat(pickOf(r, phrases.a).slice(2));
        const b = pickOf(r, phrases.b);
        // A, A' (si hi cap), B i la dominant de la cadència.
        const body = bars - 1;
        let degrees;
        if (body >= 8) degrees = a.concat(a2.slice(0, body - 8), b);
        else degrees = a.concat(b.slice(0, Math.max(0, body - 4)));
        // Bucles lents (rumba a 32 s: fins a 14 compassos): A' té com a molt
        // quatre compassos i la B es repeteix fins a omplir-ho. Abans hi
        // faltaven acords i la composició fallava.
        while (degrees.length < body) degrees = degrees.concat(b);
        degrees = degrees.slice(0, body).concat([4]);
        const chords = degrees.map(dg => buildChord(tonic, mode, dg, st, st.seventh || (mode !== 'major' && dg === 4)));
        const finalPcs = chordPcs(tonic, mode, 0, st.seventh);
        const spec = {
            style: id, seed: s, loop, tonic, mode, beat, degrees, lead, variant,
            keyName: PC_NAMES[tonic] + ' ' + MODE_NAMES[mode],
            leadName: LEAD_NAMES[lead],
            chords,
            final: { root: bassOf(tonic), notes: voiceRoot(finalPcs.slice(0, 3), 57), top: nearestTone(st.mel ? st.mel[1] - 6 : 79, [tonic], 72, 88) },
            melody: [], patterns: []
        };
        if (id === 'galop') {
            spec.patterns = chords.map(() => pickOf(r, GALOP_PATTERNS));
            return spec;
        }
        const scalePcs = SCALES[mode].map(i => (tonic + i) % 12);
        const ctx = { chords, scalePcs, lo: st.mel[0], hi: st.mel[1], center: (st.mel[0] + st.mel[1]) / 2, maxJump: st.maxJump };
        ctx.prev = nearestTone(ctx.center - 3, chords[0].pcs, ctx.lo, ctx.hi);
        const rh = n => Array.from({ length: n }, () => RHYTHMS[pickOf(r, st.rhythms)]);
        // Frases: A (el motiu), A' (mateix ritme i contorn sobre els acords
        // nous, si hi cap), B (contrast) i la cadència a l'últim compàs.
        const idx = n => Array.from({ length: n }, (_, k) => k);
        const aLen = Math.min(4, body), a2Len = body >= 8 ? Math.min(aLen, body - 8) : 0, bLen = body - aLen - a2Len;
        const ra = rh(aLen);
        const A = composePhrase(r, ctx, idx(aLen), ra);
        let notes = A.notes;
        if (a2Len) {
            const A2 = composePhrase(r, ctx, idx(a2Len).map(k => aLen + k), ra.slice(0, a2Len), A.dirs);
            notes = notes.concat(A2.notes);
        }
        if (bLen > 0) notes = notes.concat(composePhrase(r, ctx, idx(bLen).map(k => aLen + a2Len + k), rh(bLen)).notes);
        notes = notes.concat(composePhrase(r, ctx, [bars - 1], [pickOf(r, CADENCE_RHYTHMS)]).notes);
        spec.melody = notes;
        return spec;
    }
    // Empremta d'una peça (melodia, harmonia, solista i variant), per no
    // repetir-ne cap.
    function jingleFingerprint(spec) {
        const str = spec.style + '|' + spec.tonic + '|' + spec.lead + '|' + spec.variant + '|' + spec.degrees.join('') + '|'
            + spec.melody.map(m => m[2] + ':' + m[1]).join(',') + '|' + spec.patterns.map(p => p.join('')).join('');
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
        return (h >>> 0).toString(36);
    }
    function jingleTitle(spec) {
        const info = jingleInfo(spec && spec.style);
        return info.name + ' · ' + (spec ? spec.keyName + ' · ' + spec.leadName : '');
    }

    // Instrument solista: una nota.
    function playLead(syn, kind, start, n, dur, v) {
        const d = Math.max(0.12, dur);
        switch (kind) {
            case 'flute': syn.flute(start, n, d, 0.85 * v, { breath: 0.05, vib: 0.18, attack: 0.06, gain: 0.06, release: 0.16 }); break;
            case 'vibes': syn.vibes(start, n, d); break;
            case 'epiano': syn.epiano(start, n, 0.95 * v); break;
            case 'accordion': syn.reed(start, n, d, v, { gain: 0.034, attack: 0.05, release: 0.14, detune: 6 }); break;
            case 'clarinet': syn.reed(start, n, d, v, { gain: 0.03, attack: 0.07, release: 0.16, detune: 1.2 }); break;
            case 'horn':
                syn.reed(start, n, d, 0.7 * v, { gain: 0.026, attack: 0.09, release: 0.18, detune: 2 });
                syn.strings(start, n, d, 0.012 * v, 0.1);
                break;
            case 'strings': syn.strings(start, n, d, 0.026 * v, 0.14); break;
            case 'harp': syn.pluck(start, n, 0.95 * v, { decay: 1.2, partials: [1, 0.5, 0.22, 0.1], damp: 1, gain: 0.11, attack: 0.004 }); break;
            case 'guitar': syn.pluck(start, n, 0.95 * v, { decay: 1.0, partials: [1, 0.5, 0.28, 0.14], damp: 1.3, gain: 0.12, attack: 0.004, vib: 0.1 }); break;
            case 'marimba': syn.struck(start, n, v, [1, 3.98, 9.9], [1, 0.22, 0.05], [0.6, 0.12, 0.04], { gain: 0.11 }); break;
            case 'celesta': syn.struck(start, n, v, [1, 2, 3.01, 4.2], [1, 0.35, 0.12, 0.06], [0.9, 0.4, 0.2, 0.1], { gain: 0.08 }); break;
            default: syn.flute(start, n, d, 0.85 * v, { gain: 0.06 });
        }
    }

    // ── Passeig de jornada ───────────────────────────────────────────────
    // Marxa tranquil·la: el solista sobre acords de cordes i trompes (dues
    // variants: cops suaus o acords llargs), baix i timbal suau.
    function fanfarriaScore(syn, spec) {
        const beat = spec.beat, bar = beat * 4, end = spec.chords.length * bar;
        const cr = spec.loop ? () => 1 : cresc;
        const brass = { gain: 0.014, attack: 0.06, release: 0.12, detune: 2 };
        spec.chords.forEach((chord, b) => {
            const t0 = b * bar, v = cr(t0, end);
            if (spec.variant === 0) {
                [[0, 0.8, 0.9], [2, 1.6, 0.75]].forEach(([t, d, vel]) =>
                    chord.notes.forEach(n => syn.reed(t0 + t * beat, n - 12, d * beat, vel * v, brass)));
            } else {
                chord.notes.forEach(n => syn.reed(t0, n - 12, bar - 0.1, 0.8 * v, Object.assign({}, brass, { attack: 0.3 })));
            }
            chord.notes.forEach(n => syn.strings(t0, n, bar, 0.009, 0.5));
            syn.bass(t0, chord.root, 0.75 * v, 0.7);
            syn.bass(t0 + 2 * beat, chord.root + 7, 0.5 * v, 0.6);
            syn.kick(t0, 0.55 * v, 45);
            [1, 3].forEach(t => syn.brush(t0 + t * beat, 0.35 * v, 0.07, false));
        });
        spec.melody.forEach(([b, t, n, d]) => {
            const start = b * bar + t * beat;
            playLead(syn, spec.lead, start, n, d * beat - 0.04, cr(start, end));
        });
        if (!spec.loop) {
            jingleFinal(syn, end, spec.final.notes, spec.final.root, { hold: 1.4 });
            playLead(syn, spec.lead, end, spec.final.top, 1.4, 1);
        }
        return TARGET_RMS;
    }

    // ── Tic-tac del rellotge ─────────────────────────────────────────────
    // Arpegis tranquils del solista (marimba, celesta, arpa o vibràfon) amb
    // el baix i acords de pizzicato; a la variant 0, el tic-tac del rellotge.
    // Abans del final, un carilló suau.
    function galopScore(syn, spec) {
        const beat = spec.beat, bar = beat * 4, eighth = beat / 2, end = spec.chords.length * bar;
        const cr = spec.loop ? () => 1 : cresc;
        const pizz = { decay: 0.45, partials: [1, 0.5, 0.25, 0.1], damp: 1.2, gain: 0.09, attack: 0.004 };
        spec.chords.forEach((chord, b) => {
            const t0 = b * bar, v = cr(t0, end);
            const tones = chord.notes.slice(0, 3).concat([chord.notes[0] + 12]);
            [0, 2].forEach((t, k) => {
                syn.pluck(t0 + t * beat, chord.root + (k ? 7 : 0) + 12, 0.75 * v, pizz);
                syn.bass(t0 + t * beat, chord.root + (k ? 7 : 0), 0.4 * v, 0.4);
            });
            [1, 3].forEach(t => chord.notes.forEach((n, k) => syn.pluck(t0 + t * beat + k * 0.008, n - 12, 0.4 * v, pizz)));
            chord.notes.forEach(n => syn.pad(t0, n, bar, 0.006, 0.5));
            spec.patterns[b].forEach((idx, e) => {
                if (idx < 0) return;
                playLead(syn, spec.lead, t0 + e * eighth, tones[idx], (e === 6 ? 2 : 1) * eighth - 0.02, (e % 2 ? 0.6 : 0.75) * v);
            });
            if (spec.variant === 0) for (let t = 0; t < 4; t++) syn.block(t0 + t * beat, 0.25, t % 2 ? 1450 : 1900, 0.008, 0.5);
        });
        if (!spec.loop) {
            // Carilló suau (tres notes de l'acord final, avall).
            spec.final.notes.slice(1).reverse().forEach((n, k) => syn.struck(end - bar + 2 * beat + k * beat * 0.5, n + 24, 0.5,
                [1, 2.76, 5.4], [1, 0.35, 0.12], [0.8, 0.3, 0.1], { gain: 0.045 }));
            jingleFinal(syn, end, spec.final.notes, spec.final.root, { hold: 1.2 });
            playLead(syn, spec.lead, end, spec.final.top, 1.2, 1);
        }
        return TARGET_RMS;
    }

    // ── Rumba de la classificació ────────────────────────────────────────
    // Rumba catalana tranquil·la: guitarra amb el ventilador (dues variants:
    // sencer o mig), palmes suaus, bongos discrets, baix i el solista.
    const RUMBA_STRUMS = [
        [[0, 1, false], [2, 0.5, true], [3, 0.7, false], [4, 0.9, false], [6, 0.5, true], [7, 0.7, false]],
        [[0, 1, false], [3, 0.65, true], [4, 0.85, false], [7, 0.6, true]]
    ];
    function rumbaScore(syn, spec) {
        const beat = spec.beat, bar = beat * 4, eighth = beat / 2, end = spec.chords.length * bar;
        const cr = spec.loop ? () => 1 : cresc;
        const guitar = { decay: 0.4, partials: [1, 0.55, 0.3, 0.15], damp: 1.3, gain: 0.075, attack: 0.004 };
        const thumb = { decay: 0.7, partials: [1, 0.6, 0.3], damp: 1, gain: 0.1, attack: 0.004 };
        spec.chords.forEach((chord, b) => {
            const t0 = b * bar, v = cr(t0, end);
            RUMBA_STRUMS[spec.variant % 2].forEach(([e, vel, up]) => {
                const notes = up ? chord.notes.slice().reverse() : chord.notes;
                notes.forEach((n, k) => syn.pluck(t0 + e * eighth + k * 0.011, n, vel * v, guitar));
                if (up) syn.brush(t0 + e * eighth, 0.22 * v, 0.015, false);
            });
            [[0, 0], [2, 7], [3.5, 0]].forEach(([t, iv], k) => {
                syn.pluck(t0 + t * beat, chord.root + iv + 12, (k === 2 ? 0.5 : 0.8) * v, thumb);
                syn.bass(t0 + t * beat, chord.root + iv, 0.4 * v, 0.4);
            });
            [1, 3].forEach(t => syn.brush(t0 + t * beat, 0.5 * v, 0.035, true));
            [[0.5, 480], [1.5, 330], [2.5, 480], [3.5, 330]].forEach(([t, hz]) => syn.block(t0 + t * beat, 0.35 * v, hz, 0.06, 0.2));
        });
        spec.melody.forEach(([b, t, n, d]) => {
            const start = b * bar + t * beat;
            playLead(syn, spec.lead, start, n, d * beat - 0.04, cr(start, end));
        });
        if (!spec.loop) {
            jingleFinal(syn, end, spec.final.notes, spec.final.root, { hold: 1.1 });
            spec.final.notes.forEach((n, k) => syn.pluck(end + k * 0.014, n, 0.9, guitar));
            playLead(syn, spec.lead, end, spec.final.top, 1.2, 1);
        }
        return TARGET_RMS;
    }

    // ── Groove de la jugada ──────────────────────────────────────────────
    // Groove tranquil: acords de piano elèctric (dues variants de cops), baix
    // (dues línies), bombo, caixa i xarleston suaus, i el solista.
    const FUNK_STABS = [[0, 1.5, 2.5], [0, 0.75, 2, 3.25]];
    const FUNK_BASS = [
        [[0, 0, 1], [1.5, 7, 0.7], [2, 12, 0.6], [3, 10, 0.6]],
        [[0, 0, 1], [0.75, 0, 0.6], [2, 7, 0.8], [3.5, 12, 0.6]]
    ];
    function funkScore(syn, spec) {
        const beat = spec.beat, bar = beat * 4, eighth = beat / 2, end = spec.chords.length * bar;
        const cr = spec.loop ? () => 1 : cresc;
        spec.chords.forEach((chord, b) => {
            const t0 = b * bar, v = cr(t0, end);
            FUNK_STABS[spec.variant % 2].forEach((t, k) => chord.notes.forEach((n, j) => syn.epiano(t0 + t * beat + j * 0.008, n, (k === 0 ? 0.5 : 0.36) * v)));
            FUNK_BASS[spec.variant % 2].forEach(([t, iv, vel]) => syn.bass(t0 + t * beat, chord.root + iv, vel * 0.85 * v, 0.35));
            [0, 2.5].forEach((t, k) => syn.kick(t0 + t * beat, (k ? 0.45 : 0.65) * v, 50));
            [1, 3].forEach(t => { syn.brush(t0 + t * beat, 0.55 * v, 0.1, false); syn.block(t0 + t * beat, 0.25 * v, 200, 0.05, 0.3); });
            for (let k = 0; k < 8; k++) syn.brush(t0 + k * eighth, (k % 2 ? 0.16 : 0.24) * v, 0.016, true);
        });
        spec.melody.forEach(([b, t, n, d]) => {
            const start = b * bar + t * beat;
            playLead(syn, spec.lead, start, n, d * beat - 0.04, cr(start, end));
        });
        if (!spec.loop) {
            jingleFinal(syn, end, spec.final.notes, spec.final.root, { hold: 1.2 });
            spec.final.notes.forEach((n, j) => syn.epiano(end + j * 0.012, n + 12, 0.6));
            playLead(syn, spec.lead, end, spec.final.top, 1.4, 1);
        }
        return TARGET_RMS;
    }

    // ── Himne de la lliga ────────────────────────────────────────────────
    // Solemne i calmat: cordes, arpa en arpegis (dues variants: amunt i avall
    // o trencat), timbal suau i el solista.
    const HIMNE_ARPS = [[0, 1, 2, 3, 2, 1, 2, 3], [0, 2, 1, 3, 1, 2, 0, 2]];
    function himneScore(syn, spec) {
        const beat = spec.beat, bar = beat * 4, eighth = beat / 2, end = spec.chords.length * bar;
        const cr = spec.loop ? () => 1 : cresc;
        const harp = { decay: 1.2, partials: [1, 0.5, 0.22, 0.1], damp: 1, gain: 0.07, attack: 0.004 };
        spec.chords.forEach((chord, b) => {
            const t0 = b * bar, v = cr(t0, end);
            chord.notes.forEach(n => { syn.strings(t0, n - 12, bar, 0.011 * v, 0.6); syn.pad(t0, n, bar, 0.008, 0.6); });
            const tones = chord.notes.slice(0, 3).concat([chord.notes[0] + 12]);
            HIMNE_ARPS[spec.variant % 2].forEach((idx, e) => syn.pluck(t0 + e * eighth, tones[idx], (e === 0 ? 0.8 : 0.5) * v, harp));
            syn.bass(t0, chord.root, 0.75 * v, 1.1);
            syn.kick(t0, 0.5 * v, 44);
        });
        if (!spec.loop) for (let k = 0; k < 8; k++) syn.kick(end - bar / 2 + k * bar / 16, 0.2 + 0.03 * k, 46);
        spec.melody.forEach(([b, t, n, d]) => {
            const start = b * bar + t * beat;
            playLead(syn, spec.lead, start, n, d * beat - 0.05, cr(start, end));
        });
        if (!spec.loop) {
            jingleFinal(syn, end, spec.final.notes, spec.final.root, { hold: 1.0 });
            playLead(syn, spec.lead, end, spec.final.top, 1.2, 1);
        }
        return TARGET_RMS;
    }

    const JINGLE_SCORES = { fanfarria: fanfarriaScore, galop: galopScore, rumba: rumbaScore, funk: funkScore, himne: himneScore };
    // Entrada i sortida: un esvaïment molt curt al principi i un de llarg al
    // final, perquè la peça s'acabi sense tall encara que l'acord final ressoni.
    function shapeJingle(data, sampleRate) {
        const inN = Math.round(0.03 * sampleRate), outStart = Math.round((JINGLE_SECONDS - 1.2) * sampleRate);
        for (let i = 0; i < inN && i < data.length; i++) data[i] *= i / inN;
        const outN = data.length - outStart;
        for (let i = outStart; i < data.length; i++) data[i] *= 0.5 + 0.5 * Math.cos(Math.PI * (i - outStart) / outN);
        return data;
    }
    // `spec` és una peça composta (composeJingle) o el nom d'un estil (es
    // compon amb una llavor nova).
    function asSpec(spec) {
        return spec && typeof spec === 'object' ? spec : composeJingle(spec, Math.floor(Math.random() * 4294967295) + 1);
    }
    // Les tornades (30 s) s'esvaeixen al final; els bucles de la TV (32 s)
    // es repeteixen sense tall, sense esvaïment.
    function jingleSamples(spec, sampleRate = 22050, random = Math.random) {
        const sp = asSpec(spec);
        const syn = createSynth(sampleRate, sp.loop ? MELODY_SECONDS : JINGLE_SECONDS, random);
        const data = syn.finish(JINGLE_SCORES[sp.style](syn, sp));
        return sp.loop ? data : shapeJingle(data, sampleRate);
    }
    function jingleSamplesAsync(spec, sampleRate = 22050, random = Math.random, opts = {}) {
        const sp = asSpec(spec);
        return renderAsync(syn => JINGLE_SCORES[sp.style](syn, sp), sp.loop ? MELODY_SECONDS : JINGLE_SECONDS, sampleRate, random, opts)
            .then(data => sp.loop ? data : shapeJingle(data, sampleRate));
    }

    // ── Música composta a la TV ──────────────────────────────────────────
    // Identificador d'un bucle compost: «c:estil:llavor». El reproductor de
    // fons el tracta com qualsevol melodia (melodyId, melodyInfo, samples).
    function composedMelodyId(style, seed) { return 'c:' + jingleId(style) + ':' + ((seed >>> 0) || 1); }
    function parseComposedId(id) {
        const m = /^c:([a-z]+):(\d+)$/.exec(String(id || ''));
        if (!m || !JINGLES.some(j => j.id === m[1])) return null;
        return { style: m[1], seed: (Number(m[2]) >>> 0) || 1 };
    }
    function composedLoopSpec(id) {
        const p = parseComposedId(id);
        return p ? composeJingle(p.style, p.seed, { loop: true }) : null;
    }
    // Un bucle nou per a cada partida de la TV, d'un estil diferent de l'anterior.
    function composeMelodyId(random = Math.random, previous = null) {
        const prev = parseComposedId(previous);
        const style = pickJingle(random, prev ? prev.style : null);
        return composedMelodyId(style, Math.floor(random() * 4294967295) + 1);
    }

    // ── Registre de la música composta ───────────────────────────────────
    // Cada peça es pot tornar a generar exactament amb l'estil i la llavor:
    // el registre només desa això (i on va sonar, quan i si és preferida),
    // uns 90 bytes per peça; el so no es desa mai. Per això es poden
    // conservar les 200 darreres (uns 18 kB) i totes les preferides (fins a
    // 100). La pantalla en mostra les 5 darreres a la vista i la resta,
    // ordenada (registryGroups).
    const REGISTRY_KEY = 'eltauler_composed_music';
    const REGISTRY_RECENT = 200, REGISTRY_FAVS = 100, REGISTRY_LATEST = 5;
    function storageOf(storage) {
        if (storage) return storage;
        try { return root && root.localStorage ? root.localStorage : null; } catch (err) { return null; }
    }
    function registryList(storage) {
        const st = storageOf(storage);
        if (!st) return [];
        try {
            const raw = JSON.parse(st.getItem(REGISTRY_KEY) || '[]');
            return Array.isArray(raw) ? raw.filter(e => e && JINGLES.some(j => j.id === e.style) && Number(e.seed) > 0) : [];
        } catch (err) { return []; }
    }
    function registrySave(list, storage) {
        const st = storageOf(storage);
        if (!st) return;
        const favs = list.filter(e => e.fav).slice(0, REGISTRY_FAVS);
        const rest = list.filter(e => !e.fav).slice(0, REGISTRY_RECENT);
        const keep = list.filter(e => favs.includes(e) || rest.includes(e));
        try { st.setItem(REGISTRY_KEY, JSON.stringify(keep)); } catch (err) {}
    }
    function registryKey(e) { return e.style + ':' + e.seed + ':' + (e.loop ? 'b' : 't'); }
    // entry = { where: 'lliga' | 'tv', style, seed, loop, at }
    function registerComposition(entry, storage) {
        if (!entry || !JINGLES.some(j => j.id === entry.style)) return null;
        const e = { where: entry.where === 'tv' ? 'tv' : 'lliga', style: entry.style, seed: (entry.seed >>> 0) || 1,
            loop: !!entry.loop, at: entry.at || Date.now(), fav: false };
        const list = registryList(storage);
        const old = list.findIndex(x => registryKey(x) === registryKey(e));
        if (old >= 0) { e.fav = !!list[old].fav; list.splice(old, 1); }
        list.unshift(e);
        registrySave(list, storage);
        return e;
    }
    function toggleFavourite(key, storage) {
        const list = registryList(storage);
        const e = list.find(x => registryKey(x) === key);
        if (!e) return null;
        e.fav = !e.fav;
        registrySave(list, storage);
        return e.fav;
    }
    // Totes les peces del registre es tornen a generar EN BUCLE, sense final
    // (també les tornades antigues de la lliga, que abans acabaven amb un acord).
    function registrySpec(e) { return composeJingle(e.style, e.seed, { loop: true }); }
    function dayKey(ts) {
        const d = new Date(ts);
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    // Historial ordenat: les 5 darreres, les preferides i l'arxiu per dies
    // (del més nou al més antic). Cada peça surt en un sol lloc.
    function registryGroups(list, now) {
        const all = (Array.isArray(list) ? list : []).filter(Boolean).slice().sort((a, b) => (b.at || 0) - (a.at || 0));
        const latest = all.slice(0, REGISTRY_LATEST);
        const favs = all.slice(REGISTRY_LATEST).filter(e => e.fav);
        const rest = all.slice(REGISTRY_LATEST).filter(e => !e.fav);
        const t = typeof now === 'number' ? now : Date.now();
        const today = dayKey(t), yesterday = dayKey(t - 86400000);
        const days = [];
        rest.forEach(e => {
            const k = dayKey(e.at || 0);
            let g = days.length ? days[days.length - 1] : null;
            if (!g || g.day !== k) { g = { day: k, label: k === today ? 'Avui' : (k === yesterday ? 'Ahir' : null), items: [] }; days.push(g); }
            g.items.push(e);
        });
        return { latest, favs, days };
    }

    // ── Baixada en MP3 ───────────────────────────────────────────────────
    // La peça és un bucle de 32 s: el fitxer en porta unes quantes voltes
    // (per defecte quatre, uns 2 minuts) i s'esvaeix només als darrers segons
    // perquè el fitxer no acabi amb un tall.
    const EXPORT_RATE = 22050;
    function exportSamples(spec, opts) {
        const o = opts || {};
        const sp = asSpec(spec);
        const loopSpec = sp.loop ? sp : composeJingle(sp.style, sp.seed, { loop: true });
        const cycles = Math.max(1, Math.min(8, Math.round(o.cycles || 4)));
        const fade = Math.max(0, Number(o.fadeSeconds) >= 0 ? Number(o.fadeSeconds) : 3);
        const gen = o.generate || jingleSamplesAsync;
        return Promise.resolve(gen(loopSpec, EXPORT_RATE, o.random || Math.random, { cancelled: o.cancelled })).then(cycle => {
            if (!cycle) return null;
            const out = new Float32Array(cycle.length * cycles);
            for (let c = 0; c < cycles; c++) out.set(cycle, c * cycle.length);
            const n = Math.min(out.length, Math.round(fade * EXPORT_RATE));
            for (let i = 0; i < n; i++) out[out.length - n + i] *= Math.cos((i / n) * Math.PI / 2);
            return out;
        });
    }
    // Codifica a MP3 amb lamejs (es carrega només quan cal). Mono, 22.050 Hz,
    // 64 kbps: uns 0,5 MB per minut. Treballa a trossos perquè la pantalla no
    // es quedi encallada; opts = { kbps, onProgress(0-1), cancelled() }.
    function encodeMp3(samples, lame, opts) {
        const o = opts || {};
        if (!lame || typeof lame.Mp3Encoder !== 'function') return Promise.reject(new Error('no-encoder'));
        const enc = new lame.Mp3Encoder(1, EXPORT_RATE, o.kbps || 64);
        const pcm = new Int16Array(samples.length);
        for (let i = 0; i < samples.length; i++) {
            const v = Math.max(-1, Math.min(1, samples[i]));
            pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
        }
        const parts = [];
        const BLOCK = 1152, PER_SLICE = 1152 * 60;
        let pos = 0;
        return new Promise((resolve, reject) => {
            const step = () => {
                if (o.cancelled && o.cancelled()) { reject(new Error('cancelled')); return; }
                try {
                    const end = Math.min(pcm.length, pos + PER_SLICE);
                    for (; pos < end; pos += BLOCK) {
                        const buf = enc.encodeBuffer(pcm.subarray(pos, Math.min(end, pos + BLOCK)));
                        if (buf && buf.length) parts.push(new Uint8Array(buf));
                    }
                    if (typeof o.onProgress === 'function') o.onProgress(pos / pcm.length);
                    if (pos < pcm.length) { setTimeout(step, 0); return; }
                    const tail = enc.flush();
                    if (tail && tail.length) parts.push(new Uint8Array(tail));
                    resolve(parts);
                } catch (err) { reject(err); }
            };
            step();
        });
    }
    // Nom del fitxer: «El Tauler - Rumba de la classificacio - fa menor - vibrafon.mp3».
    // Sense accents: amb lletres no ASCII alguns navegadors canvien el nom
    // del fitxer per «download».
    function mp3FileName(spec) {
        const sp = asSpec(spec);
        const title = jingleTitle(sp).replace(/ · /g, ' - ').replace(/·/g, '.');
        const ascii = ('El Tauler - ' + title).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[’']/g, '').replace(/[^\x20-\x7e]/g, '');
        return ascii.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim() + '.mp3';
    }

    // Reproductor d'una peça composta: en bucle si la peça ho és (totes les noves),
    // fins que s'atura. Té el seu propi
    // context d'àudio i respecta l'interruptor general de la música.
    // env = { createContext, generate(id, sampleRate, random, opts) → Promise }
    const JINGLE_LEVEL = 0.8;
    function createJinglePlayer(env = {}) {
        let context = null, entry = null, token = 0, cached = null;
        const Ctor = root && (root.AudioContext || root.webkitAudioContext);
        const generate = env.generate || jingleSamplesAsync;
        const supported = !!(env.createContext || Ctor);
        function ensureContext() {
            if (!context || context.state === 'closed') context = env.createContext ? env.createContext() : new Ctor();
            return context;
        }
        function stop(fade) {
            token++;
            if (!entry) return;
            const e = entry;
            entry = null;
            try {
                if (fade && context) {
                    e.gain.gain.setTargetAtTime(0, context.currentTime, 0.15);
                    e.source.stop(context.currentTime + 0.9);
                } else e.source.stop();
            } catch (err) {}
        }
        const api = {
            supported: () => supported,
            // spec: peça composta (composeJingle). opts = { volume (0-100),
            // startedAt() (s des del principi) }. Retorna una promesa: true si
            // ha començat a sonar.
            play(spec, opts) {
                const o = opts || {};
                stop(true);
                const my = ++token;
                const sp = asSpec(spec);
                const jid = sp.style + ':' + sp.seed;
                if (!allowed || !supported || !(o.volume > 0)) return Promise.resolve(false);
                let ctx;
                try { ctx = ensureContext(); } catch (err) { return Promise.resolve(false); }
                const resumed = ctx.state === 'running' ? Promise.resolve() : Promise.resolve(ctx.resume()).catch(() => {});
                const data = cached && cached.id === jid ? Promise.resolve(cached.data)
                    : Promise.resolve().then(() => generate(sp, 22050, Math.random, { cancelled: () => my !== token }))
                        .then(d => { cached = { id: jid, data: d }; return d; });
                return Promise.all([data, resumed]).then(([samples]) => {
                    if (my !== token || !allowed) return false;
                    const started = typeof o.startedAt === 'function' ? o.startedAt() : (o.offset || 0);
                    const length = samples.length / 22050;
                    // En bucle no hi ha final: el punt d'inici dona la volta.
                    const offset = sp.loop ? (Math.max(0, started) % length) : Math.max(0, Math.min(JINGLE_SECONDS - 0.5, started));
                    const buffer = ctx.createBuffer(1, samples.length, 22050);
                    buffer.getChannelData(0).set(samples);
                    const source = ctx.createBufferSource(), gain = ctx.createGain();
                    source.buffer = buffer;
                    // Les peces compostes sonen en bucle fins que s'aturen.
                    source.loop = !!sp.loop;
                    gain.gain.value = 0;
                    source.connect(gain); gain.connect(ctx.destination);
                    source.start(0, offset);
                    gain.gain.setTargetAtTime(Math.min(1, o.volume / 100) * JINGLE_LEVEL, ctx.currentTime, 0.04);
                    const mine = { source, gain, id: sp.style, spec: sp };
                    entry = mine;
                    source.onended = () => {
                        if (entry === mine) entry = null;
                        try { source.disconnect(); gain.disconnect(); } catch (err) {}
                        if (typeof o.onEnded === 'function') { try { o.onEnded(); } catch (err) {} }
                    };
                    return true;
                }).catch(() => false);
            },
            stop,
            // Pestanya amagada: la tornada s'atura on és i continua en tornar.
            pause() { try { if (context && context.state === 'running') context.suspend(); } catch (err) {} },
            resume() { try { if (context && context.state === 'suspended') context.resume(); } catch (err) {} },
            playing() { return entry ? entry.id : null; },
            // La peça que sona (amb la tonalitat i la llavor).
            current() { return entry ? entry.spec : null; },
            dispose() {
                stop();
                cached = null;
                const ctx = context; context = null;
                try { if (ctx && ctx.close) Promise.resolve(ctx.close()).catch(() => {}); } catch (err) {}
            }
        };
        return api;
    }

    // Nivell màxim de la música (amb el volum al 100 %): deixa el fons uns
    // 20 dB per sota de Matxa amb el volum per defecte (20 %).
    const LEVEL = 0.35;
    // Mentre parla la veu, el fons baixa a aquesta fracció (com a la ràdio) i
    // torna a pujar a poc a poc quan calla.
    const DUCK = 0.45;
    // Només es guarda la melodia que sona (cada una ocupa uns 2,8 MB).
    let cache = null;
    // Interruptor general de la música (Configuració › Veus de lectura): si
    // s'apaga, cap reproductor no sona. Els reproductors vius es registren
    // perquè el canvi s'apliqui al moment.
    let allowed = true;
    const players = new Set();
    function setAllowed(value) {
        allowed = !!value;
        players.forEach(p => { try { p._reconcile(true); } catch (err) {} });
    }
    function isAllowed() { return allowed; }
    // Algun reproductor (llevat de `except`) sona ara mateix?
    function othersPlaying(except) {
        for (const p of players) if (p !== except && p.status() === 'playing') return true;
        return false;
    }
    // env = { createContext, random, sync, onChange(),
    //         generate(melody, sampleRate, random, opts) → Promise }
    // Amb `sync` (o una font d'atzar pròpia) la melodia es genera de cop.
    function createPlayer(env = {}) {
        let context = null, current = null, wanted = normalize(), melody = MELODIES[0].id, active = false, failed = false, ducked = false;
        let cachedBuffer = null, cachedMelody = null, pending = null;
        const sync = !!(env.sync || (env.random && env.random !== Math.random));
        const generate = env.generate || samplesAsync;
        const level = () => wanted.volume / 100 * LEVEL * (ducked ? DUCK : 1);
        const Ctor = root && (root.AudioContext || root.webkitAudioContext);
        const supported = !!(env.createContext || Ctor);
        // fade: en canviar de melodia, l'anterior s'apaga en mig segon.
        function stopSource(fade) {
            if (!current) return;
            const entry = current;
            current = null;
            if (fade && context) {
                try {
                    entry.gain.gain.setTargetAtTime(0, context.currentTime, 0.12);
                    entry.source.onended = () => {
                        try { entry.source.disconnect(); } catch (err) {}
                        try { entry.gain.disconnect(); } catch (err) {}
                    };
                    entry.source.stop(context.currentTime + 0.6);
                    return;
                } catch (err) {}
            }
            try { entry.source.stop(); } catch (err) {}
            try { entry.source.disconnect(); } catch (err) {}
            try { entry.gain.disconnect(); } catch (err) {}
        }
        // Mostres de la melodia si ja hi són; si no, en comença el càlcul (un
        // de sol alhora) i torna null: mentrestant continua l'anterior.
        function readyData(id) {
            if (sync) return samples(id, 22050, env.random || Math.random);
            if (cache && cache.melody === id) return cache.data;
            if (!pending || pending.melody !== id) {
                const job = { melody: id };
                pending = job;
                Promise.resolve().then(() => generate(id, 22050, Math.random, { cancelled: () => pending !== job }))
                    .then(data => {
                        if (pending !== job) return;
                        pending = null;
                        cache = { melody: id, data };
                        if (melody === id) reconcile();
                        if (typeof env.onChange === 'function') { try { env.onChange(); } catch (err) {} }
                    }, () => { if (pending === job) { pending = null; failed = true; } });
            }
            return null;
        }
        // fadeOut: en apagar-se, el bucle s'esvaeix en mig segon.
        function reconcile(fadeOut) {
            if (!allowed || !active || wanted.sound === 'off' || wanted.volume === 0) { stopSource(!!fadeOut); return; }
            if (failed || !context || context.state !== 'running') return;
            try {
                if (!current || current.melody !== melody) {
                    if (cachedMelody !== melody || !cachedBuffer) {
                        const data = readyData(melody);
                        if (!data) {
                            if (current) current.gain.gain.setTargetAtTime(level(), context.currentTime, 0.08);
                            return;
                        }
                        const buffer = context.createBuffer(1, data.length, 22050);
                        buffer.getChannelData(0).set(data);
                        cachedBuffer = buffer; cachedMelody = melody;
                    }
                    const changed = !!current;
                    if (changed) stopSource(true);
                    const source = context.createBufferSource(), gain = context.createGain();
                    current = { source, gain, melody, fadeIn: changed };
                    source.buffer = cachedBuffer;
                    source.loop = true;
                    gain.gain.value = 0;
                    source.connect(gain); gain.connect(context.destination);
                    source.start();
                }
                // Marge de volum per mantenir el fons discret; una melodia nova
                // entra a poc a poc mentre l'anterior s'apaga.
                current.gain.gain.setTargetAtTime(level(), context.currentTime, current.fadeIn ? 0.5 : 0.08);
                current.fadeIn = false;
                failed = false;
            } catch (err) { failed = true; stopSource(); }
        }
        const api = {
            // raw = { sound, volume, melody }: la melodia la tria qui crida
            // (una per partida); si falta, es manté l'anterior.
            // opts.fade: si s'atura, s'esvaeix en lloc de tallar-se.
            update(raw, enabled, opts) {
                wanted = normalize(raw);
                if (raw && raw.melody) melody = melodyId(raw.melody);
                active = !!enabled;
                reconcile(!!(opts && opts.fade));
            },
            // La veu comença (true) o acaba (false) de parlar: el fons baixa de
            // pressa i torna a pujar suaument, sense tocar el bucle.
            duck(on) {
                const value = !!on;
                if (value === ducked) return;
                ducked = value;
                if (!current || !context) return;
                try { current.gain.gain.setTargetAtTime(level(), context.currentTime, value ? 0.12 : 0.6); } catch (err) {}
            },
            // Només crea o reprèn el context des d'una acció autoritzada de la UI.
            unlock() {
                if (!allowed || !active || wanted.sound === 'off' || wanted.volume === 0 || !supported) return;
                try {
                    failed = false;
                    if (!context || context.state === 'closed') context = env.createContext ? env.createContext() : new Ctor();
                    const ctx = context;
                    if (ctx.state !== 'running') {
                        Promise.resolve(ctx.resume()).then(() => { if (context === ctx) reconcile(); }).catch(() => { if (context === ctx) failed = true; });
                    } else reconcile();
                } catch (err) { failed = true; stopSource(); }
            },
            status() {
                if (!allowed || !active || wanted.sound === 'off' || wanted.volume === 0) return 'off';
                if (!supported || failed) return 'unavailable';
                return current && context && context.state === 'running' ? 'playing' : 'waiting';
            },
            // Melodia de la partida i melodia que sona de debò ara mateix.
            melody() { return melody; },
            playing() { return current ? current.melody : null; },
            _reconcile: reconcile,
            dispose() {
                players.delete(api);
                active = false; pending = null; stopSource();
                cachedBuffer = null; cachedMelody = null;
                const ctx = context; context = null;
                try { if (ctx && ctx.close) Promise.resolve(ctx.close()).catch(() => {}); } catch (err) {}
            }
        };
        players.add(api);
        return api;
    }
    // ── Cançons per seccions ────────────────────────────────────────────
    // Comparteix els instruments del motor original. Tempo i tonalitat són
    // globals; cada secció pot sobrescriure els instruments base sense canviar el motiu.
    // Finals de secció i tancaments de cançó (vegeu composeDrumLine).
    const SECTION_ENDINGS = ['fill', 'stop', 'none', 'break', 'silence'];
    const SONG_CLOSINGS = ['hit', 'fade', 'cold', 'ring'];
    const SONG_PARTS = {
        intro: { name: 'Intro', bars: 4, energy: 35, description: 'Presenta el ritme i el caràcter de la cançó.' },
        verse: { name: 'Estrofa', bars: 8, energy: 55, description: 'Desenvolupa la història i deixa espai per a la veu.' },
        prechorus: { name: 'Pretornada', bars: 4, energy: 70, description: 'Fa créixer la tensió abans de la tornada.' },
        chorus: { name: 'Tornada', bars: 8, energy: 85, description: 'El motiu principal: memorable i amb més intensitat.' },
        bridge: { name: 'Pont', bars: 4, energy: 45, description: 'Aporta contrast abans de l’última tornada.' },
        solo: { name: 'Instrumental', bars: 8, energy: 75, description: 'Dona protagonisme a la melodia instrumental.' },
        outro: { name: 'Final', bars: 4, energy: 30, description: 'Recupera el motiu i tanca la cançó.' }
    };
    // Preseleccions de treball: no són límits teòrics dels gèneres.
    const SONG_INSTRUMENTS = { guitar: 'Guitarra 1 (rítmica)', drums: 'Bateria', bass: 'Baix', trumpet: 'Trompeta', trombone: 'Trombó', synthLead: 'Sintetitzador melòdic', synthPad: 'Sintetitzador d’acords', synthBass: 'Baix sintetitzat', electronicDrums: 'Bateria electrònica', sax: 'Saxo tenor', organ: 'Orgue', piano: 'Piano vertical',
        guitar2: 'Guitarra 2 (aguda)', guitar3: 'Guitarra 3 (arpegis)', vocal: 'Melodia de veu (guia)' };
    // Efectes de guitarra que aplica el motor de mostres (vegeu audio/render.mjs).
    // Efectes de color per a vents i guitarres: el so passa per un aparell
    // (ràdio, megàfon, telèfon o gramòfon). Es combinen amb l'efecte de guitarra.
    const COLOR_FX = { radio: 'Ràdio antiga', megaphone: 'Megàfon', telephone: 'Telèfon', gramophone: 'Gramòfon (disc antic)' };
    const COLOR_INSTRUMENTS = ['trumpet', 'trombone', 'sax', 'guitar', 'guitar2', 'guitar3'];
    const GUITAR_FX = { none: 'Net, sense efecte', boost: 'Boost net', tape: 'Saturació de cinta', crunch: 'Crunch',
        overdrive: 'Overdrive (pedal verd)', distortion: 'Distorsió', metal: 'Metal (guany alt)', fuzz: 'Fuzz', lofi: 'Lo-fi (8 bits)',
        horrorpunk: 'Horror punk (estil Misfits)', horrorpunkFidel: 'Horror punk A · fidel a la gravació', horrorpunkFuzz: 'Horror punk B · fuzz brunzidor',
        horrorpunkGruixut: 'Horror punk C · serra gruixuda', horrorpunkGaratge: 'Horror punk D · garatge cru' };
    const GUITARS = ['guitar', 'guitar2', 'guitar3'];
    function checkFx(fx) {
        if (fx === undefined) return;
        if (!fx || typeof fx !== 'object' || Array.isArray(fx) || Object.entries(fx).some(([name, value]) => !GUITARS.includes(name)
            || !value || typeof value !== 'object' || !Object.hasOwn(GUITAR_FX, value.type)
            || ![value.drive, value.tone].every(n => Number.isFinite(n) && n >= 0 && n <= 100)))
            throw new Error('Efecte de guitarra no vàlid');
    }
    // Equalitzador: greus, mitjos i aguts en dB respecte del so de l'estil, i volum.
    const MIX_LIMITS = { low: [-12, 12], mid: [-12, 12], high: [-12, 12], volume: [-24, 6] };
    // Volum general d'un instrument (tota la cançó) i ajust relatiu de cada secció.
    const VOLUME_LIMITS = { song: [-24, 6], section: [-24, 12] };
    // Suma els volums generals i de la secció al volum de l'equalitzador de cada instrument.
    function addVolumes(mix, song = {}, section = {}) {
        const out = { ...mix };
        for (const name of new Set([...Object.keys(song || {}), ...Object.keys(section || {})])) {
            const extra = (song?.[name] || 0) + (section?.[name] || 0);
            if (!extra) continue;
            const band = out[name] || { low: 0, mid: 0, high: 0, volume: 0 };
            out[name] = { ...band, volume: Math.max(-48, Math.min(18, (band.volume || 0) + extra)) };
        }
        return out;
    }
    function checkMix(mix) {
        if (mix === undefined) return;
        if (!mix || typeof mix !== 'object' || Array.isArray(mix) || Object.entries(mix).some(([name, band]) =>
            (name !== 'master' && !Object.hasOwn(SONG_INSTRUMENTS, name)) || !band || typeof band !== 'object' || Array.isArray(band)
            || Object.keys(band).length !== 4 || Object.entries(MIX_LIMITS).some(([key, [lo, hi]]) => !Number.isFinite(band[key]) || band[key] < lo || band[key] > hi)))
            throw new Error('Equalitzador no vàlid');
    }
    const SONG_STYLES = {
        ska: { instruments: ['guitar', 'drums', 'bass', 'trumpet', 'trombone'], name: 'Ska', bpm: { min: 100, max: 180, default: 128 },
            keys: [[0, 'major'], [5, 'major'], [10, 'major'], [3, 'major'], [7, 'major'], [9, 'minor'], [2, 'minor'], [7, 'minor'], [0, 'minor']],
            description: 'Guitarra a contratemps, baix caminant i metalls.' },
        punk: { instruments: ['guitar', 'drums', 'bass', 'trumpet', 'trombone'], name: 'Punk', bpm: { min: 140, max: 220, default: 180 },
            keys: [[4, 'major'], [9, 'major'], [2, 'major'], [7, 'major'], [0, 'major'], [4, 'minor'], [9, 'minor'], [11, 'minor'], [2, 'minor']],
            description: 'Guitarres amb quintes, corxeres i bateria directa.' },
        urban: { name: 'Urban', instruments: ['synthLead', 'synthPad', 'synthBass', 'electronicDrums'],
            bpm: { min: 70, max: 160, default: 95 },
            keys: [[9, 'minor'], [0, 'minor'], [2, 'minor'], [4, 'minor'], [7, 'minor'], [0, 'major'], [5, 'major'], [7, 'major']],
            description: 'Sintetitzadors melòdics i d’acords, baix profund i bateria electrònica amb ritmes urbans.' }
    };
    // ── Base rítmica ────────────────────────────────────────────────────
    // La bateria, el baix i la guitarra rítmica es trien una vegada per a tota
    // la cançó (i, si cal, per secció). Les cinc versions d'una secció canvien
    // els acords i la melodia, però no la base: així la cançó manté el caràcter.
    const GROOVE_FAMILIES = ['drums', 'bass', 'guitar'];
    const DRUM_GROOVES = {
        ska: [
            { name: 'Ska clàssic', kick: [0, 2], snare: [1, 3], hat: 'offbeat' },
            { name: 'One drop', kick: [2], snare: [2], rim: true, hat: 'eighths' },
            { name: 'Steppers · bombo a negres', kick: [0, 1, 2, 3], snare: [2], rim: true, hat: 'offbeat' },
            { name: 'Rocksteady', kick: [0, 2.5], snare: [1, 3], rim: true, hat: 'eighths' },
            { name: 'Ska-punk', kick: [0, 1.5, 2, 3.5], snare: [1, 3], hat: 'eighths' },
            { name: 'Doble temps', kick: [0, 1, 2, 3], snare: [.5, 1.5, 2.5, 3.5], hat: 'quarters' },
            // Ska jamaicà amb notes fantasma: la caixa als contratemps però, entremig, cops molt fluixos a les semicorxeres.
            { name: 'Ska amb fantasmes', kick: [0, 2], snare: [1, 3], hat: 'offbeat', ghosts: [.75, 1.75, 2.25, 3.75] },
            // Shuffle de swing (ska-swing): el ride fa el «ding, ding-a» del jazz i la caixa, fantasmes a les tresets.
            { name: 'Shuffle de swing', kick: [0, 2], snare: [1, 3], hat: 'ride', ghosts: [.67, 2.67] },
            // Rockers (reggae dels 70): bombo a l'u i al tres, aro al tres i charles a semicorxeres.
            { name: 'Rockers', kick: [0, 2], snare: [2], rim: true, hat: 'sixteenths', ghosts: [1.5, 3.5] }
        ],
        punk: [
            { name: 'Punk directe', kick: [0, 2, 2.5], snare: [1, 3], hat: 'eighths' },
            { name: 'Mig temps', kick: [0, 1.5, 3.5], snare: [2], hat: 'quarters' },
            { name: 'D-beat', kick: [0, 1.5, 2, 3.5], snare: [1, 3], hat: 'eighths' },
            { name: 'Skank beat (2-step) · doble temps', kick: [0, 1, 2, 3], snare: [.5, 1.5, 2.5, 3.5], hat: 'quarters' },
            { name: 'Timbals', kick: [0, 2], snare: [1, 3], hat: 'toms' },
            { name: 'Sincopat', kick: [0, .75, 2, 2.5], snare: [1, 3], hat: 'eighths' },
            // D-beat clàssic (Discharge): bombo a l'u, al «i» del dos i al tres; caixa al 2 i al 4; plat obert.
            { name: 'D-beat clàssic', kick: [0, 1.5, 2], snare: [1, 3], hat: 'crash' },
            // Tribal: timbal base a corxeres i timbals aguts, gairebé sense caixa (post-punk, horror).
            { name: 'Tribal (timbals)', kick: [0, 2], snare: [3], hat: 'tribal' }
        ],
        urban: [
            { name: 'Boom bap', kick: [0, 1.75, 2.5], snare: [1, 3], hat: 'eighths', roll: true },
            { name: 'Trap a mig temps', kick: [0, 2.5, 3.25], snare: [2], hat: 'sixteenths', roll: true },
            { name: 'Dembow', kick: [0, 1, 2, 3], snare: [.75, 1.5, 2.75, 3.5], hat: 'eighths', roll: true },
            { name: 'Urban melòdic', kick: [0, .75, 2.5], snare: [1, 3], hat: 'eighths', roll: true },
            { name: 'Sincopat', kick: [0, 1.25, 3], snare: [1, 3], hat: 'sixteenths', roll: true },
            { name: 'Two-step', kick: [0, 2.5], snare: [1, 3], hat: 'offbeat', roll: true }
        ]
    };
    const skaGuitar = ['Contratemps', 'Contratemps amb doble cop', 'Contratemps espaiat', 'Contratemps desplaçat', 'Contratemps sincopat'];
    const SONG_GROOVES = {
        ska: { drums: DRUM_GROOVES.ska.map(g => g.name), guitar: skaGuitar,
            bass: ['Caminant', 'Dub espaiat', 'Octaves', 'Melòdic', 'Sincopat', 'Caminant de jazz', 'Rocksteady'] },
        punk: { drums: DRUM_GROOVES.punk.map(g => g.name),
            guitar: ['Corxeres', 'Cops i corxeres', 'Sincopat', 'Galop', 'Obert'],
            bass: ['Corxeres', 'Mig temps', 'Galop', 'Riff', 'Sincopat'] },
        urban: { drums: DRUM_GROOVES.urban.map(g => g.name), guitar: skaGuitar,
            bass: ['Sincopat', 'Greu i llarg', 'Dembow', 'Melòdic', 'Amb rebot'] }
    };
    function checkGroove(input, styleName) {
        if (input === undefined) return;
        if (!input || typeof input !== 'object' || Array.isArray(input)
            || Object.entries(input).some(([family, index]) => !GROOVE_FAMILIES.includes(family)
                || !Number.isInteger(index) || index < 0 || index >= SONG_GROOVES[styleName][family].length))
            throw new Error('Base rítmica no vàlida');
    }
    // Partitura de bateria: [compàs, temps, nota General MIDI, força].
    // Segueix la forma de la secció: plat a l'entrada, redoble al final,
    // construcció a la intro, buit al pont i crescendo abans de la tornada.
    // Redobles: cada un és una llista de [temps dins del compàs, peça, força].
    // Mida segons la secció que ve: petit (cap a una estrofa), mitjà o gran
    // (cap a una tornada o un solo). Es tria per secció perquè no es repeteixin.
    const PUNK_FILLS = [
        [[2, 38, 96], [2.25, 38, 90], [2.5, 38, 100], [2.75, 38, 96], [3, 48, 104], [3.25, 45, 104], [3.5, 36, 122], [3.5, 38, 118], [3.5, 49, 116]],
        [[2, 38, 100], [2.5, 38, 104], [3, 38, 108], [3.5, 36, 122], [3.5, 38, 118], [3.5, 57, 112]],
        [[2, 45, 98], [2.25, 45, 92], [2.5, 43, 102], [2.75, 43, 96], [3, 41, 106], [3.25, 41, 100], [3.5, 36, 122], [3.5, 38, 118], [3.5, 49, 114]],
        [[1, 38, 90], [1.5, 38, 94], [2, 38, 98], [2.5, 38, 102], [3, 38, 108], [3.25, 38, 112], [3.5, 36, 122], [3.5, 38, 120], [3.5, 49, 116]],
        [[2, 36, 104], [2, 38, 104], [2.5, 36, 108], [2.5, 38, 108], [3, 36, 112], [3, 38, 112], [3.5, 36, 122], [3.5, 38, 120], [3.5, 57, 114]],
        [[2.5, 38, 98], [2.75, 38, 104], [3, 48, 108], [3.25, 43, 110], [3.5, 36, 122], [3.5, 49, 118]],
        [[2, 38, 92], [2.125, 38, 80], [2.25, 38, 96], [2.375, 38, 84], [2.5, 38, 100], [2.625, 38, 88], [2.75, 38, 104], [2.875, 38, 92], [3, 45, 108], [3.25, 43, 110], [3.5, 36, 122], [3.5, 38, 118], [3.5, 49, 114]],
        [[2, 48, 100], [2.5, 48, 96], [2.75, 45, 100], [3, 45, 104], [3.25, 43, 108], [3.5, 36, 122], [3.5, 38, 118], [3.5, 57, 114]]
    ];
    const FILLS = {
        small: [
            [[3.5, 38, 70], [3.75, 38, 82]],
            [[3, 38, 84], [3.5, 38, 96]],
            [[3.25, 38, 72], [3.5, 38, 84], [3.75, 38, 96]],
            [[3.5, 45, 90], [3.75, 43, 98]]],
        medium: [
            [[3, 38, 96], [3.25, 38, 82], [3.5, 45, 98], [3.75, 43, 104]],
            [[3, 38, 80], [3.25, 38, 88], [3.5, 38, 96], [3.75, 38, 104]],
            [[3, 48, 98], [3.25, 48, 90], [3.5, 45, 100], [3.75, 43, 106]],
            [[3, 38, 94], [3.333, 38, 98], [3.667, 38, 104]],
            [[2.5, 38, 90], [3, 45, 96], [3.5, 43, 102], [3.75, 36, 100]]],
        big: [
            [[2.5, 38, 98], [2.75, 38, 86], [3, 48, 102], [3.25, 48, 94], [3.5, 45, 104], [3.75, 43, 108]],
            [[2, 38, 84], [2.25, 38, 88], [2.5, 38, 92], [2.75, 38, 96], [3, 38, 100], [3.25, 38, 104], [3.5, 38, 110], [3.75, 38, 116]],
            [[2, 48, 100], [2.5, 45, 100], [3, 43, 104], [3.5, 41, 108], [2, 36, 100], [3, 36, 104]],
            [[2.5, 38, 104], [2.5, 36, 104], [3, 38, 106], [3, 36, 106], [3.5, 38, 112], [3.5, 36, 112]],
            [[2, 38, 92], [2.25, 48, 92], [2.5, 48, 96], [2.75, 45, 96], [3, 45, 100], [3.25, 43, 100], [3.5, 43, 106], [3.75, 41, 110]],
            [[3, 38, 90], [3.125, 38, 76], [3.25, 38, 94], [3.375, 38, 80], [3.5, 38, 100], [3.625, 38, 86], [3.75, 38, 108], [3.875, 38, 92]]]
    };
    const BATUCADA_WHISTLE = { note: 71, durations: [100, 200, 350, 500, 750, 1000], defaultDuration: 350 };
    // Dues articulacions del tabal enregistrat: negra (84) i corxera (85).
    const TABAL_NEGRA = 84, TABAL_CORXERA = 85, TABAL_ROW = 10;
    // Dos cops del bombo enregistrat: al centre de la pell (86, greu i llarg) i a prop del marge (87, sec).
    // Una sola fila a la graella: els cops a l'inici de cada temps són al centre i la resta, al marge.
    const BOMBO_CENTRAL = 86, BOMBO_MARGE = 87, BOMBO_ROW = 11;
    const BATUCADA = [
        { note: 36, name: 'Surdo 1', steps: '0000100000001000' },
        { note: 41, name: 'Surdo 2', steps: '1000000010000000' },
        { note: 45, name: 'Surdo 3', steps: '0001000000100010' },
        { note: 38, name: 'Caixa', steps: '1001101010011010' },
        { note: 50, name: 'Repique', steps: '0000001000000001' },
        { note: 54, name: 'Tamborim', steps: '1001001000101000' },
        { note: 67, name: 'Agogô', steps: '1000001000001000' },
        { note: 69, name: 'Chocalho', steps: '1010101010101010' },
        { note: 78, name: 'Cuíca', steps: '0000000100000000' },
        { note: BATUCADA_WHISTLE.note, name: 'Xiulet', steps: '0000000000000000' },
        { note: TABAL_NEGRA, name: 'Tabal', steps: '1000101010001010' },
        { note: BOMBO_CENTRAL, name: 'Bombo', steps: '1000100010001010' }
    ];

    // Ritmes de batucada predefinits (setze caixetes per compàs, en l'ordre de BATUCADA).
    const BATUCADA_RHYTHMS = {
        samba: { name: 'Samba', steps: BATUCADA.map(piece => piece.steps) },
        reggae: { name: 'Samba-reggae', steps: ['0000000010001000', '1000100000000000', '0000001000000010', '1001001000101000',
            '0000000100000001', '0000100000001000', '1000000010000000', '1000100010001000', '0000000000000000', '0000000000000000',
            '1001001000100010', '1000100010101000'] },
        ijexa: { name: 'Ijexá', steps: ['1000000010000000', '0000100000001000', '0000000000100000', '0000000000000000',
            '0000000000000000', '0000000000000000', '1010110101011010', '1010101010101010', '0000000000000000', '0000000000000000',
            '1000100010001000', '1000100110001001'] },
        // Percudium: a partir d'un enregistrament de referència (uns 97 BPM). Textura molt densa (caixa i xocalho
        // a totes les semicorxeres, tamborim atapeït), accents sincopats a les semicorxeres 1, 7, 10 i 14 i el pes
        // del so als mitjos (caixa, repique i tamborim) més que als surdos.
        percudium: { name: 'Percudium', steps: ['1000000010000000', '0000001000000100', '0010000000100010', '1111111111111111',
            '1000001001100110', '1011011011110110', '1000001001000100', '1111111111111111', '0000000000000000', '0000000000000000',
            '1010101110101011', '1000101010001000'] },
        // Maracatu (de baque virado, Recife): les alfaies —surdos i bombo— fan la figura sincopada i greu,
        // la caixa de guerra va rodolant amb accents, el gonguê (agogô) marca i el mineiro (xocalho) no para.
        maracatu: { name: 'Maracatu', steps: ['1000001000000010', '0010000010100000', '1001001010010010', '1011101110111011',
            '0000000100000001', '0000000000000000', '1010010010100100', '1111111111111111', '0000000000000000', '0000000000000000',
            '1001001010010010', '1001101010001010'] },
        // Baião (nord-est): la zabumba —surdo 1, tabal i bombo— fa el «1 . . 1 . . 1 .» que balla, el triangle
        // (xocalho) amb accents, la caixa als contratemps i el surdo 2 tanca cada compàs.
        baiao: { name: 'Baião', steps: ['1001001010010010', '1000000010000000', '0000100000001000', '0010001000100010',
            '0000001000000010', '1011011010110110', '1000100010001000', '1011101110111011', '0000000000000000', '0000000000000000',
            '1001001010010010', '1001101010011010'] },
        // Samba-funk: surdos amb el «groove» del funk (cops a l'u i al «i» del tres), caixa al contratemps del
        // segon i el quart temps (backbeat), tamborim i tabal sincopats i xocalho en corxeres.
        funk: { name: 'Samba-funk', steps: ['1000000010100000', '0000100000001000', '0010001000100100', '0000100100001000',
            '0001000000010010', '1010001010100010', '1000001000100000', '1010101010101010', '0000000000000000', '0000000000000000',
            '1000101000101000', '1000100010001010'] }
    };
    // Biblioteca de figures per generar variacions: els surdos 1 i 2 i el xocalho (el pols) no canvien.
    const BATUCADA_FIGURES = {
        2: ['0001000000100010', '0010001000101010', '0000001000000010', '0001000100100010'],
        3: ['1001101010011010', '1011101110111011', '1001001010010010', '1011101010111010'],
        4: ['0000001000000001', '1000001010000010', '0010001000100010', '0000000100000101'],
        5: ['1001001000101000', '1011011010110110', '1010101010101010', '1101011011010110'],
        6: ['1000001000001000', '1010001010100010', '1000100010101000', '1010110101011010'],
        8: ['0000000100000000', '0001000100010001', '0100000001000000', '0000000000000000'],
        10: ['1000101010001010', '1001001000100010', '1010101110101011', '1000100010001000'],
        11: ['1000100010001010', '1000100010001000', '1000100110001001', '1001100010011000']
    };
    // Força relativa de cada peça: els surdos manen i el xocalho fa de coixí.
    const BATUCADA_GAIN = { 36: 1, 41: .96, 45: .9, 38: .74, 50: .86, 54: .8, 67: .76, 69: .74, 78: .82, [BATUCADA_WHISTLE.note]: .55,
        79: .8, 80: .84, 81: .78, 82: .78, 83: .8, 35: .8, 43: .78, 47: .76, 68: .78, [TABAL_NEGRA]: .70, [TABAL_CORXERA]: .70,
        [BOMBO_CENTRAL]: .92, [BOMBO_MARGE]: .84 };
    // Balanç de cada ritme (micro-temps): desplaçament de cada semicorxera del temps, en fraccions de temps.
    // Al samba la segona semicorxera s'endarrereix i la quarta s'avança (aproximació als estudis de
    // micro-temps del samba); el samba-reggae i l'ijexá tenen un balanç més arrodonit, cap a l'endarrere.
    // abafado: al samba, cada surdo apaga la pell al temps de l'altre (pregunta i resposta).
    // agogo: campana de cada pas (a = aguda, g = greu).
    const BATUCADA_FEEL = {
        samba: { feel: [0, .028, -.008, -.042], abafado: true, agogo: 'gaaaaaaagaaaaaaa' },
        reggae: { feel: [0, .034, 0, .03], abafado: false, agogo: 'gaaaaaaaaaaaaaaa' },
        ijexa: { feel: [0, .024, 0, .02], abafado: false, agogo: 'aagaaaagaaagaaga' },
        // accents: semicorxeres accentuades (en lloc dels accents de cada temps); gain: pes de cada peça.
        maracatu: { feel: [0, .018, 0, .012], abafado: false, agogo: 'gaaagaagaaagaaga' },
        baiao: { feel: [0, .03, 0, .022], abafado: false, agogo: 'gaaagaaagaaagaaa' },
        funk: { feel: [0, .035, 0, .035], abafado: false, agogo: 'gaaaaagaaaagaaaa' },
        percudium: { feel: [0, .02, -.005, -.025], abafado: true, agogo: 'gaaaaaaaagaaaaaa', accents: '1000001001000100', graces: true, room: 44, spread: 1.6, doubleAll: true, max: true,
            gain: { 38: 1.42, 50: 1.1, 54: 1.08, 69: .88, 67: 1, 68: 1 } }
    };
    // Surdo apagat («abafado») de cada surdo i campana greu de l'agogô.
    const SURDO_MUTED = { 0: 35, 1: 43, 2: 47 }, AGOGO_LOW = 68;
    // Surdo 3 que improvisa: frases de dos compassos (o = obert, m = apagat, . = res) que canvien
    // al llarg de la secció, i redobles al final de cada frase de quatre compassos.
    const SURDO3_PHRASES = ['...o..o....o..o.', 'm..o..o.m..o.oo.', 'm.oo..o.m.oo..o.', '..o.o.o...o.o.oo',
        'o..mo..mo..mo.o.', '...om.o....om.oo', '.o.o..o..o.o..oo', 'm..o.mo.m..o.o.o'];
    const SURDO3_FILLS = ['o.oo.oo.o.o.oooo', 'oooo..o.o.ooo.oo', 'm.o.o.o.oooooo.o', '..o.o.oo.oo.oooo'];
    const SURDO3_MODES = ['improv'];
    function batucadaRhythmOf(rows, fallback = 'samba') {
        return Object.keys(BATUCADA_RHYTHMS).find(key => BATUCADA_RHYTHMS[key].steps[0] === rows[0] && BATUCADA_RHYTHMS[key].steps[1] === rows[1])
            || (BATUCADA_RHYTHMS[fallback] ? fallback : 'samba');
    }
    // Sis cops enregistrats. Les cinc frases segueixen entrades de la demostració, quantitzades a 16 passos.
    const CUICA_VARIANTS = { 78: 'Oberta', 79: 'Aguda', 80: 'Greu', 81: 'Curta', 82: 'Mitjana', 83: 'Glissando' };
    const CUICA_CHAINS = [[82, 82, 80, 82, 80, 82, 82, 79, 80], [79, 82, 80, 79, 82, 80, 79, 82, 80, 79],
        [78, 82, 80, 83, 82, 80, 79, 82, 80, 82, 79], [82, 82, 80, 82, 80, 79, 80], [78, 81, 81, 81, 81, 81, 81, 81, 83]];
    const CUICA_PHRASES = ['1001100110011101', '0101110101011101', '0101110111011101', '1001100010011100', '1011101110111011'];
    // «Convenções»: figures que toca tota la batucada alhora, molt junta.
    const BATUCADA_TUTTI = ['1001001000101000', '1000100010101010', '1011010010110100', '1001001001001010', '1010001010100010', '1110111011100000'];
    // Opcions de batucada d'una secció: moment clau (puja molt), xiulet del mestre, convenção de tots i cadena de cuíca.
    // counter: a la banda, el segon músic de surdo 3, caixa i tamborim toca una altra figura alhora (0–3).
    // Inici escollit (els primers segons de la cançó): un instrument sol (qualsevol peça menys el xiulet) amb
    // el seu ritme compàs a compàs (setze caixetes), xiulets del mestre curts o llargs on es vulgui, i,
    // si es vol, un redoble que creix a l'últim compàs. Després entra tota la batucada.
    const OPENING_ROLL = '1010101011111111';
    // accents: força de cada cop (1 fluix, 2 normal, 3 fort), compàs a compàs com steps; level i whistleLevel:
    // volum del timbal i del xiulet, de 1 (fluix) a 5 (molt fort). Fins a 8 compassos (una frase gravada amb la veu,
    // repetida dues o tres vegades).
    const VOLUME_LEVELS = [1, 2, 3, 4, 5];
    const LEVEL_EXTRA = [-30, -16, 0, 10, 20], WHISTLE_VELOCITY = [60, 80, 100, 115, 127], ACCENT_EXTRA = { 1: -16, 2: 0, 3: 12 };
    function validBatucadaOpening(o) {
        return !!o && typeof o === 'object' && !Array.isArray(o)
            && Object.keys(o).every(key => ['row', 'steps', 'whistles', 'roll', 'accents', 'level', 'whistleLevel'].includes(key))
            && Number.isInteger(o.row) && o.row >= 0 && o.row < BATUCADA.length && BATUCADA[o.row].note !== BATUCADA_WHISTLE.note
            && Array.isArray(o.steps) && o.steps.length >= 1 && o.steps.length <= 8 && o.steps.every(row => typeof row === 'string' && /^[01]{16}$/.test(row))
            && (o.accents === undefined || Array.isArray(o.accents) && o.accents.length === o.steps.length && o.accents.every(row => typeof row === 'string' && /^[0-3]{16}$/.test(row)))
            && (o.level === undefined || VOLUME_LEVELS.includes(o.level)) && (o.whistleLevel === undefined || VOLUME_LEVELS.includes(o.whistleLevel))
            && Array.isArray(o.whistles) && o.whistles.length <= 32 && o.whistles.every(w => Array.isArray(w) && w.length === 3 && Number.isInteger(w[0]) && w[0] >= 0 && w[0] < 8
                && Number.isInteger(w[1]) && w[1] >= 0 && w[1] < 16 && ['short', 'long'].includes(w[2]))
            && (o.roll === undefined || typeof o.roll === 'boolean');
    }
    // Solos: un, dos o tres instruments que improvisen frases seves (pregunta i resposta) mentre la resta calla.
    // bed: el fons, res (l'instrument sol), els surdos 1 i 2 o el bombo; turn: compassos de cada torn quan dialoguen.
    // Cada figura té 16 passos: X accent, x normal, o cop fluix (fantasma), m surdo apagat, g campana greu de l'agogô
    // (G, accentuada) i . silenci. Les primeres de cada llista són preguntes (acaben obertes) i les altres, respostes.
    const SOLO_VOCAB = {
        2: ['X..mX.X.X..mX.x.', 'X.mmX..xX.mmX...', 'X..xX.xxX..xXXX.', 'X.m.X.mxX.XmX.X.'],
        3: ['X.oxX.oxX.oxXxxx', 'XooxooXoXooxooXo', 'oxoXoxoXoxoXXxXx', 'X.x.X.x.XxxxX...', 'X..xX..xX.xxX...', 'XooXooXoXoXoX...'],
        4: ['X.xX.xX.X.xX.xX.', 'XxX.XxX.XxX.Xxxx', 'X..X..X.X.X.XXX.', 'X.XX.X.XX.XX.X..', 'XXX.XXX.XXX.X...', 'X..xx.X.X..xx.X.'],
        5: ['X.XX.X.XX.X.XX.X', 'X.xX.xX.X.xX.xXx', 'XxXxX.X.XxXxX.X.', 'X.X.XX.XX.X.X...', 'X.XX.XX.X.XX.X..', 'XX.XX.XX.X.X.X..'],
        6: ['X.g.X.gxX.g.Xxg.', 'XxG.XxG.Xx.gX.G.', 'X.xgX.xgX.xgXxxg', 'X.g.XgX.X.g.G...', 'XxgxXxgxX.G.X...', 'G.X.G.XxG.X.X...'],
        7: ['XxxxXxxxXxxxXxXx', 'X.xxX.xxX.xxXxxx', 'XxXxXxXxXxXxXXXX', 'Xxx.Xxx.Xxx.X...', 'XxxxX.xxXxxxX...', 'X.X.XxxxX.X.X...'],
        8: ['X.x.XxX.X.x.XxXx', 'XxX..xX.XxX..xXx', 'X..xX..xXxXxX...', 'X.xxX.xxX.x.X...', 'XxXxX...XxXxX...', 'X..XX..XX.xXX...'],
        10: ['X.x.X.xxX.x.Xx..', 'X..xX.x.X..xXxX.', 'XxX.XxX.X.X.Xxxx', 'X.x.X.x.X...X...', 'X..xX..xX.xxX...', 'XxxxX.X.X.X.X...'],
        11: ['X...X.x.X...X.xx', 'X..xX...X..xX.X.', 'X.x.X.x.XxX.X...', 'X...X.xxX...X...', 'X..xX..xX.X.X...', 'X.X.X.X.X...X...']
    };
    const SOLO_ROWS = Object.keys(SOLO_VOCAB).map(Number), SOLO_BEDS = ['none', 'surdos', 'bombo'];
    const validBatucadaSolos = o => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(key => ['players', 'bed', 'turn'].includes(key))
        && Array.isArray(o.players) && o.players.length >= 1 && o.players.length <= 3 && new Set(o.players).size === o.players.length
        && o.players.every(row => SOLO_ROWS.includes(row)) && SOLO_BEDS.includes(o.bed) && [1, 2].includes(o.turn)
        // (Amb fons de surdos o de bombo, el solista no pot ser un surdo ni el bombo.)
        && (o.bed === 'none' || o.players.every(row => row !== 2 && row !== BOMBO_ROW));
    function validBatucadaFx(fx) {
        return fx === undefined || !!fx && typeof fx === 'object' && !Array.isArray(fx) && Object.entries(fx).every(([key, value]) =>
            key === 'peak' || key === 'whistle' ? typeof value === 'boolean'
                : key === 'tutti' ? typeof value === 'string' && /^[01]{16}$/.test(value)
                : key === 'cuica' ? Number.isInteger(value) && value >= 0 && value < CUICA_CHAINS.length
                : key === 'counter' ? Number.isInteger(value) && value >= 0 && value < 4
                : key === 'intro' ? ['timbal', 'caixa', 'repique'].includes(value)
                : key === 'opening' ? validBatucadaOpening(value)
                : key === 'signal' ? typeof value === 'boolean'
                : key === 'dialog' ? value === 1 || value === 2 || value === 3
                : key === 'solos' ? validBatucadaSolos(value)
                : key === 'finale' ? typeof value === 'boolean' : false);
    }
    // Diàleg: grups que es responen (surdos / caixa i repique / tamborim, agogô i xocalho). Tots continuen
    // tocant, però el grup que parla puja el volum i la resta l'abaixa una mica.
    // (El bombo parla amb els surdos i el tabal, amb la caixa i el repique.)
    const BATUCADA_DIALOG = [[0, 1, 2, BOMBO_ROW], [3, 4, TABAL_ROW], [5, 6, 7]], DIALOG_UP = 16, DIALOG_DOWN = -12;
    // Banda: quants músics toquen cada peça (1, 2 o 3). Surdos, caixa, tamborim i xocalho es doblen;
    // el repique, l'agogô, la cuíca i el xiulet són d'un sol músic.
    const BATUCADA_BAND = [1, 2, 3], BATUCADA_DOUBLED = new Set([0, 1, 2, 3, 5, 7]), BATUCADA_COUNTER = [2, 3, 5];

    // Frase de la cançó («que es pugui picar de mans»): el tabal toca una figura curta tres compassos seguits i, al
    // quart, la mateixa primera meitat amb un final diferent (A A A B). Abans de la tornada, el repique recupera
    // aquell final per anunciar-la. Cada cançó de la ràdio en tria una: li dona identitat.
    const BATUCADA_MOTIFS = ['1000101000101000', '1001001000100000', '1000100100100000', '1010001000100010', '1001001001000100', '1000101001001000'];
    const BATUCADA_ENDINGS = ['10101010', '10110100', '11011000', '10101101', '10010110'];
    function validBatucadaMotif(motif) {
        return motif === undefined || !!motif && typeof motif === 'object' && !Array.isArray(motif) && Object.keys(motif).length === 2
            && /^[01]{16}$/.test(motif.figure) && /^[01]{8}$/.test(motif.ending) && motif.figure.includes('1') && motif.ending.includes('1');
    }
    // Quin instrument de la graella (fila de BATUCADA) toca cada nota del kit: cops apagats, campana greu,
    // variants de la cuíca i articulacions del tabal i del bombo compten com el seu instrument.
    const BATUCADA_NOTE_ROWS = Object.fromEntries([
        ...BATUCADA.map((piece, row) => [piece.note, row]),
        ...Object.entries(SURDO_MUTED).map(([row, note]) => [note, Number(row)]),
        [AGOGO_LOW, 6], ...Object.keys(CUICA_VARIANTS).map(note => [note, 8]), [TABAL_CORXERA, TABAL_ROW], [BOMBO_MARGE, BOMBO_ROW]]);
    const batucadaRowOf = note => BATUCADA_NOTE_ROWS[note] ?? -1;
    function validBatucadaPattern(pattern) {
        // (Els patrons desats abans del xiulet, del tabal i del bombo tenen menys files: les que falten no sonen.)
        return Array.isArray(pattern) && pattern.length >= 9 && pattern.length <= BATUCADA.length
            && pattern.every(row => typeof row === 'string' && /^[01]{16}$/.test(row));
    }
    function batucadaRows(settings = {}) {
        if (settings.batucadaPattern !== undefined) return settings.batucadaPattern;
        return (BATUCADA_RHYTHMS[settings.batucadaRhythm] || BATUCADA_RHYTHMS.samba).steps;
    }
    // Variació del ritme triat: cada llavor dona una combinació de figures diferent (reproduïble).
    function generateBatucadaPattern(rhythm = 'samba', seed = 1) {
        const base = (BATUCADA_RHYTHMS[rhythm] || BATUCADA_RHYTHMS.samba).steps;
        let h = (seed >>> 0) || 1;
        const next = () => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9 >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
        return base.map((row, i) => {
            const figures = BATUCADA_FIGURES[i];
            if (!figures) return row;
            const candidates = [row, ...figures.filter(f => f !== row)];
            return candidates[Math.floor(next() * candidates.length)];
        });
    }
    function composeBatucada(settings, part, bars, energy, stopAt, beat) {
        // Cada secció pot portar el seu patró (variació, solo, un altre ritme...); si no, el de la cançó.
        const pattern = part.batucadaPattern ?? batucadaRows(settings);
        if (!validBatucadaPattern(pattern)) throw new Error('Patró de batucada no vàlid');
        const fx = part.batucada || {};
        if (!validBatucadaFx(fx)) throw new Error('Opcions de batucada no vàlides');
        // Convenção: tots els instruments (menys el xiulet) toquen la mateixa figura, junts.
        // (El tabal i el bombo, només si toquen al patró.)
        const rows = fx.tutti ? pattern.map((row, i) => i === 9 || (i >= TABAL_ROW && !row.includes('1')) ? row : fx.tutti) : pattern;
        // Ritme de la secció (pels surdos 1 i 2): en depenen el balanç, els surdos apagats i les campanes de l'agogô.
        const style = BATUCADA_FEEL[batucadaRhythmOf(pattern, settings.batucadaRhythm)];
        // El so (pes de cada peça, cops al màxim, peces doblades) és el de la cançó: quan el Percudium
        // canvia de ritme, continua sonant com el Percudium.
        const sound = BATUCADA_FEEL[settings.batucadaRhythm] || style;
        if (settings.batucadaSurdo3 !== undefined && !SURDO3_MODES.includes(settings.batucadaSurdo3)) throw new Error('Surdo 3 no vàlid');
        if (settings.batucadaWhistleLevel !== undefined && !VOLUME_LEVELS.includes(settings.batucadaWhistleLevel)) throw new Error('Volum del xiulet no vàlid');
        const improv = settings.batucadaSurdo3 === 'improv' && !fx.tutti;
        // Frase del surdo 3 per a cada compàs: canvia cada dos compassos (sense repetir la d'abans)
        // i acaba cada frase de quatre compassos amb un redoble. Fluix, frases més senzilles.
        const salt = ((settings.seed >>> 0) ^ Math.imul((part.fill || 0) + 1, 2654435761) ^ Math.imul([...String(part.type)].reduce((h, c) => h * 31 + c.charCodeAt(0) >>> 0, 7), 40503)) >>> 0;
        const mix = n => { let h = Math.imul(salt ^ Math.imul(n + 1, 2246822519), 3266489917) >>> 0; h ^= h >>> 15; return h >>> 0; };
        const phrases = energy < 70 ? SURDO3_PHRASES.slice(0, 4) : SURDO3_PHRASES;
        const improvised = [];
        for (let b = 0; b < bars; b++) {
            if (b % 4 === 3 && energy >= 70) { improvised.push(SURDO3_FILLS[mix(b) % SURDO3_FILLS.length]); continue; }
            if (b % 2 === 1) { improvised.push(improvised[b - 1]); continue; }
            let choice = phrases[mix(b) % phrases.length];
            const before = improvised[b - 2];
            if (choice === before) choice = phrases[(phrases.indexOf(choice) + 1) % phrases.length];
            improvised.push(choice);
        }
        const line = [], type = part.type, ending = part.ending || 'fill';
        const whistleMs = settings.batucadaWhistleMs ?? BATUCADA_WHISTLE.defaultDuration;
        if (!BATUCADA_WHISTLE.durations.includes(whistleMs)) throw new Error('Durada del xiulet no vàlida');
        let previousWhistle;
        const closing = type === 'outro' ? part.closing || 'hit' : null, fading = closing === 'fade';
        const quiet = energy < 45;
        // A molta energia la batucada s'encén: caixa en semicorxeres, xocalho continu i viradas del repique.
        const fire = energy >= 85 && !fx.tutti;
        // Dinàmica: quan l'energia baixa, el volum baixa poc (no sona artificial);
        // als moments clau (fx.peak) la batucada puja molt.
        const level = 88 + (energy - 70) * .15 + (fx.peak ? 14 : 0) + (fx.tutti ? 6 : 0);
        const force = (pitch, step, extra = 0) => {
            // Cops de tots al màxim (Percudium): totes les peces a tota força.
            if (sound.max && extra >= 90) return 127;
            const accent = style.accents ? (style.accents[step] === '1' ? 9 : step % 2 ? -5 : -1)
                : step % 4 === 0 ? 15 : step % 2 === 0 ? 3 : -7;
            return Math.max(20, Math.min(127, Math.round((level + accent + extra) * BATUCADA_GAIN[pitch] * (sound.gain?.[pitch] ?? 1))));
        };
        // Cadena de cuíca: cada cop de cuíca fa servir la variant següent de la cadena.
        const chain = fx.cuica !== undefined ? CUICA_CHAINS[fx.cuica] : null, phrase = chain ? CUICA_PHRASES[fx.cuica % CUICA_PHRASES.length] : null;
        let cuicaIndex = 0;
        // Banda: cada peça doblada la toquen fins a tres músics (cada un al seu canal, en la mescla).
        const band = settings.batucadaBand ?? 1;
        if (!BATUCADA_BAND.includes(band)) throw new Error('Banda de batucada no vàlida');
        const everyone = Array.from({ length: band }, (_, p) => p);
        // Contraritme: el segon músic de surdo 3, caixa i tamborim toca una altra figura de la mateixa peça.
        const counter = band > 1 && fx.counter !== undefined && !fx.tutti
            ? Object.fromEntries(BATUCADA_COUNTER.filter(row => !(improv && row === 2)).map(row => { const list = BATUCADA_FIGURES[row].filter(f => f !== rows[row]); return [row, list[fx.counter % list.length]]; }))
            : null;
        let voice = null;
        // La graella té una sola fila de tabal. Si el proper cop cau abans d'una negra,
        // es fa servir la mostra curta original (també en semicorxeres); si no, la llarga.
        // (Als cops de tots, la figura que toquen tots junts: figure.)
        // Frase de la cançó al tabal (si el tabal toca al patró i no és una convenção): A A A B, per frases de quatre compassos.
        if (!validBatucadaMotif(settings.batucadaMotif)) throw new Error('Frase de batucada no vàlida');
        const motif = settings.batucadaMotif && !fx.tutti && pattern[TABAL_ROW]?.includes('1') ? settings.batucadaMotif : null;
        const motifBar = bar => bar % 4 === 3 ? motif.figure.slice(0, 8) + motif.ending : motif.figure;
        const tabalFigure = bar => motif ? motifBar(bar) : rows[TABAL_ROW];
        const tabalNote = (bar, step, figure = null) => {
            for (let gap = 1; gap < 4; gap++) {
                const next = step + gap;
                if (next >= 16 && bar + 1 >= bars) break;
                if ((bar * 4 + next / 4) * beat >= stopAt) break;
                const shape = figure ?? tabalFigure(next >= 16 ? bar + 1 : bar);
                if (shape?.[next % 16] === '1') return TABAL_CORXERA;
            }
            return TABAL_NEGRA;
        };
        // Bombo: el centre (greu i llarg) resol i el marge (sec) pregunta. Centre als dos temps forts de cada compàs
        // de 2/4 (passos 0 i 8) i marge a la resta; a l'últim compàs de cada frase de quatre, tot al marge (pregunta),
        // i el primer temps de la frase següent, al centre i més fort (resolució). Abans de cada represa (crida i breca),
        // dos cops curts de marge que la colla resol al primer temps amb el centre.
        // (El centre, el cop greu, marca tots els temps: és el bombo de fons que porta el pols de tota la colla.)
        const bomboNote = (bar, step) => step % 4 === 0 && !(bar % 4 === 3 && step >= 8) ? BOMBO_CENTRAL : BOMBO_MARGE;
        const bomboPlays = pattern[BOMBO_ROW]?.includes('1');
        let pickupBar = -1;
        const pickup = bar => { if (bomboPlays) { add(bar, 13, BOMBO_ROW, -2, true, everyone, BOMBO_MARGE); add(bar, 14, BOMBO_ROW, 4, true, everyone, BOMBO_MARGE); } };
        // Tabal i bombo als cops de tots (aturades, final i convenções), si toquen al patró.
        const extraRows = [TABAL_ROW, BOMBO_ROW].filter(row => pattern[row]?.includes('1'));
        const add = (bar, step, row, extra = 0, tight = false, players = everyone, note = undefined) => {
            if ((bar * 4 + step / 4) * beat >= stopAt) return;
            // Diàleg: el grup que parla puja el volum; la resta, una mica més fluix.
            // (Els surdos 1 i 2 i el bombo són el fons que marca el pols: quan parla un altre grup, no baixen.)
            if (voice !== null && row !== 8 && row !== 9) extra += BATUCADA_DIALOG[voice].includes(row) ? DIALOG_UP : [0, 1, BOMBO_ROW].includes(row) ? 0 : DIALOG_DOWN;
            // L'agogô alterna les dues campanes segons el ritme.
            const pitch = note ?? (row === 8 && chain ? chain[cuicaIndex++ % chain.length]
                : row === 6 && style.agogo[step] === 'g' ? AGOGO_LOW : row === TABAL_ROW ? tabalNote(bar, step)
                : row === BOMBO_ROW ? bomboNote(bar, step) : BATUCADA[row].note);
            const velocity = force(pitch, step, extra);
            const hit = [bar, step / 4, pitch, velocity];
            // Els altres músics: una mica més fluixos, cadascun amb el seu temps.
            // (Al Percudium també es doblen el repique i l'agogô: tot saturat d'instruments.)
            const doubled = BATUCADA_DOUBLED.has(row) || sound.doubleAll && (row === 4 || row === 6);
            const others = doubled ? players.filter(p => p > 0) : [];
            const lead = !doubled || players.includes(0);
            // (Als surdos, els altres músics també toquen gairebé tan fort com el principal: el so original de la
            // batucada. El to metàl·lic que hi havia el feia la reverberació, i ara els surdos són secs.)
            for (const p of others) line.push([bar, step / 4, pitch, Math.round(velocity * (.9 - p * .04)), null, tight ? 1 : 0, p]);
            if (!lead) return;
            if (pitch === BATUCADA_WHISTLE.note) {
                const at = (bar * 4 + step / 4) * beat;
                if (previousWhistle) {
                    const previousAt = (previousWhistle[0] * 4 + previousWhistle[1]) * beat;
                    previousWhistle[4] = Math.min(previousWhistle[4], at - previousAt);
                }
                hit.push(Math.min(whistleMs / 1000, stopAt - at));
                previousWhistle = hit;
            } else if (tight) hit.push(null, 1); // a temps exacte: tots junts
            line.push(hit);
        };
        // Xiulet del mestre (avisos): durada en segons.
        // (velocity: força exacta; el senyal de canvi de ritme va al màxim, per sobre de tota la colla.)
        const blow = (bar, step, seconds, extra = 0, velocity = null) => {
            const at = (bar * 4 + step / 4) * beat;
            if (at >= stopAt) return;
            line.push([bar, step / 4, BATUCADA_WHISTLE.note, velocity ?? force(BATUCADA_WHISTLE.note, 0, extra), Math.min(seconds, stopAt - at)]);
        };
        // El xiulet del mestre només sona a l'inici de la cançó (i com a senyal abans d'un canvi de ritme): a la resta
        // de seccions no se'n fa cas, tampoc a les cançons desades abans.
        const whistle = !!fx.whistle && type === 'intro';
        // Cop de tota la batucada (aturades i final), a temps exacte. Al Percudium, ben fort però sense forçar-lo
        // a 127 (24 notes a 127 alhora obligaven el limitador a aixafar el so: es distorsionava).
        const unison = (bar, step, extra = 14, pieces = [0, 1, 2, 3, 4, 5, 6]) => [...pieces, ...extraRows].forEach(row =>
            add(bar, step, row, sound.max ? 16 : extra, true, everyone, row === TABAL_ROW ? TABAL_NEGRA : undefined));
        // Diàleg: en cada moment parla un grup. 1: surdos i caixes es responen compàs a compàs;
        // 2: cada mig compàs; 3: primer dialoguen dos grups i, a la segona meitat, s'hi afegeix el tercer.
        // Els dos últims compassos de la secció, tots igual.
        const speaker = (bar, step) => !fx.dialog || bar >= bars - 2 ? null : fx.dialog === 1 ? bar % 2 : fx.dialog === 2 ? (step < 8 ? 0 : 1)
            : bar < Math.floor((bars - 2) / 2) ? bar % 2 : bar % 3;
        // Paradinha (poca energia): sense repique, tamborim ni cuíca; la caixa continua.
        const plays = row => !(quiet && [4, 5, 8].includes(row));
        const hits = (row, i, step, bar) => (i === 8 && phrase ? phrase : i === TABAL_ROW && motif ? motifBar(bar) : row)[step] === '1';
        const groove = (bar, to = 16) => {
            // Virada: cada quatre compassos el repique omple l'últim temps (si no ve una crida).
            const virada = fire && bar % 4 === 3 && to === 16 ? 12 : 16;
            for (let step = 0; step < to; step++) {
                voice = speaker(bar, step);
                rows.forEach((row, i) => {
                    if (i === 4 && step >= virada) return;
                    // Surdo 3 que improvisa: la frase del compàs, amb cops oberts i apagats.
                    if (improv && i === 2) {
                        const stroke = improvised[bar][step];
                        if (stroke !== '.' && plays(2)) add(bar, step, 2, stroke === 'm' ? -6 : 2, false, everyone, stroke === 'm' ? SURDO_MUTED[2] : undefined);
                        return;
                    }
                    // Amb contraritme, el segon músic fa la seva figura i la resta, la del patró.
                    if (counter?.[i]) {
                        if (counter[i][step] === '1' && plays(i)) add(bar, step, i, -4, false, [1]);
                        if (hits(row, i, step, bar) && plays(i)) add(bar, step, i, 0, false, everyone.filter(p => p !== 1));
                        else if (fire && i === 3) add(bar, step, i, -24, false, everyone.filter(p => p !== 1));
                        return;
                    }
                    // (Abans d'una represa, el bombo deixa l'últim temps per als dos cops de marge.)
                    if (i === BOMBO_ROW && bar === pickupBar && step >= 12) return;
                    // Resolució: el primer temps de cada frase, el centre del bombo més fort; la frase del tabal, ben present.
                    const lift = i === BOMBO_ROW && step === 0 && bar % 4 === 0 ? 10 : i === TABAL_ROW && motif ? 6 : 0;
                    if (hits(row, i, step, bar) && plays(i)) add(bar, step, i, lift, !!fx.tutti);
                    // Foc: la caixa omple les semicorxeres buides amb cops fluixos i el xocalho no para.
                    else if (fire && (i === 3 || i === 7)) add(bar, step, i, i === 3 ? -24 : -10);
                });
                if (step >= virada) add(bar, step, 4, (step - 12) * 5 + 4);
                // Arrossegaments: abans de cada accent, la caixa fa un cop fluix una fusa abans (Percudium).
                if (style.graces && !fx.tutti && step > 0 && style.accents[step] === '1' && plays(3)) add(bar, step - .5, 3, -20);
                // Samba: cada surdo apaga la pell (cop sord) quan l'altre toca obert.
                // (Només si aquell surdo toca al patró.)
                if (style.abafado && !fx.tutti) {
                    if (rows[0].includes('1') && rows[1][step] === '1' && rows[0][step] !== '1') add(bar, step, 0, -9, false, everyone, SURDO_MUTED[0]);
                    if (rows[1].includes('1') && rows[0][step] === '1' && rows[1][step] !== '1') add(bar, step, 1, -11, false, everyone, SURDO_MUTED[1]);
                }
            }
            voice = null;
        };
        // Crida (chamada) del repique abans de la secció següent: el repique i la caixa omplen l'últim temps.
        // Amb xiulet: un xiulet llarg i dos de curts avisen del canvi.
        // Amb frase de cançó, abans de la tornada el repique toca sol el final de la frase (la segona meitat del
        // compàs B) i la resta li deixa espai: la caixa manté el moviment amb cops fluixos i els surdos, el pols.
        const call = bar => {
            if (whistle && !fx.signal) { blow(bar, 0, beat * .9, 6); blow(bar, 8, .1); blow(bar, 10, .1); }
            if (motif && part.next === 'chorus') {
                groove(bar, 8);
                for (let step = 8; step < 16; step++) {
                    if (motif.ending[step - 8] === '1') add(bar, step, 4, 8 + (step - 8) * 2, true);
                    if (plays(3)) add(bar, step, 3, -22);
                    if (rows[0][step] === '1') add(bar, step, 0, 0); if (rows[1][step] === '1') add(bar, step, 1, 0);
                }
                pickup(bar);
                return;
            }
            groove(bar, 12);
            for (let step = 12; step < 16; step++) { add(bar, step, 4, (step - 12) * 6, true); add(bar, step, 3, (step - 12) * 5, true); }
            add(bar, 12, 0, 8, true); add(bar, 12, 1, 8, true);
            pickup(bar);
        };
        const breque = !fading && type !== 'outro' && bars > 1 && (ending === 'break' || ending === 'stop');
        // Entrada de timbal (Percudium): un sol surdo i el xiulet del mestre; el surdo creix fins a un redoble
        // i, a la secció següent, entren tots alhora.
        const timbal = (bar, last) => {
            if (bar === 0) { blow(bar, 0, beat * 1.5, 8); blow(bar, 8, .1); blow(bar, 10, .1); }
            if (last) [0, 4, 8].forEach(step => blow(bar, step, .12, 6));
            for (const step of last ? [0, 4, 8, 10, 12, 13, 14, 15] : [0, 4, 8, 12]) {
                const muted = !last && (step === 4 || step === 12);
                add(bar, step, 0, (last ? step * 2 : bar * 4) + (muted ? -8 : 0), false, [0], muted ? SURDO_MUTED[0] : undefined);
            }
        };
        // Final de tots al màxim (Percudium): convenção de tots junts i, a l'últim compàs, quatre cops
        // creixents i un cop final de tots els instruments, tots els músics, al màxim volum.
        const finale = bar => {
            // Tots junts, només de dos en dos o d'un en un (cap traca de cops de tots): el groove, la crida del repique
            // i, a l'últim compàs, dos cops de tots: el primer pregunta (marge del bombo) i el segon, més fort, resol (centre).
            if (bar < bars - 2) { groove(bar); return; }
            if (bar === bars - 2) { call(bar); return; }
            [[0, 4, BOMBO_MARGE, TABAL_CORXERA], [4, 20, BOMBO_CENTRAL, TABAL_NEGRA]].forEach(([step, extra, bombo, tabal]) =>
                [0, 1, 2, 3, 4, 5, 6, 7, ...extraRows].forEach(row => add(bar, step, row, extra, true, everyone, row === TABAL_ROW ? tabal : row === BOMBO_ROW ? bombo : undefined)));
        };
        // Entrada de caixa o repique (Percudium): un sol músic fa un ritme i, alhora, el mestre xiula dos
        // xiulets curts i un de llarg; l'últim compàs creix i, a la secció següent, entren tots.
        // Inici escollit: l'instrument tria el seu ritme compàs a compàs (si n'hi ha menys, es repeteix l'últim)
        // i els xiulets sonen on s'han posat (curts, 0,12 s; llargs, temps i mig). Amb redoble, l'últim compàs creix.
        const opening = (bar, last) => {
            const o = fx.opening, roll = last && o.roll, figure = roll ? OPENING_ROLL : o.steps[Math.min(bar, o.steps.length - 1)];
            // (Força de cada cop: la triada —accents—, si n'hi ha; si no, l'accent de cada temps. Més el volum del timbal.)
            const accents = !roll && o.accents?.[Math.min(bar, o.accents.length - 1)], level = LEVEL_EXTRA[(o.level ?? 3) - 1];
            for (let step = 0; step < 16; step++) {
                if (figure[step] !== '1') continue;
                const note = o.row === TABAL_ROW ? tabalNote(bar, step, figure) : undefined;
                const extra = roll ? step * 3 - 18 : accents ? ACCENT_EXTRA[accents[step]] ?? 0 : step % 4 === 0 ? 4 : 0;
                add(bar, step, o.row, extra + level, false, [0], note);
            }
            for (const [b, step, kind] of o.whistles) if (b === bar) blow(bar, step, kind === 'long' ? beat * 1.5 : .12, 0, WHISTLE_VELOCITY[(o.whistleLevel ?? 4) - 1]);
        };
        const INTRO_FIGURES = { caixa: ['1111111111111111', '1111111111111111'], repique: ['1011011010110110', '1011011011111111'] };
        const solo = (bar, last) => {
            const row = fx.intro === 'caixa' ? 3 : 4, figure = INTRO_FIGURES[fx.intro][last ? 1 : 0];
            const from = last ? 8 : 0;
            blow(bar, from, .12, 6); blow(bar, from + 2, .12, 6); blow(bar, from + 4, beat * (last ? .9 : 1.4), 8);
            for (let step = 0; step < 16; step++) if (figure[step] === '1') add(bar, step, row, last ? step * 1.5 : 0, false, [0]);
        };
        // Solos: en cada compàs parla un solista (amb diversos, es van passant la paraula: torns de `turn` compassos i,
        // a la segona meitat, d'un compàs, perquè el diàleg s'escalfi). Cada solista tria una pregunta o una resposta
        // del seu vocabulari i, per sota, sona el fons triat, més fluix. A l'últim compàs, tots els solistes junts fan
        // un redoble que creix i el fons fa la crida: a la secció següent torna a entrar tota la colla.
        // Solos com un diàleg: els solistes es passen la paraula (torns de `turn` compassos) sobre el fons de surdos o de
        // bombo. Qui pren la paraula imita el ritme de la primera meitat de la frase que acaba de sentir i la contesta
        // amb la segona meitat de la seva; cada solista té un motiu propi (pregunta i resposta) que varia amb un remat
        // quan el repeteix, i el solo creix a poc a poc. A l'últim compàs, qui parla acaba mitja frase i tots els
        // solistes, junts, fan dos cops (no una traca) abans que torni a entrar tota la colla.
        const soloBar = (bar, last) => {
            const o = fx.solos, n = o.players.length, who = Math.floor(bar / o.turn) % n;
            const bed = o.bed === 'surdos' ? [[0, rows[0].includes('1') ? rows[0] : '1000000010000000'], [1, rows[1].includes('1') ? rows[1] : '0000100000001000']]
                : o.bed === 'bombo' ? [[BOMBO_ROW, pattern[BOMBO_ROW]?.includes('1') ? pattern[BOMBO_ROW] : '1000100010001000']] : [];
            for (const [row, figure] of bed) for (let step = 0; step < (last ? 8 : 16); step++) if (figure[step] === '1') add(bar, step, row, -8, false, [0]);
            const grow = Math.round(bar / Math.max(1, bars - 1) * 8);
            const strike = (row, step, mark, figure, extra = 0) => {
                if (mark === '.') return;
                const force = { X: 12, x: 0, o: -22, m: -6, g: 0, G: 12 }[mark] ?? 0;
                const note = row === TABAL_ROW ? (step < 15 && figure[step + 1] !== '.' ? TABAL_CORXERA : TABAL_NEGRA)
                    : row === BOMBO_ROW ? bomboNote(bar, step) : row === 2 && mark === 'm' ? SURDO_MUTED[2]
                    : row === 6 ? ('gG'.includes(mark) ? AGOGO_LOW : BATUCADA[6].note)
                    : row === 8 ? CUICA_CHAINS[soloChain][soloCuica++ % CUICA_CHAINS[soloChain].length] : undefined;
                add(bar, step, row, 8 + force + grow + extra, false, [0], note);
            };
            const row = o.players[who], figure = soloFigure(row, n > 1 && soloPrev && soloPrev.row !== row ? soloPrev.figure : null);
            soloPrev = { row, figure };
            for (let step = 0; step < (last ? 8 : 16); step++) strike(row, step, figure[step], figure);
            if (last) {
                // Dos cops de tots els solistes i el fons, junts: el segon, més fort.
                [[8, 4], [12, 12]].forEach(([step, extra]) => {
                    for (const p of o.players) add(bar, step, p, extra + grow, true, [0], p === TABAL_ROW ? TABAL_NEGRA : p === 6 ? AGOGO_LOW : undefined);
                    for (const [b] of bed) add(bar, step, b, extra - 4, true, [0], b === BOMBO_ROW ? (step === 12 ? BOMBO_CENTRAL : BOMBO_MARGE) : undefined);
                });
            }
        };
        const SOLO_FILLS = ['XxXx', 'X.XX', 'xXxX', 'XXX.', 'X.xX', 'XxX.'];
        const soloFigure = (row, heard = null) => {
            const list = SOLO_VOCAB[row], count = soloCount[row] = (soloCount[row] ?? -1) + 1;
            const question = list[(mix(row * 13) >>> 3) % 3], answer = list[3 + (mix(row * 17) >>> 3) % (list.length - 3)];
            let figure = count % 2 === 0 ? question : answer;
            if (count % 4 >= 2) figure = figure.slice(0, 12) + SOLO_FILLS[(mix(row * 31 + count) >>> 3) % SOLO_FILLS.length];
            // (La imitació conserva el ritme del que s'ha sentit, amb els cops del nou instrument: accentuats o normals.)
            if (heard) figure = [...heard.slice(0, 8)].map(mark => mark === '.' ? '.' : 'XGm'.includes(mark) ? 'X' : 'x').join('') + figure.slice(8);
            return figure;
        };
        const soloChain = (salt >>> 5) % CUICA_CHAINS.length, soloCount = {};
        let soloCuica = 0, soloPrev = null;
        for (let bar = 0; bar < bars; bar++) {
            if (fx.opening) { opening(bar, bar === bars - 1); continue; }
            if (fx.solos) { soloBar(bar, bar === bars - 1); continue; }
            if (fx.intro === 'caixa' || fx.intro === 'repique') { solo(bar, bar === bars - 1); continue; }
            if (fx.intro === 'timbal') { timbal(bar, bar === bars - 1); continue; }
            if (fx.finale && type === 'outro') { finale(bar); continue; }
            if (bar === 0 && part.countIn) {
                // Entrada: el mestre xiula (llarg i tres curts) i el repique compta.
                if (whistle) { blow(bar, 0, beat * 1.5, 6); [8, 10, 12].forEach(step => blow(bar, step, .1)); }
                for (let t = 0; t < 4; t++) add(bar, t * 4, 4, t === 3 ? 14 : 4);
                continue;
            }
            const last = bar === bars - 1;
            if (type === 'outro' && last && !fading) {
                // (Cops finals ben forts però sense passar del límit: amb tres músics, 24 notes alhora.)
                if (closing === 'cold') { unison(bar, 0, 8, [0, 1, 2, 3]); continue; }
                unison(bar, 0, 8, [0, 1, 2, 3, 4, 5, 6, 7]);
                if (closing === 'ring') {
                    for (let step = 2; step < 12; step++) { add(bar, step, 3, step * 2 - 10); add(bar, step, 7, step * 2 - 10); }
                    unison(bar, 12, 12);
                }
                continue;
            }
            if (last && ending === 'silence') continue;
            if (last && (ending === 'break' || (ending === 'stop' && bars > 1))) { unison(bar, 0); continue; }
            const intoNext = last && ending !== 'none' && part.next !== undefined && part.next !== 'end';
            if (intoNext || (type === 'outro' && !fading && bar === bars - 2)) { call(bar); continue; }
            // Abans d'una breca, el xiulet avisa (tres cops curts).
            // (Abans d'una aturada, el xiulet llarg i fort: vegeu més avall.)
            if (breque && bar === bars - 2) { pickupBar = bar; groove(bar); pickup(bar); continue; }
            groove(bar);
        }
        // Senyals del mestre, forts (al màxim) i sempre als temps, perquè encaixin amb qualsevol ritme.
        // · Canvi de ritme: un xiulet llarg (temps i mig) i dos de curts al tercer i al quart temps de l'últim compàs;
        //   després la colla canvia tota junta. (Si la secció acaba amb una aturada o un silenci, al compàs d'abans.)
        // · Aturada (cop de tots i silenci, o compàs de silenci) a mitja cançó: un sol xiulet llarg a la segona meitat
        //   del penúltim compàs, que s'acaba just abans del cop.
        const halt = !fading && type !== 'outro' && bars > 1 && ['break', 'stop', 'silence'].includes(ending);
        // (Força: la del volum de xiulet de la cançó —batucadaWhistleLevel, de l'inici compost—; si no n'hi ha, al màxim.)
        const loud = WHISTLE_VELOCITY[(settings.batucadaWhistleLevel ?? 5) - 1];
        if (fx.signal) {
            const at = Math.max(0, halt ? bars - 2 : bars - 1);
            blow(at, 0, beat * 1.5, 0, loud); blow(at, 8, .14, 0, loud); blow(at, 12, .14, 0, loud);
        } else if (halt) blow(bars - 2, 8, beat * 1.9, 0, loud);
        return line;
    }

    // Gestos de canvi de secció (ska): la secció rítmica prepara junta l'entrada de la següent a l'últim compàs.
    // anticipa: el baix avança la fonamental del primer acord que ve a l'última corxera, el bombo hi pica i la guitarra
    //   es menja l'últim contratemps; puja: el baix hi arriba per semitons (3 i 3½) amb el bombo; buit: tots fan un cop
    //   al tercer temps i deixen el quart buit perquè la secció següent entri sobre el silenci.
    const SECTION_PUSHES = ['anticipa', 'puja', 'buit'];
    function sectionPush(push, bassLine, drumLine, chords, bars, nextRoot) {
        const last = bars - 1, from = push === 'anticipa' ? 3.5 : 3;
        const root = chords[last].root, target = nextRoot === undefined ? root : root - 6 + ((nextRoot - (root - 6)) % 12 + 12) % 12;
        // Baix: el que sonava fins al gest es manté (escurçat perquè no s'hi encavalqui) i després, el gest.
        for (let i = bassLine.length - 1; i >= 0; i--) {
            const n = bassLine[i];
            if (n[0] !== last) continue;
            if (n[1] >= from) bassLine.splice(i, 1); else n[3] = Math.min(n[3], from - n[1] - .05);
        }
        if (push === 'anticipa') bassLine.push([last, 3.5, target, .5, 1.25]);
        if (push === 'puja') bassLine.push([last, 3, target - 2, .45, 1.1], [last, 3.5, target - 1, .45, 1.2]);
        if (push === 'buit') bassLine.push([last, 3, root, .3, 1.25]);
        // Bateria: fora el redoble a partir del gest; el bombo (i la caixa al buit) marca el gest amb el baix.
        for (let i = drumLine.length - 1; i >= 0; i--) if (drumLine[i][0] === last && drumLine[i][1] >= from) drumLine.splice(i, 1);
        if (push === 'anticipa') drumLine.push([last, 3.5, 36, 118]);
        if (push === 'puja') drumLine.push([last, 3, 36, 112], [last, 3.5, 36, 118], [last, 3.5, 38, 100]);
        if (push === 'buit') drumLine.push([last, 3, 36, 120], [last, 3, 38, 112]);
        drumLine.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    }
    function composeDrumLine(styleName, index, type, bars, energy, options = {}) {
        const g = DRUM_GROOVES[styleName][index], line = [];
        // Mida del redoble final segons el que ve després.
        const next = options.next, ending = options.ending || 'fill';
        // Tancament de la cançó (només a l'outro): 'hit' cop final, 'fade' el groove continua
        // (la cançó s'esvaeix), 'cold' tall en sec sense plats, 'ring' redoble llarg i acord final.
        const closing = type === 'outro' ? options.closing || 'hit' : 'hit', fading = closing === 'fade';
        const size = next === 'chorus' || next === 'solo' || next === 'end' ? 'big' : next === undefined ? null : next === type ? 'small' : 'medium';
        // Punk: abans d'una tornada, redobles propis que acaben amb un cop sec (bombo, caixa i plat
        // apagat junts) i un instant de silenci.
        const intoChorus = styleName === 'punk' && next === 'chorus';
        const pickFill = (wanted, salt = 0) => { const list = intoChorus && wanted === 'big' ? PUNK_FILLS : FILLS[wanted]; return list[((options.fill || 0) * 7 + salt * 3 + index) % list.length]; };
        const hit = (b, t, note, force) => line.push([b, t, note, force]);
        const big = energy >= 70, quiet = energy < 45, half = Math.max(1, Math.floor(bars / 2));
        // Atzar fix per compàs (la mateixa secció sona sempre igual).
        const vary = b => { let h = Math.imul((options.fill || 0) + 1, 2654435761) ^ Math.imul(b + 1, 40503) ^ Math.imul(index + 1, 97);
            h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
        const buildBars = type === 'intro' ? Math.min(2, half) : 0;
        for (let b = 0; b < bars; b++) {
            const final = type === 'outro' && b === bars - 1 && !fading;
            // Final: redoble gran al penúltim compàs i cop final de tota la banda.
            const last = !fading && (b === bars - 1 || (type === 'outro' && b === bars - 2 && bars > 1));
            if (final && closing === 'cold') { hit(b, 0, 36, 120); hit(b, 0, 38, 112); continue; }
            if (final && closing === 'ring') {
                // Acord llarg: cop, redoble de ride que creix i últim cop a la quarta part.
                hit(b, 0, 36, 118); hit(b, 0, 49, 112);
                for (let t = .5; t < 3; t += .25) hit(b, t, 51, 50 + Math.round(t * 18));
                hit(b, 3, 36, 122); hit(b, 3, 38, 110); hit(b, 3, 49, 118); hit(b, 3, 57, 104); continue;
            }
            if (final) { hit(b, 0, 36, 118); hit(b, 0, 38, 104); hit(b, 0, 49, 112); hit(b, 0, 57, 100); continue; }
            if (closing === 'ring' && type === 'outro' && b === bars - 2) {
                // Penúltim compàs: caixa en semicorxeres que creix i baixa pels toms.
                for (let k = 0; k < 16; k++) hit(b, k / 4, k < 8 ? 38 : [50, 48, 47, 45, 43, 41][Math.floor((k - 8) * 6 / 8)], 60 + k * 4);
                hit(b, 0, 36, 108); hit(b, 0, 49, 100); continue;
            }
            // Compte d'entrada: quatre cops de baqueta i comença la banda.
            if (options.countIn && b === 0) { [0, 1, 2, 3].forEach((t, k) => hit(b, t, 37, k < 3 ? 92 : 108)); continue; }
            // Silenci al mig de la cançó: 'break' un cop de tota la banda i silenci
            // fins a la secció següent; 'silence' l'últim compàs sencer en silenci.
            if (ending === 'break' && b === bars - 1) { hit(b, 0, 36, 118); hit(b, 0, 38, 108); hit(b, 0, 49, 110); continue; }
            if (ending === 'silence' && b === bars - 1) continue;
            // Aturada de la banda: un cop junts i silenci fins al redoble que entra.
            if (ending === 'stop' && b === bars - 1 && bars > 1) {
                hit(b, 0, 36, 116); hit(b, 0, 38, 106); hit(b, 0, 49, 108);
                pickFill('small', 1).forEach(([t, note, force]) => hit(b, t, note, force));
                continue;
            }
            const build = b < buildBars, drop = type === 'bridge' && b < half;
            const crescendo = last && (type === 'prechorus' || type === 'bridge');
            const fillSize = last && ending !== 'none' ? (type === 'outro' ? 'big' : size ? (quiet && size === 'big' ? 'medium' : size) : big ? 'big' : quiet ? 'small' : 'medium') : null;
            const fillFrom = crescendo ? 0 : !fillSize ? 4 : Math.min(...pickFill(fillSize).map(([t]) => t));
            // Punk: a les tornades, plat a l'u de cada compàs; a la resta, a l'inici i cada quatre compassos.
            const punkChorus = styleName === 'punk' && type === 'chorus';
            if (!build && !drop && (punkChorus || (b === buildBars && !quiet) || (b > 0 && b % 4 === 0 && big))) hit(b, 0, 49, punkChorus ? (b % 4 === 0 ? 108 : 96) : b ? 92 : big ? 108 : 96);
            (build ? [0] : g.kick).forEach((t, k) => { if (t < fillFrom) hit(b, t, 36, build ? 92 : k ? 106 : 112); });
            if (!build) g.snare.forEach(t => {
                if (t < fillFrom) (drop || quiet || g.rim) ? hit(b, t, 37, drop || quiet ? 80 : 94) : hit(b, t, 38, 106);
            });
            // Notes fantasma a la caixa (cops molt fluixos entre els accents): el bateria no toca de manera mecànica.
            if (!build && !drop && !quiet && g.ghosts) g.ghosts.forEach(t => { if (t < fillFrom) hit(b, t, 38, 34 + Math.round(vary(b * 7 + t * 4) * 10)); });
            const hat = build ? 'eighths' : drop ? 'quarters' : g.hat;
            const steps = hat === 'sixteenths' ? 16 : hat === 'quarters' ? 4 : 8;
            for (let k = 0; k < steps; k++) {
                const t = k * 4 / steps; if (t >= fillFrom) break;
                if (hat === 'sixteenths') hit(b, t, 42, [78, 42, 60, 42][k % 4]);
                else if (hat === 'quarters') hit(b, t, big && !drop ? 51 : 42, drop ? 58 : 84);
                else if (hat === 'toms') hit(b, t, k % 4 === 3 ? 45 : 43, k % 2 ? 68 : 88);
                else if (hat === 'tribal') { hit(b, t, 41, k % 2 ? 70 : 98); if (k === 3 || k === 7) hit(b, t, 45, 86); }
                else if (hat === 'crash') hit(b, t, k % 2 ? 51 : 49, k % 2 ? 62 : 82);
                // Ride de swing: negres («ding») i la tercera corxera de treset abans del 2 i del 4 («ding-a»).
                else if (hat === 'ride') { if (k % 2 === 0) hit(b, t, 51, k % 4 === 2 ? 86 : 74); if (k === 1 || k === 5) hit(b, t + .17, 51, 58); }
                else if (hat === 'offbeat') hit(b, t, k % 2 && big ? 46 : 42, k % 2 ? 84 : 48);
                else hit(b, t, k === 7 && !quiet && !build ? 46 : 42, k % 2 ? 56 : 76);
            }
            // Punk: el bateria no toca tots els compassos iguals (bombos i caixes de més, plat a contratemps).
            if (styleName === 'punk' && !build && !drop && !last && !quiet && !crescendo) {
                const v = vary(b);
                if (v < .2) hit(b, 1.5, 36, 96);
                else if (v < .35) hit(b, 3.5, 36, 98);
                else if (v < .45) hit(b, 2.75, 38, 72);
                else if (v < .53 && big) hit(b, 1.5, 49, 92);
                else if (v < .6) hit(b, 3.75, 38, 66);
            }
            // Segona bateria a contratemps: timbal base a cada contratemps i charles obert a 2 i 4.
            if (options.offbeat && !build && !crescendo) for (let t = .5; t < Math.min(4, fillFrom); t += 1) {
                hit(b, t, 43, 86); if (t === 1.5 || t === 3.5) hit(b, t, 46, 72);
            }
            if (crescendo) {
                // Caixa en corxeres i després semicorxeres, cada cop més forta.
                [0, 1, 2, 3].forEach(t => hit(b, t, 36, 104));
                [0, .5, 1, 1.5, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75].forEach((t, k) => hit(b, t, 38, 62 + k * 5));
            } else if (last && g.roll) {
                for (let t = fillFrom; t < 4; t += .125) hit(b, t, 42, 50 + Math.round((t - fillFrom) * 28));
                hit(b, 3.5, 38, 98); if (big) hit(b, 3.75, 38, 104);
            } else if (last && ending !== 'none') {
                const wanted = type === 'outro' ? 'big' : size ? (quiet && size === 'big' ? 'medium' : size) : big ? 'big' : quiet ? 'small' : 'medium';
                const fill = pickFill(wanted);
                fill.forEach(([t, note, force]) => hit(b, t, note, force));
                if (wanted === 'big' && !fill.some(([t, note]) => note === 36 && t === 3)) hit(b, 3, 36, 104);
            } else if (b % 4 === 3 && !build && !drop && !quiet) {
                // Petit avís al final de cada frase de quatre compassos.
                hit(b, 3.75, 38, 64); if (!g.kick.includes(3.5)) hit(b, 3.5, 36, 92);
            }
        }
        return line;
    }
    // ── Harmonia per símbols ────────────────────────────────────────────
    // Graus romans amb alteracions: majúscula = major, minúscula = menor;
    // «7» = setena (dominant si és major), «maj7», «°» = disminuït, «sus4», i
    // dominants secundàries amb «/» (V7/vi). Permet acords prestats (bVII, iv,
    // bVI...) i el llenguatge propi de cada subgènere.
    const ROMAN = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
    const QUALITY = { maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], dom7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10], sus4: [0, 5, 7] };
    function parseChordSymbol(symbol) {
        const m = /^([b#]?)(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(°|maj7|7|sus4)?$/.exec(symbol);
        if (!m) throw new Error(`Acord desconegut: ${symbol}`);
        const upper = m[2] === m[2].toUpperCase();
        const offset = ROMAN[m[2].toUpperCase()] + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0);
        const quality = m[3] === '°' ? 'dim' : m[3] === 'maj7' ? 'maj7' : m[3] === '7' ? (upper ? 'dom7' : 'min7') : m[3] === 'sus4' ? 'sus4' : upper ? 'maj' : 'min';
        return { offset, quality };
    }
    function chordFromSymbol(tonic, symbol) {
        // Acord partit («ii7|V7»): dos acords al mateix compàs; el segon (half) sona a la segona meitat.
        if (symbol.includes('|')) { const [first, second] = symbol.split('|'); return { ...chordFromSymbol(tonic, first), symbol, half: chordFromSymbol(tonic, second) }; }
        const [main, target] = symbol.split('/');
        const base = target ? (tonic + parseChordSymbol(target).offset + 12) % 12 : tonic;
        const { offset, quality } = parseChordSymbol(main), root = (base + offset + 12) % 12;
        const pcs = QUALITY[quality].map(i => (root + i) % 12);
        return { degree: -1, symbol, pcs, root: bassOf(pcs[0]), notes: voice(pcs, 55, false) };
    }
    // ── Subgèneres: cadascun té el seu llenguatge ───────────────────────
    // Tempo, tonalitats, ritmes, balanceig, sons, efectes i progressions pròpies.
    const SUBGENRES = {
        jamaican: { name: 'Ska jamaicà (anys 60)', style: 'ska', bpm: [110, 128], swing: .45, keys: [[5, 'major'], [10, 'major'], [3, 'major'], [0, 'major'], [7, 'major']],
            groove: { drums: [0, 3, 6], bass: [0, 3, 5], guitar: [0, 1] }, base: ['drums', 'bass', 'guitar', 'organ'], timbres: { drums: 'club', bass: 'growly', trombone: 'vsco' }, humanize: .65,
            description: 'Jazz i rhythm and blues jamaicà: balanceig, kit de club de jazz, baix de dits greu, acords de setena i secció de vents fent el tema.',
            harmony: { major: {
                verse: [['I', 'vi', 'ii7', 'V7'], ['I', 'IV', 'I', 'V7'], ['Imaj7', 'vi7', 'ii7', 'V7'], ['I', 'I7', 'IV', 'iv'], ['I', 'V7/ii', 'ii7', 'V7'], ['I', 'V7/vi', 'vi7', 'V7/V']],
                chorus: [['IV', 'V7', 'I', 'vi'], ['ii7', 'V7', 'I', 'VI7'], ['I', 'IV', 'V7', 'IV'], ['I', 'vi7', 'ii7', 'V7'], ['IV', 'V7/ii', 'ii7', 'V7']],
                prechorus: [['ii7', 'V7', 'ii7', 'V7']], bridge: [['IV', 'iv', 'I', 'VI7'], ['ii7', 'V7', 'iii7', 'VI7']],
                // Solos sobre una base diferent del tema (com els Skatalites): vamp de ii–V i girs de jazz.
                solo: [['ii7', 'V7', 'I', 'vi7'], ['iii7', 'VI7', 'ii7', 'V7'], ['I', 'V7/IV', 'IV', 'iv']] } } },
        rocksteady: { name: 'Rocksteady', style: 'ska', bpm: [100, 108], swing: .15, keys: [[9, 'minor'], [2, 'minor'], [7, 'minor'], [0, 'minor'], [0, 'major'], [5, 'major']],
            groove: { drums: [1, 3, 8], bass: [1, 3, 6], guitar: [2] }, base: ['drums', 'bass', 'guitar', 'organ'], timbres: { trumpet: 'muted', bass: 'finger', drums: 'lofi' }, humanize: .7,
            description: 'Més lent i greu que l’ska: one drop, baix dub en primer pla, orgue de fons i vents amb sordina.',
            harmony: { minor: {
                verse: [['i', 'bVII', 'bVI', 'bVII'], ['i', 'iv', 'bVII', 'bIII'], ['i7', 'iv7', 'i7', 'v7'], ['i', 'iv', 'bVII', 'i'], ['i', 'bVII', 'iv', 'i']],
                chorus: [['bVI', 'bVII', 'i', 'i'], ['iv', 'bVII', 'bIII', 'bVI'], ['i', 'bVI', 'bIII', 'bVII'], ['iv', 'bVII', 'i', 'i'], ['i', 'iv', 'i', 'bVII']],
                bridge: [['iv', 'i', 'bVI', 'V7']], solo: [['i', 'iv', 'bVII', 'bIII'], ['iv7', 'bVII', 'i7', 'i7']] },
              major: { verse: [['I', 'vi', 'IV', 'V'], ['I', 'iii', 'IV', 'V']], chorus: [['IV', 'I', 'V', 'vi']], bridge: [['vi', 'IV', 'ii', 'V7']] } } },
        twotone: { name: 'Ska 2-tone', style: 'ska', bpm: [132, 156], swing: 0, keys: [[0, 'major'], [7, 'major'], [5, 'major'], [10, 'major'], [9, 'minor'], [2, 'minor'], [7, 'minor']],
            groove: { drums: [0, 4, 6], bass: [0, 2], guitar: [0, 1] }, base: ['drums', 'bass', 'guitar'], timbres: {}, humanize: .5,
            description: 'L’ska britànic de finals dels 70: més ràpid i nerviós, guitarra a contratemps, orgue i metalls amb riffs.',
            harmony: { major: {
                verse: [['I', 'vi', 'IV', 'V'], ['I', 'IV', 'I', 'V'], ['I', 'V7/vi', 'vi', 'IV']],
                chorus: [['I', 'V', 'vi', 'IV'], ['IV', 'V', 'iii', 'vi'], ['vi', 'IV', 'I', 'V']],
                prechorus: [['ii', 'V', 'ii', 'V']], bridge: [['ii', 'V', 'I', 'vi'], ['IV', 'iv', 'I', 'I']] },
              minor: { verse: [['i', 'bVII', 'bVI', 'V7'], ['i', 'iv', 'bVII', 'i']], chorus: [['bVI', 'bVII', 'i', 'i'], ['i', 'bIII', 'bVII', 'iv']], bridge: [['iv', 'V7', 'i', 'bVI']] } } },
        nutty: { name: 'Nutty sound (estil Madness)', style: 'ska', bpm: [126, 152], swing: 0, keys: [[0, 'major'], [5, 'major'], [7, 'major'], [10, 'major'], [2, 'minor'], [9, 'minor'], [0, 'minor']],
            groove: { drums: [0, 2, 6], bass: [0, 3, 2], guitar: [0, 1] }, base: ['drums', 'bass', 'guitar', 'piano'], timbres: { drums: 'real', bass: 'finger' }, humanize: .55,
            description: 'El so «nutty» del Londres del 79: ska 2-tone amb piano de pub, saxo tenor al davant, acords de music-hall i aturades de tota la banda.',
            harmony: { major: {
                verse: [['I', 'VI7', 'ii', 'V7'], ['I', 'iii', 'IV', 'V'], ['I', 'I7', 'IV', 'iv'], ['I', 'bVII', 'IV', 'I']],
                chorus: [['IV', 'V', 'I', 'vi'], ['I', 'V7/vi', 'vi', 'IV'], ['IV', 'iv', 'I', 'VI7']],
                prechorus: [['ii', 'V7', 'ii', 'V7'], ['IV', 'V', 'IV', 'V']], bridge: [['vi', 'II7', 'IV', 'V7'], ['bVI', 'bVII', 'I', 'I']] },
              minor: {
                verse: [['i', 'bVII', 'bVI', 'V7'], ['i', 'iv', 'i', 'V7'], ['i', 'bIII', 'iv', 'V7']],
                chorus: [['bVI', 'bVII', 'i', 'i'], ['iv', 'V7', 'i', 'bVI'], ['i', 'bVII', 'bIII', 'V7']], bridge: [['iv', 'bVII', 'bIII', 'V7']] } } },
        bossreggae: { name: 'Early reggae (boss reggae del 69)', style: 'ska', bpm: [100, 116], swing: .2, keys: [[0, 'major'], [5, 'major'], [7, 'major'], [10, 'major'], [9, 'minor'], [2, 'minor']],
            groove: { drums: [1, 3, 2, 8], bass: [1, 3, 6], guitar: [1, 0] }, base: ['drums', 'bass', 'guitar', 'organ', 'piano'], timbres: { drums: 'club', bass: 'finger', trumpet: 'muted' }, humanize: .65,
            description: 'El reggae primerenc dels sound systems del 69: més lent, orgue «bubble» fent de motor, piano i guitarra a contratemps i baix melòdic en primer pla.',
            harmony: { major: {
                verse: [['I', 'IV', 'I', 'IV'], ['I', 'V', 'I', 'V'], ['I', 'ii', 'I', 'ii'], ['I', 'bVII', 'I', 'bVII']],
                chorus: [['IV', 'V', 'I', 'I'], ['I', 'IV', 'V', 'IV'], ['IV', 'I', 'V', 'I']], bridge: [['vi', 'IV', 'vi', 'V']] },
              minor: { verse: [['i', 'iv', 'i', 'iv'], ['i', 'bVII', 'i', 'bVII']], chorus: [['bVI', 'bVII', 'i', 'i'], ['iv', 'i', 'bVII', 'i']], bridge: [['iv', 'iv', 'V7', 'V7']] } } },
        skaswing: { name: 'Ska-swing (jump blues)', style: 'ska', bpm: [150, 176], swing: .55, keys: [[5, 'major'], [10, 'major'], [3, 'major'], [0, 'major'], [7, 'major'], [7, 'minor'], [2, 'minor']],
            groove: { drums: [0, 7], bass: [0, 5], guitar: [0, 1] }, base: ['drums', 'bass', 'guitar', 'piano'], timbres: { drums: 'jazz', bass: 'finger', trombone: 'vsco' }, humanize: .6, countIn: true,
            description: 'Ska a ritme de swing: balanceig marcat, baix caminant, piano de boogie i tota la secció de vents fent riffs de big band.',
            harmony: { major: {
                verse: [['I', 'VI7', 'II7', 'V7'], ['I', 'I7', 'IV', 'iv'], ['I', 'IV', 'I', 'V7'], ['I', 'vi7', 'ii7', 'V7'], ['I', 'V7/IV', 'IV', 'V7/V']],
                chorus: [['IV', 'IV7', 'I', 'VI7'], ['ii7', 'V7', 'I', 'VI7'], ['I', 'I7', 'IV', 'V7'], ['I', 'V7/ii', 'ii7', 'V7']],
                prechorus: [['ii7', 'V7', 'ii7', 'V7']], bridge: [['III7', 'VI7', 'II7', 'V7']],
                solo: [['I', 'I7', 'IV', 'IV7'], ['ii7', 'V7', 'iii7', 'VI7'], ['I', 'VI7', 'ii7', 'V7']] },
              minor: { verse: [['i', 'iv', 'i', 'V7'], ['i', 'bVI', 'V7', 'i']], chorus: [['iv', 'i', 'V7', 'i'], ['bVI', 'V7', 'i', 'i']], bridge: [['iv', 'bVII', 'bIII', 'V7']] } } },
        skapunk: { name: 'Ska-punk', style: 'ska', bpm: [160, 180], swing: 0, keys: [[7, 'major'], [0, 'major'], [10, 'major'], [5, 'major'], [3, 'major'], [9, 'minor'], [2, 'minor']],
            groove: { drums: [4, 5], bass: [2, 4], guitar: [3, 4] }, base: ['drums', 'bass', 'guitar'], timbres: { drums: 'real', bass: 'pick' }, humanize: .45, countIn: true,
            description: 'Estrofes a contratemps i tornades amb guitarres distorsionades i metalls a l’uníson, a tota velocitat.',
            harmony: { major: {
                verse: [['I', 'IV', 'V', 'IV'], ['I', 'bVII', 'IV', 'I'], ['I', 'V', 'IV', 'V']],
                chorus: [['I', 'V', 'vi', 'IV'], ['IV', 'I', 'V', 'vi'], ['I', 'IV', 'bVII', 'IV']], bridge: [['vi', 'IV', 'I', 'V']] },
              minor: { verse: [['i', 'bVI', 'bVII', 'i']], chorus: [['bVI', 'bVII', 'i', 'bIII']], bridge: [['iv', 'bVI', 'bVII', 'V']] } } },
        punk77: { name: 'Punk del 77', style: 'punk', bpm: [180, 205], swing: 0, keys: [[9, 'major'], [4, 'major'], [2, 'major'], [7, 'major'], [0, 'major'], [4, 'minor'], [9, 'minor']],
            groove: { drums: [0, 2, 5], bass: [0, 1, 3], guitar: [0, 1, 2, 4] }, base: ['drums', 'bass', 'guitar'], timbres: { drums: 'rusty', bass: 'pick', guitar: 'clean' }, humanize: .75, countIn: true,
            fx: { type: 'distortion', drive: 60, tone: 60 }, fxChoices: [['distortion', 55, 65], ['overdrive', 70, 60], ['crunch', 75, 55], ['fuzz', 55, 50]],
            description: 'Tres acords, corxeres a cops avall i tornades per cridar: directe, ràpid i sense floritures.',
            harmony: { major: {
                verse: [['I', 'IV', 'V', 'IV'], ['I', 'I', 'IV', 'V'], ['I', 'bVII', 'IV', 'I']],
                chorus: [['I', 'IV', 'V', 'I'], ['IV', 'V', 'I', 'I'], ['I', 'V', 'IV', 'IV']], bridge: [['IV', 'IV', 'V', 'V'], ['vi', 'IV', 'I', 'V']] },
              minor: {
                verse: [['i', 'bVII', 'bVI', 'bVII'], ['i', 'iv', 'bVII', 'i'], ['i', 'bIII', 'bVII', 'iv']],
                chorus: [['bVI', 'bVII', 'i', 'i'], ['i', 'bVII', 'iv', 'i'], ['bIII', 'bVII', 'i', 'V']], bridge: [['iv', 'iv', 'V', 'V']] } } },
        oi: { name: 'Street punk / Oi!', style: 'punk', bpm: [150, 174], swing: 0, keys: [[9, 'major'], [4, 'major'], [2, 'major'], [7, 'major'], [0, 'major']],
            groove: { drums: [0, 5], bass: [0, 3], guitar: [1, 0, 4] }, base: ['drums', 'bass', 'guitar'], timbres: { drums: 'real', bass: 'pick', guitar: 'clean' }, humanize: .7, countIn: true,
            fx: { type: 'crunch', drive: 70, tone: 55 }, fxChoices: [['crunch', 70, 55], ['overdrive', 60, 55], ['distortion', 45, 60]],
            description: 'Punk de carrer i de grada: mig temps amb pes, acords oberts que ressonen i tornades d’himne per cantar tots alhora.',
            harmony: { major: {
                verse: [['I', 'IV', 'I', 'V'], ['I', 'V', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']],
                chorus: [['I', 'IV', 'V', 'IV'], ['IV', 'I', 'V', 'I'], ['I', 'V', 'vi', 'IV']],
                prechorus: [['IV', 'IV', 'V', 'V']], bridge: [['vi', 'IV', 'I', 'V'], ['bVII', 'IV', 'I', 'I']] } } },
        skatepunk: { name: 'Skate punk (hardcore melòdic)', style: 'punk', bpm: [196, 220], swing: 0, keys: [[2, 'major'], [7, 'major'], [0, 'major'], [4, 'minor'], [11, 'minor'], [9, 'minor'], [2, 'minor']],
            groove: { drums: [3, 0], bass: [0, 3], guitar: [0, 2] }, base: ['drums', 'bass', 'guitar'], timbres: { drums: 'real', bass: 'pick', guitar: 'clean' }, humanize: .35, countIn: true,
            fx: { type: 'distortion', drive: 65, tone: 60 }, fxChoices: [['distortion', 65, 60], ['overdrive', 75, 62]],
            description: 'Californià i a tota velocitat: bateria a doble temps, progressions melòdiques, guitarra solista fent octaves i un pont a mig temps per agafar aire.',
            harmony: { major: {
                verse: [['vi', 'IV', 'I', 'V'], ['I', 'V', 'vi', 'IV'], ['I', 'iii', 'vi', 'IV']],
                chorus: [['IV', 'I', 'V', 'vi'], ['I', 'V', 'vi', 'IV'], ['vi', 'IV', 'I', 'V']],
                prechorus: [['IV', 'V', 'IV', 'V']], bridge: [['ii', 'IV', 'vi', 'V'], ['IV', 'V', 'iii', 'vi']] },
              minor: {
                verse: [['i', 'bVI', 'bIII', 'bVII'], ['i', 'bVII', 'bVI', 'bVII'], ['i', 'bIII', 'bVII', 'bVI']],
                chorus: [['bVI', 'bIII', 'bVII', 'i'], ['i', 'bVI', 'bIII', 'bVII'], ['bIII', 'bVII', 'i', 'bVI']], bridge: [['iv', 'bVI', 'bVII', 'V']] } } },
        garage: { name: 'Garage punk', style: 'punk', bpm: [148, 176], swing: 0, keys: [[4, 'major'], [9, 'major'], [7, 'major'], [2, 'major'], [4, 'minor'], [9, 'minor']],
            groove: { drums: [0, 4, 5], bass: [0, 3], guitar: [1, 2, 4] }, base: ['drums', 'bass', 'guitar', 'organ'], timbres: { drums: 'lofi', bass: 'finger', guitar: 'clean' }, humanize: .85, countIn: true,
            fx: { type: 'fuzz', drive: 65, tone: 50 }, fxChoices: [['fuzz', 65, 50], ['fuzz', 45, 60], ['crunch', 80, 50], ['lofi', 60, 50]],
            description: 'Cru i de local d’assaig: guitarra amb fuzz, orgue de combo, bateria de so antic i riffs de tres acords tocats amb més ganes que precisió.',
            harmony: { major: {
                verse: [['I', 'bVII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'IV', 'I', 'IV'], ['I', 'I', 'bVII', 'IV']],
                chorus: [['IV', 'bVII', 'I', 'I'], ['I', 'IV', 'bVII', 'IV'], ['V', 'IV', 'I', 'I']], bridge: [['bVI', 'bVII', 'I', 'I'], ['IV', 'IV', 'V', 'V']] },
              minor: { verse: [['i', 'bIII', 'iv', 'i'], ['i', 'bVII', 'i', 'bVII']], chorus: [['bVI', 'bVII', 'i', 'i'], ['i', 'iv', 'bVII', 'i']], bridge: [['iv', 'iv', 'V', 'V']] } } },
        postpunk: { name: 'Post-punk', style: 'punk', bpm: [140, 164], swing: 0, keys: [[4, 'minor'], [9, 'minor'], [11, 'minor'], [2, 'minor']],
            groove: { drums: [7, 4, 0], bass: [3, 4], guitar: [2, 4] }, base: ['drums', 'bass', 'guitar'], timbres: { drums: 'room', bass: 'pick', guitar: 'clean' }, humanize: .3,
            fx: { type: 'crunch', drive: 30, tone: 65 }, fxChoices: [['crunch', 30, 65], ['tape', 50, 60], ['overdrive', 30, 62]],
            description: 'Fosc i tens: el baix porta el riff, la guitarra és prima i fa arpegis, la bateria és seca i la veu canta greu.',
            harmony: { minor: {
                verse: [['i', 'i', 'bVI', 'bVII'], ['i', 'bVI', 'bIII', 'bVII'], ['i', 'iv', 'i', 'bVII'], ['i', 'bVII', 'bVI', 'bVI']],
                chorus: [['bVI', 'bVII', 'i', 'i'], ['bIII', 'bVII', 'i', 'bVI'], ['iv', 'bVI', 'bVII', 'i']], bridge: [['bVI', 'bVI', 'iv', 'V'], ['iv', 'i', 'bVII', 'bVII']] } } },
        hardcore: { name: 'Hardcore', style: 'punk', bpm: [200, 220], swing: 0, keys: [[11, 'minor'], [4, 'minor'], [9, 'minor'], [2, 'minor']],
            groove: { drums: [6, 2], bass: [3, 4], guitar: [2, 0] }, base: ['drums', 'bass', 'guitar'], timbres: { drums: 'rusty', bass: 'growly', guitar: 'clean' }, drumTune: -2, humanize: .5, countIn: true,
            fx: { type: 'fuzz', drive: 75, tone: 55 },
            description: 'Molt ràpid i agressiu: D-beat, fuzz, tornades en doble temps i un tros lent i pesant («breakdown»).',
            harmony: { minor: {
                // Riffs cromàtics de quintes (bII, bIII): el so del hardcore.
                verse: [['i', 'bVI', 'bVII', 'i'], ['i', 'i', 'bII', 'i'], ['i', 'iv', 'bVI', 'bVII'], ['i', 'bII', 'bIII', 'bII'], ['i', 'bII', 'i', 'bVII']],
                chorus: [['bVI', 'bVII', 'i', 'i'], ['i', 'bIII', 'bVII', 'bVI'], ['i', 'bII', 'bVI', 'bVII']], bridge: [['i', 'bII', 'i', 'bII']] } } },
        poppunk: { name: 'Pop-punk', style: 'punk', bpm: [165, 185], swing: 0, keys: [[2, 'major'], [7, 'major'], [4, 'major'], [9, 'major'], [0, 'major']],
            groove: { drums: [0, 3], bass: [1, 4], guitar: [1, 0] }, base: ['drums', 'bass', 'guitar'], timbres: { drums: 'real', bass: 'finger', guitar: 'clean' }, humanize: .3, countIn: true,
            fx: { type: 'overdrive', drive: 55, tone: 60 },
            description: 'Melòdic i lluminós: tornades enganxoses, guitarres amb overdrive, arpegis i pujada de to final.',
            harmony: { major: {
                // Amb el iv menor prestat (el gir agredolç del pop-punk).
                verse: [['I', 'V', 'vi', 'IV'], ['vi', 'IV', 'I', 'V'], ['I', 'iii', 'IV', 'V'], ['I', 'IV', 'iv', 'I']],
                chorus: [['I', 'V', 'vi', 'IV'], ['IV', 'I', 'V', 'vi'], ['vi', 'IV', 'I', 'V'], ['I', 'V', 'IV', 'iv']],
                prechorus: [['IV', 'V', 'vi', 'V'], ['IV', 'iv', 'I', 'V']], bridge: [['ii', 'IV', 'vi', 'V'], ['IV', 'V', 'iii', 'vi'], ['IV', 'iv', 'I', 'V']] } } },
        eastbay: { name: 'Punk californià (East Bay)', style: 'punk', bpm: [168, 192], swing: 0, keys: [[4, 'major'], [9, 'major'], [2, 'major'], [7, 'major'], [0, 'major'], [4, 'minor']],
            groove: { drums: [0, 3, 5], bass: [3, 0, 4], guitar: [0, 1, 4] }, base: ['drums', 'bass', 'guitar'], timbres: { drums: 'real', bass: 'pick', guitar: 'clean' }, humanize: .5, countIn: true,
            fx: { type: 'crunch', drive: 75, tone: 60 }, fxChoices: [['crunch', 75, 60], ['distortion', 55, 62], ['overdrive', 75, 58], ['crunch', 58, 48], ['crunch', 88, 70],
                ['overdrive', 55, 66], ['distortion', 40, 52], ['tape', 85, 58], ['boost', 90, 64], ['fuzz', 35, 50]],
            description: 'El punk de l’East Bay dels 90 (a l’estil de Green Day i Rancid): acords amb crunch apagats a l’estrofa i oberts a la tornada, baix inquiet que fa melodia, tornades per cantar a cor i un pont a mig temps.',
            harmony: { major: {
                verse: [['I', 'V', 'vi', 'iii'], ['I', 'IV', 'V', 'IV'], ['I', 'bVII', 'IV', 'I'], ['I', 'V', 'IV', 'V']],
                chorus: [['IV', 'V', 'I', 'vi'], ['IV', 'I', 'V', 'I'], ['I', 'V', 'vi', 'IV'], ['IV', 'V', 'I', 'I']],
                prechorus: [['IV', 'V', 'I', 'vi'], ['ii', 'IV', 'V', 'V']], bridge: [['vi', 'IV', 'V', 'V'], ['IV', 'V', 'IV', 'V'], ['vi', 'V', 'IV', 'V']] },
              minor: {
                verse: [['i', 'bVII', 'bVI', 'bVII'], ['i', 'bIII', 'bVII', 'iv']],
                chorus: [['bVI', 'bVII', 'i', 'i'], ['bIII', 'bVII', 'iv', 'i']], bridge: [['iv', 'bVI', 'bVII', 'V']] } } },
        horrorpunk: { name: 'Horror punk', style: 'punk', bpm: [170, 192], swing: 0, keys: [[4, 'major'], [9, 'major'], [7, 'major'], [4, 'minor'], [9, 'minor'], [11, 'minor'], [2, 'minor']],
            groove: { drums: [0, 2, 7], bass: [0, 1], guitar: [0] }, base: ['drums', 'bass', 'guitar'], timbres: { drums: 'rusty', bass: 'pick', guitar: 'clean' }, drumTune: -3, humanize: .65, countIn: true,
            fx: { type: 'horrorpunk', drive: 70, tone: 60 },
            description: 'A l’estil dels Misfits: guitarres «serra mecànica» doblades, acords prestats foscos, veu greu i «whoa-oh».',
            harmony: { major: {
                verse: [['I', 'bVI', 'bVII', 'I'], ['I', 'bIII', 'IV', 'I']], chorus: [['I', 'bVI', 'bVII', 'I'], ['vi', 'IV', 'I', 'V']], bridge: [['bVI', 'bVII', 'I', 'I']] },
              minor: { verse: [['i', 'bVI', 'bIII', 'bVII']], chorus: [['i', 'bVII', 'bVI', 'V7']], bridge: [['iv', 'i', 'V7', 'i']] } } }
    };
    // ── Harmonia v2: més progressions per subgènere ───────────────────
    // Cançons noves (settings.harmony = 2): a més de les progressions de sempre, aquestes, amb frases de vuit compassos,
    // acords partits («ii7|V7»: dos acords al mateix compàs), vamps de dos acords i girs de jazz. Les cançons desades
    // abans (sense harmony) sonen com sempre.
    const HARMONY_V2 = {
        jamaican: { major: {
            verse: [['I', 'I', 'IV', 'IV', 'I', 'vi', 'ii7|V7', 'I|V7'], ['I', 'IV|V7', 'I', 'IV|V7'], ['I|vi', 'ii7|V7', 'I|vi', 'ii7|V7'], ['I', 'I7', 'IV', 'iv', 'I', 'VI7', 'ii7', 'V7']],
            chorus: [['IV', 'IV', 'I', 'I', 'V7', 'IV', 'I', 'V7'], ['I|IV', 'I|V7', 'I|IV', 'V7'], ['IV', 'V7', 'iii7|VI7', 'ii7|V7']],
            bridge: [['vi', 'vi', 'II7', 'II7', 'ii7', 'ii7', 'V7', 'V7']], solo: [['I|vi7', 'ii7|V7', 'iii7|VI7', 'ii7|V7']] },
          minor: { verse: [['i', 'iv', 'i', 'V7'], ['i', 'bVI', 'V7', 'i'], ['i|iv', 'i|V7', 'i|iv', 'V7']], chorus: [['iv', 'i', 'bVI|V7', 'i'], ['bVI', 'V7', 'i', 'i']], bridge: [['iv', 'bVII', 'bIII', 'V7']] } },
        rocksteady: { minor: {
            verse: [['i', 'i', 'iv', 'iv', 'i', 'i', 'bVII', 'bVII'], ['i', 'bVII'], ['i7|iv7', 'i7|v7'], ['i', 'bIII', 'iv', 'bVII|V7']],
            chorus: [['bVI', 'bVII', 'i', 'i', 'bVI', 'bVII', 'iv', 'V7'], ['iv7', 'i7'], ['bIII', 'bVII', 'i', 'bVII|V7']], bridge: [['bVI', 'bVI', 'bVII', 'bVII']] },
          major: { verse: [['I', 'IV'], ['I', 'vi', 'ii', 'V'], ['I|vi', 'IV|V']], chorus: [['IV', 'V', 'I', 'vi'], ['I', 'IV', 'I', 'IV|V']] } },
        twotone: { major: {
            verse: [['I', 'IV'], ['I', 'I', 'IV', 'V', 'I', 'I', 'IV|V', 'I'], ['vi', 'IV', 'I', 'V'], ['I', 'bVII', 'IV', 'I']],
            chorus: [['I', 'IV|V', 'I', 'IV|V'], ['IV', 'I', 'IV', 'V', 'IV', 'I', 'ii|V', 'I'], ['vi', 'V', 'IV', 'V']], bridge: [['bVI', 'bVII', 'I', 'I']] },
          minor: { verse: [['i', 'iv'], ['i', 'bVII'], ['i', 'i', 'bVI', 'bVII', 'i', 'i', 'iv', 'V7']], chorus: [['bVI', 'bVII', 'i', 'iv'], ['iv', 'i', 'bVII', 'bIII'], ['i|bVII', 'bVI|V7']], bridge: [['bVI', 'bIII', 'bVII', 'V7']] } },
        nutty: { major: {
            verse: [['I', 'I7', 'IV', 'iv', 'I', 'VI7', 'ii7|V7', 'I'], ['I|vi', 'ii|V7', 'I|vi', 'ii|V7'], ['I', 'III7', 'IV', 'iv']],
            chorus: [['IV', 'IV', 'I', 'VI7', 'II7', 'V7', 'I', 'I'], ['I|V7/vi', 'vi|IV', 'I|V7', 'I'], ['IV', 'V', 'iii', 'VI7']], bridge: [['bVI', 'bVII', 'I', 'VI7'], ['IV', 'IV', 'I', 'I', 'II7', 'II7', 'V7', 'V7']] },
          minor: { verse: [['i', 'i', 'iv', 'iv', 'bVI', 'V7', 'i', 'V7'], ['i|bVII', 'bVI|V7']], chorus: [['iv', 'i', 'V7', 'i'], ['bVI', 'bIII', 'iv', 'V7']] } },
        bossreggae: { major: {
            verse: [['I', 'IV'], ['I', 'V'], ['I', 'ii'], ['I', 'I', 'IV', 'IV', 'V', 'V', 'IV', 'IV']], chorus: [['IV', 'V', 'I', 'vi'], ['I|IV', 'I|V']], bridge: [['ii', 'V', 'ii', 'V']] },
          minor: { verse: [['i', 'iv'], ['i', 'bVII', 'bVI', 'bVII']], chorus: [['iv', 'bVII', 'i', 'i']] } },
        skaswing: { major: {
            verse: [['I|vi7', 'ii7|V7', 'I|vi7', 'ii7|V7', 'I|I7', 'IV|iv', 'I|V7', 'I'], ['I', 'IV7', 'I', 'I7', 'IV7', 'IV7', 'I', 'VI7'], ['iii7|VI7', 'ii7|V7', 'I', 'I']],
            chorus: [['IV7', 'IV7', 'I', 'I', 'ii7|V7', 'iii7|VI7', 'ii7|V7', 'I'], ['I|VI7', 'ii7|V7', 'I|VI7', 'ii7|V7']], bridge: [['III7', 'III7', 'VI7', 'VI7', 'II7', 'II7', 'V7', 'V7']],
            solo: [['I|vi7', 'ii7|V7'], ['ii7|V7', 'I', 'iii7|VI7', 'ii7|V7']] },
          minor: { verse: [['i|iv', 'i|V7'], ['i', 'iv', 'bVI|V7', 'i']], chorus: [['iv', 'i', 'bII7|V7', 'i']] } },
        skapunk: { major: {
            verse: [['I', 'IV', 'V', 'V'], ['I', 'I', 'IV', 'IV', 'vi', 'IV', 'V', 'V'], ['I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V']],
            chorus: [['IV', 'V', 'I', 'I'], ['vi', 'IV', 'I', 'V'], ['I', 'V', 'IV', 'IV|V']], bridge: [['ii', 'IV', 'V', 'V']] },
          minor: { verse: [['i', 'bVII', 'bVI', 'bVII'], ['i', 'iv']], chorus: [['bVI', 'bVII', 'i', 'i'], ['bIII', 'bVII', 'iv', 'bVI']] } }
    };
    // ── Harmonia v3: progressions del corpus de 50 cançons d'ska ────────
    // (Corpus aportat: Jamaica i primer ska, 2 Tone, Països Catalans i revival internacional; vegeu data/corpus-ska/.)
    // Les progressions reals de cada família, en graus, repartides pels subgèneres que s'hi assemblen; les de tres acords
    // allarguen l'últim (I–IV–V–V) i les de cinc o sis s'estenen a vuit compassos. Cançons noves: settings.harmony = 3.
    const CORPUS_HARMONY = {
        rocksteady: {
            major: { verse: [['I', 'IV', 'V', 'V'], ['I', 'V', 'IV', 'IV']], chorus: [['I', 'IV', 'V7', 'V7'], ['I', 'IV', 'V', 'I', 'bIII', 'bIII', 'bIII', 'bIII'], ['I', 'IV'], ['I', 'IV', 'V', 'V']] },
            minor: { verse: [['i', 'V7']], chorus: [['i', 'i', 'i7', 'i']] } },
        bossreggae: {
            major: { verse: [['I', 'IV', 'V', 'V'], ['I', 'V', 'IV', 'IV'], ['I', 'V', 'I', 'IV'], ['ii7', 'V7']], chorus: [['I', 'IV', 'V7', 'V7'], ['I', 'IV', 'V', 'I', 'bIII', 'bIII', 'bIII', 'bIII'], ['I', 'IV'], ['I', 'IV', 'V', 'V'], ['I', 'V', 'I', 'IV'], ['I', 'ii', 'V', 'V'], ['I', 'vi']] },
            minor: { verse: [['i', 'V7'], ['i', 'v', 'i', 'i'], ['i', 'bVI', 'V', 'V']], chorus: [['i', 'i', 'i7', 'i'], ['i', 'v', 'i', 'i'], ['i', 'iv', 'V', 'V'], ['V7', 'bVI', 'V7', 'V7']] } },
        jamaican: {
            major: { verse: [['I', 'IV', 'V7', 'V7'], ['I', 'IV', 'V', 'V'], ['I', 'IV'], ['I', 'IV', 'I', 'I'], ['I', 'II'], ['I7', 'IV7', 'I7', 'I7'], ['I', 'ii', 'V', 'I'], ['I', 'IV', 'ii', 'V'], ['I', 'bIII', 'IV', '#IV'], ['I', 'bVII']], chorus: [['I', 'IV', 'V7', 'V7'], ['I', 'IV', 'V', 'V'], ['I', 'ii', 'V', 'V'], ['I', 'V', 'V7', 'IV'], ['ii', 'V'], ['I', 'vi', 'II', 'II'], ['V7', 'IV', 'V7', 'V7'], ['I', 'ii', 'V', 'I'], ['IV', 'iv', 'I', 'I'], ['IV', 'bVII'], ['IV', 'I', 'IV', 'ii']], intro: [['#IV', 'IV', 'bIII', 'I'], ['I', 'IV', 'I', 'I'], ['I', 'IV', 'V', 'IV'], ['I', 'IV', 'V', 'V'], ['I', 'V', 'ii', 'vi', 'V', 'IV', 'IV', 'IV']], outro: [['I', 'bIII', 'IV', '#IV']], bridge: [['vi', 'vii', 'vi', '#iv'], ['IV', 'I', 'IV', 'II', 'V', 'V', 'V', 'V'], ['vi', 'IV', 'I', 'I']], solo: [['I', 'bVII']] },
            minor: { verse: [['i', 'V', 'V7', 'V7'], ['i', 'V7'], ['i7', 'IV7'], ['i', 'bIII', 'bVI', 'bVI'], ['i', 'bVII', 'i', 'IV']], chorus: [['i', 'V', 'V7', 'V7'], ['i', 'iv'], ['i7', 'IV7'], ['i', 'bIII', 'bVI', 'bVI']], intro: [['i°', 'bii°', 'ii°', 'biii°']], bridge: [['i', 'i', 'i7', 'i']] } },
        skaswing: {
            major: { verse: [['I', 'IV', 'V7', 'V7'], ['I', 'IV', 'V', 'V'], ['I', 'IV'], ['I', 'IV', 'I', 'I'], ['I', 'II'], ['I7', 'IV7', 'I7', 'I7']], chorus: [['I', 'IV', 'V7', 'V7'], ['I', 'IV', 'V', 'V'], ['I', 'ii', 'V', 'V'], ['I', 'V', 'V7', 'IV'], ['ii', 'V'], ['I', 'vi', 'II', 'II'], ['V7', 'IV', 'V7', 'V7']] },
            minor: { verse: [['i', 'V', 'V7', 'V7'], ['i', 'V7'], ['i7', 'IV7'], ['i', 'bIII', 'bVI', 'bVI']], chorus: [['i', 'V', 'V7', 'V7'], ['i', 'iv'], ['i7', 'IV7'], ['i', 'bIII', 'bVI', 'bVI']] } },
        twotone: {
            major: { verse: [['I', 'IV'], ['I', 'IV', 'I', 'V'], ['I', 'bIII', 'IV', '#IV'], ['I', 'IV', 'V', 'V'], ['I', 'ii', 'V', 'V'], ['I', 'IV', 'V', 'IV'], ['I', 'ii', 'I', 'ii'], ['I', 'V', 'IV', 'IV'], ['I', 'v7'], ['I', 'V', 'I', 'IV'], ['ii7', 'V7'], ['I', 'V', 'ii', 'ii'], ['V', 'I'], ['IV', 'I', 'bVII', 'I'], ['I', 'vi', 'IV', 'ii'], ['I', 'ii', 'V', 'I'], ['I', 'IV', 'ii', 'V'], ['I', 'IV', 'I', 'I'], ['I', 'bVII']], chorus: [['I', 'V'], ['I', 'ii'], ['IV', 'iv', 'I', 'I'], ['IV', 'I', 'IV', 'II', 'V', 'V', 'V', 'V'], ['I', 'ii', 'V7', 'V7'], ['I', 'IV', 'V', 'IV'], ['ii', 'vi', 'ii', 'ii'], ['I', 'IV', 'V', 'V'], ['I', 'bVII', 'I', 'IV'], ['IV', 'bVII7'], ['I', 'IV', 'I', 'V'], ['I', 'V', 'I', 'IV'], ['I', 'ii', 'V', 'V'], ['vi', 'V', 'IV', 'IV'], ['bVII', 'IV'], ['IV', 'I', 'bVII', 'I'], ['I', 'ii', 'V', 'I'], ['I', 'vi'], ['IV', 'bVII'], ['IV', 'I', 'IV', 'ii']], intro: [['#IV', 'IV', 'bIII', 'I'], ['I', 'IV', 'I', 'I'], ['I', 'IV', 'V', 'IV'], ['I', 'IV', 'V', 'V'], ['I', 'V', 'ii', 'vi', 'V', 'IV', 'IV', 'IV']], outro: [['I', 'bIII', 'IV', '#IV']], bridge: [['vi', 'vii', 'vi', '#iv'], ['IV', 'I', 'IV', 'II', 'V', 'V', 'V', 'V'], ['vi', 'IV', 'I', 'I']], solo: [['I', 'bVII']] },
            minor: { verse: [['i', 'iv'], ['i', 'bVII', 'i', 'IV'], ['i', 'v', 'i', 'i'], ['i', 'bVI', 'V', 'V'], ['i', 'bVI', 'bVII', 'bVII'], ['i', 'V7'], ['i', 'bVII']], chorus: [['i', 'V', 'i', 'i'], ['i', 'IV', 'bIII', 'V7'], ['i', 'v', 'i', 'i'], ['i', 'iv', 'V', 'V'], ['V', 'bVI', 'bVII', 'i'], ['V7', 'bVI', 'V7', 'V7'], ['i', 'bVI', 'bVII', 'bVII']], intro: [['i°', 'bii°', 'ii°', 'biii°']], bridge: [['i', 'i', 'i7', 'i']] } },
        nutty: {
            major: { verse: [['I', 'IV'], ['I', 'IV', 'I', 'V'], ['I', 'bIII', 'IV', '#IV'], ['I', 'IV', 'V', 'V'], ['I', 'ii', 'V', 'V'], ['I', 'IV', 'V', 'IV'], ['I', 'ii', 'I', 'ii'], ['I', 'V', 'IV', 'IV'], ['I', 'v7'], ['I', 'IV', 'I', 'I'], ['I', 'bVII'], ['I', 'IV', 'ii', 'V']], chorus: [['I', 'V'], ['I', 'ii'], ['IV', 'iv', 'I', 'I'], ['IV', 'I', 'IV', 'II', 'V', 'V', 'V', 'V'], ['I', 'ii', 'V7', 'V7'], ['I', 'IV', 'V', 'IV'], ['ii', 'vi', 'ii', 'ii'], ['I', 'IV', 'V', 'V'], ['I', 'bVII', 'I', 'IV'], ['IV', 'bVII7'], ['I', 'IV', 'I', 'V'], ['IV', 'bVII'], ['IV', 'I', 'IV', 'ii']], intro: [['#IV', 'IV', 'bIII', 'I'], ['I', 'IV', 'I', 'I'], ['I', 'IV', 'V', 'IV'], ['I', 'IV', 'V', 'V'], ['I', 'V', 'ii', 'vi', 'V', 'IV', 'IV', 'IV']], outro: [['I', 'bIII', 'IV', '#IV']], bridge: [['vi', 'vii', 'vi', '#iv'], ['IV', 'I', 'IV', 'II', 'V', 'V', 'V', 'V'], ['vi', 'IV', 'I', 'I']], solo: [['I', 'bVII']] },
            minor: { verse: [['i', 'iv'], ['i', 'bVII', 'i', 'IV'], ['i', 'V7']], chorus: [['i', 'V', 'i', 'i'], ['i', 'IV', 'bIII', 'V7']], intro: [['i°', 'bii°', 'ii°', 'biii°']], bridge: [['i', 'i', 'i7', 'i']] } },
        skapunk: {
            minor: { verse: [['i', 'bVI', 'bVII', 'bVII'], ['i', 'bVII'], ['i', 'bVII', 'i', 'IV'], ['i', 'V7']], chorus: [['V', 'bVI', 'bVII', 'i'], ['i', 'bVI', 'bVII', 'bVII']], intro: [['i°', 'bii°', 'ii°', 'biii°']], bridge: [['i', 'i', 'i7', 'i']] },
            major: { verse: [['I', 'V', 'ii', 'ii'], ['I', 'IV', 'V', 'V'], ['V', 'I'], ['IV', 'I', 'bVII', 'I'], ['I', 'vi', 'IV', 'ii'], ['I', 'IV', 'ii', 'V'], ['I', 'V', 'I', 'iii', 'IV', 'vi', 'vi', 'vi'], ['I', 'bIII', 'IV', '#IV'], ['I', 'IV', 'I', 'I'], ['I', 'bVII']], chorus: [['vi', 'V', 'IV', 'IV'], ['I', 'IV', 'V', 'V'], ['bVII', 'IV'], ['IV', 'I', 'bVII', 'I'], ['IV', 'I', 'IV', 'ii'], ['ii', 'vi', 'IV', 'V', 'I', 'I', 'I', 'I'], ['IV', 'iv', 'I', 'I'], ['IV', 'bVII']], intro: [['#IV', 'IV', 'bIII', 'I'], ['I', 'IV', 'I', 'I'], ['I', 'IV', 'V', 'IV'], ['I', 'IV', 'V', 'V'], ['I', 'V', 'ii', 'vi', 'V', 'IV', 'IV', 'IV']], outro: [['I', 'bIII', 'IV', '#IV']], bridge: [['vi', 'vii', 'vi', '#iv'], ['IV', 'I', 'IV', 'II', 'V', 'V', 'V', 'V'], ['vi', 'IV', 'I', 'I']], solo: [['I', 'bVII']] } }
    };
    function paletteFor(subgenre, mode, type, version = 1) {
        const pal = SUBGENRES[subgenre]?.harmony[mode] || Object.values(SUBGENRES[subgenre]?.harmony || {})[0];
        if (!pal) return null;
        // Els solos van sobre una base diferent de la del tema: sense progressió pròpia, la del pont.
        const fallback = { intro: 'verse', solo: 'bridge', outro: 'chorus', prechorus: 'chorus', bridge: 'verse' };
        const pick = set => set?.[type] || set?.[fallback[type]] || set?.verse;
        const base = pick(pal);
        if (version < 2) return base;
        const extra = HARMONY_V2[subgenre]?.[mode] ? pick(HARMONY_V2[subgenre][mode]) || [] : [];
        if (version < 3) return [...(base || []), ...extra];
        // (v3: a més, les del corpus per a aquest tipus de secció, o les de la secció de referència.)
        const corpus = CORPUS_HARMONY[subgenre]?.[mode];
        const own = corpus?.[type] || corpus?.[{ intro: 'verse', solo: 'verse', outro: 'chorus', prechorus: 'chorus', bridge: 'verse' }[type]] || [];
        const all = [...(base || []), ...extra];
        for (const p of own) if (!all.some(q => q.join(' ') === p.join(' '))) all.push(p);
        return all;
    }
    // ── Riff de la cançó ────────────────────────────────────────────────
    // Un motiu de dos compassos (ritme i contorn en graus de l'escala) que
    // identifica la cançó: es toca a la intro, les tornades i el final, s'adapta
    // als acords de cada compàs i varia el final de cada quarta repetició.
    // Ritme del riff, generat (no triat d'una llista): una cèl·lula d'un compàs
    // (a l'ska, sobretot a contratemps; al punk, sobretot a cops avall) i un
    // segon compàs que en repeteix el principi i la contesta amb una nota llarga.
    function riffRhythm(r, punk) {
        let cell = [];
        for (let k = 0; k < 8; k++) if (r() < (punk ? (k % 2 ? .55 : .8) : (k % 2 ? .75 : .4))) cell.push(k / 2);
        if (!cell.some(t => t < 1)) cell.unshift(punk ? 0 : .5);
        for (let guard = 0; cell.length < 3 && guard < 32; guard++) {
            const t = Math.floor(r() * 8) / 2;
            if (!cell.includes(t)) cell = [...cell, t].sort((a, b) => a - b);
        }
        while (cell.length > 6) cell.splice(1 + Math.floor(r() * (cell.length - 1)), 1);
        const keep = cell.filter(t => t < 2), endings = punk ? [[2], [2, 3], [2.5]] : [[2.5], [2, 3], [1.5, 2.5]];
        let ending = endings[Math.floor(r() * endings.length)].filter(t => t > Math.max(...keep));
        if (!ending.length) ending = [Math.max(...keep) + 1];
        let onsets = [...cell, ...keep.map(t => t + 4), ...ending.map(t => t + 4)];
        while (onsets.length > 11) onsets.splice(cell.length + Math.floor(r() * keep.length), 1);
        for (let guard = 0; onsets.length < 6 && guard < 32; guard++) {
            const t = 4 + Math.floor(r() * 4) / 2;
            if (!onsets.includes(t) && t < onsets.at(-1)) onsets = [...onsets, t].sort((a, b) => a - b);
        }
        return onsets.map((t, i) => {
            const gap = (onsets[i + 1] ?? Math.min(8, t + 2)) - t;
            // Frases fluides amb respiració al final de la cèl·lula de dos compassos.
            return [t, i === onsets.length - 1 ? Math.max(.25, Math.min(2, 8 - t) - .25) : gap];
        });
    }
    // ── Biblioteca de riffs de vents d'ska ─────────────────────────────
    // Patrons rítmics de dos compassos (pregunta i resposta) amb les cèl·lules típiques de l'ska:
    // cops a contratemps, notes que avancen el temps (lligades per sobre de la barra) i frases 2+2.
    // Cada caràcter és una corxera: «x» cop curt, «L» nota llarga que dura mentre segueixen «-», «.» silenci.
    // Cada grup indica els subgèneres on encaixa millor.
    const RIFF_LIBRARY = [
        // 2-tone i ska-punk: cops secs i empenta.
        ['x.x.L--.x.x.L---', 'twotone skapunk nutty'], ['.x.xL---.x.xL---', 'twotone skapunk'], ['L--.x.L-L--.x...', 'twotone nutty'],
        ['x..x..x.L-------', 'twotone skapunk'], ['x..x..x.x..x..L-', 'twotone skapunk'], ['.L-.L-.L-L---...', 'twotone jamaican'],
        ['L-.xL-.xL-.x.L--', 'twotone nutty'], ['..x.x.L-..x.x.L-', 'twotone skaswing'], ['x.x...x.x.x...x.', 'skapunk'],
        ['x..x..x...x.x.L-', 'skapunk twotone'], ['L-x.x.L-x.x.x.L-', 'skapunk'], ['x.x.x.L---.x.x..', 'skapunk twotone'],
        // Ska jamaicà (Skatalites): frases llargues, anticipacions i aire de jazz.
        ['L--xL--.L-x.L---', 'jamaican skaswing'], ['.x.L---.x.L---..', 'jamaican bossreggae'], ['L-L-L--.x.x.L---', 'jamaican'],
        ['x.L--.x.L-------', 'jamaican rocksteady'], ['..L--.L-.L--.L--', 'jamaican skaswing'], ['L---.x.xL---.x.x', 'jamaican twotone'],
        // Rocksteady i early reggae: espai, notes llargues i entrades després del temps.
        ['....L--.....L---', 'rocksteady bossreggae'], ['..L---....L-x...', 'rocksteady bossreggae'], ['.L--...x.L--....', 'rocksteady bossreggae jamaican'],
        ['L-----..x.L-----', 'rocksteady'], ['..x.L-----..x.L-', 'bossreggae rocksteady'],
        // Nutty (Madness): aire de marxa, negres rectes.
        ['L-L-L-L-L-L-L---', 'nutty'], ['x.x.L-x.x.x.L---', 'nutty twotone'], ['L-.xL-.xL-L-L-..', 'nutty'],
        // Ska-swing (jump blues): riffs curts que es repeteixen i pregunta-resposta.
        ['L-.xL-..L-.xL-..', 'skaswing jamaican'], ['x.L-..x.L---....', 'skaswing'], ['L--.x.L-.....x.x', 'skaswing nutty'],
        // Comuns a tots.
        ['.x..x..xL-------', 'twotone jamaican skaswing'], ['L--.L--.L-.xL---', 'jamaican twotone nutty'], ['x...x.L-x...x.L-', 'twotone skapunk bossreggae'],
        ['.xL-.xL-.xL-L---', 'twotone skaswing jamaican'], ['L-.x.xL-L-.x.x..', 'nutty skaswing'], ['..x.L-..L-x.L---', 'jamaican rocksteady'],
        ['.x.x.xL-.x.x.xL-', 'twotone skapunk'], ['L-------.x.x.xL-', 'rocksteady jamaican'], ['x.x.L-..x.x.L-..', 'twotone nutty skapunk'],
        ['L-.L-.L-x.x.x...', 'twotone jamaican']
    ].map(([pattern, tags]) => ({ rhythm: riffFromPattern(pattern), tags: tags.split(' ') }));
    // Riffs de guitarra punk (dos compassos). Amb 16 caràcters cada un és una corxera; amb 32, una
    // semicorxera (galops del skate punk i el hardcore).
    const PUNK_RIFF_LIBRARY = [
        // Punk del 77: tot a cops avall, corxeres seguides i acords llargs.
        ['L-L-L-L-L---L---', 'punk77'], ['x.x.L-x.x.x.L---', 'punk77 eastbay'], ['L--.L--.L-L-L---', 'punk77 oi'], ['xxxxL---xxxxL---', 'punk77 hardcore'],
        // Street punk / Oi!: riffs lents de càntic.
        ['L---L---L-L-L---', 'oi horrorpunk'], ['L-.xL---L-.xL---', 'oi'], ['L---..x.L---L---', 'oi poppunk'],
        // Skate punk: galops i semicorxeres.
        ['x.xxx.xxx.xxL---x.xxx.xxx.xxL---', 'skatepunk hardcore'], ['x.xxx.xxL-------x.xxx.xxL-------', 'skatepunk'], ['xxxxxxxxL---L---xxxxxxxxL-------', 'skatepunk'],
        // Hardcore: cops a l'uníson i aturades.
        ['x.x.x...x.x.x...', 'hardcore'], ['xxxx..xxxxxx..L-', 'hardcore skatepunk'], ['L-x.L-x.x.x.L---', 'hardcore punk77'], ['x..x..x.x..x..x.', 'hardcore oi'],
        // Pop-punk i punk californià: síncopes i notes llargues a la tornada.
        ['L---.xL-L---.xL-', 'poppunk eastbay'], ['..x.L---..x.L---', 'poppunk'], ['L-.xL-.xL-.xL---', 'poppunk eastbay'],
        ['L-.x.xL-L-.x.xL-', 'eastbay'], ['x.L-x.L-x.L-L---', 'eastbay punk77'], ['.xL-.xL-L-L-L---', 'eastbay poppunk'],
        // Garage: ritme Bo Diddley i riffs de surf.
        ['x..x..x...x.x...', 'garage'], ['L-.xL-.x..x.L---', 'garage'], ['x.x.L-.xL---....', 'garage horrorpunk'],
        // Post-punk: arpegis repetitius.
        ['x.x.x.x.x.x.x.x.', 'postpunk'], ['L.x.L.x.L.x.L-..', 'postpunk'], ['xxxxxxxxxxxxL---', 'postpunk skatepunk'],
        // Horror punk: quintes a l'estil Misfits.
        ['x.x.x.x.L---L---', 'horrorpunk punk77'], ['L-L-L-..L-L-L-..', 'horrorpunk'],
        // Comuns.
        ['L-.xL-.xL-L-L---', 'punk77 oi eastbay'], ['x.x.L---x.x.L---', 'punk77 poppunk garage']
    ].map(([pattern, tags]) => ({ rhythm: riffFromPattern(pattern), tags: tags.split(' ') }));
    function riffFromPattern(pattern) {
        const rhythm = [], step = 8 / pattern.length;
        for (let i = 0; i < pattern.length; i++) {
            const c = pattern[i];
            if (c !== 'x' && c !== 'L') continue;
            let length = 1;
            if (c === 'L') while (pattern[i + length] === '-') length++;
            // Cop curt: una mica menys que la seva durada (staccato); nota llarga: fins al final del lligat, amb respiració.
            rhythm.push([i * step, c === 'x' ? step * .8 : length * step - .08]);
        }
        return rhythm;
    }
    // El cap del riff és una cèl·lula curta, amb un dibuix que es reconeix quan canvia d'instrument.
    const SKA_MOTIF_HEADS = [
        ['x.x.x.L-', [0, 0, 0, 3]],
        ['.L-.x.x.', [0, -2, -1]],
        ['L---.xx.', [0, 2, -1]],
        ['.x.xL--.', [0, 2, -2]],
        ['x..x..x.', [0, 3, -1]],
        ['..x.x.L-', [0, -1, 2]],
        ['.x.L--x.', [0, -3, 1]],
        ['x.L--.x.', [0, 1, 2]]
    ];
    function composeSkaMotif(r, subgenre) {
        const slow = ['rocksteady', 'bossreggae'].includes(subgenre);
        const choices = slow ? [1, 2, 3, 6, 7] : [0, 1, 3, 4, 5, 6, 7];
        const [head, contour] = SKA_MOTIF_HEADS[choices[Math.floor(r() * choices.length)]];
        const endings = slow ? ['.x.x.L--', 'L---.L--', '...x.xL-'] : ['x.x..L--', '.x.xL--.', 'x..x..L-', '...x.xL-'];
        const rhythm = riffFromPattern(head + endings[Math.floor(r() * endings.length)]);
        const direction = r() < .3 ? -1 : 1;
        const steps = contour.map(step => direction * step);
        while (steps.length < rhythm.length) steps.push(Math.floor(r() * 3) - 1);
        return { rhythm, steps, motif: true };
    }
    function composeRiff(seed, punk, subgenre, skaArrangement) {
        const r = seededRng((seed ^ 0x2f7a1c3) >>> 0);
        if (!punk && skaArrangement === 1) return composeSkaMotif(r, subgenre);
        // El ritme surt de la biblioteca de l'estil (preferint els patrons del subgènere).
        const library = punk ? PUNK_RIFF_LIBRARY : RIFF_LIBRARY;
        const own = subgenre ? library.filter(entry => entry.tags.includes(subgenre)) : [];
        const pool = own.length ? own : library;
        const rhythm = pool.length ? pool[Math.floor(r() * pool.length)].rhythm.map(n => n.slice()) : riffRhythm(r, punk), steps = [0];
        const peak = Math.floor(rhythm.length * (.35 + r() * .3));
        for (let i = 1; i < rhythm.length; i++) {
            const up = i <= peak ? 1 : -1, size = r() < .65 ? 1 : r() < .7 ? 2 : 0;
            steps.push(r() < .15 ? -up * Math.max(1, size) : up * size);
        }
        return { rhythm, steps };
    }
    function moveByScale(pitch, steps, scalePcs, chord, lo, hi) {
        let p = pitch;
        for (let k = 0; k < Math.abs(steps); k++) p = stepScale(p, Math.sign(steps), scalePcs, chord, lo, hi);
        return p;
    }
    // develop: a la tercera repetició el riff comença més amunt (seqüència), perquè dins d'una
    // secció llarga no soni quatre vegades calcat.
    function realizeRiff(riff, chords, bars, scalePcs, from = 0, to = bars * 4, only = null, develop = false, tonic = 0) {
        const notes = [], lo = 64, hi = 81;
        for (let start = 0, rep = 0; start < bars * 4; start += 8, rep++) {
            let prev = null;
            riff.rhythm.forEach(([t, d], i) => {
                const at = start + t;
                if (at < from || at >= to || (only && !only(t))) return;
                const bar = chords[Math.min(chords.length - 1, Math.floor(at / 4))];
                const chord = riff.motif && at % 4 >= 2 ? bar.half || bar : bar;
                let step = riff.steps[i];
                // Desenvolupament: la quarta repetició acaba al revés (pregunta-resposta).
                if (rep % 4 === 3 && i >= riff.rhythm.length - 2) step = -step;
                if (riff.motif) {
                    const startPitch = nearestTone(72, [tonic], lo, hi);
                    const pitch = prev === null ? startPitch : moveByScale(prev, step, scalePcs, { pcs: scalePcs }, lo, hi);
                    // Només la cadència s'adapta a l'acord. El cap conserva les seves notes.
                    const note = i === riff.rhythm.length - 1 ? nearestTone(pitch, chord.pcs, lo, hi) : pitch;
                    notes.push([Math.floor(at / 4), at % 4, note, Math.min(d, bars * 4 - at)]);
                    prev = note;
                    return;
                }
                let p = prev === null ? nearestTone(develop && rep % 4 === 2 ? 76 : 72, chord.pcs, lo, hi) : moveByScale(prev, step, scalePcs, chord, lo, hi);
                if (at % 1 === 0 || d >= 1) p = nearestTone(p, chord.pcs, lo, hi);
                // L'ajust a l'acord no pot desfer el moviment escrit: si el pas puja o baixa i la nota
                // queda igual que l'anterior, va a la nota de l'acord següent en aquella direcció
                // (abans un terç de les notes del riff repetien l'anterior i sonaven com cops solts).
                if (prev !== null && p === prev && step !== 0) {
                    const dir = Math.sign(step);
                    for (let q = prev + dir; q >= lo && q <= hi; q += dir) if (chord.pcs.includes(((q % 12) + 12) % 12)) { p = q; break; }
                }
                notes.push([Math.floor(at / 4), at % 4, p, Math.min(d, bars * 4 - at)]);
                prev = p;
            });
        }
        return notes;
    }
    // Segona veu: la mateixa línia una tercera diatònica per sota.
    const harmonize = (notes, chords, scalePcs) => notes.map(([b, t, p, d]) => [b, t, moveByScale(p, -2, scalePcs, chords[b], 52, 84), d]);
    // Veus de sota d'una línia de secció: la nota de l'acord immediatament per sota (i la següent);
    // si la nota de dalt no és de l'acord (nota de pas), terceres diatòniques per sota.
    function voiceSection(top, chords, scalePcs) {
        const below = (p, pcs) => { for (let q = p - 1; q >= p - 9; q--) if (pcs.includes(((q % 12) + 12) % 12)) return q; return p - 3; };
        const second = [], third = [];
        for (const [b, t, p, d] of top) {
            const chord = chords[Math.min(chords.length - 1, b)];
            const inChord = chord.pcs.includes(((p % 12) + 12) % 12);
            const v2 = inChord ? below(p, chord.pcs) : moveByScale(p, -2, scalePcs, chord, 40, 84);
            const v3 = inChord ? below(v2, chord.pcs) : moveByScale(v2, -2, scalePcs, chord, 40, 84);
            second.push([b, t, v2, d]); third.push([b, t, v3, d]);
        }
        return [second, third];
    }
    // ── Repartiment de la melodia (ska instrumental) ──────────────────────
    // Modes de línia de cada instrument: riff de la cançó, resposta (frases breus als buits de la melodia
    // principal), melodia de solista pròpia, tema de la cançó (el mateix a cada estrofa o tornada, amb
    // variacions) i contrapunt (notes llargues de l'acord que es mouen en sentit contrari a la melodia).
    const LINE_MODE_INSTRUMENTS = {
        'riff-tail': ['trombone'],
        riff: ['trumpet', 'trombone', 'sax', 'synthLead', 'guitar3', 'organ', 'piano', 'bass'],
        answer: ['trumpet', 'trombone', 'sax', 'synthLead', 'guitar3', 'organ', 'piano'],
        lead: ['trumpet', 'trombone', 'sax', 'synthLead', 'guitar3', 'organ', 'piano', 'bass'],
        theme: ['trumpet', 'trombone', 'sax', 'synthLead', 'guitar3', 'organ', 'piano', 'bass'],
        counter: ['trumpet', 'trombone', 'sax', 'guitar3', 'organ']
    };
    const validLineMode = (name, mode) => Object.hasOwn(LINE_MODE_INSTRUMENTS, mode) && LINE_MODE_INSTRUMENTS[mode].includes(name);
    // Registre de cada instrument quan porta una línia (la frase es mou sencera d'octava i només es pleguen les notes que en surten).
    const LINE_RANGES = { trumpet: [60, 81], sax: [55, 76], trombone: [45, 67], synthLead: [60, 84], guitar3: [62, 81], organ: [60, 84], piano: [60, 84], bass: [36, 55] };
    function fitRange(line, [lo, hi]) {
        if (!line.length) return line;
        let best = 0, inside = -1;
        for (const k of [0, -1, 1, -2, 2, -3]) { const n = line.filter(([, , p]) => p + 12 * k >= lo && p + 12 * k <= hi).length; if (n > inside) { inside = n; best = k; } }
        return line.map(([b, t, p, d]) => { let q = p + 12 * best; while (q > hi) q -= 12; while (q < lo) q += 12; return [b, t, q, d]; });
    }
    // Variacions del tema quan torna: 1 anticipacions (notes a temps avançades mig temps, a l'estil de l'ska),
    // 2 notes de pas als salts de tercera, 3 eco del motiu (la segona meitat de cada frase de quatre compassos
    // repeteix la primera, ajustada als acords). 0, el tema tal com és.
    function varyTheme(notes, variant, chords, scalePcs, bars) {
        const v = variant === 3 && bars < 4 ? 1 : variant;
        if (!v) return notes;
        const copy = notes.map(n => n.slice()).sort((a, b) => a[0] * 4 + a[1] - (b[0] * 4 + b[1]));
        const at = n => n[0] * 4 + n[1], end = n => at(n) + n[3];
        if (v === 1) {
            // Les notes a temps que tenen lloc abans entren mig temps abans (l'última de cada frase, no: és la resolució).
            for (let i = 1; i < copy.length - 1; i++) {
                const n = copy[i], prev = copy[i - 1];
                if (n[1] % 1 === 0 && end(prev) <= at(n) - .5 && at(n) - .5 >= 0) { const t = at(n) - .5; n[0] = Math.floor(t / 4); n[1] = t % 4; n[3] += .5; }
            }
            if (copy.some((n, i) => at(n) !== at(notes[i]))) return copy;
            // Sense lloc per avançar-ne cap: les notes llargues a temps entren mig temps més tard (tocat «endarrerit»).
            let moved = false;
            for (const n of copy.slice(1, -1)) if (n[1] % 1 === 0 && n[3] >= 1) { n[1] += .5; n[3] -= .5; moved = true; }
            return moved ? copy : varyTheme(notes, 2, chords, scalePcs, bars);
        }
        if (v === 2) {
            const out = [];
            copy.forEach((n, i) => {
                const next = copy[i + 1], leap = next ? Math.abs(next[2] - n[2]) : 0;
                if (next && n[3] >= 1 && leap >= 3 && leap <= 5 && Math.abs(end(n) - at(next)) < .01) {
                    const dir = Math.sign(next[2] - n[2]);
                    let q = n[2] + dir; while (!scalePcs.includes(((q % 12) + 12) % 12)) q += dir;
                    if (q !== next[2]) { const t = end(n) - .5; out.push([n[0], n[1], n[2], n[3] - .5], [Math.floor(t / 4), t % 4, q, .5]); return; }
                }
                out.push(n);
            });
            return out;
        }
        const out = [];
        for (const n of copy) {
            const pos = n[0] % 4;
            if (pos >= 2) continue;
            out.push(n);
            const b = n[0] + 2;
            if (b >= bars) continue;
            const chord = chords[b];
            out.push([b, n[1], n[1] % 1 === 0 ? nearestTone(n[2], chord.pcs, n[2] - 5, n[2] + 5) : moveByScale(n[2], 0, scalePcs, chord, n[2] - 5, n[2] + 5), n[3]]);
        }
        return out.sort((a, b) => at(a) - at(b));
    }
    // Respiració de les frases (pregunta i resposta): el tema i les melodies de solista callen al final de cada
    // frase de dos compassos (temps i mig) i de quatre (dos temps), on hi caben les respostes dels altres músics.
    function breatheLine(line, spacing = 0) {
        const restAt = b => [
            [2.5, 2], [3.5, 2], [3, 2.5], [4, 2.5]
        ][spacing][b % 4 === 3 ? 1 : 0];
        const out = [];
        for (const [b, t, p, d] of line) {
            if (b % 2 === 1) { if (t < restAt(b)) out.push([b, t, p, Math.max(.25, Math.min(d, restAt(b) - t))]); continue; }
            out.push([b, t, p, Math.min(d, 4 + restAt(b + 1) - t)]);
        }
        return out;
    }
    // Contrapunt: dues notes llargues per compàs, de l'acord, que es mouen poc i en sentit contrari a la melodia
    // (i mai a l'uníson o a l'octava de la nota que sona).
    function counterLine(lead, chords, bars, [lo, hi]) {
        const out = [];
        let prev = Math.round((lo + hi) / 2);
        for (let b = 0; b < bars; b++) for (const half of [0, 2]) {
            const chord = chords[b], seg = lead.filter(n => n[0] === b && n[1] >= half && n[1] < half + 2);
            const dir = seg.length > 1 ? Math.sign(seg.at(-1)[2] - seg[0][2]) : 0;
            const sounding = lead.find(n => n[0] === b && n[1] <= half && n[1] + n[3] > half) || seg[0];
            let best = null, bestScore = Infinity;
            for (let p = lo; p <= hi; p++) {
                const pc = ((p % 12) + 12) % 12;
                if (!chord.pcs.includes(pc)) continue;
                let score = Math.abs(p - prev);
                if (dir && Math.sign(p - prev) === dir) score += 3;
                if (pc === ((chord.root % 12) + 12) % 12) score += 1.5;
                if (sounding && ((sounding[2] - p) % 12 + 12) % 12 === 0) score += 6;
                if (score < bestScore) { bestScore = score; best = p; }
            }
            if (best === null) continue;
            out.push([b, half, best, 1.9]); prev = best;
        }
        return out;
    }
    // Respostes: fragments del riff als silencis de la veu (pregunta i resposta).
    // Variant (versió de la capa menys 1): 0 com sempre; 1 el fragment al revés (mirall);
    // 2 el mateix fragment començant més amunt (seqüència); 3 més avall i al revés.
    // Així una segona estrofa o l'última tornada no repeteixen calcada la resposta.
    const ANSWER_VARIANTS = [[74, 1], [74, -1], [79, 1], [69, -1]];
    function answerLine(riff, chords, bars, scalePcs, vocal, variant = 0, sparse = false) {
        const [startPitch, direction] = ANSWER_VARIANTS[((variant % 4) + 4) % 4];
        const head = riff.rhythm.filter(([t]) => t < 3), span = Math.max(...head.map(([t, d]) => t + d)) - head[0][0];
        // Forats de la veu [inici, final]: la resposta només hi posa les notes que hi caben.
        const gaps = [];
        if (vocal && vocal.length) {
            const abs = vocal.map(([b, t, , d]) => [b * 4 + t, b * 4 + t + d]).sort((a, b) => a[0] - b[0]);
            let cursor = 0;
            for (const [s, e] of [...abs, [bars * 4, bars * 4]]) {
                const from = Math.ceil((cursor + .25) * 2) / 2;
                if (s - from >= 1) gaps.push([from, s]);
                cursor = Math.max(cursor, e);
            }
        } else for (let b = 1; b < bars; b += 2) gaps.push([b * 4 + 1.5, b * 4 + 1.5 + span]);
        const notes = [];
        for (const [gap, end] of sparse ? gaps.filter((_, i) => i % 2 === 0) : gaps) {
            let prev = null;
            head.forEach(([t, d], i) => {
                const at = gap + t - head[0][0];
                if (at >= end - .25 || at >= bars * 4) return;
                const chord = chords[Math.floor(at / 4)];
                let p = prev === null ? nearestTone(startPitch, chord.pcs, 64, 81) : moveByScale(prev, riff.steps[i] * direction, scalePcs, chord, 64, 81);
                if (at % 1 === 0) p = nearestTone(p, chord.pcs, 64, 81);
                notes.push([Math.floor(at / 4), at % 4, p, Math.min(d, end - at, bars * 4 - at)]); prev = p;
            });
        }
        return notes;
    }
    // ── Lletra: síl·labes, síl·labes tòniques i versos repetits ─────────
    // Català aproximat: grups vocàlics amb els diftongs decreixents com una sola
    // síl·laba (el mateix recompte que fa servir l'app). La tònica és la de
    // l'accent gràfic; si no n'hi ha, les paraules acabades en vocal, vocal + s,
    // -en o -in són planes i la resta agudes. Articles, preposicions i pronoms
    // febles d'una síl·laba són àtons.
    const ATONES = new Set(['el', 'la', 'els', 'les', 'lo', 'un', 'una', 'uns', 'unes', 'de', 'del', 'dels', 'a', 'al', 'als', 'i', 'o', 'en', 'em', 'et',
        'es', 'ens', 'us', 'li', 'hi', 'ho', 'que', 'per', 'pel', 'pels', 'amb', 'com', 'si', 'ma', 'ta', 'sa', 'mon', 'ton', 'son', 'me', 'te', 'se', 'ne', 'ni', 'can']);
    function wordStress(word) {
        const clean = word.replace(/([qg])u(?=[eiéèíï])/g, '$1')
            .replace(/([qg])[uü](?=[aeiouàèéíïòóúü])/g, '$1')
            .replace(/([aeouàèéòóú])ix/g, '$1x')
            .replace(/([aeouàèéòóú])ig(?=s?$)/g, '$1g');
        let count = 0, accent = -1, lastDiphthong = false;
        for (const group of clean.match(/[aeiouàèéíïòóúü]+/g) || []) {
            for (let i = 0; i < group.length; i++) {
                let text = group[i];
                const next = group[i + 1];
                const hiatus = group[i] === 'u' && next === 'i' && /ui(?:r|nt)$/.test(clean);
                lastDiphthong = Boolean(!hiatus && next && 'iu'.includes(next) && next !== group[i] && !'ïü'.includes(group[i]));
                if (lastDiphthong) { text += next; i++; }
                if (/[àèéíòóú]/.test(text)) accent = count;
                count++;
            }
        }
        if (!count) return { count, stress: -1 };
        const bare = word.split(/['’]/).pop();
        if (accent >= 0) return { count, stress: accent };
        if (count === 1) return { count, stress: ATONES.has(bare) ? -1 : 0 };
        return { count, stress: !lastDiphthong && /([aeiou]s?|[ei]n)$/.test(bare) ? count - 2 : count - 1 };
    }
    // ── Anglès: síl·labes i síl·laba tònica de cada paraula ─────────────
    // Regles d'ortografia (grups de vocals, «e» muda, -ed i -es) amb excepcions per a
    // les paraules on fallen. Els monosíl·labs funcionals (the, and, to…) són àtons.
    const EN_SYLLABLES = { everybody: 4, everyone: 3, everything: 3, every: 2, evening: 2, different: 2, family: 3, being: 2, seeing: 2,
        liar: 2, quiet: 2, going: 2, doing: 2, saying: 2, playing: 2, trying: 2, dying: 2, crying: 2, flying: 2, riot: 2, neon: 2, idea: 3, rhythm: 2, poem: 2, lion: 2, science: 2, create: 2, fire: 1, hour: 1, our: 1, ruin: 2,
        real: 1, really: 2, area: 3, radio: 3, video: 3, violence: 3, people: 2, there: 1, where: 1, here: 1, were: 1, are: 1, some: 1, come: 1,
        done: 1, gone: 1, none: 1, one: 1, love: 1, give: 1, live: 1, have: 1, move: 1, lose: 1, choose: 1, whose: 1, cause: 1, because: 2, maybe: 2,
        anyone: 3, someone: 2, sometimes: 2, somewhere: 2, nowhere: 2, everywhere: 3, forever: 3, whatever: 3, heaven: 2, devil: 2, telephone: 3, okay: 2 };
    const EN_SECOND = new Set(['tonight', 'today', 'tomorrow', 'alone', 'around', 'away', 'again', 'along', 'behave', 'polite', 'begun', 'begin', 'begins',
        'explain', 'survive', 'survives', 'allowed', 'forget', 'forever', 'together', 'beneath', 'believe', 'become', 'before', 'about', 'above', 'among',
        'across', 'apart', 'ahead', 'alive', 'unknown', 'outside', 'inside', 'guitar', 'police', 'return', 'remember', 'decide', 'desire', 'escape', 'enough',
        'okay', 'because', 'whatever', 'downtown', 'upon', 'until', 'below', 'awake', 'afraid', 'agree', 'arrive', 'collide', 'control', 'machine']);
    const EN_ATONES = new Set(['a', 'an', 'the', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'from', 'with', 'as', 'is', 'am', 'are', 'was',
        'be', 'i', 'me', 'my', 'we', 'us', 'our', 'you', 'your', 'he', 'his', 'she', 'her', 'it', 'its', 'they', 'them', 'their', 'that', 'this', 'so', 'if',
        'do', 'can', 'will', 'just', 'than', 'then', 'all', 'up']);
    function englishWord(raw) {
        const word = raw.toLowerCase().replace(/[’']/g, "'").replace(/'(re|ll|ve|s|d|m|t)$/, '').replace(/[^a-z]/g, '');
        if (!word) return { count: 0, stress: -1 };
        let count = EN_SYLLABLES[word];
        if (count === undefined) {
            const letters = word.replace(/^y(?=[aeiou])/, '');
            count = (letters.match(/[aeiouy]+/g) || []).length;
            const vowel = c => 'aeiouy'.includes(c);
            if (count > 1 && /e$/.test(word) && !/[^aeiouy]le$/.test(word) && !vowel(word.at(-2))) count--;
            else if (count > 1 && /ed$/.test(word) && !/[td]ed$/.test(word) && !vowel(word.at(-3))) count--;
            else if (count > 1 && /es$/.test(word) && !vowel(word.at(-3)) && !/([sxzcg]|ch|sh|[^aeiouy]l)es$/.test(word)) count--;
            count = Math.max(1, count);
        }
        if (count === 1) return { count, stress: EN_ATONES.has(word) ? -1 : 0 };
        return { count, stress: EN_SECOND.has(word) ? 1 : /(tion|sion)s?$/.test(word) ? count - 2 : 0 };
    }
    // lang: 'ca' (per defecte) o 'en'.
    // Unitats cantades d'un vers amb les seves síl·labes. En català es fa sinalefa, com en parlar: la
    // vocal final d'una paraula i la inicial de la següent comparteixen síl·laba («que‿arribi‿el matí»
    // en fa cinc, no set), tret que totes dues siguin tòniques («serà alt»). Les paraules que es fonen
    // formen una sola unitat («que arribi el», tres síl·labes); «stresses» són les seves síl·labes tòniques.
    function lyricWords(line, lang = 'ca') {
        const english = lang === 'en', VOWELS = 'aeiouàèéíïòóúü', out = [];
        let lastTonic = false;   // l'última síl·laba de la unitat anterior és tònica
        for (const raw of String(line || '').toLowerCase().match(english ? /[a-z'’]+/g : /[a-zàèéíïòóúüç·'’-]+/g) || []) {
            const w = english ? englishWord(raw) : wordStress(raw), prev = out[out.length - 1];
            if (!english && prev && w.count > 0) {
                const end = prev.word.replace(/[^a-zàèéíïòóúüç]/g, ''), start = raw.replace(/^[^a-zàèéíïòóúüç]+/, '').replace(/^h/, '');
                if (end && start && VOWELS.includes(end[end.length - 1]) && VOWELS.includes(start[0]) && !(lastTonic && w.stress === 0)) {
                    const base = prev.count - 1;
                    if (w.stress >= 0 && !prev.stresses.includes(base + w.stress)) prev.stresses.push(base + w.stress);
                    prev.word += ' ' + raw; prev.count += w.count - 1; prev.stress = prev.stresses.length ? prev.stresses[0] : -1;
                    lastTonic = w.stress === w.count - 1 && w.stress >= 0 || w.count === 1 && lastTonic;
                    continue;
                }
            }
            out.push({ word: raw, count: w.count, stress: w.stress, stresses: w.stress >= 0 ? [w.stress] : [] });
            lastTonic = w.stress >= 0 && w.stress === w.count - 1;
        }
        return out;
    }
    function analyzeLyrics(text, lang = 'ca') {
        const english = lang === 'en';
        const lines = String(text || '').split(/\n/).map(l => l.trim()).filter(l => l && /[a-zàèéíòóúïü]/i.test(l)).slice(0, 32);
        const keys = [], out = { syllables: [], stress: [], repeats: [] };
        for (const line of lines) {
            let total = 0;
            const stress = [];
            for (const w of lyricWords(line, lang)) {
                for (const k of w.stresses) stress.push(total + k);
                total += w.count;
            }
            const count = Math.max(1, Math.min(24, total));
            out.syllables.push(count);
            out.stress.push(stress.filter(k => k < count));
            // Els versos iguals (sense comptar puntuació ni majúscules) es canten igual.
            const key = line.toLowerCase().replace(/[^a-zàèéíïòóúüç\s]/g, '').replace(/\s+/g, ' ').trim();
            out.repeats.push(keys.indexOf(key));
            keys.push(key);
        }
        return out;
    }
    // ── Melodia de veu (guia per cantar) ────────────────────────────────
    // Frases de dos compassos amb respiracions: cada línia de la lletra és una
    // frase i té tantes notes com síl·labes. Les síl·labes tòniques cauen a temps
    // i els versos repetits (la tornada) es canten amb la mateixa melodia. Cada
    // frase té el seu propi atzar: dues estrofes amb la mateixa versió tenen la
    // mateixa melodia, adaptada a les síl·labes de cada vers. Sense lletra,
    // frases amb pauses i una tornada amb un motiu que es repeteix. Registre
    // cantable, salts curts, notes de l'acord als temps forts i final de frase
    // en una nota estable.
    function composeVocal(r, chords, bars, type, scalePcs, syllables, register, stress, repeats, wide) {
        const shift = register * 5, lo = 57 + shift, hi = 74 + shift;
        const center = (type === 'chorus' ? 67 : type === 'prechorus' ? 66 : type === 'verse' ? 63 : 64) + shift;
        const notes = [], lyrics = Array.isArray(syllables) && syllables.length > 0;
        // Frases de 2 compassos; de 4 si algun vers és llarg o si la secció demana frases amples (lletra curta).
        const longest = lyrics ? Math.max(...syllables) : 0, phraseBars = (longest > 11 || wide) && bars >= 4 ? 4 : 2;
        const base = Math.floor(r() * 4294967296);
        const rhythmFor = (count, span, accents, pr) => {
            const firstStressed = accents && accents[0] === 0;
            const pickup = firstStressed ? (pr() < .6 ? 0 : 1) : pr() < .45 ? .5 : pr() < .5 ? 0 : 1, rest = type === 'chorus' ? 1 : 1.5;
            const end = span - rest;
            let grid = .5;
            if ((count - 1) * grid + 1 > end - pickup) grid = .25;
            count = Math.max(1, Math.min(count, Math.floor((end - pickup - .5) / grid) + 1));
            let last = Math.max(.5, Math.min(type === 'chorus' ? 2 : 1.5, end - pickup - (count - 1) * grid));
            const lengths = Array(count - 1).fill(grid);
            let extra = end - pickup - last - (count - 1) * grid;
            const strong = (accents || []).filter(k => k > 0 && k < count);
            if (!strong.length) {
                for (let guard = 0; extra >= grid - 1e-9 && lengths.length && guard < 64; guard++) {
                    const k = Math.floor(pr() * lengths.length); lengths[k] += grid; extra -= grid;
                }
            } else {
                // Les síl·labes tòniques a temps: s'allarga la síl·laba anterior.
                const onset = k => pickup + lengths.slice(0, k).reduce((a, b) => a + b, 0);
                for (const k of strong) {
                    const off = onset(k) % 1;
                    if (off > 1e-9 && 1 - off <= extra + 1e-9) { lengths[k - 1] += 1 - off; extra -= 1 - off; }
                }
                // El temps que sobra allarga les tòniques (de temps sencer en temps sencer, sense desquadrar-les).
                const longer = strong.filter(k => k < lengths.length);
                for (let guard = 0; extra >= 1 - 1e-9 && guard < 64; guard++) {
                    const list = longer.length ? longer : lengths.map((_, k) => k);
                    if (!list.length) break;
                    lengths[list[Math.floor(pr() * list.length)]] += 1; extra -= 1;
                }
                last += Math.max(0, extra);
            }
            const out = []; let at = pickup;
            for (const length of lengths) { out.push([at, length]); at += length; }
            out.push([at, last]);
            return out;
        };
        const pitchesFor = (rhythm, startBar, pr) => {
            const peak = .35 + pr() * .3, out = [];
            // Comença a prop d'on va acabar la frase anterior (o del centre del registre).
            const from = lastNote ?? center - 2 + Math.round(pr() * 4);
            let prev = nearestTone(Math.round((from * 2 + center) / 3) + (pr() < .5 ? 1 : -1), chords[startBar].pcs, lo, hi);
            rhythm.forEach(([at], k) => {
                const bar = Math.min(bars - 1, startBar + Math.floor(at / 4)), chord = chords[bar], pos = k / Math.max(1, rhythm.length - 1);
                const target = center + (pos < peak ? 3 : -2), dir = prev === target ? (pr() < .5 ? -1 : 1) : Math.sign(target - prev);
                let n;
                if (k === rhythm.length - 1) n = nearestTone(prev - 1, [chord.pcs[0], chord.pcs[1]], lo, hi);
                else if (k > 0 && pr() < .18) n = prev; // síl·labes repetides a la mateixa nota
                else if (at % 1 === 0) n = nearestTone(prev + dir * (1 + Math.floor(pr() * 3)), chord.pcs, lo, hi);
                else n = stepScale(prev, dir, scalePcs, chord, lo, hi);
                if (Math.abs(n - prev) > 7) n = nearestTone(prev + Math.sign(n - prev) * 4, chord.pcs, lo, hi);
                out.push(n); prev = n;
            });
            lastNote = prev;
            return out;
        };
        // Repeteix una frase ja cantada; les notes a temps que no són de l'acord del nou lloc s'hi ajusten.
        const reuse = (sung, startBar) => {
            let prev = null;
            const pitches = sung.pitches.map((p, k) => {
                const at = sung.rhythm[k][0], chord = chords[Math.min(bars - 1, startBar + Math.floor(at / 4))];
                let n = at % 1 === 0 && !chord.pcs.includes(p % 12) ? nearestTone(p, chord.pcs, lo, hi) : p;
                if (prev !== null && Math.abs(n - prev) > 7) n = nearestTone(prev + Math.sign(n - prev) * 4, chord.pcs, lo, hi);
                prev = n;
                return n;
            });
            lastNote = prev;
            return pitches;
        };
        let hook = null, line = 0, lastNote = null;
        const sung = [];
        for (let start = 0, phrase = 0; start < bars; start += phraseBars, phrase++) {
            const span = Math.min(phraseBars, bars - start) * 4;
            if (span < 2) break;
            const pr = seededRng((base + Math.imul(phrase + 1, 0x9E3779B1)) >>> 0);
            let count, index = -1;
            if (lyrics) { if (line >= syllables.length) break; index = line++; count = syllables[index]; }
            else {
                // Respiracions: el pont i la intro canten frase sí, frase no.
                if ((type === 'bridge' || type === 'intro' || type === 'outro') && phrase % 2 === 1) continue;
                count = type === 'chorus' ? 5 + Math.floor(pr() * 3) : 6 + Math.floor(pr() * 4);
            }
            let rhythm, pitches;
            const again = lyrics && repeats && repeats[index] >= 0 ? sung[repeats[index]] : null;
            // Un vers repetit es canta igual que la primera vegada.
            if (again && again.span === span) { rhythm = again.rhythm; pitches = reuse(again, start); }
            // A la tornada sense lletra, la frase 1 i la 3 són el mateix motiu.
            else if (!lyrics && type === 'chorus' && hook && phrase % 2 === 0) [rhythm, pitches] = hook;
            else { rhythm = rhythmFor(count, span, lyrics ? stress?.[index] : null, pr); pitches = pitchesFor(rhythm, start, pr); }
            if (lyrics) sung[index] = { span, rhythm, pitches };
            if (!lyrics && type === 'chorus' && !hook) hook = [rhythm, pitches];
            rhythm.forEach(([at, length], k) => {
                const absolute = start * 4 + at;
                if (absolute < bars * 4) notes.push([Math.floor(absolute / 4), absolute % 4, pitches[k], Math.min(length, bars * 4 - absolute)]);
            });
        }
        return notes;
    }
    // Subgènere instrumental experimental, amb la paleta harmònica nutty com a punt de partida.
    SUBGENRES.pianoska = { ...SUBGENRES.nutty, name: 'Piano Ska (experimental)', base: ['piano','bass','drums','synthLead','sax','trumpet','trombone','organ','guitar'], timbres: {}, experimental: true, description: 'Piano de cua, baix a contratemps, melodia de sintetitzador i respostes dels vents.' };
    function composeSongPart(settings, part, fixedChords) {
        if (settings.subgenre === 'pianoska' && part.pianoSka) {
            const score = part.pianoSka;
            const defaults = settings.pianoSkaVersion === 7 ? SUBGENRES.pianoska.base : [
                ...(settings.pianoSkaVersion === 6 ? ['piano'] : ['piano', 'bass', 'drums']),
                ...['sax', 'trumpet', 'trombone'].filter(name => score.notes.some(n => n[4] === name)),
                ...(score.notes.some(n => n[4] === 'synthLead') || settings.pianoSkaVersion === 2 ? ['synthLead'] : [])
            ];
            const instruments = (part.instruments ?? settings.instruments ?? defaults).filter(n => SUBGENRES.pianoska.base.includes(n));
            const delta = Number(part.transpose || 0), notes = score.notes.map(n => [n[0], Math.max(0, Math.min(127, n[1] + delta)), n[2], n[3], n[4]]);
            const chords = score.chords.map(c => ({ ...c, root: c.root + delta, pcs: c.pcs.map(p => (p + delta + 12) % 12), notes: c.notes.map(p => p + delta) }));
            if (score.version === 2) {
                const spec = composeSongPart({ ...settings, subgenre: 'nutty' }, { ...part, pianoSka: undefined, instruments, layers: {}, guitarTakes: [], lineModes: {} }, chords);
                const tracks = Object.fromEntries(SUBGENRES.pianoska.base.map(name => [name, []]));
                const pianoLead = [];
                for (const [at, pitch, duration, velocity, track] of score.notes) {
                    const instrument = track === 'pianoLead' ? 'piano' : track;
                    if (!instruments.includes(instrument) || !Object.hasOwn(tracks, instrument)) continue;
                    const note = [at, instrument === 'drums' ? pitch : Math.max(0, Math.min(127, pitch + delta)), duration, velocity, instrument];
                    tracks[instrument].push(note);
                    if (track === 'pianoLead') pianoLead.push(note);
                }
                const line = list => list.map(n=>[Math.floor(n[0]/4),n[0]%4,n[1],n[2]]);
                return { ...spec, chords, melody: line(pianoLead.length ? pianoLead : tracks.synthLead), lines: {piano:line(tracks.piano),synthLead:line(tracks.synthLead),sax:line(tracks.sax),trumpet:line(tracks.trumpet),trombone:line(tracks.trombone)}, bassLine:tracks.bass.map(n=>[Math.floor(n[0]/4),n[0]%4,n[1],n[2],n[3]/113]),drumLine:tracks.drums.map(n=>[Math.floor(n[0]/4),n[0]%4,n[1],n[3]]),pianoSkaBand:settings.pianoSkaVersion === 7,pianoSkaQuartet:tracks,guitarTakes:[] };
            }
            const ensemble = settings.pianoSkaVersion === 2 || instruments.includes('synthLead'), leadSection = ensemble && score.label !== 'Introducció';
            const spec = composeSongPart({ ...settings, subgenre: 'nutty' }, { ...part, pianoSka: undefined, instruments, layers: {}, guitarTakes: [], lineModes: {}, ...(ensemble && score.label === 'Retorn i coda' ? { closing: 'fade' } : {}) }, chords);
            const melody = notes.filter(n => n[4] === 'melody').map(n => [Math.floor(n[0]/4), n[0]%4, n[1], n[2]]);
            const pianoNotes = instruments.includes('piano') ? notes.filter(n => !leadSection || n[4] !== 'melody').filter(n => !instruments.includes('bass') || n[4] !== 'bassAccent') : [];
            const leadNotes = instruments.includes('synthLead') && leadSection ? notes.filter(n => n[4] === 'melody') : [];
            return { ...spec, chords, melody, lines: { piano: leadSection ? [] : melody, synthLead: leadSection ? melody : [] }, pianoSkaNotes: pianoNotes, pianoSkaLeadNotes: leadNotes, guitarTakes: [] };
        }
        if (!Object.hasOwn(SONG_PARTS, part.type)) throw new Error('Tipus de secció desconegut');
        const bars = Number(part.bars), bpm = Number(settings.bpm);
        let tonic = Number(settings.tonic);
        const style = SONG_STYLES[settings.style];
        if (!Object.hasOwn(SONG_STYLES, settings.style) || !Number.isInteger(bars) || bars < 1 || bars > 64
            || !Number.isInteger(bpm) || bpm < style.bpm.min || bpm > style.bpm.max
            || !style.keys.some(([key, mode]) => key === tonic && mode === settings.mode)) throw new Error('Configuració musical no vàlida per a aquest estil');
        // Tempo propi del tram (canvis de tempo dins la cançó): 40–240 BPM.
        if (part.bpm !== undefined && (!Number.isInteger(part.bpm) || part.bpm < 40 || part.bpm > 240)) throw new Error('Tempo de la secció no vàlid');
        const tempo = part.bpm ?? bpm;
        // Canvi de to de la secció (modulació), en semitons: p. ex. +2 a l'última tornada.
        if (part.transpose !== undefined && (!Number.isInteger(part.transpose) || part.transpose < -6 || part.transpose > 6)) throw new Error('Canvi de to no vàlid');
        tonic = (tonic + (part.transpose || 0) + 12) % 12;
        // Ritme relatiu de cada instrument: mig temps (0,5), normal o doble temps (2).
        if (part.feel !== undefined && (!part.feel || typeof part.feel !== 'object' || Array.isArray(part.feel)
            || Object.entries(part.feel).some(([name, factor]) => !Object.hasOwn(SONG_INSTRUMENTS, name) || ![.5, 1, 2].includes(factor))))
            throw new Error('Ritme d’instrument no vàlid');
        if (settings.subgenre !== undefined && (!Object.hasOwn(SUBGENRES, settings.subgenre) || SUBGENRES[settings.subgenre].style !== settings.style))
            throw new Error('Subgènere no vàlid per a aquest estil');
        if (settings.swing !== undefined && (!Number.isFinite(settings.swing) || settings.swing < 0 || settings.swing > .7)) throw new Error('Balanceig no vàlid');
        // Bateria: platets ('all', 'hats' sense plats, 'none' sense cap platet, 'rim' pols a l'aro),
        // afinació en semitons i humanització del ritme (0 = quantitzat, 1 = molt humà).
        const CYMBALS = ['all', 'hats', 'none', 'rim'];
        if (settings.cymbals !== undefined && !CYMBALS.includes(settings.cymbals)) throw new Error('Opció de platets no vàlida');
        if (part.cymbals !== undefined && !CYMBALS.includes(part.cymbals)) throw new Error('Opció de platets no vàlida');
        if (settings.drumTune !== undefined && (!Number.isInteger(settings.drumTune) || settings.drumTune < -6 || settings.drumTune > 3)) throw new Error('Afinació de bateria no vàlida');
        if (settings.humanize !== undefined && (!Number.isFinite(settings.humanize) || settings.humanize < 0 || settings.humanize > 1)) throw new Error('Humanització no vàlida');
        // Arranjament: secció que ve després (o 'end'), variant del redoble, final de la
        // secció ('fill' redoble, 'stop' aturada de la banda, 'none' sense redoble) i compte d'entrada.
        if (part.next !== undefined && part.next !== 'end' && !Object.hasOwn(SONG_PARTS, part.next)) throw new Error('Secció següent no vàlida');
        if (part.fill !== undefined && (!Number.isInteger(part.fill) || part.fill < 0 || part.fill > 1000)) throw new Error('Redoble no vàlid');
        if (part.ending !== undefined && !SECTION_ENDINGS.includes(part.ending)) throw new Error('Final de secció no vàlid');
        if (part.closing !== undefined && !SONG_CLOSINGS.includes(part.closing)) throw new Error('Final de la cançó no vàlid');
        // Entrada i sortida per capes: compàs (dins de la secció) on cada instrument entra o calla.
        for (const [field, min, max] of [['entrance', 0, bars - 1], ['exit', 1, bars]]) {
            const value = part[field];
            if (value !== undefined && (!value || typeof value !== 'object' || Array.isArray(value) || Object.entries(value).some(([name, bar]) =>
                !Object.hasOwn(SONG_INSTRUMENTS, name) || !Number.isInteger(bar) || bar < min || bar > max))) throw new Error('Entrades o sortides d’instruments no vàlides');
        }
        if (part.entrance && part.exit && Object.entries(part.exit).some(([name, bar]) => bar <= (part.entrance[name] ?? 0))) throw new Error('Entrades o sortides d’instruments no vàlides');
        if (part.countIn !== undefined && typeof part.countIn !== 'boolean') throw new Error('Compte d’entrada no vàlid');
        if (part.offbeat !== undefined && typeof part.offbeat !== 'boolean') throw new Error('Segona bateria no vàlida');
        // Arranjament de vents: cops de secció al final, tornada «shout» i compassos de «stop time».
        if (part.hits !== undefined && typeof part.hits !== 'boolean') throw new Error('Cops de secció no vàlids');
        if (part.shout !== undefined && typeof part.shout !== 'boolean') throw new Error('Tornada shout no vàlida');
        if (part.pickup !== undefined && typeof part.pickup !== 'boolean') throw new Error('Entrada dels vents no vàlida');
        // Gest de canvi de secció (baix, bombo i guitarra junts a l'últim compàs) i fonamental del primer acord que ve.
        if (part.push !== undefined && !SECTION_PUSHES.includes(part.push)) throw new Error('Gest de canvi de secció no vàlid');
        // Forma de la secció: «blues» (blues de 12 compassos).
        if (part.form !== undefined && part.form !== 'blues') throw new Error('Forma de secció no vàlida');
        if (part.nextRoot !== undefined && (!Number.isInteger(part.nextRoot) || part.nextRoot < 0 || part.nextRoot > 11)) throw new Error('Acord següent no vàlid');
        // Baix sol: als primers compassos (intro) o a l'últim compàs (abans de l'última tornada).
        if (part.bassSolo !== undefined && (!Number.isInteger(part.bassSolo) || part.bassSolo < 1 || part.bassSolo > 8)) throw new Error('Baix sol no vàlid');
        if (part.bassBreak !== undefined && typeof part.bassBreak !== 'boolean') throw new Error('Compàs de baix sol no vàlid');
        // Pedal de tònica: el baix es queda a la tònica mentre els acords es mouen per sobre.
        if (part.pedal !== undefined && typeof part.pedal !== 'boolean') throw new Error('Pedal no vàlid');
        if (part.stopTime !== undefined && (!Number.isInteger(part.stopTime) || part.stopTime < 1 || part.stopTime > 8)) throw new Error('Stop time no vàlid');
        if (part.lineModes !== undefined && (!part.lineModes || typeof part.lineModes !== 'object' || Array.isArray(part.lineModes)
            || Object.entries(part.lineModes).some(([name, mode]) => !validLineMode(name, mode))))
            throw new Error('Mode de línia no vàlid');
        // Secció de vents que toca el tema: tots a l'uníson (cadascú al seu registre) o harmonitzada a veus.
        if (part.texture !== undefined && !['unison', 'harmony'].includes(part.texture)) throw new Error('Textura dels vents no vàlida');
        if (part.themeVariant !== undefined && (!Number.isInteger(part.themeVariant) || part.themeVariant < 0 || part.themeVariant > 3)) throw new Error('Variació del tema no vàlida');
        if (part.syllables !== undefined && (!Array.isArray(part.syllables) || part.syllables.length > 32
            || part.syllables.some(n => !Number.isInteger(n) || n < 1 || n > 24))) throw new Error('Síl·labes de la lletra no vàlides');
        if (part.stress !== undefined && (!Array.isArray(part.stress) || part.stress.length > 32 || part.stress.some(list => !Array.isArray(list)
            || list.length > 24 || list.some(k => !Number.isInteger(k) || k < 0 || k > 23)))) throw new Error('Accents de la lletra no vàlids');
        if (part.repeats !== undefined && (!Array.isArray(part.repeats) || part.repeats.length > 32
            || part.repeats.some((j, i) => !Number.isInteger(j) || j < -1 || j >= i))) throw new Error('Versos repetits no vàlids');
        if (part.register !== undefined && ![-1, 0, 1].includes(part.register)) throw new Error('Registre de la veu no vàlid');
        if (part.phraseBars !== undefined && ![2, 4].includes(part.phraseBars)) throw new Error('Llargada de frase no vàlida');
        const instruments = part.instruments === undefined ? (settings.instruments === undefined ? style.instruments : settings.instruments) : part.instruments;
        // Una secció pot quedar sense cap instrument (p. ex. tota la base silenciada): sona en silenci.
        if (!Array.isArray(instruments) || new Set(instruments).size !== instruments.length
            || instruments.some(instrument => !Object.hasOwn(SONG_INSTRUMENTS, instrument))) throw new Error('Selecciona instruments vàlids');
        const energy = Number(part.energy);
        if (!Number.isFinite(energy) || energy < 0 || energy > 100) throw new Error('Intensitat no vàlida');
        const eligible = ['intro', 'verse', 'chorus'].includes(part.type);
        const variation = part.variantIndex === undefined
            ? (eligible && Array.isArray(part.variants) ? part.variants.indexOf(part.revision) : -1)
            : part.variantIndex;
        if (!Number.isInteger(variation) || variation < -1 || variation > 4 || (variation !== -1 && !eligible))
            throw new Error('Versió musical no vàlida');
        checkGroove(settings.groove, settings.style); checkGroove(part.groove, settings.style);
        checkMix(settings.mix); checkMix(part.mix); checkFx(settings.fx); checkFx(part.fx);
        // Volums additius: el general de cada instrument (tota la cançó) i l'ajust de la secció, en dB.
        for (const [volumes, [lo, hi]] of [[settings.volumes, VOLUME_LIMITS.song], [part.volumes, VOLUME_LIMITS.section]])
            if (volumes !== undefined && (!volumes || typeof volumes !== 'object' || Array.isArray(volumes) || Object.entries(volumes).some(([name, db]) =>
                (name !== 'master' && !Object.hasOwn(SONG_INSTRUMENTS, name)) || !Number.isInteger(db) || db < lo || db > hi))) throw new Error('Volums d’instrument no vàlids');
        const baseVolume = settings.baseVolume === undefined ? {} : settings.baseVolume;
        if (!baseVolume || typeof baseVolume !== 'object' || Array.isArray(baseVolume)
            || Object.entries(baseVolume).some(([name, db]) => !['drums', 'bass'].includes(name) || !Number.isInteger(db) || db < -24 || db > 6))
            throw new Error('Volums generals de la base no vàlids');
        // Sense base rítmica (projectes antics), cada versió porta el seu patró.
        const groove = {};
        for (const name of GROOVE_FAMILIES) groove[name] = part.groove?.[name] ?? settings.groove?.[name]
            ?? (variation >= 0 ? variation : name === 'bass' ? -1 : 0);
        const family = part.type === 'chorus' ? 31 : part.type === 'verse' ? 17 : Object.keys(SONG_PARTS).indexOf(part.type) * 47 + 3;
        const seed = ((settings.seed >>> 0) + Math.imul(family, 7919) + Math.imul(part.revision || 1, 104729)) >>> 0;
        const r = seededRng(seed), mode = settings.mode;
        const choices = PHRASES[mode];
        let degrees = pickOf(r, part.type === 'bridge' ? choices.b : choices.a).slice();
        if (part.type === 'chorus') degrees = mode === 'major' ? [0, 4, 5, 3] : [0, 5, 2, 6];
        if (part.type === 'intro') degrees = [0, 0, 3, 4];
        // Cinc recorreguts harmònics i motius rítmics diferenciats per secció.
        // Manté la tonalitat i el tempo comuns, però no recicla la mateixa idea.
        if (variation >= 0) {
            const progressions = {
                intro: [[0, 0, 3, 4], [0, 5, 3, 4], [0, 4, 3, 0], [5, 3, 4, 0], [0, 3, 5, 4]],
                verse: [[0, 3, 4, 0], [0, 5, 4, 3], [5, 4, 0, 3], [0, 4, 5, 0], [0, 3, 5, 4]],
                chorus: [[0, 4, 5, 3], [0, 5, 3, 4], [0, 3, 4, 5], [5, 3, 0, 4], [0, 4, 3, 5]]
            };
            degrees = progressions[part.type][variation].slice();
            if (mode === 'minor' && variation === 0 && part.type === 'chorus') degrees = [0, 5, 2, 6];
        }
        degrees = Array.from({ length: bars }, (_, i) => degrees[i % degrees.length]);
        if (part.type === 'outro') degrees[bars - 1] = 0;
        // Amb subgènere, les progressions surten del seu llenguatge harmònic.
        const harmonyVersion = settings.harmony ?? 1;
        if (![1, 2, 3].includes(harmonyVersion)) throw new Error('Versió d’harmonia no vàlida');
        const palette = settings.subgenre ? paletteFor(settings.subgenre, mode, part.type, harmonyVersion) : null;
        let chords;
        if (palette) {
            // (Harmonia v2: la cançó tria la seva progressió de cada tipus de secció a partir de la llavor, no només
            // de la versió: amb més progressions, cada cançó en fa servir unes altres.)
            let songPick = 0;
            if (harmonyVersion >= 2) {
                let h = Math.imul((settings.seed >>> 0) ^ Math.imul(family + 1, 0x27d4eb2d), 0x85ebca6b); h ^= h >>> 13;
                h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; songPick = h >>> 0;
            }
            // (v3: la cançó pot dir quina progressió fa cada tipus de secció —settings.picks—, triada per no repetir les de les últimes cançons.)
            if (harmonyVersion >= 3 && Number.isInteger(settings.picks?.[part.type])) songPick = settings.picks[part.type] >>> 0;
            // Blues de 12 compassos (secció «blues»): al jamaicà, l'ska-swing i el nutty, el blues de jazz (amb el IV al
            // segon compàs, el VI7 i el gir ii–V); als altres, el blues de sempre. En menor, el blues menor.
            const jazzy = ['jamaican', 'skaswing', 'nutty'].includes(settings.subgenre);
            const BLUES = mode === 'minor' ? ['i', 'iv', 'i', 'i', 'iv', 'iv', 'i', 'i', 'bVI7', 'V7', 'i', 'V7']
                : jazzy ? ['I', 'IV7', 'I', 'I7', 'IV7', 'iv', 'I', 'VI7', 'ii7', 'V7', 'I|VI7', 'ii7|V7'] : ['I', 'I', 'I', 'I', 'IV', 'IV', 'I', 'I', 'V7', 'IV', 'I', 'V7'];
            const progression = part.form === 'blues' ? BLUES : palette[((variation >= 0 ? variation : (part.revision || 1) - 1) + songPick) % palette.length];
            chords = Array.from({ length: bars }, (_, i) => chordFromSymbol(tonic, progression[i % progression.length]));
            if (part.type === 'outro') chords[bars - 1] = chordFromSymbol(tonic, mode === 'major' ? 'I' : 'i');
            // Ska jamaicà i ska-swing: les seccions llargues acaben amb un gir ii–V (iv–V en menor)
            // que porta de nou a la tònica de la secció següent.
            if (part.form !== 'blues' && ['jamaican', 'skaswing'].includes(settings.subgenre) && bars >= 8 && bars % 4 === 0 && ['verse', 'chorus', 'solo', 'bridge'].includes(part.type)) {
                chords[bars - 2] = chordFromSymbol(tonic, mode === 'major' ? 'ii7' : 'iv');
                chords[bars - 1] = chordFromSymbol(tonic, 'V7');
            }
            // (Harmonia v2, els altres subgèneres: les seccions de vuit o més compassos de quatre acords tanquen sovint amb un gir
            // al darrer compàs —dos acords: ii–V o IV–V; en menor, iv–V o bVI–bVII—, triat per la cançó.)
            else if (harmonyVersion >= 2 && progression.length === 4 && bars >= 8 && bars % 4 === 0 && ['verse', 'chorus', 'solo'].includes(part.type)) {
                const turn = (songPick >>> 3) % 3;
                if (turn) chords[bars - 1] = chordFromSymbol(tonic, mode === 'major' ? (turn === 1 ? 'ii7|V7' : 'IV|V') : (turn === 1 ? 'iv|V7' : 'bVI|bVII'));
            }
        } else chords = degrees.map(d => buildChord(tonic, mode, d, { chordBase: 55 }, false));
        if (fixedChords) chords = fixedChords;
        const ctx = { chords, scalePcs: SCALES[mode].map(n => (tonic + n) % 12), lo: 64, hi: part.type === 'chorus' ? 84 : 79, center: 72, maxJump: 3 };
        ctx.prev = nearestTone(72, chords[0].pcs, 64, 79);
        let rhythms = part.type === 'chorus' ? [RHYTHMS.r2, RHYTHMS.r5, RHYTHMS.r2, RHYTHMS.r7] : [RHYTHMS.r9, RHYTHMS.r3, RHYTHMS.r5, RHYTHMS.r7];
        if (variation >= 0) {
            const patterns = [
                [RHYTHMS.r2, RHYTHMS.r5, RHYTHMS.r2, RHYTHMS.r7],
                [RHYTHMS.r9, RHYTHMS.r3, RHYTHMS.r5, RHYTHMS.r7],
                [RHYTHMS.r3, RHYTHMS.r7, RHYTHMS.r9, RHYTHMS.r5],
                [RHYTHMS.r5, RHYTHMS.r2, RHYTHMS.r7, RHYTHMS.r3],
                [RHYTHMS.r7, RHYTHMS.r9, RHYTHMS.r3, RHYTHMS.r2]
            ];
            rhythms = patterns[variation];
        }
        // Les seccions curtes (menys de quatre compassos) fan servir només una part de la frase.
        const phraseBars = [0, 1, 2, 3].slice(0, Math.min(4, bars));
        const repeat = notes => {
            const out = [];
            for (let b = 0; b < bars; b += 4) notes.forEach(n => { if (n[0] + b < bars) out.push([n[0] + b, n[1], n[2], n[3]]); });
            return out;
        };
        // Desenvolupament del motiu per blocs de quatre compassos, en lloc de
        // repetir la mateixa frase: A, A' (final obert a la terça o la quinta),
        // B (frase nova de contrast, una mica més aguda) i A'' (final tancat a la
        // fonamental de l'acord). Les notes a temps s'ajusten a l'acord de cada compàs.
        // Tema de vent de l'ska («theme»): a cada frase de quatre compassos, els dos últims responen
        // als dos primers (mateix ritme, contorn al revés i final a la fonamental); la segona frase
        // repeteix el motiu un grau amunt (seqüència) i el tema B respon al tema A.
        const answerHalf = (phrase, lo, hi) => {
            const call = phrase.filter(n => n[0] < 2);
            if (!call.length || phrase.some(n => n[0] >= 4)) return phrase;
            // Resposta: el mateix ritme i contorn, dos graus més avall (o més amunt si no hi cap), amb
            // les notes a temps sobre l'acord i l'última a la fonamental.
            // Cap on hi ha més espai (avall o amunt): dos graus, o un si l'espai és just.
            const roomDown = Math.min(...call.map(n => n[2])) - lo, roomUp = hi - Math.max(...call.map(n => n[2]));
            const down = (roomDown >= roomUp ? -1 : 1) * (Math.max(roomDown, roomUp) >= 4 ? 2 : 1);
            const reply = call.map(([b, t, p, d], i) => {
                const chord = chords[Math.min(chords.length - 1, b + 2)];
                let q = moveByScale(p, down, ctx.scalePcs, chord, lo, hi);
                if (i === call.length - 1) q = nearestTone(q, [chord.pcs[0]], lo, hi);
                else if (t % 1 === 0 && !chord.pcs.includes(((q % 12) + 12) % 12)) {
                    // La nota de l'acord en el sentit de la resposta (si no, tornava a la de la pregunta).
                    let r = q;
                    for (let k = 1; k <= 4; k++) { const c = q + Math.sign(down) * k; if (c >= lo && c <= hi && chord.pcs.includes(((c % 12) + 12) % 12)) { r = c; break; } }
                    q = r === q ? nearestTone(q, chord.pcs, lo, hi) : r;
                }
                return [b + 2, t, q, d];
            });
            return [...call, ...reply];
        };
        const sequenceUp = (block, lo, hi) => block.map(([b, t, p, d]) => {
            const chord = chords[Math.min(chords.length - 1, b)];
            let q = moveByScale(p, 1, ctx.scalePcs, chord, lo, hi);
            // A temps, la nota de l'acord igual o més aguda (si s'ajustava a la més propera, tornava enrere).
            if (t % 1 === 0 && !chord.pcs.includes(((q % 12) + 12) % 12)) { let up = q; while (up < hi && !chord.pcs.includes(((up % 12) + 12) % 12)) up++; q = chord.pcs.includes(((up % 12) + 12) % 12) ? up : nearestTone(q, chord.pcs, lo, hi); }
            return [b, t, q, d];
        });
        const develop = (phrase, dr, lctx, rhythmSet, theme = false) => {
            const blocks = Math.ceil(bars / 4);
            if (theme && phrase.length) phrase = answerHalf(phrase, lctx.lo, lctx.hi);
            if (blocks < 2 || !phrase.length) return repeat(phrase);
            const out = [], lo = lctx.lo, hi = lctx.hi, firstEnd = phrase[phrase.length - 1][2] % 12;
            for (let k = 0; k < blocks; k++) {
                const b0 = k * 4;
                let role = k === 0 ? 'A' : k === blocks - 1 ? 'end' : k % 4 === 2 || blocks === 3 ? 'B' : 'open';
                // Tema: en una secció de vuit compassos, el tema B respon al tema A (i tanca).
                if (theme && blocks === 2 && k === 1) role = 'Bend';
                let block;
                if (role === 'B' || role === 'Bend') {
                    const own = [0, 1, 2, 3].map(i => b0 + i).filter(b => b < bars);
                    const prev = out.length ? out[out.length - 1][2] : lctx.prev;
                    block = composePhrase(dr, { ...lctx, center: lctx.center + 3, prev }, own, own.map((_, i) => rhythmSet[(i + 1) % rhythmSet.length])).notes;
                    if (theme) block = answerHalf(block.map(([b, t, p, d]) => [b - b0, t, p, d]), lo, hi).map(([b, t, p, d]) => [b + b0, t, p, d]).filter(n => n[0] < bars);
                    const last = block[block.length - 1];
                    if (last && role === 'Bend') last[2] = nearestTone(last[2], [chords[last[0]].pcs[0]], lo, hi);
                } else {
                    block = phrase.filter(n => n[0] + b0 < bars).map(([b, t, p, d]) => {
                        const chord = chords[b + b0];
                        return [b + b0, t, t % 1 === 0 && !chord.pcs.includes(p % 12) ? nearestTone(p, chord.pcs, lo, hi) : p, d];
                    });
                    // Tema: la segona frase repeteix el motiu un grau amunt.
                    if (theme && role === 'open') block = sequenceUp(block, lo, hi);
                    const last = block[block.length - 1];
                    if (last && role !== 'A') {
                        const pcs = chords[last[0]].pcs, open = pcs.slice(1, 3).filter(pc => pc !== firstEnd);
                        last[2] = nearestTone(last[2], role === 'end' ? [pcs[0]] : open.length ? open : pcs.slice(1, 3), lo, hi);
                    }
                }
                out.push(...block);
            }
            return out;
        };
        const melody = develop(composePhrase(r, ctx, phraseBars, rhythms).notes, seededRng((seed ^ 0x6a09e667) >>> 0), ctx, rhythms);
        // Capes: cada instrument afegit a una secció té la seva pròpia versió.
        // Els melòdics reben una frase pròpia sobre els mateixos acords; els
        // rítmics i d'acompanyament, un patró propi.
        const layers = part.layers === undefined ? {} : part.layers;
        if (!layers || typeof layers !== 'object' || Array.isArray(layers)
            || Object.entries(layers).some(([name, rev]) => !Object.hasOwn(SONG_INSTRUMENTS, name) || !Number.isInteger(rev) || rev < 1 || rev > 1000000))
            throw new Error('Capes d’instruments no vàlides');
        // Trams dins de la secció on sona cada instrument afegit: un instrument
        // pot començar o acabar a mitja secció (clips que travessen seccions).
        const ranges = part.ranges === undefined ? {} : part.ranges;
        if (!ranges || typeof ranges !== 'object' || Array.isArray(ranges) || Object.entries(ranges).some(([name, list]) =>
            !Object.hasOwn(SONG_INSTRUMENTS, name) || !Array.isArray(list) || !list.length || list.some(range => !Array.isArray(range)
                || range.length !== 2 || !Number.isInteger(range[0]) || !Number.isInteger(range[1]) || range[0] < 0 || range[1] > bars || range[0] >= range[1])))
            throw new Error('Trams d’instruments no vàlids');
        const guitarTakes = part.guitarTakes ?? [];
        if (!Array.isArray(guitarTakes) || guitarTakes.length > 96 || guitarTakes.some(take =>
            !take || !['guitar', 'guitar2'].includes(take.instrument)
            || typeof take.id !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(take.id)
            || !Number.isInteger(take.revision) || take.revision < 1 || take.revision > 1000000
            || !Number.isInteger(take.from) || !Number.isInteger(take.to) || take.from < 0 || take.from >= take.to || take.to > bars
            || (take.feel !== undefined && ![.5, 2].includes(take.feel))
            || (take.sound !== undefined && !['auto', 'clean', 'cleanGm', 'muted', 'overdrive', 'distortion', 'jazz', 'direct', 'dist1', 'dist2'].includes(take.sound))
            || (take.color !== undefined && !Object.hasOwn(COLOR_FX, take.color))))
            throw new Error('Preses de guitarra no vàlides');
        if (part.guitarBase !== undefined && typeof part.guitarBase !== 'boolean') throw new Error('Guitarra base no vàlida');
        if (part.colors !== undefined && (!part.colors || typeof part.colors !== 'object' || Array.isArray(part.colors)
            || Object.entries(part.colors).some(([name, color]) => !COLOR_INSTRUMENTS.includes(name) || !Object.hasOwn(COLOR_FX, color))))
            throw new Error('Efecte de color no vàlid');
        const lines = {}, layerIndex = {};
        const rhythmPool = [RHYTHMS.r1, RHYTHMS.r2, RHYTHMS.r3, RHYTHMS.r4, RHYTHMS.r5, RHYTHMS.r6, RHYTHMS.r7, RHYTHMS.r9];
        // Melodia pròpia d'un instrument solista: frases amb ritmes variats, desenvolupades.
        const ownLine = (name, rev, salt, start) => {
            const lr = seededRng((seed ^ salt) + Math.imul(rev, 2654435761) >>> 0);
            const lctx = { ...ctx, prev: nearestTone(start, chords[0].pcs, 64, 79) };
            const lrhythms = phraseBars.map(() => rhythmPool[Math.floor(lr() * rhythmPool.length)]);
            if (name === 'synthLead' && lr() < .5) lrhythms[lrhythms.length - 1] = RHYTHMS.r7;
            // Tema dels vents de l'ska i de la guitarra solista: pregunta-resposta, seqüència i tema B.
            return develop(composePhrase(lr, lctx, phraseBars, lrhythms).notes, lr, lctx, lrhythms, (settings.style === 'ska' && name !== 'synthLead') || name === 'guitar3');
        };
        const saltOf = name => name.split('').reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
        Object.keys(layers).forEach(name => {
            const rev = layers[name], salt = saltOf(name);
            layerIndex[name] = (rev - 1) % 5;
            if (name === 'vocal') {
                const vr = seededRng((seed ^ salt) + Math.imul(rev, 2654435761) >>> 0);
                lines.vocal = composeVocal(vr, chords, bars, part.type, ctx.scalePcs, part.syllables, part.register || 0, part.stress, part.repeats, part.phraseBars === 4);
                return;
            }
            if (!['trumpet', 'trombone', 'synthLead', 'sax'].includes(name)) return;
            lines[name] = ownLine(name, rev, salt, name === 'trombone' ? 67 : 72);
        });
        // El baix té un riff propi per a cada alternativa; una única partitura
        // alimenta tant el motor de mostres com el sintetitzador de reserva.
        const bassPatterns = settings.style === 'urban' ? [
            [[0,'root',1.4,1.1],[1.75,'root',.65,.9],[3,'fifth',.8,1]],
            [[0,'root',1.8,1.1],[2.5,'octave',.55,.85],[3.25,'root',.65,1]],
            [[0,'root',.7,1.1],[1.5,'fifth',.7,1],[2.75,'root',1,1]],
            [[0,'root',1.1,1.1],[1.5,'third',.4,.85],[2,'fifth',.65,1],[3.5,'root',.4,1]],
            [[0,'root',.9,1.1],[1.25,'octave',.45,.9],[2.5,'fifth',.65,1],[3.5,'root',.4,1]]
        ] : settings.style === 'ska' ? [
            [[0,'root',.85,1.13],[1,'third',.8,1],[2,'fifth',.8,1.08],[3,'approach',.72,1.08]],
            [[0,'root',1.3,1.2],[1.5,'fifth',.8,.92],[2.5,'octave',1,1.04]],
            [[0,'root',.42,1.18],[.5,'octave',.42,.88],[1.5,'fifth',.43,1.04],[2,'root',.75,1.13],[3,'third',.85,1.02]],
            [[0,'root',.65,1.14],[.75,'third',.65,.95],[1.5,'fifth',.65,1.08],[2.25,'octave',.57,.98],[3,'approach',.7,1.1]],
            [[0,'root',.8,1.2],[1,'fifth',.7,.95],[2.5,'third',.65,1.03],[3.5,'approach',.37,1.16]]
        ] : [
            [[0,'root',.42,1.16],[.5,'root',.42,1],[1,'root',.42,1.09],[1.5,'root',.42,1],
             [2,'root',.42,1.13],[2.5,'fifth',.42,.96],[3,'root',.42,1.12],[3.5,'approach',.42,1.05]],
            [[0,'root',.9,1.2],[1,'octave',.75,1.04],[2,'root',.9,1.2],[3,'fifth',.7,1.06]],
            [[0,'root',.4,1.17],[.5,'root',.18,.83],[.75,'fifth',.19,.92],[1.5,'root',.45,1.1],
             [2,'root',.4,1.15],[2.5,'root',.18,.86],[2.75,'octave',.2,.98],[3.5,'approach',.35,1.04]],
            [[0,'root',.42,1.19],[.5,'third',.42,.89],[1,'fifth',.42,1.04],[1.5,'octave',.42,.97],
             [2,'root',.42,1.14],[2.5,'fifth',.42,1.02],[3,'third',.42,.92],[3.5,'approach',.4,1.1]],
            [[0,'root',.65,1.19],[.75,'root',.48,.93],[1.5,'fifth',.42,1.01],
             [2,'root',.66,1.13],[2.75,'octave',.4,1.02],[3.25,'approach',.5,1.12]]
        ];
        // Ska: baix caminant de jazz (6a línia, una nota per temps que camina per l'escala i els acords cap a la fonamental
        // del compàs següent, tres maneres que s'alternen) i baix de rocksteady (7a: nota llarga a l'u, espai i una frase
        // curta al final del compàs).
        if (settings.style === 'ska') bassPatterns.push(
            'walk',
            [[0,'root',1.6,1.22],[2.5,'fifth',.4,.92],[3,'octave',.45,1.02],[3.5,'approach',.4,1.06]]);
        const WALKS = [[[0,'root',.85,1.15],[1,'third',.8,.98],[2,'fifth',.8,1.05],[3,'approach',.75,1.04]],
            [[0,'root',.85,1.15],[1,'step',.8,.96],[2,'third',.8,1.04],[3,'approach',.75,1.04]],
            [[0,'root',.85,1.15],[1,'fifth',.8,.98],[2,'sixth',.8,1.02],[3,'approach',.75,1.05]]];
        const scale = SCALES[mode].map(n => (tonic + n) % 12);
        const classic = settings.style === 'urban' ? bassPatterns[0] : settings.style === 'punk'
            ? [[0,'root',.42,1.1],[.5,'root',.42,.9],[1,'root',.42,1.05],[1.5,'root',.42,.9],
               [2,'root',.42,1.08],[2.5,'root',.42,.9],[3,'root',.42,1.08],[3.5,'root',.42,.9]]
            : [[0,'root',.8,1.1],[1,'third',.78,.98],[2,'fifth',.78,1.04],[3,'approach',.75,1.02]];
        const bassLine = [];
        for (let b = 0; b < bars; b++) {
            const chord = chords[b], next = (chords[b].half || chords[(b+1)%bars]).root;
            // Pedal: la fonamental és la tònica (a l'octava més propera a la de l'acord).
            const root = part.pedal ? chord.root - ((((chord.root - tonic) % 12) + 18) % 12 - 6) : chord.root;
            const tones = { root, third: nearestTone(root+4,chord.pcs,root,root+12),
                fifth: nearestTone(root+7,chord.pcs,root,root+12), octave: root+12,
                approach: next===root ? root+7 : next+(next>root ? -1 : 1),
                // (Baix caminant: el grau de l'escala de sobre la fonamental i la sexta.)
                step: nearestTone(root+2,scale,root+1,root+3), sixth: nearestTone(root+9,scale,root+8,root+10) };
            const pattern = part.type==='outro' && b===bars-1 && part.closing !== 'fade'
                ? [[0,'root',3.3,1.18]] : groove.bass>=0 ? (bassPatterns[groove.bass] === 'walk' ? WALKS[(b + (seed % 3)) % 3] : bassPatterns[groove.bass]) : classic;
            // (Acord partit: a la segona meitat del compàs, les notes de l'acord nou; i la nota d'aproximació, cap al
            // compàs següent.)
            const half = chord.half, halfRoot = half ? root + ((((half.root - root) % 12) + 18) % 12 - 6) : null;
            const halfTones = half ? { root: halfRoot, third: nearestTone(halfRoot+4,half.pcs,halfRoot,halfRoot+12), fifth: nearestTone(halfRoot+7,half.pcs,halfRoot,halfRoot+12),
                octave: halfRoot+12, approach: (() => { const n = chords[(b+1)%bars].root; return n===halfRoot ? halfRoot+7 : n+(n>halfRoot ? -1 : 1); })(),
                step: nearestTone(halfRoot+2,scale,halfRoot+1,halfRoot+3), sixth: nearestTone(halfRoot+9,scale,halfRoot+8,halfRoot+10) } : null;
            for (const [at,tone,length,strength] of pattern)
                bassLine.push([b,at,(halfTones && at >= 2 ? halfTones : tones)[tone],Math.min(length,(halfTones && at < 2 ? 2 : 4)-at),strength]);
            // Punk: quan canvia l'acord, l'última nota del compàs (tres de cada quatre vegades) és una
            // nota de pas cromàtica que porta a la fonamental del compàs següent.
            if (settings.style === 'punk' && !part.pedal && b < bars - 1 && next % 12 !== root % 12 && (seed + b * 7) % 4 !== 0) {
                const lastNote = bassLine.filter(n => n[0] === b).sort((x, y) => y[1] - x[1])[0];
                if (lastNote && lastNote[1] >= 3) { lastNote[2] = tones.approach; lastNote[3] = Math.min(lastNote[3], .5); }
            }
        }
        if (part.lineModes) {
            const skaArrangement = settings.style === 'ska' ? settings.skaArrangement : undefined;
            // (La llavor del riff: la desada a la cançó —riffSeed— o, a les cançons antigues, la de la cançó.)
            const riff = composeRiff((settings.riffSeed ?? settings.seed) >>> 0, settings.style === 'punk', settings.subgenre, skaArrangement);
            const hook = () => realizeRiff(riff, chords, bars, ctx.scalePcs, 0, bars * 4, null, true, tonic);
            const spacing = riff.motif ? 1 + (settings.seed >>> 8) % 3 : 0;
            // (Els instruments de la base —orgue, piano, baix— no tenen capa: també poden portar una línia.)
            const plays = name => name in layers || instruments.includes(name);
            const modes = Object.entries(part.lineModes).filter(([name]) => plays(name));
            // (Al punk, la guitarra solista i els vents mantenen la manera de sempre: només s'ajusta el registre a l'ska.)
            const fit = (name, line) => LINE_RANGES[name] && (settings.style === 'ska' || ['organ', 'piano', 'bass'].includes(name)) ? fitRange(line, LINE_RANGES[name]) : line;
            // Tema de la cançó: el mateix per a totes les seccions iguals (depèn de la cançó i dels acords), amb variacions quan torna.
            let theme = null;
            const themeLine = () => theme ??= riff.motif && part.type === 'chorus' ? hook() : varyTheme(ownLine('theme', 1, saltOf('theme'), 72), part.themeVariant || 0, chords, ctx.scalePcs, bars);
            // Primer, les melodies (tema i solos); després el riff, i al final les respostes i els contrapunts, que
            // s'hi han d'encaixar.
            // (A l'ska, el tema i els solos respiren al final de cada frase.)
            const phrase = line => settings.style === 'ska' ? breatheLine(line, spacing) : line;
            for (const [name, how] of modes) {
                if (how === 'lead') lines[name] = fit(name, phrase(ownLine(name, layers[name] || 1, saltOf(name), 72)));
                if (how === 'theme') lines[name] = fit(name, riff.motif && part.type === 'chorus' ? themeLine() : phrase(themeLine()));
            }
            const themeWinds = ['trumpet', 'sax', 'trombone'].filter(name => part.lineModes[name] === 'theme' && plays(name));
            if (themeWinds.length >= 2 && part.texture !== 'unison') {
                // Harmonitzada: la veu de dalt fa el tema i les altres es reparteixen l'acord per sota.
                const [top, ...rest] = themeWinds, [second, third] = voiceSection(lines[top], chords, ctx.scalePcs);
                rest.forEach((name, i) => { lines[name] = fit(name, i === 0 ? second : third); });
            }
            const leader = name => { for (const how of ['theme', 'lead']) for (const [other, mode] of modes) if (other !== name && mode === how && lines[other]) return lines[other]; return null; };
            for (const [name, how] of modes) {
                if (how === 'lead' || how === 'theme') continue;
                if (how === 'counter') { lines[name] = counterLine(leader(name) || themeLine(), chords, bars, LINE_RANGES[name]); continue; }
                if (how === 'riff-tail') {
                    // El trombó només recull el final de la primera frase del baix.
                    const tail = hook().filter(([b]) => b < 2).slice(-3);
                    lines[name] = fit(name, tail.map(([b, t, p, d], i) => {
                        const chord = chords[b + 2];
                        const pitch = chord && i === tail.length - 1 ? nearestTone(p, (t >= 2 ? chord.half || chord : chord).pcs, 64, 81) : p;
                        return [b + 2, t, pitch, d];
                    }).filter(([b]) => b < bars));
                    continue;
                }
                const voiceLine = lines.vocal || leader(name);
                // Hardcore: el riff es mou per semitons (riff cromàtic).
                const riffScale = settings.subgenre === 'hardcore' ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : ctx.scalePcs;
                const line = how === 'riff'
                    ? realizeRiff(riff, chords, bars, riffScale, 0, bars * 4, null, settings.style === 'ska', tonic)
                    : answerLine(riff, chords, bars, ctx.scalePcs, voiceLine, (layers[name] || 1) - 1, riff.motif && !lines.vocal);
                // Trombó/segona veu: el riff harmonitzat una tercera per sota.
                // També a les respostes: amb la trompeta, el trombó fa la segona veu i no l'uníson.
                lines[name] = name === 'trombone' && ((!riff.motif && how === 'riff') || how === 'answer') ? harmonize(line, chords, ctx.scalePcs)
                    : riff.motif || ['organ', 'piano', 'bass'].includes(name) || (name === 'guitar3' && settings.style === 'ska') ? fit(name, line) : line;
            }
            // Baix melòdic: la seva línia substitueix el patró del baix (sempre dins del registre del baix).
            if (Array.isArray(lines.bass)) {
                const bassNotes = lines.bass.map(([b, t, p, d]) => [b, t, p, Math.min(d, 4 - t), t % 1 === 0 ? 1.1 : 1]);
                if (riff.motif && part.type === 'verse' && part.lineModes.bass === 'riff') {
                    bassLine.splice(0, bassLine.length, ...bassNotes.filter(n => n[0] < 2), ...bassLine.filter(n => n[0] >= 2));
                } else bassLine.splice(0, bassLine.length, ...bassNotes);
            }
            // Secció de vents a tres veus: quan la trompeta fa el riff o la resposta i el saxo o el trombó
            // la toquen amb ella, no van en terceres paral·leles sinó repartint-se l'acord (veus tancades):
            // trompeta a dalt, saxo la nota de l'acord de sota i trombó la següent.
            const sectionMode = name => ['riff', 'answer'].includes(part.lineModes[name]) && Array.isArray(lines[name]);
            if (sectionMode('trumpet') && (sectionMode('sax') || sectionMode('trombone'))) {
                const [second, third] = voiceSection(lines.trumpet, chords, ctx.scalePcs);
                if (sectionMode('sax')) lines.sax = second;
                if (sectionMode('trombone')) lines.trombone = sectionMode('sax') ? third : second;
            }
        }
        const drumOptions = {};
        if ((part.cymbals ?? settings.cymbals) && (part.cymbals ?? settings.cymbals) !== 'all') drumOptions.cymbals = part.cymbals ?? settings.cymbals;
        if (settings.drumTune) drumOptions.drumTune = settings.drumTune;
        if (settings.humanize !== undefined) drumOptions.humanize = settings.humanize;
        // La resta de la banda calla durant el compte d'entrada i després del cop de l'aturada.
        if (part.countIn) drumOptions.countIn = true;
        if (part.ending === 'stop' && bars > 1) drumOptions.stopAt = ((bars - 1) * 4 + .75) * 60 / tempo;
        // Silenci al mig de la cançó: després del cop (o des del principi de l'últim compàs) no sona res.
        if (part.ending === 'break') drumOptions.stopAt = ((bars - 1) * 4 + .25) * 60 / tempo;
        if (part.ending === 'silence') drumOptions.stopAt = Math.max(.02, (bars - 1) * 4 * 60 / tempo);
        // Tall en sec: la banda dona l'últim cop curt i calla.
        if (part.type === 'outro' && part.closing === 'cold') drumOptions.stopAt = ((bars - 1) * 4 + .5) * 60 / tempo;
        if (part.type === 'outro' && part.closing && part.closing !== 'hit') drumOptions.closing = part.closing;
        // Entrades i sortides per capes: cada instrument sona només a partir del seu compàs d'entrada i fins al de sortida.
        const audibleRanges = JSON.parse(JSON.stringify(ranges));
        for (const name of new Set([...Object.keys(part.entrance || {}), ...Object.keys(part.exit || {})])) {
            const from = part.entrance?.[name] ?? 0, to = part.exit?.[name] ?? bars;
            audibleRanges[name] = (audibleRanges[name] || [[0, bars]]).map(([a, b]) => [Math.max(a, from), Math.min(b, to)]).filter(([a, b]) => a < b);
        }
        if ((part.timbres?.drums ?? settings.timbres?.drums) === 'batucada') {
            drumOptions.batucadaLine = composeBatucada(settings, part, bars, energy, drumOptions.stopAt ?? Infinity, 60 / tempo);
            // Balanç del ritme de la secció (micro-temps de les semicorxeres).
            const sectionStyle = BATUCADA_FEEL[batucadaRhythmOf(part.batucadaPattern ?? batucadaRows(settings), settings.batucadaRhythm)];
            drumOptions.batucadaFeel = sectionStyle.feel.slice();
            // La sala, la separació i la compressió són les de la cançó (com el so de les peces).
            const batucadaStyle = BATUCADA_FEEL[settings.batucadaRhythm] || sectionStyle;
            // Sala i separació dels músics pròpies del ritme (el Percudium sona com un mur de so, amb més sala).
            if (batucadaStyle.room) drumOptions.batucadaRoom = batucadaStyle.room;
            if (batucadaStyle.spread) drumOptions.batucadaSpread = batucadaStyle.spread;
        }
        const drumLine = composeDrumLine(settings.style, groove.drums, part.type, bars, energy, { next: part.next, fill: part.fill, ending: part.ending, countIn: part.countIn, closing: part.type === 'outro' ? part.closing : undefined, offbeat: part.offbeat });
        // Gest de canvi de secció: només a l'ska, cap a una altra secció (no al final ni amb aturades, talls o baix sol).
        const push = part.push && settings.style === 'ska' && bars >= 2 && part.next && part.next !== 'end' && part.type !== 'outro'
            && !['break', 'stop', 'silence'].includes(part.ending) && !part.hits && !part.bassBreak && !part.pickup ? part.push : null;
        if (push) sectionPush(push, bassLine, drumLine, chords, bars, part.nextRoot);
        return { ...drumOptions, ...(push ? { push } : {}), style: settings.style, type: part.type, seed, tonic, mode, bars, energy, beat: 60 / tempo, swing: settings.swing || 0,
            seconds: bars * 4 * 60 / tempo, chords, melody, bassLine, instruments: instruments.slice(), variation, groove, lines, layers: layerIndex,
            ranges: audibleRanges, guitarTakes: guitarTakes.map(take => ({ ...take })),
            guitarBase: part.guitarBase !== false,
            drumLine,
            ...(settings.style === 'ska' && !drumOptions.batucadaLine && Number.isFinite(settings.saturation)
                && settings.saturation > 0 && settings.saturation <= 1.25
                ? { saturation: { seed: settings.seed, amount: settings.saturation } } : {}),
            ...(settings.style === 'ska' && !drumOptions.batucadaLine && settings.bandProfile ? { bandProfile: settings.bandProfile } : {}),
            ...(settings.style === 'ska' && settings.skaArrangement === 1 ? { skaArrangement: 1 } : {}),
            timbres: { ...(settings.timbres || {}), ...(part.timbres || {}) },
            mix: addVolumes({ ...(settings.mix || {}), ...(part.mix || {}) }, settings.volumes, part.volumes),
            baseVolume: { ...baseVolume },
            fx: { ...(settings.fx || {}), ...(part.fx || {}) },
            colors: { ...(part.colors || {}) },
            feel: { ...(part.feel || {}) },
            lineModes: { ...(part.lineModes || {}) },
            ...(part.hits ? { hits: true } : {}), ...(part.shout ? { shout: true } : {}), ...(part.pickup ? { pickup: true } : {}),
            ...(part.bassSolo ? { bassSolo: Math.min(part.bassSolo, bars) } : {}), ...(part.bassBreak ? { bassBreak: true } : {}),
            // Punk: a l'estrofa, les rítmiques toquen apagades amb el palmell (excepte post-punk, garage i horror punk).
            ...(settings.style === 'punk' && part.type === 'verse' && SUBGENRES[settings.subgenre]?.style === 'punk' && !['postpunk', 'garage', 'horrorpunk'].includes(settings.subgenre) ? { palmMute: true } : {}),
            ...(part.stopTime ? { stopTime: Math.min(part.stopTime, bars) } : {}) };
    }
    function songPartScore(syn, spec) {
        const beat = spec.beat, bar = beat * 4, intensity = 0.35 + spec.energy / 155;
        const has = name => spec.instruments.includes(name), punk = spec.style === 'punk';
        const variation = Number.isInteger(spec.variation) && spec.variation >= 0 && spec.variation <= 4 ? spec.variation : -1;
        const guitar = punk
            ? { decay: 0.28, partials: [1, 0.8, 0.6, 0.42, 0.32, 0.2], damp: 0.3, gain: 0.065, attack: 0.002 }
            : { decay: 0.14, partials: [1, 0.6, 0.25], damp: 1.5, gain: 0.09, attack: 0.003 };
        spec.chords.forEach((chord, b) => {
            const t0 = b * bar, ending = spec.type === 'outro' && b === spec.bars - 1;
            const soft = spec.type === 'intro' || spec.type === 'bridge';
            if (has('synthPad')) chord.notes.forEach(n => syn.pad(t0, n, bar * .95, .018 * intensity, .35));
            if (has('organ')) (ending ? [0] : [.5, 1.5, 2.5, 3.5]).forEach(t => chord.notes.forEach(n => syn.pad(t0 + t * beat, n + 12, beat * .4, .02 * intensity, .01)));
            if (has('piano')) (ending ? [0] : [.5, 1.5, 2.5, 3.5]).forEach(t => chord.notes.forEach(n => syn.pad(t0 + t * beat, n + 24, beat * .25, .03 * intensity, .005)));
            const guitarPatterns = punk
                ? [[0,.5,1,1.5,2,2.5,3,3.5],[0,1,1.5,2,3,3.5],
                   [0,.5,1.5,2,2.5,3.5],[0,.5,1,1.5,2.5,3],[0,1,2,2.5,3,3.5]]
                : [[.5,1.5,2.5,3.5],[.5,1.5,2.5,3.5,3.75],
                   [.5,1.5,3.5],[.5,1.75,2.5,3.5],[.5,1.5,2.75,3.5]];
            const stabs = ending ? [0] : guitarPatterns[spec.groove?.guitar ?? Math.max(0,variation)];
            const voicing = punk ? [chord.root + 12, chord.root + 19, chord.root + 24] : chord.notes;
            if (has('guitar')) stabs.forEach((t, hit) => voicing.forEach((n, k) => {
                syn.pluck(t0 + t * beat + k * 0.004, n, intensity * (punk && hit % 2 ? 0.5 : 0.75), guitar);
            }));
            if (has('vocal') && b === 0) (spec.lines?.vocal || spec.melody).forEach(([nb, t, n, d]) =>
                syn.brass(nb * bar + t * beat, n, Math.max(.06, d * beat - .03), intensity * .5, 'trumpet'));
            if (has('guitar2')) (ending ? [0] : [.5, 1.5, 2.5, 3.5]).forEach(t => voicing.forEach((n, k) =>
                syn.pluck(t0 + t * beat + .01 + k * .004, n + 12, intensity * .45, guitar)));
            if (has('guitar3')) (ending ? [0] : [0, .5, 1, 1.5, 2, 2.5, 3, 3.5]).forEach((t, k) =>
                syn.pluck(t0 + t * beat, chord.notes[k % chord.notes.length] + 12, intensity * .5, { ...guitar, decay: .3 }));
            if (has('bass') && !Array.isArray(spec.bassLine)) {
                const hits = ending ? [0] : punk ? [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] : [0, 1, 2, 3];
                hits.forEach((t, k) => syn.bass(t0 + t * beat,
                    punk ? chord.root : k === 3 ? chord.root + 7 : k === 1 ? bassOf(chord.pcs[1]) : chord.root,
                    intensity * (k % 2 ? 0.65 : 0.85), ending ? 0.8 : 0.21));
            }
            // Acord final dels dos metalls, només si estan activats.
            if (ending) {
                if (has('trumpet')) syn.brass(t0, chord.notes.at(-1) + 12, bar * 0.7, intensity * 0.7, 'trumpet');
                if (has('trombone')) syn.brass(t0, chord.root + 24, bar * 0.7, intensity * 0.65, 'trombone');
            }
        });
        for (const [b, t, note, force] of spec.drumLine || []) {
            const at = (b * 4 + t) * beat, level = intensity * force / 108;
            for (const electronic of [false, true]) {
                if (!has(electronic ? 'electronicDrums' : 'drums')) continue;
                if (note === 36) electronic ? syn.kick(at, level * .8, 42) : syn.kick(at, level * (punk ? .85 : .65));
                else if (note === 38 || note === 37) {
                    syn.brush(at, level * (note === 37 ? .35 : punk ? .95 : .65), punk ? .11 : electronic ? .08 : .07, false);
                    if (punk && note === 38) syn.block(at, level * .24, 180, .05, .3);
                } else if (note === 42 || note === 46 || note === 51) syn.brush(at, level * .26, note === 42 ? .018 : .05, true);
                else if (note === 49) syn.brush(at, level * .3, .22, true);
                else syn.block(at, level * .3, note === 48 ? 165 : note === 45 ? 130 : 105, .09, .15);
            }
        }
        if ((has('bass') || has('synthBass')) && Array.isArray(spec.bassLine)) {
            for (const [b,t,pitch,length,strength] of spec.bassLine) {
                if (has('bass')) syn.bass((b*4+t)*beat, pitch, intensity*strength*1.13, length*beat);
                if (has('synthBass')) syn.bass((b*4+t)*beat, Math.max(24,pitch-12), intensity*strength, length*beat);
            }
        }
        spec.melody.forEach(([b, t, n, d]) => {
            if (spec.type === 'outro' && b === spec.bars - 1) return;
            // Els metalls entren al final de la intro, com a presentació del motiu.
            if (spec.type === 'intro' && b < 2) return;
            const start = b * bar + t * beat, duration = Math.max(0.06, d * beat - 0.05);
            const level = intensity * (spec.type === 'verse' ? 0.42 : 0.72);
            if (has('synthLead')) syn.pluck(start, n, level, { decay: duration, partials: [1,.5,.3,.2], damp: .4, gain: .07, attack: .008 });
            if (has('trumpet')) syn.brass(start, n, duration, level, 'trumpet');
            if (has('sax')) syn.brass(start, n - 12, duration, level * .75, 'trombone');
            const chord = spec.chords[b];
            const harmony = nearestTone(n - 12, chord.pcs, 45, 67);
            if (has('trombone')) syn.brass(start, harmony, duration * 0.92, level * 0.8, 'trombone');
        });
        return TARGET_RMS;
    }
    function songPartSamples(spec, sampleRate = 22050, opts = {}) {
        // Els instruments originals treballen circularment. Un marge final
        // evita que les cues de l’últim compàs reapareguin al començament.
        const seconds = Math.ceil(spec.seconds + 4);
        return renderAsync(syn => songPartScore(syn, spec), seconds, sampleRate, seededRng(spec.seed), opts).then(raw => {
            const data = raw.slice(0, Math.round(spec.seconds * sampleRate));
            const level = 0.5 + spec.energy / 200;
            for (let i = 0; i < data.length; i++) data[i] *= level;
            const fade = Math.min(data.length, Math.round((spec.type === 'outro' ? 0.7 : 0.012) * sampleRate));
            for (let i = 0; i < fade; i++) data[data.length - 1 - i] *= i / fade;
            for (let i = 0; i < Math.min(110, data.length); i++) data[i] *= i / 110;
            return data;
        });
    }

    return { normalize, setAllowed, isAllowed, othersPlaying, canPlay, samples, samplesAsync, createPlayer, pickMelody, melodyId, melodyInfo,
        SECTION_PUSHES, BATUCADA, BATUCADA_RHYTHMS, BATUCADA_WHISTLE, batucadaRowOf, validBatucadaOpening, OPENING_ROLL, validLineMode, LINE_MODE_INSTRUMENTS, BATUCADA_MOTIFS, BATUCADA_ENDINGS, validBatucadaMotif, BATUCADA_TUTTI, SOLO_VOCAB, BATUCADA_BAND, BATUCADA_DIALOG, BATUCADA_FEEL, SURDO3_MODES, SURDO_MUTED, AGOGO_LOW, CUICA_VARIANTS, CUICA_CHAINS, validBatucadaPattern, validBatucadaFx, generateBatucadaPattern, SONG_PARTS, SONG_STYLES, SONG_INSTRUMENTS, SONG_GROOVES, MIX_LIMITS, VOLUME_LIMITS, GUITAR_FX, SUBGENRES, paletteFor, CORPUS_HARMONY, chordFromSymbol, composeRiff, analyzeLyrics, lyricWords, englishWord, catalanWord: wordStress, composeSongPart, SECTION_ENDINGS, SONG_CLOSINGS, COLOR_FX, COLOR_INSTRUMENTS, songPartSamples,
        MELODIES, LEVEL, DUCK, TARGET_RMS, THEME_SECONDS, MELODY_SECONDS,
        // Tornades de la lliga (pantalla entre partides).
        JINGLES, JINGLE_SECONDS, JINGLE_LEVEL, jingleId, jingleInfo, pickJingle, jingleSamples, jingleSamplesAsync, createJinglePlayer,
        composeJingle, jingleFingerprint, jingleTitle, _jingleStyles: STYLES, _scales: SCALES, _leadNames: LEAD_NAMES,
        // Música composta a la TV i registre de les peces compostes.
        composedMelodyId, parseComposedId, composedLoopSpec, composeMelodyId,
        REGISTRY_KEY, registryList, registerComposition, toggleFavourite, registryKey, registrySpec,
        REGISTRY_LATEST, registryGroups, exportSamples, encodeMp3, mp3FileName,
        // Partitures, per als tests.
        _scores: { theme: THEME, oriental: ORIENTAL, bossa: BOSSA, vals: VALS, capvespre: CAPVESPRE,
            havanera: HAVANERA, celta: CELTA, nocturn: NOCTURN, marimba: MARIMBA, lofi: LOFI } };
});

