/* Collaudo 14 — il diario a più file (1.10.0): giornaliero.csv, riferimento.md, giorni/, settimane, prodotti.
 * Lettura della cartella (campo di scelta e cartella ricordata), numeri del CSV, giornata in corso a parte, peso con
 * tendenza, pasti, dettaglio del giorno, documenti, ripiego sul vecchio file, sincronizzazione file per file. */
import { chromium, servi, pausa, finche, verifica, esito, RADICE, AVVIO, piatta, GitHubFinto, dispositivo, collega, attendiOk, cartellaDiario } from './lib.mjs';
import { diarioFinto } from './diario-finto.mjs';
import { PACCHETTO, CSV_TXT, CSV_2, MD_2 } from './diario-cartella.mjs';

const PORTA = 8790, URL_ = 'http://localhost:' + PORTA + '/';
const srv = await servi(RADICE, PORTA);
const br = await chromium.launch(AVVIO);
const errori = [];
const it0 = v => Math.round(v).toLocaleString('it-IT');                    // come li scrive il browser: 1529 o 1.529, secondo la lingua
const vista = p => p.evaluate(() => document.querySelector('#app').dataset.vista);
const senzaFSA = ctx => ctx.addInitScript(() => { window.showOpenFilePicker = undefined; window.showDirectoryPicker = undefined; });
const avviso = (p, re) => p.evaluate(r => [...document.querySelectorAll('#avvisi .avviso')].some(a => new RegExp(r).test(a.textContent)), re.source);
/* sceglie un giorno dal calendario, andando al suo mese se serve */
const vaiAl = async (pg, d) => {
  const b = pg.locator('.dz-cal button.gc[data-giorno="' + d + '"]');
  for (let i = 0; i < 3 && !(await b.count()); i++) {
    const qui = await pg.evaluate(() => document.querySelector('.dz-cal button.gc')?.dataset.giorno || '');
    await pg.click('.dz-cal [data-a="mese"][data-v="' + (d < qui ? '-1' : '1') + '"]'); await pausa(80);
  }
  await b.click(); await pausa(200);
};
const apriDiario = async p => { await p.evaluate(() => BiaWrite.comando('diario')); await finche(() => p.evaluate(() => document.querySelector('#app').dataset.vista === 'diario' && !!document.querySelector('.dz-andamento svg'))); };
const carica = (p, voci) => p.evaluate(async ([v, m]) => BiaCruscotto.impostaCartella(v, { origine: 'file', modificato: m }), [voci, Date.parse('2026-12-01T09:30:00')]);

