import { t } from '../i18n/i18n'
/**
 * Questionario delle abilità: domande concrete, a scelta multipla, che si traducono
 * in un livello 1–5 per area. È la base per scegliere tra piano aggressivo e conservativo.
 */

export type AreaAbilita =
  | 'movimento' | 'ingressi' | 'ricaricaMovimento' | 'miniPopper' | 'piastre' | 'parziali'
  | 'lunghe' | 'transizioniLarghe' | 'mobili' | 'unaMano' | 'posizioniScomode' | 'gestioneColpi' | 'atletica'

export interface Domanda {
  area: AreaAbilita
  titolo: string // nome breve dell'area
  testo: string
  opzioni: { testo: string; livello: 1 | 2 | 3 | 4 | 5 }[]
}

export const DOMANDE: Domanda[] = [
  {
    area: 'movimento', titolo: t('Tiro in movimento'),
    testo: t('Su bersagli larghi a 5–7 m, quando ti sposti tra due posizioni:'),
    opzioni: [
      { testo: t('Non sparo mai in movimento'), livello: 1 },
      { testo: t('Solo camminando lentamente su bersagli molto vicini'), livello: 2 },
      { testo: t('Camminando a passo deciso su bersagli entro 7 m'), livello: 3 },
      { testo: t('Anche a 10 m, rallentando poco'), livello: 4 },
      { testo: t('Sì, senza rallentare in modo evidente, con buoni punti'), livello: 5 },
    ],
  },
  {
    area: 'ingressi', titolo: t('Ingressi e uscite'),
    testo: t('Quando arrivi in una posizione, il primo colpo parte:'),
    opzioni: [
      { testo: t('Dopo essermi fermato e sistemato i piedi'), livello: 1 },
      { testo: t('Appena fermo, ma l’arma sale solo all’arrivo'), livello: 2 },
      { testo: t('Arma già in alto nell’ultimo passo, colpo all’arresto'), livello: 3 },
      { testo: t('Mire allineate prima dell’arresto, colpo appena fermo'), livello: 4 },
      { testo: t('In arrivo, prima dell’arresto completo, e esco con l’ultimo colpo'), livello: 5 },
    ],
  },
  {
    area: 'ricaricaMovimento', titolo: t('Ricariche in movimento'),
    testo: t('Le tue ricariche in gara:'),
    opzioni: [
      { testo: t('Le faccio da fermo'), livello: 1 },
      { testo: t('Camminando, ma spesso rallento o guardo il caricatore'), livello: 2 },
      { testo: t('Camminando senza problemi'), livello: 3 },
      { testo: t('Correndo, quasi sempre pulite'), livello: 4 },
      { testo: t('Correndo a piena velocità, mai un errore'), livello: 5 },
    ],
  },
  {
    area: 'miniPopper', titolo: t('Mini popper'),
    testo: t('Mini popper a 15 m: quante volte su 10 lo abbatti al primo colpo, a ritmo gara?'),
    opzioni: [
      { testo: t('5 o meno'), livello: 1 },
      { testo: '6–7', livello: 2 },
      { testo: '8', livello: 3 },
      { testo: '9', livello: 4 },
      { testo: '10', livello: 5 },
    ],
  },
  {
    area: 'piastre', titolo: t('Piastre'),
    testo: t('Sei piastre da 20 cm a 10 m: quanti colpi in più ti servono di solito?'),
    opzioni: [
      { testo: t('3 o più'), livello: 1 },
      { testo: '2', livello: 2 },
      { testo: '1', livello: 3 },
      { testo: t('Spesso nessuno'), livello: 4 },
      { testo: t('Quasi mai uno'), livello: 5 },
    ],
  },
  {
    area: 'parziali', titolo: t('Bersagli coperti'),
    testo: t('Bersagli coperti al 50% da no-shoot a 10 m: ogni 10 doppiette, quante penalità (NS o miss)?'),
    opzioni: [
      { testo: t('3 o più'), livello: 1 },
      { testo: '2', livello: 2 },
      { testo: '1', livello: 3 },
      { testo: t('Meno di una'), livello: 4 },
      { testo: t('Praticamente mai'), livello: 5 },
    ],
  },
  {
    area: 'lunghe', titolo: t('Distanze lunghe'),
    testo: t('Carta a 20 m, doppietta a ritmo gara: quante A su 10 colpi?'),
    opzioni: [
      { testo: t('4 o meno'), livello: 1 },
      { testo: '5–6', livello: 2 },
      { testo: '7', livello: 3 },
      { testo: '8', livello: 4 },
      { testo: '9–10', livello: 5 },
    ],
  },
  {
    area: 'transizioniLarghe', titolo: t('Transizioni larghe'),
    testo: t('Tra due bersagli a più di 90° l’uno dall’altro:'),
    opzioni: [
      { testo: t('Mi giro con i piedi e riparto'), livello: 1 },
      { testo: t('Ci arrivo ma spesso sorpasso il bersaglio'), livello: 2 },
      { testo: t('Fluido ma lento'), livello: 3 },
      { testo: t('Veloce, gli occhi arrivano prima'), livello: 4 },
      { testo: t('Veloce e preciso, anche al limite della sicurezza (180°)'), livello: 5 },
    ],
  },
  {
    area: 'mobili', titolo: t('Bersagli mobili'),
    testo: t('Swinger e drop-turn:'),
    opzioni: [
      { testo: t('Aspetto sempre che si fermino'), livello: 1 },
      { testo: t('Li ingaggio al primo passaggio solo se lenti'), livello: 2 },
      { testo: t('Al primo passaggio se sono vicini'), livello: 3 },
      { testo: t('Quasi sempre al primo passaggio'), livello: 4 },
      { testo: t('Sempre al primo passaggio, anche se veloci'), livello: 5 },
    ],
  },
  {
    area: 'unaMano', titolo: t('Una mano'),
    testo: t('Tiro a una mano (forte e debole) a 7 m:'),
    opzioni: [
      { testo: t('Molto lento e impreciso'), livello: 1 },
      { testo: t('Forte ok, debole difficile'), livello: 2 },
      { testo: t('Entrambe accettabili, lente'), livello: 3 },
      { testo: t('Buone, poche C'), livello: 4 },
      { testo: t('Quasi come a due mani'), livello: 5 },
    ],
  },
  {
    area: 'posizioniScomode', titolo: t('Posizioni scomode'),
    testo: t('Posizioni basse, feritoie, porte, inginocchiato:'),
    opzioni: [
      { testo: t('Mi costano molto tempo'), livello: 1 },
      { testo: t('Lento nell’ingresso, poi ok'), livello: 2 },
      { testo: t('Nella media'), livello: 3 },
      { testo: t('Rapide, le preparo bene'), livello: 4 },
      { testo: t('Le trasformo in un vantaggio'), livello: 5 },
    ],
  },
  {
    area: 'gestioneColpi', titolo: t('Gestione dei colpi'),
    testo: t('In gara ti capita di restare a carrello aperto o con pochi colpi?'),
    opzioni: [
      { testo: t('Spesso'), livello: 1 },
      { testo: t('Ogni tanto'), livello: 2 },
      { testo: t('Raramente'), livello: 3 },
      { testo: t('Quasi mai: conto i colpi'), livello: 4 },
      { testo: t('Mai: pianifico ogni ricarica'), livello: 5 },
    ],
  },
  {
    area: 'atletica', titolo: t('Atletica'),
    testo: t('Scatti, cambi di direzione e distanze di 10 m e oltre:'),
    opzioni: [
      { testo: t('Cammino veloce'), livello: 1 },
      { testo: t('Corsa leggera'), livello: 2 },
      { testo: t('Corsa decisa'), livello: 3 },
      { testo: t('Scatto e freno bene'), livello: 4 },
      { testo: t('Esplosivo, freno e riparto in un passo'), livello: 5 },
    ],
  },
]

export type Abilita = Partial<Record<AreaAbilita, number>>

export const livello = (a: Abilita | undefined, area: AreaAbilita, def = 3) => a?.[area] ?? def

export const ETICHETTE_LIVELLO = ['', t('Da costruire'), t('Base'), t('Solido'), t('Avanzato'), t('Eccellente')]

/** Abilità più deboli e più forti, per il riepilogo. */
export function puntiForzaDeboli(a: Abilita) {
  const voci = DOMANDE.filter((d) => a[d.area]).map((d) => ({ area: d.area, titolo: d.titolo, v: a[d.area]! }))
  const ord = [...voci].sort((x, y) => x.v - y.v)
  return { deboli: ord.slice(0, 3).filter((x) => x.v <= 3), forti: ord.slice(-3).reverse().filter((x) => x.v >= 4) }
}
