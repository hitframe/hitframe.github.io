/**
 * Disegni e istruzioni dei drill.
 * Coordinate in metri: x laterale (negativo a sinistra), y verso i bersagli (0 = linea del tiratore).
 */

export type TipoElemento = 'carta' | 'mini' | 'popper' | 'miniPopper' | 'piastra' | 'noshoot' | 'tiratore' | 'box' | 'tavolo' | 'muro' | 'freccia' | 'linea' | 'barile' | 'bobber'

export interface ElementoSchema {
  t: TipoElemento
  x: number
  y: number
  x2?: number
  y2?: number
  /** etichetta: T1, P1… */
  id?: string
  /** nota breve sul bersaglio, es. "×2", "1° e 4°" */
  nota?: string
  /** piastra: 'asta' (su asta da 1 m) o 'terra'; bobber: 'laterale', 'passata', 'piatto' */
  variante?: string
  /** tiratore: verso dove guarda all'inizio */
  verso?: 'avanti' | 'indietro'
}

export interface Schema { elementi: ElementoSchema[] }

export interface Istruzioni {
  allestimento: string
  passi: string[]
  attenzione: string[]
  schema: Schema
}

const T = (x: number, y: number, id: string, nota = '×2'): ElementoSchema => ({ t: 'carta', x, y, id, nota })
const tiratore = (x = 0, y = 0, verso: 'avanti' | 'indietro' = 'avanti'): ElementoSchema => ({ t: 'tiratore', x, y, verso })

