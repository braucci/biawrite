# Registro delle modifiche

## 1.11.1 — 31 dicembre 2026

I link si salvano **soltanto con copia e incolla**: si copia l'indirizzo nel browser, si apre «Link» e si tocca «Incolla».

- Tolta la guida al Comando Rapido e ogni riferimento al menu Condividi. Con la schermata vuota, una riga dice come si comincia.
- Nessun cambiamento all'archivio: i link già salvati restano dove sono, e un file scritto a mano nella cartella `link/` viene ancora letto.
- Collaudo 16: 45 verifiche; una prova usava una data fissa e dal giorno dopo falliva, ora vale in qualunque giorno.

## 1.11.0 — 30 dicembre 2026

I **link**: un solo posto per le pagine trovate navigando, da guardare, da studiare o da conservare.

- **Tre cassetti e i tag.** Il tag dice di che cosa parla una pagina, il cassetto che cosa farne. Pulsante «Link» sulla plancia, con
  quanti link aspettano; schermata con le tre linguette, filtri per tag, ricerca in tutti i cassetti (titolo, indirizzo, tag, appunto;
  accenti indifferenti), filtro «senza tag».
- **Raccolta.** Si incolla un indirizzo (il pulsante «Incolla» legge gli appunti), oppure si salva da Safari con un **Comando Rapido**:
  scrive un file nel repository privato con l'API di GitHub, senza aprire BiaWrite. La guida è nella schermata, con i pezzi da copiare.
- **Cernita.** Dopo aver aperto un link in attesa, la sua scheda chiede che cosa farne: conserva, da studiare, elimina. Spostamenti ed
  eliminazioni si annullano per sette secondi.
- **Tag proposti**: quelli già usati le cui parole compaiono nel titolo o nell'indirizzo, quelli dati allo stesso sito, il genere del sito
  (video, codice, articolo…). Il calcolo avviene sul dispositivo: nessun servizio esterno.
- **Doppioni.** Si tolgono i parametri di tracciamento (`utm_…`, `fbclid`…) e si riconosce la stessa pagina scritta in modi diversi
  (http o https, «www», barra finale, ordine dei parametri, versioni di YouTube e di Wikipedia per telefono). Se due dispositivi salvano
  la stessa pagina le schede si fondono, con tutti i tag e gli appunti.
- **Archivio**: cartella `link/` del repository privato, un file di testo per link, leggibile anche da GitHub. Modifiche fatte su due
  dispositivi si fondono campo per campo. Un file che non contiene un indirizzo si ignora e non si tocca.
- BiaWrite **non contatta i siti segnati**: niente icone, anteprime o titoli presi dalla rete. Il titolo arriva dal Comando Rapido, da ciò
  che si incolla, oppure si ricava dall'indirizzo.
- Impostazioni: il pulsante «Link» si può togliere. Comando `link` per chi ospita la pagina.
- `manifest.webmanifest`: la descrizione parlava ancora di Google Drive.
- Collaudo: `test-link.js` (39 prove) e collaudo 16 nel browser (48 verifiche, GitHub simulato). Restano i due esiti che non dipendono da
  questa versione: nel collaudo 14 l'orizzonte del grafico del peso (legato alla data odierna), nel collaudo 8 la scelta di un file che
  l'ambiente di prova non completa.

## 1.10.2 — 26 dicembre 2026

Il cockpit del diario segnalava come «incongruenze» i giorni con `stato = sospeso`, che invece il formato del
diario prevede: registrazione interrotta su indicazione dell'utente, con kcal e macronutrienti vuoti.

- **«sospeso» è uno stato valido** (`diario.js`). Accanto a `chiuso` e `in_corso`; il messaggio per uno stato davvero
  sconosciuto elenca ora tutti e tre. Maiuscole e spazi attorno al valore non contano.
- **Fuori da medie, conteggi e deficit.** Un giorno sospeso non entra nella media delle kcal, nella media a sette giorni,
  nei giorni entro la soglia, nella serie, nelle medie dei macronutrienti né nel deficit. `indicatori()` aggiunge il
  campo `sospesi`; `giorni` e la copertura non li contano come registrati.