/* ------------------------------------------------------------------ A. i numeri e il cockpit */
console.log('A. La cartella letta: numeri del CSV');
const ctxA = await br.newContext({ viewport: { width: 1240, height: 900 }, serviceWorkers: 'block' });
await piatta(ctxA); await senzaFSA(ctxA);
const p = await ctxA.newPage();
p.on('pageerror', e => errori.push(e.message));
await p.goto(URL_);
await p.click('#solo-locale');
await finche(() => p.evaluate(() => document.querySelector('#app').dataset.vista === 'bacheca'));
await carica(p, PACCHETTO);
await apriDiario(p);
const m = await p.evaluate(() => {
  const M = BiaCruscotto.modello, D = BiaDiario, g = d => M.giorni.find(x => x.data === d), I = BiaCruscotto.indicatori;
  return { origine: M.origine, n: M.giorni.length, chiusi: I.chiusi, d30: g('2026-11-30').deficit, d20: g('2026-11-20').deficit, st1: g('2026-12-01').stato, def1: g('2026-12-01').deficit,
    sp26: g('2026-11-26').pasti.spuntini, sp1: g('2026-12-01').pasti.spuntini, pr1: g('2026-12-01').pasti.pranzo, pd30: g('2026-11-30').pesoDigiuno, p1: g('2026-12-01').peso, c1: g('2026-12-01').pesoCondizioni,
    media: D.mediaPeriodo(M, 'kcal', '2026-11-23', '2026-11-29'), tdee: M.rif.tdee, gradini: M.rif.tdeeSerie.length, mediaKcal: I.mediaKcal, cum: I.deficitCumulato, sotto: I.sottoSoglia,
    statura: M.rif.statura, target: M.rif.target, pesoIn: M.rif.peso, ob: M.rif.pesoObiettivo, prot: M.rif.proteine, fibra: M.rif.fibra, nota20: g('2026-11-20').note, doc: M.documenti.map(x => x.percorso), dett: M.dettagli.map(x => x.data) };
});
verifica(m.origine === 'csv' && m.n === 12 && m.chiusi === 11, '12 giorni letti dal CSV, 11 chiusi e uno in corso', m);
verifica(m.d30 === 784 && m.d20 === 715, 'deficit: 784 il 30/11 e 715 il 20/11 (dispendio della riga meno le calorie)', { d30: m.d30, d20: m.d20 });
verifica(Math.abs(m.media.valore - 1519.4286) < 0.001 && m.media.giorni === 7, 'media delle calorie dal 23 al 29/11: 1519,4 su 7 giorni chiusi', m.media);
verifica(m.st1 === 'in_corso' && m.def1 === null && Math.abs(m.mediaKcal - 16822 / 11) < 1e-9 && m.sotto === 11, 'il 1/12 è in corso: fuori da medie, conteggi e deficit', { mediaKcal: m.mediaKcal, sotto: m.sotto });
verifica(m.sp26 === 0 && m.sp1 === null && m.pr1 === null, 'un pasto non consumato in un giorno chiuso vale 0; non ancora registrato in quello in corso è vuoto', m);
verifica(m.pd30 === 104.7 && m.p1 === 104.8 && m.c1 === 'dopo_colazione', 'peso a digiuno stimato del 30/11 104,7; peso del 1/12 104,8 dopo colazione', m);
verifica(m.tdee === 2290 && m.gradini === 6, 'il dispendio viene dalle righe: ultimo 2290, sei gradini', { tdee: m.tdee, gradini: m.gradini });
verifica(m.target === 1800 && m.pesoIn === 108 && m.ob === 85 && JSON.stringify(m.prot) === '[100,120]' && JSON.stringify(m.fibra) === '[25,30]' && m.statura === 1.8, 'i valori fissi vengono da riferimento.md (statura ricavata dai BMI)', m);
verifica(JSON.stringify(m.doc) === '["riferimento.md","settimane-2026.md","prodotti.md"]' && JSON.stringify(m.dett) === '["2026-12-01","2026-11-30","2026-11-26","2026-11-19"]', 'documenti consultabili e file dei giorni, i più recenti per primi', { doc: m.doc, dett: m.dett });
verifica(m.nota20 === 'Peso dichiarato, condizioni non standardizzate', 'una nota con la virgola arriva intera', m.nota20);

console.log('B. Il quadro: calorie, in corso, sintesi');
const q = await p.evaluate(() => {
  const t = Object.fromEntries([...document.querySelectorAll('#diario .dz-tessera')].map(x => [x.querySelector('.e').textContent, x.querySelector('.v').textContent.trim()]));
  const s = document.querySelector('[data-grafico="kcal"] svg');
  const ys = [...new Set((s.querySelector('.rif.tdee').getAttribute('d').match(/[ML][\d.]+ [\d.]+/g) || []).map(c => Math.round(+c.split(' ')[1] * 10) / 10))];
  return { t, barre: s.querySelectorAll('.ba').length, corso: s.querySelectorAll('.ba.corso').length, livelli: ys.length, fonte: document.querySelector('.dz-fonte').textContent,
    prog: document.querySelector('.dz-progressivo')?.innerText || '', titolo: document.querySelector('#dz-t3').textContent, righe: document.querySelectorAll('#diario .dz-andamento .dz-tab tbody tr').length,
    conDett: [...document.querySelectorAll('#diario .dz-andamento .dz-tab tbody tr')].filter(r => r.lastElementChild.textContent.includes('✓')).length };
});
verifica(q.t['Media giornaliera'] === it0(16822 / 11) + ' kcal' && q.t['Giorni entro la soglia'] === '11 su 11', 'la media e i giorni entro la soglia contano solo i giorni chiusi', q.t);
verifica(/sulle 11 giornate chiuse/.test(q.titolo), 'il titolo della sintesi dice su quanti giorni si calcola', q.titolo);
verifica(/Giornata in corso/.test(q.prog) && /333/.test(q.prog) && q.prog.includes('restano ' + it0(1467) + ' kcal sulla soglia di ' + it0(1800)) && /registrati: colazione/.test(q.prog) && /Non entra in medie/.test(q.prog), 'la giornata in corso è un progressivo a parte, con i pasti già registrati', q.prog);
verifica(q.barre === 12 && q.corso === 1 && q.livelli === 6, 'grafico: una barra per giorno (quella in corso attenuata) e la linea del dispendio a sei gradini', { barre: q.barre, corso: q.corso, livelli: q.livelli });
verifica(/12 giorni registrati/.test(q.fonte) && /cartella del/.test(q.fonte) && !/vecchio file/.test(q.fonte), 'la fonte dice che è una cartella', q.fonte);
verifica(q.righe === 12 && q.conDett === 3, 'tutti i giorni in tabella, con il segno dove c\'è il file del giorno', { righe: q.righe, conDett: q.conDett });

