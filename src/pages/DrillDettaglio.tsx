import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ChevronLeft, ChevronRight, Clapperboard, Pencil, Play, Plus, Share2, Star, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import DrillForm from '../components/DrillForm'
import DrillIstruzioni from '../components/DrillIstruzioni'
import DrillSimulazione from '../components/DrillSimulazione'
import DrillEsporta from '../components/DrillEsporta'
import SerieDrill from '../components/SerieDrill'
import { usePreferiti } from '../lib/preferiti'
import { ISTRUZIONI } from '../allenamento/schemi'
import ProvaForm from '../components/ProvaForm'
import { Empty, useToast } from '../components/ui'
import { CLASSE_A_OBIETTIVO, obiettivoPer, type ClasseObiettivo } from '../allenamento/drills'
import { fmt2, statistiche, trovaDrill } from '../allenamento/servizi'
import { db, normalizzaProfilo } from '../db/db'
import { quando } from '../lib/date'
import { t } from '../i18n/i18n'
import { preparaVideoDrill } from '../video/drillRun'

const CLASSI_OB: ClasseObiettivo[] = ['C', 'B', 'A', 'M', 'GM']

/** Grafico minimo: tempi delle ultime prove con la linea dell'obiettivo. */
function Andamento({ valori, obiettivo }: { valori: number[]; obiettivo: number | null }) {
  if (valori.length < 2) return null
  const W = 320, H = 90, P = 8
  const tutti = obiettivo ? [...valori, obiettivo] : valori
  const min = Math.min(...tutti) * 0.95, max = Math.max(...tutti) * 1.05
  const x = (i: number) => P + (i * (W - 2 * P)) / (valori.length - 1)
  // tempo minore (più veloce) = più in alto
  const y = (v: number) => P + ((v - min) / (max - min || 1)) * (H - 2 * P)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={t('Ultime {length} prove, da {v1} a {v2} secondi', { length: valori.length, v1: fmt2(valori[0]), v2: fmt2(valori[valori.length - 1]) })}>
      {obiettivo && <line x1={P} x2={W - P} y1={y(obiettivo)} y2={y(obiettivo)} stroke="var(--accent)" strokeDasharray="4 4" strokeWidth={1.5} />}
      <polyline fill="none" stroke="var(--text)" strokeWidth={2} points={valori.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
      {valori.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={3} fill="var(--text)" />)}
    </svg>
  )
}

