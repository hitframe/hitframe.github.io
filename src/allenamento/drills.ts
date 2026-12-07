/**
 * Libreria dei drill. Gli obiettivi per classe sono indicativi (tempo pulito, tutte A o quasi),
 * pensati per IPSC Handgun e modificabili con un obiettivo personale.
 */
import type { Classe, TempiPersonali } from '../db/types'
import { t } from '../i18n/i18n'

export const CATEGORIE_DRILL = [
  'Estrazione', 'Split', 'Transizioni', 'Ricariche', 'Movimento', 'Metallo', 'Precisione', 'Mano forte/debole', 'Partenze',
] as const
export type CategoriaDrill = (typeof CATEGORIE_DRILL)[number]

export type ClasseObiettivo = 'GM' | 'M' | 'A' | 'B' | 'C'

/** Come ricavare un tempo tecnico dai colpi registrati dal timer (indici: intervallo che termina al colpo i). */
export interface Misura {
  tempo: keyof TempiPersonali
  calcolo: 'primo' | 'intervalli'
  indici?: number[] // per 'intervalli': colpo i (0-based) meno colpo i-1; vuoto = tutti
}

export interface Drill {
  id: string
  nome: string
  categoria: CategoriaDrill
  modalita: 'fuoco' | 'bianco'
  descrizione: string
  distanza: string
  bersagli: string
  colpi: number // colpi a fuoco (o "azioni" in bianco)
  partenza: string
  obiettivi: Record<ClasseObiettivo, number> // secondi
  focus: string[] // id delle priorità di gara (motore.ts) che allena
  misure?: Misura[]
  /** sequenza degli intervalli (uno per colpo): per i drill creati da una run */
  tipi?: import('../db/types').TipoIntervallo[]
  personale?: boolean
}

const o = (GM: number, M: number, A: number, B: number, C: number) => ({ GM, M, A, B, C })

