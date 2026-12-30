# BiaWrite

Appunti e articoli scritti nel browser e conservati, come file `.md` o `.txt`, in un **repository
privato di GitHub**. Una bacheca di foglietti adesivi per ritrovarli, un foglio bianco per scriverli.
Nessun pulsante «Salva»: ciò che si scrive resta.

BiaWrite è una pagina statica: non ha un server, non ha un database, non costa nulla.
Si pubblica su GitHub Pages e parla soltanto con GitHub.

## Che cosa fa

- **Bacheca** di foglietti scritti a mano, ognuno attaccato a modo suo, con anteprima, colore e ricerca.
  Le note sono raccolte in **cartelle, una per mese**, divise per anno; quelle con la **puntina** stanno
  anche nella cartella «Fissate», in testa, su tutti i dispositivi. I foglietti hanno quattro formati
  (striscia, foglietto, scheda, tabulato) e qualcuno porta l'alone di una tazza, come quelli veri.
- **Giorno e notte**: tema chiaro, scuro o come il dispositivo; tavolo color pastello (salvia, cielo,
  cipria, lavanda, menta) o, per chi li preferisce, i quadretti.
- **Editor** essenziale: grassetto, corsivo, sottolineato, allineamento (sinistra, centro, destra,
  giustificato), titoli, elenchi, citazioni, collegamenti, blocchi a spaziatura fissa. Oppure testo
  semplice, per i `.txt`, scritto a **spaziatura fissa** (IBM Plex Mono) come su una macchina da scrivere.
- **Salvataggio automatico**: ogni modifica va subito nell'archivio del browser e, dopo tre secondi di
  pausa, nel repository. Senza rete si continua a scrivere; alla riconnessione parte tutto da sé.
- **Copia** con un tocco: tutta la nota negli appunti come testo formattato, pronta da incollare
  nell'editor di WordPress (o in una mail, in Word…).
- **Importazione** delle vecchie note: file `.md`, `.txt`, `.html`, cartelle intere, archivi `.zip` e
  **backup di Bear** (`.bear2bk`), con date, puntine e immagini.
- **Plancia**: in testa alla bacheca la data, il **meteo** della località scelta (icone chiare, prossime
  ore, domani) e il pulsante del diario.
- **Due stili**: *scrivania* (carta, cartelle come nel Finder, riquadri smerigliati) e *terminale*
  (tutto a spaziatura fissa, cartelle elencate come da `ls -l`), ciascuno di giorno e di notte.
- **Diario alimentare** (modulo facoltativo): un pulsante della plancia che si apre su un
  cockpit — calorie nel tempo, peso, indicatori, calendario e dettaglio di ogni giorno — ricavato dal
  cartella del diario (`giornaliero.csv`, `riferimento.md`, i file dei giorni…), che non viene mai modificata.
- **Link**: un solo posto per le pagine trovate navigando, in tre cassetti (da guardare, da studiare, conservati), con tag,
  appunti e ricerca. Si salvano dal menu Condividi con un Comando Rapido, oppure incollando l'indirizzo.
- **Blocco del dispositivo** con PIN e, dove il browser lo consente, impronta o volto. Con il blocco
  la chiave di GitHub è conservata cifrata.
- **Installabile** sulla schermata Home di telefono e tablet; si apre anche senza rete.

## Due repository

| Repository | Visibilità | Contiene |
|---|---|---|
| `braucci/biawrite` | pubblico | il programma: questa cartella. Nessuna nota, nessuna chiave |
| `braucci/biawrite-note` | **privato** | l'archivio: le note, nella cartella `note/`; i link, in `link/`; la copia del diario, in `diario/` |

Il programma è come un client di posta: chiunque può aprirlo, ma vede soltanto l'archivio di cui ha
la chiave. Chi apre BiaWrite senza una chiave valida per il tuo repository privato non vede nulla;
chi scarica il repository pubblico ottiene solo il codice. Se un'altra persona usa la tua pagina con
il proprio repository e la propria chiave, le sue note vanno da lei: non c'è un server comune dove le
due cose possano incontrarsi.

## Messa in opera

### 1. Pubblicare l'app (una volta sola)

1. Crea il repository pubblico `biawrite` e trascina dentro tutti i file di questa cartella.
2. *Settings → Pages → Build and deployment*: sorgente **Deploy from a branch**, ramo `main`,
   cartella `/ (root)`.
