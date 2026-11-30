# Piano Ska

Motor quartet, melodia primer. Tres materials de quatre compassos es seleccionen entre 380 candidats cadascun, amb gramàtica de contorn i ritme, pregunta/resposta i cerca harmònica per programació dinàmica. El piano fa acords, introduccions i respostes; el baix té una línia pròpia; la bateria prové del motor rítmic natiu. Saw Lead: banc 0 programa 81. Piano: 2:0; baix: 2:33; bateria: 0:69. Les quatre pistes es desen com a partitura explícita version 2 (pianoSkaVersion 3) i es renderitzen sense regenerar l'arranjament. Les partitures antigues de versió 1 continuen compatibles.

La ràdio i el taller utilitzen el mateix motor; la forma s'amplia per aproximar-se a la durada sol·licitada, i les empremtes de motius poden arribar a la memòria de cançons recents. Els cinc prototips originals utilitzaven formes explícites i memòria acumulada; es poden reproduir amb composeQuartet(engine, options, history). No hi ha veu humana ni un model de preferència dels oients, i encara no hi ha una puntuació artística global. No inclou cap material de Madness.

La mescla de l’experiment 23 reforça el piano vertical enregistrat amb +9 dB, ajusta el sintetitzador +1,1 dB i abaixa el baix 2 dB. Els ajustos s’apliquen al quartet a la ràdio i al taller, també quan es reprodueixen partitures del quartet desades anteriorment. Els controls de mescla de cada instrument s’afegeixen a aquests nivells de partida.

La vorera de l'ombra: seed 88371, Sol major, 140 BPM, comp 0, bass 0, forma I A B A C B O. El timbre del carrer: 55321, Do major, 152 BPM, comp 3, bass 1, I A A2 B X A B O. Diumenge de vent: 65481, Fa major, 132 BPM, comp 5, bass 2, I A B X C A B O. Un taxi a mitjanit: 97831, La menor, 144 BPM, comp 4, bass 3, I B A C A B O. El ball dels balcons: 21983, Si bemoll major, 148 BPM, comp 11, bass 4, I A C B A2 B O. Acumular history amb Object.values(piece.theme).map(z=>({rh:z.rh,sig:z.sig})) després de cada peça.

## Motiu de piano i entrades del grup

El piano presenta un motiu original de dos compassos. La mà dreta marca la pulsació amb acords curts i l'esquerra hi intercala notes de treset. El motiu reapareix en els descansos de la veu i a l'inici de la tornada, on s'adapta als acords. La veu combina finals sencers, finals que cedeix al piano i finals que tots dos doblen.

La bateria obre i el piano entra al compàs següent. El baix entra un cop començada la primera frase cantada. El saxo, la trompeta i el trombó presenten un acord sostingut abans de les respostes ràpides i els possibles duets de quatre compassos.

## Veu: l'instrument de la referència fixa

Quan l'historial té la partitura JSON de la referència fixa («It Must Be Love»), la melodia de veu de Piano Ska fa servir el mateix banc i programa que la melodia d'aquella partitura (el canal `synthLead`, que a «It Must Be Love» és el Saw Lead 0:81; si no n'hi ha, el canal `vocal`, una pista anomenada veu/lead/melodia o, si no, el canal melòdic més agut i menys acordal). Se'n copia el so sencer: banc i programa, l'equalització i la reverberació pròpies de l'instrument de la referència, els controladors inicials del canal (volum, expressió, modulació, brillantor…), el volum de la mescla de la referència (la mescla de partida de Piano Ska per a la melodia, -4 dB i menys mitjos i aguts, es neutralitza; els ajustos de l'usuari s'hi mantenen) i fins a dues pistes que doblen la melodia a l'uníson o a l'octava. A la targeta de la referència hi ha un selector per triar a mà el canal que fa de veu. El timbre es desa a `localStorage` (`skagenerator.pianoSkaVoice`) i s'aplica en renderitzar, a la ràdio i al taller. Sense referència, la veu continua sent el Saw Lead (0:81). Esborrar la partitura de referència torna al Saw Lead.

