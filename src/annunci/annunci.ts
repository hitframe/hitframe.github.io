/**
 * Partner e pubblicità. Non stanno nel codice: arrivano da public/annunci/annunci.json, che l'amministratore
 * (Giuseppe) modifica dall'app senza una nuova versione. Gli utenti li ricevono all'apertura dell'app
 * e quando torna in primo piano; offline resta l'ultima copia.
 */
import { useEffect, useState } from 'react'
import { getAccount } from '../google/auth'
import { t } from '../i18n/i18n'

export type PostoAnnuncio = 'oggi' | 'fisico' | 'fine-allenamento' | 'risultati'
export const POSTI: { id: PostoAnnuncio; nome: string }[] = [
  { id: 'oggi', nome: t('Oggi') },
  { id: 'fisico', nome: t('Fisico') },
  { id: 'fine-allenamento', nome: t('Fine allenamento fisico') },
  { id: 'risultati', nome: t('Risultati') },
]

/** Dove, dentro la schermata. */
export type Posizione = 'alto' | 'centro' | 'basso'
export const POSIZIONI: Record<PostoAnnuncio, { id: Posizione; nome: string }[]> = {
  oggi: [{ id: 'alto', nome: t('In cima') }, { id: 'centro', nome: t('Dopo le scorciatoie') }, { id: 'basso', nome: t('In fondo') }],
  fisico: [{ id: 'alto', nome: t('In cima') }, { id: 'basso', nome: t('In fondo') }],
  risultati: [{ id: 'alto', nome: t('In cima') }, { id: 'basso', nome: t('In fondo') }],
  'fine-allenamento': [{ id: 'basso', nome: t('Sotto il riepilogo') }],
}
/** Posizione predefinita: dove stavano gli spazi prima della scelta. */
export const POSIZIONE_BASE: Record<PostoAnnuncio, Posizione> = { oggi: 'centro', fisico: 'basso', risultati: 'basso', 'fine-allenamento': 'basso' }
export const posizioneDi = (a: Pick<Annuncio, 'posizioni'>, posto: PostoAnnuncio): Posizione => a.posizioni?.[posto] ?? POSIZIONE_BASE[posto]

export interface Annuncio {
  id: string
  tipo: 'partner' | 'pubblicita'
  attivo: boolean
  posti: PostoAnnuncio[]
  /** per ogni schermata, in che punto (se manca: POSIZIONE_BASE) */
  posizioni?: Partial<Record<PostoAnnuncio, Posizione>>
  etichetta: string
  nome: string
  messaggio: string
  link?: string
  /** percorso nel sito (annunci/x.png) */
  logo?: string
  /** tondo = logo in un cerchio bianco; nessuno = logo trasparente su sfondo scuro */
  sfondoLogo: 'tondo' | 'nessuno'
}

export interface Annunci {
  aggiornato: string
  /** sha256 delle email che possono modificare gli annunci */
  admin: string[]
  spazi: Annuncio[]
}

/** L'amministratore di partenza (l'email di contatto di Hitframe), come impronta sha256. */
export const ADMIN_BASE = '41dd97c1ec2da2f7199529fdc27819edf587edd1188313d2b20dd45118e402e3'

const CHIAVE = 'hf-annunci'
/** Repository separato, solo per gli annunci: la chiave dell'amministratore può scrivere solo lì. */
export const REPO_ANNUNCI = 'hitframe/annunci'
export const BASE_REMOTA = `https://raw.githubusercontent.com/${REPO_ANNUNCI}/main/`
/** Copia inclusa nel sito, usata finché il repository degli annunci non risponde. */
const URL_LOCALE = 'annunci/annunci.json'

const PREDEFINITI: Annunci = {
  aggiornato: '',
  admin: [ADMIN_BASE],
  spazi: [
    {
      id: 'vadolamola', tipo: 'partner', attivo: true, posti: ['oggi', 'fisico', 'fine-allenamento', 'risultati'],
      etichetta: t('Partner di Hitframe'), nome: t('Vado La Mola Shooting Range'), messaggio: t('A.T.D.S. Vado La Mola · Bassiano (LT)'),
      link: 'https://www.instagram.com/vadolamolashootingrange/', logo: 'annunci/vadolamola.png', sfondoLogo: 'tondo',
    },
  ],
}

function inCache(): Annunci {
  try {
    const x = JSON.parse(localStorage.getItem(CHIAVE) || 'null') as Annunci | null
    if (x?.spazi) return x
  } catch { /* niente */ }
  return PREDEFINITI
}

let corrente: Annunci = inCache()
const ascoltatori = new Set<(a: Annunci) => void>()
let ultimoControllo = 0

/** Scarica gli annunci pubblicati (al massimo ogni 2 minuti, salvo forza). */
export async function aggiornaAnnunci(forza = false): Promise<Annunci> {
  if (!forza && Date.now() - ultimoControllo < 120_000) return corrente
  ultimoControllo = Date.now()
  for (const url of [`${BASE_REMOTA}annunci.json`, URL_LOCALE]) {
    try {
      const r = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' })
      if (!r.ok) continue
      const x = (await r.json()) as Annunci
      if (!x?.spazi) continue
      imposta(x)
      break
    } catch { /* offline: resta l'ultima copia */ }
  }
  return corrente
}

export function imposta(x: Annunci) {
  corrente = x
  try { localStorage.setItem(CHIAVE, JSON.stringify(x)) } catch { /* niente */ }
  ascoltatori.forEach((f) => f(x))
}

export function useAnnunci(): Annunci {
  const [a, setA] = useState(corrente)
  useEffect(() => {
    ascoltatori.add(setA)
    void aggiornaAnnunci()
    const vis = () => { if (document.visibilityState === 'visible') void aggiornaAnnunci() }
    document.addEventListener('visibilitychange', vis)
    return () => { ascoltatori.delete(setA); document.removeEventListener('visibilitychange', vis) }
  }, [])
  return a
}

export async function sha256(s: string): Promise<string> {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s.trim().toLowerCase()))
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
}

/** L'account collegato può modificare gli annunci? (confronto sull'impronta dell'email, l'email non è nel codice) */
export function useAdminAnnunci(): boolean {
  const a = useAnnunci()
  const [ok, setOk] = useState(false)
  useEffect(() => {
    const email = getAccount()?.email
    if (!email) { setOk(false); return }
    void sha256(email).then((h) => setOk(h === ADMIN_BASE || a.admin.includes(h)))
  }, [a])
  return ok
}
