# BiaWrite — note tecniche

## Struttura

| File | Ruolo |
|---|---|
| `index.html` | struttura della pagina e fogli di stile |
| `tema.js` | giorno o notte e colore del tavolo, applicati **prima** che la pagina sia disegnata (niente lampo bianco); segue il sistema anche ad app aperta |
| `core.js` | **motore**: HTML dell'editor ⇄ Markdown, sanificazione, esportazioni. Nessuna rete, nessuna interfaccia |
| `archivio.js` | **archivio**: lettura e scrittura del repository GitHub (API REST «Git Database»). Nessuna interfaccia |
| `importa.js` | **importazione**: lettura di file, cartelle e archivi `.zip`, decodifica dei testi. Nessuna interfaccia |
| `app.js` | **applicazione**: bacheca, editor, archivio locale, sincronizzazione, blocco, importazione |
| `stile.css` | l'aspetto della bacheca nei due stili (scrivania e terminale): plancia, cartelle, formati dei foglietti |
| `meteo.js` | **meteo della plancia**: richiesta a Open-Meteo, memoria dell'ultima risposta, icone, ricerca delle località |
| `diario.js` | **diario alimentare, lettore**: dalla cartella (`giornaliero.csv`, `riferimento.md`; ripiego sul vecchio Markdown) al modello (giorni, pasti, macronutrienti, misure) e agli indicatori. Nessuna interfaccia, nessuna dipendenza |
| `cruscotto.js`, `diario.css` | **diario alimentare, cockpit**: grafici SVG, calendario, giorno, documenti; copia locale dei file, cartella ricordata e sincronizzazione file per file |
| `link.js` | **link, motore**: scheda di un link, indirizzi ripuliti, doppioni, fusioni, tag proposti, ricerca. Funzioni pure |
| `raccolta.js`, `raccolta.css` | **link, schermata**: cassetti, cernita, guida al Comando Rapido; copia locale e preparazione di ciò che va e viene dal repository |
| `config.js` | nome proposto per il repository delle note e cartella; **nessun segreto** |
| `sw.js` | service worker: cache dei file dell'app per l'uso senza rete |
| `manifest.webmanifest`, `icon*` | installazione sulla schermata Home |
| `fonts/` | Kalam (foglietti) e IBM Plex Mono (spaziatura fissa), licenza SIL OFL, incluse |
| `privacy.html` | informativa |
| `tests/` | collaudo del motore (`test.html`) e dell'app (`e2e/`) |

Nessuna dipendenza esterna, nessuna fase di compilazione, nessuno script di terzi. La
Content-Security-Policy in `index.html` ammette script solo dal sito stesso e connessioni solo verso
`api.github.com`.

## Il repository delle note

```
biawrite-note/            (privato)
├── note/
│   ├── .biawrite.json    indice dei metadati
│   ├── Idea per il blog.md
│   ├── Lista della spesa.txt
│   └── allegati/
│       └── 1caf9a3d/     una cartella per nota (dall'identificativo di Bear)
│           └── foto.jpg
├── diario/               copia del diario alimentare (facoltativa)
└── link/                 un file per link
```

Il titolo di una nota è il nome del suo file. Colore, «titolo automatico» (preso dalla prima riga),
data di modifica, data di creazione (`creata`, se diversa), puntina (`"fissata": true`) e, per le note
importate da Bear, il loro identificativo (`bear`) stanno nell'indice, così il contenuto dei file resta
testo puro:

```json
{ "formato": 1,
  "note": { "Idea per il blog.md": { "colore": "giallo", "auto": true, "mod": "2026-11-22T08:10:00.000Z" } } }
```

Sono considerati solo i file `.md`, `.markdown` e `.txt` direttamente dentro `note/`. Un file senza
voce nell'indice prende un colore ricavato dal nome e la data in cui BiaWrite lo vede per la prima volta.

Il Markdown prodotto usa `**grassetto**`, `*corsivo*`, `~~barrato~~`, titoli `#`, elenchi `-` e
`1.`, citazioni `>`, collegamenti `[testo](url)`; sottolineato e allineamenti in HTML. Proprietà
verificata: per ogni contenuto `h`, posto `m = htmlToMd(h)`, vale `htmlToMd(mdToHtml(m)) = m`.

## Sincronizzazione

Ogni nota locale (IndexedDB) ricorda `path` e `sha`: dove sta nel repository e quale versione vi ha
visto l'ultima volta (`sha` è l'identificativo git del contenuto, SHA-1 di `blob <n>\0<byte>`,
calcolabile anche nel browser).

**Un giro** (`giro()` in `app.js`):

1. **Istantanea** del ramo: `GET git/ref/heads/main`; se il commit è cambiato, `GET git/commits/…` e
   `GET git/trees/…?recursive=1`, più l'indice se è cambiato. Se il ramo è fermo costa una richiesta.
2. **Ricezione**: per ogni file della cartella si confronta lo `sha` con quello noto. Si scaricano i
   file nuovi o cambiati, se in locale non sono in modifica; un file sparito il cui `sha` ricompare
   con un altro nome è una **rinomina** fatta altrove e viene seguita; un file sparito e basta è
   un'eliminazione (ma se in locale era in modifica, la nota si ricrea).
3. **Invio** in un solo commit: `POST git/trees` (con `base_tree`, contenuti in linea, eliminazioni
   con `sha: null`, l'indice aggiornato), `POST git/commits`, `PATCH git/refs/heads/main` con
   `force: false`. Se nel frattempo il ramo è andato avanti GitHub risponde 422: si rilegge e si
   ripete. Una rinomina senza modifiche riusa lo `sha` del contenuto, senza ricaricarlo.
4. **Conflitto**: se una nota è stata modificata qui e il suo file nel repository ha uno `sha` diverso
   da quello noto, la versione del repository viene conservata, nello stesso commit, come file
   «(altra versione gg-mm hh.mm)» che punta allo stesso `sha`; la versione locale prende il posto
   dell'originale.
5. Le note da inviare vanno a **lotti** di al massimo 150 file o circa 1,5 MB per commit.

Un repository vuoto non ha rami e l'API Git Database risponde 409: il primo file (l'indice) si crea
con `PUT contents/…`, che inizializza il ramo.