- **Le pesate valgono.** Peso, peso a digiuno stimato, vita e collo di un giorno sospeso restano nelle misure, nella
  tendenza e nell'ultima misura. I pasti già registrati restano visibili.
- **Se un giorno sospeso ha comunque kcal o macronutrienti**, il lettore lo segnala e li ignora (non li scarta in silenzio).
- **Vecchio `diario-alimentare.md`:** un titolo con «registrazione sospesa» vale come giorno sospeso, senza totale.
- **Il cockpit lo mostra senza confonderlo con un dato mancante** (`cruscotto.js`, `diario.css`): nel grafico una colonna
  vuota tratteggiata con la voce di legenda «registrazione sospesa»; nel calendario il segno «–»; nel dettaglio il timbro
  «registrazione sospesa», una spiegazione al posto del quadrante delle calorie, i pasti mancanti come «non registrato»;
  in tabella lo stato «registrazione sospesa». La riga della fonte dice «N giorni registrati (M sospesi)», la sintesi
  elenca le date sospese, il pulsante nella bacheca conta solo i giorni registrati.
- Collaudo: otto prove nuove in `test-diario.js` (88 in tutto) e il collaudo 15 nel browser (20 verifiche, dati
  inventati). Cinque delle otto prove nuove falliscono sulla 1.10.1.
- Nota: nel collaudo 14 una verifica sull'orizzonte del grafico del peso dipende dalla data odierna (il grafico arriva
  fino a «oggi» e il diario di prova finisce il 1° dicembre): fallisce uguale sulla 1.10.1, non è legata a questa modifica.

## 1.10.1 — 1° dicembre 2026

Il grafico del peso, con i dati reali del diario (sei pesate in dodici giorni), era poco leggibile.

- **L'orizzonte segue i dati.** Prima il grafico copriva sempre almeno otto settimane: con undici giorni di pesate tutto
  si ammassava nel quinto di sinistra (circa 4 px al giorno) e le pesate del 29/11, 30/11 e 1/12 si sovrapponevano.
  Ora le pesate occupano circa i due terzi della larghezza (minimo tre settimane, così si vede anche il piano).
- **Segni che non si coprono.** Il raggio dei punti si adatta alla distanza tra pesate vicine (da 5 a 2,5 px).
- **Il primo segno non tocca l'asse.** Il rombo del peso dichiarato (20/11, 92 kg) cadeva sul numero «92».
  Tra l'asse e la prima pesata c'è ora un piccolo scarto.
- **Asse dei giorni.** Oltre alle due date estreme, una data ogni 1, 2, 4… settimane, con una tacca, senza sovrapporsi.
- **Etichetta dell'ultimo valore** a destra del punto e alla sua stessa altezza (prima più in alto, vicina al cerchio vuoto
  della misura dopo colazione).
- Collaudo 14: cinque verifiche nuove sul grafico (segni, rombo, etichetta, date, orizzonte); falliscono sulla 1.10.0.

## 1.10.0 — 1° dicembre 2026

Il diario alimentare cambia formato: al posto del file unico `diario-alimentare.md`, una cartella
`diario_alimentare` con più file. Il lettore e il cockpit sono stati adeguati.

- **Fonte dei numeri: `giornaliero.csv`.** Una riga per giorno, colonne lette per nome (quelle sconosciute si
  ignorano), RFC 4180 (note con virgole e apici raddoppiati), BOM e CRLF tollerati, nessuna dipendenza.
  Un campo vuoto è un dato assente, non zero; in un giorno chiuso il pasto non consumato vale 0, in quello in
  corso un pasto non ancora registrato è vuoto. Valori non numerici, date ripetute e pasti che non sommano alle
  kcal del giorno sono avvisi, non errori.
- **Il giorno** (`BiaDiario.leggiCartella`): data, stato (`chiuso`/`in_corso`), kcal, soglia, TDEE, macronutrienti,
  fibra, i quattro pasti, peso con le condizioni, peso a digiuno stimato, vita, collo, passi, note, deficit.
- **Deficit** = TDEE − kcal, solo sui giorni chiusi, con il TDEE della riga del giorno.
- **Giornata in corso a parte.** Nell'«In sintesi» compare come progressivo (kcal finora, quanto resta sulla soglia,
  pasti registrati) e non entra in medie, conteggi sopra/sotto soglia, deficit accumulato e media mobile. Nel
  grafico è una barra attenuata; nel calendario ha il segno ○.
