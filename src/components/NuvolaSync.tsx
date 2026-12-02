import { Cloud, CloudAlert, CloudOff, LogIn, RefreshCw } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { LOCALE } from '../lib/date'
import { rinnovaAccesso, sincronizzaOra, useStatoSync, type StatoSync } from '../sync/stato'
import { getAccount } from '../google/auth'
import { t } from '../i18n/i18n'

export function descriviStato(s: StatoSync): string {
  const quando = s.ultima ? formatDistanceToNow(new Date(s.ultima), { locale: LOCALE, addSuffix: true }) : null
  switch (s.fase) {
    case 'in-corso': return 'Sincronizzo…'
    case 'in-attesa': return t('Modifiche in invio tra pochi secondi')
    case 'offline': return t('Senza rete: le modifiche partono quando torna')
    case 'accesso': return t('Tocca per riaccedere a Google e sincronizzare')
    case 'errore': return t('Sincronizzazione non riuscita: {messaggio}', { messaggio: s.messaggio })
    case 'ok': return quando ? t('Tutto sincronizzato ({quando})', { quando }) : t('Tutto sincronizzato')
    default: return t('Sincronizzazione spenta')
  }
}

/** La nuvoletta nella barra in alto. */
export default function NuvolaSync({ conTesto = false }: { conTesto?: boolean }) {
  const s = useStatoSync()
  if (!getAccount()) return null
  const titolo = descriviStato(s)
  const Icona = s.fase === 'in-corso' ? RefreshCw
    : s.fase === 'offline' ? CloudOff
    : s.fase === 'accesso' ? LogIn
    : s.fase === 'errore' ? CloudAlert
    : Cloud
  const colore = s.fase === 'errore' || s.fase === 'accesso' ? 'var(--accent-strong)' : s.fase === 'ok' ? 'var(--ok)' : 'var(--muted)'
  return (
    <button
      className={conTesto ? 'nav-link nuvola nuvola-testo' : 'btn icon ghost topbar-btn nuvola'}
      aria-label={titolo}
      title={titolo}
      onClick={() => (s.fase === 'accesso' ? rinnovaAccesso(true) : void sincronizzaOra())}
      style={{ color: colore }}
    >
      <Icona size={21} className={s.fase === 'in-corso' ? 'spin' : ''} />
      {s.fase === 'in-attesa' && <span className="nuvola-punto" />}
      {conTesto && <span className="nuvola-etichetta">{s.fase === 'ok' ? t('Sincronizzato') : s.fase === 'in-corso' ? t('Sincronizzo…') : s.fase === 'offline' ? t('Senza rete') : s.fase === 'accesso' ? t('Riaccedi') : s.fase === 'errore' ? t('Errore sync') : t('In invio')}</span>}
    </button>
  )
}
