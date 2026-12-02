/**
 * Lingue dell'app. Il testo italiano è la chiave: una frase italiana passata a t() restituisce la traduzione nella lingua scelta
 * oppure, se manca, l'italiano (esempio: t con la frase italiana come chiave). Così si traduce un pezzo alla volta senza rompere niente.
 * La lingua si sceglie una volta (primo accesso o Impostazioni) e cambiarla ricarica l'app.
 */
import { EN } from './en'

export type Lingua = 'it' | 'en'
export const LINGUE: { id: Lingua; nome: string; bandiera: string }[] = [
  { id: 'it', nome: 'Italiano', bandiera: '🇮🇹' },
  { id: 'en', nome: 'English', bandiera: '🇬🇧' },
]

/** Inglese disponibile a tutti: scelta al primo accesso e in Impostazioni. */
export const INGLESE_PRONTO = true

const CHIAVE = 'hf-lingua'

function iniziale(): Lingua {
  try {
    const v = localStorage.getItem(CHIAVE)
    if (v === 'it' || v === 'en') return v
  } catch { /* niente */ }
  if (!INGLESE_PRONTO) return 'it'
  // Chi usava già Hitframe (prima che ci fosse l'inglese) resta in italiano: niente sorprese.
  let giaUtente = false
  try { giaUtente = Object.keys(localStorage).some((k) => k.startsWith('hf-') && k !== CHIAVE) } catch { /* niente */ }
  const l: Lingua = giaUtente || /^it\b/i.test(navigator.language) ? 'it' : 'en'
  try { localStorage.setItem(CHIAVE, l) } catch { /* niente */ }
  return l
}

export const lingua: Lingua = iniziale()
if (typeof document !== 'undefined') document.documentElement.lang = lingua

export const linguaScelta = () => { try { return localStorage.getItem(CHIAVE) as Lingua | null } catch { return null } }

export function impostaLingua(l: Lingua) {
  try { localStorage.setItem(CHIAVE, l) } catch { /* niente */ }
  if (l !== lingua) location.reload()
}

const DIZ: Record<Lingua, Record<string, string>> = { it: {}, en: EN }

/** Traduce un testo italiano. I segnaposto {nome} si riempiono con v. */
/** Separatore decimale della lingua scelta (1,25 in italiano, 1.25 in inglese). */
export const SEP = lingua === 'en' ? '.' : ','
/** Codice locale per toLocaleString, date e sintesi vocale. */
export const LOCALE_TAG = lingua === 'en' ? 'en-GB' : 'it-IT'

/** Posizione in classifica: 28° in italiano, 28th in inglese. */
export function ord(n: number | string | null | undefined): string {
  if (n == null || n === '') return ''
  if (lingua !== 'en') return `${n}°`
  const k = Number(n), d = k % 100
  const suf = d >= 11 && d <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[k % 10] ?? 'th'
  return `${n}${suf}`
}

export function t(s: string, v?: Record<string, string | number | null | undefined>): string {
  let r = DIZ[lingua][s] ?? s
  if (v) r = r.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k] ?? '') : m))
  return r
}

/** Plurale semplice: t1 per 1, altrimenti tN, con {n}. */
export const tn = (n: number, uno: string, molti: string) => t(n === 1 ? uno : molti, { n })
