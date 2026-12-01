/**
 * Spazi per partner e pubblicità. Il contenuto arriva da annunci.json (vedi src/annunci/annunci.ts):
 * si cambia dall'app, senza una nuova versione.
 */
import { POSIZIONE_BASE, posizioneDi, useAnnunci, type Annuncio, type Posizione, type PostoAnnuncio } from '../annunci/annunci'
import { t } from '../i18n/i18n'

export type PostoPartner = PostoAnnuncio

export function SchedaAnnuncio({ p }: { p: Annuncio }) {
  const pubblicita = p.tipo === 'pubblicita'
  const corpo = pubblicita ? (
    <>
      <div className="annuncio-et">{t(p.etichetta || 'Pubblicità')}</div>
      {p.logo ? <img src={p.logo} alt={p.nome} className={`annuncio-logo${p.sfondoLogo === 'tondo' ? ' tondo' : ''}`} /> : <div className="partner-msg">{p.nome}</div>}
      {p.messaggio && <div className="partner-sub">{p.messaggio}</div>}
    </>
  ) : (
    <>
      {p.logo ? <img src={p.logo} alt={p.nome} className={`partner-logo${p.sfondoLogo === 'tondo' ? ' tondo' : ''}`} /> : null}
      <div className="partner-testo">
        <div className="partner-et">{t(p.etichetta || 'Partner di Hitframe')}</div>
        <div className="partner-msg">{p.nome}</div>
        {p.messaggio && <div className="partner-sub">{p.messaggio}</div>}
      </div>
    </>
  )
  const cls = pubblicita ? 'annuncio' : 'partner'
  return p.link
    ? <a className={cls} href={p.link} target="_blank" rel="noopener sponsored">{corpo}</a>
    : <div className={cls}>{corpo}</div>
}

export default function SpazioPartner({ posto, zona }: { posto: PostoPartner; zona?: Posizione }) {
  const { spazi } = useAnnunci()
  const z = zona ?? POSIZIONE_BASE[posto]
  // nell'ordine scelto dall'amministratore
  const qui = spazi.filter((x) => x.attivo && x.posti.includes(posto) && posizioneDi(x, posto) === z)
  if (!qui.length) return null
  return <div className="spazio-annunci">{qui.map((p) => <SchedaAnnuncio key={p.id} p={p} />)}</div>
}