export const DRILLS: Drill[] = [
  // ---------- A fuoco ----------
  {
    id: 'estrazione', nome: t('Estrazione'), categoria: 'Estrazione', modalita: 'fuoco',
    descrizione: t('Dal beep, estrazione e un colpo in zona A. Misura pura dell’estrazione.'),
    distanza: '7 m', bersagli: t('1 bersaglio IPSC'), colpi: 1, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(0.85, 0.95, 1.1, 1.3, 1.5), focus: ['short', 'partenze'],
    misure: [{ tempo: 'estrazione', calcolo: 'primo' }],
  },
  {
    id: 'bill', nome: 'Bill Drill', categoria: 'Split', modalita: 'fuoco',
    descrizione: t('Estrazione e 6 colpi sullo stesso bersaglio. Tutte A: il ritmo si regola sull’immagine delle mire.'),
    distanza: '7 m', bersagli: t('1 bersaglio IPSC'), colpi: 6, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(1.8, 2.1, 2.5, 3.0, 3.5), focus: ['short'],
    misure: [{ tempo: 'estrazione', calcolo: 'primo' }, { tempo: 'split', calcolo: 'intervalli' }],
  },
  {
    id: 'doppiette', nome: t('Estrazione e doppietta'), categoria: 'Split', modalita: 'fuoco',
    descrizione: t('Estrazione e due colpi in A. Il secondo colpo parte appena il punto rientra.'),
    distanza: '7 m', bersagli: t('1 bersaglio IPSC'), colpi: 2, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(1.1, 1.25, 1.45, 1.7, 2.0), focus: ['short'],
    misure: [{ tempo: 'estrazione', calcolo: 'primo' }, { tempo: 'split', calcolo: 'intervalli' }],
  },
  {
    id: 'blake', nome: 'Blake Drill', categoria: 'Transizioni', modalita: 'fuoco',
    descrizione: t('Tre bersagli a 1 m l’uno dall’altro, due colpi ciascuno. Gli occhi arrivano prima dell’arma.'),
    distanza: '7 m', bersagli: t('3 bersagli IPSC a 1 m'), colpi: 6, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(2.0, 2.3, 2.7, 3.2, 3.8), focus: ['short', 'metallo'],
    misure: [{ tempo: 'estrazione', calcolo: 'primo' }, { tempo: 'transizioneVicina', calcolo: 'intervalli', indici: [2, 4] }, { tempo: 'split', calcolo: 'intervalli', indici: [1, 3, 5] }],
  },
  {
    id: 'presidente', nome: 'El Presidente', categoria: 'Ricariche', modalita: 'fuoco',
    descrizione: t('Spalle ai bersagli. Al beep giro, due colpi su ciascuno dei tre bersagli, ricarica, di nuovo due colpi ciascuno.'),
    distanza: '10 m', bersagli: t('3 bersagli IPSC a 1 m'), colpi: 12, partenza: t('Spalle ai bersagli, mani sopra le spalle'),
    obiettivi: o(5.0, 5.8, 6.8, 8.0, 9.5), focus: ['ricariche', 'partenze'],
    misure: [{ tempo: 'ricarica', calcolo: 'intervalli', indici: [6] }, { tempo: 'transizioneVicina', calcolo: 'intervalli', indici: [2, 4, 8, 10] }, { tempo: 'split', calcolo: 'intervalli', indici: [1, 3, 5, 7, 9, 11] }],
  },
  {
    id: 'ricarica', nome: t('Ricarica 2-R-2'), categoria: 'Ricariche', modalita: 'fuoco',
    descrizione: t('Due colpi, ricarica, due colpi sullo stesso bersaglio. Con un solo colpo nel primo caricatore la ricarica è a carrello aperto.'),
    distanza: '7 m', bersagli: t('1 bersaglio IPSC'), colpi: 4, partenza: t('Pronto, arma puntata in basso'),
    obiettivi: o(2.2, 2.5, 2.9, 3.4, 4.0), focus: ['ricariche'],
    misure: [{ tempo: 'ricarica', calcolo: 'intervalli', indici: [2] }],
  },
  {
    id: 'accelerator', nome: t('Accelerator'), categoria: 'Transizioni', modalita: 'fuoco',
    descrizione: t('Tre bersagli a 7, 15 e 25 m, due colpi ciascuno. Allena il cambio di ritmo con la distanza.'),
    distanza: '7 / 15 / 25 m', bersagli: t('3 bersagli IPSC'), colpi: 6, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(3.0, 3.5, 4.2, 5.0, 6.0), focus: ['noshoot', 'metallo'],
    misure: [{ tempo: 'transizioneLontana', calcolo: 'intervalli', indici: [2, 4] }],
  },
  {
    id: 'carta-metallo', nome: 'Carta–metallo', categoria: 'Metallo', modalita: 'fuoco',
    descrizione: t('Due carte (due colpi ciascuna) e un mini popper a 15 m. Doppietta veloce, poi colpo singolo preciso.'),
    distanza: t('7 m carta · 15 m popper'), bersagli: t('2 IPSC + 1 mini popper'), colpi: 5, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(2.2, 2.6, 3.1, 3.7, 4.4), focus: ['metallo', 'mobili'],
    misure: [{ tempo: 'colpoPiastra', calcolo: 'intervalli', indici: [4] }],
  },
  {
    id: 'piastre', nome: t('Sei piastre'), categoria: 'Metallo', modalita: 'fuoco',
    descrizione: t('Plate rack o sei piastre in fila. Un colpo ciascuna, il punto si ferma sulla piastra prima di premere.'),
    distanza: '10 m', bersagli: t('6 piastre da 20 cm'), colpi: 6, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(2.8, 3.3, 4.0, 4.8, 5.8), focus: ['metallo'],
    misure: [{ tempo: 'colpoPiastra', calcolo: 'intervalli' }],
  },
  {
    id: 'parziali', nome: t('Bersagli parzialmente coperti'), categoria: 'Precisione', modalita: 'fuoco',
    descrizione: t('Due bersagli coperti a metà da no-shoot, due colpi ciascuno. Solo A: penalità zero.'),
    distanza: '10 m', bersagli: t('2 IPSC con no-shoot'), colpi: 4, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(2.2, 2.6, 3.0, 3.6, 4.3), focus: ['noshoot'],
  },
  {
    id: 'ingresso', nome: t('Ingresso in posizione'), categoria: 'Movimento', modalita: 'fuoco',
    descrizione: t('Partenza 4 m fuori dal box. Entra e ingaggia due bersagli, due colpi ciascuno, appena i piedi sono dentro.'),
    distanza: t('7 m dal box'), bersagli: t('2 IPSC'), colpi: 4, partenza: t('Fuori dal box, mani in resa'),
    obiettivi: o(2.5, 2.9, 3.4, 4.0, 4.8), focus: ['movimento'],
  },
  {
    id: 'box-box', nome: t('Box to box'), categoria: 'Movimento', modalita: 'fuoco',
    descrizione: t('Due colpi su T1, spostamento di 5 m, due colpi su T2. Il primo passo parte con l’ultimo colpo.'),
    distanza: '7 m', bersagli: t('2 IPSC visibili da box diversi'), colpi: 4, partenza: t('Nel primo box, mani in resa'),
    obiettivi: o(3.2, 3.7, 4.3, 5.0, 6.0), focus: ['movimento', 'ricariche'],
  },
  {
    id: 'movimento', nome: t('Tiro in movimento'), categoria: 'Movimento', modalita: 'fuoco',
    descrizione: t('Camminando lungo una linea di 6 m, due colpi su ciascuno dei quattro bersagli larghi.'),
    distanza: '5–7 m', bersagli: t('4 IPSC'), colpi: 8, partenza: t('Inizio linea, mani in resa'),
    obiettivi: o(3.6, 4.2, 5.0, 6.0, 7.2), focus: ['movimento'],
  },
  {
    id: 'mano-forte', nome: t('Mano forte'), categoria: 'Mano forte/debole', modalita: 'fuoco',
    descrizione: t('Solo mano forte, due colpi su ciascuno di tre bersagli a 1 m.'),
    distanza: '7 m', bersagli: t('3 IPSC a 1 m'), colpi: 6, partenza: t('Pronto, arma puntata in basso'),
    obiettivi: o(3.0, 3.5, 4.2, 5.0, 6.0), focus: ['mano'],
  },
  {
    id: 'mano-debole', nome: t('Mano debole'), categoria: 'Mano forte/debole', modalita: 'fuoco',
    descrizione: t('Arma sul tavolo o passaggio di mano. Due colpi su ciascuno di due bersagli, solo mano debole.'),
    distanza: '7 m', bersagli: t('2 IPSC'), colpi: 4, partenza: t('Arma sul tavolo, mani sui segni'),
    obiettivi: o(3.5, 4.2, 5.0, 6.0, 7.0), focus: ['mano'],
  },
  {
    id: 'tavolo', nome: t('Arma dal tavolo'), categoria: 'Partenze', modalita: 'fuoco',
    descrizione: t('Arma carica sul tavolo. Presa, due colpi su un bersaglio.'),
    distanza: '7 m', bersagli: t('1 IPSC'), colpi: 2, partenza: t('Mani sui segni, arma sul tavolo'),
    obiettivi: o(1.4, 1.6, 1.9, 2.2, 2.6), focus: ['partenze'],
  },
  {
    id: 'scarica', nome: t('Arma scarica'), categoria: 'Partenze', modalita: 'fuoco',
    descrizione: t('Arma scarica sul tavolo, caricatore accanto. Inserimento, cameratura e due colpi.'),
    distanza: '7 m', bersagli: t('1 IPSC'), colpi: 2, partenza: t('Mani sui segni'),
    obiettivi: o(2.0, 2.3, 2.7, 3.1, 3.6), focus: ['partenze'],
  },
  {
    id: 'giro', nome: t('Giro a 180°'), categoria: 'Partenze', modalita: 'fuoco',
    descrizione: t('Spalle ai bersagli. Giro, estrazione e due colpi.'),
    distanza: '7 m', bersagli: t('1 IPSC'), colpi: 2, partenza: t('Spalle ai bersagli, mani in resa'),
    obiettivi: o(1.5, 1.7, 2.0, 2.3, 2.7), focus: ['partenze'],
  },
  // ---------- Precisione in velocità ----------
  {
    id: 'tre-marce', nome: t('Tre marce'), categoria: 'Precisione', modalita: 'fuoco',
    descrizione: t('Lo stesso mini-stage sparato a tre velocità: a fondo, a ritmo gara, controllato. Vince la marcia con l’HF più alto, non quella più veloce.'),
    distanza: '6 / 12 / 18 m', bersagli: t('3 IPSC, uno con no-shoot'), colpi: 6, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(2.9, 3.3, 3.9, 4.6, 5.5), focus: ['short', 'noshoot'],
    misure: [{ tempo: 'estrazione', calcolo: 'primo' }],
  },
  {
    id: 'chiamata', nome: t('Chiama il colpo'), categoria: 'Precisione', modalita: 'fuoco',
    descrizione: t('Estrazione e 4 colpi a 10 m. Prima di guardare il bersaglio dici dove è andato ogni colpo (A, C, D). Conta quante volte la chiamata è giusta.'),
    distanza: '10 m', bersagli: t('1 IPSC'), colpi: 4, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(1.75, 2.0, 2.3, 2.7, 3.2), focus: ['short', 'noshoot'],
    misure: [{ tempo: 'estrazione', calcolo: 'primo' }, { tempo: 'split', calcolo: 'intervalli' }],
  },
  {
    id: 'salve', nome: t('Salva nascosta'), categoria: 'Precisione', modalita: 'fuoco',
    descrizione: t('Un compagno mette 1–2 salve inerti a caso nei caricatori. Quando la pistola fa “clic” guardi il mirino: se scende, stai anticipando il rinculo.'),
    distanza: '7–10 m', bersagli: t('1 IPSC'), colpi: 6, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(2.1, 2.4, 2.8, 3.3, 3.9), focus: ['short', 'metallo'],
  },
  {
    id: 'bill-10', nome: t('Bill a 10 m'), categoria: 'Split', modalita: 'fuoco',
    descrizione: t('Bill Drill a 10 m: 6 colpi, tutte A o al massimo una C. Lo split si adatta a quello che vedi, non a quello che vorresti.'),
    distanza: '10 m', bersagli: t('1 IPSC'), colpi: 6, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(2.2, 2.5, 2.9, 3.4, 4.0), focus: ['short'],
    misure: [{ tempo: 'estrazione', calcolo: 'primo' }, { tempo: 'split', calcolo: 'intervalli' }],
  },
  {
    id: 'frenata', nome: t('Transizioni larghe con frenata'), categoria: 'Transizioni', modalita: 'fuoco',
    descrizione: t('Tre bersagli molto distanziati a 8 m. L’arma arriva veloce e si ferma di colpo sulla A: niente colpi “in scivolata”.'),
    distanza: '8 m', bersagli: t('3 IPSC a 4 m l’uno dall’altro'), colpi: 6, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(2.4, 2.7, 3.2, 3.8, 4.5), focus: ['short', 'movimento'],
    misure: [{ tempo: 'estrazione', calcolo: 'primo' }, { tempo: 'split', calcolo: 'intervalli', indici: [1, 3, 5] }],
  },
  {
    id: 'carta-ferro-carta', nome: 'Carta–ferro–carta', categoria: 'Metallo', modalita: 'fuoco',
    descrizione: t('Si alternano carte vicine e metalli lontani. A ogni bersaglio cambi marcia: doppietta veloce sulla carta, colpo singolo con il punto fermo sul ferro.'),
    distanza: t('6 m carta · 12–15 m metallo'), bersagli: t('2 IPSC + 1 piastra + 1 mini popper'), colpi: 6, partenza: t('Mani in resa, arma in fondina'),
    obiettivi: o(2.6, 3.0, 3.6, 4.3, 5.1), focus: ['metallo'],
    misure: [{ tempo: 'colpoPiastra', calcolo: 'intervalli', indici: [2, 5] }],
  },
  {
    id: 'uscita-pulita', nome: t('Uscita pulita'), categoria: 'Movimento', modalita: 'fuoco',
    descrizione: t('Due posizioni a 5 m. Lasci la prima solo dopo aver chiamato l’ultimo colpo, poi entri e spari subito. Il tempo si recupera con le gambe, non con il grilletto.'),
    distanza: '7 m e 10 m', bersagli: t('4 IPSC, uno con no-shoot'), colpi: 8, partenza: t('Nel primo box, mani in resa'),
    obiettivi: o(4.6, 5.2, 6.0, 7.0, 8.4), focus: ['movimento', 'noshoot'],
  },
  {
    id: 'spari-frenata', nome: t('Spari in frenata'), categoria: 'Movimento', modalita: 'fuoco',
    descrizione: t('Arrivi di corsa in posizione e spari sulle carte vicine mentre stai ancora frenando. Le gambe assorbono la frenata, le braccia restano una torretta ferma.'),
    distanza: '5–7 m', bersagli: t('2 IPSC aperti'), colpi: 4, partenza: t('5 m a lato della posizione, mani in resa'),
    obiettivi: o(2.6, 3.0, 3.5, 4.1, 4.9), focus: ['movimento'],
  },
  {
    id: 'uscita-laterale', nome: t('Spari in uscita laterale'), categoria: 'Movimento', modalita: 'fuoco',
    descrizione: t('Dopo due bersagli da fermo esci di lato e spari il terzo camminando, poi l’ultimo dalla nuova posizione. Gli occhi lasciano il bersaglio solo dopo il colpo.'),
    distanza: '5–8 m', bersagli: t('4 IPSC aperti'), colpi: 8, partenza: t('Nel box A, mani in resa'),
    obiettivi: o(4.3, 4.9, 5.7, 6.7, 8.0), focus: ['movimento'],
  },
  // ---------- In bianco (par time) ----------
  {
    id: 'b-estrazione', nome: t('Estrazione in bianco'), categoria: 'Estrazione', modalita: 'bianco',
    descrizione: t('Al beep estrazione e scatto pulito prima del secondo beep. Abbassa il par di 0,05 s quando riesci 10 volte su 10.'),
    distanza: t('3–7 m (bersaglio in scala)'), bersagli: t('1 bersaglio ridotto'), colpi: 1, partenza: t('Mani in resa'),
    obiettivi: o(0.7, 0.8, 0.95, 1.1, 1.3), focus: ['short', 'partenze'],
  },
  {
    id: 'b-ricarica', nome: t('Ricarica in bianco'), categoria: 'Ricariche', modalita: 'bianco',
    descrizione: t('Dal pronto, ricarica e mire sul bersaglio prima del par. Caricatori zavorrati.'),
    distanza: '—', bersagli: t('1 bersaglio ridotto'), colpi: 1, partenza: t('Arma puntata, carrello in chiusura'),
    obiettivi: o(0.8, 0.9, 1.05, 1.25, 1.5), focus: ['ricariche'],
  },
  {
    id: 'b-transizioni', nome: t('Transizioni in bianco'), categoria: 'Transizioni', modalita: 'bianco',
    descrizione: t('Tre bersagli: uno scatto ciascuno. Gli occhi si spostano per primi, l’arma segue.'),
    distanza: t('Parete di casa'), bersagli: t('3 bersagli ridotti'), colpi: 3, partenza: t('Mani in resa'),
    obiettivi: o(1.2, 1.4, 1.6, 1.9, 2.2), focus: ['short', 'metallo', 'noshoot'],
  },
  {
    id: 'b-ingressi', nome: t('Ingressi in bianco'), categoria: 'Movimento', modalita: 'bianco',
    descrizione: t('Due passi verso la posizione, mire sul bersaglio e scatto appena i piedi si fermano.'),
    distanza: t('Stanza'), bersagli: t('2 bersagli ridotti'), colpi: 2, partenza: t('Fuori dalla posizione'),
    obiettivi: o(1.5, 1.7, 2.0, 2.4, 2.8), focus: ['movimento'],
  },
  {
    id: 'b-mano', nome: t('Una mano in bianco'), categoria: 'Mano forte/debole', modalita: 'bianco',
    descrizione: t('Impugnatura a una mano, scatto pulito su due bersagli. Alterna mano forte e debole.'),
    distanza: t('Parete di casa'), bersagli: t('2 bersagli ridotti'), colpi: 2, partenza: t('Arma puntata in basso'),
    obiettivi: o(1.4, 1.6, 1.9, 2.3, 2.7), focus: ['mano'],
  },
  {
    id: 'b-scatto', nome: t('Scatto preciso dal pronto'), categoria: 'Precisione', modalita: 'bianco',
    descrizione: t('Dal pronto, mire su un bersaglio molto piccolo e scatto entro il par. Allo scatto il mirino non deve muoversi: se si muove, la ripetizione non conta.'),
    distanza: t('Parete di casa'), bersagli: t('1 bersaglio piccolo (zona A ridotta)'), colpi: 1, partenza: t('Arma puntata in basso'),
    obiettivi: o(0.45, 0.5, 0.6, 0.7, 0.85), focus: ['short', 'noshoot'],
  },
  {
    id: 'b-lontano', nome: t('Estrazione sul lontano'), categoria: 'Precisione', modalita: 'bianco',
    descrizione: t('Bersaglio in scala per 25 m. Estrazione e scatto con le mire strette: allena la “marcia lenta” senza perdere velocità nell’estrazione.'),
    distanza: t('Parete di casa (scala 25 m)'), bersagli: t('1 bersaglio in scala molto piccolo'), colpi: 1, partenza: t('Mani in resa'),
    obiettivi: o(0.95, 1.05, 1.2, 1.4, 1.6), focus: ['metallo', 'noshoot'],
  },
  {
    id: 'b-uscita', nome: t('Uscita laterale in bianco'), categoria: 'Movimento', modalita: 'bianco',
    descrizione: t('Scatto su T1 da fermo, poi due passi laterali e scatto su T2 mentre cammini. Il mirino deve restare nella A: filmati con il telefono e guarda se “balla”.'),
    distanza: t('Stanza'), bersagli: t('2 bersagli in scala'), colpi: 2, partenza: t('Arma puntata su T1'),
    obiettivi: o(1.3, 1.5, 1.7, 2.0, 2.4), focus: ['movimento'],
  },
]