- **Peso.** La tendenza usa `peso_digiuno_stima_kg` e, in mancanza, `peso_kg` misurato a digiuno; l'ultima misura
  si mostra sempre con le sue condizioni (a digiuno, dopo colazione). Il peso dichiarato (`non_standard`, come
  il 92 kg del 20/11) resta riconoscibile: rombo tratteggiato. Grafico con tre segni e fasce di tocco per ogni misura.
- **Valori fissi** (peso di partenza e obiettivo, ritmo, soglia, proteine, fibra) da `riferimento.md`; la statura,
  se non è scritta, dai due BMI.
- **Consultazione.** Il giorno mostra il suo `giorni/AAAA-MM-GG.md` sotto i numeri; una sezione «Documenti» apre
  `riferimento.md`, `settimane-AAAA.md` e `prodotti.md`; l'elenco dei giorni con dettaglio comprende anche quelli
  prima della prima riga del CSV.
- **Ripiego.** Se manca `giornaliero.csv` e c'è il vecchio `diario-alimentare.md`, si legge come prima (e il cockpit lo
  dice). Il lettore del Markdown non è stato tolto.
- **Cartella.** Chrome ed Edge sul computer: `showDirectoryPicker` in sola lettura, cartella ricordata, si rileggono
  solo i file cambiati. Altrove: campo di scelta della cartella; su iPhone e iPad si possono scegliere i file
  (bastano `giornaliero.csv` e `riferimento.md`).
- **GitHub.** Il diario sale in `diario/` con la stessa struttura, **un file alla volta**: in un solo commit viaggiano
  i file diversi da quelli del repository. I file di `giorni/` si scaricano quando si apre il giorno. Non si
  cancella mai nulla nel repository; un file cambiato da fuori arriva nell'app.
- Collaudo: 80 prove del lettore (`tests/test-diario.js`), nuovo `prova14` (54 verifiche) e `prova8` riscritta sul
  flusso della cartella (65).

**Da fare** (fuori da BiaWrite): l'app per Mac (`biawrite-mac`: `core.Diario`, `consegnaDiario`, `ponte.js`) consegna
ancora il solo vecchio file, quindi lì il cockpit mostra i dati fermi al 30/11 dal ripiego; BiaPrint (`diario.py`) legge
ancora il file unico.

## 1.9.3 — 30 novembre 2026

Correzione: incollando in WordPress ogni riga diventava un blocco a sé, con uno stacco ampio.

- **Causa.** Ogni Invio è un capoverso (`<p>`) e la copia metteva negli appunti un `<p>` per riga: l'editor
  a blocchi di WordPress ne fa altrettanti blocchi, e il tema li separa con lo spazio fra i blocchi. Da
  Bear arrivava invece testo con un solo a capo fra le righe, che WordPress incolla come un unico blocco con
  le righe una sotto l'altra. Verificato con il motore di incolla di Gutenberg (`pasteHandler`): quattro
  `<p>` danno quattro blocchi, un `<p>` con `<br>` ne dà uno, identico al risultato di Bear.
- **Righe unite.** `BiaCore.unisciRighe(html)`: i capoversi consecutivi con lo stesso allineamento
  diventano un solo capoverso con le righe separate da `<br>`. Titoli, elenchi, citazioni, codice, linee e
  capoversi con immagini restano come sono e interrompono la serie; grassetto, corsivo e sottolineato
  passano. Nel testo semplice delle note le righe sono separate da un solo a capo, i blocchi da una riga vuota.
- La copia per WordPress — pulsante **Copia** e copia con la selezione (⌘C, ⌘X) — unisce le righe quando i
  capoversi sono *appena staccati*, *senza spazio* o *con rientro* (Impostazioni → Scrittura); con *ben
  staccati, come in un blog* ogni capoverso resta un blocco a sé. Nelle note `.txt` non cambia nulla: lì le
  righe vuote sono capoversi veri.
- Nel file e nell'editor non cambia niente: ogni Invio resta un capoverso. Ciò che si è appena copiato
  dentro BiaWrite e si incolla in BiaWrite rientra con i capoversi di prima.
