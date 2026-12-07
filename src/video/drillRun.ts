/**
 * Collegare una run di GDA Split a un drill: schema dei colpi del drill, drill suggeriti dalla run,
 * drill creato al volo dalla run, contesto scelto prima di girare il video (dalla pagina del drill).
 */
import type { Drill, Misura } from '../allenamento/drills'
import type { Corsa, TipoIntervallo } from '../db/types'
import { t as tr } from '../i18n/i18n'

/** Che tipo di intervallo misura ogni voce delle "misure" di un drill. */
const TIPO_DI: Partial<Record<Misura['tempo'], TipoIntervallo>> = {
  split: 'split', transizioneVicina: 'transizione', transizioneLontana: 'transizione', ricarica: 'ricarica',
}

/**
 * Sequenza degli intervalli prevista dal drill (uno per colpo, il primo è sempre "primo").
 * Per i drill creati da te è quella salvata; per quelli del catalogo la ricavo dalle misure.
 */
export function schemaTipi(d: Drill | undefined): (TipoIntervallo | null)[] | null {
  if (!d || d.modalita !== 'fuoco' || d.colpi < 1) return null
  if (d.tipi?.length === d.colpi) return d.tipi
  if (!d.misure?.length) return null
  const out: (TipoIntervallo | null)[] = Array.from({ length: d.colpi }, (_, i) => (i === 0 ? 'primo' : null))
  // prima le misure con indici precisi, poi quelle "tutti gli intervalli" riempiono i buchi
  const ord = [...d.misure].sort((a, b) => Number(!a.indici) - Number(!b.indici))
  for (const m of ord) {
    const tipo = TIPO_DI[m.tempo]
    if (m.calcolo !== 'intervalli' || !tipo) continue
    const idx = m.indici ?? out.map((_, i) => i).filter((i) => i > 0)
    for (const i of idx) if (i > 0 && i < out.length && !out[i]) out[i] = tipo
  }
  // schema parziale (es. solo la ricarica): gli altri intervalli restano quelli misurati
  return out.some((x, i) => i > 0 && x) ? out : null
}

/** Quanto un intervallo misurato è compatibile con il tipo previsto (1 = in pieno, 0 = impossibile). */
function compatibile(tipo: TipoIntervallo, g: number): number {
  switch (tipo) {
    case 'split': return g < 0.6 ? 1 : g < 0.9 ? 0.4 : 0
    case 'transizione': return g >= 0.12 && g < 1.2 ? 1 : g < 1.8 ? 0.4 : 0
    case 'ricarica': return g >= 0.6 && g < 4 ? 1 : g < 6 ? 0.4 : 0
    case 'movimento': case 'ricaricaMov': return g >= 0.6 && g < 10 ? 1 : 0.3
    default: return 0.6
  }
}

export interface Suggerimento { drill: Drill; somiglianza: number }

/**
 * Drill che somigliano alla run: stesso numero di colpi e, se il drill ha uno schema, intervalli compatibili
 * (una ricarica non può durare 0,2 s). I drill della sessione collegata passano davanti.
 */
export function suggerisciDrill(c: Pick<Corsa, 'colpi' | 'partenzaStandard'>, drills: Drill[], dellaSessione: string[] = []): Suggerimento[] {
  const n = c.colpi.length
  if (!n) return []
  const out: Suggerimento[] = []
  for (const d of drills) {
    if (d.modalita !== 'fuoco' || d.colpi !== n) continue
    let s = 0.55
    const schema = schemaTipi(d)
    if (schema) {
      const v = schema.slice(1).flatMap((tipo, k) => (tipo ? [compatibile(tipo, c.colpi[k + 1] - c.colpi[k])] : []))
      s = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0.8
    }
    const fondina = /fondina|holster/i.test(d.partenza)
    if (fondina === c.partenzaStandard) s += 0.1
    if (dellaSessione.includes(d.id)) s += 0.3
    if (s >= 0.5) out.push({ drill: d, somiglianza: Math.min(1, s) })
  }
  return out.sort((a, b) => b.somiglianza - a.somiglianza || a.drill.nome.localeCompare(b.drill.nome)).slice(0, 4)
}

/**
 * Applica lo schema del drill agli intervalli della run, se i colpi tornano.
 * Gli intervalli che hai già indicato tu (ricarica, movimento…) restano dove li hai messi.
 */
export function applicaSchema(c: Pick<Corsa, 'colpi' | 'tipi'>, d: Drill | undefined): TipoIntervallo[] | null {
  const schema = schemaTipi(d)
  if (!schema || schema.length !== c.colpi.length) return null
  return schema.map((tipo, i) => {
    if (i === 0) return 'primo'
    const mio = c.tipi[i]
    if (!tipo) return mio
    // una ricarica o un movimento indicati a mano valgono più dello schema generico
    if ((mio === 'movimento' || mio === 'ricaricaMov') && tipo !== 'split') return mio
    return tipo
  })
}

/** Descrizione leggibile della sequenza: "Estrazione · 2 colpi · transizione · 2 colpi · ricarica · 2 colpi". */
export function descriviSequenza(tipi: TipoIntervallo[], partenzaStandard: boolean): string {
  const parti: string[] = []
  let gruppo = 0
  const chiudi = () => { if (gruppo) parti.push(gruppo === 1 ? tr('1 colpo') : tr('{n} colpi', { n: gruppo })); gruppo = 0 }
  tipi.forEach((tipo, i) => {
    if (i === 0) { parti.push(partenzaStandard ? tr('Estrazione') : tr('Primo colpo')); gruppo = 1; return }
    if (tipo === 'split') { gruppo++; return }
    chiudi()
    parti.push(tipo === 'transizione' ? tr('transizione') : tipo === 'ricarica' ? tr('ricarica') : tipo === 'movimento' ? tr('movimento') : tipo === 'ricaricaMov' ? tr('ricarica in movimento') : tr('pausa'))
    gruppo = 1
  })
  chiudi()
  return parti.join(' · ')
}

/* ---------- contesto scelto prima di girare il video ---------- */

export const CHIAVE_CONTESTO = 'hf-video-contesto'
export interface ContestoVideo { drillId: string; eventoId: number | null; quando: number }

/** Dalla pagina di un drill: la prossima run che arriva da GDA Split si collega a questo drill. */
export function preparaVideoDrill(drillId: string, eventoId: number | null = null) {
  try { localStorage.setItem(CHIAVE_CONTESTO, JSON.stringify({ drillId, eventoId, quando: Date.now() } satisfies ContestoVideo)) } catch { /* niente */ }
}

/** Il contesto vale 4 ore dall'ultima run salvata: le ripetizioni dello stesso drill si collegano tutte, il giorno dopo no. */
export function leggiContesto(): ContestoVideo | null {
  try {
    const x = JSON.parse(localStorage.getItem(CHIAVE_CONTESTO) || 'null') as ContestoVideo | null
    if (!x?.drillId || Date.now() - x.quando > 4 * 3_600_000) return null
    return x
  } catch { return null }
}

export function dimenticaContesto() {
  try { localStorage.removeItem(CHIAVE_CONTESTO) } catch { /* niente */ }
}
