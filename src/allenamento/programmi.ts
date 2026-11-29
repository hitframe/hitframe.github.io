/**
 * Programmi di allenamento a più settimane: fasi con i drill delle sessioni a fuoco e in bianco.
 * Le sessioni di una fase si alternano a rotazione.
 */

export interface FaseProgramma {
  settimane: number
  titolo: string
  obiettivo: string
  /** cosa misurare per passare alla fase dopo */
  passaggio: string
  fuoco: string[][]
  bianco: string[][]
}

export interface Programma {
  id: string
  nome: string
  sottotitolo: string
  descrizione: string
  regole: string[]
  fasi: FaseProgramma[]
}

export const PROGRAMMI: Programma[] = [
  {
    id: 'precisione-velocita',
    nome: 'Precisione in velocità',
    sottotitolo: '6 settimane · 2 a fuoco + 2 in bianco',
    descrizione: 'Per chi è già veloce ma lascia punti in C, D e miss. Non si rallenta: si impara a vedere a quella velocità e a cambiare marcia tra un bersaglio e l’altro.',
    regole: [
      'Ogni prova si registra con tempo e zone: conta l’HF, non il tempo.',
      'Una prova con un miss o un no-shoot non è valida: la successiva va più controllata.',
      'Il tempo si toglie con estrazione, transizioni e gambe. Il grilletto va alla velocità delle mire.',
      'A fine sessione 1 serie “a fondo” di un drill: la velocità non si perde, si porta dietro la precisione.',
    ],
    fasi: [
      {
        settimane: 2,
        titolo: 'Vedere',
        obiettivo: 'Chiamare ogni colpo e trovare la velocità a cui l’HF è massimo.',
        passaggio: 'Chiama il colpo: 9 serie su 10 giuste. Bill a 10 m: tutte A sotto l’obiettivo della tua classe.',
        fuoco: [['chiamata', 'tre-marce', 'bill-10'], ['salve', 'bill-10', 'tre-marce']],
        bianco: [['b-scatto', 'b-lontano', 'b-estrazione'], ['b-scatto', 'b-transizioni', 'b-lontano']],
      },
      {
        settimane: 2,
        titolo: 'Cambiare marcia',
        obiettivo: 'Doppietta veloce sul facile, colpo pieno sul difficile, nello stesso ingaggio.',
        passaggio: 'Carta–ferro–carta e Transizioni larghe sotto l’obiettivo con zero miss per 5 prove di fila.',
        fuoco: [['carta-ferro-carta', 'frenata', 'tre-marce'], ['accelerator', 'parziali', 'carta-ferro-carta']],
        bianco: [['b-lontano', 'b-transizioni', 'b-scatto'], ['b-transizioni', 'b-ingressi', 'b-lontano']],
      },
      {
        settimane: 2,
        titolo: 'Mettere insieme',
        obiettivo: 'Velocità con le gambe, precisione con le mani: stage brevi con movimento.',
        passaggio: 'Uscita pulita e Tre marce: la prova “a fondo” ha l’HF più alto delle tre.',
        fuoco: [['uscita-pulita', 'frenata', 'tre-marce'], ['presidente', 'uscita-pulita', 'salve']],
        bianco: [['b-ingressi', 'b-scatto', 'b-estrazione'], ['b-ricarica', 'b-ingressi', 'b-lontano']],
      },
    ],
  },
]

export const trovaProgramma = (id: string) => PROGRAMMI.find((p) => p.id === id)