console.log('C. Il peso: tendenza, misurato, dichiarato');
const pe = await p.evaluate(() => {
  const s = document.querySelector('[data-grafico="peso"] svg'), t = document.querySelector('#diario .dz-peso').innerText;
  return { t, tendenza: s.querySelectorAll('circle.pu:not(.mis)').length, misurati: s.querySelectorAll('circle.pu.mis').length, dich: s.querySelectorAll('path.pu.dich').length, linea: !!s.querySelector('.pe'), piano: !!s.querySelector('.piano'),
    leg: [...document.querySelectorAll('#diario .dz-peso .dz-leg span')].map(x => x.textContent.trim()), tocchi: s.querySelectorAll('.tocco').length };
});
verifica(/104,3\s*kg\s*a digiuno/.test(pe.t) && /stimato 1 dicembre/.test(pe.t) && /−3,7 kg/.test(pe.t), 'in testa la tendenza a digiuno (stimata), con la variazione dall\'inizio', pe.t.slice(0, 200));
verifica(/Ultima misura, 1 dicembre: 104,8 kg dopo colazione/.test(pe.t), 'il valore misurato si vede sempre, con le condizioni', pe.t.slice(0, 300));
verifica(pe.tendenza === 5 && pe.misurati === 5 && pe.dich === 1 && pe.linea && pe.piano, 'grafico: cinque punti di tendenza, cinque misurati in altre condizioni, un rombo per il peso dichiarato', pe);
/* leggibilità del grafico (1.10.1): i segni non si sovrappongono, il rombo non tocca i numeri dell'asse, l'asse ha le date, l'etichetta non copre nulla */
const gr = await p.evaluate(() => {
  const s = document.querySelector('[data-grafico="peso"] svg'), seg = [...s.querySelectorAll('.pu')].map(e => { const b = e.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height, mis: e.classList.contains('mis') }; });
  const cx = b => b.x + b.w / 2, cy = b => b.y + b.h / 2, ri = b => b.w / 2;
  let sovrap = 0;
  for (let i = 0; i < seg.length; i++) for (let j = i + 1; j < seg.length; j++) if (Math.hypot(cx(seg[i]) - cx(seg[j]), cy(seg[i]) - cy(seg[j])) < ri(seg[i]) + ri(seg[j]) - 0.01) sovrap++;
  const num = [...s.querySelectorAll('text.as')].filter(t => t.getAttribute('text-anchor') === 'end').map(t => t.getBBox());       // i numeri dell'asse verticale
  const rombo = s.querySelector('path.pu.dich').getBBox(), et = s.querySelector('text.va').getBBox();
  const tocca = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  const date = [...s.querySelectorAll('text.as')].filter(t => t.getAttribute('text-anchor') === 'middle').map(t => ({ t: t.textContent, b: t.getBBox() }));
  let datiSovrapposte = 0;
  for (let i = 1; i < date.length; i++) if (date[i].b.x < date[i - 1].b.x + date[i - 1].b.width + 4) datiSovrapposte++;
  return { sovrap, rombo: num.some(n => tocca(n, rombo)), etichetta: [...s.querySelectorAll('.pu')].some(e => tocca(e.getBBox(), et)), date: date.map(d => d.t), datiSovrapposte,
    x0: rombo.x, occupa: (Math.max(...[...s.querySelectorAll('.pu')].map(e => e.getBBox().x + e.getBBox().width)) - Math.min(...[...s.querySelectorAll('.pu')].map(e => e.getBBox().x))) / (s.querySelector('.piano').getBBox().x + s.querySelector('.piano').getBBox().width - s.querySelector('.piano').getBBox().x) };
});
verifica(gr.sovrap === 0, 'grafico del peso: nessun segno ne copre un altro', gr);
verifica(!gr.rombo && gr.x0 > 36, 'il rombo del peso dichiarato non tocca i numeri dell\'asse', gr);
verifica(!gr.etichetta, 'l\'etichetta dell\'ultimo valore non copre nessun segno', gr);
verifica(gr.date.length >= 3 && gr.datiSovrapposte === 0 && gr.date[0] === '20 nov', 'l\'asse ha l\'inizio, la fine e date intermedie senza sovrapposizioni', gr.date);
verifica(gr.occupa > 0.5, 'l\'orizzonte segue i dati: le pesate occupano più della metà della larghezza del grafico (prima un quinto)', gr.occupa);
verifica(pe.leg.some(x => /tendenza a digiuno/.test(x)) && pe.leg.some(x => /misurato in altre condizioni/.test(x)) && pe.leg.some(x => /dichiarato/.test(x)), 'la legenda spiega i tre segni (non solo colore)', pe.leg);
verifica(/BMI/.test(pe.t) && /Da perdere/.test(pe.t) && /19,3 kg/.test(pe.t), 'BMI e chili da perdere si contano sulla tendenza (104,3 − 85)', pe.t.slice(0, 500));
verifica(/Misure registrate/.test(pe.t) && /108 kg\s*dichiarato, non standard/.test(pe.t) && /A digiuno/.test(pe.t), 'nella tabella delle misure il 20/11 resta riconoscibile come dichiarato', pe.t.slice(-400));
await p.locator('[data-grafico="peso"]').scrollIntoViewIfNeeded(); await pausa(250);
await p.hover('[data-grafico="peso"] .tocco[data-peso="2026-11-30"]'); await pausa(100);
const fum = await p.evaluate(() => { const f = document.querySelector('.dz-fumetto'); return f.hidden ? null : f.textContent; });
verifica(fum && /104,7 kg a digiuno/.test(fum) && /stima a digiuno/.test(fum) && /misurato 105,2 kg, dopo colazione/.test(fum), 'passando su una pesata: tendenza, stima e valore misurato', fum);

