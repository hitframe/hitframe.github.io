import { impostaLingua, INGLESE_PRONTO, lingua, LINGUE, type Lingua, t } from '../i18n/i18n'

/** Scelta della lingua: in alto nella schermata di accesso (compatta) e in Impostazioni. */
export default function SceltaLingua({ compatta, forza }: { compatta?: boolean; forza?: boolean }) {
  if (!INGLESE_PRONTO && !forza) return null
  if (compatta) {
    return (
      <div className="scelta-lingua" role="group" aria-label={t('Lingua / Language')}>
        {LINGUE.map((l) => (
          <button key={l.id} type="button" className={`chip${lingua === l.id ? ' on' : ''}`} aria-pressed={lingua === l.id} onClick={() => impostaLingua(l.id)}>
            {l.bandiera} {l.nome}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className="field">
      <label htmlFor="imp-lingua">{t('Lingua · Language')}</label>
      <select id="imp-lingua" className="input" value={lingua} onChange={(e) => impostaLingua(e.target.value as Lingua)}>
        {LINGUE.map((l) => <option key={l.id} value={l.id}>{l.bandiera} {l.nome}</option>)}
      </select>
    </div>
  )
}