export const ISTRUZIONI: Record<string, Istruzioni> = {
  estrazione: {
    allestimento: 'Un bersaglio IPSC a 7 m, al centro. Fondina e caricatori come in gara.',
    passi: ['Mani in resa sopra le spalle, arma carica in fondina.', 'Al beep presa, estrazione e un solo colpo in A.', 'Ripeti 5–10 volte: annota il tempo del primo colpo.'],
    attenzione: ['La presa si costruisce in fondina, non durante la salita.', 'Il colpo parte appena il punto è in A: niente rifinitura.'],
    schema: { elementi: [tiratore(), T(0, 7, 'T1', '×1')] },
  },
  bill: {
    allestimento: 'Un bersaglio IPSC a 7 m.',
    passi: ['Mani in resa, arma in fondina.', 'Al beep estrazione e 6 colpi sullo stesso bersaglio.', 'Tutti i colpi devono essere A: se esci dalla A rallenta il ritmo.'],
    attenzione: ['Il ritmo segue l’immagine delle mire, non un tempo prefissato.', 'Spingi in avanti con la mano debole per tenere il punto basso.'],
    schema: { elementi: [tiratore(), T(0, 7, 'T1', '×6')] },
  },
  doppiette: {
    allestimento: 'Un bersaglio IPSC a 7 m.',
    passi: ['Mani in resa, arma in fondina.', 'Al beep estrazione e due colpi in A.', 'Ripeti in serie: guarda lo split tra primo e secondo colpo.'],
    attenzione: ['Il secondo colpo parte quando il punto rientra in A, non quando si ferma.', 'Non rilasciare del tutto il grilletto: solo fino al reset.'],
    schema: { elementi: [tiratore(), T(0, 7, 'T1')] },
  },
  blake: {
    allestimento: 'Tre bersagli IPSC a 7 m, a 1 m l’uno dall’altro.',
    passi: ['Mani in resa, arma in fondina.', 'Al beep due colpi su T1, poi T2, poi T3.', 'Ripeti partendo anche da T3 verso T1.'],
    attenzione: ['Gli occhi vanno sul bersaglio successivo prima che l’arma si muova.', 'Frena l’arma sul bersaglio: non scivolare oltre.'],
    schema: { elementi: [tiratore(), T(-1, 7, 'T1'), T(0, 7, 'T2'), T(1, 7, 'T3')] },
  },
  presidente: {
    allestimento: 'Tre bersagli IPSC a 10 m, a 1 m l’uno dall’altro. Un caricatore con 6 colpi e uno di ricarica.',
    passi: ['Spalle ai bersagli, mani sopra le spalle.', 'Al beep ti giri, estrai e spari due colpi su T1, T2, T3.', 'Ricarica e di nuovo due colpi su ciascun bersaglio.'],
    attenzione: ['Gira sul piede del lato della fondina: l’arma esce già verso i bersagli.', 'In ricarica gli occhi restano sul primo bersaglio da ingaggiare.'],
    schema: { elementi: [tiratore(0, 0, 'indietro'), T(-1, 10, 'T1', '×2+2'), T(0, 10, 'T2', '×2+2'), T(1, 10, 'T3', '×2+2')] },
  },
  ricarica: {
    allestimento: 'Un bersaglio IPSC a 7 m. Primo caricatore con 2 colpi (o 1 per la ricarica a carrello aperto).',
    passi: ['Arma puntata in basso verso il bersaglio.', 'Al beep due colpi in A.', 'Ricarica e altri due colpi in A.'],
    attenzione: ['Il caricatore nuovo parte verso l’arma mentre il vecchio sta cadendo.', 'L’arma resta alta, all’altezza degli occhi: la ricarica avviene nel campo visivo.'],
    schema: { elementi: [tiratore(), T(0, 7, 'T1', '2-R-2')] },
  },
  accelerator: {
    allestimento: 'Tre bersagli IPSC: T1 a 7 m, T2 a 15 m, T3 a 25 m, leggermente sfalsati.',
    passi: ['Mani in resa, arma in fondina.', 'Al beep due colpi su T1, poi T2, poi T3.', 'Prova anche l’ordine inverso, dal lontano al vicino.'],
    attenzione: ['Cambia ritmo con la distanza: veloce sul vicino, mira più stretta sul lontano.', 'Non portare il ritmo del vicino sul bersaglio a 25 m.'],
    schema: { elementi: [tiratore(), T(-1.5, 7, 'T1'), T(0, 15, 'T2'), T(1.5, 25, 'T3')] },
  },
  'carta-metallo': {
    allestimento: 'Due bersagli IPSC a 7 m e un mini popper a 15 m in mezzo.',
    passi: ['Mani in resa, arma in fondina.', 'Al beep due colpi su T1 e due su T2.', 'Ultimo colpo, singolo e preciso, sul mini popper.'],
    attenzione: ['Sulla carta doppietta veloce, sul metallo un colpo solo con il punto fermo.', 'Non anticipare il colpo sul popper guardando se cade.'],
    schema: { elementi: [tiratore(), T(-1, 7, 'T1'), T(1, 7, 'T2'), { t: 'miniPopper', x: 0, y: 15, id: 'MP1', nota: '×1' }] },
  },
  piastre: {
    allestimento: 'Plate rack o sei piastre da 20 cm in fila a 10 m.',
    passi: ['Mani in resa, arma in fondina.', 'Al beep un colpo su ciascuna piastra, da sinistra a destra.', 'Ripeti da destra a sinistra.'],
    attenzione: ['Il punto si ferma sulla piastra prima di premere.', 'Gli occhi saltano alla piastra successiva appena parte il colpo.'],
    schema: { elementi: [tiratore(), ...[-1.25, -0.75, -0.25, 0.25, 0.75, 1.25].map((x, i): ElementoSchema => ({ t: 'piastra', x, y: 10, id: `${i + 1}` }))] },
  },
  parziali: {
    allestimento: 'Due bersagli IPSC a 10 m, ciascuno coperto per metà da un no-shoot.',
    passi: ['Mani in resa, arma in fondina.', 'Al beep due colpi su T1 e due su T2.', 'Conta solo le A: un no-shoot o un miss annulla la prova.'],
    attenzione: ['Mira sulla parte libera della zona A, lontano dal bordo del no-shoot.', 'Rallenta quanto basta: qui la penalità costa più del tempo.'],
    schema: { elementi: [tiratore(), T(-1.2, 10, 'T1'), { t: 'noshoot', x: -0.85, y: 9.8 }, T(1.2, 10, 'T2'), { t: 'noshoot', x: 0.85, y: 9.8 }] },
  },
  ingresso: {
    allestimento: 'Un box (o due fault line) a 7 m da due bersagli IPSC. Partenza 4 m dietro il box.',
    passi: ['Fuori dal box, mani in resa.', 'Al beep corri verso il box estraendo durante il movimento.', 'Appena i piedi sono dentro, due colpi su T1 e due su T2.'],
    attenzione: ['Accorcia gli ultimi passi: arrivi già fermo e in mira.', 'L’arma è in mira prima che il secondo piede tocchi terra.'],
    schema: { elementi: [{ t: 'box', x: 0, y: 0 }, tiratore(0, -4), { t: 'freccia', x: 0, y: -3.4, x2: 0, y2: -0.6 }, T(-1, 7, 'T1'), T(1, 7, 'T2')] },
  },
  'box-box': {
    allestimento: 'Due box a 5 m di distanza, una parete tra i due. T1 si vede solo dal box A, T2 solo dal box B.',
    passi: ['Nel box A, mani in resa.', 'Al beep due colpi su T1.', 'Ti sposti nel box B e spari due colpi su T2.'],
    attenzione: ['Il primo passo parte con l’ultimo colpo su T1.', 'Durante lo spostamento l’arma resta in alto, pronta.'],
    schema: { elementi: [{ t: 'box', x: -2.5, y: 0, id: 'A' }, { t: 'box', x: 2.5, y: 0, id: 'B' }, tiratore(-2.5, 0), { t: 'freccia', x: -1.6, y: 0, x2: 1.6, y2: 0 }, { t: 'muro', x: 0, y: 1.5, x2: 0, y2: 5 }, T(-3, 7, 'T1'), T(3, 7, 'T2')] },
  },
  movimento: {
    allestimento: 'Una linea di 6 m parallela ai bersagli. Quattro bersagli IPSC a 5–7 m, distribuiti in larghezza.',
    passi: ['Inizio linea, mani in resa.', 'Al beep cammini lungo la linea e spari due colpi su ciascun bersaglio.', 'Ripeti nel senso opposto.'],
    attenzione: ['Passi corti e ginocchia morbide: il busto non deve saltare.', 'Velocità costante: meglio lento e regolare che a strappi.'],
    schema: { elementi: [tiratore(-3, 0), { t: 'freccia', x: -2.4, y: 0, x2: 3, y2: 0 }, T(-3, 6, 'T1'), T(-1, 6.5, 'T2'), T(1, 6.5, 'T3'), T(3, 6, 'T4')] },
  },
  'mano-forte': {
    allestimento: 'Tre bersagli IPSC a 7 m, a 1 m l’uno dall’altro.',
    passi: ['Arma in mano forte puntata in basso.', 'Al beep due colpi su ciascun bersaglio, solo mano forte.', 'Ripeti partendo dall’altro lato.'],
    attenzione: ['Polso bloccato e braccio teso: lo scatto deve essere dritto.', 'Ruota leggermente l’arma verso l’interno se ti aiuta a tenerla ferma.'],
    schema: { elementi: [tiratore(), T(-1, 7, 'T1'), T(0, 7, 'T2'), T(1, 7, 'T3')] },
  },
  'mano-debole': {
    allestimento: 'Un tavolo con l’arma carica sopra, due bersagli IPSC a 7 m.',
    passi: ['Mani sui segni, arma sul tavolo.', 'Al beep prendi l’arma con la mano debole.', 'Due colpi su ciascun bersaglio, solo mano debole.'],
    attenzione: ['Non cercare la stessa velocità della mano forte: prima la precisione.', 'Inclina la testa verso l’arma se ti aiuta l’occhio dominante.'],
    schema: { elementi: [{ t: 'tavolo', x: 0, y: 0.7 }, tiratore(), T(-1, 7, 'T1'), T(1, 7, 'T2')] },
  },
  tavolo: {
    allestimento: 'Un tavolo con l’arma carica sopra, un bersaglio IPSC a 7 m.',
    passi: ['Mani sui segni, arma sul tavolo.', 'Al beep presa dell’arma direttamente in impugnatura da tiro.', 'Due colpi in A.'],
    attenzione: ['Afferra l’arma già con la presa giusta: niente correzioni in salita.', 'Abbassa le spalle verso il tavolo, non piegarti con la schiena.'],
    schema: { elementi: [{ t: 'tavolo', x: 0, y: 0.7 }, tiratore(), T(0, 7, 'T1')] },
  },
  scarica: {
    allestimento: 'Arma scarica sul tavolo con il carrello chiuso, caricatore accanto. Un bersaglio IPSC a 7 m.',
    passi: ['Mani sui segni.', 'Al beep prendi arma e caricatore, inserisci e cameri.', 'Due colpi in A.'],
    attenzione: ['Arma alta davanti agli occhi mentre inserisci il caricatore.', 'Cameratura decisa: la mano tira il carrello fino in fondo e lo lascia.'],
    schema: { elementi: [{ t: 'tavolo', x: 0, y: 0.7 }, tiratore(), T(0, 7, 'T1')] },
  },
  giro: {
    allestimento: 'Un bersaglio IPSC a 7 m.',
    passi: ['Spalle al bersaglio, mani in resa.', 'Al beep giri, estrai e spari due colpi.', 'Alterna il giro a destra e a sinistra, rispettando l’angolo di sicurezza.'],
    attenzione: ['L’arma esce dalla fondina solo quando sei girato verso il bersaglio.', 'Il giro lo fanno i piedi, non il busto.'],
    schema: { elementi: [tiratore(0, 0, 'indietro'), T(0, 7, 'T1')] },
  },
  'b-estrazione': {
    allestimento: 'Un bersaglio in scala sulla parete di casa (a 3 m equivale a un IPSC a 7 m). Arma scarica, nessuna munizione nella stanza.',
    passi: ['Imposta il par del timer sul tuo obiettivo.', 'Al primo beep estrazione e scatto in A.', 'Lo scatto deve arrivare prima del secondo beep. 10 su 10: abbassa il par di 0,05 s.'],
    attenzione: ['Il punto deve restare fermo allo scatto: conta più del tempo.', 'Controlla sempre che arma e caricatori siano scarichi.'],
    schema: { elementi: [tiratore(), { t: 'mini', x: 0, y: 3, id: 'T1', nota: 'in scala' }] },
  },
  'b-ricarica': {
    allestimento: 'Un bersaglio in scala, caricatori zavorrati senza munizioni.',
    passi: ['Arma puntata sul bersaglio.', 'Al beep ricarica completa.', 'Mire di nuovo sul bersaglio prima del par.'],
    attenzione: ['Il caricatore vecchio cade da solo: la mano va subito sul nuovo.', 'Lo sguardo resta sul bersaglio, non sul pozzetto.'],
    schema: { elementi: [tiratore(), { t: 'mini', x: 0, y: 3, id: 'T1', nota: 'in scala' }] },
  },
  'b-transizioni': {
    allestimento: 'Tre bersagli in scala sulla parete, distanziati come in uno stage.',
    passi: ['Mani in resa.', 'Al beep uno scatto su ciascun bersaglio.', 'Cambia ordine e distanza tra i bersagli a ogni serie.'],
    attenzione: ['Prima si muovono gli occhi, poi l’arma.', 'Lo scatto parte solo con il punto sulla A.'],
    schema: { elementi: [tiratore(), { t: 'mini', x: -1, y: 3, id: 'T1', nota: '×1' }, { t: 'mini', x: 0, y: 3, id: 'T2', nota: '×1' }, { t: 'mini', x: 1, y: 3, id: 'T3', nota: '×1' }] },
  },
  'b-ingressi': {
    allestimento: 'Due bersagli in scala e un segno a terra due passi più avanti.',
    passi: ['Fuori dalla posizione, mani in resa.', 'Al beep due passi verso il segno estraendo.', 'Scatto sui due bersagli appena i piedi si fermano.'],
    attenzione: ['L’arma arriva in mira insieme all’ultimo passo.', 'Piedi larghi e stabili all’arrivo.'],
    schema: { elementi: [tiratore(0, -1.5), { t: 'freccia', x: 0, y: -1, x2: 0, y2: -0.2 }, { t: 'box', x: 0, y: 0 }, { t: 'mini', x: -0.8, y: 3, id: 'T1', nota: '×1' }, { t: 'mini', x: 0.8, y: 3, id: 'T2', nota: '×1' }] },
  },
  'b-mano': {
    allestimento: 'Due bersagli in scala sulla parete.',
    passi: ['Arma puntata in basso, solo una mano.', 'Al beep scatto pulito su T1 e su T2.', 'Alterna una serie in mano forte e una in mano debole.'],
    attenzione: ['Polso bloccato: il punto non deve muoversi allo scatto.', 'Spalla rilassata, braccio teso.'],
    schema: { elementi: [tiratore(), { t: 'mini', x: -0.8, y: 3, id: 'T1', nota: '×1' }, { t: 'mini', x: 0.8, y: 3, id: 'T2', nota: '×1' }] },
  },
  'tre-marce': {
    allestimento: 'T1 a 6 m a sinistra, T2 a 12 m al centro con un no-shoot che copre metà del corpo, T3 a 18 m a destra. Toppe e timer a portata.',
    passi: [
      'Prova 1 – a fondo: più veloce che puoi. Registra tempo e zone.',
      'Prova 2 – ritmo gara: quello che useresti in uno stage importante.',
      'Prova 3 – controllata: tutte A, il più veloce possibile senza uscire dalla A.',
      'Confronta l’HF delle tre prove. Ripeti il giro 3 volte nella sessione.',
    ],
    attenzione: [
      'Se vince la prova controllata, in gara stai sparando oltre quello che vedi.',
      'L’obiettivo è alzare l’HF della prova a fondo, non abbassarne il tempo.',
      'Il tempo si toglie da estrazione e transizioni, non dagli split sul lontano.',
    ],
    schema: { elementi: [tiratore(), T(-2, 6, 'T1'), T(0, 12, 'T2'), { t: 'noshoot', x: 0.35, y: 11.8 }, T(2, 18, 'T3')] },
  },
  chiamata: {
    allestimento: 'Un bersaglio IPSC a 10 m. Un foglio o l’app per segnare le chiamate.',
    passi: [
      'Mani in resa, arma in fondina.',
      'Al beep estrazione e 4 colpi.',
      'Prima di guardare il bersaglio dici ad alta voce le 4 zone (es. “A, A, C, A”).',
      'Controlli: la chiamata è giusta solo se tutte e 4 corrispondono. Fai 10 serie.',
    ],
    attenzione: [
      'Obiettivo 9 chiamate giuste su 10. Se scendi sotto 7, il ritmo è più alto di quello che vedi.',
      'Chiamare il colpo vuol dire vedere dove era il punto quando è partito, non dove è finito.',
      'Quando chiami sempre giusto, alza il ritmo e ricomincia.',
    ],
    schema: { elementi: [tiratore(), T(0, 10, 'T1', '×4')] },
  },
  salve: {
    allestimento: 'Un bersaglio IPSC a 7–10 m. Salve inerti certificate (snap cap o dummy): un compagno le mette a caso nei caricatori, senza dirti dove.',
    passi: [
      'Al beep estrazione e doppiette continue fino a fine caricatore.',
      'Quando arriva la salva la pistola fa “clic”: blocca tutto e guarda il mirino.',
      'Se il mirino è sceso o è andato a sinistra/basso, stai anticipando il colpo.',
      'Risolvi con colpo e cameratura (tap-rack) e continua: allena anche l’inceppamento.',
    ],
    attenzione: [
      'Solo salve inerti certificate: mai munizioni modificate in casa.',
      'Non contare i colpi: devi essere sorpreso dalla salva, altrimenti il test non vale.',
      'Due o tre anticipazioni su dieci bastano a spiegare C, D e miss in gara.',
    ],
    schema: { elementi: [tiratore(), T(0, 8, 'T1', 'salve')] },
  },
  'bill-10': {
    allestimento: 'Un bersaglio IPSC a 10 m.',
    passi: ['Mani in resa, arma in fondina.', 'Al beep estrazione e 6 colpi.', 'Valida solo con tutte A o una C. Se la prova non è valida, quella dopo va 0,3 s più lenta.'],
    attenzione: [
      'A 10 m l’immagine delle mire deve tornare in A prima di ogni colpo: guarda il punto, non il bersaglio.',
      'Confronta lo split con il Bill a 7 m: se è quasi uguale, a 10 m stai sparando “alla cieca”.',
    ],
    schema: { elementi: [tiratore(), T(0, 10, 'T1', '×6')] },
  },
  frenata: {
    allestimento: 'Tre bersagli IPSC a 8 m, a 4 m l’uno dall’altro (circa 50° tra i due esterni).',
    passi: ['Mani in resa, arma in fondina.', 'Al beep due colpi su T1, T2 e T3.', 'Ripeti da T3 a T1 e poi partendo dal centro.'],
    attenzione: [
      'Gli occhi saltano sul bersaglio successivo appena parte il secondo colpo.',
      'L’arma si muove veloce, ma la frenata la fa il bacino: il punto arriva fermo sulla A.',
      'Il primo colpo dopo la transizione è il più a rischio: deve partire solo con il punto fermo.',
    ],
    schema: { elementi: [tiratore(), T(-4, 8, 'T1'), T(0, 8, 'T2'), T(4, 8, 'T3')] },
  },
  'carta-ferro-carta': {
    allestimento: 'T1 a 6 m a sinistra, una piastra a 15 m, T2 a 6 m a destra, un mini popper a 12 m al centro.',
    passi: ['Mani in resa, arma in fondina.', 'Al beep: T1 ×2, piastra ×1, T2 ×2, mini popper ×1.', 'Cambia l’ordine a ogni serie, mettendo sempre un metallo dopo una carta.'],
    attenzione: [
      'Sul metallo “aggancia” il punto e solo dopo premi: è il colpo che decide lo stage.',
      'Non portare il ritmo della doppietta sul ferro: due tempi diversi, deciso prima.',
      'Se manchi un metallo, la ripetizione si rifà da capo.',
    ],
    schema: { elementi: [tiratore(), T(-2.5, 6, 'T1'), { t: 'piastra', x: -1, y: 15, id: 'P1', variante: 'asta' }, T(2.5, 6, 'T2'), { t: 'miniPopper', x: 0.8, y: 12, id: 'MP1', nota: '×1' }] },
  },
  'uscita-pulita': {
    allestimento: 'Box A e box B a 5 m l’uno dall’altro, una parete in mezzo. Dal box A si vedono T1 e T2 a 7 m; dal box B T3 e T4 a 10 m, T4 coperto per metà da un no-shoot.',
    passi: [
      'Nel box A, mani in resa.',
      'Al beep due colpi su T1 e T2. Lasci il box solo dopo aver chiamato l’ultimo colpo.',
      'Spostamento veloce verso B, arma alta e pronta.',
      'Appena dentro, due colpi su T3 e T4.',
    ],
    attenzione: [
      'Il miss più frequente nasce dall’ultimo colpo prima di muoversi: prima la chiamata, poi le gambe.',
      'Corri forte tra le posizioni: è lì che si recupera il tempo, non sul grilletto.',
      'Entrando in B il punto deve essere già sul bersaglio quando i piedi si fermano.',
    ],
    schema: { elementi: [{ t: 'box', x: -2.5, y: 0, id: 'A' }, { t: 'box', x: 2.5, y: 0, id: 'B' }, tiratore(-2.5, 0), { t: 'freccia', x: -1.6, y: 0, x2: 1.6, y2: 0 }, { t: 'muro', x: 0, y: 1.5, x2: 0, y2: 6.5 }, T(-3.5, 7, 'T1'), T(-1.5, 7, 'T2'), T(1.8, 10, 'T3'), T(3.6, 10, 'T4'), { t: 'noshoot', x: 3.25, y: 9.8 }] },
  },
  'b-scatto': {
    allestimento: 'Un bersaglio molto piccolo sulla parete (un bollino da 2–3 cm a 3 m). Arma scarica, nessuna munizione nella stanza.',
    passi: ['Arma puntata in basso, dito fuori dal grilletto.', 'Al beep mire sul bollino e scatto prima del par.', 'Guarda il mirino allo scatto: se si muove, la ripetizione non conta. 10 su 10: abbassa il par di 0,05 s.'],
    attenzione: ['Pressione continua e dritta sul grilletto, senza “strappo” finale.', 'Controlla sempre che arma e caricatori siano scarichi.'],
    schema: { elementi: [tiratore(), { t: 'mini', x: 0, y: 3, id: 'T1', nota: 'bollino' }] },
  },
  'b-lontano': {
    allestimento: 'Un bersaglio in scala per 25 m sulla parete (a 3 m è alto circa 7 cm). Arma scarica, nessuna munizione nella stanza.',
    passi: ['Mani in resa.', 'Al beep estrazione veloce come sempre.', 'Mire strette e scatto pulito in A prima del par.', 'Alterna 5 ripetizioni sul lontano e 5 su un bersaglio vicino: cambia marcia ogni volta.'],
    attenzione: ['La velocità dell’estrazione non cambia: rallenta solo l’ultimo tratto, la rifinitura delle mire.', 'Controlla sempre che arma e caricatori siano scarichi.'],
    schema: { elementi: [tiratore(), { t: 'mini', x: 0, y: 3, id: 'T1', nota: 'scala 25 m' }] },
  },
  'spari-frenata': {
    allestimento: 'Una posizione (box o fault line) e due bersagli IPSC aperti a 5–7 m, visibili già durante l’arrivo. Partenza 5 m a lato della posizione.',
    passi: [
      'Mani in resa, fuori dalla posizione.',
      'Al beep corri verso la posizione estraendo durante la corsa.',
      'Inizia a sparare negli ultimi due passi, mentre freni: due colpi su T1 e due su T2.',
      'Ripeti arrivando dall’altro lato.',
    ],
    attenzione: [
      'Ultimi passi corti, ginocchia piegate, baricentro basso: la frenata la fanno le gambe.',
      'Busto e braccia non seguono la frenata: l’arma resta ferma come una torretta.',
      'Anche a 5 m il colpo parte solo con il punto in A: conferma breve, ma c’è sempre.',
      'Se non hai chiamato una A, spara un colpo in più: costa 0,25 s, un miss 15 punti.',
    ],
    schema: { elementi: [{ t: 'box', x: 0, y: 0, id: 'P' }, tiratore(-5, 0), { t: 'freccia', x: -4.3, y: 0, x2: -0.9, y2: 0 }, T(-1, 6, 'T1'), T(1, 5, 'T2')] },
  },
  'uscita-laterale': {
    allestimento: 'Box A e box B a 5 m sulla stessa linea. T1 e T2 a 5–6 m davanti al box A, T3 a 6 m a metà strada, T4 a 8 m davanti al box B.',
    passi: [
      'Nel box A, mani in resa.',
      'Al beep due colpi su T1 e T2 da fermo.',
      'Esci di lato verso B e spari due colpi su T3 camminando.',
      'Arrivi in B e spari due colpi su T4.',
    ],
    attenzione: [
      'Il primo passo parte solo dopo aver chiamato l’ultimo colpo su T2.',
      'Gli occhi non vanno avanti verso B prima del colpo: è l’errore che fa i miss in uscita.',
      'Camminata “da anatra”: ginocchia piegate, passi corti, spalle verso i bersagli.',
      'Su T3 rallenta il passo quanto serve per vedere la A: le gambe decidono la velocità.',
    ],
    schema: { elementi: [{ t: 'box', x: -2.5, y: 0, id: 'A' }, { t: 'box', x: 2.5, y: 0, id: 'B' }, tiratore(-2.5, 0), { t: 'freccia', x: -1.6, y: 0, x2: 1.6, y2: 0 }, T(-3.5, 5.5, 'T1'), T(-1.8, 6, 'T2'), T(0.3, 6, 'T3'), T(3, 8, 'T4')] },
  },
  'b-uscita': {
    allestimento: 'Due bersagli in scala sulla parete a 1,5 m l’uno dall’altro. Spazio per due passi laterali. Arma scarica, nessuna munizione nella stanza.',
    passi: [
      'Arma puntata su T1.',
      'Al beep scatto su T1, poi due passi laterali e scatto su T2 mentre ti muovi.',
      'Filma con il telefono da dietro: il mirino deve restare in A durante i passi.',
    ],
    attenzione: ['Ginocchia piegate e passi corti: la testa non deve salire e scendere.', 'Controlla sempre che arma e caricatori siano scarichi.'],
    schema: { elementi: [tiratore(-0.8, 0), { t: 'freccia', x: -0.5, y: 0, x2: 0.7, y2: 0 }, { t: 'mini', x: -0.8, y: 3, id: 'T1', nota: '×1' }, { t: 'mini', x: 0.8, y: 3, id: 'T2', nota: '×1' }] },
  },
}
