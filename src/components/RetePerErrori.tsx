import { Component, type ReactNode } from 'react'
import { infoTecniche, linkEmail } from '../pages/Feedback'
import { t } from '../i18n/i18n'

/**
 * Se una schermata va in errore non resta tutto nero: si mostra un messaggio con "Ricarica".
 * Dopo un aggiornamento dell'app un pezzo vecchio può non esserci più: si ricarica da sola una volta.
 */
export default class RetePerErrori extends Component<{ children: ReactNode }, { errore: Error | null }> {
  state = { errore: null as Error | null }
  static getDerivedStateFromError(errore: Error) { return { errore } }
  componentDidCatch(e: Error) {
    if (/dynamically imported module|Importing a module script failed|Loading chunk|error loading dynamically/i.test(e.message) && !sessionStorage.getItem('hf-ricaricata')) {
      sessionStorage.setItem('hf-ricaricata', '1')
      location.reload()
    }
  }
  render() {
    if (!this.state.errore) return this.props.children
    return (
      <div className="page" style={{ padding: 24 }}>
        <div className="card form">
          <div className="card-title">{t('Qualcosa non è andato')}</div>
          <p className="prose" style={{ margin: 0 }}>{t('Questa schermata ha avuto un problema. I tuoi dati sono al sicuro.')}</p>
          <div className="row">
            <button className="btn primary" onClick={() => { location.hash = '#/'; location.reload() }}>{t('Ricarica l’app')}</button>
            <a className="btn" href={linkEmail(t('Hitframe · Errore'), t('Stavo facendo: \n\n— — —\nErrore: {message}\nSchermata: {hash}\n{v2}', { message: this.state.errore.message, hash: location.hash, v2: infoTecniche() }))}>{t('Segnala il problema')}</a>
          </div>
          <p className="prose" style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>{this.state.errore.message}</p>
        </div>
      </div>
    )
  }
}
