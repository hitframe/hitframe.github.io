import { useEffect, useState } from 'react'
import { BROWSER, apriNelBrowser, browserScelto, salvaBrowser, sceltaBrowserUtile, type Browser } from '../lib/browser'
import { Sheet } from './ui'
import { t } from '../i18n/i18n'

/** Alla prima apertura di un link esterno chiede in quale browser aprirlo, e lo ricorda. */
export default function SceltaBrowser() {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    const f = (e: Event) => setUrl((e as CustomEvent<string>).detail)
    window.addEventListener('hf-scegli-browser', f)
    return () => window.removeEventListener('hf-scegli-browser', f)
  }, [])
  if (!url) return null
  const scegli = (b: Browser) => { salvaBrowser(b); setUrl(null); apriNelBrowser(url, b) }
  return (
    <Sheet title={t('Apri i link in…')} onClose={() => setUrl(null)}>
      <div className="form">
        <p className="prose" style={{ margin: 0 }}>{t('Scegli il browser per i siti esterni (MA.RE., mappe, Instagram…). Lo ricordo: puoi cambiarlo in Impostazioni.')}</p>
        <div className="list">
          {BROWSER.map((b) => (
            <button key={b.id} className="item" onClick={() => scegli(b.id)}><span className="title">{b.nome}</span></button>
          ))}
        </div>
        <p className="prose" style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>{t('Il browser scelto deve essere installato sull’iPhone.')}</p>
      </div>
    </Sheet>
  )
}

/** Riga in Impostazioni: solo su iPhone con l'app installata. */
export function ImpostazioneBrowser() {
  const [b, setB] = useState<Browser | ''>(() => browserScelto() ?? '')
  if (!sceltaBrowserUtile()) return null
  return (
    <section className="card form">
      <div className="card-title" style={{ marginBottom: 0 }}>{t('Link esterni')}</div>
      <div className="field">
        <label htmlFor="imp-browser">{t('Apri i siti (MA.RE., mappe…) in')}</label>
        <select id="imp-browser" className="input" value={b} onChange={(e) => { const v = e.target.value as Browser; setB(v); salvaBrowser(v) }}>
          {!b && <option value="">{t('Chiedimelo la prima volta')}</option>}
          {BROWSER.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
        </select>
      </div>
    </section>
  )
}