console.log('D. Il giorno: pasti dal CSV e file del giorno');
const giorno = async d => {
  await vaiAl(p, d);
  return p.evaluate(() => ({ t: document.querySelector('.dz-giorno').innerText, timbro: document.querySelector('.dz-timbro').textContent,
    pasti: [...document.querySelectorAll('.dz-pcsv')].map(r => ({ n: r.querySelector('.e').textContent, k: r.querySelector('.k').textContent.replace(/\s+/g, ' ').trim(), c: r.className, nota: r.querySelector('.n')?.textContent || '' })),
    md: document.querySelector('.dz-giorno [data-md]')?.innerText || '' }));
};
const g26 = await giorno('2026-11-26');
verifica(g26.pasti.length === 4 && g26.pasti[0].k === '352 kcal' && g26.pasti[2].k === '0 kcal' && /zero/.test(g26.pasti[2].c) && g26.pasti[2].nota === 'non consumato', '26/11: i quattro pasti; gli spuntini sono 0, «non consumato»', g26.pasti);
const g1 = await giorno('2026-12-01');
verifica(g1.timbro === 'in corso' && g1.pasti[2].k === '— kcal' && /manca/.test(g1.pasti[2].c) && g1.pasti[2].nota === 'non ancora registrato' && /la giornata in corso non conta nel deficit/.test(g1.t), '1/12, in corso: pasti non ancora registrati con il trattino, nessun bilancio', { pasti: g1.pasti, timbro: g1.timbro });
verifica(/Caffè e latte/.test(g1.md), 'sotto, il file del giorno (giorni/2026-12-01.md)', g1.md);
const g30 = await giorno('2026-11-30');
verifica(/Bilancio stimato\s*−784 kcal/.test(g30.t) && /Peso misurato\s*105,2 kg\s*dopo colazione/.test(g30.t) && /Peso a digiuno\s*104,7 kg\s*stima/.test(g30.t) && /Yogurt greco 0%/.test(g30.md) && /Fette biscottate/.test(g30.md), '30/11: bilancio −784, i due pesi, e la tabella del suo file', { t: g30.t.slice(0, 400), md: g30.md });
const g24 = await giorno('2026-11-24');
verifica(g24.md === '' && /Passi parziali alle 19:55/.test(g24.t), 'un giorno senza file di dettaglio mostra solo i numeri e la sua nota', g24.t.slice(0, 200));

