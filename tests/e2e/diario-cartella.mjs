/* Il diario a più file (cartella diario_alimentare), interamente inventato per i collaudi: nessun numero viene da un diario vero.
 * giornaliero.csv arriva al 1 dicembre 2026; gli altri file hanno il contenuto minimo che serve a provarli. */
export const CSV = [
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
export const CSV_TXT = CSV.join('\n') + '\n';
/* il giorno dopo: il 1 dicembre si chiude e comincia il 2 */
export const CSV_2 = CSV.slice(0, -1).concat([
  '2026-12-01,chiuso,1560,1900,2428,172,92,53,22,320,650,0,590,89.5,dopo_colazione,88.9,,,6100,"Chiuso"',
  '2026-12-02,in_corso,230,1900,2428,34,9,7,2,230,,,,,,,,,,""',
]).join('\n') + '\n';

const tabella = (righe) => '| Alimento | Quantità | kcal |\n|---|---|---|\n' + righe.map(r => '| ' + r.join(' | ') + ' |').join('\n') + '\n';
export const PACCHETTO = {
  'giornaliero.csv': CSV_TXT,
  'riferimento.md': '# Riferimento\n\n## Dati di partenza\n- Statura e peso. Peso di partenza 92 kg (20/11/2026, dichiarato; BMI ≈ 29,7). Obiettivo 76 kg (BMI ≈ 24,5), con perdita di ≈ 0,5 kg/settimana.\n' +
    '- Soglia giornaliera 1900 kcal (mai sotto 1600 kcal); proteine 90-110 g/die; fibra 25-30 g/die; acqua almeno 2 l.\n',
  'settimane-2026.md': '# Riepilogo delle settimane 2026\n\n## Settimana dal 23 al 29 novembre\nMedia di 1647 kcal al giorno, sette giorni chiusi.\n',
  'prodotti.md': '# Prodotti\n\n| Prodotto | kcal per 100 g |\n|---|---|\n| Yogurt greco 0% | 59 |\n',
  'giorni/2026-11-19.md': '# 19 novembre 2026\n\nGiorno prima del CSV: ' + 'solo il dettaglio.\n',
  'giorni/2026-11-26.md': '# 26 novembre 2026\n\n## Cena\n' + tabella([['Focaccia', '1', '820']]),
  'giorni/2026-11-30.md': '# 30 novembre 2026\n\n## Colazione\n' + tabella([['Yogurt greco 0%', '150 g', '95'], ['Fette biscottate', '6', '270']]) + '\n**Pesata della settimana**, dopo colazione.\n',
  'giorni/2026-12-01.md': '# 1 dicembre 2026\n\n## Colazione\n' + tabella([['Caffè e latte', '1 tazza', '80']]),
};
export const MD_2 = '# 2 dicembre 2026\n\n## Colazione\n' + tabella([['Cappuccino', '2', '230']]);