**Quando**: tre secondi dopo l'ultima modifica, e comunque ogni trenta secondi di scrittura continua;
subito tornando alla bacheca o quando la pagina va in secondo piano; all'apertura, al ritorno in primo
piano e al ritorno della rete per ricevere. In ogni sessione, alla prima sincronizzazione, si controlla
che il repository sia ancora privato; se non lo è, BiaWrite smette di scrivere e lo dice.

Le richieste usano `cache: 'no-store'`: l'API di GitHub risponde con `max-age=60` e una cache del
browser restituirebbe un ramo vecchio fino a un minuto.

## Collegamento e chiave

Al collegamento (`provaCollegamento`): se il nome non contiene il proprietario lo si ricava da
`GET /user`; `GET /repos/…` deve rispondere e dire `private: true`; poi `prepara()` crea la cartella
se il repository è vuoto, altrimenti prova a creare un oggetto albero senza toccare il ramo, per sapere
subito se la chiave può scrivere (403 altrimenti).

I collegamenti precompilati usano i parametri documentati da GitHub:
`github.com/new?name=…&visibility=private&description=…` e
`github.com/settings/personal-access-tokens/new?name=…&description=…&expires_in=none&contents=write`.
La scelta del repository non è precompilabile: va fatta nel modulo.

## Blocco

Cifratura «a busta»:

- una chiave **maestra** casuale di 256 bit cifra (AES-GCM) la chiave di GitHub → `tokenCifrato`;
- il **PIN**, con PBKDF2-SHA-256 a 310 000 iterazioni e sale casuale, produce 512 bit: i primi 256
  servono a verificare il PIN, gli altri cifrano la maestra → `lock.kPin`;
- l'**impronta** usa l'estensione PRF di WebAuthn: l'autenticatore restituisce un segreto legato alla
  credenziale e a un sale; con HKDF-SHA-256 se ne ricava la chiave che cifra la maestra → `lock.bio`.
  Se l'autenticatore non supporta PRF, l'impronta non viene attivata.

Sbloccando in uno dei due modi si riottiene la maestra e quindi la chiave di GitHub. Cambiare il PIN
ricifra solo la maestra. Al riblocco (cinque minuti in secondo piano) maestra e chiave escono dalla
memoria. Dopo quattro PIN errati le attese crescono. La copia locale delle note non è cifrata.

## Importazione

`importa.js` raccoglie i file scelti, quelli di una cartella (`webkitdirectory`) o trascinati
(`webkitGetAsEntry`, cartelle comprese) e apre gli archivi `.zip` con un lettore minimo: indice
centrale, voci memorizzate o compresse (`DecompressionStream('deflate-raw')`), nomi in UTF-8 o, se non
dichiarati e non validi come UTF-8, nella codifica OEM CP437/850 dei vecchi zip di Windows. I testi
sono letti come UTF-8 se validi, come UTF-16 se marcati, altrimenti come Windows-1252. Gli HTML passano
per il sanificatore e diventano Markdown. Sono saltati, con il motivo, i file di altro tipo, vuoti,
protetti da password o più grandi di 2 MB; ignorati in silenzio gli scarti di sistema (`__MACOSX`,
file nascosti, `Thumbs.db`). Un doppione è una nota con lo stesso titolo e lo stesso contenuto.

## Importazione da Bear

Un `.bear2bk` è uno zip con un `backup.json` e una cartella `*.textbundle` per nota: `info.json`
(sotto `net.shinyfrog.bear`: `creationDate`, `modificationDate`, `pinned`, `trashed`, `locked`,
`uniqueIdentifier`), `text.md`, `assets/`. Lo stesso lettore accetta cartelle `.textbundle` e file
`.textpack`. Conversione (`testoBear` in `importa.js`):

1. **Classificazione.** Una nota è «tecnica» se contiene LaTeX (`\[`, `$$`, `\begin{`, `\frac`,
   `\section`…) o se almeno il 40 % delle righe ha segni inequivocabili di codice (`#include`, `def`,
   `import`, tag HTML a inizio riga, righe di sole parentesi, assegnazioni, CSS, gnuplot). Le note
   tecniche diventano `.txt` identici all'originale, tolto il `# ` che Bear antepone al titolo.
2. **A capo.** Fra due righe di testo consecutive si aggiungono due spazi (a capo esplicito); fra blocchi
   di specie diversa (testo, elenco, citazione, tabella, HTML, linea) una riga vuota; titoli e recinti
   di codice si delimitano da sé; dentro i recinti nulla cambia. La trasformazione aggiunge solo spazi
   finali e righe vuote: togliendoli si riottiene l'originale. Proprietà verificata su tutte le 2.373
   note di un backup reale.
3. **Sintassi di Bear.** `==x==` → `<mark>x</mark>` fuori dal codice in linea; `[image:ID/nome]` e
   `[file:ID/nome]` di Bear 1 → collegamenti Markdown a `assets/nome`; gli allegati non citati sono
   aggiunti in fondo.
4. **Allegati.** `assets/` diventa `allegati/<id>/`, con `<id>` = primi 8 caratteri dell'identificativo
   di Bear; i file vanno nel deposito locale «allegati» e poi nel repository come oggetti git
   (`POST git/blobs`, base64) in commit da al più 40 file, prima delle note.