console.log('E. Documenti e elenco dei giorni');
const doc = await p.evaluate(() => ({ n: document.querySelectorAll('.dz-doc details[data-doc]').length, nomi: [...document.querySelectorAll('.dz-doc details[data-doc]')].map(d => d.dataset.doc), vuoti: [...document.querySelectorAll('.dz-doc details[data-doc] .dz-prosa')].every(x => x.innerHTML === '') }));
verifica(doc.n === 3 && doc.vuoti, 'tre documenti, chiusi e ancora non composti', doc);
await p.click('.dz-doc details[data-doc="riferimento.md"] summary');
await p.click('.dz-doc details[data-doc="settimane-2026.md"] summary');
await p.click('.dz-doc details[data-doc="prodotti.md"] summary'); await pausa(250);
const ap = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.dz-doc details[data-doc]')].map(d => [d.dataset.doc, d.querySelector('.dz-prosa').innerText])));
verifica(/Peso di partenza 108 kg/.test(ap['riferimento.md']) && /Settimana dal 23 al 29 novembre/.test(ap['settimane-2026.md']) && /Yogurt greco 0%/.test(ap['prodotti.md']) && /59/.test(ap['prodotti.md']), 'aprendoli si leggono riferimento, riepilogo delle settimane e prodotti (la tabella è una tabella)', ap);
await p.click('.dz-doc details:not([data-doc]) summary');
await p.click('.dz-lista-giorni button[data-giorno="2026-11-19"]');
await pausa(250);
const solo = await p.evaluate(() => ({ titolo: document.querySelector('.dz-g-testa h2').textContent, timbro: document.querySelector('.dz-timbro').textContent, md: document.querySelector('.dz-giorno [data-md]')?.innerText || '', prec: document.querySelector('.dz-g-testa button[aria-label="Giorno precedente"]').disabled, succ: document.querySelector('.dz-g-testa button[aria-label="Giorno successivo"]').disabled, quadrante: !!document.querySelector('.dz-quadrante') }));
verifica(/19 novembre 2026/.test(solo.titolo) && solo.timbro === 'solo il dettaglio' && /solo il dettaglio/.test(solo.md) && !solo.quadrante && solo.prec && !solo.succ, 'un giorno con il solo file (prima del CSV) si consulta lo stesso, e le frecce lo collegano agli altri', solo);
await p.click('.dz-g-testa button[aria-label="Giorno successivo"]');
verifica(/20 novembre 2026/.test(await p.textContent('.dz-g-testa h2')), 'la freccia riporta ai giorni del CSV');

/* ------------------------------------------------------------------ F. il campo di scelta (senza File System Access) */
console.log('F. Scegliere la cartella con il campo di scelta');
const ctxF = await br.newContext({ viewport: { width: 1240, height: 900 }, serviceWorkers: 'block' });
await piatta(ctxF); await senzaFSA(ctxF);
const f = await ctxF.newPage();
f.p = f;
f.on('pageerror', e => errori.push(e.message));
await f.goto(URL_); await f.click('#solo-locale');
await finche(() => f.evaluate(() => document.querySelector('#app').dataset.vista === 'bacheca'));
await f.click('.pl-diario');
await finche(async () => (await vista(f)) === 'diario');
const scegli = async voci => { const [fc] = await Promise.all([f.waitForEvent('filechooser'), f.click('#diario [data-a="aggiorna"]')]); await fc.setFiles(cartellaDiario(voci)); };
await scegli({ 'note.txt': 'niente' });
await finche(() => avviso(f, /nulla del diario/), 3000);
verifica(await f.locator('#diario .dz-benvenuto').count() === 1, 'una cartella senza diario viene rifiutata con una spiegazione');
await scegli({ 'giornaliero.csv': 'data,stato,kcal\n' });
await finche(() => avviso(f, /nessun giorno/), 3000);
verifica(await f.locator('#diario .dz-benvenuto').count() === 1, 'un giornaliero.csv con la sola intestazione dice che non ci sono giorni');
await scegli({ 'giornaliero.csv': CSV_TXT, 'riferimento.md': PACCHETTO['riferimento.md'], 'giorni/2026-11-30.md': PACCHETTO['giorni/2026-11-30.md'], 'settimane-2026.md': PACCHETTO['settimane-2026.md'], 'sconosciuto.md': 'ignorato', 'giorni/appunti.txt': 'ignorato' });
await finche(async () => (await f.locator('#diario .dz-andamento').count()) === 1, 4000);
const fs_ = await f.evaluate(() => ({ n: BiaCruscotto.modello.giorni.length, file: Object.keys(BiaCruscotto.stato().file).sort(), tasto: document.querySelector('#diario [data-a="aggiorna"]').textContent }));
verifica(fs_.n === 12 && JSON.stringify(fs_.file) === JSON.stringify(['giornaliero.csv', 'giorni/2026-11-30.md', 'riferimento.md', 'settimane-2026.md']), 'la cartella scelta è letta; i file che non sono del diario sono ignorati', fs_);
await f.reload(); await finche(async () => (await f.locator('.pl-diario').count()) === 1);
verifica(await f.evaluate(() => /12 giorni/.test(document.querySelector('.pl-diario').getAttribute('aria-label'))), 'ricaricando la pagina il diario è ancora lì (copia sul dispositivo)');
await ctxF.close();