- 11 nuove prove del motore (53 in tutto) e collaudo 13 (14 verifiche) sull'app.

## 1.9.2 — 29 novembre 2026

Il deficit di ogni giorno usa il dispendio (TDEE) valido in quella data.

- **Serie del dispendio** (`rif.tdeeSerie`, voci `{data, tdee, bmr}` in ordine di data): il valore di
  partenza dei «Dati di riferimento», con la data del titolo della sezione, e un punto per ogni riga
  «Ricalcolo del gg/mm/aaaa (…): BMR = … ≈ N kcal; TDEE (…) ≈ N kcal». Nelle righe di ricalcolo il valore
  è quello dopo «≈»: dopo «=» c'è la formula.
- `BiaDiario.tdeeAl(rif, data)`: il dispendio dell'ultimo punto con data ≤ quella del giorno (un ricalcolo
  vale dal suo stesso giorno); prima del primo punto, il valore di partenza.
- Ogni giorno ha `g.tdee`; `g.deficit = g.tdee − g.kcal` sulle giornate chiuse. Sul diario reale il
  deficit accumulato passa da 7152 a 6993 kcal (9 giornate chiuse; medio ≈ 777 kcal al giorno).
- `rif.tdee` e `rif.bmr` sono ora i valori più recenti; quelli di partenza restano in `rif.tdeeIniziale`
  e `rif.bmrIniziale`. Peso, ritmo, target e le altre letture della sezione non cambiano.
- Cockpit: la linea del dispendio nel grafico delle calorie è a gradini, come quella della soglia, con la
  scritta del valore più recente; quadrante, giudizio («oltre il dispendio») e bilancio del giorno usano
  il dispendio di quel giorno.
- 7 nuove prove del lettore (48 in tutto) e collaudo 12 (9 verifiche) sul cockpit.

## 1.9.1 — 28 novembre 2026

Correzione: il cockpit mostrava un peso mai misurato.

- **Il peso si legge solo dove è scritto come misura**: nella tabella «Peso e misure» e nelle voci dei
  giorni che cominciano con il nome della misura («Peso: 91,4 kg», «- Pesata (07:30): 91,2 kg»,
  «Circonferenza vita: 96 cm»). Prima bastava un numero vicino alla parola «peso» in qualunque riga del
  giorno: la spiegazione «a 1900 kcal fisse peso di equilibrio ≈ 78 kg» del 28/11 diventava la pesata
  del giorno, e la «previsione della pesata di lunedì 30/11: ≈ 90,4-90,5 kg» quella del 25/11.
- A parità di giorno, la tabella delle misure prevale sulla voce del giorno, che prevale sullo storico.
- Nel testo generale non contano più i pesi con una data futura, quelli «al» una data (traguardi) né
  quelli preceduti da previsione, stima, obiettivo, piano.
- Rete di sicurezza: una pesata che si scosta dalle vicine più di 2,5 kg + 0,5 kg al giorno viene
  scartata e segnalata fra le incongruenze del file.
- 7 nuove prove del lettore (41 in tutto); sul lettore 1.9.0 ne falliscono 6.

## 1.9.0 — 22 novembre 2026

- Agganci per l'**app per Mac** (`biawrite-mac`), senza effetti nel browser: la copia per WordPress passa
  dagli appunti del sistema; il diario alimentare viene seguito dal Mac (sempre in sola lettura); i menu
  nativi chiedono alla pagina nuova nota, ricerca, diario, impostazioni, sincronizzazione; prima di
  chiudersi l'app fa salvare la nota aperta (`BiaWrite.comando`, `BiaWrite.salvaOra`, `BiaWrite.avviso`).
- **⌘B ⌘I ⌘U** (Ctrl su Windows e Linux) nella pagina formattata: grassetto, corsivo, sottolineato, gestiti
  dalla pagina stessa, quindi uguali in ogni browser e nell'app per Mac.
- Collaudo 11: barra di formattazione, scorciatoie, comandi per chi ospita la pagina.

## 1.8.1 — 22 novembre 2026

