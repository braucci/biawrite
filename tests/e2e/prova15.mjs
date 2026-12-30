/* Collaudo 15 — i giorni «sospesi» (1.10.2): registrazione interrotta su indicazione dell'utente.
 * Dati inventati. Il giorno sospeso non ha kcal né macronutrienti, resta fuori da medie, conteggi e deficit, ma le sue
 * pesate valgono; nel cockpit è un segno a parte (colonna tratteggiata, «–» nel calendario), mai un'«incongruenza». */
import { chromium, servi, pausa, finche, verifica, esito, RADICE, AVVIO, piatta } from './lib.mjs';
import { PACCHETTO, CSV } from './diario-cartella.mjs';

const PORTA = 8791, URL_ = 'http://localhost:' + PORTA + '/';
const srv = await servi(RADICE, PORTA);
const br = await chromium.launch(AVVIO);
const errori = [];
const senzaFSA = ctx => ctx.addInitScript(() => { window.showOpenFilePicker = undefined; window.showDirectoryPicker = undefined; });
const apriDiario = async p => { await p.evaluate(() => BiaWrite.comando('diario')); await finche(() => p.evaluate(() => document.querySelector('#app').dataset.vista === 'diario' && !!document.querySelector('.dz-andamento svg'))); await pausa(200); };
const carica = (p, voci) => p.evaluate(async ([v, m]) => BiaCruscotto.impostaCartella(v, { origine: 'file', modificato: m }), [voci, Date.parse('2026-12-03T09:30:00')]);
const vaiAl = async (pg, d) => {
  const b = pg.locator('.dz-cal button.gc[data-giorno="' + d + '"]');
  for (let i = 0; i < 3 && !(await b.count()); i++) {
    const qui = await pg.evaluate(() => document.querySelector('.dz-cal button.gc')?.dataset.giorno || '');
    await pg.click('.dz-cal [data-a="mese"][data-v="' + (d < qui ? '-1' : '1') + '"]'); await pausa(80);
  }
  await b.click(); await pausa(200);
};

/* i dodici giorni di sempre (fino al 30/11), poi due sospesi e uno in corso */
const CSV_SOSP = CSV.slice(0, 12).concat([
  '2026-12-01,sospeso,,1900,2428,,,,,310,,,,89.4,dopo_colazione,88.8,,,,"Registrazione interrotta"',
  '2026-12-02,sospeso,,1900,2428,,,,,,,,,90.1,dopo_colazione,89.6,,,,"Giorno di festa"',
  '2026-12-03,in_corso,210,1900,2428,30,9,8,3,210,,,,,,,,,,""',
]).join('\n') + '\n';

console.log('A. Nessuna incongruenza, giorni sospesi nel modello');
const ctx = await br.newContext({ viewport: { width: 1240, height: 900 }, serviceWorkers: 'block' });
await piatta(ctx); await senzaFSA(ctx);
const p = await ctx.newPage();
p.on('pageerror', e => errori.push(e.message));
await p.goto(URL_);
await p.click('#solo-locale');
await finche(() => p.evaluate(() => document.querySelector('#app').dataset.vista === 'bacheca'));
await carica(p, Object.assign({}, PACCHETTO, { 'giornaliero.csv': CSV_SOSP, 'giorni/2026-12-02.md': '# 2 dicembre 2026 — REGISTRAZIONE SOSPESA\n\nGiorno di festa.\n' }));
await apriDiario(p);
const m = await p.evaluate(() => {
  const M = BiaCruscotto.modello, I = BiaCruscotto.indicatori, g = d => M.giorni.find(x => x.data === d);
  return { n: M.giorni.length, st: [g('2026-12-01').stato, g('2026-12-02').stato, g('2026-12-03').stato], kcal: [g('2026-12-01').kcal, g('2026-12-02').kcal], avvisi: M.avvisi, chiusi: I.chiusi, sospesi: I.sospesi, giorni: I.giorni,
    mediaKcal: I.mediaKcal, sotto: I.sottoSoglia, tend: I.pesoTendenza, peso: I.peso };
});
verifica(m.n === 14 && m.st.join() === 'sospeso,sospeso,in_corso' && m.kcal.join() === ',', 'due giorni sospesi senza calorie e uno in corso', m);
verifica(m.avvisi.length === 0, 'nessuna incongruenza segnalata per lo stato «sospeso»', m.avvisi);
verifica(m.chiusi === 11 && m.sospesi === 2 && m.giorni === 12 && Math.abs(m.mediaKcal - 18125 / 11) < 1e-9 && m.sotto === 11, 'medie e conteggi come prima: i sospesi non contano', m);
verifica(m.tend.data === '2026-12-02' && m.tend.valore === 89.6 && m.peso.valore === 90.1, 'le pesate dei giorni sospesi valgono: tendenza 89,6 e ultima misura 90,1', { tend: m.tend, peso: m.peso });
const nessunAvviso = await p.evaluate(() => ![...document.querySelectorAll('#avvisi .avviso, .dz-avvisi')].some(a => /sconosciuto|incongruen/i.test(a.textContent)));
verifica(nessunAvviso, 'nella pagina non compare alcun avviso di incongruenza');