export const CLASSE_A_OBIETTIVO: Record<Classe, ClasseObiettivo> = {
  'Grand Master': 'GM', Master: 'M', A: 'A', B: 'B', C: 'C', D: 'C',
}

/** Obiettivo per la classe del tiratore (la D usa la C con un 15% in più). */
export function obiettivoPer(d: Drill, classe: Classe): number {
  const v = d.obiettivi[CLASSE_A_OBIETTIVO[classe]]
  return classe === 'D' ? v * 1.15 : v
}

/** Drill suggeriti per una priorità di gara. */
export function drillPerFocus(focusId: string, modalita?: 'fuoco' | 'bianco'): Drill[] {
  return DRILLS.filter((d) => d.focus.includes(focusId) && (!modalita || d.modalita === modalita))
}

/** Ricava i tempi tecnici dai colpi di una prova. */
export function misuraTempi(d: Drill, colpi: number[]): Partial<Record<keyof TempiPersonali, number>> {
  const out: Partial<Record<keyof TempiPersonali, number>> = {}
  if (!colpi.length) return out
  for (const m of d.misure ?? []) {
    if (m.calcolo === 'primo') out[m.tempo] = colpi[0]
    else {
      const idx = m.indici ?? colpi.map((_, i) => i).filter((i) => i > 0)
      const vals = idx.filter((i) => i > 0 && i < colpi.length).map((i) => colpi[i] - colpi[i - 1])
      if (vals.length) out[m.tempo] = vals.reduce((a, b) => a + b, 0) / vals.length
    }
  }
  return out
}