3. Dopo un minuto l'app è a `https://braucci.github.io/biawrite/`.

### 2. Collegare un dispositivo

Apri l'indirizzo dell'app. La schermata di benvenuto ha due collegamenti che aprono GitHub con i
moduli già compilati.

1. **Crea il repository privato** (solo la prima volta, su un dispositivo qualunque): si apre la
   pagina di GitHub con nome `biawrite-note` e visibilità **Private** già impostati. Premi
   **Create repository**. Non serve aggiungere nulla.
2. **Crea la chiave**: si apre *New fine-grained personal access token* con nome, descrizione,
   scadenza e permesso già compilati. Restano due cose da fare:
   - alla voce **Repository access** scegli **Only select repositories** e seleziona `biawrite-note`;
   - controlla che in **Permissions → Repository permissions** la voce **Contents** sia
     **Read and write**.

   Premi **Generate token** e copia la chiave (comincia con `github_pat_`). **GitHub la mostra una
   volta sola.**
3. **Incolla la chiave** nell'app e premi **Collega GitHub**. BiaWrite controlla che il repository
   esista, che la chiave possa scriverci e che sia **privato**: se fosse pubblico rifiuta di usarlo.
4. Imposta il **PIN** quando te lo propone: da quel momento la chiave è conservata cifrata.

Se i collegamenti precompilati non funzionassero, la strada a mano è: foto del profilo →
*Settings* → *Developer settings* → *Personal access tokens* → *Fine-grained tokens* →
*Generate new token*.

**Una chiave per dispositivo.** Il collegamento propone un nome con il tipo di dispositivo e la data
(«BiaWrite iPhone 22-11-2026 09.40»). Così, se perdi il telefono, revochi solo la sua chiave da
*Fine-grained tokens* e gli altri dispositivi continuano a funzionare.

**Scadenza.** Il collegamento propone una chiave senza scadenza, perché altrimenti andrebbe
rinnovata a mano. Se preferisci, sceglierne una (per esempio un anno): quando scade, BiaWrite te lo
dice e ti chiede la nuova chiave, senza perdere nulla di ciò che hai scritto nel frattempo.

## Importare le vecchie note

Il pulsante con la freccia in basso, nella barra della bacheca (o *Impostazioni → Importa note*),
accetta:

- file `.md`, `.markdown`, `.txt`, `.html`, anche molti insieme;
- una **cartella** intera (sul computer);
- un archivio **`.zip`**: è il formato in cui quasi tutti i programmi di note esportano.

Sul computer si possono anche **trascinare** file e cartelle sulla bacheca.

Prima di importare, BiaWrite mostra quante note ha trovato, quali file ha saltato e perché
(immagini, PDF, file vuoti) e quali sono già presenti, così che reimportare lo stesso archivio non
crei doppioni. Ogni nota conserva il **nome del file** come titolo e la **data del file**: in bacheca
le vecchie note si mettono in ordine di tempo. Le pagine HTML diventano Markdown pulito; i vecchi file
di testo scritti su Windows sono letti con gli accenti giusti. A scelta, i `.txt` possono diventare
note formattabili.

Dai file sciolti le immagini non vengono importate: se una vecchia nota ne richiamava, nel testo resta il
richiamo. Dai backup di Bear invece arrivano, con il testo che le cita (vedi sotto).

## Importare da Bear

In Bear: *File → Backup Notes…* (sul Mac) produce un file `.bear2bk`. Lo stesso pulsante di
importazione di BiaWrite lo riconosce e mostra quante note contiene, quante con la puntina, quante
immagini. Conviene farlo dal computer e lasciare BiaWrite aperta finché lo stato dice «Su GitHub».

Che cosa arriva, e come:

| In Bear | In BiaWrite |
|---|---|
| il testo | identico riga per riga: si aggiungono solo spazi a fine riga e righe vuote fra blocchi diversi |
| ogni a capo va a capo | a capo veri (nel Markdown due righe consecutive si fonderebbero); le righe vuote restano capoversi |
| il titolo è la prima riga | idem: titolo automatico dalla prima riga, che cambia se cambi la prima riga |
| date di creazione e di modifica | conservate (nell'indice del repository), anche quando in Bear sono incoerenti |
| puntina | puntina |
| `==evidenziato==` | evidenziato |
| immagini e allegati | nel repository, in `note/allegati/<nota>/`, identici; si vedono nell'editor e sul sito di GitHub |
| vecchie immagini di Bear 1 `[image:…/nome.jpg]` | immagini Markdown che puntano al file giusto |
| allegati che la nota non cita | citati in fondo alla nota, perché restino visibili |
| note di codice o con formule LaTeX | testo esatto, carattere per carattere (rientri, barre rovesce, asterischi) |
| copie identiche di una stessa nota | importate tutte: in Bear erano note distinte |
| cestino | escluso, salvo diversa scelta |
| note vuote | saltate, e la finestra lo dice |

Ogni nota ricorda da quale nota di Bear viene. Se reimporti lo stesso backup, le note già importate
non si duplicano; quelle che nel frattempo hai modificato in BiaWrite restano come sono. Una nota già
presente con lo stesso testo (per esempio importata prima come `.txt`) viene aggiornata alla versione
di Bear, se lasci spuntata la casella relativa.

## Il diario alimentare

Sulla plancia c'è il pulsante **Diario alimentare**. La prima volta chiede la **cartella** del diario
(`diario_alimentare`, su iCloud Drive); da lì in poi mostra:

- **Calorie**: una barra per giorno, con la linea della soglia e quella del dispendio stimato (a gradini,
  una per ogni valore di `tdee_kcal` del CSV); la giornata in corso è attenuata; dopo qualche giorno
  anche la media mobile su 7 giorni, che conta i soli giorni chiusi. Periodo a scelta: 30 giorni, 90, tutto.
- **Peso**: la **tendenza a digiuno** (la stima `peso_digiuno_stima_kg` e, in mancanza, il peso misurato a
  digiuno), sempre accompagnata dall'ultimo valore misurato con le sue condizioni (a digiuno, dopo colazione).
  Variazione dall'inizio, percorso verso l'obiettivo, BMI e chili da perdere si contano sulla tendenza. Il grafico
  distingue tre segni, non solo colori: cerchio pieno = tendenza, cerchio vuoto = misurato in altre condizioni,
  rombo tratteggiato = peso dichiarato (come quello di partenza del 20/11); poi la linea del piano e la tabella
  delle misure.
- **In sintesi** (sui soli giorni chiusi): media giornaliera, deficit medio e accumulato con
  l'equivalente teorico in grasso, giorni entro la soglia, proteine e fibra medie rispetto
  all'obiettivo, passi, quota di energia da proteine, carboidrati e grassi. In cima, **a parte**, la giornata
  in corso come progressivo: calorie finora, quanto resta sulla soglia, quali pasti sono registrati; non entra
  in medie, conteggi e deficit finché non è chiusa.
- **Calendario**: si scelgono i giorni registrati; il segno dice com'è andata (● entro la soglia,
  ▲ oltre, ○ in corso).
- **Il giorno**: lo strumento a lancetta delle calorie rispetto a soglia e dispendio, proteine e fibra
  rispetto all'obiettivo, bilancio stimato, passi, i due pesi, i quattro pasti con le loro kcal (0 =
  pasto non consumato; trattino = nel giorno in corso, non ancora registrato), la nota del giorno, e sotto il
  **dettaglio del giorno**: il file `giorni/AAAA-MM-GG.md`, con le sue tabelle.
- **Documenti**: `riferimento.md`, i riepiloghi `settimane-AAAA.md` (dal più recente) e `prodotti.md`, da aprire
  uno per uno; e l'elenco dei giorni che hanno un file di dettaglio (anche prima della prima riga del CSV).

**La cartella.**

| File | Che cosa è |
|---|---|
| `giornaliero.csv` | la fonte di **tutti i numeri**: una riga per giorno |
| `riferimento.md` | i valori fissi: peso di partenza, obiettivo, ritmo, soglia, proteine, fibra |
| `giorni/AAAA-MM-GG.md` | il dettaglio di un giorno (il nome del file è la data) |
| `settimane-AAAA.md`, `prodotti.md` | riepiloghi e prodotti, da consultare |
| `diario-alimentare.md` | il vecchio file unico, fermo al 30/11/2026: ripiego, se manca il CSV |

