import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarRange, Plus, Sparkles, Star, Timer as TimerIcon, Trophy } from 'lucide-react'
import { usePreferiti } from '../lib/preferiti'
import { migraStageDesigner } from '../stage/migrazione'
import { useEffect } from 'react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import DrillForm from '../components/DrillForm'
import ProvaForm from '../components/ProvaForm'
import ProgrammaForm from '../components/ProgrammaForm'
import { PROGRAMMI, type Programma } from '../allenamento/programmi'
import { Empty, PageHeader, Segmented } from '../components/ui'
import { CATEGORIE_DRILL, drillPerFocus, obiettivoPer, type Drill } from '../allenamento/drills'
import { fmt2, statistiche, tuttiDrill } from '../allenamento/servizi'
import { focusAllenamento } from '../analisi/motore'
import { db, normalizzaProfilo } from '../db/db'
import type { Prova } from '../db/types'
import { capitalize, fmt, oggiKey, quando } from '../lib/date'
import { t } from '../i18n/i18n'

export default function Allenamento() {
  const [params, setParams] = useSearchParams()
  const vista = (params.get('vista') as 'drill' | 'storico') ?? 'drill'
  const [modo, setModo] = useState<'tutti' | 'fuoco' | 'bianco'>('tutti')
  const [cat, setCat] = useState<string>('')
  const [nuovoDrill, setNuovoDrill] = useState(false)
  const [nuovaProva, setNuovaProva] = useState(false)
  const [soloPreferiti, setSoloPreferiti] = useState(false)
  const [programma, setProgramma] = useState<Programma | null>(null)
  const { preferiti, isPreferito, commuta } = usePreferiti()
  useEffect(() => { void migraStageDesigner() }, [])

  const personali = useLiveQuery(() => db.drillPersonali.toArray()) ?? []
  const prove = useLiveQuery(() => db.prove.orderBy('creato').reverse().toArray()) ?? []
  const profilo = useLiveQuery(async () => normalizzaProfilo(await db.profilo.get('me')))
  const oggi = oggiKey()

  // Prossima gara con analisi: drill consigliati dalle priorità
  const consigliati = useLiveQuery(async () => {
    const gare = await db.eventi.where('data').aboveOrEqual(oggi).filter((e) => e.tipo === 'gara').sortBy('data')
    for (const g of gare) {
      const a = await db.analisi.where('eventoId').equals(g.id!).first()
      if (!a) continue
      const sez = a.lettura.sezioni[a.sezione] ?? a.lettura.sezioni[0]
      const focus = focusAllenamento(sez.stages).slice(0, 3)
      const ids = new Set<string>()
      const drills: Drill[] = []
      for (const f of focus) for (const d of drillPerFocus(f.id)) if (!ids.has(d.id)) { ids.add(d.id); drills.push(d) }
      return { gara: g.titolo, focus: focus.map((f) => f.titolo), drills: drills.slice(0, 6) }
    }
    return null
  }, [oggi])

  // Sessioni dei programmi in calendario: quante fatte su quante
  const statoProgrammi = useLiveQuery(async () => {
    const m: Record<string, { tot: number; fatte: number }> = {}
    for (const e of await db.eventi.filter((e) => !!e.programma).toArray()) {
      const x = (m[e.programma!] ??= { tot: 0, fatte: 0 })
      x.tot++
      if (e.completato) x.fatte++
    }
    return m
  }) ?? {}

  const elenco = useMemo(() => tuttiDrill(personali), [personali])
  const perDrill = useMemo(() => {
    const m = new Map<string, Prova[]>()
    for (const p of prove) {
      if (!m.has(p.drillId)) m.set(p.drillId, [])
      m.get(p.drillId)!.push(p)
    }
    return m
  }, [prove])

  const filtrati = elenco.filter((d) => (modo === 'tutti' || d.modalita === modo) && (!cat || d.categoria === cat) && (!soloPreferiti || preferiti.includes(d.id)))
  const nomeDrill = (id: string) => elenco.find((d) => d.id === id)?.nome ?? t('Drill eliminato')

  const storicoPerGiorno = useMemo(() => {
    const g: { data: string; prove: Prova[] }[] = []
    for (const p of prove) {
      const ultimo = g[g.length - 1]
      if (ultimo?.data === p.data) ultimo.prove.push(p)
      else g.push({ data: p.data, prove: [p] })
    }
    return g
  }, [prove])

  return (
    <div className="page">
      <PageHeader
        title={t('Allenamento')}
        sub={t('Drill, prove e progressi')}
        actions={
          <>
            <Link to="/timer" className="btn primary"><TimerIcon size={18} />{' '}{t('Timer')}</Link>
            <button className="btn" onClick={() => setNuovaProva(true)}><Plus size={18} />{' '}{t('Prova')}</button>
          </>
        }
      />

      <Segmented label={t('Vista')} value={vista} onChange={(v) => setParams(v === 'drill' ? {} : { vista: v }, { replace: true })}
        options={[{ value: 'drill', label: t('Drill') }, { value: 'storico', label: t('Storico ({length})', { length: prove.length }) }]} />

      {vista === 'drill' ? (
        <>
          {consigliati && consigliati.drills.length > 0 && (
            <section className="card">
              <div className="card-title"><span><Sparkles size={18} style={{ verticalAlign: -3 }} />{' '}{t('Per {gara}', { gara: consigliati.gara })}</span></div>
              <p className="prose" style={{ margin: '0 0 10px', fontSize: 13 }}>{t('Dalle priorità della gara: {v1}.', { v1: consigliati.focus.join(', ').toLowerCase() })}</p>
              <div className="drill-scroll">
                {consigliati.drills.map((d) => <DrillCard key={d.id} d={d} prove={perDrill.get(d.id) ?? []} obiettivo={profilo ? obiettivoPer(d, profilo.classe) : null} compatta />)}
              </div>
            </section>
          )}

          <section className="card">
            <div className="card-title"><span><CalendarRange size={18} style={{ verticalAlign: -3 }} />{' '}{t('Programmi')}</span></div>
            <div className="list">
              {PROGRAMMI.map((p) => {
                const st = statoProgrammi[p.id]
                return (
                  <button key={p.id} className="item" style={{ textAlign: 'left' }} onClick={() => setProgramma(p)}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="title">{p.nome}</div>
                      <div className="meta">{p.sottotitolo}{st ? t(' · in calendario, {fatte} di {tot} fatte', { fatte: st.fatte, tot: st.tot }) : ''}</div>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>

          <div className="row">
            <Segmented label={t('Modalità')} value={modo} onChange={setModo}
              options={[{ value: 'tutti', label: t('Tutti') }, { value: 'fuoco', label: t('A fuoco') }, { value: 'bianco', label: t('In bianco') }]} />
            <button className={`chip-giorno${soloPreferiti ? ' attivo' : ''}`} style={{ padding: '0 12px', minHeight: 40 }} aria-pressed={soloPreferiti} onClick={() => setSoloPreferiti(!soloPreferiti)}>
              <Star size={15} style={{ verticalAlign: -2, marginRight: 4 }} fill={soloPreferiti ? 'currentColor' : 'none'} />{t('Preferiti')}{preferiti.length ? ` (${preferiti.length})` : ''}
            </button>
            <select className="select" style={{ width: 'auto', flex: 1 }} aria-label={t('Categoria')} value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">{t('Tutte le categorie')}</option>
              {CATEGORIE_DRILL.map((c) => <option key={c} value={c}>{t(c)}</option>)}
            </select>
          </div>

          {soloPreferiti && filtrati.length === 0 && <div className="card"><Empty icon={<Star size={26} />} text={t('Nessun preferito: apri un drill e tocca la stella in alto.')} /></div>}
          <div className="drill-grid">
            {filtrati.map((d) => <DrillCard key={d.id} d={d} prove={perDrill.get(d.id) ?? []} obiettivo={profilo ? obiettivoPer(d, profilo.classe) : null} preferito={isPreferito(d.id)} onPreferito={() => commuta(d.id)} />)}
          </div>
          <button className="btn primary" style={{ alignSelf: 'flex-start' }} onClick={() => setNuovoDrill(true)}><Plus size={18} />{' '}{t('Crea drill o stage')}</button>
        </>
      ) : prove.length === 0 ? (
        <div className="card">
          <Empty text={t('Nessuna prova registrata. Usa il timer o registra a mano tempo e zone.')} action={<Link to="/timer" className="btn primary"><TimerIcon size={18} />{' '}{t('Apri il timer')}</Link>} />
        </div>
      ) : (
        storicoPerGiorno.map((g) => (
          <section key={g.data} className="form" style={{ gap: 8 }}>
            <div className="nav-section" style={{ padding: '4px 2px' }}>{capitalize(fmt(g.data, 'EEEE d MMMM'))} · {quando(g.data)}</div>
            <div className="list">
              {g.prove.map((p) => (
                <Link key={p.id} to={`/allenamento/${p.drillId}`} className="item">
                  <span className={`dot ${p.modalita}`} aria-hidden="true" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="title">{nomeDrill(p.drillId)}</div>
                    <div className="meta">
                      {p.modalita === 'fuoco'
                        ? `A${p.zone.A} C${p.zone.C} D${p.zone.D}${p.zone.M ? ` M${p.zone.M}` : ''}${p.zone.NS ? ` NS${p.zone.NS}` : ''}${p.note ? ` · ${p.note}` : ''}`
                        : p.note}
                    </div>
                  </div>
                  <div className="stage-stima">
                    <div className="v">{fmt2(p.tempo)} s</div>
                    {p.hf !== null && <div className="l">{t('HF {v1}', { v1: fmt2(p.hf) })}</div>}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))
      )}

      {nuovoDrill && <DrillForm onClose={() => setNuovoDrill(false)} />}
      {nuovaProva && <ProvaForm onClose={() => setNuovaProva(false)} />}
      {programma && <ProgrammaForm programma={programma} onClose={() => setProgramma(null)} />}
    </div>
  )
}

function DrillCard({ d, prove, obiettivo, compatta, preferito, onPreferito }: { d: Drill; prove: Prova[]; obiettivo: number | null; compatta?: boolean; preferito?: boolean; onPreferito?: () => void }) {
  const st = statistiche(prove)
  const raggiunto = st.migliore !== null && obiettivo !== null && st.migliore <= obiettivo
  return (
    <Link to={`/allenamento/${d.id}`} className={`drill-card${compatta ? ' compatta' : ''}`}>
      <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
        <span className={`dot ${d.modalita}`} aria-hidden="true" />
        <span className="meta" style={{ flex: 1 }}>{t(d.categoria)}{d.personale ? t(' · personale') : ''}</span>
        {raggiunto && <Trophy size={16} color="var(--accent)" aria-label={t('Obiettivo raggiunto')} />}
        {onPreferito && (
          <button className="btn icon ghost" style={{ minHeight: 28, width: 28, height: 28, margin: '-6px -6px -6px 0' }} aria-label={preferito ? t('Togli dai preferiti') : t('Aggiungi ai preferiti')} aria-pressed={preferito}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onPreferito() }}>
            <Star size={16} color={preferito ? 'var(--accent)' : 'var(--faint)'} fill={preferito ? 'var(--accent)' : 'none'} />
          </button>
        )}
      </div>
      <div className="t">{d.nome}</div>
      {!compatta && <div className="s">{d.distanza} · {d.colpi} {d.modalita === 'bianco' ? t('azioni') : t('colpi')}</div>}
      <div className="row" style={{ marginTop: 'auto', gap: 8 }}>
        {obiettivo ? <span className="badge">{t('Obiettivo {v1} s', { v1: fmt2(obiettivo) })}</span> : null}
        {st.migliore !== null && <span className="badge" style={{ color: 'var(--accent)' }}>{t('Record {v1}', { v1: fmt2(st.migliore) })}</span>}
      </div>
    </Link>
  )
}
