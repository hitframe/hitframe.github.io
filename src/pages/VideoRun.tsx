/** Una run di GDA Split in Hitframe: la colleghi all'allenamento, a un drill o allo stage di una gara, e i tempi entrano nelle tue abilità. */
import { inGara, ordineNoto, sullaLocandina } from '../analisi/ordine'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, ArrowLeft, Check, ChevronRight, Clapperboard, Link2, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageHeader, Segmented, useToast } from '../components/ui'
import ConfrontoStage from '../components/ConfrontoStage'
import { CreaDrillDaRun, SceltaDrillRun } from '../components/DrillPerRun'
import { applicaSchema, dimenticaContesto, leggiContesto, preparaVideoDrill, suggerisciDrill } from '../video/drillRun'
import { db } from '../db/db'
import type { BersaglioColpo, Corsa, TipoBersaglioColpo, TipoIntervallo } from '../db/types'
import { trovaDrill, tuttiDrill, majorDiDefault, hitFactor, puntiZone } from '../allenamento/servizi'
import { fmt } from '../lib/date'
import { CHIAVE_ARRIVO, daRunSplit, metriDa, NOMI_TIPO, provaDaCorsa, sintesiCorsa, valida } from '../video/corse'
import { t as tr, SEP } from '../i18n/i18n'

const f2 = (n: number | null | undefined) => (n == null ? '—' : n.toFixed(2).replace('.', SEP))
const TIPI_SCELTA: TipoIntervallo[] = ['split', 'transizione', 'ricarica', 'movimento', 'ricaricaMov', 'lungo']

function leggiArrivo(): Omit<Corsa, 'id'> | null {
  try {
    const raw = localStorage.getItem(CHIAVE_ARRIVO)
    if (!raw) return null
    const r = JSON.parse(raw) as unknown
    if (!valida(r)) return null
    const c = daRunSplit(r)
    // drill scelto prima di girare (pagina del drill → «Analizza un video»): la run si collega da sola
    const ctx = leggiContesto()
    return ctx ? { ...c, contesto: 'allenamento', drillId: ctx.drillId, eventoId: ctx.eventoId ?? c.eventoId } : c
  } catch {
    return null
  }
}

/** Pagina con chiave sull'id: una run nuova o un'altra run ripartono da zero. */
const FONTE_DATA: Record<NonNullable<Corsa['dataFonte']>, string> = {
  video: tr('Presa dai dati del video.'),
  file: tr('Presa dalla data del file: controlla che sia giusta.'),
  manuale: tr('Scelta da te.'),
  evento: tr('Presa dalla sessione o gara collegata.'),
  oggi: tr('Data da verificare: scegli il giorno in cui hai girato il video.'),
}
const dataSicura = (c: Pick<Corsa, 'dataFonte'>) => c.dataFonte === 'video' || c.dataFonte === 'manuale' || c.dataFonte === 'evento'

export default function VideoRunPagina() {
  const { id } = useParams()
  return <VideoRun key={id ?? 'nuova'} id={id} />
}

