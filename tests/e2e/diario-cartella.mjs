/* Il diario a più file (cartella diario_alimentare), inventato per i collaudi ma con i numeri veri del CSV d'esempio:
 * giornaliero.csv è quello del 1 dicembre 2026; gli altri file hanno il contenuto minimo che serve a provarli. */
export const CSV = [
  'data,stato,kcal,soglia_kcal,tdee_kcal,carboidrati_g,proteine_g,grassi_g,fibra_g,colazione_kcal,pranzo_kcal,spuntini_kcal,cena_kcal,peso_kg,peso_condizioni,peso_digiuno_stima_kg,vita_cm,collo_cm,passi,note',
  '2026-11-20,chiuso,1615,1800,2330,158,92,64,22,375,535,148,557,108.0,non_standard,,,,4115,"Peso dichiarato, condizioni non standardizzate"',
  '2026-11-21,chiuso,1571,1800,2330,193,97,44,13,296,395,130,750,,,,,,2431,"Pizza margherita a cena"',
  '2026-11-22,chiuso,1490,1800,2330,209,85,37,22,318,678,155,339,,,,,,1078,""',
  '2026-11-23,chiuso,1469,1800,2314,203,97,33,26,318,569,151,431,106.8,dopo_colazione,106.4,,,4217,""',
  '2026-11-24,chiuso,1345,1800,2314,162.5,77,42.5,20,337,314,215,479,,,,,,3570,"Passi parziali alle 19:55"',
  '2026-11-25,chiuso,1422,1800,2314,171.5,81.5,46,28.5,333,455,166,468,,,,,,,""',
  '2026-11-26,chiuso,1622,1800,2293,151,109,64,16,352,417,0,853,105.1,dopo_colazione,104.6,,,,""',
  '2026-11-27,chiuso,1739,1800,2293,194.5,75,76,20,332,712,0,695,,,,,,,""',
  '2026-11-28,chiuso,1545,1800,2293,199,81,45,16.5,357,434,4,750,,,,,,,"Pizza margherita a cena"',
  '2026-11-29,chiuso,1494,1800,2287,180,85.5,46,23,318,654,168,354,104.6,dopo_colazione,104.2,,,,""',
  '2026-11-30,chiuso,1510,1800,2294,187,105.5,39.5,24.5,323,573,168,446,105.2,dopo_colazione,104.7,,,,"Pesata settimanale (dopo colazione)"',
  '2026-12-01,in_corso,333,1800,2290,57,13,5,7.5,333,,,,104.8,dopo_colazione,104.3,,,,""',
];
export const CSV_TXT = CSV.join('\n') + '\n';
/* il giorno dopo: il 1 dicembre si chiude e comincia il 2 */
export const CSV_2 = CSV.slice(0, -1).concat([
  '2026-12-01,chiuso,1488,1800,2290,170,95,50,21,333,600,0,555,104.8,dopo_colazione,104.3,,,5120,"Chiuso"',
  '2026-12-02,in_corso,210,1800,2290,30,9,8,3,210,,,,,,,,,,""',
]).join('\n') + '\n';

const tabella = (righe) => '| Alimento | Quantità | kcal |\n|---|---|---|\n' + righe.map(r => '| ' + r.join(' | ') + ' |').join('\n') + '\n';
export const PACCHETTO = {
  'giornaliero.csv': CSV_TXT,
  'riferimento.md': '# Riferimento\n\n## Dati di partenza\n- Statura e peso. Peso di partenza 108 kg (20/11/2026, dichiarato; BMI ≈ 33,3). Obiettivo 85 kg (BMI ≈ 26,2), con perdita di ≈ 0,5 kg/settimana.\n' +
    '- Soglia giornaliera 1800 kcal (mai sotto 1500 kcal); proteine 100-120 g/die; fibra 25-30 g/die; acqua almeno 2 l.\n',
  'settimane-2026.md': '# Riepilogo delle settimane 2026\n\n## Settimana dal 23 al 29 novembre\nMedia di 1519 kcal al giorno, sette giorni chiusi.\n',
  'prodotti.md': '# Prodotti\n\n| Prodotto | kcal per 100 g |\n|---|---|\n| Yogurt greco 0% | 59 |\n',
  'giorni/2026-11-19.md': '# 19 novembre 2026\n\nGiorno prima del CSV: ' + 'solo il dettaglio.\n',
  'giorni/2026-11-26.md': '# 26 novembre 2026\n\n## Cena\n' + tabella([['Pizza bianca', '1', '853']]),
  'giorni/2026-11-30.md': '# 30 novembre 2026\n\n## Colazione\n' + tabella([['Yogurt greco 0%', '170 g', '100'], ['Fette biscottate', '4', '223']]) + '\n**Pesata settimanale** dopo colazione.\n',
  'giorni/2026-12-01.md': '# 1 dicembre 2026\n\n## Colazione\n' + tabella([['Caffè e latte', '1 tazza', '90']]),
};
export const MD_2 = '# 2 dicembre 2026\n\n## Colazione\n' + tabella([['Cappuccino', '1', '210']]);
