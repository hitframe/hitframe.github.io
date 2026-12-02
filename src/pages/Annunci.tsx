/**
 * Gestione di partner e pubblicità, solo per l'amministratore.
 * Pubblica annunci.json (e i loghi) nel repository del sito tramite l'API di GitHub, con una chiave
 * personale che resta su questo dispositivo. Il sito si ripubblica da solo in 1–2 minuti e gli utenti
 * vedono le modifiche alla successiva apertura dell'app. Nessuna nuova versione dell'app.
 */
import { ArrowDown, ArrowUp, ExternalLink, ImagePlus, Plus, Trash2, UploadCloud } from 'lucide-react'
import { useEffect, useState } from 'react'
import { aggiornaAnnunci, BASE_REMOTA, imposta, POSIZIONI, posizioneDi, POSTI, REPO_ANNUNCI, useAdminAnnunci, useAnnunci, type Annunci, type Annuncio } from '../annunci/annunci'
import { SchedaAnnuncio } from '../components/Partner'
import { PageHeader, Segmented, useToast } from '../components/ui'
import { t as tr } from '../i18n/i18n'

const REPO = REPO_ANNUNCI
const K_TOKEN = 'hf-gh-token' // solo su questo dispositivo, mai sincronizzato

type Bozza = Annuncio & { nuovoLogo?: string } // dataURL di un logo appena scelto

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)))

async function gh(token: string, path: string, init?: RequestInit) {
  return fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(init?.headers ?? {}) },
  })
}

async function scriviFile(token: string, path: string, base64: string, messaggio: string) {
  const prima = await gh(token, `${path}?ref=main`)
  const sha = prima.ok ? ((await prima.json()) as { sha: string }).sha : undefined
  const r = await gh(token, path, { method: 'PUT', body: JSON.stringify({ message: messaggio, content: base64, branch: 'main', ...(sha ? { sha } : {}) }) })
  if (!r.ok) {
    const t = await r.text()
    throw new Error(r.status === 401 ? tr('Chiave GitHub non valida o scaduta.') : r.status === 404 ? tr('Il repository {REPO} non esiste o la chiave non lo vede.', { REPO }) : r.status === 403 ? tr('La chiave GitHub non ha il permesso di scrivere nel repository.') : tr('GitHub {status}: {v1}', { status: r.status, v1: t.slice(0, 160) }))
  }
}

/** Ridimensiona il logo mantenendo la trasparenza (PNG). */
async function preparaLogo(f: File, larghezza: number): Promise<string> {
  const url = URL.createObjectURL(f)
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url })
    const k = Math.min(1, larghezza / img.naturalWidth)
    const c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/png')
  } finally { URL.revokeObjectURL(url) }
}

const nuovo = (tipo: Annuncio['tipo']): Bozza => ({
  id: `${tipo}-${Date.now().toString(36)}`, tipo, attivo: true, posti: ['oggi'],
  etichetta: tipo === 'partner' ? tr('Partner di Hitframe') : tr('Pubblicità'), nome: '', messaggio: '', link: '', sfondoLogo: tipo === 'partner' ? 'tondo' : 'nessuno',
})