console.log('B. Il grafico, la sintesi e la riga della fonte');
const q = await p.evaluate(() => {
  const s = document.querySelector('[data-grafico="kcal"] svg');
  return { barre: s.querySelectorAll('.ba').length, sosp: s.querySelectorAll('.sosp').length, corso: s.querySelectorAll('.ba.corso').length, leg: document.querySelector('#dz-leg-kcal').textContent,
    fonte: document.querySelector('.dz-fonte').textContent, titolo: document.querySelector('#dz-t3').textContent, sintesi: document.querySelector('.dz-indici').innerText,
    media: [...document.querySelectorAll('#diario .dz-tessera')].map(x => x.innerText.replace(/\s+/g, ' ')), aria: [...s.querySelectorAll('.tocco')].map(x => x.getAttribute('aria-label')).filter(a => /sospesa/.test(a)),
    righe: [...document.querySelectorAll('#diario .dz-andamento .dz-tab tbody tr')].slice(0, 3).map(r => r.textContent.replace(/\s+/g, ' ')) };      // la tabella sta in un <details> chiuso: textContent
});
verifica(q.sosp === 2 && q.barre === 12 && q.corso === 1, 'grafico: due colonne tratteggiate per i giorni sospesi, nessuna barra al loro posto', q);
verifica(/registrazione sospesa/.test(q.leg), 'la legenda del grafico spiega il segno', q.leg);
verifica(q.aria.length === 2 && /registrazione sospesa/.test(q.aria[0]), 'i bersagli del grafico leggono «registrazione sospesa», non «nessun dato»', q.aria);
verifica(/12 giorni registrati \(2 sospesi\), l'ultimo 3 dicembre/.test(q.fonte), 'la riga della fonte non conta i sospesi tra i giorni registrati', q.fonte);
verifica(/sulle 11 giornate chiuse/.test(q.titolo) && /Registrazione sospesa: 1 dic, 2 dic/.test(q.sintesi) && /in medie, conteggi e deficit/.test(q.sintesi), 'la sintesi lo dice a parole', q.sintesi.slice(-220));
verifica(q.righe.some(r => /registrazione sospesa/.test(r)), 'nella tabella lo stato del giorno è «registrazione sospesa»', q.righe);

console.log('C. Il calendario e il dettaglio del giorno');
await vaiAl(p, '2026-12-01');
const c = await p.evaluate(() => {
  const b = d => document.querySelector('.dz-cal button.gc[data-giorno="' + d + '"]');
  return { classe: b('2026-12-01').className, aria: b('2026-12-01').getAttribute('aria-label'), segno: b('2026-12-01').querySelector('i').textContent, corso: b('2026-12-03').className, leg: document.querySelector('.dz-cal-leg').textContent,
    giorno: document.querySelector('.dz-giorno').innerText, timbro: document.querySelector('.dz-timbro').textContent, strumento: !!document.querySelector('.dz-giorno .dz-quadrante') };
});
verifica(/\bsospeso\b/.test(c.classe) && c.segno === '–' && /registrazione sospesa/.test(c.aria), 'calendario: il giorno sospeso ha il suo segno', c);
verifica(/sospesa/.test(c.leg), 'la legenda del calendario lo spiega', c.leg);
verifica(c.timbro === 'registrazione sospesa' && !c.strumento && /Registrazione sospesa/.test(c.giorno) && /non entra in medie, conteggi e deficit/.test(c.giorno), 'dettaglio: timbro, spiegazione e nessun quadrante delle calorie', c.giorno.slice(0, 400));
verifica(/Peso misurato\s*89,4 kg/.test(c.giorno) && /Peso a digiuno\s*88,8 kg/.test(c.giorno), 'dettaglio: le pesate del giorno sospeso si vedono', c.giorno.slice(0, 600));
verifica(/Colazione[\s\S]*310/.test(c.giorno) && /non registrato/.test(c.giorno) && !/nessun dato/.test(c.giorno), 'dettaglio: i pasti mancanti sono «non registrato», quello registrato resta', c.giorno);
await vaiAl(p, '2026-12-03');
const corso = await p.evaluate(() => ({ timbro: document.querySelector('.dz-timbro').textContent, quadrante: !!document.querySelector('.dz-giorno .dz-quadrante') }));
verifica(corso.timbro === 'in corso' && corso.quadrante, 'il giorno in corso non è cambiato', corso);

console.log('D. Il pulsante del diario nella bacheca');
const pul = await p.evaluate(() => BiaCruscotto.pulsanteHtml());
verifica(/12 giorni · 3 dic/.test(pul), 'il pulsante conta 12 giorni, non 14', pul.slice(0, 400));

console.log('E. La stessa pagina in scuro e stretta (telefono)');
const tel = await br.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' });
await piatta(tel); await senzaFSA(tel);
const t = await tel.newPage();
t.on('pageerror', e => errori.push(e.message));
await t.goto(URL_);
await t.click('#solo-locale');
await finche(() => t.evaluate(() => document.querySelector('#app').dataset.vista === 'bacheca'));
await carica(t, Object.assign({}, PACCHETTO, { 'giornaliero.csv': CSV_SOSP }));
await apriDiario(t);
const stretto = await t.evaluate(() => ({ sosp: document.querySelectorAll('[data-grafico="kcal"] svg .sosp').length, largo: document.documentElement.scrollWidth <= innerWidth + 1 }));
verifica(stretto.sosp === 2 && stretto.largo, 'sul telefono il segno c\'è e la pagina non esce dallo schermo', stretto);
await p.screenshot({ path: '/tmp/sospeso-desktop.png', fullPage: false }).catch(() => {});
await t.screenshot({ path: '/tmp/sospeso-telefono.png', fullPage: false }).catch(() => {});

verifica(errori.length === 0, 'nessun errore nella pagina', errori);
const k = esito();
await br.close(); srv.close();
process.exit(k ? 1 : 0);