/* ------------------------------------------------------------------ G. il vecchio file e il CSV insieme */
console.log('G. Ripiego sul vecchio file');
const F1 = diarioFinto({ fine: '2026-11-30', giorni: 10, inCorso: false, seme: 3 });
await p.evaluate(() => BiaCruscotto.svuota());
await p.evaluate(async t => BiaCruscotto.imposta(t, { origine: 'file', modificato: Date.parse('2026-11-30T20:00:00') }), F1.testo);
await finche(() => p.evaluate(() => !!document.querySelector('#diario .dz-andamento')));
const md1 = await p.evaluate(() => ({ origine: BiaCruscotto.modello.origine, n: BiaCruscotto.modello.giorni.length, fonte: document.querySelector('.dz-fonte').textContent, doc: !!document.querySelector('.dz-doc'), pasti: document.querySelectorAll('.dz-pasto').length }));
verifica(md1.origine === 'md' && md1.n === F1.attesi.length && /dal vecchio file diario-alimentare\.md/.test(md1.fonte), 'senza giornaliero.csv vale il vecchio file, e la fonte lo dice', md1);
await carica(p, Object.assign({ 'diario-alimentare.md': F1.testo }, PACCHETTO));
await finche(() => p.evaluate(() => BiaCruscotto.modello.origine === 'csv'));
verifica(await p.evaluate(() => BiaCruscotto.modello.giorni.length) === 12, 'con il CSV presente il vecchio file congelato non conta più');
await ctxA.close();

/* ------------------------------------------------------------------ H. la cartella ricordata, solo i file cambiati */
console.log('H. Rileggere la cartella: solo ciò che è cambiato');
const ctxH = await br.newContext({ viewport: { width: 1240, height: 900 }, serviceWorkers: 'block' });
await piatta(ctxH);
await ctxH.addInitScript(([voci]) => {
  window.__letture = []; window.__t = 1000;
  const files = new Map(Object.entries(voci).map(([p, t]) => [p, { t, m: ++window.__t }]));
  window.__dir = { files, cambia(p, t) { files.set(p, { t, m: ++window.__t }); } };
  const mkfile = (percorso, nome) => ({ kind: 'file', name: nome, async getFile() { const d = files.get(percorso); const x = new File([d.t], nome, { lastModified: d.m }); const orig = x.text.bind(x); x.text = () => { window.__letture.push(percorso); return orig(); }; return x; } });
  const mkdir = (pre, nome) => ({ kind: 'directory', name: nome, queryPermission: async () => 'granted', requestPermission: async () => 'granted',
    async *entries() { const visti = new Set(); for (const pc of files.keys()) { if (!pc.startsWith(pre)) continue; const r = pc.slice(pre.length), i = r.indexOf('/'); if (i < 0) yield [r, mkfile(pc, r)]; else { const d = r.slice(0, i); if (!visti.has(d)) { visti.add(d); yield [d, mkdir(pre + d + '/', d)]; } } } } });
  window.showDirectoryPicker = async () => mkdir('', 'diario_alimentare');
  window.showOpenFilePicker = undefined;
}, [PACCHETTO]);
const h = await ctxH.newPage();
h.on('pageerror', e => errori.push(e.message));
await h.goto(URL_); await h.click('#solo-locale');
await finche(() => h.evaluate(() => document.querySelector('#app').dataset.vista === 'bacheca'));
await h.click('.pl-diario'); await finche(async () => (await vista(h)) === 'diario');
await h.click('#diario [data-a="aggiorna"]');
await finche(async () => (await h.locator('#diario .dz-andamento').count()) === 1, 5000);
const h1 = await h.evaluate(() => ({ n: BiaCruscotto.modello.giorni.length, letti: [...window.__letture].sort(), tasto: document.querySelector('#diario [data-a="aggiorna"]').textContent }));
verifica(h1.n === 12 && h1.letti.length === Object.keys(PACCHETTO).length && h1.tasto === 'Rileggi il diario', 'scelta la cartella si leggono tutti i file (' + h1.letti.length + '), poi il pulsante dice «Rileggi il diario»', h1);
await h.evaluate(() => { window.__letture.length = 0; });
await h.click('#diario [data-a="aggiorna"]'); await pausa(400);
const h2 = await h.evaluate(() => ({ letti: [...window.__letture] }));
verifica(h2.letti.length === 0 && await avviso(h, /non è cambiata/), 'rileggendo senza cambiamenti non si apre nessun file, e lo si dice');
await h.evaluate(([c, md]) => { window.__dir.cambia('giornaliero.csv', c); window.__dir.cambia('giorni/2026-12-02.md', md); }, [CSV_2, MD_2]);
await h.click('#diario [data-a="aggiorna"]');
await finche(() => h.evaluate(() => BiaCruscotto.modello.giorni.length === 13), 4000);
const h3 = await h.evaluate(() => ({ letti: [...window.__letture].sort(), ultimo: BiaCruscotto.modello.giorni.at(-1), dett: BiaCruscotto.modello.dettagli.length, chiusi: BiaCruscotto.indicatori.chiusi }));
verifica(JSON.stringify(h3.letti) === JSON.stringify(['giornaliero.csv', 'giorni/2026-12-02.md']), 'cambiati due file, se ne rileggono due', h3.letti);
verifica(h3.ultimo.data === '2026-12-02' && h3.ultimo.stato === 'in_corso' && h3.dett === 5 && h3.chiusi === 12, 'il 1/12 è ora chiuso e il 2/12 in corso', { data: h3.ultimo.data, stato: h3.ultimo.stato, dett: h3.dett, chiusi: h3.chiusi });
await ctxH.close();

