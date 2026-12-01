/**
 * Invia un feedback: prepara un'email per lo sviluppatore con il testo e, se vuoi, le informazioni tecniche
 * (versione, dispositivo). Parte dalla tua app di posta: nessun server in mezzo.
 */
import { Copy, Mail } from 'lucide-react'
import { useState } from 'react'
import { PageHeader, Segmented, useToast } from '../components/ui'
import { CONTATTO } from '../licenza/licenza'
import { VERSIONE } from '../lib/versione'
import { t } from '../i18n/i18n'

type Tipo = 'problema' | 'idea' | 'altro'
const OGGETTO: Record<Tipo, string> = { problema: 'Problema', idea: 'Idea', altro: 'Feedback' }

export function infoTecniche(): string {
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches
  return [
    `Hitframe ${VERSIONE}`,
    `Schermo ${window.screen.width}×${window.screen.height}${standalone ? ' · app installata' : ' · browser'}`,
    navigator.userAgent,
  ].join('\n')
}

export function linkEmail(oggetto: string, corpo: string) {
  return `mailto:${CONTATTO}?subject=${encodeURIComponent(oggetto)}&body=${encodeURIComponent(corpo)}`
}

export default function Feedback() {
  const toast = useToast()
  const [tipo, setTipo] = useState<Tipo>('problema')
  const [testo, setTesto] = useState('')
  const [tecniche, setTecniche] = useState(true)
  const corpo = `${testo.trim()}${tecniche ? `\n\n— — —\n${infoTecniche()}` : ''}`
  const oggetto = `Hitframe · ${OGGETTO[tipo]}`

  return (
    <div className="page">
      <PageHeader title={t('Invia un feedback')} sub={t('Un problema, un’idea, qualcosa che non è chiaro: arriva direttamente a chi sviluppa Hitframe.')} />
      <section className="card form">
        <Segmented label={t('Tipo di feedback')} value={tipo} onChange={setTipo}
          options={[{ value: 'problema', label: 'Problema' }, { value: 'idea', label: 'Idea' }, { value: 'altro', label: 'Altro' }]} />
        <div className="field">
          <label htmlFor="fb-testo">{tipo === 'problema' ? t('Cosa è successo? In quale schermata?') : tipo === 'idea' ? t('Cosa ti piacerebbe avere?') : t('Scrivi qui')}</label>
          <textarea id="fb-testo" className="input" rows={7} value={testo} onChange={(e) => setTesto(e.target.value)}
            placeholder={tipo === 'problema' ? t('Es. In Risultati, caricando il Verify della gara di domenica, l’app…') : ''} />
        </div>
        <label className="check"><input type="checkbox" checked={tecniche} onChange={(e) => setTecniche(e.target.checked)} />{' '}{t('Aggiungi versione dell’app e modello del telefono')}</label>
        <p className="prose" style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>{t('Si apre la tua app di posta con il messaggio pronto: lo invii da lì. Se è un problema, aggiungi pure uno screenshot all’email.')}</p>
        <div className="row">
          <a className={`btn primary${testo.trim() ? '' : ' disabilitato'}`} aria-disabled={!testo.trim()}
            href={testo.trim() ? linkEmail(oggetto, corpo) : undefined}><Mail size={18} />{' '}{t('Invia con l’email')}</a>
          <button className="btn" disabled={!testo.trim()} onClick={async () => {
            try { await navigator.clipboard.writeText(`${oggetto}\n\n${corpo}`); toast(`Copiato: invialo a ${CONTATTO}`) } catch { toast(t('Non riesco a copiare')) }
          }}><Copy size={18} />{' '}{t('Copia')}</button>
        </div>
        <p className="prose" style={{ margin: 0, fontSize: 12, color: 'var(--faint)' }}>{t('Indirizzo: {CONTATTO}', { CONTATTO })}</p>
      </section>
    </div>
  )
}