- **Scrivere sul telefono**: con la tastiera aperta la barra in alto si ritira e restano gli strumenti di
  scrittura; la riga che si scrive resta sempre sopra la capsula ˄ ˅ ✓ che iOS appoggia sulla pagina.
- I campi di scrittura chiedono al browser di non proporre i dati dei contatti.

## 1.8.0 — 22 novembre 2026

- **Aspetto rifatto.** Cartelle piccole come le icone del Finder, con il nome sotto e i colori delle
  note come pallini. Foglietti ridisegnati e in quattro formati scelti dal contenuto: striscia,
  foglietto, scheda da schedario, tabulato.
- **Cartella «Fissate»**: le note con la puntina stanno in una cartella loro, in testa.
- **Plancia** in testa alla bacheca: data, meteo, diario. Il **diario alimentare** si apre da un
  pulsante, non più da una cartella fra le note.
- **Meteo** della località scelta (Open-Meteo): tempo di adesso con icona, temperatura, minima e
  massima, pioggia, vento, prossime ore, domani. Spento finché non si sceglie una località.
- **Stile terminale**, in alternativa alla scrivania: tutto a spaziatura fissa, riquadri, cartelle a
  elenco; scuro di serie, chiaro a richiesta.

## 1.7.1 — 22 novembre 2026

- **Diario in sola lettura, dichiarato e verificato**: il file si apre esplicitamente in modalità di
  lettura e il permesso di scrittura non viene mai chiesto; il cockpit lo dice («sola lettura») e i
  comandi si chiamano «Leggi il file» / «Rileggi il file». Nuove prove automatiche: file identico dopo
  l'uso, nessuna richiesta di scrittura, nessuna API di scrittura nel modulo.
- La copia del diario nel repository privato si può escludere (*Impostazioni → Aspetto*).

## 1.7.0 — 22 novembre 2026

- **Diario alimentare**, modulo nuovo: una cartella fissa in bacheca che si apre su un cockpit
  ricavato dal file `diario-alimentare.md` (mai modificato). Andamento delle calorie con soglia,
  dispendio e media mobile; peso, BMI, percorso verso l'obiettivo e misure; indicatori sui giorni
  chiusi (media, deficit medio e accumulato, giorni entro la soglia, proteine, fibra, passi, quota di
  energia dai macronutrienti); calendario dei giorni registrati; per ogni giorno lo strumento delle
  calorie, gli obiettivi, il bilancio, i pasti con alimenti e stime, le note.
- Il diario si aggiorna scegliendo il file; in Chrome e Edge il file viene ricordato e riletto da solo.
  Con GitHub collegato viaggia nel repository privato, in `diario/`, e arriva sugli altri dispositivi.
- Giorno, notte, telefono e stampa; colori dei grafici verificati per chi non distingue i colori.

## 1.6.0 — 22 novembre 2026

- **Cartelle dei mesi**: la bacheca raccoglie le note in una cartella per mese, sotto un titolo per
  anno; la cartella è il mese di nascita della nota e non cambia quando la si ritocca. Le note con la
  puntina restano in testa. Freccia, tasto indietro del telefono e ricarica funzionano come ci si
  aspetta; la ricerca guarda dappertutto. Nel repository nulla cambia. L'elenco unico resta disponibile
  in *Impostazioni → Aspetto*.
- **Modalità notturna**: giorno, notte o come il dispositivo, decisa prima del disegno della pagina.
- **Sfondo pastello** lieve con luce e ombra morbide, in cinque tinte; i quadretti diventano un'opzione.
- **Spaziatura fissa** (IBM Plex Mono, incluso): di serie per le note `.txt`, a scelta per tutte o per
  nessuna, anche nell'anteprima dei foglietti; tasto **M** per un blocco a spaziatura fissa nelle `.md`.
- **Foglietti più veri**: aloni di tazza, gocce e pieghe su alcuni di essi, uguali su ogni dispositivo
  e senza toccare il testo; movimenti a molla, entrata a cascata, puntina che si pianta, eliminazione
  che scivola via; nessuna animazione con «riduci movimento».

## 1.5.0 — 22 novembre 2026

