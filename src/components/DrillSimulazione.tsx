import { useLiveQuery } from 'dexie-react-hooks'
import { Play } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Schema } from '../allenamento/schemi'
import { fmtHf, fmtS } from '../analisi/motore'
import { calcolaPiano, consiglio, type Stile } from '../analisi/piano'
import { db, normalizzaProfilo } from '../db/db'
import type { Profilo } from '../db/types'
import { colpi, colpiBersaglio, versoMappa } from '../stage/geometria'
import { Segmented } from './ui'
import { t } from '../i18n/i18n'
import { useCorrezioneVideo } from '../analisi/useCorrezione'

/**
 * Il disegno conta i colpi dai bersagli (×2 sulla carta, ×4 se scritto). Se il drill dichiara più colpi
 * (es. "torni indietro" su tutti i bersagli), li aggiungo sui bersagli di carta, che è dove si ripassa.
 */
export function allineaColpi(schema: Schema, colpiDrill?: number): { schema: Schema; avviso: string | null } {
  const nDisegno = colpi(schema)
  if (!colpiDrill || colpiDrill === nDisegno) return { schema, avviso: null }
  if (colpiDrill < nDisegno) return { schema, avviso: t('Il disegno conta {d} colpi, il drill ne dichiara {n}: la simulazione usa il disegno.', { d: nDisegno, n: colpiDrill }) }
  const carta = schema.elementi.filter((e) => e.t === 'carta' || e.t === 'mini' || (e.t === 'bobber' && e.variante !== 'piatto'))
  if (!carta.length) return { schema, avviso: t('Il disegno conta {d} colpi, il drill ne dichiara {n}: aggiungi ×N sui bersagli per una stima giusta.', { d: nDisegno, n: colpiDrill }) }
  const extra = colpiDrill - nDisegno
  const nuovi = new Map(carta.map((e, i) => [e, colpiBersaglio(e) + Math.floor(extra / carta.length) + (i < extra % carta.length ? 1 : 0)]))
  return {
    schema: { elementi: schema.elementi.map((e) => (nuovi.has(e) ? { ...e, nota: `×${nuovi.get(e)}` } : e)) },
    avviso: t('Il disegno conta {d} colpi, il drill {n}: ho messo i {x} colpi in più sui bersagli di carta (seconda passata). Per una stima precisa scrivi ×4 (o quanti sono) sui bersagli nel disegno.', { d: nDisegno, n: colpiDrill, x: extra }),
  }
}

export function simula(schema0: Schema | undefined, profilo: Profilo, colpiDrill?: number) {
  if (!schema0) return null
  const { schema, avviso } = allineaColpi(schema0, colpiDrill)
  const m = versoMappa(schema)
  if (!m) return null
  const ag = calcolaPiano(m.mappa, m.stage, profilo, 'aggressivo')
  const co = calcolaPiano(m.mappa, m.stage, profilo, 'conservativo')
  if (!ag || !co) return null
  return { aggressivo: ag, conservativo: co, consiglio: consiglio(ag, co), avviso }
}

/** Tempi veri delle run video collegate al drill (stesso numero di colpi, ±1). */
export function useRealiDrill(drillId: string | undefined, colpiDrill: number | undefined) {
  return useLiveQuery(async () => {
    if (!drillId) return []
    const cs = await db.corse.filter((c) => c.drillId === drillId).toArray()
    return cs
      .filter((c) => !colpiDrill || Math.abs(c.colpi.length - colpiDrill) <= 1)
      .map((c) => c.tempoTimer ?? c.colpi[c.colpi.length - 1])
      .filter((x): x is number => !!x && x > 0)
  }, [drillId, colpiDrill]) ?? []
}

/**
 * Correzione della simulazione: prima i video di questo drill (sono la prova più diretta),
 * altrimenti la correzione generale dai video di gara. Il fattore moltiplica i tempi.
 */
export function correzioneDrill(reali: number[], stimato: number | undefined, gara: { fattore: number; n: number }) {
  if (reali.length && stimato) {
    const r = [...reali].sort((a, b) => a - b)
    const med = r.length % 2 ? r[(r.length - 1) / 2] : (r[r.length / 2 - 1] + r[r.length / 2]) / 2
    const peso = r.length / (r.length + 1)
    const fattore = Math.min(1.4, Math.max(0.8, 1 + (med / stimato - 1) * peso))
    return { fattore, fonte: 'drill' as const, n: r.length, media: r.reduce((a, b) => a + b, 0) / r.length, migliore: r[0] }
  }
  if (gara.n) return { fattore: gara.fattore, fonte: 'gara' as const, n: gara.n, media: null, migliore: null }
  return { fattore: 1, fonte: null, n: 0, media: null, migliore: null }
}