**Doppioni.** Dentro un backup ogni nota è importata, anche se uguale a un'altra. Una nota già
presente in BiaWrite corrisponde a una nota di Bear se ne porta l'identificativo; se il testo
(a meno di spazi e maiuscole) è lo stesso viene proposta di aggiornarla, se è stato modificato in
BiaWrite resta com'è. Senza identificativo si confronta il testo; ogni nota presente può corrispondere
a una sola nota importata.

**Nell'editor** le immagini con indirizzo relativo (`allegati/…`) si mostrano da un `blob:` creato dalla
copia locale (o scaricato una volta dal repository e poi conservato); l'indirizzo vero resta in
`data-vero` e viene rimesso nel testo a ogni salvataggio. La copia negli appunti le esclude.

**Molte note.** La bacheca disegna 120 foglietti alla volta e aggiunge gli altri scorrendo
(`IntersectionObserver`); la ricerca aspetta 120 ms; l'importazione scrive in IndexedDB in una sola
transazione; l'invio va a lotti di 300 note o 1,5 MB; la ricezione usa 8 richieste parallele; lo stato
mostra quante note mancano. Le richieste che creano contenuti passano per un freno (al più 60 al
minuto), sotto il limite secondario di GitHub (80 al minuto, 500 all'ora).

Un backup reale di 2.373 note e 26 immagini: lettura ed esame in circa 7 s; 10 commit e 26 oggetti
per caricare tutto.

## Plancia, meteo, stili (1.8)

**Plancia** (`#plancia`, fuori da `#note`): ridisegnata a ogni `disegna()`, vuota e nascosta dentro una
cartella e durante la ricerca. Il riquadro del meteo si aggiorna da solo (`aggiornaMeteo`), senza
ridisegnare la bacheca.

**Meteo** (`meteo.js`). `prendi(luogo)` restituisce la risposta in memoria (`localStorage`,
`biawrite.meteo`) se ha meno di 30 minuti e le coordinate sono le stesse; altrimenti chiede
`api.open-meteo.com/v1/forecast` (grandezze `current`, `hourly`, `daily`, due giorni, fuso
automatico) e riduce la risposta a ciò che la plancia mostra. Se la rete manca torna l'ultima risposta
con `vecchio: true`. Le località vengono da `geocoding-api.open-meteo.com/v1/search`. La CSP ammette
solo questi due host oltre a GitHub. Senza `S.meteo` non parte nulla. Le icone sono SVG al tratto
(24 × 24) disegnate qui, una per famiglia di codici WMO, con la variante notturna per il sereno.

**Cartelle.** Markup: icona (`.ic`, due pseudo-elementi: dorso con linguetta e davanti), nome, conto,
pallini dei colori. «Fissate» è una cartella virtuale (`data-mese="fissate"`, classe `speciale`):
`inCartella(n, c)` decide l'appartenenza. Nelle viste a elenco le note fissate hanno una griglia loro
(`.griglia.fissate`), perché la griglia delle note è a incastro e mescolerebbe le due famiglie.

**Formati.** `formato(n)` dipende solo dal contenuto. La griglia ha righe basse e uguali
(`grid-auto-rows`) e `grid-auto-flow: dense`: striscia 1 riga, foglietto 2, tabulato 3 (2 se corto),
scheda 2 righe × 2 colonne.

**Stili.** `html[data-stile]` (messo da `tema.js` prima del disegno). Lo stile terminale ridefinisce
i gettoni (caratteri tutti su `--fissa`, colori) e poche regole di forma in coda a `stile.css`; nessun
markup diverso. In stile terminale «tema automatico» significa notte.

## Tastiera del telefono (1.8.1)

`tastiera()` in `app.js`, chiamata a ogni `resize`/`scroll` di `visualViewport` e a ogni cambio di fuoco:
la tastiera è «aperta» se un campo di scrittura dell'editor ha il fuoco e il riquadro visibile è più basso
di almeno 140 px dell'altezza piena (misurata quando nessun campo ha il fuoco, e azzerata se cambia la
larghezza, cioè girando il telefono). Allora `#app[data-tastiera="1"]` e, solo su schermi stretti o
tattili, `#barra` sparisce. `cursoreInVista()` misura il cursore (dalla selezione nella pagina
formattata; con una copia invisibile nella textarea, perché lì il testo va a capo) e fa scorrere
`#foglio` perché resti almeno 76 px sopra il bordo inferiore: su iOS 26 la capsula della tastiera
galleggia sopra la pagina invece di rimpicciolire il riquadro visibile. Interviene solo quando si scrive
o si sposta il cursore, mai mentre si scorre per rileggere. La barra accessoria di iOS non si può
nascondere da una pagina web né da una webapp installata.

## Chi ospita la pagina: l'app per Mac (1.9)

L'app per Mac (`biawrite-mac`) carica questa webapp in un WKWebView, servita dal Mac stesso su
`http://127.0.0.1:47219` (un contesto sicuro: `crypto.subtle` e IndexedDB funzionano), e inserisce prima
di ogni script `window.BiaMac`. La webapp lo usa solo se c'è; nel browser nulla cambia.

- `copia(html, testo)` → se esiste `BiaMac.copia`, gli appunti li riempie l'app (HTML e testo semplice);
  altrimenti la via consueta del browser.
- Cockpit: «Leggi / Rileggi il file» chiama `BiaMac.diario()` (il pannello di scelta è quello del Mac, e il
  file lo segue l'app, in sola lettura); l'app consegna il testo con `BiaCruscotto.imposta(testo, {origine:
  'file', modificato, dimensione})`, che fa le stesse verifiche del file scelto a mano. **Dalla 1.10.0 questo è un solo
  file, cioè il vecchio `diario-alimentare.md`** (ripiego): l'app Mac va ancora adeguata alla cartella (vedi il registro
  delle modifiche, «Da fare»); l'API della cartella è `BiaCruscotto.impostaCartella(file, opz)` con `file` = percorso→testo. `imposta` attende
  `avvia()`, così una consegna arrivata a pagina appena aperta non viene sovrascritta dallo stato salvato.