export default function GestioneAnnunci() {
  const admin = useAdminAnnunci()
  const pubblicati = useAnnunci()
  const toast = useToast()
  const [bozza, setBozza] = useState<Bozza[]>(pubblicati.spazi)
  const [aperto, setAperto] = useState<string | null>(null)
  const [token, setToken] = useState(() => localStorage.getItem(K_TOKEN) ?? '')
  const [stato, setStato] = useState<string>('')
  const [occupato, setOccupato] = useState(false)
  const [modificato, setModificato] = useState(false)

  useEffect(() => { void aggiornaAnnunci(true) }, [])
  useEffect(() => { if (!modificato) setBozza(pubblicati.spazi) }, [pubblicati, modificato])

  if (!admin) {
    return (
      <div className="page">
        <PageHeader title={tr('Partner e pubblicità')} />
        <div className="card"><p className="prose" style={{ margin: 0 }}>{tr('Questa sezione è riservata all’amministratore di Hitframe.')}</p></div>
      </div>
    )
  }

  const cambia = (id: string, x: Partial<Bozza>) => { setModificato(true); setBozza((l) => l.map((a) => (a.id === id ? { ...a, ...x } : a))) }
  const sposta = (i: number, d: number) => { setModificato(true); setBozza((l) => { const n = [...l]; const j = i + d; if (j < 0 || j >= n.length) return l; [n[i], n[j]] = [n[j], n[i]]; return n }) }
  const elimina = (id: string) => { setModificato(true); setBozza((l) => l.filter((a) => a.id !== id)) }
  const aggiungi = (tipo: Annuncio['tipo']) => { const x = nuovo(tipo); setModificato(true); setBozza((l) => [...l, x]); setAperto(x.id) }

  async function pubblica() {
    if (!token.trim()) { toast(tr('Serve la chiave GitHub')); return }
    localStorage.setItem(K_TOKEN, token.trim())
    setOccupato(true)
    try {
      const spazi: Annuncio[] = []
      for (const a of bozza) {
        const { nuovoLogo, ...resto } = a
        if (nuovoLogo) {
          const nome = `${a.id}-${Date.now().toString(36)}.png`
          setStato(tr('Carico il logo di {v0}…', { v0: a.nome || a.id }))
          await scriviFile(token.trim(), `loghi/${nome}`, nuovoLogo.split(',')[1], tr('Logo {v0}', { v0: a.nome || a.id }))
          resto.logo = `${BASE_REMOTA}loghi/${nome}`
        }
        spazi.push(resto)
      }
      const dati: Annunci = { ...pubblicati, aggiornato: new Date().toISOString(), spazi }
      setStato(tr('Pubblico gli annunci…'))
      await scriviFile(token.trim(), 'annunci.json', b64(JSON.stringify(dati, null, 2) + '\n'), tr('Aggiornamento dall’app'))
      imposta(dati)
      setModificato(false)
      setStato(tr('Pubblicato. Gli utenti lo vedono entro qualche minuto, alla prossima apertura dell’app.'))
      toast(tr('Annunci pubblicati'))
    } catch (e) {
      setStato((e as Error).message)
    } finally { setOccupato(false) }
  }

  return (
    <div className="page">
      <PageHeader title={tr('Partner e pubblicità')} sub={tr('Le modifiche arrivano a tutti senza una nuova versione dell’app.')} />

      {bozza.map((a, i) => (
        <section key={a.id} className="card form" style={{ gap: 10, opacity: a.attivo ? 1 : 0.6 }}>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <button className="btn ghost" style={{ flex: 1, justifyContent: 'flex-start', minWidth: 0 }} onClick={() => setAperto(aperto === a.id ? null : a.id)}>
              <span className="badge">{a.tipo === 'partner' ? tr('Partner') : tr('Pubblicità')}</span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.nome || tr('Senza nome')}</span>
              {!a.attivo && <span className="meta">{tr('· spento')}</span>}
            </button>
            <button className="btn icon ghost" aria-label={tr('Su')} onClick={() => sposta(i, -1)} disabled={i === 0}><ArrowUp size={18} /></button>
            <button className="btn icon ghost" aria-label={tr('Giù')} onClick={() => sposta(i, 1)} disabled={i === bozza.length - 1}><ArrowDown size={18} /></button>
          </div>
          <SchedaAnnuncio p={{ ...a, logo: a.nuovoLogo ?? a.logo, link: undefined }} />
          {aperto === a.id && (
            <>
              <label className="check"><input type="checkbox" checked={a.attivo} onChange={(e) => cambia(a.id, { attivo: e.target.checked })} />{' '}{tr('Visibile')}</label>
              <Segmented label={tr('Tipo')} value={a.tipo} onChange={(v) => cambia(a.id, { tipo: v })} options={[{ value: 'partner', label: tr('Partner') }, { value: 'pubblicita', label: tr('Pubblicità') }]} />
              <div className="field">
                <span className="label">{tr('Dove compare')}</span>
                <div className="chips">
                  {POSTI.map((p) => (
                    <button key={p.id} type="button" className={`chip${a.posti.includes(p.id) ? ' on' : ''}`} aria-pressed={a.posti.includes(p.id)}
                      onClick={() => cambia(a.id, { posti: a.posti.includes(p.id) ? a.posti.filter((x) => x !== p.id) : [...a.posti, p.id] })}>{p.nome}</button>
                  ))}
                </div>
              </div>
              {POSTI.filter((p) => a.posti.includes(p.id) && POSIZIONI[p.id].length > 1).map((p) => (
                <div key={p.id} className="field">
                  <span className="label">{tr('Dove, in {nome}', { nome: p.nome })}</span>
                  <Segmented label={tr('Dove, in {nome}', { nome: p.nome })} value={posizioneDi(a, p.id)}
                    onChange={(v) => cambia(a.id, { posizioni: { ...a.posizioni, [p.id]: v } })}
                    options={POSIZIONI[p.id].map((x) => ({ value: x.id, label: x.nome }))} />
                </div>
              ))}
              <div className="field"><label htmlFor={`et-${a.id}`}>{tr('Etichetta')}</label><input id={`et-${a.id}`} className="input" value={a.etichetta} onChange={(e) => cambia(a.id, { etichetta: e.target.value })} /></div>
              <div className="field"><label htmlFor={`no-${a.id}`}>{tr('Nome')}</label><input id={`no-${a.id}`} className="input" value={a.nome} onChange={(e) => cambia(a.id, { nome: e.target.value })} /></div>
              <div className="field"><label htmlFor={`me-${a.id}`}>{tr('Riga sotto')}</label><input id={`me-${a.id}`} className="input" value={a.messaggio} onChange={(e) => cambia(a.id, { messaggio: e.target.value })} /></div>
              <div className="field"><label htmlFor={`li-${a.id}`}>{tr('Link (Instagram, sito…)')}</label><input id={`li-${a.id}`} className="input" type="url" inputMode="url" value={a.link ?? ''} onChange={(e) => cambia(a.id, { link: e.target.value })} /></div>
              <div className="field">
                <span className="label">{tr('Logo')}</span>
                <label className="btn" style={{ alignSelf: 'flex-start' }}>
                  <ImagePlus size={18} />{' '}{tr('Scegli immagine')}<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={async (e) => {
                    const f = e.target.files?.[0]; if (!f) return
                    cambia(a.id, { nuovoLogo: await preparaLogo(f, a.tipo === 'partner' ? 256 : 800) })
                  }} />
                </label>
                <span className="meta" style={{ fontSize: 12 }}>{tr('Meglio un PNG trasparente. Un logo bianco si legge bene sullo sfondo scuro dell’app.')}</span>
              </div>
              <Segmented label={tr('Sfondo del logo')} value={a.sfondoLogo} onChange={(v) => cambia(a.id, { sfondoLogo: v })} options={[{ value: 'nessuno', label: tr('Trasparente') }, { value: 'tondo', label: tr('Cerchio bianco') }]} />
              <button className="btn ghost danger" style={{ alignSelf: 'flex-start' }} onClick={() => elimina(a.id)}><Trash2 size={18} />{' '}{tr('Togli')}</button>
            </>
          )}
        </section>
      ))}

      <div className="row">
        <button className="btn" onClick={() => aggiungi('partner')}><Plus size={18} />{' '}{tr('Partner')}</button>
        <button className="btn" onClick={() => aggiungi('pubblicita')}><Plus size={18} />{' '}{tr('Pubblicità')}</button>
      </div>

      <section className="card form" style={{ gap: 10 }}>
        <div className="card-title" style={{ marginBottom: 0 }}>{tr('Pubblica')}</div>
        <div className="field">
          <label htmlFor="gh-token">{tr('Chiave GitHub')}</label>
          <input id="gh-token" className="input" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder={tr('github_pat_…')} />
          <span className="meta" style={{ fontSize: 12 }}>{tr('Resta solo su questo dispositivo. Si crea una volta su GitHub:')}{' '}<b>{tr('Fine-grained token')}</b>{tr(', repository')}{' '}<b>{REPO}</b>{tr(', permesso')}{' '}<b>{tr('Contents: Read and write')}</b>.{' '}
            <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">{tr('Crea la chiave')}{' '}<ExternalLink size={12} style={{ verticalAlign: -1 }} /></a>
          </span>
        </div>
        <button className="btn primary" onClick={pubblica} disabled={occupato || !modificato}>
          <UploadCloud size={18} /> {modificato ? tr('Pubblica le modifiche') : tr('Nessuna modifica da pubblicare')}
        </button>
        {stato && <p className="prose" style={{ margin: 0, fontSize: 13 }}>{stato}</p>}
        {modificato && <button className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={() => { setModificato(false); setBozza(pubblicati.spazi) }}>{tr('Annulla le modifiche')}</button>}
      </section>
    </div>
  )
}
