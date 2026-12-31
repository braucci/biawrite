/* BiaWrite — link.js
 * Il motore dei segnalibri: legge e scrive la scheda di un link, ripulisce gli indirizzi, riconosce i doppioni,
 * suggerisce i tag, fonde le modifiche fatte su due dispositivi. Funzioni pure: non tocca né la pagina né la rete,
 * e si collauda da solo (tests/test-link.js).
 *
 * Un link è un file di testo nella cartella link/ del repository privato:
 *
 *     ---
 *     titolo: Il titolo della pagina
 *     url: https://esempio.it/pagina
 *     per: guardare            (guardare, studiare, conservare)
 *     tag: aerodinamica, cfd
 *     salvato: 2026-12-30T08:10:00+01:00
 *     ---
 *
 *     Un appunto facoltativo.
 *
 * Il lettore è di manica larga, perché un file si può scrivere anche a mano, da GitHub: basta che nel testo ci sia un
 * indirizzo. Un file per link: due dispositivi che salvano nello stesso momento non si pestano i piedi.
 * © B. Raucci — licenza MIT
 */
(function (root) {
  'use strict';

  const PER = ['guardare', 'studiare', 'conservare'];
  const NOMI = { guardare: 'Da guardare', studiare: 'Da studiare', conservare: 'Conservati' };
  const MAX_TITOLO = 300, MAX_TAG = 40, MAX_NOTA = 20000;

  const riga = s => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim();
  const due = n => String(n).padStart(2, '0');

  /* ------------------------------------------------------------ indirizzi */
  /* Parametri che servono solo a tracciare chi clicca: tolti, la pagina è la stessa. */
  const TRACCE = /^(?:utm_\w+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|yclid|twclid|ttclid|igshid|igsh|mc_cid|mc_eid|mkt_tok|_hsenc|_hsmi|vero_id|oly_anon_id|oly_enc_id|ref_src|ref_url|cmpid|at_medium|at_campaign|spm|srsltid)$/i;
  const YOUTUBE = /(?:^|\.)(?:youtube\.com|youtube-nocookie\.com|youtu\.be)$/i;

  /** Il primo indirizzo http(s) in un testo, senza la punteggiatura che lo segue. */
  function trovaIndirizzo(testo) {
    const m = String(testo || '').match(/https?:\/\/[^\s<>"'«»]+/i);
    if (!m) return null;
    let u = m[0];
    for (;;) {
      if (/[.,;:!?]$/.test(u)) { u = u.slice(0, -1); continue; }
      if (/[)\]}]$/.test(u)) {                                       // la parentesi chiusa è dell'indirizzo solo se vi è aperta
        const c = u.slice(-1), a = { ')': '(', ']': '[', '}': '{' }[c];
        if (u.split(c).length > u.split(a).length) { u = u.slice(0, -1); continue; }
      }
      return u;
    }
  }

  /** L'indirizzo da conservare: valido, http o https, senza tracce. Accetta anche «esempio.it/pagina». Altrimenti null. */
  function pulisci(testo) {
    let t = String(testo || '').trim();
    const trovato = trovaIndirizzo(t);
    if (trovato) t = trovato;
    else if (/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/i.test(t)) t = 'https://' + t;
    else return null;
    let u;
    try { u = new URL(t); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return null;
    u.username = ''; u.password = '';                                // mai credenziali dentro un segnalibro
    const via = [...u.searchParams.keys()].filter(k => TRACCE.test(k) || (YOUTUBE.test(u.hostname) && /^(?:si|feature|pp|ab_channel)$/i.test(k)));
    if (via.length) { via.forEach(k => u.searchParams.delete(k)); if (![...u.searchParams.keys()].length) u.search = ''; }
    if (/:~:/.test(u.hash)) u.hash = u.hash.replace(/:~:.*$/, '');      // «evidenzia questo testo» di Chrome e Safari
    let s = u.href;
    if (/#$/.test(s)) s = s.slice(0, -1);
    return s;
  }

  const sito = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };

  /** Due indirizzi con la stessa chiave portano alla stessa pagina: http o https, con o senza «www», barra finale,
   *  ordine dei parametri, sezione della pagina, versione per telefono; per YouTube conta il video. */
  function chiaveUrl(url) {
    const p = pulisci(url);
    if (!p) return null;
    const u = new URL(p);
    let h = u.hostname.replace(/^www\./, '');
    if (YOUTUBE.test(h)) {
      const v = h.endsWith('youtu.be') ? u.pathname.slice(1).split('/')[0] : u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/) || [])[1];
      if (v) return 'youtube:' + v;
      h = h.replace(/^m\./, '');
    }
    h = h.replace(/^([a-z-]+)\.m\.(wikipedia\.org)$/, '$1.$2');
    const par = [...u.searchParams].map(([k, v]) => k + '=' + v).sort().join('&');
    const ancora = /^#(?:!|\/)/.test(u.hash) ? u.hash : '';             // le app a pagina unica tengono lì il percorso
    return h + (u.port ? ':' + u.port : '') + u.pathname.replace(/\/+$/, '') + (par ? '?' + par : '') + ancora;
  }

  /** Un titolo leggibile ricavato dall'indirizzo, quando quello della pagina non c'è. */
  function titoloDa(url) {
    let u;
    try { u = new URL(url); } catch (e) { return riga(url); }
    let pezzo = u.pathname.split('/').filter(Boolean).pop() || '';
    try { pezzo = decodeURIComponent(pezzo); } catch (e) { /* codifica rotta: resta com'è */ }
    pezzo = pezzo.replace(/\.(?:html?|php|aspx?|pdf)$/i, '').replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!/[a-zà-ú]{3}/i.test(pezzo) || /^(?:index|home|watch|default|view|article|item)$/i.test(pezzo)) return sito(url);
    return pezzo.charAt(0).toUpperCase() + pezzo.slice(1);
  }

  /* ------------------------------------------------------------ tag e destinazione */
  const tagPulito = t => riga(t).replace(/^#+/, '').replace(/[,;]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, MAX_TAG).trim();
  function elencoTag(x) {
    const visti = new Set();
    for (const t of Array.isArray(x) ? x : String(x || '').replace(/^\s*\[|\]\s*$/g, '').split(/[,;\n]/)) {
      const p = tagPulito(String(t).replace(/^\s*["']|["']\s*$/g, ''));
      if (p) visti.add(p);
    }
    return [...visti];
  }
  function destinazione(x) {
    const t = riga(x).toLowerCase();
    if (/studi/.test(t)) return 'studiare';
    if (/conserv|archivi|tener|tieni/.test(t)) return 'conservare';
    return 'guardare';
  }

  /* ------------------------------------------------------------ la scheda di un link */
  const CHIAVI = { titolo: 'titolo', title: 'titolo', nome: 'titolo', url: 'url', indirizzo: 'url', link: 'url', per: 'per', destinazione: 'per', stato: 'per',
    tag: 'tag', tags: 'tag', etichette: 'tag', salvato: 'salvato', data: 'salvato', date: 'salvato' };
  const RE_CHIAVE = /^\s*([a-z]+)\s*:\s?(.*)$/i;
  const senzaApici = v => { v = v.trim(); if (/^".*"$/.test(v) && v.length > 1) { try { return String(JSON.parse(v)); } catch (e) { return v.slice(1, -1); } } return v; };

  /** La data nel nome del file: 2026-12-30-081012… (ora del dispositivo che ha salvato). */
  function dataDalNome(percorso) {
    const m = String(percorso || '').match(/(\d{4})-(\d{2})-(\d{2})(?:[-T ](\d{2})[.:]?(\d{2})[.:]?(\d{2})?)?/);
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 12), +(m[5] || 0), +(m[6] || 0)).getTime();
    return isNaN(d) ? null : d;
  }

  /** leggi(testo, percorso, ora) → { url, titolo, per, tag, nota, salvato } oppure null se non c'è nessun indirizzo. */
  function leggi(testo, percorso, ora) {
    const righe = String(testo == null ? '' : testo).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
    const c = {};
    let i = 0, ultima = null, corpo;
    while (i < righe.length && !righe[i].trim()) i++;
    const recinto = /^---\s*$/.test(righe[i] || '');
    if (recinto) {
      i++;
      for (; i < righe.length && !/^---\s*$/.test(righe[i]); i++) {
        const m = righe[i].match(RE_CHIAVE), k = m && CHIAVI[m[1].toLowerCase()];
        if (k && !(k in c)) { c[k] = m[2]; ultima = k; }
        else if (ultima === 'titolo' || ultima === 'tag') c[ultima] += (ultima === 'tag' ? ', ' + righe[i].replace(/^\s*-\s*/, '') : ' ' + righe[i]);     // un titolo andato a capo, un elenco di tag
      }
      corpo = righe.slice(i + 1).join('\n');
    } else {
      for (; i < righe.length; i++) {
        const m = righe[i].match(RE_CHIAVE), k = m && CHIAVI[m[1].toLowerCase()];
        if (!k || k in c) break;
        c[k] = m[2];
      }
      corpo = righe.slice(i).join('\n');
    }
    let url = pulisci(senzaApici(c.url || ''));
    if (!url) {                                                       // nessun campo url: il primo indirizzo del testo
      const t = trovaIndirizzo(corpo) || trovaIndirizzo(righe.join('\n'));
      url = t && pulisci(t);
      if (!url) return null;
      const k = corpo.indexOf(t);
      if (k >= 0) {
        const prima = corpo.slice(0, k).trim(), dopo = corpo.slice(k + t.length).trim();
        if (!c.titolo && prima) { const r = prima.split('\n'); c.titolo = r.shift(); corpo = (r.join('\n').trim() + '\n\n' + dopo).trim(); }
        else corpo = (prima + '\n\n' + dopo).trim();
      }
    }
    let titolo = riga(senzaApici(c.titolo || ''));
    if (!titolo || pulisci(titolo) === url) titolo = titoloDa(url);
    const quando = Date.parse(riga(senzaApici(c.salvato || '')));
    return { url, titolo: titolo.slice(0, MAX_TITOLO), per: destinazione(senzaApici(c.per || '')), tag: elencoTag(c.tag || ''),
      nota: corpo.trim().slice(0, MAX_NOTA), salvato: isNaN(quando) ? dataDalNome(percorso) || ora || Date.now() : quando };
  }

  /** Il testo del file: sempre nella stessa forma, così due schede uguali danno lo stesso testo. */
  function componi(r) {
    const t = riga(r.titolo) || titoloDa(r.url);
    const titolo = /[:#"'\[\]{}&*!|>%@`\\]|^[-?,\s]/.test(t) ? JSON.stringify(t) : t;      // resta leggibile anche per chi si aspetta YAML
    return '---\ntitolo: ' + titolo + '\nurl: ' + r.url + '\nper: ' + (PER.includes(r.per) ? r.per : 'guardare') + '\ntag: ' + elencoTag(r.tag).join(', ') +
      '\nsalvato: ' + new Date(r.salvato).toISOString() + '\n---\n' + (r.nota && r.nota.trim() ? '\n' + r.nota.trim() + '\n' : '');
  }
  const campi = r => ({ url: r.url, titolo: r.titolo, per: r.per, tag: elencoTag(r.tag), nota: (r.nota || '').trim(), salvato: r.salvato });
  const uguali = (a, b) => !!a && !!b && componi(a) === componi(b);

  /** Un nome di file che non si ripete: data e ora, più quattro caratteri a caso. */
  function nomeFile(ms, caso) {
    const d = new Date(ms);
    return d.getFullYear() + '-' + due(d.getMonth() + 1) + '-' + due(d.getDate()) + '-' + due(d.getHours()) + due(d.getMinutes()) + due(d.getSeconds()) + '-' +
      (caso || Math.random().toString(36).slice(2, 6).padEnd(4, '0')) + '.md';
  }

  /* ------------------------------------------------------------ fusioni */
  const unione = (a, b) => elencoTag([...(a || []), ...(b || [])]);
  function uniscoNote(a, b) {
    a = (a || '').trim(); b = (b || '').trim();
    if (!a || b.includes(a)) return b;
    if (!b || a.includes(b)) return a;
    return a + '\n\n' + b;
  }
  /** Lo stesso link cambiato qui e altrove, partendo da `base` (l'ultima versione comune): campo per campo vale chi
   *  l'ha cambiato; se l'hanno cambiato tutti e due i tag si sommano, gli appunti si accostano, il resto lo decide `qui`. */
  function fondi(base, qui, la) {
    if (!base) return Object.assign(campi(qui), { tag: unione(qui.tag, la.tag), nota: uniscoNote(la.nota, qui.nota), salvato: Math.min(qui.salvato, la.salvato) });
    const b = campi(base), q = campi(qui), l = campi(la), r = {};
    for (const k of ['url', 'titolo', 'per', 'salvato']) r[k] = q[k] === b[k] ? l[k] : q[k];
    r.nota = q.nota === b.nota ? l.nota : l.nota === b.nota ? q.nota : uniscoNote(l.nota, q.nota);
    r.tag = elencoTag([...q.tag, ...l.tag]).filter(t => !b.tag.includes(t) || (q.tag.includes(t) && l.tag.includes(t)));      // tolto da uno, tolto
    return r;
  }
  /** Lo stesso indirizzo salvato più volte: resta la scheda più vecchia con tutti i tag e gli appunti; la destinazione è
   *  quella scelta per ultima. `voci`: schede con la stessa chiave. → { resta, via, campi } */
  function unisciDoppioni(voci) {
    const o = voci.slice().sort((a, b) => a.salvato - b.salvato || (String(a.id) < String(b.id) ? -1 : 1));
    const resta = o[0], ultimo = o[o.length - 1];
    let tag = [], nota = '';
    for (const v of o) { tag = unione(tag, v.tag); nota = uniscoNote(nota, v.nota); }
    const conTitolo = o.find(v => v.titolo && v.titolo !== titoloDa(v.url)) || resta;
    return { resta, via: o.slice(1), campi: { url: resta.url, titolo: conTitolo.titolo, per: ultimo.per, tag, nota, salvato: resta.salvato } };
  }
  /** I gruppi di schede che portano alla stessa pagina (solo quelli con più di una). */
  function doppioni(voci) {
    const m = new Map();
    for (const v of voci) { const k = chiaveUrl(v.url); if (!k) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(v); }
    return [...m.values()].filter(g => g.length > 1);
  }
  function gemello(voci, url) {
    const k = chiaveUrl(url);
    return k ? voci.find(v => chiaveUrl(v.url) === k) || null : null;
  }

  /* ------------------------------------------------------------ tag suggeriti */
  const VUOTE = new Set(('alla alle allo agli anche ancora avere bene che chi ciò coi col come con cosa così cui dal dalla dalle dallo dagli degli dei del della delle dello dentro dopo dove due ecco era essere ' +
    'fare fino fra già gli guida home il in introduzione la le lo loro ma meno molto nei nel nella nelle nello negli noi non nostro nuova nuovo ogni oltre pagina parte per perché più poi prima primo quale quando quanto quella quello questa ' +
    'queste questi questo qui sempre senza sia sito solo sono sopra sotto stato sua sue sugli sui sul sulla sulle sullo suo tra tre tutte tutti tutto una uno vedi versione video voi ' +
    'about after all and are best but can does for from has have how into its just like more most new not one our out over part should some than that the their them then there these they this use using was were what when where which who why will with you your ' +
    'page index html www http https com org net').split(' '));
  const parole = t => (String(t || '').toLowerCase().match(/[a-zà-ú0-9][a-zà-ú0-9+#-]{2,}/g) || []).filter(p => !VUOTE.has(p) && !/^\d+$/.test(p));
  const GENERI = [[YOUTUBE, 'video'], [/(?:^|\.)vimeo\.com$/, 'video'], [/(?:^|\.)(?:github\.com|gitlab\.com)$/, 'codice'], [/(?:^|\.)stackoverflow\.com$/, 'codice'],
    [/(?:^|\.)(?:arxiv\.org|doi\.org|ntrs\.nasa\.gov|sciencedirect\.com|jstor\.org|researchgate\.net)$/, 'articolo'], [/(?:^|\.)wikipedia\.org$/, 'enciclopedia']];

  /** Fino a `quanti` tag per una scheda: quelli che hai già usato le cui parole compaiono nel titolo o nell'indirizzo,
   *  quelli dati agli altri link dello stesso sito, il genere del sito e le parole che tornano almeno in altri due titoli. */
  function suggerisci(r, tutte, quanti) {
    const punti = new Map(), dai = (t, p) => { t = tagPulito(t); if (t) punti.set(t, (punti.get(t) || 0) + p); };
    const s = sito(r.url), k = chiaveUrl(r.url), altre = (tutte || []).filter(v => v !== r && chiaveUrl(v.url) !== k);
    let via = '';
    try { via = decodeURIComponent(new URL(r.url).pathname); } catch (e) { /* codifica rotta */ }
    const qui = new Set(parole(r.titolo + ' ' + via.replace(/[-_/.]+/g, ' ')));
    const uso = new Map();
    for (const v of altre) for (const t of v.tag || []) uso.set(t, (uso.get(t) || 0) + 1);
    for (const [t, n] of uso) { const p = parole(t); if (p.length && p.every(x => qui.has(x))) dai(t, 6 + Math.min(n, 5) / 5); }
    const delSito = altre.filter(v => sito(v.url) === s);
    const sulSito = new Map();
    for (const v of delSito) for (const t of v.tag || []) sulSito.set(t, (sulSito.get(t) || 0) + 1);
    for (const [t, n] of sulSito) if (n / delSito.length >= .34) dai(t, 2 + 2 * n / delSito.length);
    for (const [re, t] of GENERI) if (re.test(s)) dai(t, 2.5);
    if (/\.pdf$/i.test(via)) dai('pdf', 2.5);
    const nel = new Map();                                          // parole del titolo che ricorrono nei titoli degli altri link
    for (const v of altre) for (const p of new Set(parole(v.titolo))) if (p.length > 4 && qui.has(p)) nel.set(p, (nel.get(p) || 0) + 1);
    for (const [p, n] of nel) if (n > 1 && !parole(s.replace(/\./g, ' ')).includes(p)) dai(p, 1 + Math.min(n, 5) / 5);
    const gia = new Set(elencoTag(r.tag));
    return [...punti].filter(([t]) => !gia.has(t)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, quanti || 4).map(x => x[0]);
  }

  /* ------------------------------------------------------------ ricerca */
  const piano = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  /** Tutte le parole cercate devono comparire (titolo, indirizzo, tag, appunto; accenti indifferenti); tutti i tag scelti devono esserci. */
  function filtra(voci, f) {
    f = f || {};
    const q = piano(f.q).split(/\s+/).filter(Boolean), tag = f.tag || [];
    return voci.filter(v => {
      if (f.per && v.per !== f.per) return false;
      if (tag.some(t => !(v.tag || []).includes(t))) return false;
      if (!q.length) return true;
      const t = piano(v.titolo + ' ' + v.url + ' ' + (v.tag || []).map(x => '#' + x).join(' ') + ' ' + v.nota);
      return q.every(p => t.includes(p));
    });
  }
  /** I tag di un elenco, dal più usato: [[tag, quante volte], …]. */
  function conta(voci) {
    const m = new Map();
    for (const v of voci) for (const t of v.tag || []) m.set(t, (m.get(t) || 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  }

  root.BiaLink = { PER, NOMI, leggi, componi, campi, uguali, pulisci, chiaveUrl, trovaIndirizzo, sito, titoloDa, elencoTag, tagPulito, destinazione, nomeFile, fondi, unisciDoppioni, doppioni, gemello, suggerisci, filtra, conta };
})(typeof window !== 'undefined' ? window : globalThis);
