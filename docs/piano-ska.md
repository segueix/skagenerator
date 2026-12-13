# Piano Ska

## Piano Ska amb grup (versió 7)

La ràdio i el taller generen peces originals a 142–148 BPM si no es tria un tempo. Després d’un compàs de xarles, el piano de cua marca els temps amb acords curts. La mà esquerra anticipa els canvis en tresets. En la forma habitual el sintetitzador entra al compàs 7, el baix marca les fonamentals des del segon compàs i passa als tresets a l’onzè i els vents al 19. La tornada combina guitarra a contratemps, orgue Hammond i respostes dels vents.

El banc addicional `piano-ska.sf2` reuneix el piano de cua GeneralUser GS, Growlybass, Virtuosity Club, Hammond i guitarra de jazz. El banc principal aporta el saxo tenor, els metalls VSCO i el sintetitzador solista. La selecció de canal de la referència de l’historial continua disponible. No es distribueix la partitura de referència.

Les comparacions de melodia utilitzen el grup amb el mateix acompanyament a les tres variants. L’opció `pianoOnly: true` manté el piano sol (versió 6). L’opció explícita `pianoOnly: false` recupera l’arranjament anterior (versió 5). Les cançons desades conserven els seus instruments.

## Arranjaments anteriors

Motor quartet, melodia primer. Tres materials de quatre compassos es seleccionen entre 380 candidats cadascun, amb gramàtica de contorn i ritme, pregunta/resposta i cerca harmònica per programació dinàmica. El piano porta la melodia i fa els acords, les introduccions i les respostes; el baix té una línia pròpia; la bateria prové del motor rítmic natiu. Saw Lead: banc 0 programa 81. Piano: 2:0; baix: 2:33; bateria: 0:69. Les pistes es desen com a partitura explícita de versió 2 (pianoSkaVersion 4) i es renderitzen sense regenerar l'arranjament. Les partitures antigues de versió 1 continuen compatibles.

La ràdio i el taller utilitzen el mateix motor; la forma s'amplia per aproximar-se a la durada sol·licitada, i les empremtes de motius poden arribar a la memòria de cançons recents. Els cinc prototips originals utilitzaven formes explícites i memòria acumulada; es poden reproduir amb composeQuartet(engine, options, history). No hi ha veu humana ni un model de preferència dels oients, i encara no hi ha una puntuació artística global. No inclou cap material de Madness.

La mescla de l’experiment 23 reforça el piano vertical enregistrat amb +9 dB, ajusta el sintetitzador +1,1 dB i abaixa el baix 2 dB. Els ajustos s’apliquen al quartet a la ràdio i al taller, també quan es reprodueixen partitures del quartet desades anteriorment. Els controls de mescla de cada instrument s’afegeixen a aquests nivells de partida.

La vorera de l'ombra: seed 88371, Sol major, 140 BPM, comp 0, bass 0, forma I A B A C B O. El timbre del carrer: 55321, Do major, 152 BPM, comp 3, bass 1, I A A2 B X A B O. Diumenge de vent: 65481, Fa major, 132 BPM, comp 5, bass 2, I A B X C A B O. Un taxi a mitjanit: 97831, La menor, 144 BPM, comp 4, bass 3, I B A C A B O. El ball dels balcons: 21983, Si bemoll major, 148 BPM, comp 11, bass 4, I A C B A2 B O. Acumular history amb Object.values(piece.theme).map(z=>({rh:z.rh,sig:z.sig})) després de cada peça.

## Motiu de piano i entrades del grup

El piano presenta un motiu original, el desenvolupa a les estrofes i el recupera a la tornada. La mà dreta marca la pulsació amb acords curts i l'esquerra hi intercala notes de treset. Les frases poden acabar amb un canvi de registre o amb l'última nota doblada a l'octava.

La bateria obre i el piano entra al compàs següent. El baix entra un cop començada la primera frase principal. El saxo, la trompeta i el trombó sostenen acords. Les respostes ràpides i els passatges a dues veus també es toquen al piano.

Les proves de melodia presenten tres tornades de piano sobre la mateixa base i desades al navegador. Les respostes de preferència i de record orienten la tria de motius de les peces noves.

Les partitures anteriors que inclouen una pista de sintetitzador continuen admetent el timbre triat a la referència fixa de l'historial.