- `BiaWrite.comando(nome)` — `impostazioni`, `sincronizza`, `nuova`, `cerca`, `diario`, `bacheca` — per i
  menu dell'app; restituisce `false` a dispositivo bloccato o per un nome sconosciuto. In `app.js` la
  funzione si chiama `comandoMenu`, perché `comando` è la barra di formattazione: nella stessa closure una
  seconda dichiarazione con lo stesso nome sostituirebbe la prima.
- `BiaWrite.salvaOra()` scrive subito la nota aperta in IndexedDB, senza attendere il salvataggio
  automatico: l'app lo chiama prima di chiudersi.
- ⌘B ⌘I ⌘U (o Ctrl) nella pagina formattata li gestisce la pagina, con `preventDefault`: in WKWebView un
  tasto non gestito dalla pagina passa ai menu dell'app.

## Bacheca, temi e movimento

**Cartelle dei mesi.** Sono virtuali: nascono a ogni disegno dalla data di nascita della nota
(`creata`, sincronizzata nell'indice `note/.biawrite.json`; in mancanza, la data di modifica).
Si raggruppa per nascita e non per modifica perché è un dato stabile: ritoccare una nota non la
sposta. Il repository non cambia struttura. La vista ha tre modi: *radice* (note fissate, poi un
titolo per anno e le cartelle dei suoi mesi), *cartella* (note del mese, fissate in testa, poi per
nascita decrescente, disegnate a blocchi di 120), *elenco* (ricerca, o bacheca «tutte insieme»).
L'apertura di una cartella è una voce della cronologia del browser (`history.pushState`), così il
tasto indietro di Android, il gesto di iOS e quello del mouse escono dalla cartella; ricaricando
la pagina si resta dove si era. Una nota nuova, alla chiusura, porta alla cartella del suo mese
sostituendo la voce corrente se si era già in un'altra cartella.

**Tema.** La notte è una classe (`html.notte`) che ridefinisce le variabili di colore; la sceglie
`tema.js` da *Impostazioni* (giorno, notte, come il dispositivo) prima del primo disegno. Lo sfondo
è un pastello (`--tavolo`, sei scelte con `data-sfondo`) sotto due gradienti radiali che fanno
luce e ombra e una grana leggera; i quadretti restano come opzione. `meta theme-color` segue il
tavolo, così anche la barra del telefono cambia colore.

**Macchie e pieghe.** Ogni foglietto ricava da un hash della propria impronta (data di nascita, o
nome) un'inclinazione e, con probabilità circa 28 %, un segno: alone di tazza, alone interrotto o
goccia; con probabilità 13 % una piega. I segni sono SVG in linea con `feTurbulence` +
`feDisplacementMap` (bordi irregolari), posati con `mix-blend-mode: multiply` sotto il testo
(`z-index`) e senza intercettare il tocco. Dimensioni e posizione sono in percentuale del foglietto,
così restano proporzionati sul telefono. Lo stesso foglietto ha gli stessi segni su ogni dispositivo.

**Movimento.** Proprietà di trasformazione separate (`rotate`, `translate`, `scale`) con una curva a
molla (`cubic-bezier(.34, 1.36, .64, 1)`): il foglietto si solleva e si raddrizza un poco sotto il
puntatore. L'ombra che cresce è uno pseudo-elemento di cui varia solo l'opacità, che il browser
compone senza ridisegnare. Entrata a cascata (26 ms fra un foglietto e l'altro, al massimo 22
passi), puntina che si pianta, foglietto eliminato che scivola via. Con `prefers-reduced-motion`
tutte le animazioni sono spente.

**Spaziatura fissa.** Una sola regola (`fissaPer`) decide per l'editor e per l'anteprima del
foglietto: di serie solo i `.txt`, a scelta tutte o nessuna. Nell'editor Markdown il tasto **M**
alterna `<pre>` e `<p>` (`formatBlock`); il motore scrive `<pre>` come blocco recintato da backtick.

## Diario alimentare

Modulo facoltativo: se `diario.js` e `cruscotto.js` non sono caricati, `app.js` funziona come prima.

**Flusso dei dati.** Una sola fonte dei numeri: `giornaliero.csv`, nella cartella `diario_alimentare`
scritta altrove (dal 1° dicembre 2026; prima un unico `diario-alimentare.md`). BiaWrite non la
modifica e non conserva dati derivati: ogni grandezza del cockpit è ricalcolata dal testo a ogni
apertura (`BiaDiario.leggiCartella` → `BiaDiario.indicatori`). Così un file corretto a mano corregge tutto.

```
cartella scelta / ricordata ──► copia locale (IndexedDB «biawrite-diario») ──► repository privato
 (o file singoli, o vecchio .md)             ▲                                   diario/<stesso percorso>
                       altri dispositivi ◄───┴─────────────────────────────────────────┘
```

Contenuto della cartella: `giornaliero.csv` (numeri), `riferimento.md` (valori fissi), `giorni/AAAA-MM-GG.md`
(dettaglio di un giorno, nome = data), `settimane-AAAA.md` e `prodotti.md` (consultazione),
`diario-alimentare.md` (vecchio file, fermo al 30/11/2026: ripiego).

- **Stato del cockpit** (`cruscotto.js`): `st = {file, shas, meta, sporco, modificato, dimensione, origine, quando}`.
  `file` è percorso→testo; `shas` percorso→sha git (anche dei file non ancora scaricati); `meta`
  percorso→`dimensione:data` per accorgersi di ciò che è cambiato. I percorsi sono relativi alla cartella
  (`giornaliero.csv`, `giorni/2026-12-01.md`).
- **Lettura della cartella.** Con `showDirectoryPicker({id: 'biawrite-diario', mode: 'read'})` (Chrome, Edge) il
  riferimento è conservato in IndexedDB e riletto all'apertura e al ritorno sulla scheda, se il permesso è già
  concesso; si rileggono **solo i file cambiati** (dimensione e data). Altrove `<input type=file multiple
  webkitdirectory>`; i nomi si riconducono agli ultimi due segmenti del percorso, un `AAAA-MM-GG.md` solo è un
  giorno, un solo `.md` sconosciuto è il vecchio diario. Limiti: 5 MB per file, 60 MB in tutto.
- **Sincronizzazione.** `archivio.js` accetta `altre: ['diario']`: l'istantanea (che legge comunque tutto l'albero
  del repository) riporta anche i file di quelle cartelle in `ist.altri` (percorso→sha), senza richieste in più.
  In `giro()` di `app.js`, `sincronizzaDiario(ist)` invia i soli file il cui sha è diverso da quello remoto, in **un
  commit solo** («BiaWrite: aggiorna il diario alimentare (N file)», `arch.scrivi` con più percorsi); altrimenti
  scarica ciò che nel repository è diverso: subito tutti i file tranne `giorni/`, un file di giorno solo quando
  si apre (`Cru.carica` → `opz.scarica(percorso, sha)`). Non si cancella mai nulla nel repository. Il testo di un
  file cambiato altrove si scarta e si riscarica; `impostaRemoto` passa gli sha remoti, sicché lo sha locale è
  quello remoto (un BOM o un a capo diverso non fanno ripartire il ciclo). Se due dispositivi caricano file
  diversi vale l'ultimo a sincronizzare: sono comunque copie degli stessi file.

