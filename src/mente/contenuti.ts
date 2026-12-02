import { t } from '../i18n/i18n'
/** Contenuti del mental coach: frasi, esercizi guidati, routine. Testi originali Hitframe. */

export const FRASI = [
  t('Lo stage si vince prima del beep: nel modo in cui lo hai visto, camminato e ripassato.'),
  t('Un colpo alla volta. Il prossimo è l’unico che conta.'),
  t('Velocità è togliere ciò che non serve, non aggiungere fretta.'),
  t('Vedi quello che ti serve vedere, poi premi. Né più né meno.'),
  t('L’errore è già passato: il bersaglio dopo no.'),
  t('In gara non si diventa più bravi: si tira come ci si è allenati. Allenati come vuoi tirare.'),
  t('Fluido prima, veloce poi. Il veloce arriva da solo.'),
  t('Il piano è la tua àncora: quando la testa corre, torna al piano.'),
  t('Respira, guarda il primo bersaglio, parti.'),
  t('Le A si costruiscono in bianco, a casa, quando nessuno guarda.'),
  t('Non serve lo stage perfetto: serve lo stage pulito.'),
  t('Ogni stage è una gara a sé. Chiudi quello prima, apri quello dopo.'),
  t('Il cronometro misura il tempo, non il tuo valore.'),
  t('La fiducia è un ricordo di lavoro fatto bene. Ricordatelo.'),
  t('Tieni lo sguardo dove devi andare, non dove sei appena stato.'),
  t('Il nervosismo è energia: decidi tu dove metterla.'),
  t('Meno pensieri, più mira.'),
  t('Pulito, deciso, tuo.'),
  t('Cammina lo stage con i piedi, tiralo con gli occhi.'),
  t('Il risultato è la conseguenza. Concentrati sul processo.'),
  t('Una ricarica fatta mille volte non ti tradisce alla millesima e una.'),
  t('Fai il tuo stage, non quello di chi ti ha preceduto.'),
  t('Calma nelle mani, decisione nei piedi.'),
  t('Quando dubiti, rallenta di un decimo e guarda la mira.'),
  t('Prepararsi bene è il modo migliore per divertirsi in gara.'),
  t('Hai già fatto tutto questo in allenamento. Ora fallo vedere.'),
  t('Il silenzio prima del beep è tuo: usalo.'),
  t('Ogni colpo ha un inizio e una fine. Finisci il colpo.'),
  t('Testa leggera, piano chiaro, grilletto pulito.'),
  t('Oggi meglio di ieri, non meglio di tutti.'),
]

export const fraseDelGiorno = (d = new Date()) => {
  const giorno = Math.floor(d.getTime() / 86400000)
  return FRASI[giorno % FRASI.length]
}

export interface Fase { testo: string; secondi: number; respiro?: 'dentro' | 'trattieni' | 'fuori' }
export interface Esercizio {
  id: string
  titolo: string
  durata: string
  quando: string
  perche: string
  fasi: Fase[]
  ripeti?: number
}

const quadrata: Fase[] = [
  { testo: t('Inspira dal naso'), secondi: 4, respiro: 'dentro' },
  { testo: t('Trattieni'), secondi: 4, respiro: 'trattieni' },
  { testo: t('Espira lentamente'), secondi: 4, respiro: 'fuori' },
  { testo: t('Trattieni a vuoto'), secondi: 4, respiro: 'trattieni' },
]
const recupero: Fase[] = [
  { testo: t('Inspira dal naso'), secondi: 4, respiro: 'dentro' },
  { testo: t('Espira lunga dalla bocca'), secondi: 7, respiro: 'fuori' },
]

