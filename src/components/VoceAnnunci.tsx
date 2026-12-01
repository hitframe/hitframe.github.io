import { Megaphone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAdminAnnunci } from '../annunci/annunci'
import { t } from '../i18n/i18n'

/** In Impostazioni, solo per l'amministratore: gestione di partner e pubblicità. */
export function VoceAnnunci() {
  if (!useAdminAnnunci()) return null
  return (
    <section className="card form" style={{ gap: 8 }}>
      <div className="card-title" style={{ marginBottom: 0 }}><span><Megaphone size={18} style={{ verticalAlign: -3 }} />{' '}{t('Partner e pubblicità')}</span></div>
      <p className="prose" style={{ margin: 0, fontSize: 14 }}>{t('Solo tu vedi questa voce. Cambia partner e pubblicità: arrivano a tutti senza una nuova versione dell’app.')}</p>
      <Link to="/annunci" className="btn" style={{ alignSelf: 'flex-start' }}>{t('Gestisci')}</Link>
    </section>
  )
}