function VideoRun({ id }: { id?: string }) {
  const nuova = !id
  const navigate = useNavigate()
  const toast = useToast()
  const salvata = useLiveQuery(async () => (id ? (await db.corse.get(Number(id))) ?? null : null), [id])
  const [c, setC] = useState<Omit<Corsa, 'id'> | null>(() => (nuova ? leggiArrivo() : null))
  const [comeProva, setComeProva] = useState(true)
  const [sceltaAperta, setSceltaAperta] = useState(false)
  const [creaAperta, setCreaAperta] = useState(false)
  const [zone, setZone] = useState({ A: '', C: '', D: '', M: '', NS: '' })
  useEffect(() => { if (!nuova && salvata && !c) setC(salvata) }, [nuova, salvata, c])

  const personali = useLiveQuery(() => db.drillPersonali.toArray()) ?? []
  const profilo = useLiveQuery(() => db.profilo.get('me'))
  const eventi = useLiveQuery(async () => {
    if (!c) return []
    const d0 = new Date(Date.parse(c.data) - 180 * 86_400_000).toISOString().slice(0, 10)
    const d1 = new Date(Date.parse(c.data) + 2 * 86_400_000).toISOString().slice(0, 10)
    return (await db.eventi.where('data').between(d0, d1, true, true).toArray()).sort((a, b) => b.data.localeCompare(a.data))
  }, [c?.data]) ?? []
  const evento = eventi.find((e) => e.id === c?.eventoId)
  const risultato = useLiveQuery(async () => (c?.eventoId ? (await db.risultati.where('eventoId').equals(c.eventoId).first()) ?? null : null), [c?.eventoId])
  const analisi = useLiveQuery(async () => (c?.eventoId ? (await db.analisi.where('eventoId').equals(c.eventoId).first()) ?? null : null), [c?.eventoId])

  // run nuova girata il giorno di una gara: la collego da solo a quella gara
  useEffect(() => {
    if (!nuova || !c || c.eventoId || c.drillId || !eventi.length) return
    const g = eventi.find((e) => e.tipo === 'gara' && (e.gara?.giornoGara === c.data || e.data === c.data || (e.dataFine && e.data <= c.data && c.data <= e.dataFine)))
    if (g?.id) setC((o) => (o ? { ...o, contesto: 'gara', eventoId: g.id! } : o))
  }, [eventi.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const drill = c?.drillId ? trovaDrill(c.drillId, personali) : undefined
  const drillFuoco = useMemo(() => tuttiDrill(personali).filter((d) => d.modalita === 'fuoco'), [personali])
  const idSessione = useMemo(() => evento?.drill ?? [], [evento?.drill])
  const suggeriti = useMemo(() => (c && !c.drillId ? suggerisciDrill(c, drillFuoco, idSessione) : []), [c, drillFuoco, idSessione])
  // drill arrivato già scelto (dalla pagina del drill): applico il suo schema appena il drill è noto
  const schemaFatto = useRef(false)
  useEffect(() => {
    if (!nuova || schemaFatto.current || !c?.drillId || !drill) return
    schemaFatto.current = true
    const tipi = applicaSchema(c, drill)
    setC((o) => o && { ...o, tipi: tipi ?? o.tipi, partenzaStandard: /fondina|holster/i.test(drill.partenza ?? '') && /resa|surrender|hands up/i.test(drill.partenza ?? ''), distanzaTipica: o.distanzaTipica ?? metriDa(drill.distanza) })
  }, [nuova, c?.drillId, drill]) // eslint-disable-line react-hooks/exhaustive-deps
  // le run usano il numero dello stage IN GARA (quello del cartello e dei risultati), che può non seguire la locandina
  const ordine = ordineNoto(analisi, risultato)
  const numeriStage = risultato ? Object.keys(risultato.valoreStage).map(Number).sort((a, b) => a - b)
    : analisi ? (analisi.lettura.sezioni[analisi.sezione]?.stages.map((s) => inGara(ordine, s.numero)) ?? []).sort((a, b) => a - b) : []
  const mioStage = risultato && c?.stage ? risultato.concorrenti.find((x) => x.num === risultato.mioNum)?.stages[c.stage] : undefined

  if (!c) {
    return (
      <div className="page">
        <PageHeader title={tr('Run')} />
        <div className="card">
          {nuova ? <p>{tr('Non ci sono dati in arrivo da GDA Split. Analizza un video e tocca “Salva in Hitframe”.')}</p> : <p>{tr('Carico…')}</p>}
          <Link to="/video" className="btn">{tr('Torna a Video')}</Link>
        </div>
      </div>
    )
  }

  const set = <K extends keyof Corsa>(k: K, v: Corsa[K]) => setC((o) => (o ? { ...o, [k]: v } : o))
  const s = sintesiCorsa(c as Corsa)
  // collegando la run a una sessione o a una gara, se la data non viene dal video prende quella dell'evento
  const scegliEvento = (eid: number | null) => setC((o) => {
    if (!o) return o
    const ev = eventi.find((e) => e.id === eid)
    const giorno = ev ? (ev.tipo === 'gara' ? ev.gara?.giornoGara || ev.data : ev.data) : null
    if (ev && giorno && !dataSicura(o)) return { ...o, eventoId: eid, data: giorno, dataFonte: 'evento' }
    return { ...o, eventoId: eid }
  })
  const sceltaDrill = (did: string | null, dNuovo?: { tipi: TipoIntervallo[] }) => {
    const d = did ? trovaDrill(did, personali) : undefined
    schemaFatto.current = true
    setC((o) => {
      if (!o) return o
      // con il drill, gli intervalli prendono la sequenza del drill (se i colpi tornano)
      const tipi = dNuovo?.tipi ?? (d ? applicaSchema(o, d) : null)
      return {
        ...o, contesto: did ? 'allenamento' : o.contesto, drillId: did, tipi: tipi ?? o.tipi,
        partenzaStandard: d ? /fondina|holster/i.test(d.partenza ?? '') && /resa|surrender|hands up/i.test(d.partenza ?? '') : o.partenzaStandard,
        distanzaTipica: o.distanzaTipica ?? metriDa(d?.distanza),
      }
    })
    if (d && applicaSchema(c, d)) toast(tr('Intervalli etichettati secondo il drill: controllali qui sotto'))
  }
  const numZ = (x: string) => Math.max(0, Math.round(Number(x)) || 0)
  const zoneProva = { A: numZ(zone.A), C: numZ(zone.C), D: numZ(zone.D), M: numZ(zone.M), NS: numZ(zone.NS) }
  const conZone = Object.values(zoneProva).some((x) => x > 0)
  const majorProfilo = profilo ? majorDiDefault(profilo.divisione) : false
  const tempoRun = c.tempoTimer ?? (c.colpi.length ? c.colpi[c.colpi.length - 1] : null)

  const bers = (i: number): BersaglioColpo | null => c.bersagli?.[i] ?? null
  const setBers = (i: number, b: Partial<BersaglioColpo>) => {
    const lista = c.colpi.map((_, j) => c.bersagli?.[j] ?? null)
    const prima = lista[i] ?? { tipo: 'carta' as TipoBersaglioColpo, distanza: null }
    const nuovo = { ...prima, ...b }
    lista[i] = nuovo.tipo === 'carta' && nuovo.distanza == null ? null : nuovo
    set('bersagli', lista)
  }
  const distanzaShot = (i: number) => bers(i)?.distanza ?? null

  async function salva() {
    if (!c) return
    try {
      let dati: Omit<Corsa, 'id'> = { ...c, risultatoId: risultato?.id ?? null, analisiId: analisi?.id ?? null }
      // l'ordine degli stage ricavato dai risultati passa all'analisi: serve allo studio dello stage
      if (analisi?.id && !analisi.ordineGara && ordine?.ordineGara) await db.analisi.update(analisi.id, { ordineGara: ordine.ordineGara })
      if (c.contesto !== 'gara') dati = { ...dati, stage: null, risultatoId: null, analisiId: null }
      if (c.contesto !== 'allenamento') dati = { ...dati, drillId: null }
      if (c.contesto === 'libero') dati = { ...dati, eventoId: null }
      if (dati.contesto === 'allenamento' && dati.drillId && comeProva && !dati.provaId) {
        const prova = provaDaCorsa(dati as Corsa, dati.drillId, majorProfilo)
        if (conZone) { prova.zone = zoneProva; prova.hf = hitFactor(zoneProva, majorProfilo, prova.tempo) }
        dati.provaId = (await db.prove.add(prova)) as number
      }
      if (nuova) {
        const nid = (await db.corse.add(dati as Corsa)) as number
        try { localStorage.removeItem(CHIAVE_ARRIVO) } catch { /* niente */ }
        // la prossima ripetizione dello stesso drill si collega da sola
        if (dati.contesto === 'allenamento' && dati.drillId) preparaVideoDrill(dati.drillId, dati.eventoId ?? null)
        else dimenticaContesto()
        toast(tr('Run salvata: i tempi entrano nelle tue abilità'))
        navigate(`/video/run/${nid}`, { replace: true })
      } else {
        await db.corse.update(Number(id), dati)
        toast(tr('Run aggiornata'))
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : tr('Salvataggio non riuscito'))
    }
  }

  async function elimina() {
    if (!id || !confirm(tr('Eliminare questa run? I tempi escono dalle tue abilità.'))) return
    await db.corse.delete(Number(id))
    toast(tr('Run eliminata'))
    navigate('/video')
  }

  return (
    <div className="page">
      <Link to="/video" className="btn ghost" style={{ alignSelf: 'flex-start', marginLeft: -8 }}><ArrowLeft size={18} />{' '}{tr('Video')}</Link>
      <PageHeader title={nuova ? tr('Salva la run') : c.titolo} sub={`${fmt(c.data, 'd MMM yyyy')}${c.file ? ` · ${c.file}` : ''}`} />

      <div className="stats zone" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <div className="stat"><div className="v">{s.colpi}</div><div className="l">{tr('Colpi')}</div></div>
        <div className="stat"><div className="v">{f2(c.tempoTimer ?? s.totale)}</div><div className="l">{tr('Tempo')}</div></div>
        <div className="stat"><div className="v">{f2(s.primo)}</div><div className="l">{tr('Primo colpo')}</div></div>
        <div className="stat"><div className="v">{f2(s.split)}</div><div className="l">{tr('Split medio')}</div></div>
      </div>

      <section className="card form">
        <label className="field"><span>{tr('Nome')}</span><input className="input" value={c.titolo} onChange={(e) => set('titolo', e.target.value)} /></label>
        <label className="field"><span>{tr('Data della run')}</span>
          <input className="input" type="date" value={c.data} onChange={(e) => setC((o) => o && { ...o, data: e.target.value, dataFonte: 'manuale' })} />
          <span className="meta" style={{ color: dataSicura(c) ? undefined : 'var(--accent)' }}>{FONTE_DATA[c.dataFonte ?? 'oggi']}</span>
        </label>
        <div className="field">
          <span>{tr('È di')}</span>
          <Segmented label={tr('Contesto della run')} value={c.contesto} onChange={(v) => set('contesto', v)}
            options={[{ value: 'allenamento', label: tr('Allenamento') }, { value: 'gara', label: tr('Gara') }, { value: 'libero', label: tr('Altro') }]} />
        </div>

        {c.contesto === 'allenamento' && (
          <>
            <label className="field"><span>{tr('Sessione')}</span>
              <select className="select" value={c.eventoId ?? ''} onChange={(e) => scegliEvento(e.target.value ? Number(e.target.value) : null)}>
                <option value="">{tr('Nessuna sessione in calendario')}</option>
                {eventi.filter((e) => e.tipo === 'fuoco').map((e) => <option key={e.id} value={e.id}>{fmt(e.data, 'd MMM')} · {e.titolo}</option>)}
              </select>
            </label>
            <div className="field"><span>{tr('Drill')}</span>
              <button type="button" className="item" onClick={() => setSceltaAperta(true)} style={{ margin: 0 }}>
                <Clapperboard size={18} color={drill ? 'var(--accent)' : 'var(--muted)'} />
                <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                  <div className="title">{drill ? drill.nome : tr('Scegli il drill')}</div>
                  <div className="meta">{drill ? `${tr(drill.categoria)} · ${drill.colpi === 1 ? tr('1 colpo') : tr('{n} colpi', { n: drill.colpi })}` : tr('Dal catalogo, dalla sessione o creato da te')}</div>
                </div>
                <ChevronRight size={18} color="var(--muted)" />
              </button>
            </div>
            {!drill && suggeriti.length > 0 && (
              <div className="row" style={{ gap: 6 }}>
                <span className="meta"><Sparkles size={13} style={{ verticalAlign: -2 }} /> {tr('Sembra:')}</span>
                {suggeriti.slice(0, 3).map((x) => <button key={x.drill.id} type="button" className="chip" onClick={() => sceltaDrill(x.drill.id)}>{x.drill.nome}</button>)}
              </div>
            )}
            {!drill && (
              <button type="button" className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setCreaAperta(true)}><Plus size={16} /> {tr('Non è in lista: crealo da questa run')}</button>
            )}
            {drill && (
              <p className="prose" style={{ margin: 0, fontSize: 13 }}>
                {c.colpi.length !== drill.colpi
                  ? <><AlertTriangle size={14} style={{ verticalAlign: -2 }} />{' '}{tr('Il drill prevede {colpi} colpi, qui ne ho {length}: uso i tipi qui sotto.', { colpi: drill.colpi, length: c.colpi.length })}</>
                  : drill.misure?.length
                    ? <>{tr('I tempi si misurano con le regole del drill ({colpi} colpi): sono i dati più precisi.', { colpi: drill.colpi })}</>
                    : drill.tipi?.length
                      ? <>{tr('Gli intervalli seguono la sequenza del drill: controllali qui sotto.')}</>
                      : <>{tr('Indica qui sotto ricariche e movimenti: i tempi finiscono nella fascia giusta.')}</>}
              </p>
            )}
            {drill && nuova && (
              <label className="check"><input type="checkbox" checked={comeProva} onChange={(e) => setComeProva(e.target.checked)} />{' '}{tr('Aggiungi anche come prova del drill')}</label>
            )}
            {drill && nuova && comeProva && (
              <div className="field">
                <span>{tr('Zone sul bersaglio (facoltative)')}</span>
                <div className="zone-run">
                  {(['A', 'C', 'D', 'M', 'NS'] as const).map((k) => (
                    <label key={k}><b>{k === 'M' ? 'Miss' : k}</b>
                      <input className="input" inputMode="numeric" value={zone[k]} placeholder="0" aria-label={tr('Colpi in {k}', { k })}
                        onChange={(e) => setZone((z) => ({ ...z, [k]: e.target.value.replace(/\D/g, '') }))} />
                    </label>
                  ))}
                </div>
                <span className="meta">
                  {conZone
                    ? tr('{p} punti · HF {hf}', { p: puntiZone(zoneProva, majorProfilo), hf: (hitFactor(zoneProva, majorProfilo, tempoRun) ?? 0).toFixed(2).replace('.', SEP) })
                    : tr('Con le zone la prova ha anche punti e hit factor: vedi se la velocità ti costa precisione.')}
                </span>
              </div>
            )}
          </>
        )}

        {c.contesto === 'gara' && (
          <>
            <label className="field"><span>{tr('Gara')}</span>
              <select className="select" value={c.eventoId ?? ''} onChange={(e) => scegliEvento(e.target.value ? Number(e.target.value) : null)}>
                <option value="">{tr('Scegli la gara')}</option>
                {eventi.filter((e) => e.tipo === 'gara').map((e) => <option key={e.id} value={e.id}>{fmt(e.data, 'd MMM yyyy')} · {e.titolo}</option>)}
              </select>
            </label>
            <label className="field"><span>{tr('Stage')}</span>
              {numeriStage.length ? (
                <select className="select" value={c.stage ?? ''} onChange={(e) => set('stage', e.target.value ? Number(e.target.value) : null)}>
                  <option value="">{tr('Quale stage?')}</option>
                  {numeriStage.map((n) => {
                    const nL = sullaLocandina(ordine, n)
                    const st = analisi?.lettura.sezioni[analisi.sezione]?.stages.find((x) => x.numero === nL)
                    return <option key={n} value={n}>{tr('Stage {n}', { n })}{nL !== n ? tr(' (n.{nL} locandina)', { nL }) : ''}{st ? tr(' · {tipo} {colpi} colpi', { tipo: st.tipo, colpi: st.colpi }) : ''}</option>
                  })}
                </select>
              ) : (
                <input className="input" inputMode="numeric" placeholder={tr('numero dello stage')} value={c.stage ?? ''} onChange={(e) => set('stage', Number(e.target.value) || null)} />
              )}
            </label>
            {mioStage && (
              <p className="prose" style={{ margin: 0, fontSize: 13 }}>{tr('Dal Verify: {v1} s, HF {v3}.', { v1: f2(mioStage.tempo), v3: mioStage.hf.toFixed(4).replace('.', SEP) })}{c.tempoTimer == null && <> <button type="button" className="btn ghost" onClick={() => set('tempoTimer', mioStage.tempo)}>{tr('Usa il tempo ufficiale')}</button></>}
              </p>
            )}
          </>
        )}

        <label className="field"><span>{tr('Distanza tipica dei bersagli (m)')}</span>
          <input className="input" inputMode="numeric" placeholder={tr('es. 7')} value={c.distanzaTipica ?? ''} onChange={(e) => set('distanzaTipica', Number(e.target.value.replace(',', '.')) || null)} />
        </label>
        <label className="check">
          <input type="checkbox" checked={c.partenzaStandard} onChange={(e) => set('partenzaStandard', e.target.checked)} />{tr('Partenza da mani in resa e arma in fondina: il primo colpo vale come estrazione')}</label>
      </section>

      {c.contesto === 'gara' && analisi?.id && c.stage != null && <ConfrontoStage c={{ ...(c as Corsa), analisiId: analisi.id }} />}

      <section className="card">
        <div className="card-title" style={{ marginBottom: 4 }}><span>{tr('Colpi e intervalli')}</span></div>
        <p className="prose" style={{ margin: '0 0 10px', fontSize: 13 }}>{tr('Sotto 0,5 s è uno split, fino a 1 s una transizione. Le pause più lunghe dimmi tu se sono una ricarica o un movimento: senza, restano fuori dalle statistiche. Per ogni colpo puoi indicare se il bersaglio è un ferro, un mini o è più lontano: i tempi finiscono nella fascia giusta e lo split a 15 m non sporca quello a 5 m.')}</p>
        <div className="run-tabella">
          {c.colpi.map((t, i) => {
            const gap = i ? t - c.colpi[i - 1] : t
            const dubbio = c.daVerificare.includes(i)
            return (
              <div key={i} className={`run-riga${c.tipi[i] === 'lungo' ? ' da-indicare' : ''}`}>
                <span className="run-n">{i + 1}</span>
                <span className="run-t">{f2(t)}</span>
                <span className="run-g">{i ? `+${f2(gap)}` : f2(gap)}</span>
                {i === 0 ? <span className="run-tipo">{c.partenzaStandard ? tr('Estrazione') : NOMI_TIPO.primo}</span> : (
                  <select className="select run-tipo" aria-label={tr('Tipo dell\'intervallo prima del colpo {v0}', { v0: i + 1 })} value={c.tipi[i]}
                    onChange={(e) => set('tipi', c.tipi.map((x, j) => (j === i ? (e.target.value as TipoIntervallo) : x)))}>
                    {TIPI_SCELTA.map((k) => <option key={k} value={k}>{NOMI_TIPO[k]}</option>)}
                  </select>
                )}
                <div className="run-bers">
                  <select className="select" aria-label={tr('Bersaglio del colpo {v0}', { v0: i + 1 })} value={bers(i)?.tipo ?? 'carta'}
                    onChange={(e) => setBers(i, { tipo: e.target.value as TipoBersaglioColpo })}>
                    <option value="carta">{tr('Carta')}</option>
                    <option value="mini">{tr('Mini')}</option>
                    <option value="ferro">{tr('Ferro')}</option>
                  </select>
                  <input className="input" inputMode="numeric" aria-label={tr('Distanza del colpo {v0} in metri', { v0: i + 1 })}
                    placeholder={c.distanzaTipica ? `${c.distanzaTipica} m` : 'm'} value={distanzaShot(i) ?? ''}
                    onChange={(e) => setBers(i, { distanza: Number(e.target.value.replace(',', '.')) || null })} />
                </div>
                {dubbio && (
                  <button type="button" className="btn ghost run-dubbio" title={tr('GDA Split l\'aveva segnato da verificare: escluso dalle statistiche')}
                    onClick={() => set('daVerificare', c.daVerificare.filter((x) => x !== i))}>
                    <AlertTriangle size={15} />{' '}{tr('Da verificare: tocca se il colpo è giusto')}</button>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section className="card form">
        <label className="field"><span><Link2 size={14} style={{ verticalAlign: -2 }} />{' '}{tr('Link al video (facoltativo)')}</span>
          <input className="input" type="url" placeholder={tr('YouTube, Instagram, Drive…')} value={c.link} onChange={(e) => set('link', e.target.value)} />
        </label>
        <label className="field"><span>{tr('Note')}</span><textarea className="input" rows={2} value={c.note} onChange={(e) => set('note', e.target.value)} /></label>
        <p className="prose" style={{ margin: 0, fontSize: 12.5 }}>{tr('Il video non viene salvato in Hitframe: restano solo i tempi dei colpi, che si sincronizzano tra i tuoi dispositivi.')}</p>
      </section>

      <div className="row">
        {!nuova && <button className="btn ghost" onClick={elimina}><Trash2 size={18} />{' '}{tr('Elimina')}</button>}
        <div className="spacer" />
        <Link to="/video" className="btn">{tr('Annulla')}</Link>
        <button className="btn primary" onClick={salva}><Check size={18} /> {nuova ? tr('Salva in Hitframe') : tr('Salva modifiche')}</button>
      </div>
      {sceltaAperta && (
        <SceltaDrillRun c={c} scelto={c.drillId} dellaSessione={idSessione} onScegli={(did) => sceltaDrill(did)} onCrea={() => setCreaAperta(true)} onClose={() => setSceltaAperta(false)} />
      )}
      {creaAperta && (
        <CreaDrillDaRun c={c} onClose={() => setCreaAperta(false)}
          onCreato={(did) => { sceltaDrill(did, { tipi: c.tipi.map((x, i) => (i === 0 ? 'primo' : x)) }); toast(tr('Drill creato e collegato alla run')) }} />
      )}
      {!nuova && c.drillId && c.contesto === 'allenamento' && (
        <div className="row">
          <a className="btn primary" href="split/index.html?hf=1" onClick={() => preparaVideoDrill(c.drillId!, c.eventoId ?? null)}>
            <Clapperboard size={18} />{' '}{tr('Prossima ripetizione')}
          </a>
          <Link to={`/allenamento/${c.drillId}#serie`} className="btn">{tr('Confronta le ripetizioni')}</Link>
        </div>
      )}
      {!nuova && c.provaId && c.drillId && (
        <Link to={`/allenamento/${c.drillId}`} className="item"><Clapperboard size={18} /> <span>{tr('Vedi la prova nel drill {nome}', { nome: drill?.nome })}</span></Link>
      )}
    </div>
  )
}
