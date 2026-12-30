/* Collaudo di link.js: schede, indirizzi, doppioni, tag, fusioni (dati inventati).
 * Aprire tests/test-link.html nel browser, oppure: node tests/test-link.js              */
(function (root) {
  'use strict';
  if (!root.BiaLink && typeof require === 'function') require('../link.js');
  const L = root.BiaLink;
  const casi = [];
  const caso = (nome, fn) => casi.push([nome, fn]);
  const uguale = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const T0 = Date.UTC(2026, 11, 30, 7, 10, 0);
  const s = (url, titolo, tag, o) => Object.assign({ id: url, url, titolo, per: 'guardare', tag: tag || [], nota: '', salvato: T0 }, o);

  /* ---- la scheda */
  const COMANDO = '---\ntitolo: Strato limite: una guida\nurl: https://esempio.it/strato-limite?utm_source=x\nper: Da studiare\nsalvato: 2026-12-30T08:10:00+01:00\n---\n';
  caso('scheda scritta dal Comando Rapido: titolo con i due punti, destinazione dal nome del menu, ora con il fuso', () => {
    const r = L.leggi(COMANDO, 'link/2026-12-30-081000.md');
    return [uguale(r, { url: 'https://esempio.it/strato-limite', titolo: 'Strato limite: una guida', per: 'studiare', tag: [], nota: '', salvato: T0 }), r];
  });
  caso('comporre e rileggere non cambia nulla (titolo con apici, due punti e accenti; appunto su più righe)', () => {
    const r = { url: 'https://esempio.it/a?b=1', titolo: 'Perché "vola": l\'ala #1', per: 'conservare', tag: ['aerodinamica', 'costruzioni aeronautiche'], nota: 'Prima riga.\n\n- un punto\n--- non è un recinto', salvato: T0 };
    return [uguale(L.leggi(L.componi(r)), r), L.componi(r)];
  });
  caso('la stessa scheda dà sempre lo stesso testo', () => L.componi(L.leggi(COMANDO)) === L.componi(L.leggi(L.componi(L.leggi(COMANDO)))));
  caso('un file con il solo indirizzo basta: titolo dall\'indirizzo, data dal nome del file', () => {
    const r = L.leggi('https://esempio.it/teoria-della-lastra-sottile.html\n', 'link/2026-12-30-081012.md');
    return [r.titolo === 'Teoria della lastra sottile' && r.per === 'guardare' && r.salvato === new Date(2026, 11, 30, 8, 10, 12).getTime(), r];
  });
  caso('«titolo, a capo, indirizzo» (come lo copiano molte app)', () => { const r = L.leggi('Vortici di estremità\nhttps://esempio.it/v1'); return [r.titolo === 'Vortici di estremità' && r.nota === '', r]; });
  caso('testo libero con un indirizzo in mezzo: il resto diventa l\'appunto', () => { const r = L.leggi('Da rileggere\nvedi https://esempio.it/v2, capitolo 3'); return [r.url === 'https://esempio.it/v2' && r.titolo === 'Da rileggere' && /capitolo 3/.test(r.nota), r]; });
  caso('titolo andato a capo nella scheda: si ricompone', () => L.leggi('---\ntitolo: Prima parte\nseconda parte\nurl: https://esempio.it/x\n---').titolo === 'Prima parte seconda parte');
  caso('data non leggibile («30 dicembre 2026 alle 08:10»): vale quella del nome del file', () => L.leggi('---\nurl: https://esempio.it/x\nsalvato: 30 dicembre 2026 alle 08:10\n---', 'link/2026-12-30-081012.md').salvato === new Date(2026, 11, 30, 8, 10, 12).getTime());
  caso('nessun indirizzo: non è un link', () => L.leggi('un promemoria qualsiasi') === null && L.leggi('') === null && L.leggi(null) === null);
  caso('indirizzi pericolosi rifiutati', () => ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'url: javascript:alert(1)'].every(x => L.pulisci(x) === null && L.leggi('---\nurl: ' + x + '\n---') === null));
  caso('CRLF, BOM e campi in inglese', () => { const r = L.leggi('\uFEFF---\r\ntitle: Titolo\r\nurl: https://esempio.it/x\r\ntags: A, b ; #C\r\n---\r\nnota\r\n'); return [r.titolo === 'Titolo' && uguale(r.tag, ['a', 'b', 'c']) && r.nota === 'nota', r]; });
  caso('tag scritti come elenco YAML', () => { const r = L.leggi('---\nurl: https://esempio.it/x\ntag:\n  - cfd\n  - turbolenza\n---'); return [uguale(r.tag, ['cfd', 'turbolenza']), r.tag]; });
  caso('destinazioni: parole diverse, stesso cassetto', () => uguale(['Da guardare', 'studiare', 'Conservati', 'da conservare', 'archivio', 'boh', ''].map(L.destinazione), ['guardare', 'studiare', 'conservare', 'conservare', 'conservare', 'guardare', 'guardare']));
  caso('nome del file: data, ora, quattro caratteri', () => /^2026-12-30-\d{6}-ab12\.md$/.test(L.nomeFile(T0, 'ab12')) && L.nomeFile(T0) !== L.nomeFile(T0));

  /* ---- indirizzi */
  caso('tracce tolte, parametri veri conservati', () => uguale(['https://esempio.it/a?utm_source=n&id=7&fbclid=z', 'https://esempio.it/a?gclid=1', 'https://esempio.it/a#:~:text=ciao', 'https://esempio.it/a?q=a%20b&x=1'].map(L.pulisci),
    ['https://esempio.it/a?id=7', 'https://esempio.it/a', 'https://esempio.it/a', 'https://esempio.it/a?q=a%20b&x=1']));
  caso('la punteggiatura che segue non è dell\'indirizzo, la parentesi che vi è aperta sì', () => uguale(['(https://esempio.it/a).', 'https://it.wikipedia.org/wiki/Portanza_(fisica)', '«https://esempio.it/b»,'].map(L.trovaIndirizzo), ['https://esempio.it/a', 'https://it.wikipedia.org/wiki/Portanza_(fisica)', 'https://esempio.it/b']));
  caso('indirizzo scritto senza https', () => L.pulisci('esempio.it/pagina') === 'https://esempio.it/pagina' && L.pulisci('due parole') === null && L.pulisci('parola') === null);
  caso('nome utente e parola d\'ordine non entrano nel segnalibro', () => L.pulisci('https://io:segreta@esempio.it/a') === 'https://esempio.it/a');
  caso('stessa pagina: www, http, barra finale, ordine dei parametri, sezione, tracce', () => { const k = ['https://www.esempio.it/a/?x=1&y=2', 'http://esempio.it/a?y=2&x=1#sezione', 'https://esempio.it/a?x=1&utm_medium=m&y=2'].map(L.chiaveUrl); return [new Set(k).size === 1, k]; });
  caso('pagine diverse restano diverse', () => new Set(['https://esempio.it/a', 'https://esempio.it/b', 'https://esempio.it/a?id=1', 'https://app.esempio.it/#/uno', 'https://app.esempio.it/#/due', 'https://esempio.it/A'].map(L.chiaveUrl)).size === 6);
  caso('YouTube: lo stesso video in tutte le sue forme', () => { const k = ['https://www.youtube.com/watch?v=AbC_123&t=30s', 'https://youtu.be/AbC_123?si=xyz', 'https://m.youtube.com/watch?v=AbC_123&feature=share', 'https://www.youtube.com/shorts/AbC_123'].map(L.chiaveUrl); return [new Set(k).size === 1, k]; });
  caso('Wikipedia: versione per telefono', () => L.chiaveUrl('https://it.m.wikipedia.org/wiki/Portanza') === L.chiaveUrl('https://it.wikipedia.org/wiki/Portanza'));
  caso('titolo dall\'indirizzo, o il sito se non dice nulla', () => uguale(['https://esempio.it/blog/la-polare-del-velivolo/', 'https://www.esempio.it/', 'https://esempio.it/12345', 'https://esempio.it/%E0%A4%A'].map(L.titoloDa).slice(0, 3), ['La polare del velivolo', 'esempio.it', 'esempio.it']));

  /* ---- doppioni e fusioni */
  caso('doppioni: resta la scheda più vecchia, con tutti i tag e gli appunti e l\'ultima destinazione', () => {
    const a = s('https://esempio.it/a', 'Titolo vero', ['cfd'], { id: 'a', nota: 'uno', salvato: 1 }), b = s('http://www.esempio.it/a/', 'A', ['ala'], { id: 'b', nota: 'due', per: 'studiare', salvato: 2 });
    const g = L.doppioni([b, a, s('https://esempio.it/z', 'Z')]), u = L.unisciDoppioni(g[0]);
    return [g.length === 1 && u.resta === a && uguale(u.via, [b]) && uguale(u.campi, { url: 'https://esempio.it/a', titolo: 'Titolo vero', per: 'studiare', tag: ['cfd', 'ala'], nota: 'uno\n\ndue', salvato: 1 }), u];
  });
  caso('gemello: riconosce un link già salvato', () => { const v = [s('https://youtu.be/AbC', 'V')]; return L.gemello(v, 'https://www.youtube.com/watch?v=AbC') === v[0] && L.gemello(v, 'https://esempio.it') === null && L.gemello(v, 'boh') === null; });
  caso('modifiche su campi diversi: valgono tutte e due', () => { const b = s('https://esempio.it/a', 'A', ['x']), q = Object.assign({}, b, { per: 'studiare' }), l = Object.assign({}, b, { titolo: 'B', tag: ['x', 'y'] }); const r = L.fondi(b, q, l); return [r.per === 'studiare' && r.titolo === 'B' && uguale(r.tag, ['x', 'y']), r]; });
  caso('stesso campo cambiato da due parti: tag sommati, appunti accostati, destinazione di qui', () => { const b = s('https://esempio.it/a', 'A', ['x']), q = Object.assign({}, b, { per: 'studiare', tag: ['x', 'q'], nota: 'qui' }), l = Object.assign({}, b, { per: 'conservare', tag: ['x', 'l'], nota: 'là' }); const r = L.fondi(b, q, l); return [r.per === 'studiare' && uguale(r.tag, ['x', 'q', 'l']) && r.nota === 'là\n\nqui', r]; });
  caso('un tag tolto da una parte resta tolto', () => { const b = s('https://esempio.it/a', 'A', ['x', 'y']), q = Object.assign({}, b, { tag: ['x'] }), l = Object.assign({}, b, { tag: ['x', 'y', 'z'] }); const r = L.fondi(b, q, l); return [uguale(r.tag, ['x', 'z']), r.tag]; });
  caso('uguali: conta il contenuto, non l\'identità', () => { const a = s('https://esempio.it/a', 'A', ['x']); return L.uguali(a, Object.assign({}, a, { id: 'altro' })) && !L.uguali(a, Object.assign({}, a, { nota: 'n' })) && !L.uguali(a, null); });

  /* ---- tag */
  const ARCHIVIO = [s('https://aero.esempio.it/1', 'Turbolenza e strato limite', ['cfd', 'turbolenza']), s('https://aero.esempio.it/2', 'Modelli LES', ['cfd']), s('https://ricette.esempio.it/1', 'Pane', ['cucina']), s('https://altro.esempio.it', 'Il longherone alare', ['costruzioni aeronautiche'])];
  caso('tag suggeriti: quelli già usati, dal titolo e dal sito', () => { const r = L.suggerisci(s('https://aero.esempio.it/9', 'La turbolenza di parete'), ARCHIVIO); return [r[0] === 'turbolenza' && r.includes('cfd') && !r.includes('cucina'), r]; });
  caso('tag di due parole: servono tutte e due', () => L.suggerisci(s('https://nuovo.it/x', 'Appunti di costruzioni aeronautiche'), ARCHIVIO)[0] === 'costruzioni aeronautiche' && !L.suggerisci(s('https://nuovo.it/x', 'Costruzioni navali'), ARCHIVIO).includes('costruzioni aeronautiche'));
  caso('genere del sito e PDF', () => uguale([L.suggerisci(s('https://youtu.be/abc', 'Prova'), []), L.suggerisci(s('https://github.com/x/y', 'y'), []), L.suggerisci(s('https://esempio.it/dispensa.pdf', 'Dispensa'), [])], [['video'], ['codice'], ['pdf']]));
  caso('non suggerisce i tag che ci sono già, né più del richiesto', () => { const r = s('https://aero.esempio.it/9', 'Turbolenza', ['cfd']); return !L.suggerisci(r, ARCHIVIO).includes('cfd') && L.suggerisci(r, ARCHIVIO, 1).length <= 1; });
  caso('archivio vuoto e sito sconosciuto: nessun suggerimento inventato', () => uguale(L.suggerisci(s('https://esempio.it/x', 'Una pagina nuova'), []), []));
  caso('una parola del titolo si propone solo se torna in almeno altri due titoli', () => { const a = [s('https://a.it/1', 'Il longherone alare'), s('https://b.it/2', 'Peso del longherone')], n = s('https://c.it/3', 'Un longherone in legno'); return uguale(L.suggerisci(n, a), ['longherone']) && uguale(L.suggerisci(n, a.slice(1)), []); });
  caso('tag puliti: minuscole, senza cancelletto, senza doppioni', () => uguale(L.elencoTag(' #CFD, cfd;  Volo  a vela ,'), ['cfd', 'volo a vela']));

  /* ---- ricerca */
  caso('ricerca: tutte le parole, accenti indifferenti, anche in tag e appunti', () => { const v = [s('https://a.it', 'Perché l\'ala vola', ['volo'], { nota: 'Città' }), s('https://b.it', 'Ala', [])]; return L.filtra(v, { q: 'perche vola' }).length === 1 && L.filtra(v, { q: 'ALA' }).length === 2 && L.filtra(v, { q: 'citta' }).length === 1 && L.filtra(v, { q: '#volo' }).length === 1 && L.filtra(v, { q: 'ala zeppelin' }).length === 0; });
  caso('filtro: destinazione e tag insieme', () => L.filtra(ARCHIVIO, { tag: ['cfd', 'turbolenza'] }).length === 1 && L.filtra(ARCHIVIO, { per: 'studiare' }).length === 0);
  caso('tag contati dal più usato', () => uguale(L.conta(ARCHIVIO).slice(0, 2), [['cfd', 2], ['costruzioni aeronautiche', 1]]));

  let ok = 0;
  const righe = [];
  for (const [nome, fn] of casi) {
    let esito, extra;
    try { const r = fn(); esito = Array.isArray(r) ? !!r[0] : !!r; extra = Array.isArray(r) ? r[1] : undefined; } catch (e) { esito = false; extra = String(e && e.stack || e); }
    if (esito) ok++;
    righe.push({ nome, esito, extra });
  }
  const riassunto = ok === casi.length ? 'Tutte le ' + casi.length + ' prove superate.' : (casi.length - ok) + ' prove fallite su ' + casi.length + '.';
  if (typeof document !== 'undefined') {
    document.getElementById('esito').textContent = riassunto;
    document.getElementById('esito').className = ok === casi.length ? 'ok' : 'ko';
    for (const r of righe) { const li = document.createElement('li'); li.className = r.esito ? 'ok' : 'ko'; li.textContent = (r.esito ? '✓ ' : '✗ ') + r.nome; if (!r.esito && r.extra !== undefined) { const p = document.createElement('pre'); p.textContent = JSON.stringify(r.extra, null, 1); li.appendChild(p); } document.getElementById('elenco').appendChild(li); }
  } else {
    for (const r of righe) if (!r.esito) console.log('✗ ' + r.nome, r.extra === undefined ? '' : JSON.stringify(r.extra));
    console.log(riassunto);
    if (ok !== casi.length) process.exitCode = 1;
  }
})(typeof window !== 'undefined' ? window : globalThis);