**`giornaliero.csv`.** UTF-8, separatore virgola, decimali con il punto, date ISO, una riga di intestazione,
ordine cronologico (BOM e CRLF sono tollerati); un campo vuoto è un dato assente; il campo `note` è fra apici e
può contenere virgole e apici raddoppiati (RFC 4180). Le colonne si leggono **per nome**: `data`, `stato`
(`chiuso` o `in_corso`), `kcal`, `soglia_kcal`, `tdee_kcal`, `carboidrati_g`, `proteine_g`, `grassi_g`,
`fibra_g`, `colazione_kcal`, `pranzo_kcal`, `spuntini_kcal`, `cena_kcal`, `peso_kg`, `peso_condizioni`
(`digiuno`, `dopo_colazione`, `non_standard`), `peso_digiuno_stima_kg`, `vita_cm`, `collo_cm`, `passi`, `note`.
Quelle sconosciute si ignorano, quindi se ne possono aggiungere in fondo. Nei giorni chiusi un pasto non
consumato vale 0; in quello in corso un pasto non ancora registrato è vuoto.

- Deficit = `tdee_kcal` − `kcal`, **solo nei giorni chiusi**; il dispendio di ogni giorno è quello della sua riga.
- La giornata `in_corso` non entra mai in medie, conteggi sopra/sotto soglia e deficit accumulato.
- I valori fissi vengono da due righe stabili di `riferimento.md` («Peso di partenza 92 kg (…, dichiarato; BMI ≈ 29,7).
  Obiettivo 76 kg (BMI ≈ 24,5), con perdita di ≈ 0,5 kg/settimana.» e «Soglia giornaliera 1900 kcal (mai sotto
  1600 kcal); proteine 90-110 g/die; fibra 25-30 g/die; …»); la soglia di ogni giorno resta quella della sua riga.
  La statura, se non è scritta, si ricava dai due BMI.
- Se i conti non tornano (i pasti non sommano alle kcal del giorno, una data ripetuta, un valore che non è un
  numero), BiaWrite lo segnala in alto, senza fermarsi.

**Sola lettura.** BiaWrite non può modificare il diario, e non per semplice scelta di interfaccia:
la cartella viene aperta o con il campo di scelta dei file (che consegna al browser copie in sola
lettura) o con il permesso di sola lettura del browser; il permesso di scrittura non viene mai
chiesto, quindi è il browser stesso a impedire ogni modifica. Nel cockpit non c'è alcun campo in cui
scrivere: si può soltanto rileggere la cartella e scegliere periodo, mese e giorno.

**Rileggere.** Il diario si scrive altrove; BiaWrite lo legge. «Scegli la cartella» fa scegliere
`diario_alimentare` (su iPhone e iPad, dove il browser non sa scegliere una cartella, si scelgono i file:
bastano `giornaliero.csv` e `riferimento.md`; gli altri sono facoltativi). In Chrome e in Edge, sul computer, la
cartella scelta viene ricordata: da allora il diario si rilegge da solo ogni volta che si apre la scheda o si
torna su di essa, aprendo soltanto i file cambiati (dimensione e data), e il pulsante diventa «Rileggi il
diario». Safari e Firefox non lo consentono: lì si sceglie la cartella ogni volta. Nell'app per Mac (progetto
`biawrite-mac`) la cartella la segue il sistema. Con GitHub collegato il diario sale nel repository privato
(`diario/`, con la stessa struttura, fuori dalla cartella delle note) **un file alla volta**: in un solo salvataggio
viaggia ciò che è diverso da quello che c'è già, e gli altri dispositivi lo ricevono alla prima sincronizzazione.
I file dei giorni non si scaricano tutti: si prendono da GitHub quando si apre il giorno. Vale anche il contrario: un
file messo in `diario/` dal sito di GitHub o da un altro programma arriva nell'app. Nel repository non si
cancella mai nulla. Quella nel repository è una copia identica di ciò che è stato letto, non il diario: i file
d'origine non ricevono mai nulla indietro. Chi non vuole nemmeno la copia sceglie *Impostazioni → Aspetto →
Diario: solo su questo dispositivo*; allora il diario si legge su ogni dispositivo dalla cartella.