/** Stima del drill con i tempi tecnici e le abilità del profilo: piano aggressivo e conservativo. */
export default function DrillSimulazione({ schema, colpi: colpiDrill, drillId, compatta = false }: { schema?: Schema; colpi?: number; drillId?: string; compatta?: boolean }) {
  const profilo = useLiveQuery(async () => normalizzaProfilo(await db.profilo.get('me')))
  const sim = useMemo(() => (profilo ? simula(schema, profilo, colpiDrill) : null), [schema, profilo, colpiDrill])
  const [stile, setStile] = useState<Stile | null>(null)
  const reali = useRealiDrill(drillId, colpiDrill)
  const gara = useCorrezioneVideo()
  if (!sim || !profilo) return null
  const corr = correzioneDrill(reali, sim[sim.consiglio.scelta].tempo, gara)
  const f = corr.fattore
  const scelto = stile ?? sim.consiglio.scelta
  const p = sim[scelto]
  return (
    <section className="card">
      <div className="card-title"><span><Play size={18} style={{ verticalAlign: -3 }} />{' '}{t('Simulazione con il tuo profilo')}</span></div>
      <div className="confronto">
        {(['aggressivo', 'conservativo'] as Stile[]).map((x) => (
          <button key={x} className={`stat${sim.consiglio.scelta === x ? ' vince' : ''}`} onClick={() => setStile(x)} aria-pressed={scelto === x}
            style={{ textAlign: 'left', cursor: 'pointer', color: 'var(--text)', outline: !compatta && scelto === x ? '2px solid var(--text)' : undefined }}>
            <div className="l" style={{ textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700 }}>{x === 'aggressivo' ? t('Aggressivo') : t('Conservativo')}</div>
            <div className="v">{fmtS(sim[x].tempo * f)}</div>
            <div className="l">{t('HF {v1} · {v3} punti attesi', { v1: fmtHf(sim[x].hf / f), v3: Math.round(sim[x].puntiAttesi) })}</div>
          </button>
        ))}
      </div>
      <p style={{ margin: '10px 0 0', fontSize: 14 }}><b>{t('Consiglio:')}</b> {sim.consiglio.testo}</p>
      {corr.fonte && (
        <p className="prose" style={{ margin: '8px 0 0', fontSize: 13 }}>
          {corr.fonte === 'drill'
            ? t('Corretta con i tuoi {n} video di questo drill (media reale {m}, migliore {b}): la stima teorica era {s}.', { n: corr.n, m: fmtS(corr.media!), b: fmtS(corr.migliore!), s: fmtS(sim[sim.consiglio.scelta].tempo) })
            : t('Corretta con i tuoi {n} video di gara ({p}%): la stima teorica era {s}. Collega i video di questo drill per una stima ancora più tua.', { n: corr.n, p: `${f >= 1 ? '+' : ''}${Math.round((f - 1) * 100)}`, s: fmtS(sim[sim.consiglio.scelta].tempo) })}
        </p>
      )}
      {!corr.fonte && <p className="prose" style={{ margin: '8px 0 0', fontSize: 13 }}>{t('Stima teorica: dai tempi tecnici, senza pause e indecisioni. Collega i video di questo drill (Video → Drill) e la stima si corregge sui tuoi tempi veri.')}</p>}
      {sim.avviso && <p className="prose" style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--accent)' }}>{sim.avviso}</p>}
      {!compatta && (
        <>
          <div style={{ marginTop: 10 }}><Segmented<Stile> label={t('Piano')} value={scelto} onChange={setStile} options={[{ value: 'aggressivo', label: t('Aggressivo') }, { value: 'conservativo', label: t('Conservativo') }]} /></div>
          <div className="piano-passi" style={{ marginTop: 10 }}>
            {p.passi.map((x, i) => (
              <div key={i} className={`passo ${x.tipo}`}>
                <span className="ic">{x.tipo === 'partenza' ? 'S' : x.tipo === 'movimento' ? '→' : x.tipo === 'ricarica' ? 'R' : x.posizione?.replace('P', '') ?? i}</span>
                <div><div className="t">{x.titolo}</div><div className="d">{x.dettaglio}</div></div>
                <span className="s">{fmtS(x.tempo * f)}</span>
              </div>
            ))}
          </div>
        </>
      )}
      <p className="prose" style={{ fontSize: 12, margin: '8px 0 0' }}>{t('Calcolata con i tuoi tempi tecnici, la classe {classe} e le abilità del questionario.', { classe: profilo.classe })}</p>
    </section>
  )
}
