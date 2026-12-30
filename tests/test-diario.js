/* Collaudo di diario.js: piccoli diari scritti ad arte (dati inventati) e ciò che il lettore deve ricavarne.
 * Aprire tests/test-diario.html nel browser, oppure: node tests/test-diario.js                              */
(function (root) {
  'use strict';
  if (!root.BiaDiario && typeof require === 'function') require('../diario.js');
  const D = root.BiaDiario;
  const casi = [];
  const caso = (nome, fn) => casi.push([nome, fn]);
  const uguale = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const PASTO = (nome, ora, righe, tot) => '##### ' + nome + (ora ? ' (≈ ' + ora + ')' : '') + '\n| Alimento | Quantità | kcal |\n|---|---|---|\n' + righe.map(r => '| ' + r.join(' | ') + ' |').join('\n') + (tot != null ? '\n| **Totale** | | **≈ ' + tot + '** |' : '') + '\n';
  const TESTA = '# Diario\n\n## Dati di riferimento (01/03/2026)\n- Femmina, 41 anni, statura 1,65 m, peso 74 kg (BMI ≈ 27,2)\n- Peso obiettivo: 62 kg, da raggiungere con perdita di ≈ 0,4 kg/settimana\n- BMR (Mifflin-St Jeor) ≈ 1400 kcal; TDEE da formula (PAL 1,4) ≈ 1960 kcal\n- **Target giornaliero: ≈ 1500 kcal**; proteine 80-100 g/die\n- Idratazione: obiettivo ≈ 1,8 l/die di bevande\n\n## Storico giornaliero\n\n';
  const GIORNO = '### 2 marzo 2026 (lunedì) — GIORNATA CHIUSA: 1310 kcal (soglia 1500, margine 190)\nRiepilogo: carboidrati ≈ 150 g, proteine ≈ 82,5 g (obiettivo 80-100), grassi ≈ 40 g, fibra ≈ 21 g.\n\n#### Dettaglio pasti\n\n' +
    PASTO('Colazione', '07:30', [['Latte (*)', '200 ml', '92'], ['Fette biscottate', '4 fette (36 g)', '144']], 236) + '\nMacronutrienti stimati: carboidrati ≈ 40 g (zuccheri ≈ 12 g), proteine ≈ 11 g, grassi ≈ 4 g, fibra ≈ 3 g.\n\n' +
    PASTO('Cena', '20:15', [['Pollo', '180 g', '198'], ['Riso (*)', '≈ 80 g', '286'], ['Olio EVO', '2 cucchiaini', '90'], ['Pane', '—', '500']], 1074) + '\nMacronutrienti stimati: carboidrati ≈ 110 g, proteine ≈ 71,5 g, grassi ≈ 36 g, fibra ≈ 18 g.\n';

  caso('numeri all\'italiana', () => uguale([D.num('≈ 1.640'), D.num('3,5 g'), D.num('**≈ 310**'), D.num('2460'), D.num('—'), D.num('12.345,6')], [1640, 3.5, 310, 2460, null, 12345.6]));
  caso('date in tre forme', () => uguale([D.data('22 novembre 2026').iso, D.data('il 02/05/2026').iso, D.data('2026-11-20').iso, D.data('31/02/2026'), D.data('niente')], ['2026-11-22', '2026-05-02', '2026-11-20', null, null]));
  caso('dati di riferimento', () => { const r = D.leggi(TESTA + GIORNO).rif; return [uguale([r.data, r.sesso, r.eta, r.statura, r.peso, r.pesoObiettivo, r.ritmo, r.bmr, r.tdee, r.target, r.proteine, r.idratazione], ['2026-03-01', 'F', 41, 1.65, 74, 62, 0.4, 1400, 1960, 1500, [80, 100], 1.8]), r]; });
  caso('il peso obiettivo non è scambiato per il peso', () => D.leggi('# D\n## Dati di riferimento\n- Peso obiettivo: 62 kg; statura 1,65 m, peso 74 kg\n### 2 marzo 2026\n' + PASTO('Pranzo', '', [['a', '1', '10']])).rif.peso === 74);
  caso('giorno chiuso: totale, soglia, stato', () => { const g = D.leggi(TESTA + GIORNO).giorni[0]; return [g.data === '2026-03-02' && g.stato === 'chiuso' && g.kcal === 1310 && g.soglia === 1500 && g.deficit === 650, g]; });
  caso('macronutrienti dal riepilogo', () => uguale(D.leggi(TESTA + GIORNO).giorni[0].macro, { c: 150, p: 82.5, g: 40, f: 21 }));
  caso('pasti: nome, ora, righe, totale', () => { const p = D.leggi(TESTA + GIORNO).giorni[0].pasti; return [p.length === 2 && p[0].nome === 'Colazione' && p[0].ora === '07:30' && p[0].kcal === 236 && p[0].righe.length === 2 && p[1].kcal === 1074 && p[1].righe.length === 4, p]; });
  caso('stime marcate con (*) o con ≈', () => { const r = D.leggi(TESTA + GIORNO).giorni[0].pasti; return uguale(r[0].righe.map(x => x.stima).concat(r[1].righe.map(x => x.stima)), [true, false, false, true, false, false]) && r[0].righe[0].nome === 'Latte'; });
  caso('macronutrienti del pasto, zuccheri compresi', () => uguale(D.leggi(TESTA + GIORNO).giorni[0].pasti[0].macro, { c: 40, p: 11, g: 4, f: 3, z: 12 }));
  caso('giornata in corso', () => { const g = D.leggi(TESTA + '### 3 marzo 2026 — IN CORSO: progressivo ≈ 342 kcal (soglia 1500, residuo ≈ 1158)\nProgressivo macronutrienti: carboidrati ≈ 48 g, proteine ≈ 15 g, grassi ≈ 6 g, fibra ≈ 4 g.\n\n' + PASTO('Colazione', '08:20', [['Latte', '200 g', '92'], ['Mela', '200 g', '250']], 342)).giorni[0]; return [g.stato === 'in_corso' && g.kcal === 342 && g.deficit === null && g.macro.p === 15, g]; });
  caso('senza indicazione: chiuso se è passato, in corso se è oggi', () => { const t = TESTA + '### 3 marzo 2026\n' + PASTO('Pranzo', '', [['a', '1', '400']]); return D.leggi(t, '2026-03-05').giorni[0].stato === 'chiuso' && D.leggi(t, '2026-03-03').giorni[0].stato === 'in_corso'; });
  caso('titolo con data numerica e giorno della settimana davanti', () => uguale(D.leggi(TESTA + '### 04/03/2026 — GIORNATA CHIUSA: 900 kcal\n' + PASTO('Cena', '', [['a', '1', '900']]) + '\n### Giovedì 5 marzo 2026\n' + PASTO('Cena', '', [['a', '1', '700']])).giorni.map(g => [g.data, g.kcal]), [['2026-03-04', 900], ['2026-03-05', 700]]));
  caso('senza totale nel titolo vale la somma dei pasti', () => D.leggi(TESTA + '### 6 marzo 2026\n' + PASTO('Pranzo', '', [['a', '1', '400'], ['b', '1', '150']]) + PASTO('Cena', '', [['c', '1', '600']], 600)).giorni[0].kcal === 1150);
  caso('senza riepilogo i macronutrienti sono la somma dei pasti', () => { const g = D.leggi(TESTA + '### 6 marzo 2026 — GIORNATA CHIUSA: 500 kcal\n' + PASTO('Pranzo', '', [['a', '1', '300']]) + '\nMacronutrienti: carboidrati ≈ 30 g, proteine ≈ 20,5 g, grassi ≈ 9 g, fibra ≈ 4 g.\n\n' + PASTO('Cena', '', [['c', '1', '200']]) + '\nMacronutrienti (etichetta): carboidrati 9,5 g, proteine 18 g, grassi 3,2 g, fibra 2,1 g.\n').giorni[0]; return [uguale([g.macro.c, g.macro.p, g.macro.g, g.macro.f], [39.5, 38.5, 12.2, 6.1]), g.macro]; });
  caso('totale del giorno scritto in fondo', () => D.leggi(TESTA + '### 7 marzo 2026 — GIORNATA CHIUSA\n' + PASTO('Cena', '', [['c', '1', '640']]) + '\n**Totale giornaliero finale: ≈ 1.640 kcal — residuo: ≈ 0 kcal**\n').giorni[0].kcal === 1640);
  caso('incongruenze segnalate, senza fermarsi', () => { const m = D.leggi(TESTA + '### 8 marzo 2026 — GIORNATA CHIUSA: 999 kcal\n' + PASTO('Cena', '', [['c', '1', '600'], ['d', '1', '100']], 650)); return [m.avvisi.length === 2 && m.giorni[0].kcal === 999 && m.giorni[0].pasti[0].kcal === 650, m.avvisi]; });
  caso('passi: non si confondono con l\'ora', () => D.leggi(TESTA + '### 9 marzo 2026 — GIORNATA CHIUSA: 600 kcal\nPassi del giorno (orologio, parziali alle 21:30 circa): ≈ 3.900.\n' + PASTO('Cena', '', [['c', '1', '600']])).giorni[0].passi === 3900);
  caso('acqua dichiarata, in millilitri o in litri', () => uguale(['Acqua: 500 ml di acqua frizzante entro le 17:00', 'Acqua: ≈ 1,5 l'].map(a => D.leggi(TESTA + '### 9 marzo 2026 — GIORNATA CHIUSA: 600 kcal\n\n' + a + '\n\n' + PASTO('Cena', '', [['c', '1', '600']])).giorni[0].acqua), [500, 1500]));
  caso('peso, vita e collo scritti nel giorno', () => { const g = D.leggi(TESTA + '### 9 marzo 2026 — GIORNATA CHIUSA: 600 kcal\nPeso: 73,4 kg a digiuno. Circonferenza vita: 91,5 cm; collo 38 cm.\n' + PASTO('Cena', '', [['c', '1', '600']])).giorni[0]; return [uguale([g.peso, g.vita, g.collo], [73.4, 91.5, 38]), g]; });
  caso('«peso obiettivo» e «5 kg persi» non sono pesate', () => { const g = D.leggi(TESTA + '### 9 marzo 2026 — GIORNATA CHIUSA: 600 kcal\nPeso obiettivo: 62 kg. Ricalcolo del peso ogni 5 kg persi. Peso della pizza ≈ 280 g.\n' + PASTO('Cena', '', [['c', '1', '600']])).giorni[0]; return g.peso === null; });
  const G9 = (testo) => TESTA + '### 9 marzo 2026 — GIORNATA CHIUSA: 600 kcal\n' + testo + '\n' + PASTO('Cena', '', [['c', '1', '600']]);
  caso('una spiegazione con «peso … kg» non è una pesata', () => { const m = D.leggi(G9('Note: regola di Hall: 24 kcal/die di variazione dell\'introito ≈ 1 kg di variazione finale del peso; a 1500 kcal fisse peso di equilibrio ≈ 61 kg, costante di tempo ≈ 300 giorni.'), '2026-03-10'); return [m.giorni[0].peso === null && !m.misure.some(x => x.data === '2026-03-09'), m.misure]; });
  caso('una previsione non è una pesata', () => { const m = D.leggi(G9('Previsione della pesata di lunedì 16/03, a digiuno: ≈ 72,6-72,8 kg, con oscillazione ± 0,5 kg.\nStima del peso a fine mese: 71,9 kg.'), '2026-03-10'); return [m.giorni[0].peso === null, m.giorni[0]]; });
  caso('voci di pesata nelle forme consuete', () => uguale(['Peso: 73,4 kg', '- Pesata (07:48): 73,1 kg, a digiuno', '**Peso**: 72,9 kg', 'Peso del mattino: 72,7 kg', 'Pesata di controllo: 72,5 kg'].map(r => D.leggi(G9(r), '2026-03-10').giorni[0].peso), [73.4, 73.1, 72.9, 72.7, null]));
  caso('la tabella delle misure prevale sulla voce del giorno', () => { const m = D.leggi(TESTA.replace('## Storico', '## Monitoraggio\n\n### Peso e misure\n| Data | Peso (kg) | Vita (cm) | Collo (cm) |\n|---|---|---|---|\n| 09/03/2026 | 73,8 | — | — |\n\n## Storico') + '### 9 marzo 2026 — GIORNATA CHIUSA: 600 kcal\nPeso: 73,4 kg.\n' + PASTO('Cena', '', [['c', '1', '600']]), '2026-03-10').misure.find(x => x.data === '2026-03-09'); return [m.peso === 73.8 && m.fonte === 'misura', m]; });
  caso('nel testo generale: niente date future né previsioni', () => { const m = D.leggi(TESTA.replace('## Storico', '## Monitoraggio\n- ultima misura 75,2 kg il 03/02/2026; previsione 72,0 kg il 30/03/2026; obiettivo 62 kg al 15/09/2026\n- stima del piano: 70,5 kg del 20/04/2026\n\n## Storico') + GIORNO, '2026-03-10').misure; return [uguale(m.map(x => [x.data, x.peso]), [['2026-02-03', 75.2], ['2026-03-01', 74]]), m]; });
  caso('pesata incoerente con le vicine: scartata e segnalata', () => { const m = D.leggi(TESTA + ['### 4 marzo 2026 — GIORNATA CHIUSA: 600 kcal\nPeso: 73,6 kg', '### 7 marzo 2026 — GIORNATA CHIUSA: 600 kcal\nPeso: 73,1 kg', '### 9 marzo 2026 — GIORNATA CHIUSA: 600 kcal\nPeso: 61 kg'].map(t => t + '\n' + PASTO('Cena', '', [['c', '1', '600']])).join('\n'), '2026-03-10'); const i = D.indicatori(m); return [uguale(m.misure.map(x => [x.data, x.peso]), [['2026-03-01', 74], ['2026-03-04', 73.6], ['2026-03-07', 73.1]]) && m.giorni[2].peso === null && i.peso.valore === 73.1 && m.avvisi.some(a => /^09\/03: peso 61 kg scartato/.test(a)), m.avvisi]; });
  caso('due sole pesate in disaccordo: restano entrambe', () => { const m = D.leggi('# D\n## Storico\n### 2 marzo 2026 — GIORNATA CHIUSA: 600 kcal\nPeso: 80 kg\n' + PASTO('Cena', '', [['c', '1', '600']]) + '\n### 4 marzo 2026 — GIORNATA CHIUSA: 600 kcal\nPeso: 70 kg\n' + PASTO('Cena', '', [['c', '1', '600']]), '2026-03-10'); return [m.misure.length === 2, m.misure]; });
  caso('misure: riferimento, storico nel testo, tabella, giorni', () => { const m = D.leggi(TESTA.replace('## Storico', '## Monitoraggio\n- ultima misura 75,2 kg il 03/02/2026 (76,0 kg il 20/01/2026)\n\n### Misure\n| Data | Peso (kg) | Vita (cm) | Collo |\n|---|---|---|---|\n| 05/03/2026 | 73,8 | 92 | — |\n| 12 marzo 2026 | 73,1 | 91 | 37,5 |\n\n## Storico') + '### 9 marzo 2026 — GIORNATA CHIUSA: 600 kcal\nPeso: 73,4 kg.\n' + PASTO('Cena', '', [['c', '1', '600']])).misure; return [uguale(m.map(x => [x.data, x.peso, x.vita || null, x.collo || null]), [['2026-01-20', 76, null, null], ['2026-02-03', 75.2, null, null], ['2026-03-01', 74, null, null], ['2026-03-05', 73.8, 92, null], ['2026-03-09', 73.4, null, null], ['2026-03-12', 73.1, 91, 37.5]]), m]; });
  // dispendio ricalcolato a ogni pesata (dati inventati, stesso formato del diario reale)
  const RIC = '# Diario\n\n## Dati di riferimento (02/03/2026)\n- Femmina, 41 anni, statura 1,65 m, peso 74 kg (BMI ≈ 27,2)\n- Peso obiettivo: 62 kg, da raggiungere con perdita di ≈ 0,4 kg/settimana\n- BMR (Mifflin-St Jeor) ≈ 1400 kcal; TDEE da formula (PAL 1,4) ≈ 1960 kcal\n- **Target giornaliero: ≈ 1500 kcal**; proteine 80-100 g/die\n- Ricalcolo del target ogni 5 kg persi\n' +
    '- Ricalcolo del 08/03/2026 (peso 72,6 kg, pesata dopo colazione): BMR = 10·72,6 + 6,25·165 − 5·41 − 161 ≈ 1391 kcal; TDEE (PAL 1,4) ≈ 1947 kcal; soglia invariata 1500 kcal (deficit ≈ 447 kcal, ≈ 0,41 kg/settimana); BMI ≈ 26,7\n' +
    '- Ricalcolo del 05/03/2026 (peso 73,2 kg): BMR = 10·73,2 + 6,25·165 − 5·41 − 161 ≈ 1397 kcal; TDEE (PAL 1,4) ≈ 1956 kcal; soglia invariata 1500 kcal (deficit ≈ 456 kcal, ≈ 0,41 kg/settimana); BMI ≈ 26,9\n' +
    '- Ricalcolo del 10/03/2026 (peso 72,2 kg): BMR = 10·72,2 + 6,25·165 − 5·41 − 161 ≈ 1387 kcal; TDEE (PAL 1,4) ≈ 1942 kcal; soglia invariata 1500 kcal\n\n## Storico giornaliero\n\n' +
    [['01/03/2026', 'GIORNATA CHIUSA', 1500], ['03/03/2026', 'GIORNATA CHIUSA', 1600], ['05/03/2026', 'GIORNATA CHIUSA', 1450], ['07/03/2026', 'GIORNATA CHIUSA', 1500], ['08/03/2026', 'GIORNATA CHIUSA', 1400], ['09/03/2026', 'GIORNATA CHIUSA', 1950], ['10/03/2026', 'IN CORSO', 300]]
      .map(([d, st, k]) => '### ' + d + ' — ' + st + ': ' + k + ' kcal (soglia 1500)\n' + PASTO('Pasti', '', [['a', '1', String(k)]])).join('\n');
  caso('dispendio: valore di partenza e un punto per ricalcolo, in ordine di data', () => { const r = D.leggi(RIC, '2026-03-10').rif; return [uguale(r.tdeeSerie.map(p => [p.data, p.tdee, p.bmr]), [['2026-03-02', 1960, 1400], ['2026-03-05', 1956, 1397], ['2026-03-08', 1947, 1391], ['2026-03-10', 1942, 1387]]), r.tdeeSerie]; });
  caso('dispendio: rif.tdee è il più recente, le altre letture non cambiano', () => { const r = D.leggi(RIC, '2026-03-10').rif; return [uguale([r.tdee, r.bmr, r.tdeeIniziale, r.bmrIniziale, r.peso, r.ritmo, r.target, r.pesoObiettivo], [1942, 1387, 1960, 1400, 74, 0.4, 1500, 62]), r]; });
  caso('deficit di ogni giorno sul dispendio valido quel giorno', () => { const m = D.leggi(RIC, '2026-03-10'); return [uguale(m.giorni.map(g => [g.data.slice(8), g.tdee, g.deficit]), [['01', 1960, 460], ['03', 1960, 360], ['05', 1956, 506], ['07', 1956, 456], ['08', 1947, 547], ['09', 1947, -3], ['10', 1942, null]]), m.giorni.map(g => [g.data, g.tdee, g.deficit])]; });
  caso('deficit cumulato e medio sui dispendi del giorno', () => { const i = D.indicatori(D.leggi(RIC, '2026-03-10')); return [i.deficitCumulato === 2326 && Math.round(i.mediaDeficit * 100) === 38767, [i.deficitCumulato, i.mediaDeficit]]; });
  caso('tdeeAl: dal giorno del ricalcolo compreso; prima del primo punto il valore di partenza', () => { const r = D.leggi(RIC, '2026-03-10').rif; return uguale(['2026-02-20', '2026-03-04', '2026-03-05', '2026-03-09', '2026-12-31'].map(d => D.tdeeAl(r, d)), [1960, 1960, 1956, 1947, 1942]); });
  caso('senza ricalcoli tutto come prima', () => { const m = D.leggi(TESTA + GIORNO); return [m.rif.tdee === 1960 && m.rif.tdeeSerie.length === 1 && m.giorni[0].tdee === 1960 && m.giorni[0].deficit === 650, m.rif.tdeeSerie]; });
  caso('solo ricalcoli, senza valore di partenza: prima del primo vale il primo', () => { const m = D.leggi('# D\n## Dati di riferimento\n- Ricalcolo del 05/03/2026 (peso 73 kg): BMR = 10·73 + … ≈ 1395 kcal; TDEE (PAL 1,4) ≈ 1953 kcal\n### 3 marzo 2026 — GIORNATA CHIUSA: 1500 kcal\n' + PASTO('Pasti', '', [['a', '1', '1500']]) + '\n### 6 marzo 2026 — GIORNATA CHIUSA: 1400 kcal\n' + PASTO('Pasti', '', [['a', '1', '1400']]), '2026-03-10'); return [uguale([m.rif.tdee, m.rif.bmr, m.rif.peso, m.giorni.map(g => g.deficit)], [1953, 1395, 73, [453, 553]]), m.rif]; });
  caso('sezioni generali conservate, lo storico no', () => { const s = D.leggi(TESTA + GIORNO).sezioni; return [s.length === 1 && s[0].titolo === 'Dati di riferimento (01/03/2026)' && s[0].md.includes('Target giornaliero'), s]; });
  caso('i giorni escono in ordine di data, qualunque sia l\'ordine nel file', () => uguale(D.leggi(TESTA + ['10', '8', '9'].map(g => '### ' + g + ' marzo 2026 — GIORNATA CHIUSA: 500 kcal\n' + PASTO('Cena', '', [['c', '1', '500']])).join('\n')).giorni.map(g => g.data), ['2026-03-08', '2026-03-09', '2026-03-10']));
  caso('giorno scritto due volte: vale l\'ultimo, con avviso', () => { const m = D.leggi(TESTA + '### 8 marzo 2026 — GIORNATA CHIUSA: 500 kcal\n' + PASTO('Cena', '', [['c', '1', '500']]) + '\n### 8 marzo 2026 — GIORNATA CHIUSA: 700 kcal\n' + PASTO('Cena', '', [['c', '1', '700']])); return m.giorni.length === 1 && m.giorni[0].kcal === 700 && m.avvisi.length === 1; });
  caso('un titolo con una data in mezzo non è un giorno', () => D.leggi(TESTA + '### Nota sul 3 marzo 2026\ntesto\n' + GIORNO).giorni.length === 1);
  caso('una tabella senza kcal non è un pasto: resta fra le note', () => { const g = D.leggi(TESTA + '### 8 marzo 2026 — GIORNATA CHIUSA: 500 kcal\n#### Farmaci\n| Nome | Dose |\n|---|---|\n| Vitamina D | 1 |\n\n' + PASTO('Cena', '', [['c', '1', '500']])).giorni[0]; return g.pasti.length === 1 && g.note.includes('Vitamina D'); });
  caso('un titolo dentro un blocco di codice non conta', () => D.leggi(TESTA + '```\n### 1 gennaio 2020\n```\n' + GIORNO).giorni.length === 1);
  caso('fine riga di Windows e BOM', () => D.leggi('﻿' + (TESTA + GIORNO).replace(/\n/g, '\r\n')).giorni[0].kcal === 1310);
  caso('testo qualunque: nessun giorno, nessun errore', () => { const m = D.leggi('# Lista della spesa\n\n- pane\n- latte\n'); return m.giorni.length === 0 && m.misure.length === 0; });
  caso('file vuoto', () => D.leggi('').giorni.length === 0 && D.leggi(null).giorni.length === 0);
  caso('indicatori: medie e deficit sui soli giorni chiusi', () => {
    const t = TESTA + [['2', 1300, 150, 80, 40, 20], ['3', 1500, 160, 90, 50, 22], ['4', 1700, 170, 100, 60, 24]].map(x => '### ' + x[0] + ' marzo 2026 — GIORNATA CHIUSA: ' + x[1] + ' kcal (soglia 1500)\nRiepilogo: carboidrati ≈ ' + x[2] + ' g, proteine ≈ ' + x[3] + ' g, grassi ≈ ' + x[4] + ' g, fibra ≈ ' + x[5] + ' g.\n' + PASTO('Cena', '', [['c', '1', String(x[1])]])).join('\n') +
      '\n### 5 marzo 2026 — IN CORSO: progressivo ≈ 200 kcal (soglia 1500)\n' + PASTO('Colazione', '', [['c', '1', '200']]);
    const o = D.indicatori(D.leggi(t, '2026-03-05'));
    return [uguale([o.giorni, o.chiusi, o.mediaKcal, o.sottoSoglia, o.serie, o.mediaP, o.mediaF, o.mediaDeficit, o.deficitCumulato, Math.round(o.kgTeorici * 1e4)], [4, 3, 1500, 2, 0, 90, 22, 460, 1380, Math.round(1380 / 7700 * 1e4)]), o];
  });
  caso('indicatori: peso, BMI, arrivo secondo il piano', () => {
    const o = D.indicatori(D.leggi(TESTA + '### 15 marzo 2026 — GIORNATA CHIUSA: 1500 kcal\nPeso: 73 kg.\n' + PASTO('Cena', '', [['c', '1', '1500']])));
    return [o.peso.valore === 73 && o.peso.data === '2026-03-15' && o.variazione === -1 && Math.abs(o.bmi - 73 / 1.65 / 1.65) < 1e-9 && o.daPerdere === 11 && Math.abs(o.progresso - 1 / 12) < 1e-9 && Math.abs(o.settimanePiano - 27.5) < 1e-9 && o.arrivoPiano === '2026-09-24' && Math.abs(o.ritmoDeficit - 460 * 7 / 7700) < 1e-9, o];
  });
  caso('indicatori: quota di energia da proteine, carboidrati, grassi', () => { const q = D.indicatori(D.leggi(TESTA + '### 2 marzo 2026 — GIORNATA CHIUSA: 1300 kcal\nRiepilogo: carboidrati ≈ 100 g, proteine ≈ 100 g, grassi ≈ 100 g.\n' + PASTO('Cena', '', [['c', '1', '1300']]))).quote; return [Math.abs(q[0] - 400 / 1700) < 1e-9 && Math.abs(q[2] - 900 / 1700) < 1e-9, q]; });
  caso('indicatori di un diario con il solo giorno in corso', () => { const o = D.indicatori(D.leggi(TESTA + '### 5 marzo 2026 — IN CORSO: progressivo ≈ 200 kcal\n' + PASTO('Colazione', '', [['c', '1', '200']]))); return o.chiusi === 0 && o.mediaKcal === null && o.kgTeorici === null && o.serie === 0; });

  /* ---------------------------------------------------------------- il diario a più file: giornaliero.csv */
  const CSV = [
    'data,stato,kcal,soglia_kcal,tdee_kcal,carboidrati_g,proteine_g,grassi_g,fibra_g,colazione_kcal,pranzo_kcal,spuntini_kcal,cena_kcal,peso_kg,peso_condizioni,peso_digiuno_stima_kg,vita_cm,collo_cm,passi,note',
    '2026-11-20,chiuso,1710,1900,2460,190,88,58,24,410,620,120,560,92.0,non_standard,,,,5200,"Peso dichiarato, condizioni non standardizzate"',
    '2026-11-21,chiuso,1665,1900,2460,205,79,52,18,350,480,90,745,,,,,,3100,"Cena fuori"',
    '2026-11-22,chiuso,1620,1900,2460,188,93,51,27,380,700,140,400,,,,,,2600,""',
    '2026-11-23,chiuso,1580,1900,2448,176,101,47,29,360,610,110,500,91.4,dopo_colazione,90.9,,,4800,""',
    '2026-11-24,chiuso,1530,1900,2448,168.5,84,53.5,21,390,520,180,440,,,,,,3900,"Passi parziali alle 18:30"',
    '2026-11-25,chiuso,1540,1900,2448,171,82.5,49,26.5,340,590,150,460,,,,,,,""',
    '2026-11-26,chiuso,1750,1900,2431,183,98,61,19,370,560,0,820,90.9,dopo_colazione,90.3,,,,""',
    '2026-11-27,chiuso,1830,1900,2431,214.5,81,68,22,355,690,0,785,,,,,,,""',
    '2026-11-28,chiuso,1690,1900,2431,201,86,55,18.5,400,575,10,705,,,,,,,"Cena fuori"',
    '2026-11-29,chiuso,1610,1900,2425,192,90.5,48,25,345,630,130,505,89.6,dopo_colazione,89.1,,,,""',
    '2026-11-30,chiuso,1600,1900,2433,181,99.5,46.5,23.5,365,600,145,490,90.2,dopo_colazione,89.7,,,,"Pesata della settimana"',
    '2026-12-01,in_corso,320,1900,2428,52,14,6,8,320,,,,89.5,dopo_colazione,88.9,,,,""',
  ];
  const CSV_TXT = CSV.join('\n') + '\n';
  const RIFERIMENTO = '# Riferimento\n\n## Dati di partenza\n- Statura e peso. Peso di partenza 92 kg (20/11/2026, dichiarato; BMI ≈ 29,7). Obiettivo 76 kg (BMI ≈ 24,5), con perdita di ≈ 0,5 kg/settimana.\n' +
    '- Soglia giornaliera 1900 kcal (mai sotto 1600 kcal); proteine 90-110 g/die; fibra 25-30 g/die; acqua almeno 2 l.\n\n## Ricalcoli\n- Ricalcolo del 23/11/2026: TDEE ≈ 2999 kcal (dato che il CSV prevale, questo non conta)\n';
  const CARTELLA = { 'giornaliero.csv': CSV_TXT, 'riferimento.md': RIFERIMENTO, 'giorni/2026-11-30.md': '# 30 novembre 2026\n\n| Alimento | kcal |\n|---|---|\n| Pane | 100 |\n', 'giorni/2026-11-29.md': '# 29 novembre\n', 'settimane-2026.md': '# Settimane 2026\n\n## Settimana 47\ntesto\n', 'prodotti.md': '# Prodotti\n\n- Latte\n- Pane\n' };
  const NOTA_DIFFICILE = '2026-11-19,chiuso,1700,1900,2460,,,,,,,,,,,,,,,"Cena da Mario, ""pizza"" e birra, poi: ""basta!""\nsecondo rigo della nota"';
  const M = () => D.leggiCartella(CARTELLA, '2026-12-01');
  const G = (m, d) => m.giorni.find(g => g.data === d);

  caso('CSV: apici, virgole, apici doppiati e a capo dentro i campi (RFC 4180)', () => { const r = D.csv('a,"b,c","d ""e"" f","g\nh",\n1,2,3,4,5\n').righe; return [uguale(r, [['a', 'b,c', 'd "e" f', 'g\nh', ''], ['1', '2', '3', '4', '5']]), r]; });
  caso('CSV: BOM, fine riga CRLF e CR, righe vuote, campo vuoto fra apici', () => { const r = D.csv('﻿a,b\r\n\r\n"",x\r\n1,2\r3,4').righe; return [uguale(r, [['a', 'b'], ['', 'x'], ['1', '2'], ['3', '4']]), r]; });
  caso('CSV: un campo fra apici lasciato aperto è segnalato', () => { const c = D.csv('a,"b\nc'); return c.avvisi.length === 1 && c.righe[0][1] === 'b\nc'; });
  caso('CSV: la riga dei giorni — vuoto è null, i numeri sono numeri', () => { const g = G(M(), '2026-11-24'); return [g.kcal === 1530 && g.carboidrati === 168.5 && g.grassi === 53.5 && g.peso === null && g.pesoCondizioni === null && g.vita === null && g.collo === null && g.passi === 3900 && g.pasti.colazione === 390, g]; });
  caso('CSV: le colonne si leggono per nome: ordine diverso, colonne sconosciute ignorate, colonne assenti', () => {
    const t = 'passi,futura,kcal,DATA,stato\n1000,x,1500,2026-11-20,chiuso\n';
    const g = D.leggiCsv(t).giorni[0];
    return [g.data === '2026-11-20' && g.kcal === 1500 && g.passi === 1000 && g.tdee === null && g.soglia === null && g.pasti.cena === null && g.deficit === null, g];
  });
  caso('CSV: senza la colonna «data» è un errore chiaro', () => { try { D.leggiCsv('kcal,stato\n1,chiuso\n'); return false; } catch (e) { return /data/.test(e.message); } });
  caso('CSV: dati non validi segnalati e ignorati, senza fermarsi', () => {
    const c = D.leggiCsv('data,stato,kcal,passi\n2026-11-20,chiuso,"1,500",10\n2026-13-45,chiuso,1,1\n2026-11-21,boh,1500,1,5\n2026-11-22,chiuso,1500,abc\n');
    const g = c.giorni;
    return [g.length === 3 && g[0].kcal === null && g[1].stato === 'chiuso' && g[2].passi === null && c.avvisi.length === 4, c.avvisi];
  });
  caso('CSV: stato assente → chiuso, o in corso se la data è oggi o dopo', () => { const g = D.leggiCsv('data,kcal\n2026-11-20,1\n2026-12-01,2\n', '2026-12-01').giorni; return g[0].stato === 'chiuso' && g[1].stato === 'in_corso'; });
  caso('CSV: giorno scritto due volte, vale l\'ultimo; ordine cronologico comunque', () => { const c = D.leggiCsv('data,stato,kcal\n2026-11-22,chiuso,1\n2026-11-20,chiuso,2\n2026-11-22,chiuso,3\n'); return c.giorni.map(g => g.data + ':' + g.kcal).join() === '2026-11-20:2,2026-11-22:3' && c.avvisi.length === 1; });
  caso('CSV: i pasti che non sommano al totale sono segnalati', () => { const c = D.leggiCsv('data,stato,kcal,colazione_kcal,pranzo_kcal,spuntini_kcal,cena_kcal\n2026-11-20,chiuso,1000,100,200,0,300\n'); return c.avvisi.length === 1 && /sommano 600/.test(c.avvisi[0]); });

  caso('valori attesi: deficit del 30/11 = 833 e del 20/11 = 750 kcal', () => { const m = M(); return [G(m, '2026-11-30').deficit === 833 && G(m, '2026-11-20').deficit === 750, [G(m, '2026-11-30').deficit, G(m, '2026-11-20').deficit]]; });
  caso('valori attesi: media kcal 23–29/11 = 1647,1 su 7 giornate chiuse', () => { const r = D.mediaPeriodo(M(), 'kcal', '2026-11-23', '2026-11-29'); return [r.giorni === 7 && Math.round(r.valore * 10) / 10 === 1647.1, r]; });
  caso('valori attesi: il 1/12 è in corso ed è escluso dalle medie', () => {
    const m = M(), g = G(m, '2026-12-01'), o = D.indicatori(m);
    const senza = D.mediaPeriodo(m, 'kcal', '2026-11-20', '2026-12-01');
    return [g.stato === 'in_corso' && g.deficit === null && o.chiusi === 11 && o.giorni === 12 && senza.giorni === 11 && o.inCorso.data === '2026-12-01' && o.sottoSoglia === 11, [o.chiusi, senza]];
  });
  caso('valori attesi: pesoDigiuno 30/11 = 89.7; peso 1/12 = 89.5 dopo colazione', () => { const m = M(); return [G(m, '2026-11-30').pesoDigiuno === 89.7 && G(m, '2026-12-01').peso === 89.5 && G(m, '2026-12-01').pesoCondizioni === 'dopo_colazione', 0]; });
  caso('valori attesi: spuntini 26/11 = 0 (giornata chiusa), 1/12 = null (in corso)', () => { const m = M(); return [G(m, '2026-11-26').pasti.spuntini === 0 && G(m, '2026-12-01').pasti.spuntini === null && G(m, '2026-12-01').pasti.pranzo === null, 0]; });
  caso('la giornata in corso non entra nel deficit cumulato né nelle medie dei macronutrienti', () => {
    const m = M(), o = D.indicatori(m), ch = m.giorni.filter(g => g.stato === 'chiuso');
    const def = ch.reduce((t, g) => t + (g.tdee - g.kcal), 0);
    return [o.deficitCumulato === def && Math.abs(o.mediaKcal - ch.reduce((t, g) => t + g.kcal, 0) / 11) < 1e-9 && Math.abs(o.mediaP - ch.reduce((t, g) => t + g.proteine, 0) / 11) < 1e-9, [o.deficitCumulato, def]];
  });
  caso('il dispendio viene da ogni riga: linea a gradini e valore più recente', () => {
    const r = M().rif;
    return [uguale(r.tdeeSerie.map(p => p.data.slice(5) + ':' + p.tdee), ['11-20:2460', '11-23:2448', '11-26:2431', '11-29:2425', '11-30:2433', '12-01:2428']) && r.tdee === 2428 && D.tdeeAl(r, '2026-11-25') === 2448 && D.tdeeAl(r, '2026-11-19') === 2460 && D.tdeeAl(r, '2026-12-05') === 2428, r.tdeeSerie];
  });
  caso('il deficit di ogni giornata chiusa usa il dispendio della sua riga', () => { const m = M(); return uguale(m.giorni.filter(g => g.stato === 'chiuso').map(g => g.deficit), [750, 795, 840, 868, 918, 908, 681, 601, 741, 815, 833]); });
  caso('peso: tendenza dal digiuno stimato; la pesata dichiarata resta riconoscibile', () => {
    const m = M(), mi = d => m.misure.find(x => x.data === d);
    return [uguale(m.misure.map(x => [x.data.slice(5), x.peso, x.tendenza, x.fonte]), [['11-20', 92, null, 'dichiarato'], ['11-23', 91.4, 90.9, 'misura'], ['11-26', 90.9, 90.3, 'misura'], ['11-29', 89.6, 89.1, 'misura'], ['11-30', 90.2, 89.7, 'misura'], ['12-01', 89.5, 88.9, 'misura']]) && mi('2026-11-20').condizioni === 'non_standard', m.misure];
  });
  caso('peso: senza stima vale la pesata se è fatta a digiuno, non se è dopo colazione', () => {
    const g = D.leggiCsv('data,stato,peso_kg,peso_condizioni,peso_digiuno_stima_kg\n2026-11-20,chiuso,100,digiuno,\n2026-11-21,chiuso,101,dopo_colazione,\n2026-11-22,chiuso,102,non_standard,\n2026-11-23,chiuso,103,dopo_colazione,100.5\n').giorni;
    return [uguale(g.map(x => x.pesoTendenza), [100, null, null, 100.5]), g.map(x => x.pesoTendenza)];
  });
  caso('indicatori del peso: la tendenza conta la strada fatta, ma il misurato c\'è sempre', () => {
    const o = D.indicatori(M());
    return [o.peso.valore === 89.5 && o.peso.condizioni === 'dopo_colazione' && o.peso.tendenza === 88.9 && o.pesoTendenza.valore === 88.9 && o.pesoIniziale.peso === 92 &&
      o.variazione === -3.1 && o.daPerdere === 12.9 && Math.abs(o.bmi - 88.9 / 1.76 / 1.76) < 1e-9 && Math.abs(o.progresso - 3.1 / 16) < 1e-9, o];
  });
  caso('riferimento.md: i valori fissi dalle due righe stabili', () => {
    const r = M().rif;
    return [uguale([r.data, r.peso, r.pesoObiettivo, r.ritmo, r.target, r.minimo, r.proteine, r.fibra, r.statura], ['2026-11-20', 92, 76, 0.5, 1900, 1600, [90, 110], [25, 30], 1.76]), r];
  });
  caso('riferimento.md: la soglia del singolo giorno resta quella della colonna', () => { const t = CSV_TXT.replace('2026-11-24,chiuso,1530,1900', '2026-11-24,chiuso,1530,1700'); const m = D.leggiCartella(Object.assign({}, CARTELLA, { 'giornaliero.csv': t }), '2026-12-01'); return G(m, '2026-11-24').soglia === 1700 && G(m, '2026-11-25').soglia === 1900 && m.rif.target === 1900; });
  caso('riferimento.md: se la soglia non c\'è vale quella dell\'ultimo giorno, con avviso', () => { const m = D.leggiCartella({ 'giornaliero.csv': CSV_TXT, 'riferimento.md': '# R\nniente\n' }, '2026-12-01'); return m.rif.target === 1900 && m.rif.peso === null && m.avvisi.length === 3; });
  caso('senza riferimento.md il diario si legge lo stesso', () => { const m = D.leggiCartella({ 'giornaliero.csv': CSV_TXT }, '2026-12-01'); return m.giorni.length === 12 && m.rif.target === 1900 && m.avvisi.some(a => /Manca riferimento\.md/.test(a)) && D.indicatori(m).chiusi === 11; });
  caso('la riga con virgola e apici doppi nella nota arriva intatta, e il resto non cambia', () => {
    const m = D.leggiCartella(Object.assign({}, CARTELLA, { 'giornaliero.csv': CSV[0] + '\n' + NOTA_DIFFICILE + '\n' + CSV.slice(1).join('\n') + '\n' }), '2026-12-01');
    const n = G(m, '2026-11-19');
    return [n.note === 'Cena da Mario, "pizza" e birra, poi: "basta!"\nsecondo rigo della nota' && n.kcal === 1700 && G(m, '2026-11-20').note === 'Peso dichiarato, condizioni non standardizzate' && G(m, '2026-11-30').deficit === 833 &&
      m.giorni.length === 13 && D.mediaPeriodo(m, 'kcal', '2026-11-23', '2026-11-29').valore.toFixed(1) === '1647.1', n.note];
  });
  caso('la nota vuota è null; le note con virgole del file originale restano intere', () => { const m = M(); return G(m, '2026-11-22').note === null && G(m, '2026-11-24').note === 'Passi parziali alle 18:30'; });
  caso('CSV con BOM e fine riga CRLF', () => { const m = D.leggiCartella({ 'giornaliero.csv': '﻿' + CSV.join('\r\n') + '\r\n' }, '2026-12-01'); return m.giorni.length === 12 && G(m, '2026-11-20').note === 'Peso dichiarato, condizioni non standardizzate' && G(m, '2026-11-30').deficit === 833; });
  caso('consultazione: i file dei giorni dal più recente, i documenti, i nomi non ancora letti', () => {
    const m = D.leggiCartella(Object.assign({}, CARTELLA, { 'giorni/xx.md': 'no' }), '2026-12-01', ['giorni/2026-11-28.md', 'settimane-2025.md']);
    return [uguale(m.dettagli.map(x => x.data), ['2026-11-30', '2026-11-29', '2026-11-28']) && uguale(m.documenti.map(x => x.percorso), ['riferimento.md', 'settimane-2026.md', 'settimane-2025.md', 'prodotti.md']) &&
      m.documenti[0].titolo === 'Riferimento' && m.documenti[2].md === null && m.documenti[1].titolo === 'Settimane 2026', m.documenti.map(x => x.percorso)];
  });
  caso('ripiego: senza giornaliero.csv vale il vecchio diario-alimentare.md', () => {
    const m = D.leggiCartella({ 'diario-alimentare.md': TESTA + GIORNO, 'riferimento.md': RIFERIMENTO }, '2026-03-05');
    return m.origine === 'md' && m.giorni.length === 1 && m.giorni[0].kcal === 1310 && Array.isArray(m.giorni[0].pasti) && m.documenti.length === 0;
  });
  caso('con il CSV, il vecchio file non si guarda nemmeno', () => D.leggiCartella(Object.assign({}, CARTELLA, { 'diario-alimentare.md': TESTA + GIORNO }), '2026-12-01').origine === 'csv');
  caso('cartella senza diario: errore chiaro', () => { try { D.leggiCartella({ 'prodotti.md': '# P' }); return false; } catch (e) { return /giornaliero\.csv/.test(e.message); } });

  /* ---------------------------------------------------------------- giorni «sospesi» (1.10.2): dati inventati */
  const RIGHE_SOSP = [
    '2026-12-01,sospeso,,1900,2428,,,,,310,,,,89.4,dopo_colazione,88.8,,,,"Registrazione interrotta"',
    '2026-12-02,sospeso,,1900,2428,,,,,,,,,90.1,dopo_colazione,89.6,,,,""',
    '2026-12-03,in_corso,200,1900,2428,30,8,4,3,200,,,,,,,,,,""',
  ];
  const CSV_SOSP = CSV.slice(0, 12).concat(RIGHE_SOSP).join('\n') + '\n';
  const MS = () => D.leggiCartella({ 'giornaliero.csv': CSV_SOSP, 'riferimento.md': RIFERIMENTO }, '2026-12-03');
  caso('sospeso: stato valido, nessun avviso, kcal e macronutrienti vuoti', () => {
    const m = MS(), a = G(m, '2026-12-01'), b = G(m, '2026-12-02');
    return [a.stato === 'sospeso' && b.stato === 'sospeso' && a.kcal === null && a.macro.p === null && a.deficit === null && m.avvisi.length === 0, m.avvisi];
  });
  caso('sospeso: restano le pesate, la stima a digiuno e i pasti registrati', () => {
    const m = MS(), a = G(m, '2026-12-01');
    return [a.peso === 89.4 && a.pesoCondizioni === 'dopo_colazione' && a.pesoDigiuno === 88.8 && a.pasti.colazione === 310 && a.pasti.pranzo === null &&
      m.misure.some(x => x.data === '2026-12-02' && x.peso === 90.1 && x.tendenza === 89.6), m.misure.length];
  });
  caso('sospeso: fuori da medie, conteggi, serie e deficit; dentro la tendenza del peso', () => {
    const m = MS(), o = D.indicatori(m), senza = D.indicatori(D.leggiCartella({ 'giornaliero.csv': CSV.slice(0, 12).join('\n') + '\n', 'riferimento.md': RIFERIMENTO }, '2026-12-03'));
    return [o.sospesi === 2 && o.giorni === 12 && o.chiusi === 11 && o.mediaKcal === senza.mediaKcal && o.mediaDeficit === senza.mediaDeficit && o.deficitCumulato === senza.deficitCumulato &&
      o.sottoSoglia === senza.sottoSoglia && o.serie === senza.serie && o.mediaP === senza.mediaP && o.inCorso.data === '2026-12-03' &&
      o.pesoTendenza.data === '2026-12-02' && o.pesoTendenza.valore === 89.6 && o.peso.valore === 90.1, [o.sospesi, o.giorni, o.chiusi]];
  });
  caso('sospeso: non entra nelle medie di periodo', () => { const r = D.mediaPeriodo(MS(), 'kcal', '2026-11-30', '2026-12-03'); return [r.giorni === 1 && r.valore === G(MS(), '2026-11-30').kcal, r]; });
  caso('sospeso con kcal o macronutrienti compilati: avviso, valori ignorati', () => {
    const t = CSV.slice(0, 12).concat(['2026-12-01,sospeso,900,1900,2428,50,,,,,,,,,,,,,,""']).join('\n') + '\n';
    const m = D.leggiCartella({ 'giornaliero.csv': t }, '2026-12-03'), g = G(m, '2026-12-01');
    return [g.stato === 'sospeso' && g.kcal === null && g.macro.c === null && m.avvisi.length >= 1 && m.avvisi.some(a => /sospeso.*ignoro/.test(a)) && D.indicatori(m).chiusi === 11, m.avvisi];
  });
  caso('stato sconosciuto: l\'avviso elenca i tre stati validi', () => { const c = D.leggiCsv('data,stato,kcal\n2026-11-20,boh,1\n', '2026-12-01'); return [/«sospeso»/.test(c.avvisi[0]) && /«chiuso»/.test(c.avvisi[0]) && c.giorni[0].stato === 'chiuso', c.avvisi]; });
  caso('stato in maiuscolo o con spazi: «Sospeso » vale come «sospeso»', () => { const c = D.leggiCsv('data,stato,kcal\n2026-11-20, Sospeso ,\n', '2026-12-01'); return [c.giorni[0].stato === 'sospeso' && c.avvisi.length === 0, c.avvisi]; });
  caso('vecchio file md: un giorno con titolo «registrazione sospesa» è sospeso, senza totale', () => {
    const m = D.leggi(TESTA + '### 4 marzo 2026 — REGISTRAZIONE SOSPESA\n' + PASTO('Colazione', '', [['a', '1', '300']]), '2026-03-05'), g = m.giorni[0];
    return [g.stato === 'sospeso' && g.kcal === null && g.macro.c == null && D.indicatori(m).chiusi === 0 && D.indicatori(m).sospesi === 1, g.stato];
  });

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
    for (const r of righe) { const li = document.createElement('li'); li.className = r.esito ? 'ok' : 'ko'; li.textContent = (r.esito ? '✓ ' : '✗ ') + r.nome; if (!r.esito && r.extra !== undefined) { const p = document.createElement('pre'); p.textContent = typeof r.extra === 'string' ? r.extra : JSON.stringify(r.extra, null, 1); li.appendChild(p); } document.getElementById('elenco').appendChild(li); }
  } else {
    for (const r of righe) if (!r.esito) console.log('✗ ' + r.nome, r.extra === undefined ? '' : JSON.stringify(r.extra));
    console.log(riassunto);
    if (ok !== casi.length) process.exitCode = 1;
  }
})(typeof window !== 'undefined' ? window : globalThis);
