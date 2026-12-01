/**
 * Ordine degli stage in gara. La locandina FITDS ha un ordine, in gara spesso è un altro:
 * qui scrivi per ogni stage della locandina il numero che ha in gara. Con i risultati caricati lo trovo da solo.
 */
import { ArrowLeftRight } from 'lucide-react'
import { useState } from 'react'
import { ordineDiverso } from '../analisi/ordine'
import type { StageLetto } from '../analisi/tipi'
import { db } from '../db/db'
import type { AnalisiGara } from '../db/types'
import { useToast } from './ui'
import { t } from '../i18n/i18n'

export default function OrdineGara({ a, stages }: { a: AnalisiGara; stages: StageLetto[] }) {
  const toast = useToast()
  const [modifica, setModifica] = useState(false)
  const numeri = stages.map((s) => s.numero)
  const attuale = (): Record<number, number> => Object.fromEntries(numeri.map((n) => [n, a.ordineGara?.mappa[n] ?? n]))
  const [mappa, setMappa] = useState<Record<number, number>>(attuale)
  const diverso = ordineDiverso(a)
  const fonte = a.ordineGara?.fonte

  function scegli(nL: number, g: number) {
    // un numero in gara appartiene a un solo stage: chi lo aveva prende il numero lasciato libero
    setMappa((m) => {
      const altro = numeri.find((k) => k !== nL && m[k] === g)
      return { ...m, [nL]: g, ...(altro !== undefined ? { [altro]: m[nL] } : {}) }
    })
  }

  async function salva() {
    await db.analisi.update(a.id!, { ordineGara: { mappa, fonte: 'manuale' } })
    // i risultati già caricati di questa gara seguono lo stesso ordine
    const ris = (await db.risultati.toArray()).filter((r) => r.abbinamento?.analisiId === a.id)
    for (const r of ris) {
      const m: Record<number, number> = {}
      for (const [l, g] of Object.entries(mappa)) m[g] = Number(l)
      await db.risultati.update(r.id!, { abbinamento: { ...r.abbinamento!, mappa: m, incerti: [], manuale: true } })
    }
    toast(t('Ordine degli stage salvato'))
    setModifica(false)
  }

  async function ripristina() {
    await db.analisi.update(a.id!, { ordineGara: undefined })
    setMappa(Object.fromEntries(numeri.map((n) => [n, n])))
    toast(t('Ordine come la locandina'))
    setModifica(false)
  }

  return (
    <section className="card form" style={{ gap: 10 }}>
      <div className="card-title" style={{ marginBottom: 0 }}><span><ArrowLeftRight size={18} style={{ verticalAlign: -3 }} />{' '}{t('Ordine in gara')}</span></div>
      {!modifica ? (
        <>
          <p className="prose" style={{ margin: 0, fontSize: 14 }}>
            {diverso
              ? <>{t('In gara gli stage hanno un ordine diverso dalla locandina')}{fonte === 'risultati' ? t(' (ricavato dai risultati)') : t(' (inserito da te)')}.</>
              : fonte === 'risultati' || fonte === 'manuale'
                ? <>{t('In gara gli stage seguono l’ordine della locandina.')}</>
                : <>{t('Se in gara gli stage hanno un altro ordine rispetto alla locandina, scrivilo qui: video, risultati e studio degli stage resteranno abbinati giusti. Con i risultati caricati lo trovo da solo.')}</>}
          </p>
          {diverso && (
            <div className="ordine-gara">
              {numeri.map((n) => (
                <span key={n} className={`badge${inGaraDi(a, n) !== n ? ' gara' : ''}`}>{t('Locandina {n} → gara {v3}', { n, v3: inGaraDi(a, n) })}</span>
              ))}
            </div>
          )}
          <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => { setMappa(attuale()); setModifica(true) }}>
            {diverso || fonte ? t('Cambia l’ordine') : t('Indica l’ordine in gara')}
          </button>
        </>
      ) : (
        <>
          <p className="prose" style={{ margin: 0, fontSize: 13 }}>{t('Per ogni stage della locandina scegli il numero che ha in gara (sul cartello dello stage o su PractiScore).')}</p>
          <div className="list" style={{ gap: 6 }}>
            {stages.map((s) => (
              <div key={s.numero} className="row" style={{ flexWrap: 'nowrap', gap: 10 }}>
                <span className="stage-n" style={{ flexShrink: 0 }}>{s.numero}</span>
                <span className="meta" style={{ flex: 1, minWidth: 0, fontSize: 13 }}>{t('{tipo} · {colpi} colpi', { tipo: s.tipo, colpi: s.colpi })}</span>
                <label className="meta" style={{ fontSize: 13 }} htmlFor={`og-${s.numero}`}>{t('in gara')}</label>
                <select id={`og-${s.numero}`} className="select" style={{ width: 'auto' }} value={mappa[s.numero]} onChange={(e) => scegli(s.numero, Number(e.target.value))}>
                  {numeri.map((g) => <option key={g} value={g}>{t('Stage {g}', { g })}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div className="row">
            {fonte && <button className="btn ghost" onClick={ripristina}>{t('Come la locandina')}</button>}
            <div className="spacer" />
            <button className="btn" onClick={() => setModifica(false)}>{t('Annulla')}</button>
            <button className="btn primary" onClick={salva}>{t('Salva')}</button>
          </div>
        </>
      )}
    </section>
  )
}

const inGaraDi = (a: AnalisiGara, n: number) => a.ordineGara?.mappa[n] ?? n