**Sola lettura, per costruzione.** I file d'origine non sono mai scritti: `<input type=file>` dà oggetti `File` in sola
lettura; `showDirectoryPicker` è chiamato con `mode: 'read'` e `requestPermission` solo con `{ mode: 'read' }`, sicché
`createWritable()` fallirebbe comunque. Nel modulo non compare alcuna API di scrittura su file (il collaudo lo
verifica sul sorgente e sui file: stessi byte e stessa data di modifica dopo l'uso). Il flusso è a senso unico:
cartella → copia locale → copia nel repository; nulla torna ai file. La copia nel repository si esclude con
`S.copiaDiario = 'no'` (né invio né ricezione).

**Lettore del CSV** (`BiaDiario.leggiCsv`, senza dipendenze). RFC 4180: campi fra apici con virgole, a capo e apici
raddoppiati; BOM e CRLF tollerati; separatore virgola, decimali con il punto. Le colonne si leggono **per nome**
(l'ordine non conta, le sconosciute si ignorano): `data`, `stato`, `kcal`, `soglia_kcal`, `tdee_kcal`,
`carboidrati_g`, `proteine_g`, `grassi_g`, `fibra_g`, `colazione_kcal`, `pranzo_kcal`, `spuntini_kcal`, `cena_kcal`,
`peso_kg`, `peso_condizioni`, `peso_digiuno_stima_kg`, `vita_cm`, `collo_cm`, `passi`, `note`. Un campo vuoto è
`null`, mai 0; un pasto non consumato in un giorno chiuso vale 0, uno non ancora registrato nel giorno in corso
è `null`. Un valore che non è un numero, una data ripetuta, pasti che non sommano alle kcal del giorno sono
**avvisi** (in alto nel cockpit), non errori.

Oggetto del giorno (`origine: 'csv'`): `data` (ISO), `stato` (`'chiuso'|'in_corso'`), `kcal`, `soglia`, `tdee`,
`carboidrati`, `proteine`, `grassi`, `fibra`, `pasti` (oggetto `{colazione, pranzo, spuntini, cena}`), `peso`,
`pesoCondizioni`, `pesoDigiunoStima`, `pesoTendenza`, `vita`, `collo`, `passi`, `note`, `deficit`; gli alias
`macro: {c, p, g, f}` e `acqua: null` tengono in piedi la parte di interfaccia scritta per il vecchio modello (che
ha `pasti` come elenco: l'interfaccia li regge entrambi, e il vecchio modello porta `origine: 'md'`).

- **Deficit** = `tdee_kcal` − `kcal`, **solo nei giorni chiusi** (nel giorno in corso è `null`).
- **Giornata in corso**: mostrata a parte (progressivo, quanto resta sulla soglia, pasti registrati); mai in
  medie, conteggi sopra/sotto soglia, deficit accumulato, serie della media mobile.
- **Tendenza del peso** = `peso_digiuno_stima_kg` se c'è, altrimenti `peso_kg` se `peso_condizioni = digiuno`;
  il peso misurato in altre condizioni si mostra sempre, con le sue condizioni, ma non entra nella tendenza. Un
  `non_standard` (come il 92 kg dichiarato il 20/11) resta riconoscibile: nel grafico è un rombo tratteggiato.
- **Valori fissi** da due righe stabili di `riferimento.md` (peso di partenza e obiettivo con il ritmo; soglia,
  minimo di proteine, fibra); se mancano, un avviso e valori di ripiego, mai un arresto. Il dispendio e la soglia
  di ogni giorno sono quelli della sua riga del CSV.
- **Ripiego**: se la cartella non ha `giornaliero.csv` ma ha il vecchio `diario-alimentare.md`, si usa il lettore del
  Markdown descritto sotto, che non è stato tolto; il cockpit lo dichiara.
- **Consultazione**: `giorni/AAAA-MM-GG.md` passa dal motore Markdown e dal sanificatore di `core.js`; `riferimento.md`,
  `settimane-*.md` (dal più recente) e `prodotti.md` si aprono uno per uno, caricati solo allora; l'elenco dei giorni
  con dettaglio comprende anche quelli prima della prima riga del CSV.

**Lettore del vecchio Markdown.** Tollerante per scelta, perché il file era scritto a mano o da un assistente:

- giorno = titolo che comincia con una data (tre forme); stato da «IN CORSO»/«CHIUSA» nel titolo,
  altrimenti dal confronto con la data di oggi;
- totale del giorno: dal titolo, altrimenti dalla riga «Totale giornaliero», altrimenti dalla somma dei pasti;
- pasto = sottotitolo con una tabella che ha una colonna `kcal`; totale dalla riga «Totale» o dalla somma;
- macronutrienti da frasi (`carboidrati ≈ N g…`); se il riepilogo del giorno manca, somma dei pasti;
- misure dal riferimento, dalle frasi «N kg il/del gg/mm/aaaa», dalle tabelle Data/Peso/Vita/Collo e,
  nei giorni, **solo dalle voci** che cominciano con il nome della misura («Peso: 91,4 kg», «- Pesata
  (07:30): 91,2 kg», «Circonferenza vita: 96 cm», «collo 40 cm»), all'inizio di una riga o di una frase.
  Il testo libero dei giorni contiene anche stime, previsioni e spiegazioni: fino alla 1.9.0 «a 1900 kcal
  fisse peso di equilibrio ≈ 78 kg» diventava la pesata del giorno. A parità di data vale la fonte più
  affidabile (tabella > voce del giorno > storico > riferimento); non contano date future, pesi «al» una
  data né quelli preceduti da previsione, stima, obiettivo, piano;
- rete di sicurezza sul peso: un valore che si scosta dalle vicine più di 2,5 kg + 0,5 kg per giorno
  trascorso (acqua, glicogeno, contenuto intestinale e bilancia stanno nei 2,5 kg; 0,5 kg/giorno è già
  oltre il calo possibile di massa) è scartato e segnalato. Si scarta solo un valore smentito da una
  vicina a sua volta confermata, o da entrambe: fra due sole pesate in disaccordo non si sceglie;
- le incongruenze fra righe e totali diventano avvisi, non errori.

**Dispendio nel tempo.** Con il CSV il dispendio di ogni giorno è la sua colonna `tdee_kcal`. Nel vecchio file Markdown il diario ricalcolava BMR e TDEE a ogni pesata, con righe «Ricalcolo del
gg/mm/aaaa (peso …): BMR = 10·… ≈ N kcal; TDEE (PAL …) ≈ N kcal; …» nei «Dati di riferimento».
`riferimento()` ne fa `rif.tdeeSerie`: il valore di partenza (cercato fuori dalle righe di ricalcolo, con
la data del titolo della sezione) e un punto per ricalcolo, ordinati per data; nelle righe di ricalcolo il
valore è quello dopo «≈», perché dopo «=» c'è la formula. `tdeeAl(rif, data)` dà l'ultimo punto con data ≤
quella del giorno — il ricalcolo vale dal suo stesso giorno — e, prima del primo, il valore di partenza.
`rif.tdee`/`rif.bmr` sono i più recenti (scritta del grafico, proiezioni); `rif.tdeeIniziale`/
`rif.bmrIniziale` quelli di partenza. In entrambi i casi nel grafico delle calorie il dispendio è una linea a gradini.

**Indicatori.** Sui soli giorni chiusi (`stato = chiuso`; `mediaPeriodo` e `indicatori` escludono il giorno in corso, che compare in `indicatori.inCorso`). Deficit del giorno = TDEE di quel giorno (`g.tdee`) − kcal; massa teorica = deficit
accumulato / 7700 kcal/kg (valore convenzionale del tessuto adiposo); ritmo = deficit medio × 7 / 7700;
quota di energia = 4·P, 4·C, 9·G sul loro totale; BMI = peso / statura², dove «peso» è la tendenza a digiuno (`pesoTendenza`).

**Grafici.** SVG generati alla larghezza reale del contenitore (si ridisegnano se cambia). Barre al
più di 24 px con testa arrotondata e base squadrata, griglia sottile e continua, una sola scala.
Colori dei dati verificati (distanza percettiva anche per chi non distingue i colori, contrasto sul
foglio chiaro e su quello scuro) con valori propri per la notte; lo stato di un giorno non è mai
affidato al solo colore (segno ● ▲ ○ e testo). Ogni valore del grafico è raggiungibile anche da
tastiera, nel fumetto e nella tabella «Tutti i giorni».

**Grafico del peso.** Tre segni, distinguibili anche senza colore: cerchio pieno = tendenza a digiuno; cerchio vuoto =
peso misurato in altre condizioni; rombo tratteggiato = peso dichiarato (`non_standard`); i punti sono uniti da un
tratto tratteggiato e c'è la linea del piano. Ogni misura ha una fascia verticale sensibile al tocco
(`rect.tocco[data-peso]`, larga quanto la distanza minima fra due misure, con un minimo di 6 px): così i punti vicini non
si coprono e il fumetto e la tastiera arrivano a ciascuno.

**Sicurezza.** Il testo del diario è trattato come dato non fidato: nomi e quantità sono inseriti
come testo; le note passano dal motore Markdown e poi dal sanificatore di `core.js`.

## Link (1.11)

**File.** Cartella `link/` del repository privato, un file per link (`AAAA-MM-GG-hhmmss-xxxx.md`), così due dispositivi — o il
Comando Rapido — che salvano insieme non scrivono mai lo stesso file:

```
---
titolo: Il titolo della pagina
url: https://esempio.it/pagina
per: guardare
tag: aerodinamica, cfd
salvato: 2026-12-30T07:10:00.000Z
---

Un appunto facoltativo.
```

`L.leggi` è di manica larga: basta che ci sia un indirizzo; destinazione anche come «Da studiare», data mancante presa dal nome del
file, righe in più ignorate. `L.componi` scrive sempre la stessa forma: due schede uguali danno lo stesso testo, ed è così che si
decide se c'è qualcosa da inviare (`sporco`). Sono ammessi solo indirizzi http e https; nome utente e parola d'ordine si tolgono.

**Giro** (`sincronizzaLink` in `app.js`, `allinea` in `raccolta.js`): si riceve prima di inviare. Per ogni scheda si tiene `base`, i
campi dell'ultima versione vista nel repository: una scheda cambiata qui e altrove si fonde campo per campo (`L.fondi`); una
eliminata altrove ma cambiata qui si ricrea. Poi si fondono i doppioni (`L.chiaveUrl`): resta la scheda più vecchia. Tutto sale in un
commit solo. I file senza indirizzo si ricordano per impronta e non si toccano. `aperto` (quando hai aperto il link da questo
dispositivo) resta locale.

**Comando Rapido.** Una `PUT /repos/…/contents/link/<data>.md` con la scheda in Base64. I pezzi da copiare li dà `BiaRaccolta.pezzi()`;
la chiave non compare mai nella guida né nel codice.

**Privacy.** Nessuna richiesta verso i siti segnati (lo verifica il collaudo 16); la CSP non è cambiata.

## Collaudo

**Link** — apri `tests/test-link.html` (oppure `node tests/test-link.js`): 39 prove (schede, indirizzi, doppioni, fusioni, tag, ricerca).
**Motore** — apri `tests/test.html`: 53 prove. **Lettore del diario** — apri `tests/test-diario.html`
(oppure `node tests/test-diario.js`): 88 prove (CSV con virgole e apici raddoppiati, giorno in corso escluso, giorni sospesi
fuori da medie e conteggi, deficit, tendenza del peso, valori fissi, cartella e ripiego sul vecchio file).

**Applicazione** — in `tests/e2e/`, con Node e Playwright:

```sh
cd tests/e2e
npm install playwright && npx playwright install chromium
for n in 1 2 3 4 5 6 7 8 9 10 11 12 13 14; do node prova$n.mjs || break; done
```

`lib.mjs` contiene un **GitHub simulato** (oggetti git in memoria, ramo con controllo di avanzamento,
chiavi valide, cieche, di sola lettura o revocate, repository vuoto, privato o pubblico) e un piccolo
scrittore di archivi zip.

- `prova1.mjs` (44 verifiche): link precompilati; errori di collegamento; repository vuoto; nota al
  volo; numero di commit durante una scrittura lunga; rinomina in un commit; copia; secondo
  dispositivo; conflitto; colori; eliminazione; modifiche fatte dal sito; chiave revocata e
  sostituita; nomi uguali; repository diventato pubblico.
- `prova2.mjs` (34 verifiche): uso senza GitHub e senza rete; importazione (zip, testo Windows,
  HTML, doppioni, file saltati, date); 207 note portate su GitHub a lotti; chiave cifrata con il PIN,
  cambio PIN, blocco tolto; senza rete.
- `prova3.mjs` (11 verifiche): impronta con un autenticatore virtuale con e senza PRF; trascinamento.
- `prova5.mjs` (34 verifiche): backup di Bear costruito ad arte — conteggi della finestra, cestino,
  aggiornamento di una nota già presente, a capo, copie identiche, date (anche incoerenti), codice e
  LaTeX esatti, evidenziato, immagini (anche di Bear 1 e non citate), editor, secondo dispositivo,
  reimportazione senza doppioni né nomi cambiati.
- `prova6.mjs` (7 verifiche): spazio fra i capoversi — il testo non cambia, cambia solo l'aspetto.
- `prova7.mjs` (68 verifiche): cartelle dei mesi — anni e conteggi, mese di nascita e non di modifica,
  ordine interno, puntine, freccia, indietro e avanti del browser, ricarica, nota nuova nella cartella
  del suo mese, repository invariato, ricerca, elenco unico; notte, giorno e tema del sistema; sfondi
  pastello e quadretti; spaziatura fissa nell'editor e sul foglietto, carattere incluso, tasto M e
  Markdown risultante; macchie (presenti ma non ovunque, sotto il testo, stabili, uguali su due
  dispositivi); movimenti di puntina ed eliminazione, curva a molla, «riduci movimento»; telefono.

- `prova8.mjs` (65 verifiche): il diario alimentare nel ripiego sul vecchio file: un diario inventato
  (`diario-finto.mjs`) consegnato come cartella con il solo `diario-alimentare.md` (cartella temporanea con
  `cartellaDiario` in `lib.mjs`), per provare tutto il cockpit e la sincronizzazione — posizione, ricerca, bacheca unica, impostazione; cartella
  rifiutata se non è un diario; cockpit (giorni letti, medie e deficit, barre e loro stati, soglia e dispendio, periodo,
  fumetto, peso, misure, tabella); calendario e giorno (strumento, pasti, obiettivi, bilancio, note, frecce, tocco sul
  grafico, tastiera, giorno in surplus); navigazione (freccia, avanti, ricarica, Esc); repository (file in `diario/`,
  note intatte, messaggio del commit, nessun commit per gli stessi file, secondo dispositivo, aggiornamento dal
  telefono, note che continuano a salvarsi, file messo da fuori); cartella ricordata (profilo vero del browser); sola
  lettura (stessi byte dopo l'uso, nessun permesso di scrittura chiesto, nessuna API di scrittura nel sorgente, nessun
  campo nel cockpit); copia su GitHub esclusa e rimessa; file ostile; notte; stampa.

- `prova14.mjs` (59 verifiche): il formato a più file del 1° dicembre 2026 (`diario-cartella.mjs`: il CSV di esempio, il
  pacchetto di file, un secondo CSV e un secondo Markdown) — A) i numeri del cruscotto contro i valori
  attesi (deficit 11-30 = 833 e 11-20 = 750, media 23–29/11 = 1647,1 su sette giorni chiusi, il 1° dicembre fuori da
  medie e conteggi); B) quadro e giornata in corso a parte; C) peso: tendenza a digiuno, misura con le condizioni,
  peso dichiarato riconoscibile, fasce di tocco, leggibilità del grafico (segni che non si coprono, rombo staccato
  dall'asse, date sull'asse, etichetta libera, orizzonte che segue i dati); D) giorno, pasti (0 = non consumato, trattino = non registrato) e
  dettaglio dal `.md`; E) documenti ed elenco dei giorni; F) campo di scelta della cartella; G) ripiego sul vecchio
  file; H) cartella ricordata con un riferimento finto (si rileggono solo i file cambiati); I) GitHub con due
  dispositivi — invio file per file, file dei giorni scaricati al bisogno, modifica da fuori.