**Riservatezza.** Il diario non entra mai nel repository pubblico dell'app: sta sul dispositivo e nel
repository privato delle note. Come le note, la copia locale non è cifrata.

**Il vecchio file `diario-alimentare.md`.** Si legge ancora, ma solo quando nella cartella manca `giornaliero.csv`
(e il cockpit lo dice in alto: «dal vecchio file»). Il lettore cerca la struttura, non la forma esatta:

- un giorno è un titolo che comincia con una data (`### 22 novembre 2026`, anche `22/11/2026`), meglio
  se seguito da stato e totale: `— GIORNATA CHIUSA: 1640 kcal (soglia 1900, …)` oppure
  `— IN CORSO: progressivo ≈ 342 kcal (…)`;
- un pasto è un sottotitolo (`##### Pranzo (≈ 13:00)`) seguito da una tabella con una colonna `kcal`;
  la riga `Totale` è facoltativa;
- i macronutrienti si leggono da frasi come `carboidrati ≈ 48 g, proteine ≈ 15 g, grassi ≈ 6 g,
  fibra ≈ 7 g`, nel riepilogo del giorno e sotto ogni pasto;
- statura, peso, peso obiettivo, ritmo, BMR, TDEE, target e proteine dalla sezione
  `## Dati di riferimento (gg/mm/aaaa)`;
- le **misure**: una riga `Peso: 92,4 kg` (anche `Circonferenza vita: 96 cm`, `collo 40 cm`) nel
  giorno della pesata, oppure una tabella con le colonne `Data`, `Peso`, `Vita`, `Collo`;
- `Passi del giorno …: ≈ 3900` e `Acqua: 500 ml …` nel giorno.

Se i conti del file non tornano (le righe di un pasto non danno il totale scritto), BiaWrite lo
segnala in alto, senza fermarsi. Il pulsante si può togliere da *Impostazioni → Aspetto*.

## I link

Sulla plancia c'è il pulsante **Link**, che dice quanti ne aspettano. Ogni link sta in un cassetto:

| Cassetto | A che serve |
|---|---|
| **Da guardare** | la coda: dopo averlo aperto, la scheda chiede se conservarlo, studiarlo o eliminarlo |
| **Da studiare** | ciò su cui tornare con calma, con i propri appunti |
| **Conservati** | l'archivio da consultare |

I **tag** dicono di che cosa parla: BiaWrite propone quelli già usati, e un tocco li aggiunge. La ricerca guarda in tutti i
cassetti. Una pagina già salvata viene riconosciuta, anche se l'indirizzo è scritto in un altro modo.

### Salvare dal menu Condividi

Su iPhone e iPad una pagina web non può comparire nel menu Condividi: ci pensa un **Comando Rapido**, che scrive il link nel
repository privato senza aprire BiaWrite. Si prepara una volta, e iCloud lo porta sugli altri dispositivi. La guida, con i pezzi
da copiare già compilati, è in fondo alla schermata: **Salvare dal menu Condividi**.

Il comando ha bisogno di una **chiave sua**, limitata al repository delle note: così la si può revocare senza toccare gli altri
dispositivi. Quella chiave può però leggere e modificare anche le note: il comando non va condiviso con nessuno.

BiaWrite non contatta mai i siti segnati: conserva titolo, indirizzo, tag e appunti, non una copia della pagina.

## Aspetto, plancia e meteo

**Plancia.** Sopra la bacheca (non dentro le cartelle né durante la ricerca) tre riquadri: la data con
il conto delle note, il meteo, il diario alimentare.