/* ------------------------------------------------------------------ I. GitHub: un file alla volta, i giorni al bisogno */
console.log('I. Nel repository privato, file per file');
const G = new GitHubFinto();
const BUONA = G.chiave('github_pat_quattordici');
const A = await dispositivo(br, G, URL_, 'A', { cartelle: true, viewport: { width: 1240, height: 900 } });
await senzaFSA(A.ctx); await A.p.reload();
A.p.on('pageerror', e => errori.push(e.message));
await collega(A.p, G.repo, BUONA);
await attendiOk(A.p);
await A.p.click('#nuova'); await A.p.click('#carta'); await A.p.keyboard.type('Una nota.'); await A.p.click('#indietro');
await pausa(300); await A.p.click('#indietro'); await attendiOk(A.p);
await carica(A.p, PACCHETTO);
await finche(() => G.file().has('diario/giornaliero.csv'), 12000);
await attendiOk(A.p, 15000);
const r1 = G.file();
const tutti = Object.keys(PACCHETTO).every(k => r1.get('diario/' + k) === PACCHETTO[k]);
verifica(tutti && G.note().size === 1, 'tutti i file del diario sono nel repository, in diario/, identici carattere per carattere; le note non cambiano', [...r1.keys()]);
verifica(G.messaggi()[0] === 'BiaWrite: aggiorna il diario alimentare (' + Object.keys(PACCHETTO).length + ' file)', 'un solo salvataggio, con un messaggio che dice quanti file', G.messaggi()[0]);
const commit0 = G.commitFatti;
await carica(A.p, PACCHETTO); await pausa(1500); await attendiOk(A.p);
verifica(G.commitFatti === commit0, 'rileggere la stessa cartella non produce un altro salvataggio');