- `prova16.mjs` (48 verifiche): i link (1.11) — A) raccolta e indirizzi rifiutati; B) tag, ricerca, filtri; C) cernita e annullamento;
  D) repository, file scritti dal Comando Rapido, doppioni, file estranei; E) due dispositivi, modifiche senza rete, eliminazione e
  ripensamento; F) guida e impostazioni.
- `prova15.mjs` (20 verifiche): i giorni «sospesi» (1.10.2), con dati inventati — A) nessuna incongruenza, kcal e macronutrienti
  vuoti, medie e conteggi invariati, pesate che valgono; B) grafico (colonna tratteggiata e legenda), riga della fonte,
  sintesi, tabella; C) calendario e dettaglio del giorno (timbro, spiegazione, pasti «non registrato»); D) pulsante nella
  bacheca; E) telefono.

- `prova9.mjs` (51 verifiche): l'aspetto nuovo, con un Open-Meteo finto (`meteoFinto` in `lib.mjs`) —
  plancia (contenuto, dove compare); meteo (spento senza località, ricerca, dati mostrati, etichetta
  per la lettura a voce, fonte, sole coordinate arrotondate nella richiesta, CSP, memoria di mezz'ora,
  rinnovo, ultimo meteo senza rete, errore e «Riprova», tabella dei codici, spegnimento); cartelle
  (misure, nome sotto, pallini, «Fissate», fila); formati (scelta, proporzioni, caratteri, nessuna
  sovrapposizione, fila delle fissate); stile terminale (spaziatura fissa, scuro di serie, riga di
  comando, cartelle a elenco, note dritte, editor, persistenza, variante chiara, ritorno); telefono.

