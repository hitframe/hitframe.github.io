import { t } from '../i18n/i18n'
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
    nome: t('Precisione in velocità'),
    sottotitolo: t('6 settimane · 2 a fuoco + 2 in bianco'),
    descrizione: t('Per chi è già veloce ma lascia punti in C, D e miss. Non si rallenta: si impara a vedere a quella velocità e a cambiare marcia tra un bersaglio e l’altro.'),
    regole: [
      t('Ogni prova si registra con tempo e zone: conta l’HF, non il tempo.'),
      t('Una prova con un miss o un no-shoot non è valida: la successiva va più controllata.'),
      t('Il tempo si toglie con estrazione, transizioni e gambe. Il grilletto va alla velocità delle mire.'),
      t('A fine sessione 1 serie “a fondo” di un drill: la velocità non si perde, si porta dietro la precisione.'),
      t('Sui bersagli facili la conferma è breve ma c’è sempre. Se non hai chiamato una A, spara un colpo in più: costa 0,25 s, un miss 15 punti.'),
    ],
    fasi: [
      {
        settimane: 2,
        titolo: t('Vedere'),
        obiettivo: t('Chiamare ogni colpo e trovare la velocità a cui l’HF è massimo.'),
        passaggio: t('Chiama il colpo: 9 serie su 10 giuste, anche in Spari in frenata e in uscita laterale (a velocità ridotta).'),
        fuoco: [['chiamata', 'tre-marce', 'spari-frenata'], ['salve', 'bill-10', 'uscita-laterale']],
        bianco: [['b-scatto', 'b-uscita', 'b-lontano'], ['b-scatto', 'b-ingressi', 'b-uscita']],
      },
      {
        settimane: 2,
        titolo: t('Cambiare marcia'),
        obiettivo: t('Doppietta veloce sul facile, colpo pieno sul difficile, nello stesso ingaggio.'),
        passaggio: t('Spari in frenata e Spari in uscita laterale sotto l’obiettivo con zero miss per 5 prove di fila.'),
        fuoco: [['spari-frenata', 'carta-ferro-carta', 'frenata'], ['uscita-laterale', 'parziali', 'tre-marce']],
        bianco: [['b-uscita', 'b-transizioni', 'b-scatto'], ['b-ingressi', 'b-lontano', 'b-uscita']],
      },
      {
        settimane: 2,
        titolo: t('Mettere insieme'),
        obiettivo: t('Velocità con le gambe, precisione con le mani: stage brevi con movimento.'),
        passaggio: t('Uscita pulita e Tre marce: la prova “a fondo” ha l’HF più alto delle tre.'),
        fuoco: [['uscita-pulita', 'spari-frenata', 'tre-marce'], ['uscita-laterale', 'presidente', 'salve']],
        bianco: [['b-ingressi', 'b-uscita', 'b-estrazione'], ['b-ricarica', 'b-uscita', 'b-lontano']],
      },
    ],
  },
]

export const trovaProgramma = (id: string) => PROGRAMMI.find((p) => p.id === id)
