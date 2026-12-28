# Registro delle modifiche

> *Read this in [English](CHANGELOG.md).*

Qui sono elencate tutte le modifiche rilevanti a Synapse Dojo (chiamato Synapse Gym fino alla 0.6.0), dalla più recente. Il formato segue [Keep a Changelog](https://keepachangelog.com/it-IT/1.0.0/).

I numeri di versione vengono da `package.json` e ogni data è il giorno del commit che ha impostato quella versione. Un commit fatto dopo un cambio di versione è elencato sotto la versione successiva, la prima a includerlo. Il codice breve tra parentesi è il commit Git.

## [0.67.1] - 2026-12-28

### Aggiunto

- **I dispositivi attivi ogni settimana**, contati in modo anonimo (`src/community.ts`): la prima apertura dell’app e, a parte, il primo allenamento della settimana, separando app e browser, nuovi e già usati in una settimana precedente; un numero al giorno per voce, senza identificativi, e niente se il conteggio è spento. Informativa aggiornata in 25 lingue e tabella in `scripts/duel-stats.mjs` (90f5242).

## [0.67.0] - 2026-12-28

### Modificato

- **La prima visita al Dojo del Sudoku fa giocare subito**: invece di chiedere il livello propone una griglia 9×9 facile con gli aiuti attivi, a un tocco; «Non ho mai giocato» e la prova di livello restano sotto. Il livello si sceglie sotto la prima griglia risolta, accanto al sudoku di oggi, e il campionato viene proposto dalla seconda griglia in poi; in 25 lingue (ce60bc9).

## [0.66.2] - 2026-12-28

### Aggiunto

- **Quanti tornano ad allenarsi**, contati in modo anonimo (`src/community.ts`): il primo giorno di un dispositivo e, una volta sola, il primo allenamento da 7 a 13 giorni dopo, separando app e browser; un numero al giorno per voce, senza identificativi, e niente se il conteggio è spento. Informativa aggiornata in 25 lingue e tabella in `scripts/duel-stats.mjs` (11113c7).

## [0.66.1] - 2026-12-28

### Aggiunto

- **Il motivo per cui un promemoria non si attiva**, contato in modo anonimo: i tocchi su «Attiva» nell'invito dopo un gioco e, se non riesce, se dipende dalla rete, dal server o dal browser; un numero al giorno per voce, come per le altre misure, e niente se il conteggio è spento. Informativa aggiornata in 25 lingue e una riga in più in `scripts/duel-stats.mjs` (7da02ec).

## [0.66.0] - 2026-12-28

### Aggiunto

- **«Schermo intero» su Android**: accanto alla luminosità, nelle Impostazioni e nel pannello «Aa» del sudoku, nasconde le barre e i tasti del telefono. La barra dei tasti ha un colore suo, che né i temi né la luminosità dell'app cambiano, e accanto a una pagina scurita abbagliava. È spento finché non lo si sceglie e torna attivo al primo tocco quando si riapre l'app, in 25 lingue (1770d6b).

### Modificato

- **Guida, README e documenti** aggiornati (1770d6b).

## [0.65.1] - 2026-12-27

### Aggiunto

- **Le pagine cambiate vengono segnalate a Bing** (`scripts/indexnow.mjs`): ogni pubblicazione confronta le pagine con quelle online e segnala ai motori di ricerca di IndexNow, Bing compreso, quelle aggiunte, cambiate o tolte. Crawler Hints di Cloudflare non lo fa per le pagine, che non passano dalla cache. Se la segnalazione non riesce il sito viene pubblicato comunque e gli indirizzi si inviano la volta dopo (16074ab).

## [0.65.0] - 2026-12-27

### Aggiunto

- **Una pagina iniziale per ogni lingua** (`scripts/build-seo-pages.mjs`, `index.html`): l'app è in `/` in inglese e in `/it/`, `/de/`, `/fr/`… nelle altre 24 lingue, ognuna con titolo, descrizione, anteprima dei link e testo senza JavaScript propri, collegata alle altre per i motori di ricerca ed elencata nella mappa del sito (87d8204).

### Modificato

- **Lingua della prima visita**: quella dell'indirizzo, o quella del browser in `/`; chi ha già giocato tiene quella salvata (87d8204).
- **Il testo di `/` per i motori di ricerca è in inglese**, non più in italiano, e il titolo messo dall'app è nella lingua in uso (87d8204).
- **Senza rete** la pagina iniziale di una lingua può sostituirne un'altra mai aperta (87d8204).
- **I link di invito e di trasferimento** partono sempre dalla radice (87d8204).

## [0.64.0] - 2026-12-27

### Modificato

- **Pagina di benvenuto nello stile della Home** (`src/screens/onboarding.ts`): chi non ha mai giocato trova per primo il Synapse Dojo del Sudoku, poi Allena la mente, la sfida del giorno, le sfide, il Neuro Score e la classifica, negli stessi riquadri e temi della Home; su quasi tutti i telefoni i due pulsanti principali stanno nella prima schermata (55fa066).
- **«Aa» nella pagina di benvenuto**: tema, luminosità e dimensione del testo si scelgono prima della prima partita (55fa066).
- **Motori di ricerca**: titolo, descrizione, anteprime dei link e dati strutturati del sito citano il Sudoku, e così le pagine «Tutti i giochi» in 25 lingue, la guida e il manifest (55fa066).

### Corretto

- **Nei risultati di ricerca il titolo era solo «Synapse Dojo»**: l'app, avviandosi, sostituiva quello della pagina; ora è «Synapse Dojo: Sudoku & Brain Training» (55fa066).

## [0.63.0] - 2026-12-27

### Aggiunto

- **Campionato del Sudoku** (`src/sudoku/league.ts`, `server/sudoku.ts`, `migrations/0023_sudoku_championship.sql`), al posto delle leghe per cintura: gruppi settimanali di 20 persone di ogni cintura, stagioni di quattro tappe di cui contano le tre migliori, classifica con i primi cinque e chi sta vicino, e un distintivo per ogni stagione (2081cf6).
- **Obiettivo settimanale**: chi arriva a 25 punti sale di divisione, e così i primi cinque con almeno 10; la pagina mostra quanto manca all'obiettivo e al posto sopra, e com'è andata la settimana scorsa (2081cf6).
- **Invito dopo una griglia**: chi non ha un'identità online vede quanto vale la griglia e può entrare subito (2081cf6).

### Modificato

- **Punti misurati sulla propria cintura**: 3 per una griglia della cintura, 5 per una più difficile, 1 per una più facile o 4×4, la metà con gli aiuti; 2 in più per la prima del giorno e per ogni sfida risolta; al massimo 20 al giorno. Contano anche le griglie della cintura bianca e gli esami (2081cf6).
- **Ogni stagione parte dal Bronzo** per tutti, la prima il 28 dicembre (2081cf6).
- **Informativa, documenti e prove** aggiornati, testi in 25 lingue; `npm run test:app -- 1/4` esegue una parte delle prove (2081cf6).

### Corretto

- **Una promozione si perdeva saltando una settimana**: durante la stagione ora resta (2081cf6).

## [0.62.0] - 2026-12-27

### Aggiunto

- **«Altre 2 ti aspettano»**: nella Home, sotto «Tutte le sfide», quante altre sfide aspettano oltre a quella in alto, per il Sudoku e per Allena la mente, in 25 lingue (bcec4ff).

## [0.61.0] - 2026-12-27

### Modificato

- **«Ti aspettano» nella Home**: le sfide in attesa stanno tutte in cima, al massimo una per il Sudoku e una per Allena la mente, ognuna nel suo colore; prima una era in alto e le altre nel riquadro «Sfide» (17750e5).
- **«Non ora»** è la ✕ della riga e porta la sfida successiva dello stesso tipo (17750e5).
- **Cestino di «Finisci la tua sfida»** nell'angolo della riga, con «Riprendi» a tutta larghezza (17750e5).
- **Guida e documenti** aggiornati, in 25 lingue (17750e5).

### Corretto

- **Sfide Sudoku nella Home**: la scheda non è più viola e non dice più «al tuo livello» per una cintura vicina (17750e5).

## [0.60.3] - 2026-12-27

### Corretto

- **Pulsanti del Sudoku**: le scritte come «Candidates» non si spezzano più a metà parola sui telefoni più comuni; ogni pulsante è largo quanto serve al suo nome. Nelle lingue con parole molto lunghe alcune possono ancora andare a capo (168b0bf).

## [0.60.2] - 2026-12-27

### Corretto

- **Tetto di 5 sfide aperte**: più richieste inviate nello stesso istante non possono più superarlo, né creando una sfida, né mettendo in bacheca una sfida nata da un link, né con il duello del giorno (718f5f6).

## [0.60.1] - 2026-12-27

### Modificato

- **Guida e README**: come sono fatte le pagine delle sfide e dove si lancia una sfida aperta, in 25 lingue (b890059).

### Corretto

- **Titoli delle sfide** in russo, ucraino, persiano e portoghese: «Tocca a te» e «Ti aspettano» si rivolgono alla persona allo stesso modo (b890059).

## [0.60.0] - 2026-12-27

### Modificato

- **Pagine delle sfide più semplici**: Sudoku e Allena la mente hanno la stessa struttura a tre riquadri (chi o che cosa ti aspetta, nuova sfida, le tue sfide), ognuna nel suo colore (50d8aff).
- **In cima ciò che ti aspetta**: rivincite, risultati da scoprire, posti in squadra, la griglia lasciata a metà e le sfide da accettare, ciascuno con il suo pulsante (50d8aff).
- **Sfida qualcuno** è il pulsante principale; amico, squadre, divano, duello del giorno e Arena sono subito sotto (50d8aff).
- **Tempi più brevi** negli elenchi di Allena la mente: i minuti compaiono solo quando mancano meno di 3 ore (50d8aff).
- **Pulsanti delle rivalità** più alti (50d8aff).

## [0.59.0] - 2026-12-27

### Modificato

- **Menù del Sudoku più semplice**: tre riquadri come nella Home (sudoku del giorno, la tua cintura, «Gioca ancora») al posto di otto voci uguali, in ambra; è lungo poco più della metà (c5ac015).
- **Sudoku delle Feste**: l'albero sta nel riquadro del sudoku del giorno, che prima compariva due volte (c5ac015).
- **Un solo pulsante pieno alla volta**: quello che hai lasciato a metà, poi il sudoku di oggi, poi il prossimo passo della cintura (c5ac015).
- **Cestino più grande** accanto a una griglia in corso, nel menù del Sudoku (c5ac015).

## [0.58.0] - 2026-12-27

### Aggiunto

- **Link non ancora aperto**: l'elenco delle sfide dice quando nessuno ha aperto il link, con «Manda il link» subito sotto; vale anche per le squadre e il Sudoku (c710a92).
- **In bacheca**: chi non sa a chi mandare il link può mettere la sfida in bacheca; il link resta valido e la prende chi arriva per primo. Per le sfide a un gioco e per il Sudoku (c710a92).
- **Conteggio anonimo** delle sfide con link messe in bacheca, in `scripts/duel-stats.mjs` (c710a92).

### Modificato

- **Sfida un amico**: la sfida con link si chiama così, per non confonderla con «Sfida qualcuno» della Home, che cerca un avversario del tuo livello (c710a92).
- **Sfide Sudoku**: dopo la partita il link è sempre visibile, da copiare a mano (c710a92).
- **Guida, informativa e documenti**: le novità sui link e la bacheca, in 25 lingue (c710a92, a2c38de).

## [0.57.1] - 2026-12-26

### Corretto

- **Sfide di Allena la mente**: nella Home si leggeva «Memoria · Attenzione», ora «9 abilità» (945d3cf).
- **Guida**: le sfide della Home sono divise tra Sudoku e «Allena la mente», e tra le Impostazioni c'è anche la luminosità, in 25 lingue (04aca36).

## [0.57.0] - 2026-12-26

### Modificato

- **Sfide separate**: il riquadro della Home ha due schede, Sudoku in arancione e Allena la mente in viola (prima «Altri giochi»), ognuna con chi ti aspetta, «Sfida qualcuno» e «Tutte le sfide» (d23dfe7).
- **«Tutte le sfide» senza mescolanze**: la pagina di Allena la mente non contiene più il Sudoku, e l'Arena è in quella del Sudoku (d23dfe7).
- **Quattro riquadri in Allena la mente**: Sfida del giorno, Neuro Score, Progressi e Classifica hanno un'icona e dicono a che punto sei (d23dfe7).

### Corretto

- **Testo delle sfide**: citava solo le sfide aperte; ora anche quelle con un link e sullo stesso telefono, in 25 lingue (d23dfe7).

## [0.56.0] - 2026-12-26

### Modificato

- **«Tutti i giochi» in evidenza nella Home**: i 40 giochi erano dietro la riga «Palestra», poco visibile; ora c'è un pulsante con alcune icone subito sotto l'Allenamento (5e5b490).
- **Un nome più chiaro**: la Palestra si chiama «Tutti i giochi» anche nella sua pagina, nella guida e nella presentazione iniziale, in 25 lingue (5e5b490).

## [0.55.1] - 2026-12-26

### Corretto

- **«Tutte le sfide» nella Home**: portava solo a quelle degli altri giochi; ora ce n'è una per tipo, arancione per il Sudoku e viola per gli altri giochi, ciascuna con il risultato da scoprire o la sfida da finire del proprio tipo (5bc7810).
- **Testi lunghi o molto grandi**: i due tipi di sfida vanno uno sotto l'altro quando affiancati non ci stanno (5bc7810).

## [0.55.0] - 2026-12-26

### Modificato

- **Home più semplice**: schede chiare con un solo pulsante forte, arancione per il Sudoku e viola per l'allenamento, righe al posto delle caselle e poche emoji; la pagina è più corta di circa un terzo (865cbc6).
- **Sfide nella Home**: un pulsante per il Sudoku e uno per gli altri giochi; le sfide in attesa, da finire o con il risultato da scoprire compaiono solo quando ci sono. Duello del giorno, Sfide Sudoku e Arena sono in «Tutte le sfide» (865cbc6).
- **Livello, XP e prossimo traguardo**: si vedono in Progressi; l'invito alla classifica è diventato una riga (865cbc6).

### Corretto

- **Impostazioni sempre raggiungibili**: con il testo molto grande su schermi stretti il pulsante non esce più dallo schermo (865cbc6).

## [0.54.0] - 2026-12-26

### Aggiunto

- **Luminosità**: un cursore nel pannello Aa del sudoku e nelle Impostazioni scurisce tutta l'app fino al 50%, con testi e pulsanti più marcati quando la luce è bassa; lo schermo del telefono non cambia (815ff30).

### Modificato

- **Prova del trasferimento**: un test controlla che ogni dato salvato arrivi sul nuovo dispositivo, tranne i promemoria, legati a quello vecchio (e31c172).

## [0.53.4] - 2026-12-26

### Modificato

- **Guida in 25 lingue**: cita la vibrazione, il testo molto grande, il promemoria come notifica e il pulsante Aa del sudoku, con tema, dimensione del testo e «Numeri grandi» (8f645a1).
- **README e basi scientifiche**: aggiornati promemoria, numero di griglie del sudoku (4.460), temi, elenco dei file e dimensioni dell'app (8f645a1).

### Corretto

- **Guida e informativa sulla classifica**: non dicono più che si aderisce solo dalle Impostazioni (8f645a1).
- **Guida sui dati inviati**: oltre alla data per contare chi si allena cita i conteggi anonimi delle parti dell'app usate, come già faceva l'informativa (8f645a1).
- **Durata dell'allenamento nella guida**: 10-15 minuti, come nel resto dell'app (8f645a1).

## [0.53.3] - 2026-12-26

### Modificato

- **Guida e testi delle sfide Sudoku**: dicono che le sfide aperte sono per chi ha una cintura vicina, non solo la stessa, e la guida indica il riquadro «Sfide» della Home (d29b970).
- **README e basi scientifiche**: descrivono il riquadro in due colonne e la regola di una cintura, due dopo 8 ore (d29b970).

## [0.53.2] - 2026-12-26

### Modificato

- **Sfide Sudoku aperte visibili a più persone**: dopo 8 ore di attesa compaiono fino a due cinture di distanza, come negli altri giochi; prima restavano entro una cintura fino alla scadenza (3a048e7).

## [0.53.1] - 2026-12-26

### Modificato

- **Riquadro «Sfide» in due colonne**: il Sudoku in arancione e gli altri giochi in viola, ognuno con la propria icona su ogni pulsante (ddae590).
- **Ingresso nel Synapse Dojo del Sudoku**: nella Home ha ora l'aspetto di un pulsante e non di un titolo (ddae590).
- **Classifica settimanale e prossimo traguardo**: stanno nel riquadro «Allena la mente», da cui dipendono (ddae590).

### Corretto

- **«Finisci la tua sfida» senza una sfida iniziata**: non compare più per una griglia solo guardata o scaduta; un cestino permette di rinunciare a quella in corso (ddae590).
- **Pulsante «Sudoku del giorno» nel tema scuro**: il testo è più leggibile (ddae590).

## [0.53.0] - 2026-12-26

### Aggiunto

- **Riquadro «Sfide» nella Home**: subito sotto il Synapse Dojo del Sudoku, con chi aspetta una risposta, due pulsanti per lanciare una sfida aperta (Sudoku o altri giochi), le sfide Sudoku, l'Arena, il duello del giorno e tutte le altre sfide (37f04c0).
- **Ingresso nell'Arena**: la pagina ha ora i pulsanti per partecipare alla classifica e per giocare una sfida Sudoku (37f04c0).

### Modificato

- **Home più corta**: le voci secondarie stanno due per riga e «Apri il Dojo» diventa una freccia nella scheda del Sudoku; l'invito alla classifica sta sotto le sfide (37f04c0).

### Corretto

- **Sfide Sudoku mai annunciate**: la scheda «ti aspetta» in cima alla Home mostrava solo quelle degli altri giochi, e i risultati delle sfide Sudoku da scoprire non erano segnalati (37f04c0).

## [0.52.4] - 2026-12-26

### Modificato

- **Il sudoku in cima alla guida**: il riquadro iniziale della guida ora cita anche il Synapse Dojo del Sudoku; un tocco apre la scheda che lo spiega (cbf49a7).

## [0.52.3] - 2026-12-26

### Corretto

- **Decifra il codice con il testo «Molto grande»**: la partita sta nello schermo senza rimpicciolire le scritte; se serve, i tentativi rimasti si riducono a un simbolo e un numero. Solo con 6 o 7 indizi molto lunghi può servire un breve scorrimento (774dd96).
- **Pulsante «Sblocca»**: la parola non viene più spezzata in due, e la scritta «Codice errato» non spinge più i tasti sotto il bordo dello schermo (774dd96).

## [0.52.2] - 2026-12-26

### Corretto

- **Decifra il codice senza scorrere**: sugli schermi bassi tentativi e «Sblocca» stanno accanto alle ruote, gli indizi sono più compatti e, se serve, il gioco toglie il suggerimento e il promemoria della regola. Con il testo «Molto grande» può servire ancora un breve scorrimento (c3884c4).
- **Pulsante per uscire**: in Decifra il codice il lucchetto non lo copre più quando il gioco è più alto dello schermo (c3884c4).

## [0.52.1] - 2026-12-26

### Corretto

- **Tangram su schermi bassi**: la sagoma si adatta all'altezza dello schermo e i pezzi stanno in quattro per riga, così restano tutti in vista mentre si trascinano (1bec174).
- **Decifra il codice**: su schermi bassi il lucchetto occupa meno spazio e si vedono entrambe le file degli appunti (1bec174).
- **Testo «Molto grande»**: in Scontro di colori, Sprint di parole, Nonogram, 2048, Movimenti incrociati, Doppia regola, Memoria di carte e Memoria delle storie parole lunghe e pulsanti non escono più dallo schermo; lo stesso nella Home, nella Palestra, nei Progressi e nella Guida (1bec174).
- **Schede della guida**: i nomi non sono più tagliati in tailandese, tamil e coreano (1bec174).

## [0.52.0] - 2026-12-26

### Aggiunto

- **Aspetto a scelta**: temi Automatico, Chiaro, Seppia, Scuro e Alto contrasto, testo normale, grande o molto grande, in tutta l'app. Si scelgono nelle Impostazioni o con il pulsante «Aa» dentro il sudoku, proposto una volta sola sopra la prima griglia; dove il browser lo comunica, il testo segue la dimensione scelta in Android (ed64805).
- **Vibrazione separata dai suoni**, con un interruttore suo; chi aveva spento i suoni la trova spenta (ed64805).
- **Lettori di schermo**: ogni casella del sudoku dice dove si trova, che cosa contiene e se è sbagliata, la cifra inserita viene annunciata, e nei giochi anche l'esito di ogni risposta (ed64805).
- **Conteggio anonimo** di chi apre Aspetto, cambia tema o dimensioni e torna a giocare con un aspetto scelto, mai quale; l'informativa lo spiega (ed64805).

### Modificato

- **Sudoku più leggibile**: cifre e candidati più grandi, tastierino su due righe con «Cancella» grande quanto un numero, linee della griglia più visibili, errori anche sottolineati (ed64805).
- **Tutti i giochi rivisti**: contrasti, scritte minuscole e pulsanti stretti; in Riflesso a scelta un segno accompagna il verde e il rosso (ed64805).

### Corretto

- **Numeri grandi** non deforma più le righe della griglia, non taglia i candidati e ingrandisce anche il tastierino (ed64805).

## [0.51.2] - 2026-12-26

### Modificato

- **Guida e documenti**: la guida in app, in 25 lingue, i README e le basi scientifiche spiegano come riprendere o eliminare un sudoku lasciato a metà, e cosa succede a esame, prova di collocamento e sudoku del giorno (a27828f).

## [0.51.1] - 2026-12-25

### Corretto

- **Sudoku del giorno rifatto**: dopo averlo eliminato o sostituito con un'altra griglia, il cronometro riparte dal tempo già speso invece che da zero, perché quel tempo vale per la classifica di oggi. Errori e aiuti ripartono da zero. La conferma avvisa del tempo che resta (ba23cd3).

## [0.51.0] - 2026-12-25

### Aggiunto

- **Eliminare il sudoku in corso**: un cestino nella Home e nel Synapse Dojo del Sudoku, e un pulsante sotto la griglia, eliminano la partita lasciata a metà dopo una conferma. Cintura, lezioni e griglie risolte restano. Un esame si interrompe per intero e riparte dalla prima griglia; la prova di collocamento finisce con le griglie già risolte (cab5956).

## [0.50.3] - 2026-12-25

### Aggiunto

- **Errori imprevisti delle API**: il server conserva per 30 giorni il testo dei propri errori 500, senza nulla su chi ha fatto la richiesta e al massimo 100 al giorno; si leggono con `scripts/api-errors.mjs` (fe19a7f).

## [0.50.2] - 2026-12-25

### Corretto

- **App Android ferma sul logo**: se all'avvio il browser non risponde entro 5 secondi, l'app riprova; se dopo altri 7 non risponde ancora, apre il sito in una scheda normale dello stesso browser, con gli stessi progressi. Serve il pacchetto Android con codice 8 (264d746).
- **Rete che non risponde**: una pagina già salvata per l'uso offline si apre dopo 4 secondi di attesa, invece di aspettare la rete senza limite (264d746).

## [0.50.1] - 2026-12-24

### Modificato

- **Conteggio anonimo**: nel Synapse Dojo del Sudoku comprende anche quanti iniziano una griglia dopo averne già iniziata una in un giorno precedente, senza dire quale giorno; informativa sulla privacy aggiornata (17cc443).

### Corretto

- **Cancella tutti i dati**: elimina anche i segni del conteggio anonimo del Sudoku salvati sul dispositivo (17cc443).

## [0.50.0] - 2026-12-23

### Aggiunto

- **Promemoria per tutti i giochi**: dopo una partita, dopo la sfida del giorno e a piano completato l'app propone un promemoria facoltativo per la sfida del giorno, all'ora scelta e a partire dal giorno dopo. L'invito compare al massimo una volta al giorno e non torna dopo due «No, grazie» o cinque giorni; nelle Impostazioni si sceglie tra sfida del giorno e sudoku (d4663a3).
- **Cosa c'è domani**: la frase sulla serie di domani compare anche dopo la prima partita del giorno, non solo a piano completato (d4663a3).

### Modificato

- **Conteggio anonimo**: comprende gli inviti al promemoria mostrati, accettati e rifiutati e le aperture dal promemoria della sfida del giorno; informativa sulla privacy aggiornata (d4663a3).

### Corretto

- **Promemoria**: scegliendo un'ora appena passata arrivava dopo pochi minuti; ora arriva il giorno dopo (d4663a3).

## [0.49.0] - 2026-12-22

### Aggiunto

- **Synapse Dojo del Sudoku**: schemi 9×9 raddoppiati, da 2.230 a 4.460, per tutte le cinture dalla gialla in su e per le varianti Diagonale e Killer; ognuno ha una sola soluzione e nessuno è un altro rimescolato (1059365).

### Modificato

- **Schemi mai ripetuti finché ce ne sono di nuovi**: l'app ricorda tutti gli schemi proposti sul dispositivo, compresi quelli del giorno e delle sfide, e non più gli ultimi 120; nel gioco libero uno torna solo dopo tutti gli altri adatti. L'elenco segue il salvataggio su un altro dispositivo (1059365).
- **Sudoku del giorno**: dal 7 gennaio 2027 usa anche gli schemi nuovi, in un ordine che non ne ripete nessuno per almeno 144 giorni (1059365).
- **Sfide sullo stesso telefono**: usano tutti gli schemi (1059365).
- **Sfide online**: quelle create dal 7 gennaio 2027 usano tutti i 3.740 schemi classici; quelle precedenti, e le partite già giocate che fanno da avversario, restano sulle griglie di prima (1de9a55).

## [0.48.11] - 2026-12-22

### Corretto

- **Uso offline**: i file delle versioni precedenti non restano più sul dispositivo a ogni aggiornamento; i link dei duelli, privati, non vengono conservati (c829084).
- **Synapse Dojo del Sudoku**: ogni griglia giocata liberava la memoria solo alla pressione di un tasto, quindi quasi mai sui telefoni (c829084).
- **Cancellazione dei dati**: spariscono subito anche le rivincite in attesa inviate a chi si cancella, con il suo nickname (bb0274d).
- **Pulizia notturna**: se una parte fallisce, l'altra viene eseguita lo stesso (bb0274d).
- **Promemoria del Sudoku**: un servizio di notifiche che non risponde viene lasciato dopo 10 secondi e non blocca gli altri invii (bb0274d).

### Modificato

- **Apertura dell'app**: i file già salvati si leggono dal dispositivo, senza riscriverli ogni volta (c829084).
- **Progressi**: il record di serie si calcola molto più in fretta per chi si allena da anni (c829084).

### Rimosso

- Funzioni, stili e 19 testi per lingua che l'app non usava più (59f6c09).

## [0.48.10] - 2026-12-22

### Corretto

- **Guida**: la risposta su dove sono salvati i dati elenca tutti i casi in cui escono dal dispositivo, compresi il sudoku online e i promemoria, in tutte le 25 lingue (fc18f50).
- **Informativa sulla privacy**: l'indirizzo dei promemoria si cancella dopo un anno senza modifiche né promemoria inviati, come fa il server dalla 0.46.1 (fc18f50).
- **README e basi scientifiche**: conteggio anonimo a 24 ore, peso dell'app, Sudoku delle Feste, limiti giornalieri, sudoku online, promemoria e comandi dei test (c4ef0a4).

## [0.48.9] - 2026-12-22

### Sicurezza

- **Classifica**: si salvano solo gli esercizi del gioco e i valori cambiati, con un limite giornaliero per profilo, così nessuno può esaurire le scritture giornaliere del database; oltre il limite l'app tiene i risultati e li invia più tardi (93b8df8).
- **Gruppi e nickname**: al massimo 30 modifiche al giorno per profilo; uscire da un gruppo o rimuovere un membro è sempre possibile (93b8df8).
- **Synapse Dojo del Sudoku**: tetti giornalieri più bassi per i conteggi anonimi (93b8df8).

## [0.48.8] - 2026-12-22

### Sicurezza

- **Promemoria del Sudoku**: i salvataggi sono limitati a 20 all'ora e 60 al giorno per rete, e a 2.000 al giorno in tutto, così una richiesta ripetuta non può esaurire le scritture giornaliere del database; disattivarli funziona sempre. L'informativa lo dice in ogni lingua (bc78dee).

## [0.48.7] - 2026-12-22

### Corretto

- **Tangram**: su schermi bassi il nome della figura, a fine schema, si vede per intero (3631d3c).

## [0.48.6] - 2026-12-22

### Corretto

- **Sfide a squadre**: la sfida si chiude, e si conta una volta sola, anche se gli ultimi due giocatori finiscono insieme (dab7975).
- **Sudoku**: dopo aver importato i progressi, le cinture arrivano all'albo anche se il dispositivo mantiene la propria identità (461fb85).
- **Schermi stretti**: scritte e pulsanti restano nello schermo in tutte le lingue in Interferenza Multipla (MSIT), Scontro di colori, Sprint di Parole, Coppie, Banco del mercato, Memoria di carte (b9c18be).

## [0.48.5] - 2026-12-22

### Corretto

- **Dual-Task Bilaterale**: su schermi stretti i due pannelli restano sempre nello schermo, anche a tempo scaduto e nelle lingue con parole lunghe (83c92da).
- **Il messaggio di risposta sbagliata**, dopo essere sparito, non allarga più la pagina per un attimo (559f478).

## [0.48.4] - 2026-12-22

### Corretto

- **Sfide Sudoku**: una sfida già ricevuta dal server, scaduta o cancellata non resta più da finire (32756a1); «Salta» mostra le griglie complete nella rivelazione (d322124).
- **Classifica**: chi entra da ospite tiene i suoi duelli, le rivalità e il soprannome (5918081, 7e86584); i miglioramenti rimasti in attesa dal giorno prima vengono salvati (f5d6ec3) e non parte più un invio vuoto a settimana cambiata (ada3e2d).
- **Duelli**: uno creato mentre l'elenco si aggiorna resta in lista (20b03d9); un risultato inviato due volte insieme conta una volta nei conteggi anonimi (ceb8942).
- **Cinture**: una nuova identità le invia di nuovo all'albo (45217fa).
- **Gruppi**: due ingressi contemporanei non danno più errore (9dbbc46).
- **Promemoria**: l'ora scelta resta la stessa al cambio dell'ora legale e in viaggio (e8508c7, 9968421); un errore del server non è più mostrato come assenza di rete (acb1841).
- **Synapse Dojo del Sudoku**: «Un'altra griglia» usa sempre la tecnica scelta (f2485cc); la serie del sudoku del giorno supera i 60 giorni (5424591).
- **Tangram**: funzionano tutte le scorciatoie da tastiera, non solo le frecce (e023f3a).
- **Progressi e Classifica**: le schede non escono più dagli schermi stretti (5e688c7).

## [0.48.3] - 2026-12-22

### Corretto

- **Sfide Sudoku**: reinviare un risultato non assegna più di nuovo gli XP e non riconta la griglia (c22430d); iniziare o accettare una sfida chiede conferma se farebbe perdere quella in corso (14ccc60); una sfida già completata si invia appena la si riapre (8732ca6).
- **Sudoku del giorno**: finito dopo mezzanotte, mostra comunque il risultato (e3c0faa); riaprirne uno già risolto non lancia più i coriandoli (fa5cec5).
- **I sudoku risolti in più di due ore** sono accettati dal server, fino alle quattro ore previste dal cronometro (02d3d27).
- **Promemoria**: un orario dopo le 21 viene rispettato invece di arrivare a mezzanotte (8b72bba); cancellare tutti i dati spegne anche i promemoria sul server (8262eb2); un indirizzo push con chiave non valida si scarta dopo cinque errori (2fd6edf).
- **Decifra il Codice**: Invio prova il codice una volta sola, anche subito dopo aver premuto il pulsante (66f8f62).
- **Progressi**: il record della serie conta i giorni di fila invece delle risposte giuste di fila, e «Giorni attivi» è tradotto in tutte le 25 lingue (9d79107).
- **I tempi con i decimali** non perdono più un minuto quando si arrotondano per eccesso (1cad2a0).
- **Offline**, i link con parametri (una notifica, un link condiviso) aprono la pagina salvata (8a348eb).
- **Le rivincite dirette** trovano sempre un gioco, anche se il duello più vecchio era su uno che il server non verifica (6fbd279).
- **Conteggi anonimi**: contate le sfide aperte chiuse da un fantasma, non quelle mai giocate da chi le ha lanciate (d4c9bf5).

### Aggiunto

- **Test di regressione**: `npm run test:regressions` per il server e `npm run test:app` per le schermate, senza nuove dipendenze.

## [0.48.2] - 2026-12-20

### Corretto

- **Il duello Sudoku conta nel totale anonimo delle 24 ore** (`src/screens/sudokuChallenge.ts`): finito un duello Sudoku, il risultato veniva salvato senza mandare il segnale anonimo «qualcuno si è allenato» né il riepilogo della classifica, come fanno invece tutti gli altri giochi. Chi in un giorno faceva solo un duello veniva contato solo alla successiva apertura dell'app (d6750a1).

## [0.48.1] - 2026-12-20

### Aggiunto

- **Invito ad attivare il promemoria** (`src/screens/sudoku.ts`, `src/sudoku/save.ts`, `src/style.css`, `src/locales/*.ts`): subito dopo un sudoku del giorno risolto, un riquadro sotto il risultato propone il promemoria facoltativo («Non perdere la decorazione di domani!» durante le Feste) e apre la schermata dei promemoria già esistente. Non compare se il promemoria è attivo o le notifiche non sono disponibili o sono bloccate, e mai più dopo due «No, grazie». Testi in tutte le 25 lingue (92d3953).

## [0.48.0] - 2026-12-20

### Aggiunto

- **Sudoku delle Feste** (`src/screens/sudokuFeste.ts`, `src/screens/sudoku.ts`, `src/style.css`, `src/locales/*.ts`): dal 24 dicembre al 6 gennaio, in cima al Synapse Dojo del Sudoku, un piccolo albero riceve una decorazione per ogni sudoku del giorno risolto, 14 in tutto, e con l'albero completo si accende la stella. L'evento è annunciato dal 20 dicembre e l'albero resta fino al 13 gennaio. La scheda del Dojo in Home mostra «🎄 n/14» e il risultato del giorno dice quale decorazione è stata appesa. Legge solo i giorni già salvati dal sudoku del giorno: nessun dato nuovo, nessuna modifica al server. Testi in tutte le 25 lingue (60e695e).

## [0.47.0] - 2026-12-20

### Aggiunto

- **Numeri anonimi del Synapse Dojo del Sudoku** (`src/board.ts`, `src/screens/sudoku.ts`, `src/screens/sudokuChallenge.ts`, `functions/api/funnel.ts`, `server/duelStats.ts`): con lo stesso interruttore «Contami nel totale anonimo», l'app dice al server al massimo una volta al giorno per dispositivo e voce che il Dojo è stato aperto, che una griglia è stata iniziata o risolta, di che tipo (del giorno, libera, lezioni ed esercizi, esame, variante, sfida, sul divano), che una cintura è stata raggiunta e se si arriva da un promemoria o dal sito. Resta solo un numero al giorno per voce, senza identificativi né impronta della rete, fino a un tetto giornaliero (d844662).
- **Sfide del Sudoku contate a parte** (`server/duelStats.ts`, `server/duels.ts`, `functions/api/duels/`): create, aperte, accettate, nuovi giocatori, finite, scadute e risposte da un fantasma, più gli sfidanti distinti per il fattore K del Dojo; restano comunque nei totali di tutte le sfide (d844662).
- **Promemoria e istantanee notturne** (`functions/api/push.ts`, `server/push.ts`, `server/sudoku.ts`): promemoria attivati, disattivati e inviati; quanti hanno giocato le classifiche del giorno, quanti sono nelle leghe della settimana e quanti hanno ogni cintura, salvati come conteggi prima che la pulizia cancelli quelle righe (d844662).
- **Sezione Sudoku nel report** (`scripts/duel-stats.mjs`): dispositivi al giorno dall'apertura alla griglia risolta, quota del Dojo tra chi si è allenato, modalità, cinture, sfide con il fattore K e promemoria (d844662).

### Modificato

- **Impostazioni e informativa sulla privacy** (`src/locales/*.ts`, `privacy.html`): il conteggio anonimo spiega le voci del Dojo in tutte le 25 lingue (d844662).
- **Pulizia notturna** (`server/board.ts`): legge il suo batch per parti, così una nuova statistica non sposta mai i risultati che conta (d844662).

## [0.46.4] - 2026-12-20

### Modificato

- **Anche «Con gli altri» e «I tuoi progressi» in un riquadro** (`src/screens/home.ts`, `src/style.css`): la stessa cornice dei due percorsi, senza colore proprio, così spiccano solo il Dojo del Sudoku (ambra) e l'allenamento della mente (viola) (cd635d0).
- **Traguardi di livello senza nomi di cintura** (`src/locales/*.ts`, `src/rewards.ts`): «Cintura verde» e «Cintura nera» (livelli giocatore 5 e 10) diventano «Esperto» e «Maestro» in tutte le 25 lingue, con una nuova icona per il primo, così non si confondono con le cinture del Synapse Dojo del Sudoku. I traguardi già ottenuti restano (cd635d0).

## [0.46.3] - 2026-12-20

### Modificato

- **«Allena la mente» in un riquadro proprio nella schermata iniziale** (`src/screens/home.ts`, `src/style.css`): come il Synapse Dojo del Sudoku in ambra, l'allenamento della mente sta in un riquadro nel viola del marchio. Serie, obiettivo della settimana e livello passano in cima al riquadro, perché gli XP si guadagnano solo lì (il Dojo ha le cinture); le schede interne sono più leggere e l'allenamento resta l'unico a colori pieni. «Con gli altri» e «Tu» restano sezioni comuni (09fd46d).

## [0.46.2] - 2026-12-20

### Prestazioni

- **Promemoria del sudoku ogni 5 minuti invece di 15** (`cleanup/wrangler.toml`, `cleanup/index.ts`): fino a circa 1.400 persone che scelgono la stessa ora ricevono il loro (40 per esecuzione, recupero di 3 ore), al massimo 5 minuti dopo l'orario scelto. 288 esecuzioni al giorno, ben dentro il piano gratuito (0946150).

## [0.46.1] - 2026-12-20

### Modificato

- **Il Dojo del Sudoku in cima alla schermata iniziale** (`src/screens/home.ts`, `src/screens/sudoku.ts`): una scheda propria con cintura, avanzamento e sudoku del giorno, così si capisce che è un percorso a parte rispetto all'allenamento; sotto, le sezioni «Allena la mente», «Insieme» e «Tu» (cf6e5ea).
- **Tutte le impostazioni in un solo posto** (`src/screens/settings.ts`): Profilo, Generale, Allena la mente, Synapse Dojo del Sudoku, Promemoria e Online. Le opzioni del Dojo (tutti gli aiuti, numeri grandi) e i suoi promemoria si spostano qui; il Dojo ha un link (cf6e5ea).
- **Il Dojo si chiama sempre «Synapse Dojo del Sudoku»**, con «Synapse» in tutte le 25 lingue; aggiornati voce della guida, README, basi scientifiche, press kit e un link nella pagina senza JavaScript (cf6e5ea).

### Corretto

- **Backup e trasferimenti** (`src/storage.ts`, `src/transfer.ts`): il Dojo viaggiava già con il salvataggio; ora i promemoria restano sul dispositivo che li ha attivati (dopo un'importazione sembravano attivi ma arrivavano ancora al vecchio dispositivo). L'anteprima dell'importazione mostra la cintura (cf6e5ea).
- I promemoria ancora ricevuti non vengono più cancellati dopo un anno (cf6e5ea).

### Prestazioni

- **Pensato per il piano gratuito di Cloudflare** (`server/sudoku.ts`, `server/push.ts`, `functions/api/sudoku/`, `migrations/0018_sudoku_league_groups.sql`): gruppi delle leghe fissati all'ingresso, così una lega legge solo le sue 20 righe; classifica del giorno in cache per 60 secondi e leggibile solo per i giorni conservati; nessuna scrittura oltre il tetto di punti del giorno; promemoria a gruppi di 40 per esecuzione (il piano consente 50 richieste esterne), quelli in ritardo recuperati fino a 3 ore, una firma VAPID per servizio push e una scrittura per promemoria. Applicare la migrazione 0018 prima del deploy (cf6e5ea).

## [0.46.0] - 2026-12-19

### Aggiunto

- **Synapse Dojo del Sudoku** (`src/screens/sudoku*.ts`, `src/sudoku/`, `functions/api/sudoku/`, `server/sudoku.ts`, `migrations/0017_sudoku.sql`): una sezione a parte per il sudoku, dalla cintura bianca al Dan. Cinture con 28 lezioni sulle tecniche in 25 lingue, pratica, esami e test di collocamento; aiuti che si riducono salendo di cintura. Sudoku del giorno per cintura con la classifica del giorno e il duello del giorno. Sfide sulla stessa griglia (un amico, una sfida aperta alla propria cintura, in due sullo stesso telefono) con penalità (+20 s per errore, +60 s per aiuto), replay affiancato e rivincita. Leghe settimanali per cintura (gruppi di 20, i primi 5 salgono, nessuno scende, al massimo 40 punti al giorno), l'Arena nella classifica settimanale e l'albo delle cinture. Varianti Killer e diagonale su tre livelli. Pagine `/sudoku` e una per tecnica in tutte le lingue (30bb281).
- **Promemoria facoltativi** (`server/push.ts`, `functions/api/push.ts`, `src/push.ts`, `public/sw.js`): spenti finché non si accendono, al massimo uno al giorno, all'ora e nei giorni scelti: il sudoku di oggi è pronto, oppure qualcuno ha giocato la tua sfida. Web Push con messaggi cifrati (RFC 8291) e VAPID; li manda il worker di pulizia ogni 15 minuti. Si tengono solo l'indirizzo push del browser e queste scelte, cancellati quando si spengono. Nell'app Android tramite la delega delle notifiche di Chrome; non disponibili nella WebView senza Chrome. Privacy, basi scientifiche e README aggiornati (30bb281).

### Modificato

- App Android 0.46.0, codice di versione 7: notifiche attive per i promemoria. Gli store si aggiornano solo quando si pubblica il nuovo guscio (30bb281).

## [0.45.0] - 2026-12-19

### Modificato

- **La Home conta chi si è allenato nelle ultime 24 ore** (`src/community.ts`, `functions/api/stats.ts`): «Nelle ultime 24 ore si sono allenate N persone» al posto dei 7 giorni, per vedere ogni giorno quante persone usano il gioco. L'app manda il segnale anonimo al massimo ogni 24 ore invece che ogni 168 e il server somma le ultime 24 ore, che scorrono ora per ora; il minimo garantito sono i giocatori in classifica che si sono allenati oggi. Nelle simulazioni nessuno è contato due volte e il numero copre circa tre quarti di chi si è allenato davvero; il giorno del passaggio parte basso e torna a regime in circa 24 ore. Testi delle Impostazioni, dell'informativa e delle domande frequenti aggiornati in 25 lingue (4699e46).

## [0.44.2] - 2026-12-18

### Sicurezza

- **Tetto giornaliero di `/api/funnel` per passo** (`server/duelStats.ts`, `functions/api/funnel.ts`): il conteggio anonimo dalla pagina di un gioco alla partita si fermava a 20.000 per passo e giorno, così un abuso poteva consumare fino a 60.000 delle 100.000 scritture giornaliere del database. Ora gli arrivi si fermano a 10.000 e le partite iniziate e finite a 2.000 ciascuna, sempre molto sopra i valori reali: al massimo 14.000 scritture (67bd620).

## [0.44.1] - 2026-12-18

### Modificato

- Le rivalità nella scheda Sfide sono ora righe compatte, nome e punteggio (verde se sei avanti, arancione se sei sotto), che si aprono con un tocco e mostrano dettaglio, rivincita diretta e «Silenzia», una alla volta. Le rivincite da accettare stanno in cima, già aperte. «Mostra tutte» elenca le rivalità oltre le prime cinque (02700e7).

## [0.44.0] - 2026-12-17

### Aggiunto

- Nell'app Android, a chi gioca da qualche giorno (3 giorni di gioco, 5 esercizi finiti) viene chiesto una volta, con garbo, se vuole recensire l'app su Google Play. «Non ora» lo ripropone dopo due settimane, al massimo due volte; «Non chiedermelo più» vuol dire mai. Mai nel browser né durante un gioco (4dfa038).

## [0.43.0] - 2026-12-17

### Modificato

- **La prima visita comincia con una partita, non con il nome** (`src/screens/onboarding.ts`, `src/screens/play.ts`, `src/screens/home.ts`, `src/main.ts`): la schermata di benvenuto chiedeva il nome prima di far giocare. Ora «Gioca ora» e «Tutti i giochi» stanno subito sotto il titolo, nella prima schermata di un telefono 360×640 in tutte le 25 lingue; «Gioca ora» apre Tempo di Reazione. Il nome si chiede una volta sola, dopo quella prima partita, e si può saltare: la Home si apre anche senza, e si può mettere più tardi dalle Impostazioni. Vale anche per chi arriva dalla pagina di un gioco o dal link di una sfida (#223).

## [0.42.1] - 2026-12-16

### Corretto

- **La barra del tempo di Eco non sparisce più sugli schermi bassi** (`src/style.css`): a 360×640 il layout schiacciava la barra che mostra il tempo rimasto per rispondere, fino a farla sparire dove i testi occupano due righe (italiano, tedesco, russo, tamil, giapponese), e la griglia copriva parte della domanda. Ora la barra mantiene la sua altezza e la griglia si riduce con lo schermo; sugli schermi più alti non cambia niente (129a0b5).

## [0.42.0] - 2026-12-14

### Modificato

- **Dalla pagina di un gioco, «Start!» viene per primo** (`src/screens/play.ts`, `src/main.ts`): chi apriva un gioco dalla sua pagina sul sito (`/games/<slug>` → «Gioca») ritrovava la stessa spiegazione, con «Start!» sotto il bordo dello schermo del telefono. Ora i pulsanti stanno subito sotto il nome del gioco, «Start!» come principale e la pratica guidata come seconda; la spiegazione resta sotto. Gli altri modi di aprire un gioco non cambiano (8716ec4).

### Aggiunto

- **Conteggio anonimo delle visite da una pagina del gioco** (`functions/api/funnel.ts`, `server/duelStats.ts`, `scripts/duel-stats.mjs`): l'app dice al server se si è aperta, se la prima partita è iniziata e se è finita. Si conserva solo un numero al giorno per passo (`duel_stats`, tipo `page`), senza identificativi né impronta della rete, al massimo 20.000 al giorno per passo, così un ciclo non può esaurire le scritture del database. Si spegne con il conteggio anonimo nelle Impostazioni; l'informativa lo dice in tutte le lingue. `scripts/duel-stats.mjs` stampa i passi separati dalle sfide (8716ec4).

## [0.41.2] - 2026-12-11

### Sicurezza

- **Le richieste ripetute a rivincita e rivalità non scrivono più nel database** (`functions/api/duels/rematch.ts`, `functions/api/duels/rivals.ts`, `server/rematch.ts`, `migrations/0016_rematch_blocked.sql`): ogni rivincita rifiutata aggiornava un contatore anonimo, così un membro con una rivalità poteva consumare da solo, ripetendo la richiesta, la quota giornaliera di scritture del database e fermare il salvataggio di sfide, punteggi e trasferimenti per tutti fino al giorno dopo. Ora il rifiuto si conta al massimo una volta al giorno per giocatore e rivalità, e silenziare una rivalità già silenziata non scrive niente (eeaab7c).

## [0.41.1] - 2026-12-10

### Corretto

- **Il conteggio dei 7 giorni non cala più a mezzogiorno** (`migrations/0015_community_hours_spread.sql`): la 0014 aveva messo i segnali di ogni giorno, contati prima che si tenessero le ore, al suo mezzogiorno (UTC), così per una settimana il totale comprendeva 8 giorni fino a mezzogiorno e poi ne perdeva uno intero di colpo. Ognuno di quei giorni è distribuito invece sulle sue 24 ore (quello di oggi sulle ore già passate), così i giorni vecchi escono dalla finestra un'ora alla volta (25456e7).
- **Chi usa l'app non viene più cancellato come inattivo** (`server/board.ts`, `server/duels.ts`): per un membro della classifica il server aggiornava l'ultimo accesso solo all'invio dei risultati, al cambio di profilo o alla fine di un duello con punti, così chi smetteva di allenarsi ma continuava a guardare la classifica del suo gruppo veniva cancellato dopo 30 giorni. Ora ogni richiesta firmata da un membro o da un ospite dei duelli conta come uso (classifica, gruppi, sfide), con al massimo una scrittura l'ora, come dice l'informativa (e655960).

### Modificato

- **Letture del database più leggere** (`functions/api/board.ts`, `functions/api/duels/ghosts.ts`, `server/rematch.ts`, `functions/api/groups/[id]/challenges.ts`): la classifica calcola tutti i rank con una sola query raggruppata invece di un conteggio sull'intera settimana per ogni valore mostrato, e i conteggi leggono solo l'indice di `entries` (stessa risposta, circa 7 volte più veloce con 10.000 giocatori); i fantasmi pronti per una sfida aperta, la rivalità per soprannome e le sfide di un gruppo usano gli indici invece di leggere tabelle intere (2 query invece di circa 40 per un gruppo); cancellare i duelli di un giocatore non legge più tutti i posti; la pulizia notturna toglie anche i risultati il cui giocatore non c'è più (e655960).

### Sicurezza

- **Protezioni delle API** (`functions/api/`, `server/board.ts`, `functions/d/[code].ts`): le chiavi della cache all'edge di `/api/board` e `/api/stats` contengono solo i parametri validi, così aggiungerne altri non salta più la cache per arrivare al database; i corpi delle richieste vengono rifiutati oltre il limite anche se inviati senza `Content-Length`; la verifica Turnstile deve essere stata risolta sull'host che la chiede; le risposte delle API hanno `nosniff` e la pagina dei link delle sfide una Content-Security-Policy restrittiva; i nomi di giochi e metriche si controllano con `Object.hasOwn`, così `toString` o `constructor` non passano più (e655960).

### Aggiunto

- **Test** (`scripts/test-community.mjs`, `scripts/test-api-queries.mjs`): `npm run test:community` fa girare i veri ping, stats, pulizia notturna e migrazioni 0014/0015 su un database in memoria con un orologio simulato (1.500 dispositivi in 16 fusi orari per 42 giorni, molti dispositivi dietro un indirizzo) (cd5dbac); `npm run test:api` confronta 1.020 viste della classifica con un conteggio a forza bruta e controlla classifiche piccole e vuote, fantasmi, rivalità, chiavi della cache, limiti dei corpi e Turnstile (e655960).

## [0.41.0] - 2026-12-10

### Modificato

- **Conteggio di chi si allena, ora per ora** (`functions/api/ping.ts`, `functions/api/stats.ts`, `migrations/0014_community_hours.sql`): il numero «Negli ultimi 7 giorni si sono allenate N persone» somma le ultime 168 ore invece di 7 giorni di calendario, così non cala più di colpo a mezzanotte. Il server conta i segnali accettati per ora (tabella `community_hours`, riempita con i conteggi giornalieri già presenti messi a mezzogiorno UTC) e la pulizia notturna li cancella dopo 14 giorni; l'app manda il segnale ogni 168 ore invece che ogni 7 giorni di calendario, così ogni dispositivo conta una volta sola nella finestra (a431ad6).

## [0.40.0] - 2026-12-10

### Aggiunto

- **Misure anonime delle funzioni nuove** (`server/duelStats.ts`, `scripts/duel-stats.mjs`): i conteggi giornalieri anonimi delle sfide contano anche le rivincite dirette (con il loro imbuto, quante arrivano dopo una vittoria, una sconfitta o un pareggio e quante richieste fermano i limiti), le rivalità nate e silenziate, i duelli del giorno giocati e quelli che hanno trovato qualcuno in attesa, e le sfide accettate dalla scheda della Home (l'app lo segnala con un sì che non viene salvato con il duello). Solo numeri per giorno e tipo, senza giocatori, duelli o reti, nessuna migrazione. Lo script stampa anche quanti giocatori hanno punti nella classifica Sfide. Privacy in 25 lingue e basi scientifiche aggiornate (23cad6d).

## [0.39.2] - 2026-12-10

### Modificato

- **Nota delle rivalità nelle Impostazioni** (`src/locales/*.ts`): sotto «Mostra le rivalità nei duelli» dice anche che da lì si può chiedere una rivincita diretta e che, spento l'interruttore, le rivincite non si vedono né arrivano. Testo in 25 lingue; i README citano `server/rematch.ts` nell'albero dei file (c88ba79).

## [0.39.1] - 2026-12-10

### Corretto

- **Rivincite incrociate** (`server/rematch.ts`, `server/duelPoints.ts`, `src/screens/duels.ts`): se l'altra persona ti ha già chiesto una rivincita, nella rivalità compare «Rispondi alla rivincita» al posto di «Rivincita diretta», e il server non accetta più una rivincita in senso opposto finché la sua è aperta. Testi in 25 lingue (6315019).

## [0.39.0] - 2026-12-10

### Aggiunto

- **Rivincita diretta dalla rivalità** (`server/rematch.ts`, `functions/api/duels/rematch.ts`, `functions/api/duels/rematches.ts`, `src/screens/duels.ts`): da una rivalità privata si chiede una rivincita senza link. Il gioco lo sceglie sempre l'app tra i 7 giochi verificati dal server, escludendo quelli giocati tra i due negli ultimi 10 duelli; l'altra persona la trova in «Tocca a te» e nella Home quando apre l'app, senza notifiche. Una rivincita in attesa per coppia e 3 in tutto, scadenza 24 ore, punti come un duello normale, ospiti inclusi. Una rivalità si può anche silenziare: sparisce solo per chi la silenzia, che non riceve più rivincite da quella persona. Migrazione 0013; testi in 25 lingue, guida, privacy, basi scientifiche e README aggiornati (42032ab).

## [0.38.1] - 2026-12-09

### Corretto

- **Scheda Sfide vuota** (`src/screens/board.ts`): quando nessuno ha ancora finito una sfida nella settimana, invita a lanciarne una («anche chi perde prende punti») invece di dire di allenarsi. Testo in 25 lingue (1cb3db8).

## [0.38.0] - 2026-12-09

### Aggiunto

- **Classifica delle sfide** (`server/duelPoints.ts`, `functions/api/board.ts`, `src/screens/board.ts`): una quarta scheda «Sfide» nella classifica settimanale conta quante sfide giochi e con quante persone, non quante ne vinci. Chi vince e chi perde prendono gli stessi punti: 3 per un duello, 5 per una serie, 3 per una sfida a squadre, 1 se risponde un fantasma, +2 la prima volta nella settimana con una persona nuova; fino a 15 punti al giorno e 2 duelli al giorno con la stessa persona. I punti li calcola il server alla chiusura del duello (b34192d).
- **Rivalità private** (`functions/api/duels/rivals.ts`, `src/screens/duels.ts`): dopo due duelli finiti con la stessa persona, il conto degli ultimi 10 duelli e quanti sono stati di misura, visibile solo a voi due, nella scheda Sfide e sotto il risultato. Nessun premio; si può nascondere nelle Impostazioni e si cancella dopo 60 giorni senza duelli. Testi in 25 lingue, privacy, guida e basi scientifiche aggiornati (b34192d).

## [0.37.1] - 2026-12-08

### Corretto

- **Sfide aperte lanciate prima della 0.37** (`src/duel.ts`): non contavano tra quelle in attesa, quindi «Sfida aperta» poteva dire «puoi lanciarne ancora 4» con 4 sfide in attesa. Ora l'elenco dei duelli le conta anche loro (05880eb).

## [0.37.0] - 2026-12-08

### Modificato

- **Sfide aperte: 5 in attesa alla volta invece di 5 al giorno** (`server/duels.ts`, `src/duel.ts`, `src/storage.ts`): appena qualcuno accetta una tua sfida aperta, o questa scade, puoi lanciarne un'altra; non c'è più un limite giornaliero. Chi trova avversari continua a giocare, e nessuno riempie da solo la bacheca di chi ha il suo livello. «Sfida aperta» dice quante se ne possono ancora lanciare. Testi in 25 lingue, guida e basi scientifiche aggiornati (b53dba6).

## [0.36.3] - 2026-12-08

### Corretto

- **Limite delle sfide aperte** (`server/duels.ts`, `src/duel.ts`, `src/storage.ts`): l'app poteva dire «rimaste oggi: 2» mentre il server rispondeva che le 5 sfide del giorno erano finite, perché il server contava le ultime 24 ore e anche le sfide lasciate a metà. Ora app e server contano allo stesso modo: le sfide del giorno UTC, come il duello del giorno, giocate fino in fondo (906ab78).

## [0.36.2] - 2026-12-08

### Corretto

- **Titolo del duello del giorno** (`src/duel.ts`, `src/screens/duels.ts`): dopo la partita, nel risultato e in «I tuoi duelli» il duello del giorno si chiamava «Sfida aperta», perché per il server è una sfida aperta. Ora dice «Duello del giorno» (5a81dd0).

## [0.36.1] - 2026-12-08

### Corretto

- **«Non ora» sulla scheda della Home** (`src/duel.ts`, `src/screens/duels.ts`): la scheda «… ti aspetta» sceglieva solo tra le prime 3 sfide adatte, quindi dopo tre «Non ora» spariva anche se ce n'erano altre. Ora passa alla successiva; la bacheca ne mostra sempre al massimo 3 (2c6bcb8).

## [0.36.0] - 2026-12-08

### Aggiunto

- **Duello del giorno** (`functions/api/duels/daily.ts`, `src/duelMatch.ts`, `src/screens/duels.ts`): ogni giorno un gioco, uguale per tutti, scelto a rotazione tra 16 giochi a prove. «Trova un avversario» abbina alla sfida aperta in attesa più vicina al proprio livello oppure ne pubblica una nuova; si gioca una volta al giorno. La scheda è nella scheda Sfide e il sottotitolo della Home lo ricorda (cf83f4a).
- **Una sfida ti aspetta** (`src/screens/home.ts`, `src/screens/duels.ts`): quando si apre l'app, la Home mostra una sfida aperta adatta al proprio livello, da accettare o rimandare. Nessuna notifica (cf83f4a).
- **Riscaldamento prima di un gioco nuovo** (`src/screens/duels.ts`): prima di un duello online in un gioco mai giocato si fa la prova guidata, così il primo confronto non si gioca a freddo (cf83f4a).

### Modificato

- **Sfide aperte per tutti** (`functions/api/duels/index.ts`, `functions/api/duels/[code]/start.ts`, `functions/api/duels/open.ts`): anche chi non è iscritto alla classifica pubblica e accetta sfide aperte, sempre al massimo 5 al giorno. La bacheca arriva intera e l'app la filtra sul dispositivo, quindi il server non riceve più i livelli per mostrarla; le app precedenti ricevono ancora il filtro dal server (cf83f4a).
- **Livelli più larghi col tempo** (`src/duelMatch.ts`): una sfida aperta si mostra a chi ha un livello di ±1; dopo 8 ore senza risposta anche a ±2. Ogni riga dice se il gioco sarà più difficile o più facile del solito (cf83f4a).
- **👻 sui giochi con un fantasma pronto** (`functions/api/duels/ghosts.ts`): nella scelta del gioco per una sfida aperta, i giochi con una partita registrata da affrontare subito hanno 👻, e «Sorprendimi» li preferisce. Testi in 25 lingue, informativa, guida e basi scientifiche aggiornate (cf83f4a).

### Corretto

- **Email del kit stampa** (`scripts/build-seo-pages.mjs`): Cloudflare non trasforma più l'indirizzo della pagina /press in un link a /cdn-cgi che rispondeva 404 (d1af492).

## [0.35.1] - 2026-12-07

### Corretto

- **Sfide con un'identità che il server non riconosce più** (`src/duel.ts`, `src/screens/duels.ts`): un telefono con un'iscrizione alla classifica cancellata dal server (30 giorni senza usarla) riceveva «Qualcosa è andato storto» a ogni sfida, per sempre. Ora l'app dimentica quell'identità, come già faceva la classifica, crea un nuovo ospite e riprova una volta (918f83e).

## [0.35.0] - 2026-12-06

### Modificato

- **Un elenco delle sfide più ordinato** (`src/screens/duels.ts`, `src/duel.ts`, `src/storage.ts`): «I tuoi duelli» è diviso in **Tocca a te** (risultati da scoprire, sfide di gruppo con posti liberi), **In attesa** e **Concluse**, chiusa di default con vinte · perse · pari, che mostra le ultime 5 e «Mostra le altre». Una sfida conclusa si può nascondere su questo dispositivo con ✕ (il backup lo conserva). Le sfide mai giocate dal proprio lato e quelle scadute senza risposta da più di un giorno escono dall'elenco; il server le conserva 7 giorni come prima, quindi i conteggi anonimi non cambiano. Testi in 25 lingue (0a00b81).
- **Meno letture del database** (`functions/api/duels/mine.ts`, `server/duels.ts`): l'elenco delle proprie sfide si legge con due query invece di due per ogni sfida (0a00b81).

## [0.34.2] - 2026-12-06

### Modificato

- **Link esterni nell'informativa privacy** (`src/locales/*.ts`): la sezione «Nessun account, nessun cookie» ora dice che i link ai profili social e a Ko-fi aprono altri siti, con le loro regole, solo se li tocchi, in 25 lingue (174d5f7).

## [0.34.1] - 2026-12-06

### Modificato

- **Cinque sfide aperte al giorno** (`server/duels.ts`, `src/duel.ts`): gli iscritti alla classifica possono lanciare fino a 5 sfide aperte in 24 ore invece di 3, come le sfide di gruppo, così la bacheca ha più sfide da accettare finché i giocatori sono pochi. Lo dicono il messaggio del limite e la guida in 25 lingue, e le basi scientifiche; le sfide a un amico con il link o sul divano restano senza limite (2676dba).

## [0.34.0] - 2026-12-06

### Aggiunto

- **Pagina delle sfide** (`scripts/build-seo-pages.mjs`, `src/main.ts`, `src/seoPages.ts`): una pagina pubblica in /challenge (e /<lingua>/challenge) in 25 lingue, dove portano i video delle sfide. Mostra i due cervelli rivali dei video (un'illustrazione generata con l'IA), i due modi di sfidare, con un link o sul divano, le regole e un pulsante che apre l'app direttamente sulla scheda Sfide (`?challenge`). È nel sitemap, collegata dall'indice dei giochi, e l'anteprima del link usa la stessa immagine (8357fbb).

## [0.33.0] - 2026-12-06

### Aggiunto

- **Riga «Offrimi un caffè»** (`src/ui.ts`, `src/config.ts`, `src/screens/home.ts`, `src/screens/settings.ts`): in fondo alla Home e nelle Impostazioni, una riga discreta «Synapse Dojo è gratis e senza pubblicità. Offrimi un caffè ☕» porta alla pagina Ko-fi per le mance, in 25 lingue. È un semplice link, senza widget, quindi senza script o cookie di terzi; non dà nulla in cambio. Nascosta nell'app Android (e nella PWA installata), perché la policy sui pagamenti di Google Play non permette link a metodi di pagamento esterni (66fc060).

## [0.32.1] - 2026-12-05

### Corretto

- **Tutto passa al nuovo dispositivo** (`src/storage.ts`): il file dei progressi e il codice di trasferimento portano anche le liste degli elementi visti di recente negli esercizi (parole degli anagrammi, nonogram, brani di lettura, storie, tangram, torri), così il nuovo dispositivo non ripropone gli stessi rompicapi. Importare un backup più vecchio, fatto prima delle sfide, non cancella più l'identità di duello e le sfide in corso del dispositivo; il salvataggio di un altro giocatore invece le sostituisce. Classifica, gruppi, identità di duello e sfide in corso passavano già con il salvataggio; ora lo verifica un test (`npm run test:transfers`, che torna a funzionare: non trovava più i moduli dell'app) (ced3aee).

## [0.32.0] - 2026-12-05

### Aggiunto

- **Sfide a squadre, famiglia contro famiglia** (`src/screens/duels.ts`, `src/duel.ts`, `server/teams.ts`, `functions/api/duels/`, `migrations/0010_teams.sql`): due squadre da 2 a 5 persone, 🔵 e 🟠, giocano lo stesso gioco con le stesse prove allo stesso livello; le risposte giuste di ogni squadra si sommano e a parità decide il tempo. Lo sfidante gioca per primo per 🔵 e manda un link; chi lo apre sceglie la squadra finché ci sono posti e ha 24 ore. La rivelazione alterna le righe dei membri, mostra i totali progressivi e il verdetto della squadra, mai una classifica interna. Stessi XP a vincitori e vinti, un nuovo traguardo «Gioco di squadra», e l'anteprima del link dice «… ti invita a una sfida a squadre» (Tauer & Harackiewicz 2004) (36c402e).
- **Sfide di gruppo** (`functions/api/groups/[id]/challenges.ts`, `src/screens/groups.ts`): nella pagina di un gruppo privato della classifica, una sfida a squadre (da 1 contro 1 a 5 contro 5) che vedono e prendono solo i membri del gruppo, senza link; al massimo 5 al giorno per gruppo. I risultati li vedono solo i giocatori (36c402e).
- **Risultati ricalcolati dal server** (`src/trials.ts`, `server/verify.ts`, `server/duels.ts`): in Test di Flanker, Go / No-Go, MSIT, Scontro di colori, Sprint di calcolo, Calcolo con i Punti e Decifra il Codice l'app manda ogni risposta con il suo tempo (o i codici provati) invece del punteggio; il server ricostruisce le prove dal seme con lo stesso codice del gioco, ricalcola il risultato e rifiuta le sequenze impossibili. La rivelazione lo dice con «🛡️ Risultati ricalcolati dal server». Le risposte non vengono mai conservate (36c402e).
- **Misura della diffusione delle sfide** (`server/duelStats.ts`, `migrations/0011_duel_stats.sql`, `scripts/duel-stats.mjs`): conteggi giornalieri anonimi per tipo di sfida (create, rivincite, link aperti, posti accettati, nuovi giocatori arrivati da un link, finite, scadute, risposte da un fantasma) e numero di sfidanti diversi, mai un giocatore o un duello. `node scripts/duel-stats.mjs` stampa l'imbuto e il fattore K (nuovi giocatori per giocatore che sfida). L'informativa privacy lo dice in 25 lingue (36c402e).

### Modificato

- **Prove generate in un file condiviso** (`src/trials.ts`, `src/exercises/`): i sette giochi verificati generano le prove con funzioni condivise con il server, così telefono e server danno sempre le stesse prove. Il risolutore di Decifra il Codice è più veloce (circa 1,3 ms ai livelli alti invece di 3 ms) (36c402e).
- **Privacy, guida e documentazione**: una nuova sezione «Squadre, sfide di gruppo e controllo dei risultati» nell'informativa (25 lingue e pagina statica), una voce nella guida e i §2.11 e §6.7 delle basi scientifiche (36c402e).

## [0.31.0] - 2026-12-05

### Aggiunto

- **Fantasma dal vivo nei giochi veloci** (`src/screens/play.ts`, `src/duel.ts`, `functions/api/duels/[code]/start.ts`): in Test di Flanker, Go / No-Go, Scontro di colori, Calcolo con i Punti e Sprint di calcolo chi gioca per secondo vede sotto la barra, prova per prova, quante risposte giuste aveva l'altro allo stesso punto («Volpe Curiosa 12 a questo punto: ✓ 9»), online e sul divano. Mai nei giochi di memoria, logica e parole, dove l'avversario si scopre solo alla fine (afc4fdf).
- **Traguardi sociali** (`src/rewards.ts`, `src/duel.ts`): Primo duello, Divano, Rivincita accettata, Sfida di famiglia (3 persone diverse) e Ponte (qualcuno ha iniziato a giocare grazie al tuo link), mostrati alla fine del duello. Nessun traguardo per le vittorie; quelli online non compaiono a chi non può fare duelli online (afc4fdf).
- **Immagine nell'anteprima del link** (`functions/d/[code].ts`, `public/duel-cards/`, `scripts/build-duel-cards.mjs`): il link di un duello mostra nelle app di messaggi la scheda del gioco (una per ognuno dei 28 giochi e una per le serie), senza testo, quindi valida in tutte le lingue (afc4fdf).
- **Sfida aperta e bacheca delle sfide** (`functions/api/duels/open.ts`, `functions/api/duels/index.ts`, `server/duels.ts`, `src/screens/duels.ts`, `migrations/0009_open_duels.sql`): chi è iscritto alla classifica può lanciare fino a 3 sfide aperte al giorno su un gioco a scelta (o «sorprendimi»), giocate subito al proprio livello di allenamento. La scheda «Sfide» mostra una bacheca con fino a 3 sfide adatte al giocatore (un gioco già giocato, livello entro ±1, stessa lingua per i giochi di parole, mai prove già giocate), ognuna con la sua scadenza; il primo che accetta la prende. Chi non è iscritto trova nelle Sfide il pulsante per iscriversi (afc4fdf).
- **Fantasmi reali** (`server/duels.ts`): il primo gioco di ogni duello online è conservato per 30 giorni come fantasma anonimo (senza identificativo del giocatore, solo un suo hash con chiave). Una nuova sfida aperta riusa, quando c'è, il seme di un fantasma, e se nessuno la accetta entro 24 ore lo sfidante trova quel fantasma, sempre dichiarato come tale. Mai bot spacciati per persone. Il seme è annotato già quando si inizia un duello, così anche chi abbandona non ritrova quelle prove; una partita abbandonata o senza nessuna risposta giusta non diventa mai un fantasma (afc4fdf).
- **Tutti i giochi dei gruppi A e B online** (`src/duel.ts`, `server/duels.ts`): 28 giochi per duelli, serie e sfide aperte, compresi i 4 giochi di parole (Anagrammi, Sprint di Parole, Cassaforte di parole, Coppie), giocati solo tra chi ha la stessa lingua. Nei rompicapi e nei giochi a più tocchi vince chi fa più risposte giuste, poi chi sbaglia meno, poi chi impiega meno tempo per l'intera partita (afc4fdf).
- **Anteprima del link nelle app di messaggi** (`functions/d/[code].ts`, `scripts/build-seo-pages.mjs`): `/d/<codice>` descrive il duello («Volpe Curiosa 12 ti sfida: Flanker») nella lingua di chi sfida, senza alcun risultato, poi apre il gioco (afc4fdf).
### Corretto

- **Messaggio giusto quando una sfida è già presa o scaduta** (`src/duel.ts`, `src/board.ts`, `src/screens/duels.ts`): chi accettava una sfida già presa da un altro, o scaduta, leggeva «Fai già parte del numero massimo di gruppi (10)». Ora legge «Qualcun altro ha già accettato questa sfida» (o «Questa sfida è scaduta») e il pulsante «Accetta» resta disattivato (afc4fdf).
- **Pareggio quando nessuno risolve nulla** (`src/duel.ts`): nei rompicapi, se entrambi chiudono senza nessuna risposta giusta il gioco è pari, invece di premiare chi ha esaurito i timer qualche millesimo prima (afc4fdf).
- **Prove identiche nei duelli** (`src/exercises/`): durante un duello Eco, Memoria di carte e Coppie non cambiano più livello tra un blocco e l'altro, Torri, Nonogram, Tangram e Anagrammi ignorano i rompicapi visti di recente sul dispositivo, Ordinamento di Carte estrae le regole all'inizio e rimescolare le lettere di un anagramma non attinge più al seme: così i due giocatori hanno sempre le stesse prove (afc4fdf).
### Modificato

- **Privacy, guida e documentazione**: una nuova sezione «Sfide aperte e fantasmi» nell'informativa (25 lingue e pagina statica), una voce della guida, e i §2.11 e §6.7 delle basi scientifiche (afc4fdf).
## [0.30.2] - 2026-12-05

### Corretto

- **Alcuni risultati dei duelli venivano rifiutati e persi** (`server/duels.ts`, `src/duel.ts`, `src/screens/duels.ts`): in Go/No-Go un tocco trattenuto correttamente non ha tempo di reazione, quindi chi azzeccava solo quelle prove inviava risposte giuste con tempo 0, che il server scambiava per una reazione impossibile e rifiutava. Ora il tempo 0 è accettato, a parità di risposte giuste non batte mai un tempo misurato e non si mostra come «0 ms»; un gioco abbandonato non mostra più quante risposte giuste mancavano (92619f2).

## [0.30.1] - 2026-12-05

### Corretto

- **I link dei duelli aprivano la home sul sito pubblicato** (`functions/d/[code].ts`): Cloudflare Pages non riempie i segnaposto nella query string di una regola di `_redirects`, quindi `/d/<codice>` portava a `?duel=:code`. Ora una Pages Function normalizza il codice e reindirizza a `/?duel=<codice>`, o alla home se il codice non è valido (bf0dc70).

## [0.30.0] - 2026-12-05

### Aggiunto

- **Sfide e duelli tra amici** (`src/duel.ts`, `src/screens/duels.ts`, `functions/api/duels/`, `server/duels.ts`, `migrations/0008_duels.sql`): una scheda «Sfide» nella Home.
  - **Online**: un duello su un gioco o una serie di tre (al meglio di tre), inviati con un link `/d/<codice>`. Lo sfidante gioca per primo, poi l'altro ha 24 ore, senza iscriversi (un identificativo ospite dopo il controllo di Turnstile). Entrambi giocano le stesse prove al livello scelto dallo sfidante, e i risultati si svelano prova per prova solo quando hanno giocato tutti e due. Rivincita e testo da condividere con i quadratini, senza numeri grezzi. La fase 1 usa 8 giochi decisi dall'accuratezza. Chi esce dopo aver accettato abbandona i giochi rimasti (indicati come «Abbandonato», sempre persi) e il duello si chiude subito.
  - **Sfida sul divano**: due giocatori sullo stesso telefono, offline, con tutti i giochi tranne lettura e storie.
  - **Principi**: stessi XP a chi vince e a chi perde, il livello di allenamento non cambia, nessuna classifica delle vittorie, nessuna notifica, il tempo conta solo a parità di risposte giuste. Nell'app Android i duelli online non sono offerti a chi ha meno di 18 anni.
  - **Conservazione**: i duelli vengono cancellati 7 giorni dopo la chiusura e gli ospiti dopo 30 giorni senza duelli; «Cancella tutti i dati» (o l'uscita dalla classifica) cancella anche l'ospite dei duelli e ogni duello a cui ha partecipato (a975276).
- **Sorgente casuale con seme per ogni gioco** (`src/dom.ts`, `src/exercises/`): gli esercizi pescano da `gameRandom()`, a cui il duello dà un seme perché entrambi i giocatori abbiano le stesse prove. I codici segreti continuano a usare la sorgente casuale crittografica (a975276).

### Modificato

- **Guida, privacy e documentazione**: la guida spiega sfide e duelli, e le FAQ e la pagina privacy elencano i duelli tra i dati che possono uscire dal dispositivo, in tutte le 25 lingue. Il README, la pagina privacy statica, la cartella stampa e i §2.11 e §6.7 delle basi scientifiche descrivono i duelli, con 9 nuovi riferimenti (a975276).

## [0.29.3] - 2026-12-05

### Corretto

- **I motori di ricerca indicizzavano i link «Gioca» invece delle pagine dei giochi** (`src/main.ts`, `scripts/build-seo-pages.mjs`): Google elencava indirizzi come `/?play=anagrams&lang=en` come pagine a sé, perché mostrano un gioco e non la home di cui avevano la canonica. Quando l'app si apre da `?play=<id>` o `?daily`, la canonica punta ora alla pagina di quel gioco (o della sfida del giorno) nella lingua del link, e i pulsanti «Gioca» delle pagine dei giochi, dell'indice e della sfida hanno `rel="nofollow"` (3d604e6).

## [0.29.2] - 2026-11-29

### Corretto

- **Griglia del Nonogram non centrata sul telefono** (`src/style.css`): gli indizi delle righe stanno solo a sinistra della griglia, quindi le caselle apparivano spostate di circa 29 px a destra del centro dello schermo. Il tabellone ha ora uno spazio uguale a destra, ridotto quando lo schermo è troppo piccolo, così la griglia sta al centro senza rimpicciolire le caselle (1c25b86).

## [0.29.1] - 2026-11-29

### Modificato

- **La sfida del giorno nella guida** (`src/screens/guide.ts`, `src/locales`): la scheda «App» spiega il lucchetto del giorno in tutte le 25 lingue: uguale per tutti, più facile il lunedì e più difficile il sabato, condiviso come riga di quadratini con il tempo e un link, senza nulla sul giocatore. Chiude con «è un rompicapo, non una misura della tua mente». (#151)
- **Documentazione** (`README.md`, `README.it.md`, `docs/scientific-foundations.md`, `docs/basi-scientifiche.md`): il README cita la sfida del giorno, la pagina `/daily`, il kit stampa e i profili social ufficiali. Il §2.7 delle basi scientifiche spiega che la sfida del giorno condivide solo il risultato del rompicapo, mai il Neuro Score, l'età o il nome, e che condividere non dà XP. (#151)

## [0.29.0] - 2026-11-29

### Aggiunto

- **Profili social ufficiali** (`src/seoPages.ts`, `src/ui.ts`, `scripts/build-seo-pages.mjs`, `index.html`): link a Instagram (@synapsedojo), TikTok (@synapsedojo) e YouTube (@SynapseDojoApp) nel piè di pagina della prima schermata e delle Impostazioni, in ogni pagina dei giochi, nella pagina della sfida del giorno e nel kit stampa (anche nel README dello ZIP), nella home senza JavaScript e come `sameAs` nei dati strutturati (#149).

## [0.28.2] - 2026-11-28

### Modificato

- **Titoli delle pagine dei giochi in altre cinque lingue** (`scripts/build-seo-pages.mjs`): le pagine in spagnolo, portoghese, francese, tedesco e indonesiano usano i termini che la gente cerca, dai volumi DataForSEO del 28 novembre 2026 (per esempio «Memorama: juego de memoria», «Jogo da memória», «Reaktionstest», «Test de Stroop»). L'hindi tiene i nomi dell'app, perché in India questi giochi si cercano in inglese (#147).

## [0.28.1] - 2026-11-28

### Corretto

- **ZIP del kit stampa bloccato su synapsedojo.com** (`scripts/build-seo-pages.mjs`, `public/_headers`): la regola firewall di Cloudflare contro le scansioni blocca ogni percorso che finisce in `.zip`, quindi il download rispondeva 403. Ora lo ZIP è servito da `/press-kit/download`, con tipo ZIP e nome `synapse-dojo-press-kit.zip` dati da `_headers`; la regola firewall resta com'è (#145).

## [0.28.0] - 2026-11-28

### Aggiunto

- **Kit stampa** (`/press` in inglese, `/it/press` in italiano; `scripts/build-seo-pages.mjs`, `public/press-kit/`): una pagina per giornalisti e blogger con descrizione breve, scheda dei dati, cosa distingue il gioco, link, contatti, l'icona, l'immagine in evidenza e gli 8 screenshot dello store in inglese e italiano, tema chiaro e scuro (anteprime WebP leggere, file PNG a grandezza piena). La build mette tutto, con la scheda come `README.txt`, in `press-kit/synapse-dojo-press-kit.zip`. Entrambe le pagine sono nella sitemap (#143).

## [0.27.1] - 2026-11-28

### Modificato

- **Link a Google Play delle pagine dei giochi con le etichette UTM** (`scripts/build-seo-pages.mjs`): i pulsanti «Disponibile su Google Play» delle pagine dei giochi, degli indici e della sfida del giorno portano `utm_source=sito`, `utm_medium=web`, il tipo di pagina come `utm_campaign` (`pagina-gioco`, `indice-giochi`, `sfida-del-giorno`) e la lingua come `utm_content`, dentro il parametro `referrer` di Google Play, così nei rapporti sulle acquisizioni di Play Console si vede quante installazioni porta il sito (#141).

## [0.27.0] - 2026-11-28

### Aggiunto

- **Sfida del giorno** (`src/daily.ts`, `src/screens/daily.ts`, `src/exercises/crackTheCode.ts`, `src/dom.ts`): un lucchetto di Crack the code al giorno, uguale per tutti, generato dalla data con una sequenza di numeri ripetibile (`withSeed`), più facile il lunedì e più difficile verso il sabato. Il risultato si salva una volta al giorno e si condivide come una riga di quadratini, uno per tentativo (🟥 sbagliato, 🟩 giusto, ⬜ avanzato), con il tempo e un link: niente nome, età o punteggio del giocatore. Ha una scheda in home e una pagina pubblica in 25 lingue (`/daily`, `/<lingua>/daily`), inserita nella sitemap; `/?daily` la apre (#137).
- Dieci testi nuovi in tutte le 25 lingue (`daily.*`) (#137).

## [0.26.0] - 2026-11-28

### Aggiunto

- **Una pagina per ogni gioco, in ogni lingua** (`scripts/build-seo-pages.mjs`, `game.html`, `src/seoPages.ts`, `src/gamePage.ts`): dopo `vite build`, una pagina HTML semplice per ogni esercizio in tutte le 25 lingue (`/games/<slug>`, `/<lingua>/games/<slug>`, 1000 pagine) e un indice dei giochi per lingua (`/games/`, `/<lingua>/games/`). Ognuna ha le regole, l'esempio, lo studio da cui nasce l'esercizio, l'avvertenza medica, gli altri giochi della stessa area, i collegamenti `hreflang` tra le lingue e i dati strutturati; slug e titoli in inglese usano i termini cercati («reaction-time-test», «Stroop Test»). Le pagine entrano nella sitemap, sono linkate dalla guida e dalla prima schermata e non richiedono un nuovo pacchetto Android (#135).
- **Un esercizio si apre direttamente da un link** (`src/main.ts`): `/?play=<id>&lang=<lingua>`, il pulsante «Gioca» delle pagine, avvia subito quell'esercizio; alla prima visita si parte nella lingua della pagina e il nome si sceglie dopo (#135).
- Otto testi nuovi per le pagine in tutte le 25 lingue (`seo.*`) (#135).

## [0.25.1] - 2026-11-26

### Corretto

- **La versione senza JavaScript dell’informativa non citava l’età comunicata da Google Play** (`privacy.html`): il riepilogo in `<noscript>`, letto da chi ha JavaScript disattivato e da alcuni motori di ricerca, ha ora il paragrafo sull’età comunicata da Google Play nell’app per Android, come l’informativa completa (#133).
- **Date della sitemap ferme al 9 novembre** (`public/sitemap.xml`): l’ultima modifica è ora quella reale di ogni pagina (home e informativa il 26 novembre, guida e licenza il 22 novembre, con le nuove lingue) (#133).

## [0.25.0] - 2026-11-26

### Aggiunto

- **Età comunicata da Google Play nell’app per Android** (`scripts/android-webview/AgeSignal.java`, `scripts/patch-android.mjs`, `src/ageSignal.ts`): prima di aprire il sito l’app chiede a Google Play la fascia d’età con l’API Play Age Signals 0.0.6, che da gennaio 2027 la comunica obbligatoriamente in California e in Brasile, e passa alla pagina solo se l’utente è minorenne o maggiorenne, in un frammento dell’indirizzo che il sito toglie subito. Ai minori non vengono offerti classifica e gruppi, e un’iscrizione esistente viene chiusa con la cancellazione dei dati; il resto del gioco non cambia. L’informazione resta sul dispositivo, la Sicurezza dei dati di Google Play non cambia e l’informativa privacy ha una sezione nuova in tutte le 25 lingue (docs/android.md §12.6). Serve un nuovo pacchetto Android (#129).

## [0.24.3] - 2026-11-25

### Corretto

- **Indietro chiudeva l’app dopo un esercizio, senza avviso** (`src/nav.ts`): le voci che intercettano Indietro si aggiungevano, due alla volta, solo quando non ne restava nessuna, e i tocchi non rabboccavano quelle consumate; dopo esercizio → Palestra la cronologia era vuota e il Indietro successivo chiudeva l’app. Ora ogni tocco le riporta a tre, abbastanza per esercizio → Palestra → home → «Premi di nuovo Indietro per uscire» senza toccare lo schermo in mezzo (#120).

## [0.24.2] - 2026-11-25

### Corretto

- **Indietro chiudeva ancora l’app dopo il primo uso** (`src/nav.ts`, `src/screens/play.ts`): Chrome salta le voci di cronologia aggiunte da una pagina senza un tocco dell’utente in mezzo, una difesa contro i siti che intrappolano i visitatori. La voce che intercetta Indietro veniva rimessa subito dopo ogni Indietro, senza tocco, quindi il Indietro successivo la saltava e chiudeva l’app. Ora le voci si aggiungono solo dopo un tocco fatto da quando si è arrivati sulla voce corrente, due alla volta, così anche due Indietro di fila (Privacy → Impostazioni → home) restano nell’app dove Chrome lo permette. Durante un esercizio Indietro esce subito dall’esercizio, perché un secondo Indietro senza tocchi potrebbe chiudere l’app; il doppio tocco resta sulla ✕. Indietro premuto appena aperta l’app, prima di toccare lo schermo, la chiude: è il comportamento normale di Android e una pagina web non può cambiarlo (#118).

## [0.24.1] - 2026-11-25

### Corretto

- **«Premi di nuovo Indietro per uscire» solo al primo avvio** (`src/nav.ts`): l’app installata veniva riconosciuta dal referrer `android-app://`, che Chrome passa solo in alcuni avvii, e il riconoscimento valeva per la sola scheda; riaprendo l’app la pagina si credeva un sito e Indietro tornava a uscire subito. Ora il riconoscimento è ricordato in modo permanente, e la voce che intercetta Indietro torna anche quando la pagina ridiventa visibile, se l’app era andata in secondo piano subito dopo il primo Indietro (#116).

## [0.24.0] - 2026-11-25

### Aggiunto

- **Valuta, condividi e suggerisci** (`src/screens/settings.ts`, `src/config.ts`, `src/style.css`, `src/locales/*.ts`): le Impostazioni hanno una sezione «Ti piace Synapse Dojo?» con tre pulsanti. «Valuta l’app» compare solo su Android e apre la pagina dell’app nello store del telefono (`market://`, quindi Google Play o AppGallery); «Condividi l’app» usa la condivisione di sistema, o copia il link dove non c’è; «Invia un suggerimento» apre un’e-mail all’indirizzo di contatto già indicato nella pagina Privacy, con la versione nell’oggetto. Richiesto dai tester del test chiuso su Google Play (#114).

### Corretto

- **Il tasto Indietro di Android chiudeva l’app** (`src/nav.ts`, `src/ui.ts`, `src/main.ts`, `src/style.css`, `src/locales/*.ts`): il gioco è una sola pagina che non aggiungeva voci alla cronologia, quindi Indietro usciva da qualsiasi schermata, anche nel mezzo di un esercizio. Ora fa quello che fa la freccia ← della schermata (o chiude il riquadro aperto); nella home e al primo avvio l’app chiede di premerlo di nuovo entro 2,5 secondi prima di chiudersi. In una scheda del browser la home si comporta come qualsiasi sito (#114).
- **Uscita da un esercizio per errore** (`src/screens/play.ts`, `src/style.css`, `src/locales/*.ts`): ✕ e Indietro interrompevano subito l’esercizio. Ora il primo tocco colora ✕ di rosso e chiede di premere di nuovo entro 3 secondi; niente finestra di conferma, che fermerebbe il cronometro della prova in corso (#114).
- **«Punto di forza» allo 0% senza esercizi** (`src/screens/progress.ts`, `src/locales/*.ts`): prima di qualsiasi esercizio i Progressi indicavano comunque un dominio come punto di forza, con lo 0%. Ora al suo posto c’è l’invito a completare qualche esercizio (#114).

## [0.23.1] - 2026-11-22

### Aggiunto

- **Proposta di passare alla lingua del dispositivo** (`src/screens/home.ts`, `src/i18n.ts`, `src/main.ts`, `src/storage.ts`, `src/locales/*.ts`): solo la prima visita parte nella lingua del dispositivo, quindi chi era arrivato prima che la sua lingua fosse aggiunta è rimasto in inglese, la lingua di ripiego. Se la lingua del dispositivo è supportata e l'app è in inglese, la home ora chiede una volta quale lingua usare, nella lingua del dispositivo con l'inglese sotto, con due pulsanti che portano i nomi delle lingue («Türkçe» / «English»). La risposta è ricordata per quella lingua del dispositivo; chi ha scelto una lingua diversa dall'inglese non la vede mai (#112).

## [0.23.0] - 2026-11-22

### Aggiunto

- **13 nuove lingue, 25 in tutto** (`src/locales/*.ts`, `src/i18n.ts`, `src/textRules.ts`): bengalese, urdu, turco, vietnamita, coreano, persiano, cinese tradizionale, thai, polacco, ucraino, marathi, telugu e tamil, scelte in base ai parlanti non ancora coperti. Sono tradotti tutti i testi, le etichette e i badge, e ogni lingua ha parole, risposte degli anagrammi, brani di lettura, storie e soprannomi propri. Urdu e persiano sono impaginati da destra a sinistra; un telefono impostato sul cinese di Taiwan, Hong Kong o Macao parte in cinese tradizionale, e il cinese semplificato ora si chiama 简体中文. I giochi di parole seguono le lettere di ogni lingua: le maiuscole turche distinguono la i con e senza punto (İ/I), Word Sprint chiede le parole coreane per consonante iniziale (ㄱ, ㄴ…), quelle thai per la prima consonante dopo un'eventuale vocale iniziale e quelle vietnamite per la lettera senza tono, mentre gli anagrammi vietnamiti usano parole di una sillaba. `npm run check:anagrams` ora controlla anche Word Sprint, e i due controlli accettano i codici delle lingue da verificare (#110).

### Corretto

- **Etichette rimaste in inglese** (`src/locales/*.ts`, `src/exercises/crackTheCode.ts`, `src/exercises/game2048.ts`, `src/screens/progress.ts`): il testo da condividere per il livello 6 del Tangram era in inglese in tutte le lingue, il nome del Tangram non era tradotto in arabo, hindi, giapponese, russo e cinese, e le etichette per i lettori di schermo delle frecce del 2048, delle rotelle di Decifra il Codice e dei filtri dei Progressi erano in inglese ovunque. `npm run check:i18n` ora segnala anche i testi rimasti in inglese. In cinese due badge citano l'esercizio giusto ed è corretto un refuso in una storia (#110).
- **Plurali dopo i numeri** (`src/i18n.ts`, `src/exercises/anagrams.ts`, `src/exercises/matrix.ts`, `src/exercises/tangram.ts`, `src/screens/play.ts`, `src/locales/*.ts`): le lettere degli Anagrammi, i blocchi della Matrice Spaziale, i pezzi del Tangram e il bonus di tempo mettevano un numero davanti a una parola fissa, sbagliato in russo, ucraino e polacco («5 буквы») e in arabo. Ora i testi possono avere forme plurali, `{n|one:# lettera|other:# lettere}`, scelte con le regole di ogni lingua («21 буква», «22 litery», «حرفان»), e `npm run check:i18n` controlla che ogni lingua dia tutte le forme che le servono (#110).

## [0.22.0] - 2026-11-22

### Modificato

- **Il conteggio di chi si allena copre gli ultimi 7 giorni** (`functions/api/ping.ts`, `functions/api/stats.ts`, `migrations/0007_community_days.sql`, `src/board.ts`, `src/screens/home.ts`, `src/locales/*.ts`): prima seguiva la settimana di calendario e il lunedì ripartiva da zero; ora è una finestra mobile, «👥 Negli ultimi 7 giorni si sono allenate N persone», che cambia gradualmente ogni giorno. Ogni dispositivo invia la sola data al massimo una volta ogni 7 giorni, a un'attività; il server conta per giorno e somma gli ultimi 7, senza mai scendere sotto i giocatori della classifica attivi negli stessi giorni. Ogni rete può aggiungere al massimo 60 persone al giorno e 30 all'ora, abbastanza per una sessione di gruppo in una casa di riposo o in un reparto; l'impronta della rete è legata al giorno e cancellata dopo 2 settimane. Il conteggio riparte da zero: finché resta sotto le 20 persone compare la frase senza numero. Informativa privacy, etichetta dell'opzione, guida statica e README aggiornati, in tutte le 12 lingue (#106, #107).

## [0.21.2] - 2026-11-21

### Corretto

- **L'informativa dice che i membri dei gruppi senza risultati restano 30 giorni** (`src/locales/*.ts`): la classifica cancella dopo 7 giorni chi non ha mai inviato risultati, ma non chi fa parte di un gruppo, che resta come gli altri fino a 30 giorni di inutilizzo; l'informativa citava solo i 7 giorni. In tutte le 12 lingue. La documentazione tecnica cita anche la pulizia dei conteggi anonimi settimanali (#103).

## [0.21.1] - 2026-11-21

### Modificato

- **Il conteggio di chi si allena si vede sempre, anche nella pagina di benvenuto** (`src/screens/home.ts`, `src/screens/onboarding.ts`, `src/board.ts`, `src/locales/*.ts`): finché nessuna delle due settimane arriva a 20 persone, al posto del numero compare «👥 Ogni settimana c'è chi si allena con Synapse Dojo: unisciti anche tu!», così un numero piccolo non scoraggia. La riga ora appare anche sotto le etichette della pagina di benvenuto, per chi arriva la prima volta. In tutte le 12 lingue (#96).

### Corretto

- **La guida dice quando i dati escono dal dispositivo** (`src/locales/*.ts`): la FAQ sui dati personali citava solo la classifica; ora elenca anche il trasferimento online e il conteggio anonimo settimanale, e la scheda Impostazioni dice che si può uscire dal conteggio. In tutte le 12 lingue (#97).
- **Base giuridica del conteggio anonimo più precisa** (`src/locales/*.ts`): l'informativa privacy indica lo scopo reale del legittimo interesse, cioè mostrare nella schermata iniziale quante persone si allenano e impedire che il numero venga falsato, invece di un generico «misurare l'uso del gioco». I termini seguono le norme di ogni lingua («base légale» in francese, «legítimo interesse» della LGPD in portoghese, «keberatan» in indonesiano) e in cinese e giapponese la sezione sui dati usa la punteggiatura a larghezza piena (#95).

## [0.21.0] - 2026-11-21

### Aggiunto

- **La schermata iniziale dice quante persone si sono allenate questa settimana** (`functions/api/stats.ts`, `functions/api/ping.ts`, `migrations/0006_community_pings.sql`, `src/screens/home.ts`, `src/board.ts`): una riga sotto gli obiettivi, per esempio «👥 Questa settimana si sono allenate 128 persone», mostra che altri si allenano (riprova sociale). Il numero conta chi si allena, non le visite: una volta a settimana, alla prima attività, il gioco invia al proprio server solo la data di oggi, senza identificativi, nomi o risultati, e il totale non scende mai sotto le persone della classifica che si sono allenate. Sotto le 20 persone compare il totale della settimana scorsa, o nessuna riga, perché un numero piccolo scoraggia invece di motivare. Ogni rete può aggiungere al massimo 150 persone a settimana e 15 all'ora, così una casa di riposo o un ospedale sono contati per intero e un invio ripetuto in automatico no; la rete è conservata solo come impronta cifrata legata alla settimana e cancellata dopo 2 settimane. Si disattiva con «Contami nel totale anonimo della settimana» nelle Impostazioni; l'informativa privacy ha una nuova sezione, in tutte le 12 lingue (#93).

## [0.20.1] - 2026-11-18

### Corretto

- **I nomi dei disegni del Nonogram seguono la lingua dell'app** (`src/exercises/nonogramPuzzles.ts`, `src/exercises/nonogram.ts`, `src/locales/*.ts`): i 124 nomi erano scritti in italiano nel file dei puzzle, quindi il messaggio di vittoria e quello di tempo scaduto mostravano per esempio «Svelato: Ragno!» anche in inglese o in giapponese. Ora sono traduzioni come le figure del Tangram, in tutte le 12 lingue (#90).

## [0.20.0] - 2026-11-18

### Modificato

- **Nonogram e Tangram hanno un limite di tempo** (`src/ctx.ts`, `src/exercises/nonogram.ts`, `src/exercises/tangram.ts`): in allenamento ogni schema va completato entro 3 volte il suo tempo di riferimento, lo stesso che dalla 0.18 decide se una soluzione fa salire di livello: da 78 a 204 secondi nel Nonogram, da 108 a 180 secondi nel Tangram (× 1,4 col ritmo rilassato). Nel Nonogram una barra mostra il tempo; nel Tangram, dopo il Bronzo, il cronometro conta il tempo che resta. Allo scadere la griglia si blocca e compare la soluzione: il disegno svelato nel Nonogram, la sagoma completata nel Tangram. La prova conta come non riuscita, come già accadeva per il livello a una soluzione lenta, quindi la difficoltà adattiva converge come prima. Una soluzione trovata negli ultimi istanti vale anche se la sua animazione supera il limite. Il Neuro Score e la prova guidata restano senza limite. Le istruzioni dei due giochi lo dicono in tutte le 12 lingue (#88).

## [0.19.0] - 2026-11-18

### Modificato

- **Sprint di calcolo ha un limite di tempo** (`src/exercises/math.ts`): in allenamento ogni operazione va risolta entro 8 secondi (11,2 col ritmo rilassato), mostrati da una barra; allo scadere conta come errore e compare il risultato giusto. Il limite è il doppio dei 4 secondi che servono per salire di livello e il punto in cui la scala di velocità del Neuro Score arriva a zero; resta ampio e fisso, perché la pressione del tempo pesa su chi prova ansia per il calcolo, mentre la difficoltà continua ad adattarsi su operazioni e grandezza dei numeri. Il Neuro Score e la prova guidata restano senza limite. Le istruzioni del gioco lo dicono in tutte le 12 lingue (#86).
- **Bibliografia**: aggiunte le fonti di Dinges & Powell (1985), già citata per le mancate risposte del Tempo di reazione, e di Ashcraft & Kirk (2001) (#86).

## [0.18.1] - 2026-11-18

### Modificato

- **Ordinamento carte: almeno 3 secondi per carta** (`src/exercises/sorting.ts`): il tempo per carta scende ora da 5,5 a 3 secondi invece che a 2,2, circa il 7% in meno a ogni livello, così ogni livello resta più difficile del precedente. Il Wisconsin Card Sorting Test a cui si ispira non ha limite di tempo, e sotto i 3 secondi un errore nasceva sempre più dalla fretta che dalla perseverazione su una regola superata, che è ciò che il gioco misura. Chi era già ai livelli alti troverà un po' più di tempo e salirà di livello. Il Neuro Score, che concede 60 secondi, non cambia (#84).

## [0.18.0] - 2026-11-18

### Modificato

- **Il tempo conta per salire di livello nei rompicapo senza limite** (`src/ctx.ts`, `src/exercises/tangram.ts`, `src/exercises/nonogram.ts`, `src/exercises/crackTheCode.ts`): in allenamento una soluzione di Tangram, Nonogram o Decifra il Codice fa salire il livello solo se arriva entro 3 volte il tempo di riferimento del puzzle, lo stesso già usato per il bonus di rapidità. Il puzzle non viene mai interrotto e una soluzione lenta resta «risolta»; prima chi risolveva con molta calma saliva comunque, e il livello misurava la pazienza oltre all'abilità. Il Neuro Score non cambia. In simulazione l'accuratezza resta sull'obiettivo (72–76%) e solo i giocatori molto lenti si assestano circa mezzo livello più in basso. In Tangram le fasce Oro/Argento/Bronzo si allargano col ritmo rilassato (#82).
- **Tempo di reazione registra le mancate risposte** (`src/exercises/reaction.ts`): se lo schermo verde non viene toccato entro 2 secondi (2,8 col ritmo rilassato) la prova finisce come «Tempo scaduto», come i lapsus del Psychomotor Vigilance Task. Prima la prova restava in attesa all'infinito. La mancata risposta conta come errore per il livello ma non entra nella media né nel record (#82).

## [0.17.3] - 2026-11-16

### Sicurezza

- **Limiti ai caricamenti del trasferimento online** (`functions/api/transfer.ts`, `migrations/0005_transfer_limits.sql`): caricare un salvataggio per il trasferimento con codice non richiede un account, e ogni salvataggio può arrivare a circa 1,8 MB, quindi un solo script poteva riempire in pochi minuti il database della classifica e bloccare ogni scrittura, punteggi compresi, fino alla pulizia notturna. Ora i trasferimenti in attesa possono occupare in tutto al massimo 100 MB, e ogni rete può caricare al massimo 5 salvataggi all'ora (per IPv6, l'intero blocco /64); oltre, il server risponde «riprova tra un'ora», in tutte le 12 lingue. I controlli avvengono prima di leggere il caricamento. Per contare i caricamenti il database conserva un'impronta cifrata e non reversibile della rete, mai l'indirizzo IP, cancellata insieme al trasferimento; la pagina privacy e la schermata privacy dell'app lo spiegano. Chi passa a un nuovo dispositivo non incontra mai nessuno dei due limiti (#80).

## [0.17.2] - 2026-11-15

### Sicurezza

- **«Salva come» sicuro nella schermata WebView di Android** (`scripts/android-webview/WebViewActivity.java`): quando la pagina salva un file (esportazione dei progressi, promemoria del calendario, cartolina), l'app ora scrive solo su un indirizzo che la schermata «Salva» di sistema può davvero restituire: un documento `content://` di un provider esterno all'app, senza `..` nel percorso. Prima l'indirizzo scelto dal file manager era usato così com'era, e un'app malevola spacciata per file manager poteva far sovrascrivere all'app i propri file privati. Inoltre il file viene troncato quando è sovrascritto. Anche il nome di un file condiviso, mandato dalla pagina, conserva solo l'ultima parte, rifiuta `..` e deve restare nella cartella dei file condivisi. Risolve gli avvisi CodeQL `java/android/unsafe-content-uri-resolution` e `java/path-injection`. App Android versione 0.17.2, codice 4 (`b7f7492`).

## [0.17.1] - 2026-11-15

### Modificato

- **Rifinitura grafica di home, palestra e pagina di benvenuto** (`src/style.css`): titoli bilanciati e paragrafi senza parole isolate, titolo della pagina di benvenuto più grande e compatto, cifre a larghezza fissa per XP e serie; sui telefoni il pulsante della guida nella pagina di benvenuto sta su due righe invece di tre. Con il mouse le card del menu e degli esercizi si sollevano leggermente e i pulsanti principali si illuminano; chi usa la tastiera vede un anello di focus chiaro. La pagina di benvenuto compare con una breve dissolvenza, assente con «riduci animazioni». Le modifiche sono solo CSS ed escludono i giochi; colori di sfondo e app Android invariati (`7898d83`).

## [0.17.0] - 2026-11-14

### Aggiunto

- **App Android anche senza Chrome** (`scripts/android-webview/`, `scripts/patch-android.mjs`, `npm run android:patch`): sui telefoni privi di un browser capace di aprire la Trusted Web Activity (per esempio i Huawei senza servizi Google, o le installazioni da AppGallery e Uptodown) l'app non apre più una scheda del browser con la barra dell'indirizzo, ma mostra il sito a schermo intero in una propria schermata WebView, con lo stesso aspetto che ha su Google Play. La schermata aggiunge ciò che un WebView non fa da sé: scelta del file per importare un salvataggio, salvataggio dei file creati dalla pagina (esportazione dei progressi, promemoria del calendario, cartolina da condividere) con la schermata «Salva» di sistema, pannello di condivisione di sistema, vibrazione, tema chiaro/scuro del telefono, barre di sistema del colore della pagina (anche con lo schermo «edge-to-edge» di Android 15+), tasto Indietro e apertura fuori dall'app dei link verso altri siti. Dove Chrome c'è, l'app continua a usare la Trusted Web Activity: per chi la installa da Google Play non cambia nulla. Il sito non è stato modificato. Versione Android 0.17.0, codice 3; guida [`docs/android.md`](docs/android.md) aggiornata con la procedura e gli altri store.

### Modificato

- **Barre di sistema dell'app Android dello stesso colore dello sfondo** (`android/twa-manifest.json`, pagine HTML): barra di stato e barra di navigazione passano dal viola allo sfondo del sito (`#F4F5FB` chiaro, `#11121A` scuro), e le pagine dichiarano un `theme-color` per ciascun tema (`44a1617`).
- **Link reali a guida, privacy e licenza nel footer della home** (`src/screens/onboarding.ts`): prima erano pulsanti JavaScript che i motori di ricerca non seguono; il clic normale continua ad aprire la schermata interna (`eeee149`).

## [0.16.0] - 2026-11-11

### Aggiunto

- **Preparazione dell'app Android** (Trusted Web Activity con Bubblewrap): la configurazione `android/twa-manifest.json` (pacchetto `com.synapsedojo.app`), il file Digital Asset Links `public/.well-known/assetlinks.json` con le impronte SHA-256 della chiave di caricamento e della firma di Google Play e servito come JSON senza cache (`public/_headers`), e la guida passo-passo [`docs/android.md`](docs/android.md) dalla chiave di firma alla pubblicazione su Google Play. La chiave di firma, i pacchetti `.aab`/`.apk` e il progetto Android generato sono esclusi da git. Il sito resta l'unica fonte: ogni deploy aggiorna anche l'app (`12ed725`, `fb3b169`).
- **Icone PNG** (`public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, generate da `icon.svg` con `scripts/make-icons.mjs`): il manifest ora distingue le icone «any» da quella «maskable», a tutto campo con il disegno nella zona sicura, così i launcher Android non tagliano i bordi. Il manifest dichiara anche `id`, `lang`, `categories` e `prefer_related_applications`; indirizzo iniziale, ambito e modalità di visualizzazione non cambiano (`12ed725`).

## [0.15.1] - 2026-11-11

### Modificato

- **Lingua iniziale dal dispositivo** (`src/i18n.ts`, `src/storage.ts`): alla prima visita l'app parte nella lingua preferita del dispositivo se è tra le 12 supportate («it-IT» → italiano), e solo altrimenti in inglese. Chi ha già un salvataggio mantiene la lingua scelta (`17079a2`).

### Corretto

- **Anagrammi con parole inglesi a interfaccia italiana**: un'app partita in inglese e tradotta in automatico da Chrome mostrava l'interfaccia in italiano ma tessere e soluzioni della lista inglese (es. FLAME). Le pagine ora dichiarano `translate="no"` e `<meta name="google" content="notranslate">`, così il traduttore del browser non maschera più la lingua reale dei giochi (`17079a2`).

## [0.15.0] - 2026-11-10

### Modificato

- **Guida riprogettata** (`src/screens/guide.ts`): non più un unico lungo muro di testo ma cinque schede (Inizia, Scienza, Giochi, App, FAQ) con una barra fissa in alto, un'intestazione a gradiente con i numeri chiave e un indicatore «sezioni esplorate» che suona a ogni nuova scheda e festeggia con i coriandoli quando le hai viste tutte. I dettagli restano chiusi finché non li tocchi; i giochi si filtrano per abilità e dalla guida in app parte subito la prova di un esercizio («Prova ora»). Animazioni disattivate con «riduci movimento».
- **Nuova scheda Scienza**: sei principi su cui si basa l'app (neuroplasticità, difficoltà ottimale, spaziatura, dopamina ed errore di previsione, sonno, stile di vita), ognuno con cosa significa in Synapse Dojo e il link DOI allo studio (Draganski 2004, Wilson 2019, Cepeda 2006, Schultz 1997, Diekelmann & Born 2010, Lancet Commission 2024, FINGER 2015), più un riquadro «Cosa aspettarsi davvero» sui limiti del trasferimento (Simons 2016, Sala 2019). Testi in 12 lingue; tolte le chiavi della vecchia guida non più usate.
- **Basi scientifiche riviste** (`docs/basi-scientifiche.md`, `docs/scientific-foundations.md`): ogni link DOI, PMID e PMC verificato su Crossref e PubMed. Corretti sei riferimenti sbagliati o inesistenti (Danek 2014, Batenburg & Kosters 2009 e 2012, Pertzov 2012, Novick & Sherman 2003, Schultz 2015), due link non più raggiungibili (Trick 2005, Repp 2006), quattro titoli e le citazioni assenti dalla bibliografia. Lampit 2014 è riportato per intero: l'allenamento a casa senza supervisione non ha mostrato benefici significativi, e più di tre sessioni a settimana non hanno fatto meglio di tre o meno.
- **Nessuna affermazione non sostenuta dalle prove**, nell'app (12 lingue), nei README, nelle pagine web e nel registro: avvertenza «non è un dispositivo medico»; limiti di ACTIVE, NeuroRacer ed EndeavorRx resi espliciti; tolte le affermazioni su rilascio di dopamina o aree cerebrali nei giochi; tolta l'«abitudine consolidata» a 21 giorni (Lally 2010 ha trovato una mediana di 66 giorni). Gli inviti alla serie sono ora condizionali («Se ti alleni oggi…»), la guida dice che due o tre sessioni a settimana bastano e il pulsante «Potenzia» dei progressi ora è «Allenati».
- **Informativa privacy completata** (12 lingue, `privacy.html`, README): il trasferimento online è indicato, insieme alla classifica, tra i due casi facoltativi in cui i dati lasciano il dispositivo, e sono nominati i servizi di Cloudflare (hosting, statistiche di visita, Turnstile); ultimo aggiornamento 10 novembre 2026.

## [0.14.1] - 2026-11-09

### Corretto

- **Classifica bloccata da 2048** (`server/board.ts`): il server accettava solo identificativi di esercizio fatti di lettere, quindi rifiutava `game2048`. Dopo una partita a 2048 ogni invio della settimana veniva respinto per intero (il riepilogo contiene tutti gli esercizi giocati) e il giocatore restava fermo in classifica fino al lunedì; anche la classifica «livello migliore» di 2048 dava errore. Ora gli identificativi possono contenere cifre, e il limite di esercizi per invio ha margine (64) per i giochi futuri.
- **Anagrammi, «Rimescola lettere»**: il pulsante e il tasto Spazio azzeravano le lettere scelte ma non cambiavano l'ordine delle tessere. Ora le rimescolano davvero, in un ordine sempre diverso da quello a schermo e mai già risolto.
- **Serie di giorni**: se ieri era stato saltato, la Home mostrava la serie a zero fino al primo esercizio di oggi, quando il giorno di riposo settimanale la faceva ricomparire. Ora resta visibile finché il giorno di riposo può ancora salvarla.
- **Importazione**: importare un salvataggio che non aveva mai aderito alla classifica (per esempio un vecchio backup) toglieva in silenzio il dispositivo dalla classifica. Ora l'adesione del dispositivo viene mantenuta. I file modificati a mano con campi di tipo sbagliato (`bestFrom`, `bestStreak`, `plan.done`…) vengono rifiutati invece di bloccare una schermata; un livello salvato fuori scala viene riportato nei limiti dell'esercizio.
- **Trasferimento online**: il salvataggio veniva inviato indentato e con un limite di 512 KB, superabile dopo qualche mese di allenamento quotidiano (l'errore mostrato era generico). Ora è compatto e il limite è 1,8 MB, controllato in byte rispetto al limite di D1.
- **Ordinamento di carte**: istruzioni e documentazione dicevano che dal livello 6 il cambio di regola non è annunciato, ma il gioco lo annunciava sempre e teneva la regola evidenziata. Ora dal livello 6 il cambio va notato da soli e la regola va tenuta a mente, come nel test originale (🤫 nell'etichetta del livello). Tolto dal messaggio di serie completata un «+150 XP» che non veniva assegnato.
- **Bonus rapidità**: negli esercizi con finestra di risposta (Flanker, Go/No-Go, Stroop, Doppia regola, Interferenza multipla, Riflesso a scelta) scattava a ogni sessione, perché il confronto era con una soglia fissa di 3 secondi. Ora va alle sessioni risolte in media entro il 65% del tempo concesso, così torna a essere un premio per una giornata veloce; dove la velocità non dipende dal giocatore non viene più assegnato.
- **Go/No-Go**: la prova guidata poteva non mostrare nessun segnale di stop (6 prove al 20%); ora ne mostra sempre due.
- **Memoria delle storie**: una risposta sbagliata presa da un'altra scena poteva comparire due volte tra le opzioni.
- **Nonogram**: uscire durante l'animazione di vittoria lasciava un errore non gestito in console.
- Commenti e testi che parlavano di 90 giorni di inattività per la classifica (sono 30).

### Aggiunto

- **Home, prima del primo esercizio del giorno**: a quanti giorni salirà la serie allenandosi oggi e il bonus di bentornato (+15 XP), in 12 lingue.
- **Informativa privacy**: nuova sezione sul trasferimento online facoltativo (cosa viene salvato sul server, per quanto, e chi può leggerlo), in 12 lingue.
- Documentazione scientifica e README aggiornati (Ordinamento di carte, bonus rapidità, trasferimento, pulizia notturna); tolte tre righe ripetute dall'albero dei sorgenti nel README.

## [0.14.0] - 2026-11-09

### Corretto

- **Motore adattivo, sessioni brevi** (`src/adaptive.ts`): nei giochi con poche prove per sessione il livello successivo era calcolato escludendo l'ultima risposta e togliendo un quarto di livello di riscaldamento, che annullava il piccolo passo in salita. **Decifra il Codice** (una prova per sessione) scendeva così di 0,25 livelli a ogni sessione anche vincendo, e in simulazione (300 giocatori × 60 sessioni) restava bloccato al livello 1 con il 99,9% di successi. Ora la soglia include il livello dopo l'ultima risposta e le sessioni con meno di 8 risposte ripartono esattamente da dove si sono fermate: Decifra il Codice converge al 77% di successi (obiettivo 80%).
- **Nonogram e Tangram**: forzavano la partenza rapida a ogni sessione, contro quanto documentato, e in simulazione tenevano i giocatori al 59% di successi invece del 75% previsto (troppo difficile). Ora la partenza rapida vale solo nella prima sessione, come negli altri giochi, e il successo converge al 75%.
- **Memoria di carte**: l'efficienza era calcolata rispetto a una mossa per coppia, impossibile senza fortuna: anche giocando con memoria perfetta si otteneva circa il 60% e il livello non poteva mai salire. Ora l'efficienza è misurata rispetto alle mosse attese con memoria perfetta (circa 1,61 per coppia, Velleman & Warrington 2013); si sale sotto 1,25 volte quel valore e si scende oltre 1,8 volte. Scoprire carte nuove non conta più come errore (contava per la soglia del bonus rapidità, che quindi non scattava quasi mai): sbagliare è solo dimenticare una carta già vista. Eliminati i suoni doppi a ogni coppia e il tempo di risposta errato usato per il bonus.
- **Lettura veloce**: il bonus rapidità veniva aggiunto anche al Neuro Score, che deve restare confrontabile tra esercizi.
- **Scelta rapida e Go/No-Go**: nei turni «non toccare» riusciti veniva registrato come tempo di risposta l'intera finestra di attesa, falsando il bonus rapidità.
- **Tangram**: uscendo a metà schema il cronometro continuava a girare in background.
- **Traguardi**: rimossa una stima approssimativa dei bonus rapidità ricavata dal testo dei risultati, che poteva far salire e poi scendere il progresso; icone dei traguardi rese tutte diverse (⚡, 🥋 e 🌌 erano ripetute).
- **Documentazione**: 2048 arriva al tassello 2048 (non 4096) e ha il blocco di pietra ai livelli 9 e 10 (non 8 e 10).
- **Tangram in 10 lingue**: descrizione, spiegazione, esempio, messaggi di gioco, pulsanti, 49 nomi di figure e il traguardo «Maestro del Tangram» erano rimasti in inglese in spagnolo, portoghese, francese, tedesco, russo, cinese, giapponese, hindi, arabo e indonesiano; ora sono tradotti (compreso il pulsante «Flip ⇄»). In italiano «pts tempo» diventa «punti tempo».

### Aggiunto

- **Istruzioni passo-passo per tutti i 40 giochi**: un riquadro «Come si gioca» con 3–4 passi numerati (cosa appare, cosa fare, cosa conta come errore, come cambia la difficoltà) nella scheda introduttiva e nella guida, in tutte le 12 lingue (principio di segmentazione, Mayer 2009).
- **Anagrammi a tempo e barra di scorrimento**:
  - Limite di tempo dinamico per prova (16–30 s calcolato sulla lunghezza della parola, esteso a 26–42 s con ritmo rilassato) visualizzato da una barra di avanzamento fluida con indicatore di urgenza negli ultimi secondi.
  - Elimina il blocco cognitivo a tempo infinito (*Einstellung effect* / impasse; Smith & Blankenship 1991, Novick & Sherman 2003) che causava frustrazione sui livelli più alti.
  - Verifica attiva delle ipotesi senza abortire la prova: comporre una parola non valida fornisce un riscontro aptico/visivo immediato e resetta le tessere consentendo nuovi tentativi fino allo scadere del tempo.
  - Rivelazione chiara della parola bersaglio su timeout negli slot per garantire chiusura cognitiva e apprendimento lessicale prima della discesa adattiva.
  - Supporto completo per tastiera fisica (digitazione diretta, Backspace, Spazio per rimescolare, Esc/Canc per azzerare).
  - Sessioni snelle ricalibrate a 8 prove (1,5–2,5 minuti), allineate al ritmo dell'intero catalogo.
- **Lettura veloce adattiva**: era l'unico gioco senza livelli. Ora il livello fissa un ritmo di lettura ad alta voce da raggiungere (90 → 180 parole al minuto), mostrato da una barra «lepre» che si svuota al ritmo obiettivo. Si sale capendo il testo e battendo la barra, si scende con una risposta sbagliata: la comprensione viene sempre prima. Nel Neuro Score si legge al proprio ritmo.
- **Ricompense che fanno tornare**:
  - **Moltiplicatore di serie**: +10% di XP per ogni giorno consecutivo di allenamento, fino a +50% (avversione alla perdita, Kahneman & Tversky 1979; pratica distribuita, Cepeda et al. 2006).
  - **Bonus di bentornato**: +15 XP per il primo esercizio della giornata.
  - **Sinapsi d'oro**: circa un esercizio su cinque assegna a sorpresa 15–50 XP con una carta dorata animata (ricompensa variabile: Schultz 1998; Fiorillo, Tobler & Schultz 2003), più il nuovo traguardo *Sinapsi d'oro* (3 bonus trovati).
  - **Quasi record**: «A soli N punti dal tuo record!» quando il punteggio resta entro 5 punti dal migliore.
  - **Gancio per domani**: a fine allenamento, quanti giorni raggiungerà la serie tornando domani.
- Documentazione scientifica: aggiunti il Tangram (mancava dal catalogo), la regola delle sessioni brevi, le nuove ricompense e 5 nuovi riferimenti; nella versione inglese anche 6 riferimenti presenti solo in quella italiana.

## [0.13.4] - 2026-11-09

### Aggiunto

- **Nuovo esercizio "Memoria di carte" (`memoria`)**:
  - Implementazione completa del classico gioco di memoria a coppie di carte coperte (*Pelmanism / Concentration*), portando il catalogo di Synapse Dojo a **40 giochi ufficiali** (4 nel dominio Memoria Episodica).
  - **Riferimenti di progettazione**: ispirato al paradigma dell'associazione congiunta *What-Where binding* (Ungerleider & Mishkin, 1982; Pertzov et al., 2012), alla memoria relazionale (Eichenbaum, 2004) e all'interferenza proattiva (Postle et al., 2004; Jonides & Nee, 2006).
  - **Riscontri ludici**: animazioni 3D realistiche di rotazione delle carte con prospettiva, riscontri visivi dorati al match con particelle e coriandoli, notifiche fluttuanti di combo (*DOPPIO MATCH!*, *INARRESTABILE!*), rintocchi armonici su scala pentatonica ascendente (`sfx.ok`) e fanfara trionfale al completamento del tavolo.
  - **Difficoltà adattiva a 10 livelli**: da 3 coppie (6 carte, 3×2) per principianti fino a 18 coppie (36 carte, 6×6) per maestri, calibrata sulla regola dell'85% di accuratezza (Wilson et al., 2019; Kaernbach, 1991).
  - **6 mazzi tematici ad alto contrasto**: animali, cosmo, golosità, avventura, musica e simboli geometrici astratti (questi ultimi ad alto carico di interferenza visiva per allenare la discriminazione fine).
  - **Integrazione completa con la progressione**: punteggio 0–100 pesato sull'efficienza delle mosse, bonus di velocità additivo e non punitivo (fino a +10 punti e +10 XP per risposte rapide ed efficienti), modalità prova guidata e supporto per il Neuro Score quotidiano.
  - **Localizzazione integrale**: testi e descrizioni tradotti e verificati al 100% in tutte le 12 lingue supportate.

## [0.13.3] - 2026-11-08

### Sicurezza

- **Risoluzione avviso CodeQL #3 (`js/insecure-randomness` / CWE-338)**:
  - Adottata la Web Crypto API (`crypto.getRandomValues`) nelle funzioni di generazione casuale fondamentali (`secureRandom`, `rand`, `pick`, `shuffle`) in `src/dom.ts` e in `wordNear` (`src/i18n.ts`), eliminando `Math.random` per la selezione e permutazione di sequenze.
  - Sostituito `Math.random` in `check-anagrams.mjs` con `node:crypto` (`randomInt`), e negli esercizi `tangram` (generazione ID e rotazione pezzi), `path`, `sorting` e `dualTask`.
  - Rafforzata la validazione dei token del profilo (`board.secret`) in `src/storage.ts` con espressione regolare rigorosa conforme alle specifiche del server (`/^[A-Za-z0-9_-]{30,60}$/`).

## [0.13.2] - 2026-11-08

### Aggiunto

- Revisione della difficoltà e del ritmo per **Tangram**:
  - **Cronometro visivo e barra a fasce dinamiche (Oro / Argento / Bronzo / Standard)**: introdotto un timer attivo a schermo con monitoraggio millisecondo per millisecondo; completare lo schema nella fascia Oro conferisce il massimo punteggio e sblocca il bonus rapidità (+10 XP) secondo la teoria della velocità di elaborazione visuo-spaziale (Salthouse, 1996; WAIS-IV Block Design).
  - **Sagoma cieca monolitica (*True Blind Silhouette*)**: disattivata l'evidenziazione magnetica `.target-ready` durante il drag e rimosse le linee interne di giunzione della sagoma; il giocatore deve operare una vera scomposizione parte-tutto (*Part-Whole Decomposition*, Shepard & Metzler, 1971) analizzando la figura senza radar o suggerimenti di forma.
  - **Pezzi distrattori (*Decoy Pieces*) nei livelli 5–8**: aggiunti pezzi geometrici extra nel vassoio che non appartengono alla figura, così il giocatore deve capire quali pezzi usare e quali scartare.
  - **Sistema anti-bruteforce**: tracciamento dei tentativi a vuoto e feedback sobrio (`Nessun incastro valido qui`) per scoraggiare i click casuali impulsivi e premiare la simulazione mentale preventiva.

## [0.13.1] - 2026-11-08

### Modificato

- Risolti i duplicati di icone tra i giochi del catalogo per garantire un'icona univoca e caratterizzante a ogni gioco ed elemento dell'interfaccia:
  - **Radar** (`radar`): icona aggiornata a `📡` (antenna radar per il tracciamento di bersagli multipli in movimento), risolvendo la collisione con **Test di Flanker** che mantiene l'icona `🎯` (attenzione selettiva e inibizione).
  - **Span di Cifre** (`span`): icona aggiornata a `🧮` (abaco per la memoria di lavoro numerica diretta e inversa), risolvendo la collisione con **Sentiero dei numeri** (`🔢`).
  - **Sprint di Parole** (`fluency`): icona aggiornata a `💬` (linguaggio e produzione lessicale rapida), risolvendo la collisione con **Griglia di luci** (`💡`).
  - Aggiornate le tabelle di riferimento in `README.md` e `README.it.md` per riflettere le 39 icone univoche.

## [0.13.0] - 2026-11-08

### Aggiunto

- Trasferimento completo del profilo e sincronizzazione temporanea su cloud tra dispositivi:
  - Aggiunto salvataggio temporaneo nel database online D1 (`temp_transfers`) con generazione di codice univoco di 8 caratteri (`XXXX-XXXX`, es. `K9XP-4M2J`) privo di simboli ambigui.
  - Aggiunti pulsanti dedicati per copia rapida del codice, copia del link diretto (`?transfer=CODICE`) e condivisione nativa (WhatsApp, Telegram, ecc.).
  - Aggiunto pop-up di importazione tramite codice con anteprima in tempo reale del profilo (nome, nickname della classifica, esercizi svolti, livelli e data ultima attività) prima della conferma.
  - Tutela della privacy: i record temporanei online vengono cancellati istantaneamente non appena l'importazione è completata con successo, e i codici scaduti (>24 ore) vengono eliminati dalla pulizia notturna automatica.
  - Aggiunta scorciatoia per l'importazione rapida direttamente dalla schermata di benvenuto iniziale (Onboarding).
  - Localizzate tutte le schermate e messaggi di errore nelle 12 lingue supportate.

### Corretto

- Conservazione integrale di tutti i dati del profilo locale durante l'esportazione e l'importazione:
  - Corretti `exportJson()`, `parseSave()` e `store.replace()` per includere e ripristinare le credenziali della classifica (`board.id`, `board.secret`, `board.nameCode`, `board.ageBand`) e gli inviti dei gruppi.
  - Spostando il file di salvataggio su un altro dispositivo o browser, il giocatore riprende fedelmente il proprio nickname, la posizione nella classifica settimanale e la gestione dei propri gruppi senza perdere nulla.

## [0.12.34] - 2026-11-08

### Modificato

- Ricalibrazione della durata e della progressione adattiva di **Tangram**:
  - Incrementato il numero di schemi per partita da 2 a 3 nella modalità allenamento (`ctx.count(3, 2, 1)`: 3 in allenamento, 2 nel controllo giornaliero, 1 in pratica/tutorial) in risposta all'aumentata fluidità dei controlli e all'immediatezza degli incastri.
  - Aggiornato l'intervallo stimato a `minutes: [1.5, 2.5]`.
  - Calibrata la scala adattiva su target di convergenza `0.75` (allineata a `nonogram`, `stories` e `game2048`), garantendo una progressione fluida con 3 schemi: 3 risoluzioni pulite avanzano di livello, 2 consolidano la soglia senza penalizzazioni eccessive.
  - Verificato il benchmark per il calcolo del bonus rapidità (+10 XP e bonus al punteggio), che misura la media di tempo a schema risolto ed elargisce premi gratificanti ai giocatori svelti.

## [0.12.33] - 2026-11-08

### Modificato

- Risolto il conflitto visivo di icona tra la **Palestra** e il gioco **Tangram**:
  - Assegnata alla **Palestra** e alla scheda **Esercizi** nei progressi l'icona dedicata `🥋` (Dojo / divisa di allenamento mentale), che rafforza l'identità del brand Synapse Dojo e si armonizza con la card Allenamento (`🏋️`), la Guida e l'Onboarding.
  - Mantenuta per **Tangram** l'icona `🧩` (tessera di incastro / puzzle), coerente con il badge *Maestro del Tangram*.
  - Aggiornati i file `README.md`, `README.it.md`, `onboarding.ts` e le 12 localizzazioni con l'icona `🥋` e il conteggio ufficiale a 39 esercizi.

## [0.12.32] - 2026-11-08

### Modificato

- Risolti i 7 problemi segnalati nel gioco **Tangram** con revisione geometrica, ergonomica e del ritmo delle ricompense:
  - **Scala pezzi 1:1 e visibilità vassoio**: ingranditi i pezzi nel vassoio (da 54px a 72px) con viewBox compatto (`-52 -52 104 104`) riducendo il divario di scala rispetto alla sagoma; durante il drag il pezzo clonato segue il cursore a dimensione reale 1:1 (96px, 1 SVG unit = 1 CSS px) incastrandosi visivamente a pennello sul bersaglio.
  - **Eliminazione sobbalzi e spostamenti di layout**: rimosse le animazioni e i salti `translateY` che destabilizzavano la struttura durante la rotazione; la rotazione aggiorna direttamente in-place la trasformazione SVG del poligono (`transform="scale(...) rotate(...)"`) senza distruggere o rigenerare il DOM della scacchiera; ancoraggio superiore in `.stage-tangram` e mantenimento dello spazio del pulsante flip con `visibility: hidden` per garantire stabilità millimetrica a schermo.
  - **Correzione geometrica e incastro chiaro (Barca e tutti i pezzi)**: rigenerati tutti gli schemi eliminando 72 distorsioni geometriche del generatore precedente (es. ipotenusa e cateti dei triangoli MT/LT non ortogonali o deformati); corretti i vertici canonici del parallelogramma centrato `PR`; implementato il punto di snap in coordinate SVG con tolleranza generosa (58 unità) e feedback luminoso di orientamento (`.tangram-slot-hint-glow`), che mostra esattamente la sagoma desiderata in caso di angolazione errata eliminando i tentativi alla cieca.
  - **Durata partita calibrata (2 schemi)**: ridotto il numero di schemi per sessione da 3 a 2 (1 in pratica/controllo), portando la durata della sessione a ~1.5 minuti in linea con tutti gli altri esercizi del dojo.
  - **Bonus rapidità XP e punteggio**: ricalibrato il benchmark di velocità per livello (`18s + 6s per pezzo`) e collegato al sistema globale `ctx.withTimeBonus` e `ctx.isSpeedBonus` per premiare le risoluzioni rapide con +10 XP e bonus al punteggio.
  - **80 schemi matematicamente certificati**: generata una libreria di 80 schemi convalidate geometricamente (10 schemi unici per livello su tutti gli 8 livelli, da 3 a 7 pezzi), con traduzione dei nomi in tutte le 12 lingue ufficiali.
  - **Controlli intuitivi e fluidi**: aggiunta rotazione fluida con rotellina del mouse (Wheel) e tasto destro del mouse, feedback magnetico verde in tempo reale durante il trascinamento (`.tangram-slot.target-ready`), e selezione rapida da tastiera (1-4, A/D, frecce, Spazio).

## [0.12.31] - 2026-11-08

### Modificato

- Risolto il conflitto visivo di icone nella schermata Palestra tra **Tangram** e **L'intruso**:
  - Assegnata a **L'intruso** l'icona dedicata `🔍` (lente di ingrandimento / rilevamento anomalie), perfetta per rappresentare la ricerca dell'elemento outlier che viola la regola geometrica condivisa ed evitando la duplicazione dell'icona generale dell'area Ragionamento (`🧩`).
  - Mantenuta per **Tangram** l'icona iconica `🧩` (tessera di puzzle / incastro), coerente con la natura del celebre rompicapo a 7 pezzi e con il badge *Maestro del Tangram*.
  - Aggiornati i file `README.it.md` e `README.md` con il conteggio a 39 esercizi e l'inserimento formale di Tangram nell'area Spaziale.

## [0.12.30] - 2026-11-08

### Ottimizzato

- Potenziamento della memoria anti-ripetizione del gioco **Tangram**:
  - Verifica della persistenza degli schemi proposti in `localStorage` (`synapse_tangram_recent_puzzles`) con sliding window a 30 elementi per prevenire la riproposta di puzzle recenti, allineato alle logiche di `nonogram`, `towers`, `stories` e `reading`.
  - Introduzione del riciclo ordinato LRU (*Least Recently Used*): quando tutti gli schemi di un dato livello sono già stati giocati nelle ultime sessioni, il sistema privilegia gli schemi visti più indietro nel tempo invece di effettuare un sorteggio casuale.
  - Esclusione della modalità pratica/tutorial (`ctx.practice`) dal salvataggio nella cronologia recente per evitare di inquinare la memoria di rotazione delle sessioni reali.

## [0.12.29] - 2026-11-08

### Modificato

- Riprogettazione radicale della sfida cognitiva del gioco **Tangram**:
  - Trasformazione della sagoma bersaglio in una **silhouette piena ("sagoma pura")**: eliminate tutte le linee guida interne tratteggiate e gli indicatori visivi di hover/trascinamento che suggerivano la posizione dei pezzi durante il gioco effettivo.
  - Ripristino della reale complessità della scomposizione parte-tutto (*Wagemans et al., 2012; Shepard & Metzler, 1971*): il giocatore deve dedurre mentalmente la disposizione geometrica interna, orientare i tan e incastrarli senza "spoiler".
  - Sistema di feedback intelligente e non invasivo: toccare o rilasciare un pezzo sulla silhouette fornisce indicazioni precise ma sfidanti (distingue se il pezzo è errato o se la forma è corretta ma l'orientamento è da ruotare).
  - Modalità tutorial guidata preservata: le linee guida tratteggiate rimangono visibili esclusivamente nella modalità pratica/tutorial iniziale per facilitare l'onboarding dei nuovi giocatori.
  - Aggiornamento della descrizione dell'esercizio e dell'esempio pratico e sincronizzazione di tutte le nuove stringhe di feedback nelle 12 lingue supportate.

## [0.12.28] - 2026-11-08

### Aggiunto

- Nuovo gioco cognitivo **Tangram** (#39) nel dominio Visuo-Spaziale:
  - Ispirato ai paradigmi di ricerca sulla rotazione mentale (*Shepard & Metzler, 1971*) e sulla scomposizione parte-tutto (*Wagemans et al., 2012*).
  - "Game Feel" (*Juice*, Swink 2008): incastro magnetico con suono ligneo tattile (`clack`) e feedback aptico, scala musicale pentatonica ascendente ad ogni pezzo posizionato, fanfare di vittoria con esplosione di particelle/coriandoli (`burstConfetti`) e svelamento della figura tematica.
  - Doppia modalità di interazione senza attrito: tocca per selezionare, ruota (↺ -45° / ↻ +45°) e tocca lo slot per incastrare, oppure trascina liberamente (Drag & Drop) con snap magnetico automatico; pieno supporto tastiera (frecce, A/D, R, Spazio, Invio, H, Z).
  - Sistema di difficoltà adattiva a scala (*Kaernbach 1991; Wilson et al. 2019 "85% rule"*): 8 livelli progressivi da 3 a 7 pezzi (tan) con una ricca libreria di 48 schemi geometrici certificati (animali, oggetti, personaggi, architetture e forme classiche).
  - Integrazione completa con le logiche di Synapse Dojo: sessioni bilanciate (1,5–2 minuti), bonus tempo e bonus velocità (+XP), memoria anticiclica recente (`synapse_tangram_recent_puzzles`) per evitare ripetizioni, badge di maestria dedicato *Maestro del Tangram* (livello 6) e localizzazione integrale in tutte le 12 lingue dell'app.

## [0.12.27] - 2026-11-08

### Aggiunto

- Riprogettazione modulare della pagina Progressi:
  - Suddivisione dell'esperienza in 4 sezioni tematiche ad accesso rapido (`Panoramica`, `Esercizi`, `Costanza`, `Traguardi`) tramite barra a schede segmentata sticky, eliminando lo scroll infinito e azzerando il carico cognitivo estraneo (*Extraneous Cognitive Load*, Sweller 1988; Cowan 2001; Miller 1956).
  - Sezione *Panoramica*: cruscotto riassuntivo con statistiche visive immediate (serie attiva, sessioni totali, traguardi sbloccati), barra XP, banner d'azione per il Neuro Check del giorno, modulo *Prossimi Traguardi* (le 3 medaglie più vicine; gradiente dell'obiettivo, Hull 1932; Kivetz et al. 2006) e grafico radar con evidenziazione del punto di forza e opportunità di crescita con pulsante rapido di allenamento.
  - Sezione *Esercizi & Competenze*: catalogazione a schede dei 38 compiti filtrabile per dominio cognitivo e per stato (giocati / da provare) con sparkline cronologico a 20 punti, livello, record e pulsante interattivo *▶ Gioca* per avviare subito la pratica con ritorno automatico alla schermata dei progressi.
  - Sezione *Costanza & Abitudini*: calendario visivo delle ultime 4 settimane, obiettivo settimanale condivisibile, riepilogo metriche di regolarità e breve spiegazione della pratica distribuita (*Spacing Effect*, Cepeda et al. 2006).
  - Sezione *Traguardi & Medaglie*: Trophy Room completa con oltre 50 traguardi, barra di completamento master e filtri dedicati (*Tutti*, *In arrivo*, *Sbloccati*, *Da sbloccare*) per sfruttare l'effetto Zeigarnik (1927) e di progresso dotato (Nunes & Drèze 2006).
  - Localizzazione integrale dei nuovi componenti e comandi in tutte le 12 lingue (`en`, `it`, `es`, `fr`, `de`, `pt`, `ru`, `zh`, `ja`, `ar`, `hi`, `id`).

### Risolto

- Risolto il passaggio del parametro evento DOM al click da Home a Progressi, garantendo che all'accesso venga sempre aperta e renderizzata per default la scheda Panoramica con tutti i relativi dati e statistiche.

## [0.12.26] - 2026-11-08

### Aggiunto

- Espansione del sistema di traguardi da 17 a 53 badge complessivi (36 nuovi traguardi):
  - Struttura a gradiente (*Goal-Gradient Effect*, Hull 1932; Kivetz et al. 2006) con micro-traguardi immediati, tappe intermedie e traguardi a lungo termine, così c'è sempre un obiettivo vicino.
  - Tappe di ancoraggio e consolidamento dell'abitudine (*Lally et al. 2010; Hebb 1949*): introdotti badge per 14 giorni (*Due settimane d'oro*), 21 giorni (*Abitudine d'acciaio*), 60 giorni (*Sentiero neuronale*) e 100 giorni (*Mente secolare*), oltre a *Settimana perfetta* (7/7 giorni), *Weekend attivo* e *Mente mattutina* (sessione completata prima delle 9:00).
  - Volume di allenamento e costanza: traguardi a 5, 25, 50 e 100 allenamenti del giorno completati; traguardi a 10, 50, 100, 250 e 500 esercizi totali; traguardi a 7 e 30 misurazioni del Neuro Score.
  - Riserva cognitiva multidominio e coordinazione bilaterale (*Stern 2002; Swinnen 2002; Livingston et al., Lancet 2024*): traguardi a 10 e 20 esercizi esplorati, *Mente versatile* (5 domini allenati nello stesso giorno) e *Ponte calloso* (tutti i 5 esercizi di coordinazione bilaterale provati).
  - Flusso, precisione e rapidità (*Csikszentmihalyi 1990; Schultz 1998, 2015*): *Scintilla* (5 combo), *Stato di Flow* (50 combo), salite di livello a quota 50 e 100, bonus rapidità accumulati a 10 e 50 volte.
  - Progressione XP, livello giocatore e maestria: traguardi a 1.000, 5.000, 10.000 e 25.000 XP, livello giocatore 5 e 10, e padronanza di livello 6 in Torri di Hanoi e Sprint di calcolo.
- Componente celebrativo e promemoria di condivisione sociale (*Social Habit Loop*, Christakis & Fowler 2007; Aral & Nicolaides 2017; Ryan & Deci 2000):
  - Al raggiungimento di uno o più traguardi alla fine di una sessione, compare un box celebrativo dorato con animazione e coriandoli, che ricorda all'utente di condividere il traguardo per festeggiare con amici e parenti e consolidare la motivazione sociale.
  - Azioni dirette con un tocco: condivisione grafica su card quadrata (1080×1080 px su `<canvas>`, privata e priva di dati personali o punteggi grezzi), condivisione istantanea tramite WhatsApp (`💬 Invia su WhatsApp`) e Telegram (`✈️ Invia su Telegram`), copia del testo e salvataggio immagine.
  - Estesa la condivisibilità a 49 traguardi su 53, mantenendo riservati solo i test di misurazione clinica / Neuro Score.
  - Traduzione completa di tutti i nuovi testi, nomi e descrizioni in tutte le 12 lingue supportate (`en`, `it`, `es`, `fr`, `de`, `pt`, `ru`, `zh`, `ja`, `ar`, `hi`, `id`) con verifica automatica tramite `scripts/verify-i18n.mjs`.

## [0.12.25] - 2026-11-08

### Modificato

- Estensione, sblocco e ricalibrazione dei bonus di tempo e XP:
  - Analisi e verifica sistematica su tutti i 38 esercizi della piattaforma per garantire la presenza del bonus additivo di efficienza temporale (`withTimeBonus`, fino a +10 punti sul punteggio e +10 XP con badge `⚡ Bonus rapidità`).
  - Sblocco del bonus in Decifra il Codice (`ex.crackTheCode`): corretta la condizione in `src/ctx.ts` che esigeva almeno 2 prove corrette escludendo i giochi a singolo puzzle; introdotta la soglia minima dinamica `minCorrect = Math.min(2, Math.max(1, totalAnswers))` e benchmark scalato sulla complessità deduttiva della combinazione e degli indizi (`14 + codeLength * 6 + cluesCount * 2`).
  - Correzione e ricalibrazione in 2048 (`ex.game2048`): risolto il disallineamento in cui la durata dell'intero traguardo (20–40 s) veniva confrontata con il benchmark di 1,4 s; ora il tempo di reazione registrato corrisponde alla media dei tempi di decisione per mossa (`milestoneAvgRt`), premiando la fluidità e lo stato di flusso dello scorrimento.
  - Nonogram (`ex.nonogram`): allineata la compatibilità con le prove singole e verificata la taratura dei puzzle visuo-spaziali.
  - Integrazione nei giochi non strettamente a tempo mancanti: aggiunti i calcoli di bonus e punteggio in Rotazione Mentale (`ex.rotate`), Lettura Veloce (`ex.reading`, con bonus proporzionale a WPM elevati e 100% di comprensione), Colore e Forma (`ex.binding`), e nei compiti di coordinazione bilaterale (`ex.crossMove`, `ex.tapSeq`, `ex.swipePattern`, `ex.dualTask`).
  - Riscontro del bonus rapidità: in `src/screens/play.ts` l'ottenimento del bonus rapidità attiva ora il feedback audio-aptico `sfx.coins()` anche quando non si stabilisce un record assoluto.
  - Documentazione scientifica aggiornata: integrata in `docs/basi-scientifiche.md` e `docs/scientific-foundations.md` la sezione 8 su errore di predizione della ricompensa, modello di diffusione del drift (DDM) e momento «Aha!».

## [0.12.24] - 2026-11-08

### Modificato

- Memoria persistente anti-ripetizione su tutti i giochi a schemi e contenuti fissi:
  - Estesa l'architettura anti-ripetizione introdotta in Nonogram a tutti gli esercizi dotati di schemi, puzzle o scenari predefiniti, per evitare la noia della ripetizione e impedire che il giocatore sia facilitato dal ricordare la soluzione a memoria.
  - Funzioni condivise in `src/storage.ts`: introdotte `getRecentHistory` e `saveRecentHistory` con memoria persistente FIFO su `localStorage` tollerante alla navigazione privata.
  - Lettura Veloce (`ex.reading`): registro `synapse_reading_recent_passages` (fino a 20 brani) che propone prioritariamente passaggi non letti di recente e ripesca con criterio Least-Recently-Used (LRU), garantendo che la domanda di comprensione finale misuri sempre la reale abilità e non la memoria della risposta esatta.
  - Storie (`ex.stories`): registro `synapse_stories_recent_scenarios` (fino a 20 scenari) con esclusione delle persone e scenari già affrontati di recente e controllo anti-duplicato nella medesima sessione, preservando la freschezza della memoria episodica.
  - Anagrammi (`ex.anagrams`): registro `synapse_anagrams_recent_words` (fino a 40 parole) che prioritizza parole non ancora risolte e garantisce l'assenza di parole doppie nella stessa sessione di allenamento.
  - Torri di Londra (`ex.towers`): registro `synapse_towers_recent_puzzles` (fino a 30 puzzle) che memorizza le configurazioni `${start}->${goal}`, assicurando la continua rotazione di puzzle inediti a pari numero di mosse ottimali.
  - Nonogram (`ex.nonogram`): allineato alle funzioni condivise di memoria recente (`synapse_nonogram_recent_puzzles`).

## [0.12.23] - 2026-11-07

### Modificato

- Nonogram (`ex.nonogram`):
  - Massiccia espansione del catalogo a 124 puzzle unici con pixel art:
    - Triplicata e quadruplicata la varietà soprattutto per i livelli intermedi e avanzati: Livello 1 (8 puzzle 4×4), Livello 2 (10 puzzle 5×5), Livello 3 (16 puzzle 5×5), Livello 4 (16 puzzle 6×6), Livello 5 (16 puzzle 6×6), Livello 6 (18 puzzle 7×7), Livello 7 (18 puzzle 7×7) e Livello 8 (ben 22 puzzle master 7×7).
    - I soli livelli avanzati (6, 7 e 8) offrono ora una rosa di 58 puzzle distinti 7×7 (contro i 15 precedenti), garantendo settimane di allenamento quotidiano senza ripetizioni.
    - Tutti i 124 schemi sono stati verificati matematicamente con un solver esaustivo di backtracking per certificare che ognuno possieda esattamente 1 unica soluzione valida e sia risolvibile con pura logica deduttiva lineare.
  - Memoria persistente anti-ripetizione (Shuffle-bag tra sessioni):
    - Introdotto un registro cronologico su `localStorage` (`synapse_nonogram_recent_puzzles`) che memorizza gli schemi completati di recente (finestra a scorrimento fino a 30 puzzle).
    - L'algoritmo di selezione esclude sistematicamente i puzzle già giocati nelle sessioni precedenti, garantendo a chi raggiunge i livelli alti di esplorare l'intero catalogo del livello prima di incontrare un qualsiasi ripasso.

## [0.12.22] - 2026-11-07

### Modificato

- 2048 (`ex.game2048`):
  - Ricalibrazione della difficoltà adattiva e del carico cognitivo:
    - Sostituite le tessere domino pre-allineate con una disposizione ortogonale angolare e tessere gemelle separate (`CORNER_LAYOUTS` sui 4 angoli), richiedendo vera navigazione spaziale, allineamento e pianificazione attiva anziché banali fusioni automatiche in 2 scorrimenti.
    - Riprogettata la scala degli obiettivi da livello 1 a 10: avvio da Obiettivo 32 (🎯 32) anziché l'eccessivamente banale 16, crescendo progressivamente verso 64, 128, 256, 512, 1024 fino a 2048 (con ostacoli rocciosi ai livelli 9–10).
    - Budget mosse (da 28 a 55 mosse) verificato su 2.000 simulazioni algoritmiche per mantenere il tasso di successo al 75–85% (staircase Kaernbach 1991) con una media di 10–18 mosse per puzzle.
    - Durata della sessione preservata a circa 50–70 secondi complessivi per i 3 schemi, perfettamente allineata a tutti gli altri esercizi della palestra.

## [0.12.21] - 2026-11-07

### Modificato

- Nonogram (`ex.nonogram`):
  - Ricalibrazione della difficoltà adattiva (DDA) con progressione continua e reattiva:
    - Attivato il passo rapido adattivo (`fastStart: true`) con step intero unitario (+1.0 livello a vittoria pulita), permettendo ai giocatori abili di avanzare di livello già all'interno della medesima sessione senza rimanere bloccati sulla stessa dimensione di griglia.
    - Partenza calibrata al Livello 3 (`start: 3`): avvio diretto su schemi 5×5 deduttivi con vincoli multipli ed esclusioni incrociate (eliminando le righe banali da 5 celle piene che rendevano i primi livelli privi di sfida).
    - Nuova curva di progressione delle dimensioni: Livello 1 (4×4), Livelli 2–3 (5×5), Livelli 4–5 (6×6, 36 celle), Livelli 6–8 (7×7, 49 celle con incroci master).
    - Sessione a 3 schemi (`ctx.count(3, 2, 1)`): garantisce una sessione calibrata di ~75–90 secondi con un arco di progressione dinamico su 3 livelli distinti.
  - Limitazione degli aiuti e tracciamento delle vittorie pulite:
    - Pulsante "Verifica" limitato a 2 utilizzi per schema (`checksLeft = 2`), evitando il trial-and-error indiscriminato e premiando la pianificazione deduttiva.
    - Suggerimenti limitati a 2 nei livelli 1–3 e a 1 solo nei livelli 4–8 (`maxHints`), con contatore dinamico sul pulsante (`💡`).
    - Distinzione tra risoluzione assistita e vittoria pulita nel Kaernbach staircase: l'uso di aiuti o errori di verifica stabilizza il livello senza sovrapromuovere il giocatore a schemi più grandi, celebrando comunque il completamento dell'illustrazione.
  - Espansione del catalogo a 45 puzzle matematicamente verificati: aggiunti 5 nuovi schemi complessi di livello master 7×7 (Drago 🐉, Fenice 🦅, Samurai ⚔️, Tempio ⛩️, Scorpione 🦂), tutti rigorosamente testati per garantire un'unica soluzione valida e risolvibilità logica pura.

## [0.12.20] - 2026-11-07

### Modificato

- Decifra il Codice (`ex.crackTheCode`):
  - Calibrazione a un minimo di 3 cifre: ripristinata la lunghezza minima della combinazione ad almeno 3 cifre per i livelli 1–5 (e 4 cifre per i livelli 6–8), preservando l'autentica identità del puzzle logico e la giusta profondità deduttiva.
  - Difficoltà adattiva (DDA) ricalibrata con precisione:
    - Livello 1: combinazione a 3 cifre con 2 indizi di esclusione ("Nessuna cifra corretta", che consentono di barrare subito 6 cifre impossibili su 10, lasciando solo 4 candidate per i 3 cilindri) e 6 tentativi a disposizione, per un avvio guidato e privo di frustrazione.
    - Livelli 2–3: 3 cifre con 1 indizio di esclusione e 5 indizi complessivi (5 tentativi).
    - Livelli 4–5: 3 cifre con 4 indizi stretti (4 tentativi) che richiedono incroci logici più rigorosi e ragionamento per esclusione.
    - Livelli 6–8: 4 cifre con progressione da 5 a 4 indizi minimalisti (da 5 a 4 tentativi).

## [0.12.19] - 2026-11-07

### Modificato

- Decifra il Codice (`ex.crackTheCode`):
  - Sessione concentrata su un singolo enigma: ridotto il numero di schemi da 2 a 1 in modalità palestra (`ctx.count(1, 1, 1)`), rendendo ogni partita una sfida concisa e appagante da ~30–45 secondi senza affaticamento.
  - Curva d'ingresso graduale dal Livello 1 (`start: 1`): corretta la partenza impostata al livello 1 (invece di livello 2) e introdotta una progressione dolce con combinazioni a 2 cifre per i livelli 1–2, a 3 cifre per i livelli 3–5 e a 4 cifre per i livelli 6–8.
  - Deduzione guidata e accessibile: i livelli 1 e 3 includono 2 indizi di esclusione ("Nessuna cifra corretta", che eliminano subito candidati sulla striscia appunti) affiancati da indizi di posizione diretti, rendendo la deduzione intuitiva e gratificante fin dal primo approccio.
  - Istruzioni per gli appunti cifre: aggiunto un sottotitolo esplicativo (`· Tocca una cifra per eliminarla o segnarla`) visibile direttamente nell'intestazione degli appunti.

## [0.12.18] - 2026-11-07

### Modificato

- Decifra il Codice (`ex.crackTheCode`):
  - Calibrazione della durata della sessione: ridotto il numero di schemi da 3 a 2 in modalità palestra (`ctx.count(2, 1, 1)`), portando la durata complessiva a circa 60–80 secondi per evitare l'affaticamento cognitivo e allinearsi con gli altri giochi di ragionamento (come Nonogram e 2048).
  - Budget tentativi adattivo: numero di tentativi di sblocco calibrato sulla difficoltà del livello (`attemptsFor(level)`), con 6 tentativi al livello 1, 5 ai livelli 2–3 e 4 ai livelli superiori. Questo previene la frustrazione iniziale, favorisce l'esplorazione logica senza stress nei primi livelli e stringe gradualmente la sfida all'aumentare dell'abilità.
  - Banner esplicativo della regola di deduzione: aggiunto un banner ben visibile in cima al gioco (`💡 Ogni riga indica l’esatto numero di cifre presenti nel codice. Le altre sono escluse.`) che chiarisce senza equivoci l'esclusione delle cifre non menzionate.
  - Frasi degli indizi rese inequivocabili: riformulato il testo degli indizi in tutte le 12 lingue supportate (es. "Solo 1 cifra corretta...", "1 correct digit...", "Nur 1 richtige Ziffer...", ecc.) per rendere evidente il vincolo esatto ed eliminare qualsiasi percezione di dover andare a tentativi casuali.

## [0.12.17] - 2026-11-07

### Aggiunto

- Decifra il Codice (`ex.crackTheCode`):
  - Nuovo gioco di ragionamento deduttivo nell'area **Ragionamento**, ispirato ai classici enigmi a combinazione per lucchetti (Cognitive Train, Mastermind, Bulls & Cows).
  - Ispirato alla ricerca sul ragionamento deduttivo (Prado et al., 2011; Goel, 2007), sull'aggiornamento della memoria di lavoro (Baddeley, 2000; Miyake et al., 2000) e sul momento «Aha!» (Kounios & Beeman, 2014; Tik et al., 2018).
  - Soluzione unica garantita al 100%: generatore dinamico con risolutore esatto a soddisfazione di vincoli che assicura che ogni combinazione abbia una sola e unica soluzione valida, eliminando ogni frustrazione o ambiguità.
  - Lucchetto interattivo e taccuino appunti: cilindri combinatori (con supporto tastiera 0-9 e frecce direzionali), animazione dello sblocco del grillo con coriandoli e suoni meccanici, e striscia appunti interattiva (0-9) per barrare le cifre escluse ed evidenziare quelle confermate negli indizi.
  - Difficoltà adattiva continua: 8 livelli calibrati dall'algoritmo Kaernbach (1991) verso la soglia ottimale dell'80% di accuratezza (Wilson et al., 2019). Da combinazioni a 3 cifre con 5 indizi generosi fino a codici a 4 cifre con indizi stretti.
  - Durata bilanciata: 3 puzzle in modalità palestra (~60–90 secondi complessivi) e 1 prova rapida nel Neuro Score giornaliero.
  - Localizzazione nativa completa in tutte le 12 lingue supportate.
  - Sicurezza: sostituito Math.random con la Web Crypto API (`crypto.getRandomValues`) e rinominati gli identificatori della combinazione in Decifra il Codice (CWE-338), risolvendo l'avviso CodeQL #2 (`js/insecure-randomness`).

## [0.12.16] - 2026-11-07

### Modificato

- Nonogram (`ex.nonogram`):
  - Durata ottimizzata: sessione ridotta da 4 a 2 schemi (1 nel check giornaliero e in prova) per una durata ideale di ~60–90 secondi, eliminando il rischio di affaticamento e allineando l'esercizio al ritmo rapido e coinvolgente dell'app.
  - Correzione della validazione: rimossa la penalizzazione in `ctx.track` che contrassegnava come errati gli schemi risolti utilizzando gli aiuti; la vittoria viene ora riconosciuta sia per corrispondenza esatta sia per pieno soddisfacimento dei vincoli di riga e colonna.
  - Verifica non punitiva: il pulsante «Verifica» distingue gli schemi incompleti ma privi di errori (fornendo incoraggiamento positivo anziché feedback negativo) da quelli con celle effettivamente errate.
  - Tracciamento e trascinamento continui: pittura a pennello fluida su mouse e touch screen senza ripristini involontari o deviazioni spurie.
  - Correzione schema e anteprima: regolarizzato lo schema 4×4 `l1_window` in una finestra perfettamente simmetrica e corretto l'esempio visivo nella schermata guida.

## [0.12.15] - 2026-11-07

### Modificato

- 2048 (`ex.game2048`):
  - Architettura a schemi indipendenti e scala adattiva: ogni traguardo costituisce ora un puzzle a sé stante con generazione dinamica e scalata della difficoltà conforme alla staircase up-down di Kaernbach (1991).
  - Ricalibrazione della curva di difficoltà: avvio dolce dal livello 1 (obiettivo 16 anziché 64) per favorire l'apprendimento e il successo immediato, budget mosse ampliato a 35–60 mosse (rispetto alle 22 precedenti) e 3 annullamenti per puzzle.
  - Varietà organica dei puzzle: orientamento casuale nei 4 angoli della scacchiera e tessere secondarie dinamiche, azzerando la ripetizione statica del medesimo schema in caso di sconfitta.
  - Controllo rigoroso del tempo: partita strutturata su 3 schemi da circa 20–25 secondi ciascuno per una durata complessiva di ~60–80 secondi, allineata agli altri esercizi di ragionamento (Torri, Nonogram).

## [0.12.14] - 2026-11-07

### Modificato

- 2048 (`ex.game2048`):
  - Durata di gioco ribilanciata: ridotti i traguardi da 5 a 3 nella palestra/allenamento libero (2 nella batteria giornaliera, 1 in prova), portando la durata complessiva a ~60–90 secondi, perfettamente in linea con gli altri giochi del catalogo.
  - Motore di swipe iper-reattivo: i movimenti scorrono all'istante su `pointermove` non appena superata una soglia di soli 16px, senza attendere il sollevamento del dito (`pointerup`) ed eliminando ogni ritardo percepito.
  - Area di rilevamento estesa: il gesto di scorrimento viene intercettato su tutta l'area del tabellone di gioco, evitando scorrimenti persi ai bordi.
  - D-Pad a risposta istantanea: i pulsanti direzionali eseguono la mossa al primo tocco (`pointerdown`) con blocco della propagazione e animazione immediata.
  - Ottimizzazione del rendering DOM: le 16 celle 4×4 sono ora persistenti in memoria, evitando il reflow e la ricreazione dell'intero albero DOM a ogni mossa.
  - Gestione pulita degli ascoltatori da tastiera evitando accumuli tra un traguardo e l'altro.

## [0.12.13] - 2026-11-07

### Aggiunto

- Nonogram (`ex.nonogram`):
  - Introdotto il 37° esercizio di ginnastica cognitiva sotto il dominio *Abilità Spaziali* (`spatial`), portando a 3 gli esercizi dell'area spaziale per completare la rotazione quotidiana del Neuro Score.
  - Generati e matematicamente verificati 40 puzzle originali a soluzione deterministica unica, distribuiti su 8 livelli di difficoltà progressiva (da 4×4 a 7×7) e 100% risolvibili per linea pura senza ricorrere a tentativi ciechi (*Batenburg & Kosters, 2009*).
  - Pennellata continua touch/mouse (`pointerdown` e `pointerenter`) per tracciare rapidamente righe e blocchi di celle annerite senza clic ripetuti.
  - Doppia modalità operativa *Riempi* ed *Escludi* con scorciatoia immediata tramite tasto destro del mouse su desktop per posizionare crocette.
  - Indicatore visivo dinamico dei vincoli: numeri di riga e colonna soddisfatti evidenziati in verde tenue; pulsante *Verifica* non punitivo e sistema di *Aiuto* (💡) con animazione pulsante.
  - Funzione *Annulla* (↩) con stack completo delle azioni per consentire la sperimentazione logica e la pianificazione visuo-spaziale.
  - Chiusura gestaltica gratificante: all'ultimo tocco la griglia unifica i blocchi rivelando la pixel art con animazione pop elastica, fanfara audio armonica Web Audio API, coriandoli a schermo e badge col nome del soggetto.
  - Razionale di progettazione (tomografia discreta NP-completa, deduzione visuo-spaziale e momento «Aha!») documentato in `docs/basi-scientifiche.md`.
  - Localizzazione completa con 13 chiavi dedicate tradotte in tutte le 12 lingue supportate.

### Risolto

- 2048 (`ex.game2048`):
  - Integrati gli stili CSS completi per la scacchiera a griglia 4×4, slot delle celle vuote, tasselli colorati ad alto contrasto, animazioni di comparsa e pulsazione di fusione.
  - Riorganizzato l'HUD superiore con badge pill distinti per Obiettivo, Mosse (con avviso pulsante sotto le 5 mosse), Punteggio e pulsante Annulla.
  - Rifinito il D-Pad direzionale con pulsanti tattili ampi, feedback visivo alla pressione e perfetta compatibilità touch e desktop.

## [0.12.12] - 2026-11-07

### Aggiunto

- 2048 (`ex.game2048`):
  - Introdotto il 36° esercizio nel catalogo della palestra cognitiva sotto il dominio *Ragionamento e Pianificazione* (`reasoning`).
  - Struttura a traguardi progressivi (*milestone trials*) da 32 a 4096 ottimizzata per sessioni rapide da 60–120 secondi.
  - Difficoltà adattiva continua (*weighted up-down staircase*) con introduzione di blocchi ostacolo (`🪨`) ai livelli 8 e 10 per stimolare percorsi di scorrimento complessi.
  - Controlli accessibili per tutte le età: swipe/trascinamento, tastiera (frecce, WASD) e D-Pad tattile a schermo progettato per touchscreen e anziani, con funzione Annulla (↩).
  - Feedback sensoriale gratificante: scala musicale progressiva per le fusioni, animazioni di pulsazione, aptica e palette pastello ad alto contrasto.
  - Razionale di progettazione documentato in `docs/basi-scientifiche.md` e traduzione nativa completa in tutte le 12 lingue supportate.

## [0.12.11] - 2026-11-07

### Modificato

- Ordinamento di Carte (`ex.sorting`):
  - Riformulata la terminologia in tutte le 12 lingue supportate, eliminando la metafora astrusa del "cifrario/protocollo" («Cifrario segreto», «protocollo», «decodifica») a favore del linguaggio chiaro e naturale dell'ordinamento di carte («Regola segreta», «Carte di riferimento», «Carta da abbinare», «Progresso serie»).
  - Sostituita l'icona del lucchetto nel titolo con l'icona naturale della carta da gioco (`🃏`).

## [0.12.10] - 2026-11-07

### Modificato

- Torri di Londra (`ex.towers`):
  - Risolto lo scatto visivo e lo slittamento dei pulsanti dei paletti: struttura DOM persistente con alone di selezione `box-shadow` a zero reflow e solida base d'appoggio fisica (`.tower-base`).
  - Fisica fluida di volo e levitazione: risalita elastica della pallina con fluttuazione viva durante la presa, seguita da traiettoria di volo ad arco parabolico tra i paletti e assestamento al piazzamento.
  - Feedback d'errore localizzato: tentare di inserire una pallina su un paletto pieno attiva una vibrazione mirata unicamente su quel paletto, eliminando lo scuotimento violento dell'intero tabellone.
  - Rafforzamento multisensoriale: fruscio arioso alla presa, snap ligneo caldo al rilascio, cifre numeriche tabulari sul contatore e scintillio gratificante al completamento del puzzle.

## [0.12.9] - 2026-11-07

### Risolto

- Internazionalizzazione (i18n): verifica approfondita e copertura del 100% delle traduzioni in tutte le 12 lingue supportate (en, it, es, zh, hi, ar, pt, fr, ru, de, ja, id):
  - Banco del mercato (`ex.resources`): tradotte e integrate le 7 chiavi mancanti (`sell`, `targetGoal`, `tally`, `success`, `perfect`, `itemsCount`, `selectPrompt`) in tutte le 10 lingue che ne erano sprovviste.
  - Anagrammi e Torri di Hanoi: rimossi i tooltip hardcoded in italiano (`'Rimescola lettere'` e `'Annulla mossa'`), ora internazionalizzati tramite le nuove chiavi `ex.anagrams.scramble` e `ex.towers.undo` in tutte le 12 lingue.
  - Introdotto lo script di verifica automatica `npm run check:i18n` per garantire l'integrità strutturale continua, la parità delle chiavi e la coerenza dei parametri in tutte le lingue.

## [0.12.8] - 2026-11-07

### Modificato

- Colpo d'occhio (UFOV / Double Decision) e Radar (MOT):
  - Risoluzione del disallineamento al clic sul pulsante della stella: isolamento della centratura con `translate: -50% -50%` e animazione elastica dedicata `glance-pop`, eliminando qualsiasi salto spaziale durante il tocco.
  - Estetica radar avanzata: reticolo a cerchi concentrici radiali corrispondenti alla geometria effettiva degli anelli (24%, 42%, 50%) e assi mirino di precisione.
  - Stella luminescente dorata con bagliore bloom, feedback aptico e tattile istantaneo su pressione (`:active`) e alone verde smeraldo sulle scelte corrette.
  - MOT Radar: orbi tridimensionali con illuminazione sferica a gradiente radiale, aura luminosa per i bersagli in fase di memorizzazione, griglia sonar in background e segnalazione tratteggiata chiara dei bersagli mancati.
  - Sincronizzazione audio-visiva-aptica per un'esperienza di gioco più coinvolgente.

## [0.12.7] - 2026-11-07

### Modificato

- Eco (N-Back): ottimizzazione ergonomica della durata e del pacing per allineare l'esercizio alla media dell'applicazione (durata ridotta da ~3:00 min a ~1:30 min):
  - Calibrazione delle serie: lunghezza di ciascun blocco ridotta da 20+N a 14+N caselle (e 10+N nel Neuro Score rapido), preservando la sensibilità psicometrica e l'adattatività intra-sessione.
  - Pacing dinamico: finestra di risposta ridotta da 2200 ms a 1600 ms e tempo stimolo a 500 ms, eliminando i tempi morti e rendendo il ritmo stimolante e fluido come un rhythm game.
  - Range dichiarato aggiornato da `[2, 4]` a `[1, 2]` minuti.

## [0.12.6] - 2026-11-07

### Modificato

- Eco (N-Back): attivazione del banner di verdetto esplicito «✓ Corretto! (Nessun bersaglio)» e del bagliore verde a tutto schermo sulle non-azioni corrette (*Correct Rejections*). Rimosso l'occultamento della modalità *subtle* per garantire che l'utente riceva sempre una conferma chiara, inequivocabile e visibile del successo dell'inibizione motoria, accompagnata dal suono di successo e dall'incremento del combo.

## [0.12.5] - 2026-11-07

### Aggiunto

- Internazionalizzazione: traduzione nativa completa dell'esercizio riprogettato Ordinamento di Carte («Cifrario Segreto») in tutte le 12 lingue supportate (Italiano, Inglese, Spagnolo, Francese, Tedesco, Portoghese, Russo, Giapponese, Cinese, Arabo, Hindi e Indonesiano). Indicatori dell'HUD, indizi di deduzione logica, notifiche Eureka, stati dei protocolli e messaggi di combo sono ora localizzati al 100%.

## [0.12.4] - 2026-11-07

### Aggiunto

- Eco (N-Back): introdotto il sistema di micro-feedback visuo-acustico Zen per le non-azioni corrette (*Correct Rejections* - Signal Detection Theory, Green & Swets 1966), risolvendo l'asimmetria di feedback sul 70% dei turni non-bersaglio:
  - Convalida visiva con pulsazione verde smeraldo sul timer, bagliore morbido sulla griglia e sui pulsanti non premuti, e dicitura esplicativa di conferma (`✓ Nessun bersaglio: corretto non premere`).
  - Nuovo rintocco armonico rilassante `sfx.zen` su onda sinusoidale morbida intonata sulla scala pentatonica progressiva.
  - Progressione continua del moltiplicatore combo (`🔥 ×3`, `🔥 ×5`...) anche per le risposte trattenute correttamente, così anche l'autocontrollo viene premiato (Guitart-Masip et al., 2012).
  - Guida visiva aggiornata con chip zen `✓ ✋` nella schermata dimostrativa e localizzazione completa in tutte le 12 lingue.

## [0.12.3] - 2026-11-07

### Aggiunto

- Ordinamento di Carte: riprogettazione completa del gioco («Cifrario Segreto») per renderlo meno arido e più coinvolgente:
  - Carte visivamente strutturate e tangibili con layout a pip simmetrici (1, 2, 3 o griglia 2x2) e animazioni fisiche d'ingresso.
  - Ricco comparto audio e feedback aptico (`sfx.whoosh` alla pescata, `sfx.clack` alla selezione, scala pentatonica armonica ascendente sulle combo, `sfx.sparkle` per la violazione del codice e `sfx.coins` per le deduzioni Eureka).
  - HUD deduttivo con 3 indicatori di frequenza (Colore, Forma, Quantità) per un testing di ipotesi non punitivo, con indizi informativi alla scoperta delle regole errate.
  - Evidenziazione automatica Eureka: non appena 2 dimensioni vengono escluse, il sistema mette in risalto il criterio dedotto con un bagliore dorato.
  - Indicatore di sequenza a 4 gemme (`[ ● ● ● ○ ]`) per una visualizzazione chiara e gratificante dell'avanzamento verso il completamento del codice.
  - Transizione emozionante al cambio di regola («Protocollo riallineato!») che celebra il codice risolto invece di punire il giocatore con errori inevitabili.
  - Curva temporale umana e bilanciata (da 5,5 s a 2,2 s) abbinata a bonus efficienza di velocità.

## [0.12.2] - 2026-11-07

### Risolto

- Audio: risolto il problema di saturazione della scala pentatonica per cui, eseguendo serie corrette lunghe, veniva ripetuto all'infinito il tono più acuto (`3135 Hz`). Sostituito con un sistema ciclico armonico a scaglioni (nel range confortevole 523 Hz – 1760 Hz per prevenire affaticamento uditivo) che arricchisce il suono con armoniche a più livelli, accordi di quinta ogni 5 risposte corrette e accordi maggiori trionfali ogni 10 traguardi consecutivi.

## [0.12.1] - 2026-11-07

### Risolto

- Sicurezza: eliminato il modulo bias nella generazione dei codici di invito dei gruppi (`newCode`), garantendo una distribuzione perfettamente uniforme tramite rejection sampling e risolvendo l'avviso CodeQL #1 (`js/biased-cryptographic-random`).

## [0.12.0] - 2026-11-06

### Aggiunto

- Grande aggiornamento al game-feel, reattività sensoriale e audio design su tutti gli esercizi per massimizzare il coinvolgimento e lo stato di flow:
  - Sentiero dei numeri: aggiunte linee laser dinamiche di collegamento progressivo fra i nodi (SVG glowing trails) e micro-pop animato ad ogni tocco corretto.
  - Torri di Londra: aggiunto il pulsante «Annulla» (Undo ↩) per ripristinare l'ultima mossa ed evitare fallimenti da tocco involontario prima del limite di mosse; nuovo effetto sonoro ligneo naturale per il movimento delle palline.
  - Anagrammi: aggiunto il pulsante «Rimescola» (Scramble 🔀) per riordinare visivamente le lettere disponibili; digitazione delle lettere con note musicali marimba ascendenti.
  - Sprint di parole: introdotta la possibilità di rispondere tramite swipe touch (verso destra per «Sì», verso sinistra per «No») con animazione tridimensionale di inclinazione della carta.
  - Griglia di luci: la sequenza di blocchi riproduce ora una melodia armoniosa pentatonica durante la memorizzazione e la digitazione.
  - Scontro di colori: effetto «Color Splash» con alone radiale luminoso del colore target ad ogni risposta esatta.
  - Rotazioni mentali: animazione «Snap Rotation» che fa ruotare e allineare visivamente la figura di test con la figura di riferimento al reveal della risposta.
  - Ritmo bilaterale e Tap bilaterale: integrazione di campionamenti percussivi armonici stile bongo/conga differenziati per lato sinistro (grave) e destro (acuto) e beat acustico per il metronomo.
  - Dual-Task bilaterale: animazione a reattore energetico pulsante per evidenziare la tenuta motoria isometrica continua.
  - Esplosione di coriandoli celebrativi nella schermata dei risultati quando si batte un record personale, si sblocca un badge o si ottiene un punteggio d'eccellenza (≥85).
  - Motore audio potenziato: risposte corrette con progressione pentatonica armonica ed errore sostituito da un morbido rintocco ligneo anziché un dente di sega gracchiante.

## [0.11.9] - 2026-11-06

### Modificato

- Banco del mercato: riprogettato per stimolare la stima euristica e il piacere di gioco. Rimosso completamente il timer e la barra del conto alla rovescia, allineandolo agli altri esercizi di ragionamento (Torri, L'intruso) dove si risponde con calma; costi e guadagni usano valori amichevoli (multipli di 5) per evitare calcoli noiosi a mente; la barra del guadagno viene svelata solo alla vendita con animazione progressiva e riscontro sonoro di monete (eliminando i tentativi casuali a raffica); aggiunto il riconoscimento speciale «Combinazione perfetta» per la soluzione ottima assoluta e time bonus positivo opzionale per risposte veloci.
- La conservazione dei risultati della classifica settimanale passa da 8 a 2 settimane: l'API e l'interfaccia non consentivano di consultare settimane precedenti e i miglioramenti sono calcolati localmente, quindi le settimane precedenti erano inutilizzate.
- La conservazione dei giocatori inattivi passa da 90 a 30 giorni. Chi attiva la classifica ma non invia mai risultati e non entra in gruppi viene cancellato dopo 7 giorni.
- Aggiornata l'informativa sulla privacy in tutte le lingue e la documentazione scientifica con i nuovi tempi di conservazione.

### Corretto

- L'eliminazione di un gruppo vuoto non rimuoveva i ban associati dal database D1: ora i ban orfani vengono rimossi automaticamente sia durante la pulizia notturna che all'uscita dell'ultimo membro o all'eliminazione dell'account.

## [0.11.8] - 2026-11-05

### Corretto

- Go/No-Go, Riflesso a scelta, Colore e Forma, Tap Bilaterale, Swipe Bilaterale, Dual-Task Bilaterale, Pilota e Torri mostravano «Risposta giusta:» davanti a frasi che non sono risposte, come «troppo lento» o «Tempo scaduto». Ora questi casi mostrano solo il motivo dell'errore. Le risposte vere restano come prima (`190e5dd`).

## [0.11.7] - 2026-11-05

### Modificato

- Nel Banco del mercato la barra del guadagno è viola finché non si raggiunge l'obiettivo, poi diventa verde e più spessa, con un segno di spunta e un bordo verde. Non si accende se il budget è sforato (`ae6e790`).
- Nel Tempo di reazione conta tutta l'area di gioco, non solo il riquadro (`ae6e790`).
- Il Neuro Score ha una nuova scala per la correzione qui sotto: i risultati precedenti restano salvati ma non vengono più confrontati (`ae6e790`).

### Corretto

- Il Tempo di reazione poteva giudicare lento un tocco fatto al momento giusto: il verde compariva con una dissolvenza di 150 ms e il cronometro partiva prima che fosse sullo schermo. Ora il verde appare di colpo e si misura dal verde visibile al tocco (`ae6e790`).
- Il Tempo di reazione e il Banco del mercato mostravano «Risposta giusta:» davanti al tempo del giocatore o al motivo dell'errore. Ora mostrano solo il motivo, per esempio il tempo e l'obiettivo mancato (`ae6e790`).
- Un esercizio poteva valere 0 pur con diverse risposte giuste, perché la precisione contava solo sulla seconda metà delle prove, le più difficili nel Neuro Score. Ora conta la migliore tra seconda metà e sessione intera. Vale per quasi tutti gli esercizi (`ae6e790`).

## [0.11.6] - 2026-11-05

### Rimosso

- La vibrazione e la relativa opzione nelle impostazioni. Dipendeva dal browser e dalle impostazioni del telefono: Firefox per Android non la supporta e Chrome per Android la scarta in silenzioso, quindi l'opzione poteva restare attiva senza effetto e l'app non poteva accorgersene. Allungare gli impulsi nella 0.11.5 non ha risolto il problema sul telefono dove era stato segnalato, e la causa indicata lì non era mai stata misurata. I salvataggi esistenti si caricano ancora (`f15dc31`).

## [0.11.5] - 2026-11-05

### Corretto

- La vibrazione si avvertiva appena, o per niente, su molti telefoni Android, perché gli impulsi duravano solo 12-30 ms. Ora partono da 40 ms, e attivando l'opzione nelle impostazioni il telefono vibra una volta come prova. Chrome per Android scarta comunque la vibrazione quando il telefono è in silenzioso, e l'app non può rilevarlo (`910df95`).

## [0.11.4] - 2026-11-05

### Modificato

- La guida ora mostra la durata di ogni esercizio come intervallo, per esempio ~1-2 min o ~3-5 min per il Banco del mercato, invece di valori come ~2.5 min. Gli intervalli sono stimati da prove e tempi degli esercizi, non cronometrati (`69fd9b3`).

## [0.11.3] - 2026-11-05

### Modificato

- L'allenamento giornaliero ora indica circa 10-15 minuti in home, nella pagina di benvenuto e nel README, nelle 12 lingue, invece di un valore calcolato come «circa 11 min», che sembrava un dato cronometrato (`504dcff`).

## [0.11.2] - 2026-11-05

### Corretto

- Home, pagina di benvenuto e FAQ dicevano che il Neuro Score dura circa 4 minuti, un valore che la 0.10.10 aveva riportato per errore anche in guida e FAQ. Ora dicono circa 10-15 minuti nelle 12 lingue: è una stima basata su prove e tempi degli esercizi, non un cronometraggio (`20c796a`).

## [0.11.1] - 2026-11-05

### Modificato

- Le schede condivise ora dicono cosa è stato fatto («Primo esercizio completato») invece di ripetere l'obiettivo del badge, e il pulsante della proposta nomina il badge, nelle 12 lingue (`e5cb5d4`).

### Corretto

- La scheda della settimana usava il plurale con un solo giorno di allenamento (`e5cb5d4`).
- Il dialogo di condivisione resta utilizzabile su browser vecchi, con un font lento o quando l'immagine non si crea: restano la condivisione del testo e la copia (`e5cb5d4`).

## [0.11.0] - 2026-11-05

### Aggiunto

- Condivisione facoltativa dei traguardi: un'immagine disegnata sul dispositivo per condividere i giorni di allenamento della settimana e i badge di costanza ed esplorazione, da Progressi o da una proposta dopo un nuovo badge, nelle 12 lingue. La scheda non contiene nome, data, punteggi o età. Neuro Score, livelli, badge di prestazione e posizioni in classifica restano privati, condividere non dà XP e le proposte si possono disattivare (`fac964f`).
- La documentazione scientifica spiega la scelta al §2.7; l'informativa sulla privacy e le FAQ della guida descrivono la funzione (`fac964f`).

## [0.10.10] - 2026-11-05

### Modificato

- I testi di app, guida, metadati delle pagine e README ora corrispondono alla documentazione scientifica, nelle 12 lingue. Il Neuro Score è descritto come tendenza su più settimane, non validata e non clinica; spariscono le affermazioni sulla neuroplasticità e sugli effetti su aree cerebrali; il badge «Basato su studi clinici» diventa «Ispirato alla ricerca». La scheda degli esercizi «Perché funziona» diventa «Su cosa si basa» (`3690f66`).

### Corretto

- Guida e FAQ davano al Neuro Score 15-20 minuti mentre la home ne indicava circa 4: ora dicono circa 4 (`3690f66`).
- Il README e la pagina senza JavaScript descrivevano Rotazioni come 3D, la pagina senza JavaScript usava ancora il vecchio nome di un gioco e il manifest diceva «open-source» anche se la licenza è source-available (`3690f66`).

## [0.10.9] - 2026-11-05

### Corretto

- Il Banco del mercato ora indica il vero motivo di ogni errore: riporta guadagno ottenuto, minimo e massimo possibile, e dice quando il tempo è scaduto o il budget è stato superato, nelle 12 lingue (`10103d4`).

## [0.10.8] - 2026-11-04

### Modificato

- Il Banco del mercato mostra il guadagno minimo da raggiungere, con un limite di tempo ampio e visibile perché non si possano provare tutte le combinazioni. Dopo un errore, soluzione e messaggio restano sullo schermo finché il giocatore non preme Continua (`c98966c`).

### Corretto

- La versione in Impostazioni era scritta a mano e ferma alla 0.9.6: ora viene letta da `package.json` (`c98966c`).

## [0.10.7] - 2026-11-04

### Corretto

- L'intruso non ha più più di una soluzione. Secondo il livello, dal 56% al 91% dei rompicapo aveva un'altra figura unica per qualche caratteristica, che però contava come errore. Ora ogni valore di una caratteristica che varia compare su almeno due figure (`9fc7818`).

### Modificato

- Dopo un errore, L'intruso indica la caratteristica che distingue la figura giusta, nelle 12 lingue (`9fc7818`).

## [0.10.6] - 2026-11-04

### Modificato

- Colore e Forma, Tap Bilaterale, Swipe Bilaterale e Dual-Task Bilaterale mostrano il limite di tempo con una barra e dicono quando è scaduto (`6b8329c`).
- Ritmo Bilaterale ha un indicatore con la zona valida e il punto dell'ultimo tocco, e spiega i battiti iniziali (`6b8329c`).
- Tap Bilaterale chiude il turno al primo tocco sbagliato (`6b8329c`).
- Swipe Bilaterale si può giocare col mouse, dove conta solo il limite di tempo, e spiega i comandi (`6b8329c`).
- Dopo un errore, il Banco del mercato evidenzia la scelta migliore (`6b8329c`).

## [0.10.5] - 2026-11-04

### Modificato

- La pausa di Memoria delle Storie ora segue il ritmo del giocatore: ogni numero resta finché non si risponde, una barra mostra il tempo rimasto e i pulsanti danno un riscontro. Prima i numeri cambiavano da soli ogni 1,2 secondi e l'ultimo poteva lampeggiare per una frazione di secondo (`863f6cd`).
- Il testo della pausa spiega, nelle 12 lingue, che non conta per il punteggio. La pausa rispetta il ritmo rilassato e accetta i tasti freccia (`863f6cd`).

## [0.10.4] - 2026-11-04

### Corretto

- La griglia di Eco non cambia più dimensione con la lettera: le tre righe hanno ora la stessa altezza (`41c276c`).

## [0.10.3] - 2026-11-04

### Modificato

- I cartelli di Pilota hanno un anello che si svuota e indica il tempo per rispondere, e diventa verde o rosso secondo l'esito. Il tempo va da 3,5 s a circa 0,8 s e scade mentre il cartello è ancora visibile. Un disco bianco stacca il cartello dal prato (`3bd7c20`).
- Le istruzioni di Pilota spiegano l'intervallo e i comandi nelle 12 lingue (`3bd7c20`).

### Corretto

- In Pilota un clic in ritardo non finisce più su un cartello appena comparso, e un doppio clic o la barra spaziatrice tenuta premuta contano come una sola pressione (`3bd7c20`).
- Con le frecce l'auto si ferma al rilascio del tasto. Una volta usate le frecce, il movimento del mouse non sterza più (`3bd7c20`).

## [0.10.2] - 2026-11-04

### Corretto

- Pilota non segnala più falsi errori sul segnale. Il controllo della strada scatta ogni 2 secondi, ma il messaggio parlava di un segnale in arrivo anche quando non ce n'era nessuno. Ora dice solo di restare sulla strada, in tutte le lingue, con una piccola nota invece della grande ✗ (`7db4702`).
- I segnali compaiono dal lato della strada in cui c'è spazio, così non finiscono fuori schermo (`7db4702`).
- Un tocco appena in ritardo su un segnale scaduto non conta più come errore, e il segnale scaduto sbiadisce (`7db4702`).

### Modificato

- In Pilota il segno ✓/✗ sparisce dopo 1,2 secondi. Il tempo per rispondere va da 2,6 s a 0,7 s e parte quando il segnale è visibile (`7db4702`).

## [0.10.1] - 2026-11-04

### Modificato

- Anagrammi passa a 5 livelli, così le lingue con 5 lunghezze disponibili non ne ripetono nessuna (`6c46139`).

### Corretto

- Le etichette di livello di Pilota, Colore e Forma e Tap Bilaterale usano il separatore decimale della lingua (`6c46139`).
- Nelle 12 lingue, la guida indica 15-20 minuti per il Neuro Score invece di 4-5, e le descrizioni di Memoria delle Storie, Colore e Forma e Tap Bilaterale spiegano scene, pausa e limite di tempo (`6c46139`).
- In russo e arabo, la domanda sul momento non presuppone più il genere del personaggio (`6c46139`).
- La documentazione scientifica riporta le lunghezze reali di Anagrammi (`6c46139`).

### Rimosso

- Il testo non più usato dell'obiettivo del Banco del mercato (`6c46139`).

## [0.10.0] - 2026-11-04

### Modificato

- **Motore adattivo:** la partenza rapida vale solo per la prima sessione e per il Neuro Score. Il primo errore riporta all'ultimo livello superato e il riscaldamento è di un quarto di livello (`b99a913`).
- **Neuro Score:** una prestazione perfetta vale 100 in ogni esercizio, senza bonus tempo. Eco misura da 1-back a 3-back e Coppie usa una lista fissa (`b99a913`).
- **Esercizi ridisegnati:** Ritmo Bilaterale, Pilota, Memoria delle Storie, Banco del mercato, Colore e Forma, Tap Bilaterale, Swipe Bilaterale, Dual-Task Bilaterale e Ordinamento di Carte (`b99a913`).
- Limiti di tempo e parametri degli altri esercizi ricalibrati sulla base della letteratura citata (`b99a913`).
- **Salvataggi:** i livelli a tempo vengono convertiti, gli esercizi ridisegnati si ricalibrano e i vecchi Neuro Score non vengono più confrontati (`b99a913`).
- Documentazione scientifica e README allineati al codice (`b99a913`).

## [0.9.6] - 2026-11-04

### Aggiunto

- Le finestre aperte e l'app installata si aggiornano da sole quando esce una nuova versione. Tornando in primo piano o in Home, l'app controlla al massimo ogni 10 minuti se il file principale online è cambiato. Si ricarica solo con la Home a schermo, mai durante un esercizio né mentre si scrive in un'altra schermata (`4e01d15`).

## [0.9.5] - 2026-11-04

### Aggiunto

- Il creatore di un gruppo può bannare un membro, che viene tolto e non può rientrare con il codice. Un elenco visibile solo al creatore permette di riammetterlo (`4532d62`).
- Il creatore può sostituire il codice d'invito: il vecchio codice e i link smettono di funzionare, i membri restano (`4532d62`).
- Pulsante per copiare il solo codice del gruppo (`4532d62`).
- Migrazione 0003. I ban si cancellano con i dati del giocatore e con la pulizia notturna, e l'informativa privacy è aggiornata (`4532d62`).
- `npm run check:anagrams` verifica le regole di Anagrammi sulle 12 lingue (`2fcf96e`).

### Corretto

- Anagrammi accetta tutti gli anagrammi validi in ogni lingua, grazie a una tabella per lingua con le altre parole valide formate dalle stesse lettere. Prima valeva solo la parola in lista: con O C U B la risposta CUBO era sbagliata perché in lista c'era BUCO (`2fcf96e`).
- In Anagrammi l'ordine iniziale delle tessere non è più una risposta valida. Non vengono più proposte parole con spazi o trattini, con lettere tutte uguali o di due lettere valide anche al contrario (`2fcf96e`).

## [0.9.4] - 2026-11-04

### Aggiunto

- Conferma "Salvato" dopo il cambio di fascia d'età nelle Impostazioni, in 12 lingue (`a7b9c45`).

### Modificato

- La pulizia della classifica passa a un nuovo Worker, `cleanup/` (`synapse-cleanup`), che gira ogni notte alle 03:00 UTC senza indirizzo pubblico e con un log delle righe cancellate. `npm run deploy` pubblica anche il Worker (`4b3407f`).

### Corretto

- La pulizia partiva a caso durante gli invii dei risultati, quindi senza invii non partiva mai e le scadenze dell'informativa privacy non erano garantite. La pulizia casuale è stata tolta da `submit` (`4b3407f`).
- Se il salvataggio della fascia d'età fallisce, il menu torna al valore precedente e mostra l'errore (`a7b9c45`).
- La pagina non torna più in cima dopo le azioni sulla classifica: fascia d'età, nuovo nickname, uscita (`a7b9c45`).

## [0.9.3] - 2026-11-04

### Aggiunto

- Ogni gruppo elenca i membri con nickname, creatore e costanza della settimana, compresi quelli che non si sono ancora allenati. L'elenco è visibile solo ai membri e usa una chiave per gruppo al posto dell'identificativo (`e286156`).
- Il creatore può togliere un membro, che può rientrare con il codice (`e286156`).

### Modificato

- Se il creatore esce o cancella i dati, il ruolo passa al membro più anziano (`e286156`).

### Corretto

- La pagina d'apertura indicava per il Neuro Score 3 minuti su 4 aree. Ora indica circa 4 minuti su tutte le 9 aree, come già la Home, in 12 lingue. In francese è stato corretto anche un "vos" rimasto (`289c682`).

## [0.9.2] - 2026-11-04

### Aggiunto

- Scheda sulla classifica settimanale facoltativa nella pagina d'apertura (`03cf5e9`).
- README (italiano e inglese): classifica e gruppi, privacy precisata (Turnstile solo all'adesione, Web Analytics senza cookie), struttura del progetto con API, migrazioni e `wrangler.toml`, comandi `dev:api` e `check:api`, configurazione una tantum per il deploy della classifica (`284f9f6`).
- Guida (12 lingue): scheda sulla classifica e sui gruppi. La FAQ sul tempo di allenamento rimanda ora alla formula della costanza (`284f9f6`).

### Modificato

- Il promemoria per aderire compare dal primo accesso, in cima alla Home. "Non ora" e "Non chiedermelo più" restano invariati (`03cf5e9`).
- Torri: il contatore indica le mosse massime e la prova finisce quando sono esaurite. Punteggio e livelli non cambiano (`03cf5e9`).
- "Gestione risorse" diventa "Banco del mercato": prodotti familiari, costi e guadagni in monete scritti per esteso, due barre di avanzamento ed esempio concreto. Logica, id e livelli salvati restano gli stessi (`03cf5e9`).
- Testi nelle 12 lingue, README e documentazione scientifica aggiornati (`03cf5e9`).

### Corretto

- Il Banco del mercato esclude i casi in cui tutti i prodotti stanno nel budget, e la carta selezionata è leggibile nel tema scuro (`03cf5e9`).
- La scheda Impostazioni della guida non cita più un tema ad alto contrasto, che non esiste (`284f9f6`).

## [0.9.1] - 2026-11-03

### Modificato

- Dopo una pausa di oltre 14 giorni, il punto di partenza del miglioramento scende di un livello insieme al gioco, così chi torna non parte in perdita. La soglia è condivisa in `adaptive.ts` (`a273820`).
- "Livello migliore", l'unica classifica di abilità, si apre sulla fascia d'età del giocatore. Senza fascia, invita a indicarla (`a273820`).
- Il riquadro in Home mostra la posizione solo nella metà alta, altrimenti i punti che mancano per salire: un riscontro informativo, non un giudizio (`a273820`).

### Corretto

- Documentazione scientifica: citazioni di Festinger e Hamari corrette e aggiunta una fonte su ansia e memoria di lavoro (Eysenck et al. 2007) (`a273820`).

## [0.9.0] - 2026-11-03

### Aggiunto

- Gruppi di amici: creazione, invito con link o codice, classifiche visibili solo ai membri ed eliminazione dei gruppi vuoti (`eba172f`).
- Promemoria in Home per chi non ha aderito, con "Non ora" e "Non chiedermelo più". L'invito al gruppo funziona anche per chi non ha ancora aderito (`eba172f`).
- Migrazione 0002, testi nelle 12 lingue, informativa privacy, documentazione scientifica e README aggiornati (`eba172f`).

### Modificato

- La costanza si conta a punti: 10 per giorno di allenamento più 1 per ogni esercizio o Neuro check, fino a 12 al giorno. Il server conta le attività del giorno e le lascia crescere al massimo di una al minuto (`eba172f`).
- Miglioramento: un esercizio nuovo parte dal livello iniziale, la media generale usa solo gli esercizi con un livello precedente e l'unico esercizio senza livelli usa le mediane (`eba172f`).
- I pareggi vanno a chi ha raggiunto il valore per primo, con un orario salvato per ogni metrica (`eba172f`).
- L'app chiede la classifica della settimana locale (`eba172f`).

## [0.8.0] - 2026-11-03

### Aggiunto

- Classifica settimanale facoltativa che premia costanza e miglioramento invece dell'abilità assoluta, per non scoraggiare chi parte da più indietro (`a78bc0f`):
  - **API** su Cloudflare Pages Functions con database D1 (`join`, `submit`, `board`, `me`): ID casuale e hash del segreto, nickname generato, giorni contati dal server, controlli di plausibilità, un invio ogni 30 secondi, pulizia dopo 8 settimane o 90 giorni di inattività e stessa posizione per i pari merito.
  - **Client:** il riepilogo della settimana viene inviato dopo ogni sessione e ritentato se si è offline. Il segreto non viene esportato né sovrascritto dalle importazioni, e il reset esce anche dalla classifica.
  - **Interfaccia:** sezione nelle Impostazioni con Turnstile caricato solo all'adesione, schermata con tre classifiche (costanza, miglioramento, livello migliore) e filtri per esercizio e fascia d'età, riquadro in Home.
  - **Strumenti:** il service worker non mette in cache `/api/`, la CSP ammette Turnstile, `/api` passa da un proxy in sviluppo, e sono stati aggiunti `check:api` e `dev:api`.
  - Testi e nickname nelle 12 lingue, informativa privacy, FAQ, documentazione scientifica e README aggiornati.
- `public/404.html`, così i file mancanti ricevono un vero 404 e una pagina leggibile (`be484fb`).

### Modificato

- `wrangler.toml` punta al database D1 `synapse-board`. Lo script di deploy applica le migrazioni in sospeso prima di pubblicare e avvisa se manca `VITE_TURNSTILE_SITE_KEY`, senza la quale nessuno potrebbe aderire (`875aafd`).

### Corretto

- Le pagine aperte prima di un deploy non riuscivano a caricare una lingua e tornavano in silenzio all'inglese. Se una traduzione non si carica ed è online, l'app ora salva la scelta e ricarica una volta, con una protezione contro i cicli di ricarica (`be484fb`).
- Il service worker non salva più in cache pagine HTML al posto di script o stili. La cache v2 scarta le copie sbagliate salvate dalle versioni precedenti (`be484fb`).
- In sei lingue (arabo, tedesco, hindi, indonesiano, giapponese, russo) la pagina d'accoglienza e la guida indicavano ancora 17 esercizi e 8 aree invece di 35 e 9. Corrette 30 frasi e un commento in `progress.ts` (`b5ef2e5`).
- Corretti i conteggi rimasti nei traguardi: "Esploratore" da 17 a 35 esercizi (arabo, giapponese), "Equilibrato" da 8 a 9 abilità (arabo, hindi, indonesiano, giapponese, cinese). Nella pagina d'accoglienza araba, "otto" scritto in lettere è diventato "nove" in due frasi (`7cc6d81`).

## [0.7.0] - 2026-11-03

Questa versione raccoglie tutto il lavoro successivo alla 0.6.0, compresi il cambio di nome in Synapse Dojo e il passaggio da 17 a 35 esercizi.

### Aggiunto

- 18 nuovi esercizi cognitivi e bilaterali, localizzati in 12 lingue (`b52de91`).
- Intestazione adatta ai dispositivi mobili, pagina d'accoglienza più coinvolgente, guida ai giochi, SEO (`robots.txt`, `sitemap.xml`) e traduzioni dei nuovi contenuti (`addc108`).
- Ordinamento di Carte: timer adattivo per carta e bonus per la velocità di elaborazione (`e151cd2`).
- Esercizi bilaterali: pieno supporto per computer e dispositivi mobili con clic del mouse, scorciatoie da tastiera e gesti touch (`ac6921d`).
- Neuro Score: controllo giornaliero completo su 9 domini, con esercizi che ruotano ogni giorno (`a8e0370`).
- Bonus velocità per i punti esperienza e bonus del tempo di risposta per il punteggio negli esercizi (`7527e14`).
- Più storie, brani di lettura e vocaboli (`cfaf408`).
- Dati nativi con 24 scenari di Memoria delle Storie per le lingue rimanenti (`f950521`).
- Pagina dedicata alla licenza con link nella navigazione (`95cbe77`) e testo della licenza localizzato in 12 lingue (`a15b133`).
- Riferimenti e link al repository GitHub in tutto il sito (`8348371`).
- Versioni inglesi del README e della documentazione scientifica (`db162f3`).
- Configurazione di avvio `preview` per provare la build di produzione (`fb04396`).

### Modificato

- **Progetto rinominato in Synapse Dojo** in tutte le lingue (`941b87b`), con URL canonici e sitemap spostati su synapsedojo.com (`e6230ff`).
- **Licenza cambiata in PolyForm Noncommercial 1.0.0** per protezione dall'uso commerciale (`ce8f59b`).
- **Serve Node 22.12.0 o superiore.** Vite 5.4.21 → 8.3.5 e TypeScript 5.6.3 → 7.0.2, che risolvono due avvisi di sicurezza sul dev server di Vite 5 e portano a 0 vulnerabilità npm. In `vite.config.ts`, `rollupOptions` è diventato `rolldownOptions` (`fb04396`).
- Calibrazione per anziani: soglia iniziale del tempo di reazione a 600 ms, scale del Neuro Score più tolleranti e rispettose del ritmo rilassato, Movimenti Incrociati e Sprint di Parole che partono dal livello più facile (`e64b8b6`).
- Difficoltà della memoria di lavoro ricalibrata: le sequenze all'indietro passano ai livelli avanzati (`c09d22f`).
- Gli allenamenti giornalieri ruotano domini ed esercizi in ordine cronologico, così quelli ripetuti coprono tutte le 9 aree (`616eafe`).
- Metatag, SEO e catalogo aggiornati a 35 giochi in `index.html` e `guide.html` (`61d07f3`).
- README riscritto con l'architettura completa e il Neuro Score a 9 domini, sezione deploy riordinata (`25b0b4f`).
- Documentazione scientifica rinnovata per 35 esercizi e 9 domini, con bibliografia completa (`e8b60ce`), e spostata da `docs/ricerca-e-proposta.md` a `docs/basi-scientifiche.md` (`74ed7ee`).
- Documentazione scientifica allineata al codice e alla letteratura. Corrette citazioni errate (Enge 2014, Au 2015, Lumsden 2016, Nouchi 2016) e affermazioni eccessive. Aggiunti ACTIVE a 20 anni, Lampit 2014, Cochrane 2020, US POINTER, la Commissione Lancet 2024, i paradigmi originali e una sezione sulla calibrazione per anziani (`e64b8b6`).
- Versione portata a 0.7.0 (`c7af6ae`).

### Rimosso

- Configurazioni di deploy per VPS/Tailscale e GitHub Pages (`13d49f2`).
- Link al repository GitHub dalle schermate per gli utenti (`30f9115`). I link sono tornati più avanti nella stessa versione (`8348371`).

### Corretto

- Ordinamento di Carte: regole più chiare, generazione degli stimoli, riscontri dinamici e layout (`6ea6ae4`). Eliminata la componente di fortuna con il tracciamento razionale delle ipotesi e la loro eliminazione visiva, con penalità solo per la perseverazione (`32244e7`).
- Ritmo e difficoltà di Calcolo con i Punti e Matrice Spaziale regolati, controlli di Sprint di Parole centrati e rimosso il messaggio di aiuto doppio durante la pratica (`4a87b10`).
- Matrice Spaziale: celle quadrate rigide 1:1, senza distorsioni alla selezione (`9d2bb0e`).
- Dual-Task Bilaterale: difficoltà bilanciata, tempi più lunghi, migliore tenuta multi-touch e comandi da tastiera su PC (`eb3b6ab`).
- Ritmo Bilaterale: battito con tick e impulso visivo, tocchi valutati sul battito più vicino (`e64b8b6`).
- MSIT: prove di controllo ("1 0 0") e di interferenza come nel paradigma originale (`e64b8b6`).
- Tempo di Reazione: niente più promesse rifiutate non gestite durante l'attesa (`e64b8b6`).
- Listener da tastiera rimossi anche quando si esce (Flanker, Go/No-Go, MSIT, Dual-Task Bilaterale) (`e64b8b6`).
- Dual-Task Bilaterale: la presa deve durare tutta la prova, e il testo italiano fisso è stato rimosso (`e64b8b6`).
- Le pause non sovrascrivono più il tempo di risposta usato per il bonus velocità (`e64b8b6`).
- Radar non si blocca più su schermi piccoli. Griglia di luci non ha ripetizioni e offre due tentativi per lunghezza (`e64b8b6`).
- Etichette di livello coerenti e localizzabili, e Lettura veloce non premia più chi salta il testo (`e64b8b6`).
- Localizzazione completata nelle 12 lingue, con piena parità di contenuti (`0b6d720`, `18567d9`, `bd836b9`):
  - Le scene d'esempio delle schede introduttive non contengono più testo italiano fisso.
  - Gli esercizi bilaterali usano le frecce ◀ ▶ al posto delle lettere inglesi L/R.
  - In arabo (da destra a sinistra), i controlli con un lato fisico (mano, tasti freccia) restano a sinistra o a destra.
  - Anagrammi tratta le lettere come grafemi con `Intl.Segmenter`, così l'hindi non separa le vocali, e le lingue a parole brevi come il cinese usano la lunghezza più vicina disponibile.
  - Decimali e date seguono la lingua, sempre con cifre latine.
  - In arabo è stato aggiunto `{best}` nel risultato del Tempo di Reazione, in hindi è stato tolto "(Even)/(Odd)" e nella lista inglese una parola duplicata.
  - Spiegazioni di Sprint di Parole e Calcolo con i Punti corrette in tutte le lingue.
  - `tsconfig` usa i tipi ES2022 per `Intl.Segmenter`, mentre il target resta ES2020.
- Nome dell'autore corretto in Sergio Dogliani (`39dec0c`).

### Sicurezza

- Nessun `innerHTML` e validazione più stretta dei salvataggi importati (`e64b8b6`).
- Escape RFC 5545 nel promemoria `.ics` e no-cache per `/license` (`e64b8b6`).
- Patch di sicurezza con Vite 5.4.21 e Wrangler 4.156.2, seguite dall'aggiornamento a Vite 8 indicato sopra (`e64b8b6`, `fb04396`).

## [0.6.0] - 2026-10-31

### Aggiunto

- 12 lingue: inglese, spagnolo, cinese, hindi, arabo, portoghese, francese, russo, tedesco, giapponese, indonesiano e italiano. C'è un file per lingua in `src/locales`, caricato su richiesta, con l'inglese incluso come riserva (`7a05fbc`).
- Menu della lingua in cima alle schermate di benvenuto e Home, nella pagina della privacy e nelle Impostazioni (`7a05fbc`).
- Lettere e voce di Eco per ogni lingua, e Lettura veloce conta i caratteri in cinese e giapponese (`7a05fbc`).
- Layout da destra a sinistra per l'arabo, con gli esercizi che mantengono la disposizione spaziale (`7a05fbc`).
- Sottoinsieme cirillico di Nunito ospitato in proprio (`7a05fbc`).

### Modificato

- La prima visita è in inglese. La scelta viene salvata e ripristinata alla visita successiva (`7a05fbc`).
- Impostato il contatto mostrato nella pagina della privacy (`2e3f72b`).

## [0.5.0] - 2026-10-31

### Aggiunto

- Pubblicazione su Cloudflare Pages: `deploy:web` carica direttamente `dist/` (`150bbcc`).
- Schermata di privacy e note legali (Impostazioni, primo accesso) e `privacy.html` statica, in italiano e inglese (`150bbcc`).
- Cloudflare Web Analytics solo nella build web (`150bbcc`).
- Esportazione e importazione dei progressi in JSON, con validazione e conferma prima di sostituirli (`150bbcc`).
- `public/_headers` con CSP e intestazioni di sicurezza e cache (`150bbcc`).
- Eco: esempio animato di 1-back sulla scheda introduttiva, striscia di memoria nella pratica guidata che evidenzia l'elemento da confrontare e scheda che spiega la modalità doppia la prima volta che compaiono le lettere (`5920667`).
- Eco: schede di apertura e chiusura per ogni serie, contatore dei turni e barra del tempo per ogni quadrato (`8456eb8`).

### Modificato

- Nunito ospitato in proprio (latin e latin-ext), senza più richieste a Google Fonts (`150bbcc`).
- Il service worker mette in cache solo le richieste della stessa origine, con un nuovo nome di cache (`150bbcc`).
- Schermata di studio di Coppie: ogni coppia è una carta collegata in una sola colonna, titolo e suggerimento spiegano che dopo si vedrà solo il simbolo, e il conto alla rovescia è in secondi e si riflette nella barra di avanzamento (`da615dd`).
- Eco: descrizione più semplice e singolare corretto per 1-back (`5920667`).
- Eco: una pressione viene valutata subito e un abbinamento mancato viene segnalato alla fine dello stesso turno. Ogni serie ha almeno il 20% di abbinamenti, con un minimo di 2 (`8456eb8`).
- Eco doppio: la pratica guidata segue il livello del giocatore, così si può provare anche la modalità doppia (`ad68b5e`).

### Corretto

- Eco doppio: lettere scelte perché i nomi pronunciati non si somiglino, con insiemi separati per lingua. La lettera è scritta anche nel quadrato, il parlato non viene più perso dopo `cancel()` e il riscontro su una pressione sbagliata indica il pulsante (`ad68b5e`).
- Controllo di tutti i giochi con un bot che segue le regole (`d353ed7`):
  - **Pilota:** le pressioni andavano al segnale più vicino anche quando si reagiva al cerchio verde, i segnali sul bordo alto non contavano ancora, il riscontro arrivava solo quando il segnale superava l'auto e una pressione a vuoto faceva fallire anche il segnale successivo. Ora le pressioni vanno al cerchio verde a schermo, sono valutate subito e ogni errore spiega il motivo.
  - **Griglia:** il ✓/✗ arrivava dopo gli 1,8 s di visualizzazione della risposta e ora compare subito dopo l'ultimo tocco.
  - L'intruso, Sprint di calcolo e Griglia mostrano la risposta giusta nel banner ✗.
  - Il contesto audio riparte se un browser mobile lo avvia sospeso.

## [0.4.0] - 2026-10-31

### Aggiunto

- Più allenamenti al giorno: finito uno, se ne può iniziare un altro che sceglie le abilità e gli esercizi meno allenati quel giorno (`4fe0729`).
- Ogni risposta mostra un grande banner giusto/sbagliato con un bagliore sullo schermo e, in caso di errore, la risposta giusta. Pulsanti e tessere corretti sono evidenziati (`4fe0729`).

### Modificato

- Colpo d'occhio è più lento: partenza a 700 ms, passi dell'11%, obiettivo 85% e partenza rapida solo alla prima sessione, con pause più lunghe e la soluzione visibile dopo ogni prova (`4fe0729`).

### Corretto

- Eco conta i successi meno i falsi allarmi, così il silenzio non vale più il 70%. I punteggi a staircase dipendono dalla precisione nella seconda metà, e il controllo di calcolo cronometra solo le risposte (`4fe0729`).

## [0.3.0] - 2026-10-31

### Aggiunto

- Script `deploy:vps` che serve il gioco tramite Tailscale sulla porta HTTPS dedicata 8443, con il manifest rinominato in `.json` per ricevere il tipo di contenuto JSON (`c422c4e`).
- Esempio illustrato ed esempio svolto in una riga su ogni scheda introduttiva (`bd9936f`).
- Round di pratica guidata senza punteggio, proposto in automatico la prima volta (`bd9936f`).
- Combo di serie durante il gioco con tono crescente, avvisi di cambio livello e vibrazione (`bd9936f`).
- Risultati con messaggio sul livello, grafico dello storico dei livelli, punti esperienza e livello del giocatore (`bd9936f`).
- 17 traguardi, obiettivo settimanale, serie tollerante, prossimo obiettivo in Home e promemoria giornaliero come evento di calendario scaricabile (`bd9936f`).

### Modificato

- Motore adattivo v2: staircase up-down pesato (Kaernbach) su livelli continui con obiettivo di circa l'80% di precisione, partenza rapida, protezione dalla frustrazione, partenza con riscaldamento e calo dopo le pause (`bd9936f`).
- Azioni della Home chiarite: Allenamento e Misura il tuo Neuro Score (`9b7f400`).
- Note di ricerca di questo ciclo aggiunte a `docs/ricerca-e-proposta.md` (`bd9936f`).

## [0.2.0] - 2026-10-30

### Aggiunto

- Riprogettazione basata sulle evidenze con 17 esercizi adattivi su 8 abilità, su un motore a staircase condiviso con livelli per esercizio salvati tra le sessioni (`a5b424e`).
- Nuovi esercizi: Colpo d'occhio (UFOV), Eco (dual n-back), Doppia regola, Rotazioni, Radar (MOT), Pilota (multitasking), Torri (Torre di Londra), L'intruso, Ultime cifre (running span), Coppie e Lettura veloce (`a5b424e`).
- Allenamento giornaliero scelto tra le abilità meno allenate, nuovo controllo giornaliero a 4 prove, radar delle abilità, obiettivo settimanale, schede "perché funziona", ritmo rilassato e testo grande (`a5b424e`).
- Note di ricerca e motivazioni del progetto in `docs/ricerca-e-proposta.md` (`a5b424e`).

### Modificato

- Gli esercizi esistenti sono diventati adattivi: Corsi anche all'indietro, Riflesso a scelta con go/no-go e Stroop a tempo con cambio di regola (`a5b424e`).
- Il deploy su GitHub Pages è diventato manuale finché il repository resta privato (`3facaac`).

## [0.1.0] - 2026-10-30

### Aggiunto

- Repository creato con licenza MIT (`17beffd`), poi unito al progetto locale (`73cee99`).
- Prima versione, chiamata Synapse Gym: sei esercizi originali, Neuro Score giornaliero, monitoraggio dei progressi, localizzazione in italiano e inglese, supporto offline come PWA e deploy su GitHub Pages (`a89780b`).