export default function DrillDettaglio() {
  const { id = '' } = useParams()
  const toast = useToast()
  const personali = useLiveQuery(() => db.drillPersonali.toArray())
  const profilo = useLiveQuery(async () => normalizzaProfilo(await db.profilo.get('me')))
  const prove = useLiveQuery(() => db.prove.where('drillId').equals(id).reverse().sortBy('creato'), [id]) ?? []
  const [prova, setProva] = useState(false)
  const [sp] = useSearchParams()
  const eventoId = sp.get('evento') ? Number(sp.get('evento')) : null
  const { hash } = useLocation()
  useEffect(() => {
    if (hash !== '#serie') return
    const id = setTimeout(() => document.getElementById('serie')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400)
    return () => clearTimeout(id)
  }, [hash])
  const sessione = useLiveQuery(async () => (eventoId ? await db.eventi.get(eventoId) : undefined), [eventoId])
  const [modifica, setModifica] = useState(false)
  const [esporta, setEsporta] = useState(false)
  const { isPreferito, commuta } = usePreferiti()

  if (!personali || !profilo) return <div className="page" />
  const d = trovaDrill(id, personali)
  if (!d) {
    return (
      <div className="page">
        <Link to="/allenamento" className="btn ghost" style={{ alignSelf: 'flex-start' }}><ArrowLeft size={18} />{' '}{t('Allenamento')}</Link>
        <div className="card">{t('Drill non trovato.')}</div>
      </div>
    )
  }
  const st = statistiche(prove)
  const ob = obiettivoPer(d, profilo.classe)
  const miaClasse = CLASSE_A_OBIETTIVO[profilo.classe]
  const personale = d.personale ? personali.find((p) => `p-${p.id}` === d.id) : undefined

  return (
    <div className="page">
      <Link to="/allenamento" className="btn ghost" style={{ alignSelf: 'flex-start', marginLeft: -8 }}><ArrowLeft size={18} />{' '}{t('Allenamento')}</Link>
      {sessione && (() => {
        const lista = sessione.drill ?? []
        const i = lista.indexOf(d.id)
        const prec = i > 0 ? lista[i - 1] : null
        const succ = i >= 0 && i < lista.length - 1 ? lista[i + 1] : null
        const fatte = prove.filter((p) => p.eventoId === sessione.id).length
        return (
          <div className="sessione-banner">
            <span style={{ flex: 1, minWidth: 160 }}>{t('Sessione')}{' '}<b>{sessione.titolo}</b>{i >= 0 ? t(' · drill {v0} di {length}', { v0: i + 1, length: lista.length }) : ''}{fatte ? ` · ${fatte} ${fatte === 1 ? t('prova registrata') : t('prove registrate')} qui` : ''}
            </span>
            {prec && <Link className="btn ghost" style={{ minHeight: 34 }} to={`/allenamento/${prec}?evento=${sessione.id}`}><ChevronLeft size={16} />{' '}{t('Prec.')}</Link>}
            {succ && <Link className="btn ghost" style={{ minHeight: 34 }} to={`/allenamento/${succ}?evento=${sessione.id}`}>{t('Succ.')}{' '}<ChevronRight size={16} /></Link>}
          </div>
        )
      })()}
      <header className="page-header">
        <div>
          <h1>{d.nome}</h1>
          <div className="sub">{t(d.categoria)} · {d.modalita === 'fuoco' ? t('a fuoco') : t('in bianco')}{d.personale ? t(' · personale') : ''}</div>
        </div>
        <div className="row">
          <button className="btn icon ghost" aria-label={isPreferito(d.id) ? t('Togli dai preferiti') : t('Aggiungi ai preferiti')} aria-pressed={isPreferito(d.id)} onClick={() => commuta(d.id)}>
            <Star size={20} color={isPreferito(d.id) ? 'var(--accent)' : undefined} fill={isPreferito(d.id) ? 'var(--accent)' : 'none'} />
          </button>
          <button className="btn" onClick={() => setEsporta(true)}><Share2 size={16} />{' '}{t('Esporta')}</button>
          {personale && <button className="btn" onClick={() => setModifica(true)}><Pencil size={16} />{' '}{t('Modifica')}</button>}
        </div>
      </header>

      <div className="row">
        <Link to={`/timer?drill=${d.id}`} className="btn primary"><Play size={18} />{' '}{t('Avvia con il timer')}</Link>
        <button className="btn" onClick={() => setProva(true)}><Plus size={18} />{' '}{t('Registra a mano')}</button>
        {d.modalita === 'fuoco' && (
          <a className="btn" href="split/index.html?hf=1" onClick={() => preparaVideoDrill(d.id, eventoId)} title={t('Analizza il video di questo drill con GDA Split: la run si collega da sola')}>
            <Clapperboard size={18} />{' '}{t('Dal video')}
          </a>
        )}
      </div>

      <section className="card">
        {d.descrizione && <p style={{ margin: '0 0 12px' }}>{d.descrizione}</p>}
        <dl className="dettagli">
          <dt>{t('Distanza')}</dt><dd>{d.distanza || '—'}</dd>
          <dt>{t('Bersagli')}</dt><dd>{d.bersagli || '—'}</dd>
          <dt>{d.modalita === 'bianco' ? t('Azioni') : t('Colpi')}</dt><dd>{d.colpi}</dd>
          <dt>{t('Partenza')}</dt><dd>{d.partenza || '—'}</dd>
        </dl>
      </section>

      <DrillIstruzioni d={d} personale={personale} />
      {d.modalita === 'fuoco' && <DrillSimulazione schema={personale ? personale.schema : ISTRUZIONI[d.id]?.schema} colpi={d.colpi} drillId={d.id} />}

      {!d.personale && (
        <section className="card">
          <div className="card-title">{t('Obiettivi per classe')}</div>
          <div className="obiettivi">
            {CLASSI_OB.map((c) => (
              <div key={c} className={`ob${c === miaClasse ? ' mio' : ''}`}>
                <div className="c">{c}</div>
                <div className="v">{fmt2(d.obiettivi[c])}</div>
              </div>
            ))}
          </div>
          <p className="prose" style={{ fontSize: 12, margin: '10px 0 0' }}>{t('Tempi indicativi su esecuzione pulita, in secondi. Evidenziata la tua classe ({classe}).', { classe: profilo.classe })}</p>
        </section>
      )}

      {d.modalita === 'fuoco' && <SerieDrill drillId={d.id} />}

      <section className="card">
        <div className="card-title">{t('I tuoi risultati')}</div>
        <div className="stats">
          <div className="stat"><div className="v">{st.n}</div><div className="l">{t('Prove')}</div></div>
          <div className="stat"><div className="v" style={{ color: st.migliore !== null && st.migliore <= ob ? 'var(--accent)' : undefined }}>{fmt2(st.migliore)}</div><div className="l">{t('Record (s)')}</div></div>
          <div className="stat"><div className="v">{fmt2(st.media)}</div><div className="l">{t('Media ultime 10')}</div></div>
        </div>
        <div style={{ marginTop: 12 }}>
          <Andamento valori={st.ultime} obiettivo={ob || null} />
        </div>
      </section>

      <section className="card">
        <div className="card-title">{t('Prove')}</div>
        {prove.length ? (
          <div className="list">
            {prove.map((p) => (
              <div key={p.id} className="item" style={{ cursor: 'default' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="title">{fmt2(p.tempo)} s{p.hf !== null ? ` · HF ${fmt2(p.hf)}` : ''}</div>
                  <div className="meta">
                    {quando(p.data)}
                    {p.modalita === 'fuoco' ? ` · A${p.zone.A} C${p.zone.C} D${p.zone.D}${p.zone.M ? ` M${p.zone.M}` : ''}${p.zone.NS ? ` NS${p.zone.NS}` : ''}` : ''}
                    {p.colpi.length > 1 ? ` · primo ${fmt2(p.colpi[0])}` : ''}
                    {p.note ? ` · ${p.note}` : ''}
                  </div>
                </div>
                <button className="btn icon ghost" aria-label={t('Elimina prova')} onClick={async () => { await db.prove.delete(p.id!); toast(t('Prova eliminata')) }}><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
        ) : (
          <Empty text={t('Nessuna prova su questo drill.')} />
        )}
      </section>

      {prova && <ProvaForm drillId={d.id} eventoId={eventoId} onClose={() => setProva(false)} />}
      {modifica && personale && <DrillForm drill={personale} onClose={() => setModifica(false)} />}
      {esporta && <DrillEsporta d={d} personale={personale} onClose={() => setEsporta(false)} />}
    </div>
  )
}
