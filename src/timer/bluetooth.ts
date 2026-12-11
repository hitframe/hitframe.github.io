/**
 * Shot timer Bluetooth (Special Pie M1A2+, M1A2-FW e compatibili con lo stesso protocollo a frame).
 *
 * Protocollo (BLE, servizio 0xFFF0, caratteristica 0xFFF1 in notify), come documentato nel progetto open source
 * jkesseler/sg-timer-led-display (Apache 2.0):
 *   [F8 F9] [tipo] [dati…] [F9 F8]
 *   0x34 inizio stringa (beep) · 0x36 colpo: [00] [secondi] [centesimi] [n. colpo] · 0x18 fine stringa
 *
 * Funziona dove il browser ha Web Bluetooth: Chrome/Edge su Android, Mac e Windows. Su iPhone Safari non lo
 * supporta: serve un browser come Bluefy, o un'app nativa.
 */

export type EventoTimer =
  | { tipo: 'inizio'; sessione: number }
  | { tipo: 'colpo'; tempo: number; numero: number }
  | { tipo: 'fine'; sessione: number }

/** Legge i frame completi da un buffer di byte (le notifiche possono arrivare spezzate o unite). */
export function leggiFrame(buf: number[]): { eventi: EventoTimer[]; resto: number[] } {
  const eventi: EventoTimer[] = []
  let i = 0
  while (i < buf.length - 1) {
    if (buf[i] !== 0xf8 || buf[i + 1] !== 0xf9) { i++; continue }
    // fine frame: F9 F8 dopo almeno 2 byte di contenuto
    let j = i + 3
    while (j < buf.length - 1 && !(buf[j] === 0xf9 && buf[j + 1] === 0xf8)) j++
    if (j >= buf.length - 1) break // frame incompleto: aspetto la prossima notifica
    const f = buf.slice(i, j + 2)
    const tipo = f[2]
    if (tipo === 0x34) eventi.push({ tipo: 'inizio', sessione: f[3] ?? 0 })
    else if (tipo === 0x18) eventi.push({ tipo: 'fine', sessione: f[3] ?? 0 })
    else if (tipo === 0x36 && f.length >= 10) eventi.push({ tipo: 'colpo', tempo: f[4] + f[5] / 100, numero: f[6] })
    i = j + 2
  }
  return { eventi, resto: buf.slice(i) }
}

// Web Bluetooth non è nei tipi standard di TypeScript: il minimo che serve.
interface Caratteristica extends EventTarget { value?: DataView; startNotifications(): Promise<Caratteristica>; stopNotifications(): Promise<Caratteristica> }
interface Dispositivo extends EventTarget { name?: string; gatt?: { connected: boolean; connect(): Promise<{ getPrimaryService(s: number): Promise<{ getCharacteristic(c: number): Promise<Caratteristica> }> }>; disconnect(): void } }
type NavBt = Navigator & { bluetooth?: { requestDevice(o: unknown): Promise<Dispositivo> } }

export const SERVIZIO = 0xfff0
export const CARATTERISTICA = 0xfff1

export function bluetoothDisponibile(): boolean {
  return typeof navigator !== 'undefined' && !!(navigator as NavBt).bluetooth
}

export class TimerBluetooth {
  private dispositivo: Dispositivo | null = null
  private car: Caratteristica | null = null
  private buffer: number[] = []
  private chiuso = false
  nome = ''

  private cb: { evento: (e: EventoTimer) => void; stato: (s: 'collegato' | 'scollegato' | 'riconnessione') => void }
  constructor(cb: TimerBluetooth['cb']) { this.cb = cb }

  /** Apre la scelta del dispositivo (deve partire da un tocco dell'utente). */
  async collega() {
    const bt = (navigator as NavBt).bluetooth
    if (!bt) throw new Error('bluetooth')
    this.dispositivo = await bt.requestDevice({
      filters: [{ services: [SERVIZIO] }, { namePrefix: 'SP M1A2' }, { namePrefix: 'Special Pie' }, { namePrefix: 'SP ' }],
      optionalServices: [SERVIZIO],
    })
    this.nome = this.dispositivo.name ?? 'Shot timer'
    this.dispositivo.addEventListener('gattserverdisconnected', this.persa)
    await this.apri()
  }

  private apri = async () => {
    const gatt = await this.dispositivo!.gatt!.connect()
    const serv = await gatt.getPrimaryService(SERVIZIO)
    this.car = await serv.getCharacteristic(CARATTERISTICA)
    this.car.addEventListener('characteristicvaluechanged', this.dati)
    await this.car.startNotifications()
    this.buffer = []
    this.cb.stato('collegato')
  }

  private dati = (e: Event) => {
    const v = (e.target as Caratteristica).value
    if (!v) return
    for (let i = 0; i < v.byteLength; i++) this.buffer.push(v.getUint8(i))
    const { eventi, resto } = leggiFrame(this.buffer)
    this.buffer = resto.slice(-64)
    for (const ev of eventi) this.cb.evento(ev)
  }

  /** Il timer si spegne o si allontana: provo a riconnettermi qualche volta. */
  private persa = async () => {
    if (this.chiuso || !this.dispositivo) return
    this.cb.stato('riconnessione')
    for (let k = 0; k < 4 && !this.chiuso; k++) {
      await new Promise((r) => setTimeout(r, 1500 * (k + 1)))
      try { await this.apri(); return } catch { /* riprovo */ }
    }
    this.cb.stato('scollegato')
  }

  scollega() {
    this.chiuso = true
    try { this.car?.removeEventListener('characteristicvaluechanged', this.dati) } catch { /* niente */ }
    try { this.dispositivo?.removeEventListener('gattserverdisconnected', this.persa) } catch { /* niente */ }
    try { this.dispositivo?.gatt?.disconnect() } catch { /* niente */ }
    this.cb.stato('scollegato')
  }
}
