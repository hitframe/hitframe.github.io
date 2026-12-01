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

/** Finché la traduzione non è completa, l'inglese lo vede solo l'amministratore. */
export const INGLESE_PRONTO = false

const CHIAVE = 'hf-lingua'

function iniziale(): Lingua {
  try {
    const v = localStorage.getItem(CHIAVE)
    if (v === 'it' || v === 'en') return v
  } catch { /* niente */ }
  if (!INGLESE_PRONTO) return 'it'
  return /^it\b/i.test(navigator.language) ? 'it' : 'en'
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
export function t(s: string, v?: Record<string, string | number | null | undefined>): string {
  let r = DIZ[lingua][s] ?? s
  if (v) r = r.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k] ?? '') : m))
  return r
}

/** Plurale semplice: t1 per 1, altrimenti tN, con {n}. */
export const tn = (n: number, uno: string, molti: string) => t(n === 1 ? uno : molti, { n })
