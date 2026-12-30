/* BiaWrite — diario.js
 * Lettore del diario alimentare. Dal 1.10 il diario è una cartella: `giornaliero.csv` (una riga per giorno)
 * è la fonte di tutti i numeri, `riferimento.md` dà i valori fissi (peso di partenza, obiettivo, soglia),
 * `giorni/AAAA-MM-GG.md`, `settimane-AAAA.md` e `prodotti.md` si consultano. Se il CSV manca, vale il vecchio
 * file unico `diario-alimentare.md`, letto cercandone la struttura. Il risultato è un modello ordinato —
 * dati di riferimento, giorni, pasti, macronutrienti, misure — con gli indicatori che servono al cockpit.
 * Non scrive mai nulla e non tocca l'interfaccia: si collauda da solo.
 *
 * Il file è scritto a mano (o da un assistente) e può cambiare un poco nel tempo: il lettore
 * cerca perciò la struttura, non la forma esatta. Un giorno è un titolo che comincia con una
 * data; un pasto è un sottotitolo seguito da una tabella con una colonna «kcal».
 * © B. Raucci — licenza MIT
 */
(function (root) {
  'use strict';

  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const KCAL_PER_KG = 7700;                 // energia di 1 kg di tessuto adiposo (valore convenzionale)
  const due = n => String(n).padStart(2, '0');
  const iso = (a, m, g) => a + '-' + due(m) + '-' + due(g);
  const valida = (a, m, g) => { const d = new Date(Date.UTC(a, m - 1, g)); return d.getUTCFullYear() === +a && d.getUTCMonth() === m - 1 && d.getUTCDate() === +g; };

  /* numero scritto all'italiana: «1.640», «3,5», «≈ 342», «**≈ 310**» */
  const RE_NUM = /-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:[.,]\d+)?/;
  function num(s) {
    if (s == null) return null;
    const m = String(s).replace(/\*/g, '').match(RE_NUM);
    if (!m) return null;
    const t = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(m[0]) ? m[0].replace(/\./g, '') : m[0];
    const v = parseFloat(t.replace(',', '.'));
    return isFinite(v) ? v : null;
  }
  const N = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:[.,]\\d+)?)';

  /* una data all'inizio (o dentro) un testo: «22 novembre 2026», «20/11/2026», «2026-11-20» */
  const RE_DATE = [
    [new RegExp('(\\d{1,2})\\s+(' + MESI.join('|') + ')\\s+(\\d{4})', 'i'), m => [+m[3], MESI.indexOf(m[2].toLowerCase()) + 1, +m[1]]],
    [/(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/, m => [+m[3], +m[2], +m[1]]],
    [/(\d{4})-(\d{2})-(\d{2})/, m => [+m[1], +m[2], +m[3]]],
  ];
  function data(s, soloInizio) {
    let migliore = null;
    for (const [re, f] of RE_DATE) {
      const m = String(s).match(re);
      if (!m) continue;
      const [a, me, g] = f(m);
      if (!valida(a, me, g)) continue;
      if (!migliore || m.index < migliore.pos) migliore = { iso: iso(a, me, g), pos: m.index, fine: m.index + m[0].length };
    }
    if (!migliore) return null;
    if (soloInizio && !/^\s*(?:(?:luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica),?\s+)?$/i.test(String(s).slice(0, migliore.pos))) return null;
    return migliore;
  }

  /* ---- struttura: titoli e righe (i blocchi di codice non contano come titoli) */
  function blocchi(testo) {
    const righe = String(testo || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
    const o = [{ livello: 0, titolo: '', righe: [] }];
    let recinto = null;
    for (const l of righe) {
      const r = l.match(/^ {0,3}(`{3,}|~{3,})/);
      if (r) { if (!recinto) recinto = r[1][0]; else if (r[1][0] === recinto) recinto = null; }
      const m = !recinto && l.match(/^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/);
      if (m) o.push({ livello: m[1].length, titolo: m[2].trim(), righe: [] });
      else o[o.length - 1].righe.push(l);
    }
    return o;
  }
  const pulito = s => String(s || '').replace(/\*\*|__/g, '').replace(/\s+/g, ' ').trim();
  const celle = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
  const RE_SEP = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;

  /* tabelle di un gruppo di righe: [{ testa: [...], righe: [[...]], da, a }] */
  function tabelle(righe) {
    const o = [];
    for (let i = 0; i + 1 < righe.length; i++) {
      if (!righe[i].includes('|') || !RE_SEP.test(righe[i + 1]) || !righe[i + 1].includes('-')) continue;
      const t = { testa: celle(righe[i]), righe: [], da: i, a: i + 2 };
      let k = i + 2;
      while (k < righe.length && righe[k].includes('|') && righe[k].trim()) { t.righe.push(celle(righe[k])); k++; }
      t.a = k; o.push(t); i = k - 1;
    }
    return o;
  }

  /* ---- macronutrienti scritti in una frase: «carboidrati ≈ 48 g, proteine ≈ 15 g, …» */
  const VOCI = { c: 'carboidrati', p: 'proteine', g: 'grassi', f: 'fibr[ae]', z: 'zuccheri', s: 'sale' };
  const RE_MACRO = {};
  for (const k in VOCI) RE_MACRO[k] = new RegExp('\\b' + VOCI[k] + '\\b\\s*[:=]?\\s*(?:≈|~|≥|circa|pari a)?\\s*' + N + '\\s*g\\b', 'i');
  function macro(righe) {
    const o = {};
    const scelte = righe.filter(l => /macronutrienti|riepilogo|progressivo/i.test(l));
    for (const gruppo of [scelte, righe]) {
      for (const k in RE_MACRO) {
        if (o[k] != null) continue;
        for (const l of gruppo) { const m = l.match(RE_MACRO[k]); if (m) { o[k] = num(m[1]); break; } }
      }
    }
    return o;
  }

  /* ---- un pasto: sottotitolo + tabella con la colonna delle kcal */
  function pasto(b, avvisi, giorno) {
    const tt = tabelle(b.righe).filter(t => t.testa.some(c => /kcal|calorie/i.test(c)));
    if (!tt.length) return null;
    const p = { nome: pulito(b.titolo.replace(/\(.*$/, '')) || 'Pasto', ora: null, righe: [], kcal: null, dichiarate: null, macro: {}, note: '' };
    const ora = b.titolo.match(/(\d{1,2})[:.](\d{2})/);
    if (ora && +ora[1] < 24 && +ora[2] < 60) p.ora = due(+ora[1]) + ':' + ora[2];
    for (const t of tt) {
      const ik = t.testa.findIndex(c => /kcal|calorie/i.test(c));
      const iq = t.testa.findIndex(c => /quantit|porzion|peso|dose/i.test(c));
      const ia = t.testa.findIndex((c, i) => i !== ik && i !== iq);
      for (const r of t.righe) {
        const nome = pulito(r[ia < 0 ? 0 : ia]);
        const k = num(r[ik]);
        if (/^totale\b/i.test(nome)) { if (k != null) p.dichiarate = k; continue; }
        if (!nome) continue;
        p.righe.push({ nome: nome.replace(/\s*\(\*\)/g, '').trim(), quantita: iq < 0 ? '' : pulito(r[iq]).replace(/\s*\(\*\)/g, '').trim(), kcal: k == null ? 0 : k, stima: /\(\*\)/.test(r.join(' ')) || /≈/.test(r[iq < 0 ? ik : iq] || '') });
      }
    }
    const somma = p.righe.reduce((t, r) => t + r.kcal, 0);
    p.kcal = p.dichiarate != null ? p.dichiarate : somma;
    if (p.dichiarate != null && Math.abs(somma - p.dichiarate) > 1.5) avvisi.push(giorno + ', ' + p.nome.toLowerCase() + ': le righe sommano ' + Math.round(somma) + ' kcal, il totale scritto è ' + p.dichiarate + '.');
    const resto = b.righe.filter((l, i) => !tt.some(t => i >= t.da && i < t.a));
    p.macro = macro(resto);
    p.note = resto.join('\n').trim();
    return p;
  }

  /* Misure scritte in un giorno. Solo le voci che cominciano con il nome della misura e proseguono con il
   * valore — «Peso: 91,4 kg», «- Pesata (07:30): 91,2 kg», «Circonferenza vita: 96 cm», «collo 40 cm» —,
   * all'inizio di una riga o di una frase. Il testo libero dei giorni contiene anche stime, previsioni e
   * spiegazioni («a 1900 kcal fisse peso di equilibrio ≈ 78 kg», «previsione della pesata: ≈ 90,5 kg»):
   * un numero vicino alla parola «peso» non è una pesata. */
  const ATTACCO = '^(?:[-*•]\\s+)?(?:\\*\\*|__)?';
  const CHIUSA = '(?:\\s*\\([^)]*\\))?(?:\\*\\*|__)?\\s*:?\\s*(?:\\*\\*|__)?\\s*(?:≈\\s*)?';
  const RE_MISURA = {
    peso: new RegExp(ATTACCO + '(?:peso|pesata)(?:\\s+(?:del\\s+(?:giorno|mattino)|di\\s+oggi|a\\s+digiuno))?' + CHIUSA + '(\\d{2,3}(?:[.,]\\d{1,2})?)\\s*kg\\b', 'i'),
    vita: new RegExp(ATTACCO + '(?:circonferenza\\s+)?(?:vita|addome)' + CHIUSA + '(\\d{2,3}(?:[.,]\\d)?)\\s*cm\\b', 'i'),
    collo: new RegExp(ATTACCO + '(?:circonferenza\\s+)?collo' + CHIUSA + '(\\d{2}(?:[.,]\\d)?)\\s*cm\\b', 'i')
  };
  const LIMITI = { peso: [35, 300], vita: [50, 200], collo: [25, 70] };
  function misureInRiga(l, o) {
    for (const frase of String(l).split(/[.;,]\s+/)) {     // (niente lookbehind: Safari meno recenti)
      const f = frase.trim();
      for (const k of ['peso', 'vita', 'collo']) {
        const m = f.match(RE_MISURA[k]);
        if (!m) continue;
        const v = num(m[1]);
        if (v >= LIMITI[k][0] && v <= LIMITI[k][1] && o[k] == null) o[k] = v;
      }
    }
  }

  /* ---- un giorno: titolo con la data + tutto ciò che gli sta sotto */
  function giorno(testa, sotto, rif, oggi, avvisi) {
    const d = data(testa.titolo, true);
    const t = testa.titolo;
    const g = { data: d.iso, titolo: pulito(t.slice(d.fine).replace(/^\s*\([^)]*\)/, '').replace(/^[\s—–:-]+/, '')), stato: null,
      kcal: null, soglia: null, macro: {}, pasti: [], note: '', passi: null, acqua: null, peso: null, vita: null, collo: null };
    const etichetta = d.iso.slice(8) + '/' + d.iso.slice(5, 7);
    g.stato = /sospes/i.test(t) ? 'sospeso' : /in\s+corso|aperta|parziale|progressivo/i.test(t) ? 'in_corso' : /chius|finale|conclus/i.test(t) ? 'chiuso' : (oggi && d.iso >= oggi ? 'in_corso' : 'chiuso');
    let m = t.match(new RegExp('(?:≈|~)?\\s*' + N + '\\s*kcal', 'i'));
    if (m) g.kcal = num(m[1]);
    m = t.match(new RegExp('(?:soglia|target|obiettivo)\\s*(?:≈|:)?\\s*' + N, 'i'));
    g.soglia = m ? num(m[1]) : rif.target;

    const intro = testa.righe.slice();
    const note = [];
    for (const b of sotto) {
      const p = pasto(b, avvisi, etichetta);
      if (p) g.pasti.push(p);
      else if (b.righe.some(l => l.trim())) note.push('**' + pulito(b.titolo) + '**\n\n' + b.righe.join('\n').trim());
    }
    const tutte = intro.concat(...sotto.map(b => b.righe));
    if (g.kcal == null) {
      const l = tutte.find(x => /totale\s+giornaliero/i.test(x));
      m = l && l.match(new RegExp('(?:≈|~)?\\s*' + N + '\\s*kcal', 'i'));
      if (m) g.kcal = num(m[1]);
    }
    const somma = g.pasti.reduce((s, p) => s + (p.kcal || 0), 0);
    if (g.kcal == null && g.pasti.length) g.kcal = somma;
    else if (g.kcal != null && g.pasti.length && Math.abs(somma - g.kcal) > 2) avvisi.push(etichetta + ': i pasti sommano ' + Math.round(somma) + ' kcal, il totale del giorno scritto è ' + g.kcal + '.');

    g.macro = macro(intro);
    for (const k of ['c', 'p', 'g', 'f']) {            // se il riepilogo manca, la somma dei pasti
      if (g.macro[k] != null) continue;
      const con = g.pasti.filter(p => p.macro[k] != null);
      if (con.length) { g.macro[k] = Math.round(con.reduce((s, p) => s + p.macro[k], 0) * 10) / 10; g.macro.parziale = con.length < g.pasti.length; }
    }
    const testo = intro.join('\n');
    m = testo.match(new RegExp('passi del giorno[^\\n]*?(?:≈|[^\\d\\n]:)\\s*(?:≈\\s*)?' + N + '(?![:\\d])', 'i')) || testo.match(new RegExp('(?:^|\\n)\\s*[-*]?\\s*passi\\s*(?:\\([^)]*\\))?\\s*:\\s*(?:≈\\s*)?' + N + '(?![:\\d])', 'i'));
    if (m) g.passi = num(m[1]);
    m = testo.match(new RegExp('(?:^|\\n)\\s*[-*]?\\s*(?:acqua|idratazione|bevande)\\b[^\\n:]*:\\s*(?:≈\\s*)?' + N + '\\s*(ml|cl|l|litri?)\\b', 'i'));
    if (m) g.acqua = Math.round(num(m[1]) * (/^ml$/i.test(m[2]) ? 1 : /^cl$/i.test(m[2]) ? 10 : 1000));
    for (const l of tutte) misureInRiga(l, g);
    g.note = [intro.join('\n').trim()].concat(note).filter(Boolean).join('\n\n');
    if (g.stato === 'sospeso') { g.kcal = null; g.macro = {}; }       // registrazione sospesa: nessun totale, fuori da medie e conteggi
    return g;
  }

  /* ---- dati di riferimento: statura, peso, obiettivi, fabbisogno */
  function riferimento(sezioni, tutto) {
    const s = sezioni.find(x => /dati di riferimento|riferimento|profilo/i.test(x.titolo));
    const t = s ? s.md : tutto;
    const r = { data: null, sesso: null, eta: null, statura: null, peso: null, pesoObiettivo: null, ritmo: null, bmr: null, tdee: null, target: null, proteine: null, fibra: null, idratazione: null,
      tdeeIniziale: null, bmrIniziale: null, tdeeSerie: [] };
    const cerca = re => { const m = t.match(re); return m ? num(m[1]) : null; };
    const d = s && data(s.titolo);
    r.data = d ? d.iso : null;
    r.sesso = /\bmaschio\b|\buomo\b/i.test(t) ? 'M' : /\bfemmina\b|\bdonna\b/i.test(t) ? 'F' : null;
    r.eta = cerca(/(\d{1,3})\s*anni\b/i);
    r.statura = cerca(/(?:statura|altezza)\s*:?\s*(\d(?:[.,]\d{1,2})?)\s*m\b/i);
    if (r.statura == null) { const cm = cerca(/(?:statura|altezza)\s*:?\s*(\d{3})\s*cm\b/i); if (cm) r.statura = cm / 100; }
    r.pesoObiettivo = cerca(new RegExp('peso\\s+obiettivo\\s*:?\\s*(?:≈\\s*)?' + N + '\\s*kg', 'i'));
    const senza = t.replace(/peso\s+obiettivo[^\n,;(]*/ig, '');
    const mp = senza.match(new RegExp('\\bpeso\\s*(?:attuale|iniziale|di partenza)?\\s*:?\\s*(?:≈\\s*)?' + N + '\\s*kg', 'i'));
    r.peso = mp ? num(mp[1]) : null;
    r.ritmo = cerca(new RegExp(N + '\\s*kg\\s*(?:\\/|a\\s+|alla\\s+)settimana', 'i'));
    // Dispendio: il valore di partenza (data del titolo della sezione) e uno per ogni riga «Ricalcolo del
    // gg/mm/aaaa (…): BMR = … ≈ N kcal; TDEE (…) ≈ N kcal; …». Il valore di partenza si cerca fuori dalle
    // righe di ricalcolo; rif.tdee e rif.bmr diventano i più recenti (grafico del dispendio, proiezioni).
    const RE_BMR = new RegExp('\\bBMR\\b[^\\n≈:=]*(?:≈|:|=)\\s*' + N, 'i');
    const RE_TDEE = new RegExp('\\bTDEE\\b[^\\n≈:=]*(?:≈|:|=)\\s*' + N, 'i');
    const ricalcoli = [], base = [];
    for (const riga of t.split('\n')) {
      const m = riga.match(/^\s*(?:[-*•]\s+)?(?:\*\*|__)?ricalcolo\s+del(?:l['’])?\s+(.*)$/i);
      const d = m && data(m[1], true);
      if (d) ricalcoli.push({ data: d.iso, riga }); else base.push(riga);
    }
    const inBase = re => { const m = base.join('\n').match(re); return m ? num(m[1]) : null; };
    r.bmrIniziale = inBase(RE_BMR) != null ? inBase(RE_BMR) : cerca(RE_BMR);
    r.tdeeIniziale = inBase(RE_TDEE) != null ? inBase(RE_TDEE) : cerca(RE_TDEE);
    if (inBase(RE_TDEE) != null) r.tdeeSerie.push({ data: r.data, tdee: inBase(RE_TDEE), bmr: inBase(RE_BMR) });
    for (const x of ricalcoli) {
      // nelle righe di ricalcolo dopo «=» c'è la formula (10·91,4 + …): il valore è quello dopo «≈»
      const dopo = parola => { const m = x.riga.match(new RegExp('\\b' + parola + '\\b[^≈\\n]*?≈\\s*' + N, 'i')) || x.riga.match(parola === 'BMR' ? RE_BMR : RE_TDEE); return m ? num(m[1]) : null; };
      const tdee = dopo('TDEE');
      if (tdee != null) r.tdeeSerie.push({ data: x.data, tdee, bmr: dopo('BMR') });
    }
    r.tdeeSerie.sort((a, b) => (a.data == null ? -1 : b.data == null ? 1 : a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
    const ultimo = r.tdeeSerie[r.tdeeSerie.length - 1];
    r.tdee = ultimo ? ultimo.tdee : r.tdeeIniziale;
    r.bmr = ultimo && ultimo.bmr != null ? ultimo.bmr : r.bmrIniziale;
    r.target = cerca(new RegExp('target\\s+giornaliero\\s*:?\\s*\\**\\s*(?:≈\\s*)?' + N + '\\s*kcal', 'i'));
    let m = t.match(/proteine\s*:?\s*(\d{2,3})\s*[-–]\s*(\d{2,3})\s*g/i);
    if (m) r.proteine = [+m[1], +m[2]];
    m = t.match(/fibr[ae]\s*:?\s*(\d{2})\s*[-–]\s*(\d{2})\s*g/i);
    if (m) r.fibra = [+m[1], +m[2]];
    m = t.match(new RegExp('(?:idratazione|acqua|bevande)[^\\n]*?(?:≈\\s*)?' + N + '\\s*l(?:itri)?\\s*\\/\\s*die', 'i'));
    if (m) r.idratazione = num(m[1]);
    return r;
  }

  /* ---- misure sparse nel testo e nelle tabelle «Misure» / «Pesate».
   * Se due fonti danno la stessa misura dello stesso giorno, vale la più affidabile:
   * tabella delle misure > voce del giorno > storico nel testo > dato di riferimento. */
  const RANGO = { dichiarato: 1, storico: 2, diario: 3, misura: 4 };
  const PREVISIONE = /previs|stim|obiettiv|traguard|target|piano|equilibri|attes|ipotes|simul/i;
  function misure(bl, giorni, rif, oggi, avvisi) {
    const per = new Map();
    const metti = (d, o, fonte) => {
      if (!d || (o.peso == null && o.vita == null && o.collo == null)) return;
      if (oggi && d > oggi) return;                       // una misura nel futuro è una previsione
      const x = per.get(d) || { data: d, ranghi: {} };
      for (const k of ['peso', 'vita', 'collo']) {
        if (o[k] == null || (x.ranghi[k] || 0) > RANGO[fonte]) continue;
        x[k] = o[k]; x.ranghi[k] = RANGO[fonte];
        if (k === 'peso' || x.fonte == null) x.fonte = fonte;
      }
      per.set(d, x);
    };
    if (rif.data && rif.peso != null) metti(rif.data, { peso: rif.peso }, 'dichiarato');
    for (const b of bl) {
      if (b.giorno) continue;
      const t = b.righe.join('\n');
      // «90,8 kg il 10/05/2026», «92,0 kg del 20/04/2026» — non «76 kg al 15/01/2027», né dopo «previsione»
      const re = new RegExp(N + '\\s*kg\\s+(?:il|del)\\s+(\\d{1,2}[\\/.]\\d{1,2}[\\/.]\\d{4})', 'g');
      let m;
      while ((m = re.exec(t))) {
        const prima = t.slice(0, m.index).split(/[.;(\n]/).pop();
        const d = data(m[2]); const v = num(m[1]);
        if (d && v >= 35 && v <= 300 && !PREVISIONE.test(prima)) metti(d.iso, { peso: v }, 'storico');
      }
      for (const tb of tabelle(b.righe)) {
        const id = tb.testa.findIndex(c => /^data\b|giorno/i.test(c));
        const ip = tb.testa.findIndex(c => /peso/i.test(c)), iv = tb.testa.findIndex(c => /vita/i.test(c)), ic = tb.testa.findIndex(c => /collo/i.test(c));
        if (id < 0 || (ip < 0 && iv < 0 && ic < 0)) continue;
        for (const r of tb.righe) {
          const d = data(r[id] || '');
          if (!d) continue;
          const o = {};
          if (ip >= 0) { const v = num(r[ip]); if (v >= 35 && v <= 300) o.peso = v; }
          if (iv >= 0) { const v = num(r[iv]); if (v >= 50 && v <= 200) o.vita = v; }
          if (ic >= 0) { const v = num(r[ic]); if (v >= 25 && v <= 70) o.collo = v; }
          metti(d.iso, o, 'misura');
        }
      }
    }
    for (const g of giorni) metti(g.data, g, 'diario');
    const lista = [...per.values()].sort((a, b) => (a.data < b.data ? -1 : 1));
    for (const x of lista) delete x.ranghi;
    scartaPesiIncoerenti(lista, giorni, avvisi);
    return lista.filter(x => x.peso != null || x.vita != null || x.collo != null);
  }

  /* Rete di sicurezza: una pesata che si discosta dalle vicine più di quanto il corpo possa variare viene
   * scartata e segnalata. Tolleranza: 2,5 kg (acqua, glicogeno, contenuto intestinale, bilancia) più 0,5 kg
   * per giorno trascorso. Si scarta solo un valore smentito da una vicina a sua volta confermata (o da
   * entrambe le vicine): fra due sole pesate in disaccordo non si può dire quale sia sbagliata. */
  function scartaPesiIncoerenti(lista, giorni, avvisi) {
    const pesi = lista.filter(x => x.peso != null);
    const lontani = (a, b) => Math.abs(b.peso - a.peso) > 2.5 + 0.5 * Math.max(1, giorniTra(a.data, b.data));
    const fuori = new Set();
    pesi.forEach((x, i) => {
      const p = pesi[i - 1], s = pesi[i + 1];
      const conP = p && !lontani(p, x), conS = s && !lontani(x, s);
      if (conP || conS || (!p && !s)) return;
      const pConfermato = p && pesi[i - 2] && !lontani(pesi[i - 2], p);
      const sConfermato = s && pesi[i + 2] && !lontani(s, pesi[i + 2]);
      if ((p && s) || pConfermato || sConfermato) fuori.add(x);
    });
    for (const x of fuori) {
      const i = pesi.indexOf(x), v = pesi[i - 1] && !fuori.has(pesi[i - 1]) ? pesi[i - 1] : pesi[i + 1];
      const etichetta = d => d.slice(8) + '/' + d.slice(5, 7);
      const diff = Math.round((x.peso - v.peso) * 10) / 10;
      avvisi.push(etichetta(x.data) + ': peso ' + String(x.peso).replace('.', ',') + ' kg scartato — ' + (diff > 0 ? '+' : '−') +
        String(Math.abs(diff)).replace('.', ',') + ' kg rispetto al ' + etichetta(v.data) + ' (' + Math.abs(giorniTra(v.data, x.data)) + ' giorni) non è una variazione possibile; controlla il diario.');
      delete x.peso;
      const g = giorni.find(y => y.data === x.data);
      if (g) g.peso = null;
    }
  }

  /**
   * leggi(testo, oggi?) → modello del diario.
   * `oggi` (AAAA-MM-GG) serve solo a capire se un giorno senza indicazione è ancora in corso.
   */
  function leggi(testo, oggi) {
    const bl = blocchi(testo);
    const avvisi = [];
    const titolo = (bl.find(b => b.livello === 1) || {}).titolo || 'Diario alimentare';
    // sezioni generali: i titoli di secondo livello (o il livello più alto presente dopo il titolo)
    const sezioni = [];
    const teste = [];                               // indici dei titoli-giorno
    bl.forEach((b, i) => { if (b.livello && data(b.titolo, true)) teste.push(i); });
    const inGiorno = new Set();
    const gruppi = teste.map(i => {
      const sotto = [];
      let k = i + 1;
      while (k < bl.length && bl[k].livello > bl[i].livello) { sotto.push(bl[k]); k++; }
      for (let j = i; j < k; j++) { inGiorno.add(j); bl[j].giorno = true; }
      return { testa: bl[i], sotto };
    });
    bl.forEach((b, i) => {
      if (inGiorno.has(i) || b.livello < 2) return;
      const md = b.righe.join('\n').trim();
      if (b.livello === 2) { if (md) sezioni.push({ titolo: pulito(b.titolo), md }); }
      else if (sezioni.length && md) sezioni[sezioni.length - 1].md += '\n\n**' + pulito(b.titolo) + '**\n\n' + md;
    });
    const rif = riferimento(sezioni, String(testo || ''));
    const per = new Map();
    for (const gr of gruppi) {
      try {
        const g = giorno(gr.testa, gr.sotto, rif, oggi, avvisi);
        if (per.has(g.data)) avvisi.push(g.data + ': giorno scritto due volte, vale l\'ultimo.');
        per.set(g.data, g);
      } catch (e) { avvisi.push('Un giorno non è leggibile: ' + pulito(gr.testa.titolo).slice(0, 60)); }
    }
    const giorni = [...per.values()].sort((a, b) => (a.data < b.data ? -1 : 1));
    for (const g of giorni) {
      g.tdee = tdeeAl(rif, g.data);
      g.deficit = g.stato === 'chiuso' && g.tdee && g.kcal != null ? g.tdee - g.kcal : null;
    }
    return { titolo: pulito(titolo), rif, sezioni, giorni, misure: misure(bl, giorni, rif, oggi, avvisi), avvisi };
  }

  /** tdeeAl(rif, data) → il dispendio valido quel giorno: l'ultimo punto della serie con data ≤ quella del
   *  giorno (un ricalcolo vale dal suo stesso giorno). Prima del primo punto, o senza serie, il valore di partenza. */
  function tdeeAl(rif, d) {
    let v = null;
    for (const p of (rif && rif.tdeeSerie) || []) if (p.data == null || p.data <= d) v = p.tdee;
    return v != null ? v : rif ? (rif.tdeeIniziale != null ? rif.tdeeIniziale : rif.tdee) : null;
  }

  const media = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const giorniTra = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
  const piu = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);

  /** indicatori(modello) → le grandezze riassuntive del cockpit (solo sui giorni chiusi). */
  function indicatori(m) {
    const r = m.rif, ch = m.giorni.filter(g => g.stato === 'chiuso' && g.kcal != null);
    const con = k => ch.filter(g => g.macro[k] != null).map(g => g.macro[k]);
    // i giorni «sospesi» (registrazione interrotta) non sono giorni registrati: restano fuori da medie e conteggi
    const sospesi = m.giorni.filter(g => g.stato === 'sospeso').length;
    const o = { giorni: m.giorni.length - sospesi, sospesi, chiusi: ch.length, primo: m.giorni.length ? m.giorni[0].data : null, ultimo: m.giorni.length ? m.giorni[m.giorni.length - 1].data : null };
    o.mediaKcal = media(ch.map(g => g.kcal));
    o.media7 = media(ch.slice(-7).map(g => g.kcal));
    o.sottoSoglia = ch.filter(g => g.soglia && g.kcal <= g.soglia).length;
    o.serie = 0;
    for (let i = ch.length - 1; i >= 0 && ch[i].soglia && ch[i].kcal <= ch[i].soglia; i--) o.serie++;
    o.mediaP = media(con('p')); o.mediaC = media(con('c')); o.mediaG = media(con('g')); o.mediaF = media(con('f'));
    const def = ch.filter(g => g.deficit != null).map(g => g.deficit);
    o.mediaDeficit = media(def);
    o.deficitCumulato = def.reduce((s, x) => s + x, 0);
    o.kgTeorici = def.length ? o.deficitCumulato / KCAL_PER_KG : null;
    o.copertura = o.primo ? o.giorni / (giorniTra(o.primo, o.ultimo) + 1) : null;
    // quota di energia dai macronutrienti (4, 4 e 9 kcal/g), media dei giorni chiusi
    const quote = ch.filter(g => g.macro.p != null && g.macro.c != null && g.macro.g != null).map(g => {
      const p = g.macro.p * 4, c = g.macro.c * 4, gr = g.macro.g * 9, t = p + c + gr;
      return t ? [p / t, c / t, gr / t] : null;
    }).filter(Boolean);
    o.quote = quote.length ? [0, 1, 2].map(i => media(quote.map(q => q[i]))) : null;
    // peso: sempre anche il valore misurato; per la tendenza vale il peso a digiuno (stimato, o misurato a digiuno) quando c'è
    const pesi = m.misure.filter(x => x.peso != null);
    const ultimo = pesi[pesi.length - 1] || null;
    const tend = m.misure.filter(x => x.tendenza != null);
    const ultT = tend[tend.length - 1] || null;
    const inizio = r.peso != null ? { data: r.data, peso: r.peso } : pesi[0] || null;
    o.peso = ultimo ? { valore: ultimo.peso, data: ultimo.data, fonte: ultimo.fonte, condizioni: ultimo.condizioni || null, tendenza: ultimo.tendenza != null ? ultimo.tendenza : null } : null;
    o.pesoTendenza = ultT ? { valore: ultT.tendenza, data: ultT.data } : null;
    o.pesoIniziale = inizio;
    const base = o.pesoTendenza ? { peso: o.pesoTendenza.valore, data: o.pesoTendenza.data } : ultimo ? { peso: ultimo.peso, data: ultimo.data } : null;   // il peso su cui si conta la strada fatta
    if (base && inizio) o.variazione = Math.round((base.peso - inizio.peso) * 10) / 10;
    if (base && r.statura) o.bmi = base.peso / (r.statura * r.statura);
    if (r.pesoObiettivo && r.statura) o.bmiObiettivo = r.pesoObiettivo / (r.statura * r.statura);
    if (base && r.pesoObiettivo != null) {
      o.daPerdere = Math.max(0, Math.round((base.peso - r.pesoObiettivo) * 10) / 10);
      if (inizio && inizio.peso > r.pesoObiettivo) o.progresso = Math.min(1, Math.max(0, (inizio.peso - base.peso) / (inizio.peso - r.pesoObiettivo)));
      if (r.ritmo) { o.settimanePiano = o.daPerdere / r.ritmo; o.arrivoPiano = piu(base.data, Math.round(o.settimanePiano * 7)); }
      if (o.mediaDeficit > 0) { o.settimaneDeficit = o.daPerdere * KCAL_PER_KG / (o.mediaDeficit * 7); o.ritmoDeficit = o.mediaDeficit * 7 / KCAL_PER_KG; }
    }
    const vite = m.misure.filter(x => x.vita != null);
    if (vite.length) { const v = vite[vite.length - 1]; o.vita = { valore: v.vita, data: v.data }; if (r.statura) o.vitaAltezza = v.vita / (r.statura * 100); }
    const colli = m.misure.filter(x => x.collo != null);
    if (colli.length) o.collo = { valore: colli[colli.length - 1].collo, data: colli[colli.length - 1].data };
    const passi = m.giorni.filter(g => g.passi != null).map(g => g.passi);
    o.mediaPassi = media(passi);
    // la giornata in corso sta a parte: è un progressivo, non entra in medie, conteggi e deficit
    const inCorso = m.giorni.filter(g => g.stato === 'in_corso');
    o.inCorso = inCorso.length ? inCorso[inCorso.length - 1] : null;
    return o;
  }

  /** mediaPeriodo(modello, campo, da, a) → la media di un campo (es. 'kcal') sulle giornate chiuse fra due date
   *  (estremi compresi), con il numero di giornate che hanno contribuito. */
  function mediaPeriodo(m, campo, da, a) {
    const v = m.giorni.filter(g => g.stato === 'chiuso' && g[campo] != null && (!da || g.data >= da) && (!a || g.data <= a)).map(g => g[campo]);
    return { valore: media(v), giorni: v.length };
  }

  /* ======================================================================== il diario a più file (1.10)
   * giornaliero.csv è la fonte di tutti i numeri; riferimento.md dà i valori fissi; i file giorni/AAAA-MM-GG.md,
   * settimane-AAAA.md e prodotti.md si consultano soltanto. */

  /** csv(testo) → { righe: [[campo…]…], avvisi } — RFC 4180: campi fra apici, con virgole, a capo e apici
   *  doppiati dentro; tollera il BOM e i fine riga CRLF o CR; le righe vuote si saltano. */
  function csv(testo) {
    const t = String(testo == null ? '' : testo).replace(/^﻿/, '');
    const righe = [], avvisi = [];
    let campo = '', riga = [], apici = false, tra = false;       // tra: il campo è cominciato con un apice
    const campoFinito = () => { riga.push(campo); campo = ''; tra = false; };
    const rigaFinita = () => {
      if (!riga.length && campo === '' && !tra) return;          // riga vuota
      campoFinito(); righe.push(riga); riga = [];
    };
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (apici) {
        if (c === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else apici = false; }
        else campo += c;
      } else if (c === '"' && campo === '' && !tra) { apici = true; tra = true; }
      else if (c === ',') campoFinito();
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; rigaFinita(); }
      else campo += c;
    }
    if (apici) avvisi.push('Un campo fra apici non è chiuso: il file finisce lì.');
    rigaFinita();
    return { righe, avvisi };
  }

  const RE_DECIMALE = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
  const CONDIZIONI = ['digiuno', 'dopo_colazione', 'non_standard'];
  /** Gli stati di un giorno nel CSV. «sospeso»: registrazione interrotta su indicazione dell'utente; kcal e macronutrienti
   *  restano vuoti e il giorno non entra in medie, conteggi e deficit (le pesate e le misure del giorno valgono comunque). */
  const STATI = ['chiuso', 'in_corso', 'sospeso'];
  const PASTI = [['colazione', 'colazione_kcal'], ['pranzo', 'pranzo_kcal'], ['spuntini', 'spuntini_kcal'], ['cena', 'cena_kcal']];
  const eti = d => d.slice(8) + '/' + d.slice(5, 7);

  /** leggiCsv(testo, oggi) → { giorni, avvisi, colonne }. Le colonne si cercano per nome (le sconosciute si
   *  ignorano, quelle assenti valgono «dato assente»); campo vuoto → null; i numeri con parseFloat. */
  function leggiCsv(testo, oggi) {
    const { righe, avvisi } = csv(testo);
    if (!righe.length) return { giorni: [], avvisi: avvisi.concat('giornaliero.csv è vuoto.'), colonne: [] };
    const colonne = righe[0].map(c => c.trim().toLowerCase());
    const ix = nome => colonne.indexOf(nome);
    if (ix('data') < 0) throw new Error('In giornaliero.csv manca la colonna «data»: la prima riga deve essere l\'intestazione.');
    const per = new Map();
    righe.slice(1).forEach((r, k) => {
      const dove = 'riga ' + (k + 2);
      const testoDi = nome => { const i = ix(nome); const v = i < 0 || i >= r.length ? '' : r[i].trim(); return v === '' ? null : v; };
      const d = testoDi('data');
      if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d) || !valida(+d.slice(0, 4), +d.slice(5, 7), +d.slice(8))) { avvisi.push(dove + ': data non valida (' + (d || 'vuota') + '), riga ignorata.'); return; }
      const et = eti(d);
      const numero = nome => {
        const v = testoDi(nome);
        if (v == null) return null;
        if (!RE_DECIMALE.test(v)) { avvisi.push(et + ': «' + nome + '» non è un numero (' + v.slice(0, 20) + '), ignorato.'); return null; }
        return parseFloat(v);
      };
      let stato = (testoDi('stato') || '').toLowerCase();
      if (!STATI.includes(stato)) {
        if (stato) avvisi.push(et + ': stato «' + stato.slice(0, 20) + '» sconosciuto (valgono «chiuso», «in_corso» e «sospeso»).');
        stato = oggi && d >= oggi ? 'in_corso' : 'chiuso';
      }
      let cond = testoDi('peso_condizioni');
      if (cond != null) { cond = cond.toLowerCase(); if (!CONDIZIONI.includes(cond)) { avvisi.push(et + ': condizioni della pesata «' + cond.slice(0, 20) + '» sconosciute.'); cond = null; } }
      const g = {
        data: d, stato, kcal: numero('kcal'), soglia: numero('soglia_kcal'), tdee: numero('tdee_kcal'),
        carboidrati: numero('carboidrati_g'), proteine: numero('proteine_g'), grassi: numero('grassi_g'), fibra: numero('fibra_g'),
        pasti: {}, peso: numero('peso_kg'), pesoCondizioni: cond, pesoDigiuno: numero('peso_digiuno_stima_kg'),
        vita: numero('vita_cm'), collo: numero('collo_cm'), passi: numero('passi'), note: testoDi('note'),
      };
      for (const [nome, col] of PASTI) g.pasti[nome] = numero(col);
      if (stato === 'sospeso' && (g.kcal != null || g.carboidrati != null || g.proteine != null || g.grassi != null || g.fibra != null)) {
        avvisi.push(et + ': giorno «sospeso» con kcal o macronutrienti compilati: li ignoro, il giorno resta fuori da medie e conteggi.');
        g.kcal = g.carboidrati = g.proteine = g.grassi = g.fibra = null;
      }
      // la tendenza del peso: la stima a digiuno, altrimenti la pesata se è fatta a digiuno
      g.pesoTendenza = g.pesoDigiuno != null ? g.pesoDigiuno : g.peso != null && g.pesoCondizioni === 'digiuno' ? g.peso : null;
      g.deficit = stato === 'chiuso' && g.tdee != null && g.kcal != null ? g.tdee - g.kcal : null;
      // nomi con cui il cockpit conosce le stesse grandezze
      g.macro = { c: g.carboidrati, p: g.proteine, g: g.grassi, f: g.fibra };
      g.acqua = null; g.titolo = '';
      const noti = PASTI.map(x => g.pasti[x[0]]);
      if (stato === 'chiuso' && g.kcal != null && noti.every(v => v != null)) {
        const somma = noti.reduce((t, v) => t + v, 0);
        if (Math.abs(somma - g.kcal) > 2) avvisi.push(et + ': i pasti sommano ' + Math.round(somma) + ' kcal, il totale del giorno è ' + Math.round(g.kcal) + '.');
      }
      if (per.has(d)) avvisi.push(et + ': giorno scritto due volte, vale l\'ultimo.');
      per.set(d, g);
    });
    const giorni = [...per.values()].sort((a, b) => (a.data < b.data ? -1 : 1));
    return { giorni, avvisi, colonne };
  }

  /* i valori fissi di riferimento.md: righe stabili del tipo
   *   «… Peso di partenza 92 kg (20/11/2026, dichiarato; BMI ≈ 29,7). Obiettivo 76 kg (BMI ≈ 24,5), con perdita di ≈ 0,5 kg/settimana.»
   *   «- Soglia giornaliera 1900 kcal (mai sotto 1600 kcal); proteine 90-110 g/die; fibra 25-30 g/die; …» */
  function riferimentoMd(md) {
    const t = String(md || '').replace(/^﻿/, '');
    const o = { data: null, peso: null, pesoObiettivo: null, ritmo: null, bmiPartenza: null, bmiObiettivo: null, target: null, minimo: null, proteine: null, fibra: null };
    const bmi = x => { const m = x && x.match(new RegExp('BMI\\s*(?:≈|=|:)?\\s*' + N, 'i')); return m ? num(m[1]) : null; };
    let m = t.match(new RegExp('peso\\s+di\\s+partenza\\s*:?\\s*(?:≈\\s*)?' + N + '\\s*kg(?:\\s*\\(([^)]*)\\))?', 'i'));
    let resto = t;
    if (m) {
      o.peso = num(m[1]);
      const d = m[2] && data(m[2]);
      o.data = d ? d.iso : null;
      o.bmiPartenza = bmi(m[2]);
      resto = t.slice(m.index + m[0].length).split('\n')[0];
    }
    const ob = resto.match(new RegExp('\\bobiettivo\\s*:?\\s*(?:≈\\s*)?' + N + '\\s*kg(?:\\s*\\(([^)]*)\\))?', 'i')) || t.match(new RegExp('\\bpeso\\s+obiettivo\\s*:?\\s*(?:≈\\s*)?' + N + '\\s*kg(?:\\s*\\(([^)]*)\\))?', 'i'));
    if (ob) { o.pesoObiettivo = num(ob[1]); o.bmiObiettivo = bmi(ob[2]); }
    const rt = resto.match(new RegExp('perdita\\s+di\\s*(?:≈\\s*)?' + N + '\\s*kg\\s*\\/\\s*settimana', 'i')) || t.match(new RegExp(N + '\\s*kg\\s*(?:\\/|a\\s+|alla\\s+)settimana', 'i'));
    if (rt) o.ritmo = num(rt[1]);
    const so = t.match(new RegExp('soglia\\s+giornaliera\\s*:?\\s*(?:≈\\s*)?' + N + '\\s*kcal([^\\n]*)', 'i'));
    let riga = t;
    if (so) {
      o.target = num(so[1]);
      riga = so[0];
      const mn = so[2].match(new RegExp('mai\\s+sotto\\s*(?:≈\\s*)?' + N + '\\s*kcal', 'i'));
      if (mn) o.minimo = num(mn[1]);
    }
    const pr = riga.match(/proteine\s*:?\s*(\d{2,3})\s*[-–]\s*(\d{2,3})\s*g/i) || t.match(/proteine\s*:?\s*(\d{2,3})\s*[-–]\s*(\d{2,3})\s*g/i);
    if (pr) o.proteine = [+pr[1], +pr[2]];
    const fi = riga.match(/fibr[ae]\s*:?\s*(\d{2})\s*[-–]\s*(\d{2})\s*g/i) || t.match(/fibr[ae]\s*:?\s*(\d{2})\s*[-–]\s*(\d{2})\s*g/i);
    if (fi) o.fibra = [+fi[1], +fi[2]];
    return o;
  }

  const RE_GIORNO_MD = /^giorni\/(\d{4}-\d{2}-\d{2})\.md$/;
  const RE_SETTIMANE = /^settimane-(\d{4})\.md$/;
  const titoloDoc = (md, predefinito) => { const m = String(md || '').match(/^ {0,3}#[ \t]+(.+?)[ \t]*#*[ \t]*$/m); return m ? pulito(m[1]) : predefinito; };

  /**
   * leggiCartella(file, oggi, nomi) → il modello del diario.
   *   file: oggetto { 'giornaliero.csv': testo, 'riferimento.md': testo, 'giorni/2026-11-30.md': testo, … }
   *   nomi: (facoltativo) altri percorsi che esistono ma non sono ancora stati letti (i giorni scaricati su richiesta)
   * Con giornaliero.csv i numeri vengono da lì; senza, dal vecchio file unico diario-alimentare.md.
   */
  function leggiCartella(file, oggi, nomi) {
    file = file || {};
    const tutti = new Set(Object.keys(file).concat(nomi || []));
    const dettagli = [...tutti].map(p => { const m = p.match(RE_GIORNO_MD); return m ? { data: m[1], percorso: p } : null; }).filter(Boolean).sort((a, b) => (a.data < b.data ? 1 : -1));
    if (file['giornaliero.csv'] == null) {
      if (file['diario-alimentare.md'] == null) throw new Error('Nella cartella non trovo né giornaliero.csv né il vecchio diario-alimentare.md.');
      const m = leggi(file['diario-alimentare.md'], oggi);
      m.origine = 'md'; m.documenti = []; m.dettagli = dettagli;
      return m;
    }
    const c = leggiCsv(file['giornaliero.csv'], oggi);
    const avvisi = c.avvisi.slice();
    const giorni = c.giorni;
    const ultimaRiga = (campo) => { for (let i = giorni.length - 1; i >= 0; i--) if (giorni[i][campo] != null) return giorni[i][campo]; return null; };
    // il dispendio a gradini: un punto a ogni cambiamento di valore, letto riga per riga dal CSV
    const serie = [];
    for (const g of giorni) if (g.tdee != null && (!serie.length || serie[serie.length - 1].tdee !== g.tdee)) serie.push({ data: g.data, tdee: g.tdee, bmr: null });
    const md = file['riferimento.md'];
    const fisso = riferimentoMd(md);
    const vecchio = md ? riferimento([], md) : {};
    if (md == null) avvisi.push('Manca riferimento.md: peso di partenza, obiettivo e proteine non sono noti.');
    else {
      if (fisso.peso == null) avvisi.push('In riferimento.md non trovo «Peso di partenza … kg».');
      if (fisso.pesoObiettivo == null) avvisi.push('In riferimento.md non trovo «Obiettivo … kg».');
      if (fisso.target == null) avvisi.push('In riferimento.md non trovo «Soglia giornaliera … kcal»: vale la soglia dell\'ultimo giorno.');
    }
    // la statura, se non è scritta, si ricava dai due BMI dichiarati (peso / BMI = statura al quadrato)
    let statura = vecchio.statura || null;
    if (!statura) {
      const st = [[fisso.peso, fisso.bmiPartenza], [fisso.pesoObiettivo, fisso.bmiObiettivo]].filter(x => x[0] && x[1]).map(x => Math.sqrt(x[0] / x[1]));
      if (st.length) statura = Math.round(st.reduce((a, b) => a + b, 0) / st.length * 100) / 100;
    }
    const rif = {
      data: fisso.data, sesso: null, eta: null, statura, peso: fisso.peso, pesoObiettivo: fisso.pesoObiettivo, ritmo: fisso.ritmo,
      bmr: null, tdee: serie.length ? serie[serie.length - 1].tdee : null, target: fisso.target != null ? fisso.target : ultimaRiga('soglia'), minimo: fisso.minimo,
      proteine: fisso.proteine, fibra: fisso.fibra, idratazione: vecchio.idratazione || null,
      tdeeIniziale: serie.length ? serie[0].tdee : null, bmrIniziale: null, tdeeSerie: serie,
    };
    for (const g of giorni) g.soglia = g.soglia != null ? g.soglia : rif.target;
    const misure = [];
    for (const g of giorni) {
      if (g.peso == null && g.pesoDigiuno == null && g.vita == null && g.collo == null) continue;
      misure.push({ data: g.data, peso: g.peso, vita: g.vita, collo: g.collo, fonte: g.pesoCondizioni === 'non_standard' ? 'dichiarato' : 'misura', condizioni: g.pesoCondizioni, stimaDigiuno: g.pesoDigiuno, tendenza: g.pesoTendenza });
    }
    // i documenti da consultare: riferimento, riepiloghi settimanali (dal più recente), prodotti
    const documenti = [];
    if (md != null) documenti.push({ percorso: 'riferimento.md', titolo: titoloDoc(md, 'Riferimento'), md });
    [...tutti].filter(p => RE_SETTIMANE.test(p)).sort().reverse().forEach(p => documenti.push({ percorso: p, titolo: titoloDoc(file[p], 'Settimane ' + p.match(RE_SETTIMANE)[1]), md: file[p] != null ? file[p] : null }));
    if (tutti.has('prodotti.md')) documenti.push({ percorso: 'prodotti.md', titolo: titoloDoc(file['prodotti.md'], 'Prodotti'), md: file['prodotti.md'] != null ? file['prodotti.md'] : null });
    return { titolo: 'Diario alimentare', origine: 'csv', rif, sezioni: [], giorni, misure, avvisi, documenti, dettagli };
  }

  root.BiaDiario = { leggi, leggiCartella, leggiCsv, csv, riferimentoMd, indicatori, mediaPeriodo, tdeeAl, num, data, KCAL_PER_KG, MESI };
})(typeof window !== 'undefined' ? window : globalThis);