- `prova10.mjs` (14 verifiche): scrivere sul telefono con la tastiera (simulata accorciando lo schermo
  mentre un campo ha il fuoco) — la barra si ritira e torna, il cursore resta fuori dalla fascia della
  capsula scrivendo e toccando una riga nascosta, nessun richiamo mentre si rilegge, nessun effetto senza
  campo attivo né durante la ricerca, textarea delle note `.txt`, computer invariato.

- `prova11.mjs` (19 verifiche): chi ospita la pagina — pulsanti della barra di formattazione; ⌘B ⌘I ⌘U
  gestiti dalla pagina (e trattenuti), Ctrl una volta sola, nulla fuori dalla pagina formattata; i comandi
  per i menu, che lasciano intatta la barra; `salvaOra`; nel browser niente `BiaMac`; copia passata a
  `BiaMac.copia`. Il ponte con l'app vera si prova in `biawrite-mac` (`prove_ponte.mjs`).

- `prova12.mjs` (9 verifiche): il dispendio ricalcolato a ogni pesata — linea a gradini (un livello per
  valore, scritta con il più recente), bilancio e giudizio di ogni giorno sul dispendio di quel giorno
  (anche il ricalcolo dello stesso giorno), nessun bilancio per la giornata in corso, deficit accumulato.

