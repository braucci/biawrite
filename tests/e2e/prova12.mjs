/* Collaudo 12 — il dispendio ricalcolato a ogni pesata, nel cockpit (1.9.2).
 * Linea del dispendio a gradini, giudizio e bilancio di ogni giorno sul dispendio valido quel giorno,
 * deficit accumulato. Diario inventato, nello stesso formato di quello reale. */
import { chromium, servi, pausa, finche, verifica, esito, RADICE, AVVIO, piatta } from './lib.mjs';

const PORTA = 8777, URL_ = 'http://localhost:' + PORTA + '/';
const srv = await servi(RADICE, PORTA);
const br = await chromium.launch(AVVIO);
const errori = [];

const PASTO = k => '##### Pasti\n| Alimento | Quantità | kcal |\n|---|---|---|\n| a | 1 | ' + k + ' |\n';
const DIARIO = '# Diario\n\n## Dati di riferimento (02/03/2026)\n- Femmina, 41 anni, statura 1,65 m, peso 74 kg (BMI ≈ 27,2)\n- Peso obiettivo: 62 kg, da raggiungere con perdita di ≈ 0,4 kg/settimana\n' +
  '- BMR (Mifflin-St Jeor) ≈ 1400 kcal; TDEE da formula (PAL 1,4) ≈ 1960 kcal\n- **Target giornaliero: ≈ 1500 kcal**; proteine 80-100 g/die\n' +
  '- Ricalcolo del 05/03/2026 (peso 73,2 kg): BMR = 10·73,2 + 6,25·165 − 5·41 − 161 ≈ 1397 kcal; TDEE (PAL 1,4) ≈ 1956 kcal; soglia invariata 1500 kcal\n' +
  '- Ricalcolo del 08/03/2026 (peso 72,6 kg, pesata dopo colazione): BMR = 10·72,6 + 6,25·165 − 5·41 − 161 ≈ 1391 kcal; TDEE (PAL 1,4) ≈ 1947 kcal; soglia invariata 1500 kcal\n' +
  '- Ricalcolo del 10/03/2026 (peso 72,2 kg): BMR = 10·72,2 + 6,25·165 − 5·41 − 161 ≈ 1387 kcal; TDEE (PAL 1,4) ≈ 1942 kcal; soglia invariata 1500 kcal\n\n## Storico giornaliero\n\n' +
  [['03/03/2026', 'GIORNATA CHIUSA', 1600], ['05/03/2026', 'GIORNATA CHIUSA', 1450], ['08/03/2026', 'GIORNATA CHIUSA', 1400], ['09/03/2026', 'GIORNATA CHIUSA', 1950], ['10/03/2026', 'IN CORSO', 300]]
    .map(([d, st, k]) => '### ' + d + ' — ' + st + ': ' + k + ' kcal (soglia 1500)\n' + PASTO(k)).join('\n');

const ctx = await br.newContext({ viewport: { width: 1240, height: 900 }, serviceWorkers: 'block' });
await piatta(ctx);
const p = await ctx.newPage();
p.on('pageerror', e => errori.push(e.message));
await p.goto(URL_);
await p.click('#solo-locale');
await finche(() => p.evaluate(() => document.querySelector('#app').dataset.vista === 'bacheca'));
await p.evaluate(async t => { await BiaCruscotto.imposta(t, { origine: 'file', modificato: Date.parse('2026-03-10T12:00:00'), dimensione: t.length }); }, DIARIO);
await p.evaluate(() => BiaWrite.comando('diario'));
await finche(() => p.evaluate(() => document.querySelector('#app').dataset.vista === 'diario' && !!document.querySelector('.dz-andamento svg')));

console.log('A. La linea del dispendio');
const linea = await p.evaluate(() => {
  const el = document.querySelector('.dz-andamento .rif.tdee');
  const ys = el ? [...new Set((el.getAttribute('d').match(/[ML][\d.]+ [\d.]+/g) || []).map(c => Math.round(+c.split(' ')[1] * 10) / 10))] : [];
  return { tag: el && el.tagName, livelli: ys.length, sale: ys.length > 1 && ys[ys.length - 1] > ys[0], testo: document.querySelector('.dz-andamento svg').textContent };
});
verifica(linea.tag === 'path' && linea.livelli === 4, 'a gradini: un livello per ogni valore della serie (1960, 1956, 1947, 1942)', linea);
verifica(linea.sale, 'e scende nel tempo (sullo schermo la y cresce)', linea);
verifica(/dispendio 1942/.test(linea.testo) && !/dispendio 1960/.test(linea.testo), 'la scritta dà il valore più recente', linea.testo.slice(0, 120));

console.log('B. Ogni giorno sul suo dispendio');
const giorno = async d => {
  await p.click('.dz-cal [data-giorno="' + d + '"]');
  await pausa(250);
  return p.evaluate(() => ({ fatti: document.querySelector('.dz-giorno').innerText, esito: document.querySelector('.dz-giorno .dz-esito').className }));
};
const g3 = await giorno('2026-03-03');
verifica(/−360 kcal/.test(g3.fatti) && /deficit sul dispendio di 1960/.test(g3.fatti), '3/3: bilancio −360 sul dispendio di partenza', g3.fatti.slice(0, 300));
const g5 = await giorno('2026-03-05');
verifica(/−506 kcal/.test(g5.fatti) && /dispendio di 1956/.test(g5.fatti), '5/3: il ricalcolo vale dal suo stesso giorno', g5.fatti.slice(0, 300));
const g9 = await giorno('2026-03-09');
verifica(/\+3 kcal/.test(g9.fatti) && /surplus sul dispendio di 1947/.test(g9.fatti) && /surplus/.test(g9.esito), '9/3: 1950 kcal sono oltre il dispendio di quel giorno (1947), anche se sotto quello di partenza', g9);
const g10 = await giorno('2026-03-10');
verifica(!/Bilancio stimato/.test(g10.fatti), '10/3, in corso: nessun bilancio', g10.fatti.slice(0, 200));

console.log('C. Il riepilogo');
const sintesi = await p.evaluate(() => document.querySelector('.dz-indici').innerText);
verifica(/Deficit accumulato\s*1\.?410\s*kcal/.test(sintesi) && /Deficit medio\s*353\s*kcal/.test(sintesi), 'deficit accumulato 360 + 506 + 547 − 3 = 1410 kcal, medio 353', sintesi.slice(0, 400));

verifica(errori.length === 0, 'nessun errore nella pagina', errori);
await br.close(); srv.close();
process.exit(esito() ? 1 : 0);