**Meteo.** In *Impostazioni → Meteo* si cerca la località per nome, oppure si usa la posizione del
dispositivo. Il riquadro mostra il tempo di adesso con un'icona, la temperatura, minima e massima,
probabilità di pioggia, vento, le prossime ore a passi di tre e domani. I dati sono di
[Open-Meteo](https://open-meteo.com/) (licenza CC BY 4.0), senza chiave: al servizio vanno solo le
coordinate della località, arrotondate al centesimo di grado (circa un chilometro). Finché non si
sceglie una località non parte alcuna richiesta. Il meteo si rinnova al più ogni mezz'ora; senza rete
resta l'ultimo, con l'ora a cui risale. «Nessun meteo» lo spegne.

**Cartelle.** Icone piccole con il nome sotto, come nel Finder; i pallini accanto al nome sono i colori
delle note che contengono. La prima, gialla e con la puntina, è **Fissate**: raccoglie le note con la
puntina, che restano anche nella cartella del loro mese.

**Foglietti in quattro formati**, scelti dal contenuto e quindi uguali su ogni dispositivo:

| Formato | Quando | Aspetto |
|---|---|---|
| striscia | una riga o due, meno di 90 caratteri | foglietto basso, scritto grande |
| foglietto | il caso comune | adesivo quasi quadrato, scritto a mano |
| scheda | più di 650 caratteri o di 14 righe | cartoncino da schedario a righe, largo il doppio; il colore è la costola |
| tabulato | le note `.txt` | modulo continuo a bande verdi, a spaziatura fissa; il colore è il bordo in alto |

**Stile terminale.** In *Impostazioni → Aspetto → Stile*. Nasce scuro («come il dispositivo» lì vuol
dire notte); con «Sempre giorno» diventa carta e inchiostro. Le note sono riquadri dritti con il colore
sul bordo sinistro, le cartelle righe di un elenco, i riquadri della plancia hanno la loro etichetta.
Vale per tutta l'app: editor, impostazioni, diario.

## Scrivere sul telefono

Quando la tastiera è aperta lo schermo utile si riduce a poche righe. Allora la barra in alto (stato,
Copia, menu) si ritira e restano solo gli strumenti di scrittura, un poco più bassi; tornano com'erano
appena la tastiera si chiude (✓ su iPhone, «indietro» su Android). La riga che si sta scrivendo resta
sempre sopra la fascia in fondo allo schermo dove iOS appoggia la sua capsula ˄ ˅ ✓.

Quella capsula, e la riga dei suggerimenti sotto di essa, appartengono alla tastiera dell'iPhone: una
pagina web non le può togliere (le frecce passano da un campo all'altro, ✓ chiude la tastiera). Se nella
riga dei suggerimenti compaiono gli indirizzi dei contatti («casa», «ufficio»), si spengono da
*Impostazioni → App → Safari → Riempimento automatico → Usa informazioni contatto*; l'intera riga dei
suggerimenti da *Impostazioni → Generali → Tastiera → Predittiva*, se si rinuncia ai suggerimenti di parola.

## Sul Mac

BiaWrite esiste anche come app per Mac: progetto [`biawrite-mac`](https://github.com/braucci/biawrite-mac).
È questa stessa webapp in una finestra propria, con i menu del Mac, gli appunti del sistema per
WordPress e il diario alimentare seguito da sé; le note restano nel repository privato di GitHub e la
webapp si aggiorna da questo sito. Nella pagina formattata ⌘B, ⌘I e ⌘U (Ctrl su Windows e Linux)
mettono grassetto, corsivo e sottolineato.

## Incollare in WordPress

Il pulsante **Copia** mette negli appunti l'intera nota come testo formattato: grassetto, corsivo,
sottolineato, allineamenti, titoli, elenchi, citazioni e collegamenti. Nell'editor di WordPress basta
incollare. Anche selezionando una parte del testo e copiandola con i comandi consueti, negli appunti
finisce la stessa formattazione pulita, senza caratteri né colori di BiaWrite.

**Righe senza stacchi.** Se i capoversi sono *appena staccati*, *senza spazio* o *con rientro*
(*Impostazioni → Scrittura*), la copia mette le righe nello stesso capoverso, separate da un a capo:
WordPress ne fa un solo blocco, con le righe una sotto l'altra, come quando si copia da Bear. Con *ben
staccati, come in un blog* ogni capoverso arriva come blocco a sé, con lo stacco del tema. Nel file e
nell'editor ogni Invio resta comunque un capoverso.

Quanta formattazione sopravvive dipende da chi riceve. L'editor classico di WordPress la conserva
tutta. L'editor a blocchi non prevede il testo giustificato e può scartare qualche attributo: se un
allineamento o un sottolineato non arrivano, si riapplicano lì con un clic.

## Da sapere

- **Il blocco.** Con il PIN la chiave di GitHub è cifrata (AES-GCM) e si decifra solo sbloccando;
  dopo cinque minuti in secondo piano BiaWrite si richiude e la chiave esce dalla memoria. L'impronta
  o il volto si possono usare solo se il browser sa derivarne una chiave di cifratura (estensione PRF
  di WebAuthn): se non ne è capace, BiaWrite lo dice e resta il PIN. La copia locale delle note invece
  non è cifrata. Il PIN non si recupera: si azzera l'app su quel dispositivo e si incolla di nuovo una
  chiave (le note su GitHub non si toccano).
- **Senza blocco** la chiave è conservata in chiaro nel browser: le impostazioni lo dicono.
- **Le cartelle dei mesi.** Una nota sta nella cartella del mese in cui è nata, e lì resta anche quando
  la si ritocca: le cartelle non si svuotano e non si riempiono da sole. Dentro, le note vanno dalla più
  recente alla più vecchia per data di nascita (la data sul foglietto è quella). Una nota nuova, appena
  chiusa, porta nella cartella del mese corrente. La freccia in alto, o il tasto «indietro» del telefono,
  riporta alla radice; la ricerca guarda in tutte le cartelle insieme. Le cartelle sono solo un modo di
  guardare: nel repository le note restano tutte in `note/`, come prima. Chi preferisce l'elenco unico
  lo sceglie in *Impostazioni → Aspetto*.
- **Spaziatura fissa.** Di serie le note `.txt` (codice, formule, tabelle allineate a spazi) si scrivono
  e si vedono in IBM Plex Mono, le `.md` nel carattere normale; in *Impostazioni → Scrittura* si può
  scegliere la spaziatura fissa per tutte le note o per nessuna. Dentro una nota `.md`, il tasto **M**
  della barra trasforma il capoverso in un blocco a spaziatura fissa (nel file, un blocco di codice
  Markdown); premuto di nuovo, lo riporta normale.
- **Macchie e pieghe** sono solo un disegno: dipendono dalla data di nascita della nota, quindi lo stesso
  foglietto ha lo stesso aspetto su ogni dispositivo, e non toccano il testo. Con «riduci movimento»
  attivo nel sistema, BiaWrite rinuncia a tutte le animazioni.
- **Due dispositivi sulla stessa nota.** Se una nota viene modificata in due posti prima che si
  sincronizzino, non si perde nulla: l'altra versione viene salvata in una copia «(altra versione …)».
- **Capoversi.** Ogni Invio apre un capoverso nel file. Quanto si vedono staccati nell'editor si sceglie in
  *Impostazioni → Scrittura* (appena staccati, senza spazio, con rientro, ben staccati) e decide anche come
  arrivano in WordPress: righe nello stesso blocco, oppure un blocco per capoverso (*ben staccati*). Per
  andare a capo dentro lo stesso capoverso, come in una poesia, si usa Maiuscolo+Invio.
- **La puntina** si mette e si toglie dal menu del foglietto (⋮) o della nota aperta: «Fissa in alto».
  Le note fissate stanno in testa, fra loro in ordine di data; fissare non cambia la data della nota.
- **Eliminare** toglie il file dal repository; una copia resta nella cronologia di GitHub.
- **Lavorare dal sito di GitHub.** File caricati a mano nella cartella `note/` compaiono in bacheca;
  le rinomine fatte sul sito vengono seguite. Il resto del repository (README e altre cartelle) è
  ignorato.
- **Cronologia.** Ogni salvataggio su GitHub è un commit con un messaggio leggibile («BiaWrite:
  modifica «Titolo»»): qualunque versione passata di una nota si ritrova da *History* sul sito.
- I file sono Markdown ordinario. Sottolineato e allineamenti, che il Markdown non prevede, sono
  scritti con piccoli tag HTML (`<u>`, `<p style="text-align:right">`), validi in ogni lettore Markdown.

## Collaudo

- `tests/test.html`, aperto nel browser, verifica il motore di conversione (53 prove);
  `tests/test-diario.html` il lettore del diario alimentare (80 prove).
- `tests/e2e/` contiene il collaudo dell'intera app con un GitHub simulato (446 verifiche);
  le istruzioni sono in `README-progetto.md`.

## Licenza

MIT © B. Raucci. I caratteri Kalam (foglietti) e IBM Plex Mono (spaziatura fissa) sono distribuiti
con licenza SIL Open Font (`fonts/OFL-Kalam.txt`, `fonts/OFL-IBM-Plex-Mono.txt`).
