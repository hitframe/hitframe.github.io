/**
 * Strategia di gara da condividere con il team: un file JSON con la locandina (PDF), i segni degli stage,
 * i consigli del coach e l'ordine in gara. Chi lo apre in Hitframe ritrova tutto, con i tempi calcolati sul SUO profilo.
 */
import { db, nowIso } from '../db/db'
import type { AnalisiGara } from '../db/types'
import { importaPdf } from './importa'
import { t } from '../i18n/i18n'

export interface PacchettoGara {
  tipo: 'hitframe-strategia'
  versione: 1
  creato: string
  autore: string
  nomeFile: string
  sezione: number
  schemi: NonNullable<AnalisiGara['schemi']>
  ordineGara?: AnalisiGara['ordineGara']
  lettura?: AnalisiGara['lettura']
  /** PDF della locandina in base64 */
  pdf?: string
}

const aBase64 = (b: Blob) => new Promise<string>((ok, ko) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result).split(',')[1] ?? '')
  r.onerror = () => ko(r.error)
  r.readAsDataURL(b)
})
const daBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export async function creaPacchetto(a: AnalisiGara, autore: string): Promise<PacchettoGara> {
  return {
    tipo: 'hitframe-strategia', versione: 1, creato: nowIso(), autore,
    nomeFile: a.nomeFile, sezione: a.sezione, schemi: a.schemi ?? {}, ordineGara: a.ordineGara,
    ...(a.pdf ? { pdf: await aBase64(a.pdf) } : { lettura: a.lettura }),
  }
}

export interface EsitoImport { id: number; stage: number; unita: boolean }

/** Importa un pacchetto. Se la locandina c'è già, aggiunge i segni agli stage che non hai ancora studiato. */
export async function importaPacchetto(file: File, sostituisci = false): Promise<EsitoImport> {
  let p: PacchettoGara
  try { p = JSON.parse(await file.text()) } catch { throw new Error(t('Il file non è una strategia di Hitframe.')) }
  if (p?.tipo !== 'hitframe-strategia' || !p.schemi) throw new Error(t('Il file non è una strategia di Hitframe.'))
  const nStage = Object.keys(p.schemi).length

  const esistente = (await db.analisi.toArray()).find((a) => a.nomeFile === p.nomeFile)
  if (esistente?.id) {
    const schemi = { ...(esistente.schemi ?? {}) }
    let aggiunti = 0
    for (const [k, v] of Object.entries(p.schemi)) if (sostituisci || !schemi[k]?.segni?.length) { schemi[k] = v; aggiunti++ }
    await db.analisi.update(esistente.id, { schemi, ...(esistente.ordineGara || !p.ordineGara ? {} : { ordineGara: p.ordineGara }) })
    return { id: esistente.id, stage: aggiunti, unita: true }
  }

  let id: number
  if (p.pdf) {
    id = await importaPdf(new File([daBase64(p.pdf)], p.nomeFile, { type: 'application/pdf' }))
  } else if (p.lettura) {
    id = (await db.analisi.add({ creato: nowIso(), nomeFile: p.nomeFile, pdf: null, lettura: p.lettura, sezione: p.sezione, eventoId: null })) as number
  } else throw new Error(t('Nel file manca la locandina.'))
  await db.analisi.update(id, { schemi: p.schemi, sezione: p.sezione, ...(p.ordineGara ? { ordineGara: p.ordineGara } : {}) })
  return { id, stage: nStage, unita: false }
}
