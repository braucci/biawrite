/* BiaWrite — cruscotto.js
 * Il cockpit del diario alimentare: andamento delle calorie, peso, indicatori, calendario e dettaglio
 * del giorno. Legge il modello prodotto da diario.js. Il diario è una cartella (giornaliero.csv con tutti i
 * numeri, riferimento.md, giorni/AAAA-MM-GG.md, settimane-AAAA.md, prodotti.md; in mancanza, il vecchio
 * diario-alimentare.md): una copia dei file resta in un archivio del dispositivo, separato da quello delle note,
 * e dove il browser lo consente si ricorda la cartella per rileggerla da sola, rileggendo i soli file cambiati.
 * La sincronizzazione con GitHub la fa app.js.
 * SOLA LETTURA: i file del diario non vengono mai scritti. Si apre la cartella con un campo di scelta (che dà al
 * browser copie in sola lettura) oppure con il permesso «read» del File System Access; il permesso di scrittura
 * non viene mai chiesto, quindi è il browser stesso a impedire ogni modifica.
 * Nessuna libreria esterna: i grafici sono SVG disegnati qui.
 * © B. Raucci — licenza MIT
 */
(function (root) {
  'use strict';
  const D = root.BiaDiario, Core = root.BiaCore;
  const esc = Core.esc, escA = Core.escA;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => [...(el || document).querySelectorAll(s)];

  /* ------------------------------------------------------------ numeri e date */
  const n0 = v => (v == null ? '—' : Math.round(v).toLocaleString('it-IT'));
  const n1 = v => (v == null ? '—' : (Math.round(v * 10) / 10).toLocaleString('it-IT', { maximumFractionDigits: 1 }));
  const giorno = iso => new Date(iso + 'T00:00:00Z');
  const fData = (iso, o) => new Intl.DateTimeFormat('it-IT', Object.assign({ timeZone: 'UTC' }, o)).format(giorno(iso));
  const lunga = iso => fData(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const media = iso => fData(iso, { day: 'numeric', month: 'long' });
  const corta = iso => fData(iso, { day: 'numeric', month: 'short' }).replace('.', '');
  const meseAnno = iso => fData(iso, { month: 'long', year: 'numeric' });
  const piu = (iso, n) => new Date(giorno(iso).getTime() + n * 86400000).toISOString().slice(0, 10);
  const tra = (a, b) => Math.round((giorno(b) - giorno(a)) / 86400000);
  const oggi = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const maiuscola = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ------------------------------------------------------------ archivio locale (separato dalle note) */
  const Dep = {
    _p: null, _mem: new Map(),
    apri() {
      if (!this._p) this._p = new Promise(res => {
        try {
          const r = indexedDB.open('biawrite-diario', 1);
          r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv'); };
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
          const tx = db.transaction('kv', modo);
          const r = fn(tx.objectStore('kv'));
          tx.oncomplete = () => res(r && r.result);
          tx.onerror = tx.onabort = () => res(undefined);
        } catch (e) { res(undefined); }
      });
    },
    prendi(k) { return this._tx('readonly', s => (s ? s.get(k) : this._mem.get(k))); },
    metti(k, v) { return this._tx('readwrite', s => (s ? s.put(v, k) : this._mem.set(k, v))); },
    togli(k) { return this._tx('readwrite', s => (s ? s.delete(k) : this._mem.delete(k))); },
    svuota() { return this._tx('readwrite', s => (s ? s.clear() : this._mem.clear())); },
  };

  /* ------------------------------------------------------------ stato */
  // Il diario è una cartella. `file`: i testi letti (percorso → testo); `shas`: l'impronta di ogni file noto, anche
  // di quelli non ancora scaricati (i giorni che arrivano da GitHub si scaricano quando servono); `meta`: dimensione
  // e data di ogni file della cartella locale, per rileggere soltanto ciò che è cambiato.
  const nuovoStato = () => ({ file: {}, shas: {}, meta: {}, sporco: false, modificato: 0, dimensione: 0, origine: null, quando: 0 });
  let st = nuovoStato();
  let handle = null;                // la cartella ricordata (File System Access), dove c'è
  let modello = null, ind = null;
  let el = null, aperto = false;
  let sel = null, mese = null, intervallo = 30;
  let opz = { avviso() {}, alCambio() {}, sha: async () => null, scarica: null };
  let osserva = null, pronto = null;
  const inCaricamento = new Set(), nonScaricati = new Set();      // nonScaricati: file che GitHub non ha dato (senza rete o senza collegamento)
  const RE_NOME = /^(?:giornaliero\.csv|riferimento\.md|prodotti\.md|diario-alimentare\.md|settimane-\d{4}\.md|giorni\/\d{4}-\d{2}-\d{2}\.md)$/;
  const LIMITE_FILE = 5 * 1024 * 1024, LIMITE_TOTALE = 60 * 1024 * 1024;
  const impronta = o => Object.keys(o).sort().map(k => k + ':' + o[k]).join('|');

  function calcola() {
    modello = null;
    if (Object.keys(st.file).length) {
      try { modello = D.leggiCartella(st.file, oggi(), Object.keys(st.shas)); } catch (e) { modello = null; }
      if (modello && !modello.giorni.length) modello = null;
    }
    ind = modello ? D.indicatori(modello) : null;
    if (modello) {
      if (!sel || !(modello.giorni.some(g => g.data === sel) || modello.dettagli.some(x => x.data === sel))) sel = modello.giorni[modello.giorni.length - 1].data;
      if (!mese) mese = sel.slice(0, 7);
    } else { sel = null; mese = null; }
  }

  function avvia(o) {
    opz = Object.assign(opz, o || {});
    if (!pronto) pronto = (async () => {
      const s = await Dep.prendi('stato');
      if (s && s.file && typeof s.file === 'object') st = Object.assign(nuovoStato(), s);
      else if (s && typeof s.testo === 'string' && s.testo) st = Object.assign(nuovoStato(), s, { file: { 'diario-alimentare.md': s.testo }, shas: { 'diario-alimentare.md': s.sha || null } });   // il diario salvato dalle versioni con un solo file
      delete st.testo; delete st.sha;
      try { handle = (await Dep.prendi('cartella')) || null; } catch (e) { handle = null; }
      calcola();
    })();
    return pronto;
  }

  /** Rende effettivo un nuovo insieme di file. `nuovi`: percorso → testo. `o.sostituisci`: è l'intero diario (una cartella
   *  scelta) e non si aggiunge a quello che c'è. `o.shas`: impronte note di file non ancora scaricati (percorso → sha).
   *  Ritorna true se qualcosa è cambiato. */
  async function applica(nuovi, da, o) {
    await avvia();
    da = da || {}; o = o || {};
    const file = o.sostituisci ? {} : Object.assign({}, st.file);
    const shas = o.sostituisci ? {} : Object.assign({}, st.shas);
    for (const [p, t] of Object.entries(nuovi)) file[p] = String(t == null ? '' : t).replace(/^﻿/, '');
    await Promise.all(Object.keys(nuovi).map(async p => { shas[p] = (da.shas && da.shas[p]) || await opz.sha(file[p]) || null; }));
    if (o.shas) for (const [p, sha] of Object.entries(o.shas)) if (!(p in nuovi)) { if (shas[p] !== sha) delete file[p]; shas[p] = sha; }   // file cambiato altrove: il testo che si ha non vale più
    const prova = D.leggiCartella(file, oggi(), Object.keys(shas));            // lancia se non c'è un diario
    if (!prova.giorni.length) throw new Error(prova.origine === 'csv'
      ? 'In giornaliero.csv non trovo nessun giorno: la prima riga deve essere l\'intestazione (data,stato,kcal,…) e le righe seguenti una per giorno.'
      : 'In questo file non trovo i giorni del diario: servono titoli che cominciano con una data, per esempio «### 22 novembre 2026», e le tabelle dei pasti con la colonna «kcal».');
    const uguale = impronta(shas) === impronta(st.shas) && Object.keys(file).length === Object.keys(st.file).length;
    const dimensione = Object.values(file).reduce((t, x) => t + x.length, 0);
    st = { file, shas, meta: da.meta || (o.sostituisci ? {} : st.meta), sporco: da.origine === 'file' ? !uguale || st.sporco : false, modificato: da.modificato || (uguale ? st.modificato : 0), dimensione,
      origine: uguale && st.origine ? st.origine : da.origine, quando: Date.now() };
    await Dep.metti('stato', st);
    calcola();
    if (aperto) disegna();
    opz.alCambio({ daInviare: st.sporco });
    return !uguale;
  }
  /** Un solo file di diario (il vecchio diario-alimentare.md): lo consegna chi lo segue dall'esterno, come l'app per Mac. */
  const imposta = (testo, da) => applica({ 'diario-alimentare.md': String(testo || '') }, da, { shas: undefined });
  /** Una cartella intera (percorso → testo): sostituisce il diario che c'era. */
  const impostaCartella = (file, da) => applica(file, da, { sostituisci: true });
  /** Dal repository privato: `file` sono i testi scaricati, `shas` le impronte di tutti i file del diario che esistono lì. */
  const impostaRemoto = (file, shas) => applica(file, { origine: 'remoto', shas }, { shas });
  async function segnaInviato() { st.sporco = false; await Dep.metti('stato', st); }
  async function svuota() { st = nuovoStato(); handle = null; await Dep.svuota(); calcola(); }

  /* ------------------------------------------------------------ la cartella */
  const nomeLibero = nome => /^\d{4}-\d{2}-\d{2}\.md$/.test(nome);
  /** Dal percorso scelto (anche con le cartelle sopra) al nome che il lettore conosce. */
  function percorsoDi(parti) {
    const u = parti[parti.length - 1] || '';
    if (parti.length > 1 && parti[parti.length - 2] === 'giorni') return 'giorni/' + u;
    return nomeLibero(u) ? 'giorni/' + u : u;
  }
  /** Legge i file del diario da una cartella (File System Access). Rilegge il testo solo dei file cambiati. */
  async function leggiCartellaDir(dir) {
    const nuovi = {}, meta = {}, noti = {};
    let totale = 0, modificato = 0;
    const leggi = async (h, percorso) => {
      const f = await h.getFile();
      if (f.size > LIMITE_FILE) throw new Error('«' + percorso + '» è troppo grande per un file del diario (più di 5 MB).');
      totale += f.size;
      if (totale > LIMITE_TOTALE) throw new Error('La cartella è troppo grande per essere un diario.');
      meta[percorso] = f.size + ':' + f.lastModified;
      modificato = Math.max(modificato, f.lastModified);
      if (st.meta[percorso] === meta[percorso] && st.file[percorso] != null) { nuovi[percorso] = st.file[percorso]; noti[percorso] = st.shas[percorso]; }
      else nuovi[percorso] = await f.text();
    };
    for await (const [nome, h] of dir.entries()) {
      if (h.kind === 'file' && RE_NOME.test(nome)) await leggi(h, nome);
      else if (h.kind === 'directory' && nome === 'giorni') for await (const [n2, h2] of h.entries()) if (h2.kind === 'file' && RE_NOME.test('giorni/' + n2)) await leggi(h2, 'giorni/' + n2);
    }
    return { nuovi, meta, noti, modificato };
  }
  async function daCartella(dir) {
    const r = await leggiCartellaDir(dir);
    if (!Object.keys(r.nuovi).length) throw new Error('In questa cartella non trovo il diario: servono giornaliero.csv (con riferimento.md e la cartella giorni) oppure il vecchio diario-alimentare.md.');
    if (Object.keys(st.file).length && impronta(r.meta) === impronta(st.meta)) return false;
    return applica(r.nuovi, { origine: 'file', modificato: r.modificato, meta: r.meta, shas: r.noti }, { sostituisci: true });
  }
  /** I file scelti con un campo di scelta (dove non c'è il selettore di cartelle): una cartella intera o file singoli. */
  async function daElenco(elenco) {
    const nuovi = {};
    let modificato = 0, totale = 0;
    const scelti = [...elenco];
    for (const f of scelti) {
      const p = percorsoDi((f.webkitRelativePath || f.name).split('/').filter(Boolean));
      if (!RE_NOME.test(p)) continue;
      if (f.size > LIMITE_FILE) throw new Error('«' + f.name + '» è troppo grande per un file del diario (più di 5 MB).');
      totale += f.size;
      if (totale > LIMITE_TOTALE) throw new Error('I file scelti sono troppi per essere un diario.');
      nuovi[p] = await f.text();
      modificato = Math.max(modificato, f.lastModified);
    }
    if (!Object.keys(nuovi).length && scelti.length === 1 && /\.(md|markdown|txt)$/i.test(scelti[0].name)) { nuovi['diario-alimentare.md'] = await scelti[0].text(); modificato = scelti[0].lastModified; }   // un solo file con un altro nome: il vecchio diario
    if (!Object.keys(nuovi).length) throw new Error('Fra i file scelti non c\'è nulla del diario: servono giornaliero.csv (con riferimento.md e i file dei giorni) oppure il vecchio diario-alimentare.md.');
    return applica(nuovi, { origine: 'file', modificato }, { sostituisci: true });
  }
  /* rilegge la cartella ricordata; `chiedi` = si può mostrare la richiesta di permesso del browser */
  async function rileggi(chiedi) {
    if (!handle) return null;
    try {
      let p = await handle.queryPermission({ mode: 'read' });
      if (p !== 'granted' && chiedi) p = await handle.requestPermission({ mode: 'read' });
      if (p !== 'granted') return null;
      return await daCartella(handle);
    } catch (e) {
      if (e && (e.name === 'NotFoundError' || e.name === 'NotAllowedError')) { if (e.name === 'NotFoundError') { handle = null; Dep.togli('cartella'); } return null; }
      throw e;
    }
  }
  function scegliConCampo() {
    return new Promise(res => {
      const c = document.createElement('input');
      c.type = 'file'; c.hidden = true; c.id = 'scegli-diario'; c.multiple = true; c.webkitdirectory = true;          // senza «accept»: su iPhone i file .md risulterebbero non selezionabili
      c.addEventListener('change', () => { const f = [...c.files]; c.remove(); res(f.length ? f : null); });
      c.addEventListener('cancel', () => { c.remove(); res(null); });
      document.body.appendChild(c);
      c.click();
    });
  }
  async function scegliCartella() {
    if (root.showDirectoryPicker) {
      try {
        const h = await root.showDirectoryPicker({ id: 'biawrite-diario', mode: 'read' });
        const prima = handle;
        handle = h;                                                                    // prima di leggere: il disegno del cockpit deve già dire «Rileggi»
        let r;
        try { r = await daCartella(h); } catch (e) { handle = prima; throw e; }
        if (!r && aperto && modello) disegna();
        try { await Dep.metti('cartella', h); } catch (e) { /* la cartella non si può ricordare: si sceglierà di nuovo */ }
        return r;
      } catch (e) {
        if (e && e.name === 'AbortError') return null;
        if (!(e && /^(TypeError|NotSupportedError|SecurityError)$/.test(e.name))) throw e;                 // un errore vero (cartella senza diario) si dice; il selettore che non funziona si aggira
      }
    }
    const f = await scegliConCampo();
    return f ? daElenco(f) : null;
  }
  async function aggiorna() {
    // nell'app per Mac la cartella la segue il sistema: la si sceglie (o la si rilegge) da lì, sempre in sola lettura
    if (root.BiaMac && root.BiaMac.diario) { root.BiaMac.diario(); return; }
    try {
      const r = await rileggi(true);
      if (r === true) { opz.avviso('Diario riletto dalla cartella.'); return; }
      if (r === false) { opz.avviso('La cartella non è cambiata dall\'ultima lettura.'); return; }
      const c = await scegliCartella();
      if (c == null) return;
      opz.avviso(c ? 'Diario caricato: ' + modello.giorni.length + ' giorni.' : 'La cartella è uguale a quella già caricata.');
    } catch (e) { opz.avviso(e.message || 'La cartella non si può leggere.', 8000); }
  }
  /** Il testo di un file noto ma non ancora scaricato (il dettaglio di un giorno, un documento): da GitHub, quando serve. */
  async function carica(percorso) {
    if (st.file[percorso] != null || !st.shas[percorso] || !opz.scarica || inCaricamento.has(percorso) || nonScaricati.has(percorso)) return;
    inCaricamento.add(percorso);
    try {
      const testo = await opz.scarica(percorso, st.shas[percorso]);
      if (testo != null) {
        st.file[percorso] = String(testo).replace(/^﻿/, '');
        await Dep.metti('stato', st);
        calcola();
      } else nonScaricati.add(percorso);
    } catch (e) { nonScaricati.add(percorso); }                 // senza rete o senza permesso: ci si riprova alla prossima apertura
    finally { inCaricamento.delete(percorso); }
    if (aperto) dopoCarico(percorso);
  }

  /* ------------------------------------------------------------ testo libero del diario → HTML sicuro */
  const RE_SEP = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
  const celle = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
  const riga = t => Core.sanifica(Core.mdToHtml(t)).innerHTML.replace(/^<p>|<\/p>$/g, '');
  function mdHtml(md) {
    const righe = String(md || '').split('\n');
    let o = '', buf = [];
    const scarica = () => { if (buf.some(l => l.trim())) o += Core.sanifica(Core.mdToHtml(buf.join('\n'))).innerHTML; buf = []; };
    for (let i = 0; i < righe.length; i++) {
      if (righe[i].includes('|') && i + 1 < righe.length && RE_SEP.test(righe[i + 1]) && righe[i + 1].includes('-')) {
        scarica();
        const testa = celle(righe[i]);
        let k = i + 2, corpo = '';
        while (k < righe.length && righe[k].includes('|') && righe[k].trim()) { corpo += '<tr>' + celle(righe[k]).map(c => '<td>' + riga(c) + '</td>').join('') + '</tr>'; k++; }
        o += '<div class="dz-scorri"><table class="dz-tab"><thead><tr>' + testa.map(c => '<th>' + riga(c) + '</th>').join('') + '</tr></thead><tbody>' + corpo + '</tbody></table></div>';
        i = k - 1;
      } else buf.push(righe[i]);
    }
    scarica();
    return o;
  }

  /* ------------------------------------------------------------ giudizio di un giorno rispetto alle soglie */
  function giudizio(g) {
    const tdee = g.tdee || modello.rif.tdee;              // il dispendio valido quel giorno
    if (g.stato === 'sospeso') return { k: 'sospeso', t: 'registrazione sospesa' };   // fuori da medie e conteggi: non è un giorno senza dati
    if (g.kcal == null) return { k: 'vuoto', t: 'senza calorie' };
    if (g.stato === 'in_corso') return g.soglia && g.kcal > g.soglia ? { k: 'oltre', t: 'in corso, già oltre la soglia' } : { k: 'corso', t: 'in corso' };
    if (tdee && g.kcal > tdee) return { k: 'surplus', t: 'oltre il dispendio' };
    if (g.soglia && g.kcal > g.soglia) return { k: 'oltre', t: 'oltre la soglia' };
    return { k: 'ok', t: 'entro la soglia' };
  }
  const SEGNO = { ok: '●', corso: '○', oltre: '▲', surplus: '▲', vuoto: '·', sospeso: '–' };
  /** la lettura a voce di un giorno (bersagli del grafico e celle del calendario) */
  const parlato = g => (g.stato === 'sospeso' ? 'registrazione sospesa' : g.kcal == null ? 'nessun dato' : n0(g.kcal) + ' kcal, ' + giudizio(g).t);

  /* ------------------------------------------------------------ le date consultabili */
  // quelle con una riga nel CSV e quelle che hanno soltanto il file del giorno in giorni/
  const date = () => [...new Set(modello.giorni.map(g => g.data).concat(modello.dettagli.map(x => x.data)))].sort();
  const percorsoGiorno = d => 'giorni/' + d + '.md';
  const haDettaglio = d => modello.dettagli.some(x => x.data === d);
  const CONDIZ = { digiuno: 'a digiuno', dopo_colazione: 'dopo colazione', non_standard: 'dichiarato, non standard' };
  const etichettaPeso = m => (m.fonte === 'dichiarato' ? CONDIZ.non_standard : m.condizioni ? (CONDIZ[m.condizioni] || m.condizioni) : '');
  const NOMI_PASTI = [['colazione', 'Colazione'], ['pranzo', 'Pranzo'], ['spuntini', 'Spuntini'], ['cena', 'Cena']];

  /* ------------------------------------------------------------ grafico delle calorie */
  function graficoKcal(W) {
    const gg = modello.giorni, r = modello.rif;
    const ultimo = gg[gg.length - 1].data, primo = gg[0].data;
    const da = intervallo ? (tra(primo, ultimo) + 1 > intervallo ? piu(ultimo, -(intervallo - 1)) : primo) : primo;
    const n = Math.max(tra(da, ultimo) + 1, 14);              // con pochi giorni restano le caselle di quelli a venire
    const stretto = W < 520;
    const L = 40, R = stretto ? 62 : 98, T = 16, B = 38, H = stretto ? 230 : 270;
    const slot = Math.max(3, Math.min(44, (W - L - R) / n));
    const bw = Math.max(2, Math.min(24, slot - 2));
    const per = new Map(gg.map(g => [g.data, g]));
    const vis = gg.filter(g => g.data >= da && g.kcal != null);
    const dispendi = Array.from({ length: n }, (_, i) => D.tdeeAl(r, piu(da, i)));   // ricalcolato a ogni pesata
    const tetto = Math.max(...dispendi.map(v => v || 0), ...vis.map(g => g.soglia || 0), ...vis.map(g => g.kcal), 500) * 1.08;
    const passo = tetto > 1600 ? 500 : 250;
    const yMax = Math.ceil(tetto / passo) * passo;
    const y = v => T + (H - T - B) * (1 - v / yMax);
    const x = i => L + slot * i + slot / 2;
    const destra = L + slot * n;
    let s = '<svg class="dz-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Calorie assunte giorno per giorno, con la soglia e il dispendio stimato">';
    for (let v = 0; v <= yMax; v += passo) s += '<line class="gr" x1="' + L + '" x2="' + destra + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="as" x="' + (L - 7) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + n0(v) + '</text>';
    // colonna del giorno scelto
    if (sel >= da && sel <= ultimo) { const i = tra(da, sel); s += '<rect class="scelta" x="' + (x(i) - slot / 2) + '" y="' + T + '" width="' + slot + '" height="' + (H - T - B) + '" rx="3"/>'; }
    // soglia e dispendio: possono cambiare nel tempo, linee a gradini
    let soglia = r.target || null, pts = '';
    for (let i = 0; i < n; i++) {
      const g = per.get(piu(da, i));
      if (g && g.soglia) soglia = g.soglia;
      if (soglia) pts += (pts ? ' L' : 'M') + (x(i) - slot / 2) + ' ' + y(soglia) + ' L' + (x(i) + slot / 2) + ' ' + y(soglia);
    }
    const etich = [];
    if (pts) { s += '<path class="rif soglia" d="' + pts + '"/>'; etich.push({ y: y(soglia), t: stretto ? 'soglia' : 'soglia ' + n0(soglia) }); }
    let tdee = null, ptsT = '';
    dispendi.forEach((v, i) => { if (v) { tdee = v; ptsT += (ptsT ? ' L' : 'M') + (x(i) - slot / 2) + ' ' + y(v) + ' L' + (x(i) + slot / 2) + ' ' + y(v); } });
    if (ptsT) { s += '<path class="rif tdee" d="' + ptsT + '"/>'; etich.push({ y: y(tdee), t: stretto ? 'dispendio' : 'dispendio ' + n0(tdee) }); }
    etich.sort((a, b) => a.y - b.y);
    if (etich.length === 2 && etich[1].y - etich[0].y < 14) etich[1].y = etich[0].y + 14;
    for (const e of etich) s += '<text class="et" x="' + (destra + 7) + '" y="' + (e.y + 4) + '">' + esc(e.t) + '</text>';
    // barre
    for (let i = 0; i < n; i++) {
      const d = piu(da, i), g = per.get(d);
      if (g && g.stato === 'sospeso') {
        s += '<rect class="sosp" x="' + (x(i) - bw / 2) + '" y="' + (y(0) - 16) + '" width="' + bw + '" height="14" rx="2"/>';
      } else if (g && g.kcal != null) {
        const q = giudizio(g), h = Math.max(1, y(0) - y(g.kcal)), rr = Math.min(4, bw / 2, h);
        const x0 = x(i) - bw / 2, y0 = y(g.kcal);
        s += '<path class="ba ' + q.k + '" d="M' + x0 + ' ' + y(0) + ' V' + (y0 + rr) + ' Q' + x0 + ' ' + y0 + ' ' + (x0 + rr) + ' ' + y0 + ' H' + (x0 + bw - rr) + ' Q' + (x0 + bw) + ' ' + y0 + ' ' + (x0 + bw) + ' ' + (y0 + rr) + ' V' + y(0) + ' Z"/>';
        if ((q.k === 'oltre' || q.k === 'surplus') && bw >= 6) s += '<path class="segno ' + q.k + '" d="M' + x(i) + ' ' + (y0 - 11) + ' l4.5 7 h-9 Z"/>';
        if (d === sel && slot >= 26) s += '<text class="va" x="' + x(i) + '" y="' + (y0 - (q.k === 'oltre' || q.k === 'surplus' ? 16 : 6)) + '" text-anchor="middle">' + n0(g.kcal) + '</text>';
      }
    }
    // media mobile su 7 giorni (solo giorni chiusi), da quando c'è abbastanza storia
    const chiusi = gg.filter(g => g.stato === 'chiuso' && g.kcal != null);
    let conMedia = false;
    if (chiusi.length >= 5) {
      let p = '';
      for (let i = 0; i < n; i++) {
        const d = piu(da, i), g = per.get(d);
        if (!g || g.stato !== 'chiuso' || g.kcal == null) continue;
        const fin = chiusi.filter(c => c.data <= d && c.data > piu(d, -7));
        if (fin.length < 3) continue;
        p += (p ? ' L' : 'M') + x(i) + ' ' + y(fin.reduce((t, c) => t + c.kcal, 0) / fin.length);
      }
      if (p.includes('L')) { s += '<path class="mm-anello" d="' + p + '"/><path class="mm" d="' + p + '"/>'; conMedia = true; }
    }
    // asse dei giorni
    const ogni = slot >= 20 ? 1 : slot >= 10 ? 2 : slot >= 5 ? 7 : 14;
    s += '<line class="base" x1="' + L + '" x2="' + destra + '" y1="' + y(0) + '" y2="' + y(0) + '"/>';
    let fineMese = -1;
    for (let i = 0; i < n; i++) {
      const d = piu(da, i), g = +d.slice(8);
      const mostra = ogni === 1 || (ogni === 2 ? i % 2 === (n - 1) % 2 : giorno(d).getUTCDay() === 1 && (ogni === 7 || g <= 14));
      if (mostra) s += '<text class="as' + (d === sel ? ' forte' : '') + '" x="' + x(i) + '" y="' + (H - B + 15) + '" text-anchor="middle">' + g + '</text>';
      if (i === 0 || g === 1) {
        const xm = Math.max(L, x(i) - slot / 2 + 1), t = fData(d, { month: stretto ? 'short' : 'long' }).replace('.', '') + (i === 0 || d.slice(5, 7) === '01' ? ' ' + d.slice(0, 4) : '');
        if (xm > fineMese) { s += '<text class="as mese" x="' + xm + '" y="' + (H - 6) + '">' + esc(t) + '</text>'; fineMese = xm + t.length * 6.4 + 10; }
      }
    }
    // bersagli: tutta la colonna, anche per la tastiera
    for (let i = 0; i < n; i++) {
      const d = piu(da, i), g = per.get(d);
      if (!g) continue;
      s += '<rect class="tocco" data-giorno="' + d + '" x="' + (x(i) - slot / 2) + '" y="' + T + '" width="' + slot + '" height="' + (H - T - B + 18) + '" tabindex="0" role="button" aria-label="' +
        escA(media(d) + ': ' + parlato(g)) + '"/>';
    }
    return { svg: s + '</svg>', conMedia, da, n };
  }

  /* ------------------------------------------------------------ grafico del peso */
  function graficoPeso(W) {
    const r = modello.rif, tutte = modello.misure.filter(m => m.peso != null || m.tendenza != null);
    if (!tutte.length) return '';
    const inizio = r.data && tutte.some(m => m.data >= r.data) ? r.data : tutte[0].data;
    const pts = tutte.filter(m => m.data >= inizio);
    const tend = pts.filter(m => m.tendenza != null);
    const fineDati = pts[pts.length - 1].data;
    // L'orizzonte segue i dati: le pesate occupano circa i due terzi della larghezza (con un minimo di tre settimane, perché
    // si veda anche il piano). Prima era sempre di otto settimane e le prime pesate si ammassavano a sinistra.
    const durata = Math.max(1, tra(inizio, fineDati));
    const fine = [piu(inizio, Math.max(21, Math.ceil(durata / 0.62))), piu(fineDati, 10), oggi()].sort().pop();
    const giorni = Math.max(1, tra(inizio, fine));
    const piano = d => (r.ritmo && r.peso != null ? Math.max(r.pesoObiettivo || 0, r.peso - r.ritmo * tra(inizio, d) / 7) : null);
    const valori = [];
    for (const m of pts) { if (m.peso != null) valori.push(m.peso); if (m.tendenza != null) valori.push(m.tendenza); }
    if (piano(fine) != null) valori.push(piano(fine), r.peso);
    let lo = Math.floor(Math.min(...valori) - 1), hi = Math.ceil(Math.max(...valori) + 1);
    if (hi - lo < 4) { lo -= 1; hi += 1; }
    const L = 40, R = 62, T = 14, B = 26, H = 180, X0 = L + 12;                  // X0: la prima pesata non tocca i numeri dell'asse
    const x = d => X0 + (W - X0 - R) * tra(inizio, d) / giorni;
    // distanza minima tra due pesate vicine: i segni si rimpiccioliscono, fino a un minimo, invece di sovrapporsi
    let vicina = 28;
    for (let i = 1; i < pts.length; i++) vicina = Math.min(vicina, x(pts[i].data) - x(pts[i - 1].data));
    const rt = Math.max(2.5, Math.min(5, vicina / 2.3)), rm = Math.max(2, rt - 0.5), rd = Math.min(6.5, rt + 1.5);
    const y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    const passo = hi - lo > 12 ? 5 : hi - lo > 6 ? 2 : 1;
    let s = '<svg class="dz-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Peso nel tempo: tendenza a digiuno, valori misurati o dichiarati e linea del piano">';
    for (let v = Math.ceil(lo / passo) * passo; v <= hi; v += passo) s += '<line class="gr" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="as" x="' + (L - 7) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>';
    if (piano(fine) != null) {
      s += '<line class="piano" x1="' + x(inizio) + '" y1="' + y(r.peso) + '" x2="' + x(fine) + '" y2="' + y(piano(fine)) + '"/>';
      s += '<text class="et" x="' + (W - R + 7) + '" y="' + (y(piano(fine)) + 4) + '">piano</text>';
    }
    if (tend.length > 1) s += '<path class="pe" d="' + tend.map((m, i) => (i ? 'L' : 'M') + x(m.data) + ' ' + y(m.tendenza)).join(' ') + '"/>';
    // il valore misurato, quando non coincide con la tendenza: cerchio vuoto (altre condizioni) o rombo (dichiarato)
    const diverso = m => m.peso != null && m.tendenza !== m.peso;
    for (const m of pts) {
      if (m.tendenza != null && diverso(m)) s += '<line class="scarto" x1="' + x(m.data) + '" x2="' + x(m.data) + '" y1="' + y(m.tendenza) + '" y2="' + y(m.peso) + '"/>';
      if (diverso(m)) {
        const cx = x(m.data), cy = y(m.peso);
        s += m.fonte === 'dichiarato'
          ? '<path class="pu dich" d="M' + cx + ' ' + (cy - rd) + ' l' + rd + ' ' + rd + ' l-' + rd + ' ' + rd + ' l-' + rd + ' -' + rd + ' Z"/>'
          : '<circle class="pu mis" cx="' + cx + '" cy="' + cy + '" r="' + rm + '"/>';
      }
    }
    for (const m of tend) s += '<circle class="pu" cx="' + x(m.data) + '" cy="' + y(m.tendenza) + '" r="' + rt + '"/>';
    const u = tend.length ? tend[tend.length - 1] : pts.filter(m => m.peso != null).pop();
    if (u) { const v = u.tendenza != null ? u.tendenza : u.peso; s += '<text class="va" x="' + Math.min(W - R - 4, x(u.data) + rt + 6) + '" y="' + (y(v) + 4) + '">' + n1(v) + ' kg</text>'; }
    // asse dei giorni: l'inizio, la fine e, in mezzo, una data ogni 1, 2, 4… settimane (la più fitta che lasci almeno 50 px)
    const tacca = (d, ancora) => '<line class="base" x1="' + x(d) + '" x2="' + x(d) + '" y1="' + (H - B) + '" y2="' + (H - B + 4) + '"/><text class="as" x="' + x(d) + '" y="' + (H - 6) + '" text-anchor="' + ancora + '">' + esc(corta(d)) + '</text>';
    const settimane = [1, 2, 4, 8, 16].find(k => (W - X0 - R) * 7 * k / giorni >= 50) || 32;
    s += tacca(inizio, 'middle');
    for (let k = 7 * settimane; k < giorni; k += 7 * settimane) { const d = piu(inizio, k); if (x(d) + 44 <= W - R) s += tacca(d, 'middle'); }
    s += tacca(fine, 'middle');
    // bersagli: una fascia verticale per pesata, mai più larga della distanza dalla vicina (così non si coprono)
    const lar = Math.max(6, vicina);
    for (const m of pts) {
      s += '<rect class="tocco" data-peso="' + m.data + '" x="' + (x(m.data) - lar / 2) + '" y="' + T + '" width="' + lar + '" height="' + (H - T - B) + '" tabindex="0" role="img" aria-label="' + escA(media(m.data) + ': ' + descrizionePeso(m)) + '"/>';
    }
    return s + '</svg>';
  }
  /** «90,2 kg dopo colazione; a digiuno 89,7 kg (stima)» */
  function descrizionePeso(m) {
    const v = [];
    if (m.peso != null) v.push(n1(m.peso) + ' kg' + (etichettaPeso(m) ? ' ' + etichettaPeso(m) : ''));
    if (m.tendenza != null && m.tendenza !== m.peso) v.push('a digiuno ' + n1(m.tendenza) + ' kg' + (m.stimaDigiuno != null ? ' (stima)' : ''));
    return v.join('; ');
  }

  /* ------------------------------------------------------------ lo strumento: calorie del giorno */
  function strumento(g) {
    const r = modello.rif, soglia = g.soglia || r.target || 0, dg = g.tdee || r.tdee, tdee = dg && dg > soglia ? dg : null;
    const kcal = g.kcal || 0;
    const max = Math.ceil(Math.max(soglia * 1.45, (tdee || 0) * 1.12, kcal * 1.06, 500) / 100) * 100;
    const cx = 165, cy = 132, R = 104, sp = 13;
    const ang = v => Math.PI * (1 - Math.min(1, Math.max(0, v / max)));          // 180° → 0°
    const P = (v, rr) => [cx + rr * Math.cos(ang(v)), cy - rr * Math.sin(ang(v))];
    const arco = (a, b, cls) => { const [x1, y1] = P(a, R), [x2, y2] = P(b, R); return '<path class="arco ' + cls + '" d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' A' + R + ' ' + R + ' 0 0 1 ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '"/>'; };
    const stacco = max * 0.006;
    let s = '<svg class="dz-strumento" viewBox="0 0 330 150" role="img" aria-label="' + escA(n0(kcal) + ' kcal su una soglia di ' + n0(soglia)) + '">';
    if (soglia) s += arco(0, soglia - stacco, 'buono');
    if (soglia) s += arco(soglia + stacco, (tdee || max) - (tdee ? stacco : 0), 'avviso');
    if (tdee) s += arco(tdee + stacco, max, 'critico');
    if (!soglia) s += arco(0, max, 'neutro');
    const passo = max > 2400 ? 1000 : 500;
    for (let v = 0; v <= max; v += passo) {
      const [a, b] = P(v, R - sp / 2 - 3), [c, d] = P(v, R - sp / 2 - 9), [e, f] = P(v, R - sp / 2 - 20);
      s += '<line class="tacca" x1="' + a.toFixed(1) + '" y1="' + b.toFixed(1) + '" x2="' + c.toFixed(1) + '" y2="' + d.toFixed(1) + '"/>';
      s += '<text class="as" x="' + e.toFixed(1) + '" y="' + (f + 4).toFixed(1) + '" text-anchor="middle">' + (v >= 1000 ? (v / 1000).toLocaleString('it-IT') + 'k' : v) + '</text>';
    }
    for (const [v, t] of [[soglia, 'soglia'], [tdee, 'dispendio']]) {
      if (!v) continue;
      const [a, b] = P(v, R + sp / 2 + 2), [c, d] = P(v, R + sp / 2 + 8);
      const destra = Math.cos(ang(v)) > 0.15, sinistra = Math.cos(ang(v)) < -0.15;
      s += '<line class="tacca" x1="' + a.toFixed(1) + '" y1="' + b.toFixed(1) + '" x2="' + c.toFixed(1) + '" y2="' + d.toFixed(1) + '"/>';
      s += '<text class="et" x="' + (c + (destra ? 3 : sinistra ? -3 : 0)).toFixed(1) + '" y="' + (d - (destra || sinistra ? -3 : 4)).toFixed(1) + '" text-anchor="' + (destra ? 'start' : sinistra ? 'end' : 'middle') + '">' + t + '</text>';
    }
    const [nx, ny] = P(kcal, R - sp / 2 - 4), [bx, by] = P(kcal, -14);
    s += '<line class="ago-ombra" x1="' + bx.toFixed(1) + '" y1="' + (by + 1.5).toFixed(1) + '" x2="' + nx.toFixed(1) + '" y2="' + (ny + 1.5).toFixed(1) + '"/>';
    s += '<line class="ago" x1="' + bx.toFixed(1) + '" y1="' + by.toFixed(1) + '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '"/><circle class="perno" cx="' + cx + '" cy="' + cy + '" r="6.5"/>';
    return s + '</svg>';
  }

  /* ------------------------------------------------------------ pezzi */
  const tessera = (etichetta, valore, unita, nota, stato) => '<div class="dz-tessera"' + (stato ? ' data-stato="' + stato + '"' : '') + '><span class="e">' + esc(etichetta) + '</span><span class="v">' + valore + (unita ? ' <small>' + esc(unita) + '</small>' : '') + '</span>' + (nota ? '<span class="n">' + nota + '</span>' : '') + '</div>';

  /* misuratore: valore rispetto a un intervallo desiderato [min, max] */
  function misuratore(nome, v, int, unita, inCorso) {
    if (v == null) return '';
    const [lo, hi] = int || [null, null];
    const max = Math.max((hi || lo || v) * 1.25, v * 1.05);
    const esito = lo == null ? '' : v < lo ? 'sotto' : hi != null && v > hi ? 'sopra' : 'ok';
    const stato = inCorso && esito === 'sotto' ? 'corso' : esito;          // a giornata aperta, «mancano» non è un difetto
    const dice = lo == null ? '' : esito === 'ok' ? '✓ nell\'intervallo ' + lo + '–' + hi + ' ' + unita : esito === 'sotto' ? (inCorso ? '' : '▼ ') + 'mancano ' + n1(lo - v) + ' ' + unita + ' al minimo di ' + lo : '▲ ' + n1(v - hi) + ' ' + unita + ' oltre ' + hi;
    return '<div class="dz-mis" data-stato="' + stato + '"><div class="r"><span class="e">' + esc(nome) + '</span><span class="v">' + n1(v) + ' ' + unita + '</span></div>' +
      '<div class="pista" aria-hidden="true">' + (lo != null ? '<i class="zona" style="left:' + (lo / max * 100).toFixed(1) + '%;width:' + (((hi || max) - lo) / max * 100).toFixed(1) + '%"></i>' : '') +
      '<i class="pieno" style="width:' + Math.min(100, v / max * 100).toFixed(1) + '%"></i></div>' + (dice ? '<div class="n">' + esc(dice) + '</div>' : '') + '</div>';
  }

  /* barra a segmenti: da dove viene l'energia (proteine e carboidrati 4 kcal/g, grassi 9 kcal/g) */
  function quote(mac) {
    if (mac.p == null || mac.c == null || mac.g == null) return '';
    const v = [['p', 'Proteine', mac.p * 4], ['c', 'Carboidrati', mac.c * 4], ['g', 'Grassi', mac.g * 9]];
    const t = v.reduce((s, x) => s + x[2], 0);
    if (!t) return '';
    return '<div class="dz-quote"><div class="seg" role="img" aria-label="' + escA(v.map(x => x[1] + ' ' + Math.round(x[2] / t * 100) + '%').join(', ')) + '">' +
      v.map(x => { const q = x[2] / t * 100; return '<i class="q-' + x[0] + '" style="flex:' + q.toFixed(2) + '" title="' + escA(x[1] + ': ' + Math.round(q) + '% dell\'energia') + '">' + (q >= 11 ? Math.round(q) + '%' : '') + '</i>'; }).join('') +
      '</div><div class="leg">' + v.map(x => '<span><i class="q-' + x[0] + '"></i>' + x[1] + ' <b>' + n1(mac[x[0]]) + ' g</b></span>').join('') + '</div></div>';
  }

  function calendario() {
    const per = new Map(modello.giorni.map(g => [g.data, g]));
    const [a, m] = mese.split('-').map(Number);
    const primo = new Date(Date.UTC(a, m - 1, 1)), ng = new Date(Date.UTC(a, m, 0)).getUTCDate();
    const vuoti = (primo.getUTCDay() + 6) % 7;
    const minM = modello.giorni[0].data.slice(0, 7), maxM = modello.giorni[modello.giorni.length - 1].data.slice(0, 7), og = oggi();
    let s = '<div class="dz-cal-testa"><button class="icona" data-a="mese" data-v="-1" aria-label="Mese precedente"' + (mese <= minM ? ' disabled' : '') + '><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<h2 id="dz-mese" aria-live="polite">' + esc(maiuscola(meseAnno(mese + '-01'))) + '</h2>' +
      '<button class="icona" data-a="mese" data-v="1" aria-label="Mese successivo"' + (mese >= maxM ? ' disabled' : '') + '><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>';
    s += '<div class="dz-cal-griglia" role="grid" aria-labelledby="dz-mese">' + ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'].map(x => '<span class="gs" role="columnheader">' + x + '</span>').join('');
    for (let i = 0; i < vuoti; i++) s += '<span></span>';
    for (let d = 1; d <= ng; d++) {
      const iso = mese + '-' + String(d).padStart(2, '0'), g = per.get(iso);
      if (g) {
        const q = giudizio(g);
        s += '<button class="gc ' + q.k + (iso === sel ? ' scelto' : '') + (iso === og ? ' oggi' : '') + '" data-giorno="' + iso + '" aria-pressed="' + (iso === sel) + '" aria-label="' + escA(media(iso) + ': ' + parlato(g)) + '"><b>' + d + '</b><i aria-hidden="true">' + SEGNO[q.k] + '</i><small>' + (g.kcal == null ? '' : n0(g.kcal)) + '</small></button>';
      } else s += '<span class="gc nessuno' + (iso === og ? ' oggi' : '') + '"><b>' + d + '</b></span>';
    }
    s += '</div><p class="dz-cal-leg"><span><i class="ok">●</i> entro la soglia</span><span><i class="oltre">▲</i> oltre</span><span><i class="corso">○</i> in corso</span>' + (modello.giorni.some(x => x.stato === 'sospeso') ? '<span><i class="sospeso">–</i> sospesa</span>' : '') + '</p>';
    return s;
  }

  /** I pasti del CSV: quattro righe con le kcal. 0 = pasto non consumato; vuoto = nel giorno in corso, non ancora registrato. */
  function pastiCsv(g, inCorso) {
    const v = NOMI_PASTI.map(x => [x[1], g.pasti[x[0]]]);
    if (v.every(x => x[1] == null)) return '';
    const max = Math.max(...v.map(x => x[1] || 0), 1);
    return '<h3>Pasti</h3><div class="dz-pasti-csv">' + v.map(([nome, kc]) => {
      const nota = kc == null ? (inCorso ? 'non ancora registrato' : g.stato === 'sospeso' ? 'non registrato' : 'nessun dato') : kc === 0 ? 'non consumato' : '';
      return '<div class="dz-pcsv' + (kc == null ? ' manca' : kc === 0 ? ' zero' : '') + '"><span class="e">' + esc(nome) + '</span><span class="quota" aria-hidden="true"><i style="width:' + (kc ? Math.max(2, kc / max * 100).toFixed(1) : 0) + '%"></i></span>' +
        '<b class="k">' + (kc == null ? '—' : n0(kc)) + ' <small>kcal</small></b>' + (nota ? '<span class="n">' + nota + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  /** I pasti del vecchio file: ogni pasto con le sue righe. */
  function pastiMd(g) {
    const tot = g.pasti.reduce((t, p) => t + (p.kcal || 0), 0) || 1;
    let stime = false;
    return '<h3>Pasti</h3><div class="dz-pasti">' + g.pasti.map(p => {
      const m = p.macro, mm = [['P', m.p], ['C', m.c], ['G', m.g], ['fibra', m.f]].filter(x => x[1] != null);
      return '<article class="dz-pasto"><header><h4>' + esc(p.nome) + '</h4>' + (p.ora ? '<time>' + esc(p.ora) + '</time>' : '') +
        '<span class="quota" aria-hidden="true"><i style="width:' + Math.max(2, p.kcal / tot * 100).toFixed(1) + '%"></i></span><b class="k">' + n0(p.kcal) + ' <small>kcal</small></b></header>' +
        '<table><tbody>' + p.righe.map(x => { if (x.stima) stime = true; return '<tr><td>' + esc(x.nome) + (x.stima ? '<sup title="quantità o valore stimato">*</sup>' : '') + '</td><td class="q">' + esc(x.quantita) + '</td><td class="k">' + n0(x.kcal) + '</td></tr>'; }).join('') + '</tbody></table>' +
        (mm.length ? '<p class="mac">' + mm.map(x => '<span>' + x[0] + ' <b>' + n1(x[1]) + ' g</b></span>').join('') + '</p>' : '') +
        (p.note ? '<details class="dz-nota"><summary>Annotazioni</summary><div class="dz-prosa">' + mdHtml(p.note) + '</div></details>' : '') + '</article>';
    }).join('') + '</div>' + (stime ? '<p class="dz-piccolo">* quantità o valore stimato, non pesato né letto in etichetta.</p>' : '');
  }
  /** Il file giorni/AAAA-MM-GG.md del giorno scelto: si scarica da GitHub quando serve. */
  function dettaglioMd(d) {
    if (!haDettaglio(d)) return '';
    const p = percorsoGiorno(d), md = st.file[p];
    if (md != null) return '<details class="dz-nota grande" open><summary>Il giorno nel dettaglio</summary><div class="dz-prosa" data-md="' + escA(p) + '">' + mdHtml(md) + '</div></details>';
    if (st.shas[p] && opz.scarica && !nonScaricati.has(p)) { carica(p); return '<p class="dz-piccolo" data-md="' + escA(p) + '">Scarico il dettaglio del giorno da GitHub…</p>'; }
    if (nonScaricati.has(p)) return '<p class="dz-piccolo" data-md="' + escA(p) + '">Non riesco a scaricare il dettaglio di questo giorno: serve il collegamento a GitHub.</p>';
    return '<p class="dz-piccolo" data-md="' + escA(p) + '">Il dettaglio di questo giorno non è ancora su questo dispositivo: si legge scegliendo di nuovo la cartella del diario.</p>';
  }

  function dettaglio() {
    const r = modello.rif, tutte = date(), i = tutte.indexOf(sel);
    if (i < 0) return '';
    const g = modello.giorni.find(x => x.data === sel) || null;
    const prima = tutte[i - 1], dopo = tutte[i + 1];
    const inCorso = !!g && g.stato === 'in_corso', sosp = !!g && g.stato === 'sospeso';
    let s = '<div class="dz-g-testa"><button class="icona" data-giorno="' + (prima || '') + '" aria-label="Giorno precedente"' + (prima ? '' : ' disabled') + '><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<h2 tabindex="-1">' + esc(maiuscola(lunga(sel))) + '</h2>' +
      '<button class="icona" data-giorno="' + (dopo || '') + '" aria-label="Giorno successivo"' + (dopo ? '' : ' disabled') + '><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>' +
      '<span class="dz-timbro ' + (!g || inCorso || sosp ? 'corso' : 'chiusa') + '">' + (!g ? 'solo il dettaglio' : inCorso ? 'in corso' : sosp ? 'registrazione sospesa' : 'giornata chiusa') + '</span></div>';
    if (g) {
      const q = giudizio(g), soglia = g.soglia || r.target;
      const diff = soglia != null && g.kcal != null ? soglia - g.kcal : null;
      s += sosp ? '<div class="dz-sospeso"><p class="dz-esito sospeso"><i aria-hidden="true">–</i> Registrazione sospesa</p><p class="dz-piccolo">Le kcal e i macronutrienti di questo giorno non sono stati registrati: la giornata non entra in medie, conteggi e deficit. Le pesate e le misure del giorno valgono comunque.</p></div>' : '<div class="dz-g-alto"><div class="dz-quadrante">' + strumento(g) +
        '<p class="dz-lettura"><b>' + n0(g.kcal) + '</b> kcal</p>' +
        '<p class="dz-esito ' + q.k + '"><i aria-hidden="true">' + SEGNO[q.k] + '</i> ' + (diff == null ? esc(q.t) : diff >= 0 ? (inCorso ? 'restano ' : 'margine di ') + '<b>' + n0(diff) + '</b> kcal sulla soglia di ' + n0(soglia) : '<b>' + n0(-diff) + '</b> kcal oltre la soglia di ' + n0(soglia)) + '</p></div>' +
        '<div class="dz-g-macro">' + misuratore('Proteine', g.macro.p, r.proteine, 'g', inCorso) + misuratore('Fibra', g.macro.f, r.fibra || [25, 30], 'g', inCorso) + quote(g.macro) +
        (g.macro.parziale ? '<p class="dz-piccolo">Macronutrienti sommati dai pasti che li riportano.</p>' : '') + '</div></div>';
      const fatti = [];
      if (g.deficit != null) fatti.push(['Bilancio stimato', (g.deficit >= 0 ? '−' : '+') + n0(Math.abs(g.deficit)) + ' kcal', (g.deficit >= 0 ? 'deficit' : 'surplus') + ' sul dispendio di ' + n0(g.tdee || r.tdee)]);
      else if (inCorso) fatti.push(['Bilancio', 'a giornata chiusa', 'la giornata in corso non conta nel deficit']);
      if (g.passi != null) fatti.push(['Passi', n0(g.passi), '']);
      if (g.acqua != null) fatti.push(['Acqua dichiarata', '≥ ' + n1(g.acqua / 1000) + ' l', r.idratazione ? 'obiettivo ' + n1(r.idratazione) + ' l' : '']);
      if (g.peso != null) fatti.push(['Peso misurato', n1(g.peso) + ' kg', g.pesoCondizioni ? CONDIZ[g.pesoCondizioni] || g.pesoCondizioni : '']);
      if (g.pesoDigiuno != null) fatti.push(['Peso a digiuno', n1(g.pesoDigiuno) + ' kg', 'stima']);
      if (g.vita != null) fatti.push(['Vita', n1(g.vita) + ' cm', '']);
      if (g.collo != null) fatti.push(['Collo', n1(g.collo) + ' cm', '']);
      if (fatti.length) s += '<dl class="dz-fatti">' + fatti.map(f => '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + (f[2] ? ' <small>' + esc(f[2]) + '</small>' : '') + '</dd></div>').join('') + '</dl>';
      if (Array.isArray(g.pasti)) { if (g.pasti.length) s += pastiMd(g); }
      else if (g.pasti) s += pastiCsv(g, inCorso);
      if (g.note) s += '<details class="dz-nota grande" open><summary>Note del giorno</summary><div class="dz-prosa">' + mdHtml(g.note) + '</div></details>';
    }
    return s + dettaglioMd(sel);
  }

  /** La giornata in corso: un progressivo a parte, che non entra in medie, conteggi e deficit. */
  function progressivo(ic) {
    const r = modello.rif, soglia = ic.soglia || r.target;
    const reg = ic.pasti && !Array.isArray(ic.pasti) ? NOMI_PASTI.filter(x => ic.pasti[x[0]] != null).map(x => x[1].toLowerCase()) : [];
    const resto = soglia != null && ic.kcal != null ? soglia - ic.kcal : null;
    const max = Math.max(soglia || 0, ic.kcal || 0, 1) * 1.05;
    return '<div class="dz-progressivo"><div class="r"><span class="e">Giornata in corso, ' + esc(media(ic.data)) + '</span><span class="v">' + n0(ic.kcal) + ' <small>kcal finora</small></span></div>' +
      '<div class="pista" role="img" aria-label="' + escA(n0(ic.kcal) + ' kcal' + (soglia ? ' su una soglia di ' + n0(soglia) : '')) + '"><i class="pieno" style="width:' + Math.min(100, (ic.kcal || 0) / max * 100).toFixed(1) + '%"></i>' +
      (soglia ? '<i class="segno-soglia" style="left:' + (soglia / max * 100).toFixed(1) + '%"></i>' : '') + '</div>' +
      '<p class="n">' + (resto == null ? '' : resto >= 0 ? 'restano ' + n0(resto) + ' kcal sulla soglia di ' + n0(soglia) : n0(-resto) + ' kcal oltre la soglia di ' + n0(soglia)) + (reg.length ? (resto == null ? '' : ' · ') + 'registrati: ' + reg.join(', ') : '') + '</p>' +
      '<p class="dz-piccolo">Non entra in medie, conteggi e deficit finché la giornata non è chiusa.</p></div>';
  }

  function sintesi() {
    const r = modello.rif, o = ind;
    const t = [];
    const corso = o.inCorso ? progressivo(o.inCorso) : '';
    if (!o.chiusi) return corso + '<p class="dz-piccolo">Gli indicatori compaiono quando almeno una giornata è chiusa: per ora il diario contiene solo la giornata in corso.</p>';
    const sotto = r.target != null ? r.target - o.mediaKcal : null;
    t.push(tessera('Media giornaliera', n0(o.mediaKcal), 'kcal', sotto == null ? '' : (sotto >= 0 ? n0(sotto) + ' sotto' : n0(-sotto) + ' sopra') + ' la soglia di ' + n0(r.target), sotto == null ? '' : sotto >= 0 ? 'ok' : 'sopra'));
    if (o.mediaDeficit != null) t.push(tessera(o.mediaDeficit >= 0 ? 'Deficit medio' : 'Surplus medio', n0(Math.abs(o.mediaDeficit)), 'kcal al giorno', o.ritmoDeficit ? 'pari a circa ' + n1(o.ritmoDeficit) + ' kg a settimana' + (r.ritmo ? ' (piano: ' + n1(r.ritmo) + ')' : '') : r.tdeeSerie && r.tdeeSerie.length > 1 ? 'sul dispendio stimato giorno per giorno' : 'sul dispendio di ' + n0(r.tdee), o.mediaDeficit >= 0 ? 'ok' : 'sopra'));
    if (o.kgTeorici != null) t.push(tessera('Deficit accumulato', n0(o.deficitCumulato), 'kcal', 'in teoria ' + (Math.abs(o.kgTeorici) < 0.95 ? n0(Math.abs(o.kgTeorici) * 1000) + ' g' : n1(Math.abs(o.kgTeorici)) + ' kg') + ' di grasso ' + (o.kgTeorici >= 0 ? 'in meno' : 'in più')));
    t.push(tessera('Giorni entro la soglia', o.sottoSoglia + ' su ' + o.chiusi, '', o.serie > 1 ? 'gli ultimi ' + o.serie + ' di fila' : o.serie === 1 ? 'l\'ultimo sì' : 'l\'ultimo no', o.sottoSoglia === o.chiusi ? 'ok' : ''));
    if (o.mediaP != null) { const p = r.proteine; t.push(tessera('Proteine medie', n1(o.mediaP), 'g al giorno', p ? (o.mediaP < p[0] ? '▼ sotto il minimo di ' + p[0] + ' g' : o.mediaP > p[1] ? '▲ oltre ' + p[1] + ' g' : '✓ nell\'intervallo ' + p[0] + '–' + p[1] + ' g') : '', p ? (o.mediaP < p[0] ? 'sotto' : 'ok') : '')); }
    if (o.mediaF != null) { const f = r.fibra || [25, 30]; t.push(tessera('Fibra media', n1(o.mediaF), 'g al giorno', o.mediaF < f[0] ? '▼ sotto i ' + f[0] + '–' + f[1] + ' g di riferimento' : '✓ nel riferimento ' + f[0] + '–' + f[1] + ' g', o.mediaF < f[0] ? 'sotto' : 'ok')); }
    if (o.mediaPassi != null) t.push(tessera('Passi', n0(o.mediaPassi), 'al giorno', 'media dei giorni con il dato'));
    let s = corso + '<div class="dz-tessere">' + t.join('') + '</div>';
    if (o.sospesi) { const sp = modello.giorni.filter(g => g.stato === 'sospeso').map(g => corta(g.data)); s += '<p class="dz-piccolo">Registrazione sospesa: ' + esc(sp.join(', ')) + '. ' + (o.sospesi === 1 ? 'Il giorno non entra' : 'I giorni non entrano') + ' in medie, conteggi e deficit; le pesate valgono.</p>'; }
    if (o.quote) s += '<div class="dz-riga-quote"><span class="e">Da dove viene l\'energia, in media</span>' + quote({ p: o.mediaP, c: o.mediaC, g: o.mediaG }) + '</div>';
    return s;
  }

  function peso() {
    const r = modello.rif, o = ind;
    if (!o.peso) return '<p class="dz-piccolo">Nel diario non c\'è ancora un peso. Il giorno della pesata basta compilare «peso_kg» (e «peso_condizioni») in giornaliero.csv.</p>';
    const u = o.peso, t = o.pesoTendenza;
    const mt = t ? modello.misure.find(x => x.data === t.data) : null;
    const variazione = o.variazione ? ' · <b>' + (o.variazione > 0 ? '+' : '−') + n1(Math.abs(o.variazione)) + ' kg</b> dall\'inizio' : '';
    let s;
    if (t) {
      s = '<div class="dz-peso-testa"><p class="dz-lettura"><b>' + n1(t.valore) + '</b> kg <small>a digiuno</small></p><p class="dz-piccolo">' + (mt && mt.stimaDigiuno != null ? 'stimato' : 'misurato') + ' ' + esc(media(t.data)) + variazione + '</p></div>';
    } else {
      s = '<div class="dz-peso-testa"><p class="dz-lettura"><b>' + n1(u.valore) + '</b> kg</p><p class="dz-piccolo">' + esc(media(u.data)) + (u.fonte === 'dichiarato' ? ', dichiarato' : '') + variazione + '</p></div>';
    }
    // il valore misurato si vede sempre, con le condizioni della pesata
    const cond = etichettaPeso(u);
    s += '<p class="dz-misurato">Ultima misura, ' + esc(media(u.data)) + ': <b>' + n1(u.valore) + ' kg</b>' + (cond ? ' <small>' + esc(cond) + '</small>' : '') + (t && (t.data !== u.data || t.valore !== u.valore) ? '<span class="dz-piccolo"> · la tendenza usa il peso a digiuno</span>' : '') + '</p>';
    if (r.pesoObiettivo != null) {
      s += '<div class="dz-mis" data-stato="percorso"><div class="pista" role="img" aria-label="' + escA('Percorso verso l\'obiettivo: ' + Math.round((o.progresso || 0) * 100) + '%') + '"><i class="pieno" style="width:' + ((o.progresso || 0) * 100).toFixed(1) + '%"></i></div>' +
        '<div class="estremi"><span>' + (o.pesoIniziale ? n1(o.pesoIniziale.peso) : '') + '</span><span>obiettivo ' + n1(r.pesoObiettivo) + ' kg</span></div></div>';
    }
    s += '<div class="dz-grafico" data-grafico="peso"></div>';
    const haMis = modello.misure.some(m => m.peso != null && m.tendenza !== m.peso && m.fonte !== 'dichiarato'), haDich = modello.misure.some(m => m.fonte === 'dichiarato' && m.peso != null);
    s += '<p class="dz-leg">' + (modello.misure.some(m => m.tendenza != null) ? '<span><i class="ch pt"></i>tendenza a digiuno</span>' : '<span><i class="ch pt"></i>peso</span>') + (haMis ? '<span><i class="ch pm"></i>misurato in altre condizioni</span>' : '') +
      (haDich ? '<span><i class="ch pd"></i>dichiarato</span>' : '') + (r.ritmo ? '<span><i class="ch pi"></i>piano (' + n1(r.ritmo) + ' kg a settimana)</span>' : '') + '</p>';
    const righe = [];
    if (o.bmi) righe.push(['BMI', n1(o.bmi) + (o.bmiObiettivo ? ' <small>→ ' + n1(o.bmiObiettivo) + ' all\'obiettivo</small>' : '')]);
    if (o.daPerdere != null) righe.push(['Da perdere', n1(o.daPerdere) + ' kg']);
    if (o.arrivoPiano && o.daPerdere > 0) righe.push(['Arrivo, al ritmo del piano', esc(maiuscola(meseAnno(o.arrivoPiano))) + ' <small>(' + n1(r.ritmo) + ' kg a settimana)</small>']);
    if (o.settimaneDeficit && o.daPerdere > 0) righe.push(['Al ritmo del deficit medio', 'circa ' + n0(o.settimaneDeficit) + ' settimane']);
    righe.push(['Vita', o.vita ? n1(o.vita.valore) + ' cm' + (o.vitaAltezza ? ' <small>vita/statura ' + o.vitaAltezza.toLocaleString('it-IT', { maximumFractionDigits: 2 }) + '</small>' : '') : '<small>da rilevare</small>']);
    righe.push(['Collo', o.collo ? n1(o.collo.valore) + ' cm' : '<small>da rilevare</small>']);
    s += '<dl class="dz-elenco">' + righe.map(x => '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>').join('') + '</dl>';
    const mis = modello.misure.slice().reverse(), contendenza = mis.some(x => x.tendenza != null);
    const conVita = mis.some(x => x.vita != null), conCollo = mis.some(x => x.collo != null);
    s += '<h3>Misure registrate</h3><div class="dz-scorri"><table class="dz-tab dz-misure"><thead><tr><th>Data</th><th>Misurato</th>' + (contendenza ? '<th>A digiuno</th>' : '') + (conVita ? '<th>Vita</th>' : '') + (conCollo ? '<th>Collo</th>' : '') + '</tr></thead><tbody>' +
      mis.slice(0, 8).map(x => '<tr><td>' + esc(corta(x.data) + ' ' + x.data.slice(0, 4)) + '</td><td class="k">' + (x.peso == null ? '—' : n1(x.peso) + ' kg' + (etichettaPeso(x) ? ' <small>' + esc(etichettaPeso(x)) + '</small>' : '')) + '</td>' +
        (contendenza ? '<td class="k">' + (x.tendenza == null ? '—' : n1(x.tendenza) + ' kg' + (x.stimaDigiuno != null ? ' <small>stima</small>' : '')) + '</td>' : '') +
        (conVita ? '<td class="k">' + (x.vita == null ? '—' : n1(x.vita) + ' cm') + '</td>' : '') + (conCollo ? '<td class="k">' + (x.collo == null ? '—' : n1(x.collo) + ' cm') + '</td>' : '') + '</tr>').join('') +
      '</tbody></table></div>' + (mis.length > 8 ? '<p class="dz-piccolo">Le ultime 8 di ' + mis.length + '.</p>' : '');
    return s;
  }

  function tabella() {
    return '<div class="dz-scorri"><table class="dz-tab"><thead><tr><th>Giorno</th><th>Stato</th><th>kcal</th><th>Soglia</th><th>Proteine</th><th>Carboidrati</th><th>Grassi</th><th>Fibra</th><th>Bilancio</th><th>Dettaglio</th></tr></thead><tbody>' +
      modello.giorni.slice().reverse().map(g => '<tr><td><button class="filo" data-giorno="' + g.data + '">' + esc(corta(g.data) + ' ' + g.data.slice(0, 4)) + '</button></td><td>' + esc(giudizio(g).t) + '</td><td class="k">' + n0(g.kcal) + '</td><td class="k">' + n0(g.soglia) + '</td>' +
        ['p', 'c', 'g', 'f'].map(k => '<td class="k">' + (g.macro[k] == null ? '—' : n1(g.macro[k]) + ' g') + '</td>').join('') + '<td class="k">' + (g.deficit == null ? '—' : (g.deficit >= 0 ? '−' : '+') + n0(Math.abs(g.deficit))) + '</td>' +
        '<td>' + (haDettaglio(g.data) ? '<span aria-label="c\'è il file del giorno">✓</span>' : '') + '</td></tr>').join('') + '</tbody></table></div>';
  }

  function fonte() {
    const g = modello.giorni, sosp = g.filter(x => x.stato === 'sospeso').length, reg = g.length - sosp, u = g.slice().reverse().find(x => x.stato !== 'sospeso') || g[g.length - 1];
    const q = st.modificato ? 'cartella del ' + new Date(st.modificato).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '') : st.origine === 'remoto' ? 'ricevuto da GitHub' : '';
    return reg + (reg === 1 ? ' giorno registrato' : ' giorni registrati') + (sosp ? ' (' + sosp + (sosp === 1 ? ' sospeso' : ' sospesi') + ')' : '') + ', l\'ultimo ' + media(u.data) + (q ? ' · ' + q : '') + (modello.origine === 'md' ? ' · dal vecchio file diario-alimentare.md' : '');
  }

  /** I documenti della cartella (riferimento, settimane, prodotti) e l'elenco dei file dei giorni. Il testo si compone all'apertura. */
  function documenti() {
    const dd = modello.documenti || [], gm = modello.dettagli || [];
    if (!dd.length && !gm.length) return '';
    return '<section class="dz-foglio dz-doc" aria-labelledby="dz-t4"><h2 id="dz-t4">Documenti del diario</h2>' +
      dd.map(x => '<details class="dz-nota grande" data-doc="' + escA(x.percorso) + '"><summary>' + esc(x.titolo) + ' <small>' + esc(x.percorso) + '</small></summary><div class="dz-prosa"></div></details>').join('') +
      (gm.length ? '<details class="dz-nota"><summary>Giorni con il dettaglio <small>' + gm.length + '</small></summary><ul class="dz-lista-giorni">' +
        gm.map(x => '<li><button class="filo" data-giorno="' + x.data + '"' + (x.data === sel ? ' aria-current="true"' : '') + '>' + esc(corta(x.data) + ' ' + x.data.slice(0, 4)) + '</button></li>').join('') + '</ul></details>' : '') + '</section>';
  }
  function riempiDoc(d) {
    const p = d.dataset.doc, c = $('.dz-prosa', d);
    if (!c || c.dataset.pronto === p) return;
    const md = st.file[p];
    if (md != null) { c.innerHTML = mdHtml(md); c.dataset.pronto = p; }
    else if (nonScaricati.has(p)) c.innerHTML = '<p class="dz-piccolo">Non riesco a scaricare questo file: serve il collegamento a GitHub.</p>';
    else if (st.shas[p] && opz.scarica) { c.innerHTML = '<p class="dz-piccolo">Scarico il file da GitHub…</p>'; carica(p); }
    else c.innerHTML = '<p class="dz-piccolo">Questo file non è ancora su questo dispositivo: si legge scegliendo di nuovo la cartella del diario.</p>';
  }
  /** Un file arrivato da GitHub dopo il disegno: lo si mette dove serve, senza ridisegnare tutto. */
  function dopoCarico(p) {
    if (!el) return;
    const m = p.match(/^giorni\/(\d{4}-\d{2}-\d{2})\.md$/);
    if (m) { if (m[1] === sel) { const g = $('.dz-giorno', el); if (g) g.innerHTML = dettaglio(); } return; }
    const d = $$('details[data-doc]', el).find(x => x.dataset.doc === p);
    if (d) { const c = $('.dz-prosa', d); if (c) c.dataset.pronto = ''; if (d.open) riempiDoc(d); }
  }

  /* ------------------------------------------------------------ disegno */
  function vuoto() {
    el.innerHTML = '<div class="dz"><section class="dz-foglio dz-benvenuto"><h2>Diario alimentare</h2>' +
      '<p>Qui BiaWrite legge la cartella <code>diario_alimentare</code>: i numeri vengono da <code>giornaliero.csv</code>, il dettaglio di ogni giornata da <code>giorni/AAAA-MM-GG.md</code>, e poi <code>riferimento.md</code>, i riepiloghi <code>settimane-AAAA.md</code> e <code>prodotti.md</code>. Ne ricava il quadro della dieta: calorie nel tempo, peso, indicatori, calendario e dettaglio di ogni giorno.</p>' +
      '<p><b>Sola lettura.</b> BiaWrite non può modificare il diario: lo apre senza permesso di scrittura e qui dentro non c\'è nulla con cui cambiarlo.</p>' +
      '<p><button class="tasto pieno" data-a="aggiorna">Scegli la cartella del diario</button></p>' +
      '<p class="dz-piccolo">Se la cartella non ha ancora <code>giornaliero.csv</code>, vale il vecchio file <code>diario-alimentare.md</code>. Una copia di ciò che è stato letto resta su questo dispositivo e, se GitHub è collegato, nel tuo repository privato (cartella <code>diario/</code>), per vederlo dagli altri dispositivi: si può escludere dalle impostazioni. Non finisce mai nel sito pubblico dell\'app.</p></section></div>';
  }
  function disegna() {
    if (!el) return;
    if (!modello) { vuoto(); return; }
    const alto = el.scrollTop;
    const avv = modello.avvisi.length ? '<details class="dz-avvisi"><summary>' + modello.avvisi.length + (modello.avvisi.length === 1 ? ' incongruenza' : ' incongruenze') + ' nel file</summary><ul>' + modello.avvisi.map(a => '<li>' + esc(a) + '</li>').join('') + '</ul></details>' : '';
    el.innerHTML = '<div class="dz">' +
      '<header class="dz-testa"><p class="dz-fonte">' + esc(maiuscola(fonte())) + '</p>' + avv + '<span class="dz-sola" title="BiaWrite legge il diario e non può modificarlo">sola lettura</span><button class="tasto bordo" data-a="aggiorna">' + (handle || (root.BiaMac && root.BiaMac.haDiario) ? 'Rileggi il diario' : 'Scegli la cartella') + '</button></header>' +
      '<div class="dz-griglia">' +
      '<section class="dz-foglio dz-andamento" aria-labelledby="dz-t1"><div class="dz-foglio-testa"><h2 id="dz-t1">Calorie</h2>' +
        '<div class="dz-filtri" role="group" aria-label="Periodo">' + [[30, '30 giorni'], [90, '90 giorni'], [0, 'Tutto']].map(x => '<button data-a="periodo" data-v="' + x[0] + '" aria-pressed="' + (intervallo === x[0]) + '">' + x[1] + '</button>').join('') + '</div></div>' +
        '<div class="dz-grafico" data-grafico="kcal"></div><p class="dz-leg" id="dz-leg-kcal"></p>' +
        '<details class="dz-nota"><summary>Tutti i giorni in tabella</summary>' + tabella() + '</details></section>' +
      '<section class="dz-foglio dz-peso" aria-labelledby="dz-t2"><h2 id="dz-t2">Peso</h2>' + peso() + '</section>' +
      '<section class="dz-foglio dz-indici" aria-labelledby="dz-t3"><h2 id="dz-t3">In sintesi <small>' + (ind.chiusi ? 'sulle ' + ind.chiusi + ' giornate chiuse' : '') + '</small></h2>' + sintesi() + '</section>' +
      '<section class="dz-foglio dz-cal" aria-label="Calendario">' + calendario() + '</section>' +
      '<section class="dz-foglio dz-giorno" aria-label="Il giorno scelto">' + dettaglio() + '</section>' +
      documenti() +
      (modello.sezioni.length ? '<section class="dz-foglio dz-scheda" aria-labelledby="dz-t5"><h2 id="dz-t5">Scheda</h2>' + modello.sezioni.map((x, i) => '<details class="dz-nota grande"' + (i === 0 ? ' open' : '') + '><summary>' + esc(x.titolo) + '</summary><div class="dz-prosa">' + mdHtml(x.md) + '</div></details>').join('') + '</section>' : '') +
      '</div></div><div class="dz-fumetto" role="status" hidden></div>';
    grafici();
    el.scrollTop = alto;
  }
  function grafici() {
    if (!el || !modello) return;
    const k = $('[data-grafico="kcal"]', el);
    if (k && k.clientWidth) {
      const g = graficoKcal(Math.max(280, k.clientWidth));
      k.innerHTML = g.svg;
      $('#dz-leg-kcal', el).innerHTML = '<span><i class="ch ba ok"></i>kcal del giorno</span><span><i class="ch ba corso"></i>giornata in corso</span><span><i class="ch tr oltre">▲</i>oltre la soglia</span>' + (modello.giorni.some(x => x.stato === 'sospeso') ? '<span><i class="ch sp"></i>registrazione sospesa</span>' : '') + (g.conMedia ? '<span><i class="ch li"></i>media su 7 giorni</span>' : '');
    }
    const p = $('[data-grafico="peso"]', el);
    if (p && p.clientWidth) p.innerHTML = graficoPeso(Math.max(240, p.clientWidth));
  }

  /* ------------------------------------------------------------ gesti */
  function scegli(d, porta) {
    if (!d || !date().includes(d)) return;
    sel = d; mese = d.slice(0, 7);
    $('.dz-cal', el).innerHTML = calendario();
    $('.dz-giorno', el).innerHTML = dettaglio();
    grafici();
    if (porta) { const g = $('.dz-giorno', el); if (g.getBoundingClientRect().top > innerHeight * 0.6 || g.getBoundingClientRect().top < 0) g.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  }
  function fumetto(bersaglio) {
    const f = $('.dz-fumetto', el);
    if (!f) return;
    if (!bersaglio) { f.hidden = true; return; }
    f.textContent = '';
    const agg = (t, cls) => { const x = document.createElement(cls === 'v' ? 'b' : 'span'); x.textContent = t; if (cls) x.className = cls; f.appendChild(x); };
    if (bersaglio.dataset.giorno) {
      const g = modello.giorni.find(x => x.data === bersaglio.dataset.giorno);
      if (!g) return;
      const quando = maiuscola(fData(g.data, { weekday: 'short', day: 'numeric', month: 'long' }));
      if (g.stato === 'sospeso') { agg('sospesa', 'v'); agg(quando, 'd'); agg('registrazione interrotta, fuori dalle medie', 's'); }
      else {
        agg(n0(g.kcal) + ' kcal', 'v'); agg(quando, 'd'); agg(SEGNO[giudizio(g).k] + ' ' + giudizio(g).t, 's');
        if (g.macro.p != null) agg('proteine ' + n1(g.macro.p) + ' g', 's');
      }
    } else if (bersaglio.dataset.peso) {
      const m = modello.misure.find(x => x.data === bersaglio.dataset.peso);
      if (!m) return;
      const v = m.tendenza != null ? m.tendenza : m.peso;
      agg(n1(v) + ' kg' + (m.tendenza != null ? ' a digiuno' : ''), 'v'); agg(maiuscola(media(m.data)) + ' ' + m.data.slice(0, 4), 'd');
      if (m.tendenza != null && m.stimaDigiuno != null) agg('stima a digiuno', 's');
      if (m.peso != null && m.peso !== m.tendenza) agg('misurato ' + n1(m.peso) + ' kg' + (etichettaPeso(m) ? ', ' + etichettaPeso(m) : ''), 's');
    } else return;
    f.hidden = false;
    const r = bersaglio.getBoundingClientRect(), b = el.getBoundingClientRect();
    const larg = f.offsetWidth, alt = f.offsetHeight;
    let x = r.left + r.width / 2 - larg / 2, y = r.top - alt - 8;
    if (bersaglio.classList.contains('tocco') && bersaglio.tagName === 'rect') y = Math.max(b.top + 4, r.top - alt + 26);
    f.style.left = Math.max(b.left + 6, Math.min(b.right - larg - 6, x)) + 'px';
    f.style.top = Math.max(b.top + 4, y) + 'px';
  }

  function collega() {
    el.addEventListener('click', e => {
      const a = e.target.closest('[data-a]');
      if (a) {
        if (a.dataset.a === 'aggiorna') aggiorna();
        else if (a.dataset.a === 'periodo') { intervallo = +a.dataset.v; $$('[data-a="periodo"]', el).forEach(b => b.setAttribute('aria-pressed', String(b === a))); grafici(); }
        else if (a.dataset.a === 'mese') {
          const [y, m] = mese.split('-').map(Number), d = new Date(Date.UTC(y, m - 1 + +a.dataset.v, 1));
          mese = d.toISOString().slice(0, 7);
          $('.dz-cal', el).innerHTML = calendario();
          const b = $('[data-a="mese"][data-v="' + a.dataset.v + '"]:not(:disabled)', el) || $('#dz-mese', el);
          if (b && b.focus) b.focus();
        }
        return;
      }
      const g = e.target.closest('[data-giorno]');
      if (g && g.dataset.giorno) {
        const daCal = !!g.closest('.dz-cal'), daTesta = !!g.closest('.dz-g-testa');
        scegli(g.dataset.giorno, !daTesta);
        if (daCal) { const b = $('.gc.scelto', el); if (b) b.focus({ preventScroll: true }); }
        if (daTesta) { const h = $('.dz-g-testa h2', el); if (h) h.focus({ preventScroll: true }); }
      }
    });
    el.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('tocco') && e.target.dataset.giorno) { e.preventDefault(); scegli(e.target.dataset.giorno, true); }
    });
    const su = e => { const t = e.target.closest && e.target.closest('.tocco'); if (t) fumetto(t); };
    const giu = e => { const t = e.target.closest && e.target.closest('.tocco'); if (t) fumetto(null); };
    el.addEventListener('pointerover', su); el.addEventListener('focusin', su);
    el.addEventListener('pointerout', giu); el.addEventListener('focusout', giu);
    el.addEventListener('scroll', () => fumetto(null), { passive: true });
    el.addEventListener('toggle', e => { const d = e.target; if (d && d.open && d.dataset && d.dataset.doc) riempiDoc(d); }, true);
    if (root.ResizeObserver) {
      let largo = 0, t = 0;
      osserva = new ResizeObserver(() => { const w = el.clientWidth; if (w && w !== largo) { largo = w; clearTimeout(t); t = setTimeout(grafici, 60); } });
      osserva.observe(el);
    }
    document.addEventListener('visibilitychange', () => { if (aperto && !document.hidden) rileggi(false).catch(e => opz.avviso(e.message || 'La cartella non si può rileggere.', 8000)); });
  }

  /** Apre il cockpit dentro `contenitore`; se c'è un file ricordato e il permesso è già dato, lo rilegge. */
  async function apri(contenitore) {
    await avvia();
    if (el !== contenitore) { el = contenitore; collega(); }
    aperto = true;
    nonScaricati.clear();
    if (modello) { sel = modello.giorni[modello.giorni.length - 1].data; mese = sel.slice(0, 7); }
    disegna();
    el.scrollTop = 0;
    rileggi(false).catch(e => opz.avviso(e.message || 'La cartella non si può rileggere.', 8000));
  }
  function chiudi() { aperto = false; if (el) fumetto(null); }

  /* ------------------------------------------------------------ il pulsante sulla plancia */
  function pulsanteHtml() {
    let riga = 'scegli la cartella del diario', etichetta = 'tocca per caricare il diario', graf = '';
    if (modello) {
      const gg = modello.giorni, reg = gg.filter(g => g.stato !== 'sospeso'), u = reg.length ? reg[reg.length - 1] : gg[gg.length - 1], ult = gg.slice(-12), soglia = u.soglia || modello.rif.target;
      etichetta = reg.length + (reg.length === 1 ? ' giorno' : ' giorni') + ' · ' + corta(u.data);
      riga = corta(u.data) + ' · ' + n0(u.kcal) + (soglia ? ' di ' + n0(soglia) : '') + ' kcal';
      const max = Math.max(...ult.map(g => g.kcal || 0), soglia || 0, 1) * 1.08;
      graf = '<svg class="pl-graf" viewBox="0 0 ' + (ult.length * 7 + 1) + ' 30" aria-hidden="true">' + (soglia ? '<line x1="0" x2="' + (ult.length * 7 + 1) + '" y1="' + (30 - soglia / max * 28).toFixed(1) + '" y2="' + (30 - soglia / max * 28).toFixed(1) + '"/>' : '') +
        ult.map((g, k) => '<rect x="' + (1 + k * 7) + '" width="5" rx="1" y="' + (30 - (g.kcal || 0) / max * 28).toFixed(1) + '" height="' + ((g.kcal || 0) / max * 28).toFixed(1) + '"' + (g.stato === 'in_corso' ? ' class="c"' : '') + '/>').join('') + '</svg>';
    }
    return '<button class="pl-diario" data-t="diario" aria-label="' + escA('Diario alimentare, ' + etichetta) + '"><svg class="pl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V9M9.3 19V5M14.6 19v-7M20 19V8"/></svg>' +
      '<span class="pl-testo"><b>Diario alimentare</b><small>' + esc(riga) + '</small></span>' + graf + '</button>';
  }

  root.BiaCruscotto = {
    avvia, apri, chiudi, imposta, impostaCartella, impostaRemoto, carica, segnaInviato, svuota, aggiorna, rileggi, pulsanteHtml,
    /** `file`: percorso → testo dei file noti; `shas`: percorso → impronta di tutti i file del diario (anche quelli non ancora scaricati). */
    stato: () => ({ file: st.file, shas: st.shas, sporco: st.sporco, origine: st.origine, giorni: modello ? modello.giorni.length : 0 }),
    get modello() { return modello; }, get indicatori() { return ind; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