const B = await dispositivo(br, G, URL_, 'B', { cartelle: true, viewport: { width: 1100, height: 850 } });
await senzaFSA(B.ctx); await B.p.reload();
B.p.on('pageerror', e => errori.push(e.message));
await collega(B.p, G.repo, BUONA);
await attendiOk(B.p, 15000);
await finche(() => B.p.evaluate(() => /giorni/.test(document.querySelector('.pl-diario')?.getAttribute('aria-label') || '')), 8000);
const b0 = await B.p.evaluate(() => ({ file: Object.keys(BiaCruscotto.stato().file).sort(), shas: Object.keys(BiaCruscotto.stato().shas).length, n: BiaCruscotto.modello.giorni.length }));
verifica(b0.n === 12 && !b0.file.some(x => x.startsWith('giorni/')) && b0.file.includes('giornaliero.csv') && b0.file.includes('riferimento.md') && b0.shas === Object.keys(PACCHETTO).length, 'B riceve i file del diario ma non scarica i file dei giorni: ne conosce solo l\'impronta', b0);
await apriDiario(B.p);
verifica(await B.p.evaluate(() => /ricevuto da GitHub/.test(document.querySelector('.dz-fonte').textContent)), 'la fonte dice «ricevuto da GitHub»');
const blob0 = G.richieste.filter(x => /git\/blobs/.test(x)).length;
await vaiAl(B.p, '2026-11-30');
await finche(() => B.p.evaluate(() => /Yogurt greco 0%/.test(document.querySelector('.dz-giorno')?.innerText || '')), 6000);
const blob1 = G.richieste.filter(x => /git\/blobs/.test(x)).length;
verifica(await B.p.evaluate(() => !!BiaCruscotto.stato().file['giorni/2026-11-30.md']) && blob1 === blob0 + 1, 'scelto il 30/11 il suo file si scarica da GitHub (una sola richiesta) e compare', { blob0, blob1 });
await vaiAl(B.p, '2026-12-01'); await vaiAl(B.p, '2026-11-30');
verifica(G.richieste.filter(x => /git\/blobs/.test(x)).length === blob1, 'e non si scarica due volte');

// il diario cresce: A rilegge la cartella e sale solo ciò che è cambiato
const prima = new Map(G.file());
await carica(A.p, Object.assign({}, PACCHETTO, { 'giornaliero.csv': CSV_2, 'giorni/2026-12-02.md': MD_2 }));
await finche(() => G.file().get('diario/giornaliero.csv') === CSV_2, 12000);
await attendiOk(A.p, 15000);
const dopoR = G.file();
const cambiati = [...new Set([...prima.keys(), ...dopoR.keys()])].filter(k => prima.get(k) !== dopoR.get(k)).sort();
verifica(JSON.stringify(cambiati) === JSON.stringify(['diario/giornaliero.csv', 'diario/giorni/2026-12-02.md']) && G.messaggi()[0] === 'BiaWrite: aggiorna il diario alimentare (2 file)', 'sale soltanto ciò che è diverso: il CSV e il nuovo giorno', cambiati);
await B.p.click('#stato');
await finche(() => B.p.evaluate(() => BiaCruscotto.modello.giorni.length === 13), 8000);
const b1 = await B.p.evaluate(() => ({ n: BiaCruscotto.modello.giorni.length, ult: BiaCruscotto.modello.giorni.at(-1).data, dett: BiaCruscotto.modello.dettagli.length, ancora: !!BiaCruscotto.stato().file['giorni/2026-11-30.md'], vista: document.querySelector('#app').dataset.vista, fonte: document.querySelector('.dz-fonte').textContent }));
verifica(b1.n === 13 && b1.ult === '2026-12-02' && b1.dett === 5 && b1.ancora && b1.vista === 'diario', 'B, con il diario aperto, si aggiorna da solo; i giorni già scaricati restano', b1);
// il file di un giorno cambiato altrove: la copia che B ha non vale più e si riscarica
G.daFuori(f => f.scrivi('diario/giorni/2026-11-30.md', '# 30 novembre 2026\n\nTesto corretto dal sito.\n'), 'correzione dal sito');
await B.p.click('#stato');
await finche(() => B.p.evaluate(() => /Testo corretto dal sito/.test(document.querySelector('.dz-giorno')?.innerText || '')) , 8000).catch(() => {});
await vaiAl(B.p, '2026-11-29'); await vaiAl(B.p, '2026-11-30');
await finche(() => B.p.evaluate(() => /Testo corretto dal sito/.test(document.querySelector('.dz-giorno')?.innerText || '')), 8000);
verifica(await B.p.evaluate(() => /Testo corretto dal sito/.test(document.querySelector('.dz-giorno').innerText)), 'un file di giorno cambiato nel repository da fuori arriva nell\'app la volta successiva che lo si apre');
verifica(G.note().size === 1, 'le note non sono state toccate');

verifica(errori.length === 0, 'nessun errore nella pagina', errori);
const k = esito();
await br.close(); srv.close();
process.exit(k ? 1 : 0);