- **Spazio fra i capoversi** a scelta (*Impostazioni → Scrittura*): appena staccati (nuovo predefinito,
  al posto dello spazio ampio), senza spazio come a macchina, con rientro della prima riga come nei libri,
  ben staccati come in un blog. Cambia solo l'aspetto: nel file e in WordPress ogni Invio resta un
  capoverso; Maiuscolo+Invio va a capo dentro lo stesso capoverso.

## 1.4.0 — 22 novembre 2026

- **Importazione dei backup di Bear** (`.bear2bk`, anche cartelle `.textbundle` e file `.textpack`):
  date di creazione e modifica, puntine, immagini e allegati, cestino a scelta. Gli a capo di Bear
  diventano a capo veri; le note di codice e LaTeX restano testo esatto; `==evidenziato==` e le vecchie
  immagini di Bear 1 sono convertite; gli allegati non citati restano visibili. Reimportare non duplica
  e non tocca le note modificate in BiaWrite.
- **Immagini**: conservate nel repository in `note/allegati/`, mostrate nell'editor, scaricate una volta
  e tenute in una copia locale; nel testo resta sempre l'indirizzo vero.
- **Migliaia di note**: bacheca a blocchi, ricerca con un attimo di pausa, scritture in blocco, lotti di
  300 note, ricezione parallela, conteggio dell'avanzamento nello stato, freno sulle richieste a GitHub.
- Motore: gli elenchi numerati che non partono da 1 conservano il numero; le caselle `- [ ]` non vengono
  alterate. Il titolo automatico salta le righe senza testo.
- Le immagini esterne in `http://` non sono più bloccate.

## 1.3.0 — 22 novembre 2026

- **Puntina**: dal menu del foglietto o della nota aperta, «Fissa in alto» tiene una nota in testa alla
  bacheca, anche cercando. La puntina è disegnata sul foglietto e viaggia nell'indice del repository
  (`"fissata": true`), quindi compare su tutti i dispositivi. Fissare non cambia la data; la copia di
  una nota fissata nasce senza puntina.

## 1.2.0 — 22 novembre 2026

- **Archivio su GitHub** al posto di Google Drive: le note stanno in un repository privato, nella
  cartella `note/`. Ogni giro di salvataggio è un solo commit; rinomine, colori e date viaggiano
  nell'indice `note/.biawrite.json`. Niente più console di Google né permessi da rinnovare ogni ora.
- Collegamento guidato: link a GitHub precompilati per il repository privato e per la chiave;
  controllo che il repository sia privato (altrimenti BiaWrite rifiuta di usarlo) e che la chiave
  possa scrivere; errori spiegati.
- **Chiave cifrata** con il PIN e, dove il browser lo consente, con l'impronta (WebAuthn PRF).
- **Importazione** delle vecchie note: file `.md`, `.txt`, `.html`, cartelle, archivi `.zip`;
  date originali, doppioni riconosciuti, testi di Windows con gli accenti giusti, trascinamento
  sulla bacheca.
- Conflitti risolti con una copia «(altra versione …)»; rinomine fatte sul sito di GitHub seguite.
- Sul telefono la ricerca sta su una riga sua; il titolo non si ripete nell'anteprima del foglietto.
- Il service worker cancella solo le proprie cache.

## 1.1.0 — 22 novembre 2026

- Foglietti realistici: quadrati, attaccati storti ciascuno a modo suo, ombra da carta sollevata,
  orecchia piegata nell'angolo, grana della carta, scrittura a mano (carattere Kalam, incluso).
- «Copia» diventa un gesto solo: tutta la nota negli appunti come testo formattato. Tolte le voci
  per blocchi, HTML e Markdown.
- Il pulsante delle azioni di ogni foglietto sta in alto a destra.

## 1.0.0 — 22 novembre 2026

Prima versione.

- Bacheca a foglietti con anteprima, otto colori, ricerca nel testo.
- Editor per file `.md` (grassetto, corsivo, sottolineato, allineamenti, titoli, elenchi,
  citazioni, collegamenti) e per file `.txt`.
- Salvataggio automatico in IndexedDB e sincronizzazione con la cartella `BiaWrite` di Google Drive
  (ambito `drive.file`), con gestione dei conflitti tramite copia.
- Uso senza rete; installazione come app.
- Copia come testo formattato, blocchi WordPress, HTML, Markdown.
- Blocco con PIN e con impronta o volto.