- `prova13.mjs` (14 verifiche): la copia per WordPress con le righe unite — pulsante Copia e copia con la
  selezione, grassetto che passa, titolo e allineamento che interrompono la serie, testo semplice con un solo
  a capo, incolla di ritorno in BiaWrite con i capoversi di prima, le tre scelte dello spazio (ben staccati =
  un blocco per capoverso), note `.txt` invariate.

Le prove 1–6 guardano la bacheca «tutte insieme» (`piatta()` in `lib.mjs`); la 7 le cartelle.
- `prova4.mjs` (17 verifiche): la puntina — ordine in bacheca, ricerca, indice del repository, secondo
  dispositivo, modifica di una nota fissata, puntina tolta dall'editor, copia, uso senza GitHub.
  Con `FOTO=1` salva anche le immagini della bacheca.

Per usare un Chrome già installato: `CHROME=/percorso/di/chrome node prova1.mjs`.

**Ciò che il collaudo automatico non copre**: il vero GitHub (le risposte simulate seguono la
documentazione), la creazione della chiave sul sito, l'impronta sui dispositivi reali (Touch ID,
Face ID, Android), la tastiera di iOS e l'incolla nel proprio WordPress.

## Aggiornare

Sostituisci i file su GitHub. A ogni rilascio cambia la costante `CACHE` in `sw.js` e `VERSIONE` in
`app.js`, e aggiungi una voce a `CHANGELOG.md`. Il service worker cancella solo le proprie cache
(`biawrite-…`): le altre pagine dello stesso sito non vengono toccate.
