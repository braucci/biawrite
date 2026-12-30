/* BiaWrite — raccolta.js
 * La schermata «Link»: tre cassetti (da guardare, da studiare, conservati), tag, ricerca, cernita.
 * Tiene una copia dei link in un archivio del dispositivo, separato da quello delle note, e prepara ciò che va e viene
 * dal repository privato (cartella link/, un file per link); a parlare con GitHub è app.js.
 * Le regole — come si legge una scheda, quando due indirizzi sono lo stesso, quali tag proporre — stanno in link.js.
 * Nessuna richiesta parte verso i siti segnati: si apre una pagina solo quando la si tocca.
 * © B. Raucci — licenza MIT
 */
(function (root) {
  'use strict';
  const L = root.BiaLink, esc = root.BiaCore.esc, escA = root.BiaCore.escA;
  const $ = (s, r) => (r || document).querySelector(s);
  const PASSO = 100;                                                       // schede disegnate per volta
  const RE_FILE = /^[^/.][^/]*\.(?:md|txt)$/i;

  /* ------------------------------------------------------------ archivio locale */
  const Dep = {
    _p: null, _mem: new Map(),
    apri() {
      if (!this._p) this._p = new Promise(res => {
        try {
          const r = indexedDB.open('biawrite-link', 1);
          r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('link')) r.result.createObjectStore('link', { keyPath: 'id' }); };
          r.onsuccess = () => res(r.result);
          r.onerror = () => res(null);
        } catch (e) { res(null); }
      });
      return this._p;
    },
    async _tx(modo, fn) {
      const db = await this.apri();
      if (!db) return fn(null);
      return new Promise(res => {
        try {
          const tx = db.transaction('link', modo), r = fn(tx.objectStore('link'));
          tx.oncomplete = () => res(r && r.result);
          tx.onerror = tx.onabort = () => { console.warn('link', tx.error); res(undefined); };
        } catch (e) { console.warn('link', e); res(undefined); }
      });
    },
    async tutti() { return (await this._tx('readonly', s => (s ? s.getAll() : { result: [...this._mem.values()] }))) || []; },
    metti(r) { const c = Object.assign({}, r); return this._tx('readwrite', s => (s ? s.put(c) : this._mem.set(c.id, c))); },
    togli(id) { return this._tx('readwrite', s => (s ? s.delete(id) : this._mem.delete(id))); },
    svuota() { return this._tx('readwrite', s => (s ? s.clear() : this._mem.clear())); },
  };

  /* ------------------------------------------------------------ stato */
  /* scheda = { id, percorso, sha, base, url, titolo, per, tag, nota, salvato, sporco, eliminato, aperto, rev }
   * percorso e sha: dove sta nel repository e quale versione è l'ultima vista (sha nullo: mai salita);
   * base: i campi di quella versione, per capire chi ha cambiato che cosa;
   * aperto: quando l'hai aperta l'ultima volta da questo dispositivo (non si sincronizza). */
  const voci = new Map();
  let opz = { cartella: 'link', avviso() {}, alCambio() {}, chiedi: async () => null, menu() {}, sha: async () => null, repo: () => '', linkChiave: () => '' };
  let el = null, attiva = false, pronto = null;
  let cassetto = 'guardare', q = '', scelti = [], senzaTag = false, limite = PASSO;
  const illeggibili = new Map();                                           // file della cartella senza un indirizzo: percorso → sha
  const vive = () => [...voci.values()].filter(v => !v.eliminato);
  const nuovoId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const recenti = (a, b) => b.salvato - a.salvato || (a.id < b.id ? 1 : -1);

  function avvia(o) {
    opz = Object.assign(opz, o || {});
    if (!pronto) pronto = (async () => {
      for (const r of await Dep.tutti()) {
        if (r.eliminato && !r.sha) { Dep.togli(r.id); continue; }            // eliminata prima di essere mai salita
        voci.set(r.id, r);
      }
    })();
    return pronto;
  }
  async function svuota() { voci.clear(); illeggibili.clear(); await Dep.svuota(); }

  function salva(r) {
    if (!r.eliminato && voci.get(r.id) !== r) {                               // nel frattempo era sparita (eliminata altrove, o qui e già salita): si ricrea
      r.sha = null; r.base = null; r.percorso = opz.cartella + '/' + L.nomeFile(Date.now()); voci.set(r.id, r);
    }
    r.rev = (r.rev || 0) + 1;
    r.sporco = !L.uguali(r, r.base);
    return Dep.metti(r);
  }
  function cambiato() { if (attiva) elenca(); opz.alCambio({ daInviare: daInviare() > 0 }); }

  /* ------------------------------------------------------------ da e verso il repository */
  const daSpedire = v => (v.eliminato ? !!v.sha : v.sporco);
  const daInviare = () => { let k = 0; for (const v of voci.values()) if (daSpedire(v)) k++; return k; };

  /** Allinea la copia locale ai file del repository (`remoti`: percorso → sha) e dice che cosa deve salire.
   *  `leggiFile(sha)` scarica un testo. → { modifiche, messaggio, lotto } oppure null se non c'è nulla da scrivere. */
  async function allinea(remoti, leggiFile) {
    const pre = opz.cartella + '/', miei = new Map(), lavori = [];
    for (const v of voci.values()) miei.set(v.percorso, v);
    let mosso = false;
    for (const [p, sha] of remoti) {
      if (!p.startsWith(pre) || !RE_FILE.test(p.slice(pre.length))) continue;
      const v = miei.get(p);
      if (v ? v.sha === sha : illeggibili.get(p) === sha) continue;
      if (v && v.eliminato) { v.sha = sha; continue; }
      lavori.push([p, sha, v]);
    }
    let k = 0;
    await Promise.all(Array.from({ length: 8 }, async () => {
      while (k < lavori.length) {
        const [p, sha, v] = lavori[k++], c = L.leggi(await leggiFile(sha), p);
        if (!c) { illeggibili.set(p, sha); continue; }                       // non è un link: non si tocca
        illeggibili.delete(p);
        if (!v) { const r = Object.assign({ id: nuovoId(), percorso: p, eliminato: false, aperto: 0, rev: 0 }, c, { sha, base: c }); voci.set(r.id, r); await salva(r); }
        else { const f = v.sporco ? L.fondi(v.base, v, c) : c; Object.assign(v, f, { sha, base: c }); await salva(v); }
        mosso = true;
      }
    }));
    for (const v of [...voci.values()]) {
      if (!v.sha || remoti.has(v.percorso)) continue;                        // eliminato altrove
      if (v.sporco && !v.eliminato) { v.sha = null; v.base = null; await salva(v); }      // ma cambiato qui: si ricrea
      else { voci.delete(v.id); await Dep.togli(v.id); mosso = true; }
    }
    if (await fondiDoppioni()) mosso = true;
    if (mosso && attiva) elenca();
    const lotto = [...voci.values()].filter(daSpedire).slice(0, 200).map(v => ({ v, rev: v.rev, elimina: v.eliminato, nuovo: !v.sha, campi: L.campi(v), contenuto: v.eliminato ? null : L.componi(v) }));
    if (!lotto.length) return null;
    const uno = lotto[0], t = '«' + uno.v.titolo.slice(0, 60) + '»';
    return { lotto, modifiche: lotto.map(x => (x.elimina ? { percorso: x.v.percorso, elimina: true } : { percorso: x.v.percorso, contenuto: x.contenuto })),
      messaggio: 'BiaWrite: ' + (lotto.length > 1 ? 'aggiorna ' + lotto.length + ' link' : (uno.elimina ? 'elimina il link ' : uno.nuovo ? 'nuovo link ' : 'modifica il link ') + t) };
  }
  /** Ciò che `allinea` aveva preparato è nel repository. */
  async function inviati(lotto) {
    for (const x of lotto) {
      const v = x.v;
      if (x.elimina) {
        if (v.eliminato) { voci.delete(v.id); await Dep.togli(v.id); }
        else { v.sha = null; v.base = null; await salva(v); }                  // ripreso con «Annulla» mentre l'eliminazione saliva
        continue;
      }
      if (voci.get(v.id) !== v) continue;                                      // fusa con un'altra mentre saliva: al prossimo giro si riallinea
      v.sha = await opz.sha(x.contenuto); v.base = x.campi;
      await salva(v);
    }
  }
  /** Lo stesso indirizzo salvato due volte (di solito da due dispositivi) torna una scheda sola, senza perdere tag né appunti. */
  async function fondiDoppioni() {
    let fatti = 0;
    for (const g of L.doppioni(vive())) {
      const u = L.unisciDoppioni(g);
      Object.assign(u.resta, u.campi); await salva(u.resta);
      for (const v of u.via) { v.eliminato = true; if (v.sha) await salva(v); else { voci.delete(v.id); await Dep.togli(v.id); } fatti++; }
    }
    return fatti;
  }

  /* ------------------------------------------------------------ azioni */
  function crea(c) {
    const r = Object.assign({ id: nuovoId(), percorso: opz.cartella + '/' + L.nomeFile(Date.now()), sha: null, base: null, eliminato: false, aperto: 0, rev: 0 }, L.campi(c));
    voci.set(r.id, r); salva(r);
    return r;
  }
  async function aggiungi(testo) {
    const p = L.pulisci(testo), c = L.leggi(testo) || (p && { url: p, titolo: L.titoloDa(p), tag: [], nota: '', salvato: Date.now() });
    if (!c) { opz.avviso('Qui non trovo un indirizzo: copia quello della pagina e riprova.'); return null; }
    const g = L.gemello(vive(), c.url);
    if (g) { mostra(g); opz.avviso('C\'è già, in «' + L.NOMI[g.per] + '», dal ' + data(g.salvato, true) + '.'); return g; }
    c.per = cassetto; c.salvato = Date.now();
    const f = await modulo(c, true);
    if (!f) return null;
    const r = crea(Object.assign(c, f));
    opz.alCambio({ daInviare: true }); mostra(r);
    return r;
  }
  /** Porta in vista una scheda, nel suo cassetto. */
  function mostra(r) {
    cassetto = r.per; q = ''; scelti = []; senzaTag = false;
    limite = Math.max(PASSO, vive().filter(v => v.per === r.per && v.salvato >= r.salvato).length + 20);
    if (!attiva) return;
    $('#rl-cerca').value = '';
    elenca();
    const a = $('[data-id="' + r.id + '"]', el);
    if (a) { a.classList.add('lampo'); a.scrollIntoView({ block: 'center' }); }
  }
  function sposta(r, per) {
    const era = r.per, letto = r.aperto;
    r.per = per; r.aperto = 0; salva(r); cambiato();
    annullabile('Spostato in «' + L.NOMI[per] + '».', () => { r.per = era; r.aperto = letto; salva(r); cambiato(); });
  }
  function elimina(r) {
    r.eliminato = true; Dep.metti(r); cambiato();
    annullabile('Link eliminato.', () => { r.eliminato = false; salva(r); cambiato(); });
  }
  async function modifica(r) {
    const f = await modulo(r, false);
    if (!f) return;
    Object.assign(r, f); salva(r);
    if (await fondiDoppioni()) opz.avviso('L\'indirizzo c\'era già: le due schede sono diventate una.');
    cambiato();
  }
  function mettiTag(r, t) { r.tag = L.elencoTag([...r.tag, t]); salva(r); cambiato(); }
  async function copia(testo, detto) { try { await navigator.clipboard.writeText(testo); opz.avviso(detto || 'Copiato.', 1800); } catch (e) { opz.avviso('Non riesco a copiare: seleziona il testo e copialo a mano.'); } }

  /* ------------------------------------------------------------ scheda da compilare */
  async function modulo(r, nuovo) {
    let v = L.campi(r);
    for (;;) {
      const html = '<div class="rl-modulo">' +
        '<label for="rl-f-titolo">Titolo</label><input class="campo" id="rl-f-titolo" value="' + escA(v.titolo) + '" autocomplete="off">' +
        '<div class="rl-per" role="radiogroup" aria-label="Destinazione">' + L.PER.map(p => '<label data-per="' + p + '"><input type="radio" name="rl-f-per" value="' + p + '"' + (v.per === p ? ' checked' : '') + '><span>' + (p === 'conservare' ? 'Da conservare' : L.NOMI[p]) + '</span></label>').join('') + '</div>' +
        '<label for="rl-f-tag">Tag, separati da una virgola</label><input class="campo" id="rl-f-tag" value="' + escA(v.tag.join(', ')) + '" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="rl-proposte" id="rl-f-proposte"></div>' +
        '<label for="rl-f-nota">Appunto</label><textarea class="campo" id="rl-f-nota" rows="3" placeholder="Perché l\'hai tenuto, che cosa cercarvi">' + esc(v.nota) + '</textarea>' +
        '<label for="rl-f-url">Indirizzo</label><input class="campo" id="rl-f-url" value="' + escA(v.url) + '" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false"></div>';
      const attesa = opz.chiedi({ titolo: nuovo ? 'Nuovo link' : 'Modifica il link', html, ok: nuovo ? 'Salva' : 'Fatto' });
      const tag = $('#rl-f-tag'), proposte = $('#rl-f-proposte');
      const proponi = () => {
        const p = L.suggerisci({ url: v.url, titolo: $('#rl-f-titolo').value, tag: L.elencoTag(tag.value) }, vive(), 5);
        proposte.innerHTML = p.map(t => '<button type="button" class="rl-piu" data-t="' + escA(t) + '">' + esc(t) + '</button>').join('');
      };
      proposte.onclick = e => { const b = e.target.closest('[data-t]'); if (b) { tag.value = L.elencoTag(tag.value + ',' + b.dataset.t).join(', '); proponi(); } };
      tag.oninput = proponi; $('#rl-f-titolo').oninput = proponi;
      proponi();
      if (!(await attesa)) return null;
      const url = L.pulisci($('#rl-f-url').value), per = $('input[name="rl-f-per"]:checked');
      const f = { titolo: $('#rl-f-titolo').value.replace(/\s+/g, ' ').trim(), per: per ? per.value : v.per, tag: L.elencoTag(tag.value), nota: $('#rl-f-nota').value.trim() };
      if (url) return Object.assign(f, { url, titolo: f.titolo || L.titoloDa(url) });
      opz.avviso('L\'indirizzo non è valido: deve cominciare con http o https.');
      v = Object.assign(v, f);
    }
  }

  /* ------------------------------------------------------------ disegno */
  function data(ms, estesa) {
    const d = new Date(ms), o = new Date();
    if (!estesa && d.toDateString() === o.toDateString()) return 'oggi';
    return d.toLocaleDateString('it-IT', Object.assign({ day: 'numeric', month: estesa ? 'long' : 'short' }, d.getFullYear() !== o.getFullYear() ? { year: 'numeric' } : {}));
  }
  function apri(dove) {
    el = dove; attiva = true; limite = PASSO;
    el.innerHTML = '<div class="rl">' +
      '<form class="rl-nuovo" novalidate><input class="campo" id="rl-url" type="text" inputmode="url" enterkeyhint="done" placeholder="Incolla un indirizzo" aria-label="Indirizzo da salvare" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="tasto pieno" id="rl-metti">Incolla</button></form>' +
      '<div class="rl-cassetti" role="tablist" aria-label="Dove stanno i link"></div>' +
      '<section class="rl-foglio" id="rl-foglio" role="tabpanel"><div class="rl-filtri"><input class="campo" id="rl-cerca" type="search" placeholder="Cerca in tutti i link" aria-label="Cerca in tutti i link" autocomplete="off"><div class="rl-tag" role="group" aria-label="Filtra per tag"></div></div><div class="rl-elenco"></div></section>' +
      '<p class="rl-piede"><button class="filo" data-a="guida">Salvare dal menu Condividi</button></p></div>' +
      '<div class="rl-annulla" role="status" hidden><span></span><button data-a="annulla">Annulla</button></div>';
    $('#rl-cerca').value = q;
    elenca();
    el.scrollTop = 0;
  }
  function chiudi() { attiva = false; clearTimeout(timerAnnulla); annulla = null; if (el) el.innerHTML = ''; }

  function scheda(v) {
    const proposte = v.tag.length ? [] : L.suggerisci(v, vive(), 3), nome = escA(v.titolo);
    const cernita = v.aperto && v.per !== 'conservare';
    return '<article class="rl-voce" data-id="' + escA(v.id) + '" data-per="' + v.per + '">' +
      '<a class="rl-apri" href="' + escA(v.url) + '" target="_blank" rel="noopener noreferrer"><b>' + esc(v.titolo) + '</b><small>' + esc(L.sito(v.url)) + ' <time>' + esc(data(v.salvato)) + '</time></small></a>' +
      '<button class="rl-altro" aria-haspopup="menu" aria-label="Altro per: ' + nome + '"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg></button>' +
      (v.nota ? '<p class="rl-nota">' + esc(v.nota.length > 220 ? v.nota.slice(0, 220).replace(/\s+\S*$/, '') + '…' : v.nota) + '</p>' : '') +
      (v.tag.length || proposte.length ? '<div class="rl-suoi">' + v.tag.map(t => '<button class="rl-t" data-t="' + escA(t) + '" aria-label="Mostra i link con il tag ' + escA(t) + '">' + esc(t) + '</button>').join('') +
        proposte.map(t => '<button class="rl-piu" data-piu="' + escA(t) + '" aria-label="Aggiungi il tag ' + escA(t) + '">' + esc(t) + '</button>').join('') + '</div>' : '') +
      (cernita ? '<div class="rl-cernita"><span>' + (v.per === 'guardare' ? 'L\'hai aperto. E adesso?' : 'Hai finito di studiarlo?') + '</span>' +
        '<button data-va="conservare">Conserva</button>' + (v.per === 'guardare' ? '<button data-va="studiare">Da studiare</button>' : '') + '<button data-va="elimina" class="rosso">Elimina</button></div>' : '') + '</article>';
  }
  function elenca() {
    const tutte = vive().sort(recenti), cerca = !!q.trim();
    const passa = v => (senzaTag ? !v.tag.length : true);
    const ambito = L.filtra(tutte, { q, per: cerca ? null : cassetto });
    scelti = scelti.filter(t => ambito.some(v => v.tag.includes(t)));
    if (senzaTag && !ambito.some(v => !v.tag.length)) senzaTag = false;
    const elenco = L.filtra(ambito, { tag: scelti }).filter(passa);
    const conto = p => tutte.filter(v => v.per === p).length;

    const cassetti = $('.rl-cassetti', el);
    cassetti.innerHTML = L.PER.map(p => '<button role="tab" id="rl-c-' + p + '" aria-controls="rl-foglio" data-per="' + p + '" aria-selected="' + (!cerca && p === cassetto) + '" tabindex="' + (p === cassetto ? 0 : -1) + '"><b>' + L.NOMI[p] + '</b><small>' + conto(p) + '</small></button>').join('');
    $('#rl-foglio').dataset.per = cerca ? '' : cassetto;
    $('#rl-foglio').setAttribute('aria-labelledby', 'rl-c-' + cassetto);
    $('.rl-filtri', el).hidden = !tutte.length;

    const visti = L.conta(elenco.length ? elenco : ambito).filter(([t]) => !scelti.includes(t)), senza = ambito.filter(v => !v.tag.length).length;
    $('.rl-tag', el).innerHTML = scelti.map(t => '<button class="rl-t" data-f="' + escA(t) + '" aria-pressed="true">' + esc(t) + '</button>').join('') +
      visti.slice(0, 14).map(([t, n]) => '<button class="rl-t" data-f="' + escA(t) + '" aria-pressed="false">' + esc(t) + ' <small>' + n + '</small></button>').join('') +
      (senza && ambito.length > senza && !scelti.length ? '<button class="rl-t senza" data-f="" aria-pressed="' + senzaTag + '">senza tag <small>' + senza + '</small></button>' : '');

    const lista = $('.rl-elenco', el), righe = elenco.slice(0, limite);
    let html = '';
    if (cerca) for (const p of L.PER) { const g = righe.filter(v => v.per === p); if (g.length) html += '<h2>' + L.NOMI[p] + '</h2>' + g.map(scheda).join(''); }
    else html = righe.map(scheda).join('');
    if (elenco.length > righe.length) html += '<button class="tasto bordo rl-ancora" data-a="ancora">Mostra altri ' + Math.min(PASSO, elenco.length - righe.length) + '</button>';
    if (!elenco.length) html = '<div class="rl-vuoto">' + vuoto(tutte.length, cerca) + '</div>';
    lista.innerHTML = html;
  }
  function vuoto(quanti, cerca) {
    if (!quanti) return '<p>Qui si raccolgono le pagine trovate navigando.</p><p>Incolla un indirizzo qui sopra, oppure prepara una volta il Comando Rapido e salvale da Safari con due tocchi.</p><button class="tasto bordo" data-a="guida">Prepara il Comando Rapido</button>';
    if (cerca) return '<p>Nessun link contiene «' + esc(q.trim()) + '».</p>';
    return '<p>' + { guardare: 'Nulla in attesa: hai guardato tutto.', studiare: 'Nessun link da studiare.', conservare: 'Qui arrivano i link che decidi di tenere.' }[cassetto] + '</p>';
  }

  let annulla = null, timerAnnulla = 0;
  function annullabile(testo, fn) {
    if (!attiva) return;
    const b = $('.rl-annulla', el);
    annulla = fn; $('span', b).textContent = testo; b.hidden = false;
    clearTimeout(timerAnnulla);
    timerAnnulla = setTimeout(() => { b.hidden = true; annulla = null; }, 7000);
  }

  /* ------------------------------------------------------------ la guida al Comando Rapido */
  /* I pezzi da incollare nel comando. Si costruiscono dal nome del repository; la chiave non compare mai: la crea e la incolla l'utente. */
  function pezzi() {
    const repo = opz.repo() || 'utente/biawrite-note';
    return { url: 'https://api.github.com/repos/' + repo + '/contents/' + opz.cartella + '/', data: 'yyyy-MM-dd-HHmmss', scheda: '---\ntitolo: \nurl: \nper: \n---' };
  }
  function guida() {
    const p = pezzi(), c = (t, nome) => '<button type="button" class="rl-copia" data-copia="' + escA(t) + '" aria-label="Copia ' + escA(nome) + '"><code>' + esc(t) + '</code></button>';
    const collegato = !!opz.repo();
    const attesa = opz.chiedi({ titolo: 'Salvare dal menu Condividi', soloOk: true, ok: 'Chiudi', html: '<div class="rl-guida">' +
      '<p>Un Comando Rapido prende titolo e indirizzo della pagina, chiede dove metterla e la scrive nel tuo repository privato. Si prepara una volta sola: iCloud lo porta su iPhone, iPad e Mac.</p>' +
      (collegato ? '' : '<p class="rl-manca">Questo dispositivo non è collegato a GitHub: collegalo prima, così qui sotto compare il nome giusto del repository.</p>') +
      '<ol><li><b>Crea una chiave dedicata.</b> <a href="' + escA(opz.linkChiave()) + '" target="_blank" rel="noopener">Apri la pagina di GitHub</a>, scegli «Only select repositories», indica solo <b>' + esc((opz.repo() || 'biawrite-note').split('/').pop()) + '</b> e copia la chiave. Può leggere e scrivere anche le note: non condividere il comando con nessuno.</li>' +
      '<li><b>Nuovo comando</b> «Salva in BiaWrite»; nei dettagli attiva «Mostra nel foglio di condivisione» e lascia solo URL e pagine web di Safari.</li>' +
      '<li><b>Ottieni nome</b> di «Input comando rapido».</li>' +
      '<li><b>Ottieni URL dall\'input</b>, da «Input comando rapido».</li>' +
      '<li><b>Scegli dal menu</b>, con tre voci: Da guardare, Da studiare, Da conservare. Sotto ciascuna metti un\'azione <b>Testo</b> con la stessa scritta.</li>' +
      '<li><b>Testo</b>: incolla la scheda e completa le righe con le variabili Nome, URL e Risultato menu.' + c(p.scheda, 'la scheda') + '</li>' +
      '<li><b>Codifica Base64</b> del testo, con interruzioni di riga: nessuna.</li>' +
      '<li><b>Formatta data</b>, data attuale, formato personalizzato.' + c(p.data, 'il formato della data') + '</li>' +
      '<li><b>Ottieni contenuti dell\'URL</b>: incolla l\'indirizzo e aggiungi in fondo la data formattata e <code>.md</code>.' + c(p.url, 'l\'indirizzo') +
        'Metodo <b>PUT</b>. Intestazione <code>Authorization</code>, valore <code>Bearer</code>, uno spazio e la chiave. Corpo JSON con due campi di testo: <code>message</code> (Nuovo link) e <code>content</code> (il risultato di Codifica Base64).</li>' +
      '<li><b>Mostra risultato</b> dei contenuti dell\'URL, solo per la prima prova: se compare «commit» ha funzionato, se compare «message» dice che cosa non va. Poi sostituiscilo con una notifica.</li></ol></div>' });
    $('#finestra-corpo').onclick = e => { const b = e.target.closest('[data-copia]'); if (b) copia(b.dataset.copia, 'Copiato: incollalo nel comando.'); };
    return attesa;
  }

  /* ------------------------------------------------------------ eventi (delegati: la schermata si ridisegna) */
  function lega(dove) {
    dove.addEventListener('submit', async e => {
      if (!e.target.closest('.rl-nuovo')) return;
      e.preventDefault();
      const campo = $('#rl-url');
      let t = campo.value.trim();
      if (!t) {
        try { t = (await navigator.clipboard.readText()).trim(); } catch (x) { t = ''; }
        if (!t) { campo.focus(); opz.avviso('Incolla qui l\'indirizzo della pagina.'); return; }
      }
      const r = await aggiungi(t);
      if (r && attiva) { campo.value = ''; $('#rl-metti').textContent = 'Incolla'; campo.blur(); } else if (attiva && !campo.value) { campo.value = L.trovaIndirizzo(t) || ''; $('#rl-metti').textContent = campo.value ? 'Aggiungi' : 'Incolla'; }
    });
    let timer = 0;
    dove.addEventListener('input', e => {
      if (e.target.id === 'rl-url') $('#rl-metti').textContent = e.target.value.trim() ? 'Aggiungi' : 'Incolla';
      if (e.target.id === 'rl-cerca') { clearTimeout(timer); timer = setTimeout(() => { if (!attiva) return; q = e.target.value; limite = PASSO; elenca(); }, 120); }
    });
    dove.addEventListener('keydown', e => {
      const t = e.target.closest('[role="tab"]');
      if (!t || !/^Arrow(?:Left|Right)$/.test(e.key)) return;
      e.preventDefault();
      cambiaCassetto(L.PER[(L.PER.indexOf(t.dataset.per) + (e.key === 'ArrowRight' ? 1 : L.PER.length - 1)) % L.PER.length]);
      $('#rl-c-' + cassetto).focus();
    });
    dove.addEventListener('click', e => {
      const b = e.target.closest('button, a');
      if (!b) return;
      if (b.getAttribute('role') === 'tab') { cambiaCassetto(b.dataset.per); return; }
      if ('f' in b.dataset) {
        const t = b.dataset.f;
        if (!t) senzaTag = !senzaTag; else { senzaTag = false; scelti = scelti.includes(t) ? scelti.filter(x => x !== t) : [...scelti, t]; }
        limite = PASSO; elenca(); return;
      }
      const a = b.dataset.a;
      if (a === 'guida') { guida(); return; }
      if (a === 'ancora') { limite += PASSO; elenca(); return; }
      if (a === 'annulla') { const f = annulla; annulla = null; clearTimeout(timerAnnulla); $('.rl-annulla', el).hidden = true; if (f) f(); return; }
      const riga = b.closest('.rl-voce'), r = riga && voci.get(riga.dataset.id);
      if (!r) return;
      if (b.classList.contains('rl-apri')) { r.aperto = Date.now(); Dep.metti(r); setTimeout(() => { if (attiva) elenca(); }, 350); return; }
      if (b.dataset.t) { cassetto = r.per; q = ''; $('#rl-cerca').value = ''; scelti = [b.dataset.t]; senzaTag = false; limite = PASSO; elenca(); el.scrollTop = 0; return; }
      if (b.dataset.piu) { mettiTag(r, b.dataset.piu); return; }
      const va = b.dataset.va;
      if (va) { if (va === 'elimina') elimina(r); else sposta(r, va); return; }
      if (b.classList.contains('rl-altro')) opz.menu(b, [['Modifica', '', () => modifica(r)],
        ...L.PER.filter(p => p !== r.per).map(p => [p === 'conservare' ? 'Conserva' : 'Sposta in «' + L.NOMI[p] + '»', '', () => sposta(r, p)]),
        ['Copia l\'indirizzo', '', () => copia(r.url, 'Indirizzo copiato.')], ['Elimina', '', () => elimina(r), true]]);
    });
  }
  function cambiaCassetto(p) { cassetto = p; q = ''; scelti = []; senzaTag = false; limite = PASSO; $('#rl-cerca').value = ''; elenca(); }

  /** Il pulsante della plancia. */
  function pulsanteHtml() {
    const v = vive(), n = p => v.filter(x => x.per === p).length, g = n('guardare'), s = n('studiare'), pezzi_ = [];
    if (g) pezzi_.push(g + ' da guardare'); if (s) pezzi_.push(s + ' da studiare');
    const riga = pezzi_.join(' · ') || (v.length ? v.length + (v.length === 1 ? ' conservato' : ' conservati') : 'le pagine da ritrovare');
    return '<button class="pl-link" data-t="link" aria-label="' + escA('Link, ' + riga) + '"><svg class="pl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v16l-5-4.2L7 20z" stroke-linejoin="round"/></svg><span class="pl-testo"><b>Link</b><small>' + esc(riga) + '</small></span></button>';
  }

  root.BiaRaccolta = { avvia, apri, chiudi, lega, svuota, allinea, inviati, daInviare, aggiungi, pulsanteHtml, guida, pezzi, get voci() { return vive(); } };
})(typeof window !== 'undefined' ? window : globalThis);
