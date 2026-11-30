/* Collaudo 13 — copia per WordPress: le righe restano nello stesso blocco (1.9.3).
 * Ogni capoverso HTML diventa, incollato in WordPress, un blocco a sé con lo stacco ampio del tema;
 * le righe unite con un a capo (<br>) restano un solo blocco, come quando si copia da Bear. */
import { chromium, servi, pausa, verifica, esito, RADICE, AVVIO, piatta } from './lib.mjs';

const srv = await servi(RADICE, 8773);
const br = await chromium.launch(AVVIO);
const ctx = await br.newContext({ viewport: { width: 900, height: 700 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
await piatta(ctx);
const p = await ctx.newPage();
p.on('pageerror', e => console.log('  ERRORE PAGINA', e.message));
await p.goto('http://localhost:8773/');
await p.click('#solo-locale');

const appunti = () => p.evaluate(async () => {
  const [it] = await navigator.clipboard.read();
  const h = it.types.includes('text/html') ? await (await it.getType('text/html')).text() : '';
  const t = await (await it.getType('text/plain')).text();
  return { h: h.replace(/<meta[^>]*>/g, '').replace(/&nbsp;/g, ' '), t };
});
const infine = () => p.evaluate(() => { const c = document.querySelector('#carta'); c.focus(); const r = document.createRange(); r.selectNodeContents(c.lastElementChild); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
const scegli = async v => { await p.click('#indietro'); await p.click('#impostazioni'); await p.selectOption('#spazio', v); await p.click('#pannello [data-a="chiudi"]'); await p.click('.nota'); await pausa(200); };

console.log('A. Pulsante Copia, capoversi appena staccati (di serie)');
await p.click('#nuova');
await p.fill('#titolo', 'Righe');
await p.click('#carta');
await p.keyboard.type('Prima riga'); await p.keyboard.press('Enter');
await p.keyboard.type('Seconda riga'); await p.keyboard.press('Enter');
await p.keyboard.type('Terza '); await p.keyboard.press('Control+b'); await p.keyboard.type('forte'); await p.keyboard.press('Control+b'); await p.keyboard.type(' riga');
await p.keyboard.press('Enter');
await p.keyboard.type('Quarta riga');
await pausa(500);
const UNITE = 'Prima riga<br>Seconda riga<br>Terza <strong>forte</strong> riga<br>Quarta riga';
await p.click('#copia'); await pausa(300);
let c = await appunti();
verifica(c.h === '<p>' + UNITE + '</p>', 'le quattro righe sono in un solo capoverso, separate da a capo, col grassetto', c.h);
verifica(c.t === 'Prima riga\nSeconda riga\nTerza forte riga\nQuarta riga', 'testo semplice: righe separate da un solo a capo, nessuna riga vuota', JSON.stringify(c.t));
verifica(await p.evaluate(() => document.querySelectorAll('#carta p').length) === 4, 'nell\'editor i capoversi restano quattro');
const nota = await p.evaluate(() => [...BiaWrite.note.values()][0].content);
verifica(nota === 'Prima riga\n\nSeconda riga\n\nTerza **forte** riga\n\nQuarta riga\n', 'nel file ogni Invio resta un capoverso', JSON.stringify(nota));

console.log('B. Titoli e allineamento interrompono la serie');
await infine();
await p.keyboard.press('Enter');
await p.keyboard.type('Un titolo');
await p.click('#strumenti [data-c="h2"]');
await p.keyboard.press('Enter'); await p.keyboard.type('Quinta');
await p.keyboard.press('Enter'); await p.keyboard.type('Sesta');
await p.click('#strumenti [data-c="justifyCenter"]').catch(async () => { await p.evaluate(() => document.execCommand('justifyCenter')); });
await pausa(400);
await p.click('#copia'); await pausa(300);
c = await appunti();
const TUTTO = '<p>' + UNITE + '</p><h2>Un titolo</h2><p>Quinta</p><p style="text-align: center;">Sesta</p>';
verifica(c.h === TUTTO, 'il titolo e la riga centrata interrompono la serie', c.h);
verifica(c.t === 'Prima riga\nSeconda riga\nTerza forte riga\nQuarta riga\n\nUn titolo\n\nQuinta\n\nSesta', 'e nel testo semplice una riga vuota fra i blocchi', JSON.stringify(c.t));

console.log('C. Copia con la selezione (Cmd+C) e incolla di ritorno nell\'editor');
await p.click('#carta');
await p.keyboard.press('Control+a'); await p.keyboard.press('Control+c'); await pausa(300);
c = await appunti();
verifica(c.h === TUTTO, 'anche copiando a mano le righe vanno nello stesso capoverso', c.h);
verifica(c.t === 'Prima riga\nSeconda riga\nTerza forte riga\nQuarta riga\n\nUn titolo\n\nQuinta\n\nSesta', 'e nel testo semplice', JSON.stringify(c.t));
await p.click('#indietro'); await p.click('#nuova'); await p.fill('#titolo', 'Incollata');
await p.click('#carta');
await p.keyboard.press('Control+v'); await pausa(400);
const inc = await p.evaluate(() => ({ p: document.querySelectorAll('#carta p').length, br: document.querySelectorAll('#carta br').length, h2: document.querySelectorAll('#carta h2').length }));
verifica(inc.p === 6 && inc.h2 === 1 && inc.br === 0, 'incollata in BiaWrite rientra con i capoversi di prima, senza a capo estranei', inc);

console.log('D. Le tre scelte dello spazio fra i capoversi');
await p.click('#indietro'); await p.click('.nota:has-text("Righe")');
await p.waitForFunction(() => document.querySelector('#titolo').value === 'Righe'); await pausa(200);
await scegli('ampio');
await p.click('#copia'); await pausa(300);
c = await appunti();
verifica(c.h === '<p>Prima riga</p><p>Seconda riga</p><p>Terza <strong>forte</strong> riga</p><p>Quarta riga</p><h2>Un titolo</h2><p>Quinta</p><p style="text-align: center;">Sesta</p>',
  '«ben staccati, come in un blog»: ogni capoverso è un blocco a sé', c.h);
verifica(/Prima riga\n\nSeconda riga\n\nTerza/.test(c.t), 'e nel testo semplice una riga vuota fra i capoversi', JSON.stringify(c.t));
await scegli('nessuno');
await p.click('#copia'); await pausa(300);
c = await appunti();
verifica(c.h === TUTTO, '«senza spazio, come a macchina»: righe unite', c.h);
await scegli('rientro');
await p.click('#copia'); await pausa(300);
c = await appunti();
verifica(c.h === TUTTO, '«con rientro, come nei libri»: righe unite', c.h);
await scegli('stretto');

console.log('E. Note di testo semplice (.txt): le righe vuote sono capoversi veri');
await p.click('#indietro'); await p.click('#impostazioni');
await p.selectOption('#formato', 'txt'); await p.click('#pannello [data-a="chiudi"]');
await p.selectOption('#spazio', 'stretto').catch(() => {});
await p.click('#nuova'); await p.fill('#titolo', 'Semplice');
await p.click('#testo');
await p.keyboard.type('riga a\nriga b\n\nnuovo capoverso\naltra riga');
await pausa(400);
await p.click('#copia'); await pausa(300);
c = await appunti();
verifica(c.h === '<p>riga a<br>riga b</p><p>nuovo capoverso<br>altra riga</p>', 'nel .txt restano due capoversi, con a capo dentro', c.h);

const k = esito();
await br.close(); srv.close();
process.exit(k ? 1 : 0);