export const ESERCIZI: Esercizio[] = [
  {
    id: 'quadrata', titolo: t('Respirazione quadrata'), durata: '≈ 1 min 40 s', quando: t('La sera prima, al campo, in attesa del turno'),
    perche: t('Abbassa il battito e rimette ordine nei pensieri: è la stessa tecnica usata da piloti e forze speciali per restare lucidi sotto pressione.'),
    fasi: quadrata, ripeti: 6,
  },
  {
    id: 'recupero', titolo: t('Respiro prima dello start'), durata: '≈ 1 min', quando: t('Ultimi minuti prima di entrare nello stage'),
    perche: t('L’espirazione più lunga dell’inspirazione calma il sistema nervoso senza toglierti energia.'),
    fasi: recupero, ripeti: 5,
  },
  {
    id: 'visualizzazione', titolo: t('Visualizzazione dello stage'), durata: '≈ 4 min', quando: t('Dopo il walkthrough, la sera prima della gara'),
    perche: t('Il cervello usa gli stessi circuiti per immaginare e per fare: ripassare lo stage nella testa lo rende già “tirato”.'),
    fasi: [
      { testo: t('Chiudi gli occhi. Tre respiri lenti.'), secondi: 15 },
      { testo: t('Posizione di partenza: senti i piedi, le mani, il timer. Guarda il primo bersaglio.'), secondi: 20 },
      { testo: t('Primo passaggio, al rallentatore: ogni posizione, ogni bersaglio, ogni ricarica. Vedi la mira su ogni colpo.'), secondi: 60 },
      { testo: t('Secondo passaggio, a velocità reale. Mani morbide, piedi decisi.'), secondi: 45 },
      { testo: t('Terzo passaggio con un imprevisto: un colpo dubbio. Lo rifai con calma e prosegui senza fretta.'), secondi: 45 },
      { testo: t('Ultimo colpo, scarica e mostra. Senti la soddisfazione dello stage pulito.'), secondi: 20 },
      { testo: t('Apri gli occhi. Ripeti la tua parola chiave.'), secondi: 10 },
    ],
  },
  {
    id: 'reset', titolo: t('Reset dopo l’errore'), durata: '30 s', quando: t('Dopo un miss, una procedura o uno stage andato male'),
    perche: t('L’errore costa una volta; ripensarci lo fa costare in ogni stage dopo. Il reset lo chiude.'),
    fasi: [
      { testo: t('Riconosci: “È successo.” Senza giudicarti.'), secondi: 6 },
      { testo: t('Respira: un’inspirazione lunga e un’espirazione lunghissima.'), secondi: 10, respiro: 'fuori' },
      { testo: t('Riparti: cosa farai di diverso nel prossimo stage? Una cosa sola.'), secondi: 8 },
      { testo: t('Ripeti la tua parola chiave e passa oltre.'), secondi: 6 },
    ],
  },
  {
    id: 'scansione', titolo: t('Scansione del corpo'), durata: '≈ 2 min', quando: t('Quando ti senti rigido o agitato'),
    perche: t('Le tensioni nelle spalle e nelle mani rovinano lo scatto. Trovarle è il primo passo per scioglierle.'),
    fasi: [
      { testo: t('Piedi e gambe: radicati, ginocchia morbide.'), secondi: 20 },
      { testo: t('Pancia e respiro: lascia scendere il respiro in basso.'), secondi: 20 },
      { testo: t('Spalle: abbassale, allontanale dalle orecchie.'), secondi: 20 },
      { testo: t('Braccia e mani: presa ferma, dita libere.'), secondi: 20 },
      { testo: t('Viso e mascella: rilassa la fronte, apri i denti.'), secondi: 20 },
      { testo: t('Tutto il corpo: pronto, non rigido.'), secondi: 15 },
    ],
  },
  {
    id: 'focus', titolo: t('Focus sul mirino (in bianco)'), durata: '≈ 2 min', quando: t('Durante l’allenamento in bianco'),
    perche: t('Allena l’attenzione a restare sulla mira mentre il dito lavora: è la concentrazione che serve sui colpi difficili.'),
    fasi: [
      { testo: t('Arma scarica e verificata, bersaglio in sicurezza. Impugna e mira.'), secondi: 15 },
      { testo: t('10 scatti lenti: guarda solo il mirino, che non deve muoversi.'), secondi: 50 },
      { testo: t('10 scatti al tuo ritmo da gara: stessa attenzione.'), secondi: 40 },
      { testo: t('Com’è andata? Se il mirino si è mosso, rallenta al prossimo giro.'), secondi: 10 },
    ],
  },
]

export const ROUTINE_DEFAULT = [
  t('La sera prima: borsa pronta, caricatori pieni, munizioni contate'),
  t('La sera prima: visualizzazione degli stage che conosci'),
  t('Sveglia con margine, colazione leggera, acqua'),
  t('Al campo: briefing e walkthrough di ogni stage, scrivi il piano'),
  t('In attesa del turno: respirazione quadrata, niente telefono'),
  t('Prima dello start: respiro lungo, parola chiave, sguardo sul primo bersaglio'),
  t('Dopo ogni stage: reset, poi pensa solo al prossimo'),
]

export const PAROLE_DEFAULT = [t('Vedi la mira'), t('Fluido'), t('Piano')]

export const DOMANDE_RIFLESSIONE = [
  t('Cosa è andato bene oggi? (almeno una cosa)'),
  t('Cosa cambierò nella prossima gara?'),
  t('Cosa porto con me da questa gara?'),
]
