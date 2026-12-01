import { Megaphone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAdminAnnunci } from '../annunci/annunci'

/** In Impostazioni, solo per l'amministratore: gestione di partner e pubblicità. */
export function VoceAnnunci() {
  if (!useAdminAnnunci()) return null
  return (
    <section className="card form" style={{ gap: 8 }}>
      <div className="card-title" style={{ marginBottom: 0 }}><span><Megaphone size={18} style={{ verticalAlign: -3 }} /> Partner e pubblicità</span></div>
      <p className="prose" style={{ margin: 0, fontSize: 14 }}>Solo tu vedi questa voce. Cambia partner e pubblicità: arrivano a tutti senza una nuova versione dell’app.</p>
      <Link to="/annunci" className="btn" style={{ alignSelf: 'flex-start' }}>Gestisci</Link>
    </section>
  )
}
