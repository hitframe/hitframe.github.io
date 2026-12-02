import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Gauge, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CronoForm, LottoForm, RicettaForm } from '../components/MunizioniForms'
import { Empty } from '../components/ui'
import { db, normalizzaProfilo } from '../db/db'
import type { SessioneCrono } from '../db/types'
import { fmtMedio } from '../lib/date'
import { colpiProducibili, costoColpo, euro, fromFps, num1, SOGLIE, valutaSessione } from '../munizioni/calcoli'
import { GIUDIZIO } from './Munizioni'
import { t } from '../i18n/i18n'

export default function RicettaDettaglio() {
  const { id } = useParams()
  const rid = Number(id)
  const r = useLiveQuery(() => db.ricette.get(rid), [rid])
  const sessioni = useLiveQuery(() => db.crono.where('ricettaId').equals(rid).reverse().sortBy('data'), [rid]) ?? []
  const comp = useLiveQuery(() => db.componenti.toArray()) ?? []
  const lotti = useLiveQuery(() => db.lotti.where('ricettaId').equals(rid).toArray(), [rid]) ?? []
  const profilo = useLiveQuery(async () => normalizzaProfilo(await db.profilo.get('me')))
  const [form, setForm] = useState<null | 'modifica' | 'crono' | 'lotto' | SessioneCrono>(null)

  if (r === undefined || !profilo) return <div className="page" />
  if (!r) return <div className="page"><Link to="/munizioni" className="btn ghost"><ArrowLeft size={18} />{' '}{t('Munizioni')}</Link><div className="card">{t('Ricetta non trovata.')}</div></div>

  const div = profilo.divisione
  const costo = costoColpo(r, comp)
  const prod = colpiProducibili(r, comp)
  const ultima = sessioni[0]
  const es = ultima ? valutaSessione(ultima, r, div, 'minor') : null
  const esMajor = ultima && SOGLIE[div].major ? valutaSessione(ultima, r, div, 'major') : null
  const unita = ultima?.unita ?? 'ms'
  const v = (fps: number) => unita === 'ms' ? `${num1(fromFps(fps, 'ms'))} m/s` : `${Math.round(fps)} fps`
  const prodotti = lotti.reduce((a, l) => a + l.quantita, 0)

  return (
    <div className="page">
      <Link to="/munizioni" className="btn ghost" style={{ alignSelf: 'flex-start', marginLeft: -8 }}><ArrowLeft size={18} />{' '}{t('Munizioni')}</Link>
      <header className="page-header">
        <div>
          <h1>{r.nome}</h1>
          <div className="sub">{t('{calibro} · {pesoPalla} gr · {tipoPalla}', { calibro: r.calibro, pesoPalla: r.pesoPalla, tipoPalla: r.tipoPalla })}</div>
        </div>
        <button className="btn" onClick={() => setForm('modifica')}><Pencil size={16} />{' '}{t('Modifica')}</button>
      </header>

      <section className="card">
        <dl className="dettagli">
          <dt>{t('Palla')}</dt><dd>{r.palla || '—'}{' '}{t('· {pesoPalla} gr', { pesoPalla: r.pesoPalla })}</dd>
          <dt>{t('Polvere')}</dt><dd>{r.polvere || '—'}{r.carica ? ` · ${num1(r.carica)} gr` : ''}</dd>
          <dt>{t('Innesco')}</dt><dd>{r.innesco || '—'}</dd>
          <dt>{t('Bossolo')}</dt><dd>{r.bossolo || '—'}</dd>
          <dt>{t('OAL')}</dt><dd>{r.oal ? `${num1(r.oal)} mm` : '—'}</dd>
          {r.note && <><dt>{t('Note')}</dt><dd>{r.note}</dd></>}
        </dl>
        <div className="chips" style={{ marginTop: 10 }}>
          <span className="badge">{t('Costo {v1} a colpo', { v1: euro(costo.totale) })}{costo.totale !== null && !costo.completo ? t(' (parziale)') : ''}</span>
          {costo.totale !== null && <span className="badge">{t('{v0} ogni 1000', { v0: euro(costo.totale * 1000, 0) })}</span>}
          {prod && <span className="badge">{t('Componenti per {colpi} colpi (limita: {limite})', { colpi: prod.colpi, limite: prod.limite })}</span>}
          {prodotti > 0 && <span className="badge">{t('{prodotti} colpi prodotti', { prodotti })}</span>}
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn primary" onClick={() => setForm('lotto')}><Plus size={18} />{' '}{t('Ricaricati')}</button>
        </div>
      </section>

      <section className="card">
        <div className="card-title">
          <span><Gauge size={18} style={{ verticalAlign: -3 }} />{' '}{t('Cronografo')}</span>
          <button className="btn ghost" style={{ minHeight: 36 }} onClick={() => setForm('crono')}><Plus size={16} />{' '}{t('Sessione')}</button>
        </div>
        {!es ? (
          <Empty text={t('Spara almeno 10 colpi al cronografo con l’arma di gara e inserisci le velocità: calcolo PF, dispersione e la probabilità di passare il controllo in gara.')} />
        ) : (
          <>
            <div className="card" style={{ background: 'var(--bg)', borderColor: GIUDIZIO[es.giudizio].colore, padding: 12, marginBottom: 12 }}>
              <div style={{ fontWeight: 700, color: GIUDIZIO[es.giudizio].colore }}>{t('{testo} · {div} minor {soglia}', { testo: GIUDIZIO[es.giudizio].testo, div, soglia: es.soglia })}</div>
              <div style={{ fontSize: 14, marginTop: 4 }}>
                {es.giudizio === 'sicuro' && <>{t('Margine di {v1} punti di PF: passi il cronografo anche se in gara legge un po’ più basso del tuo.', { v1: num1(es.margine) })}</>}
                {es.giudizio === 'attenzione' && <>{t('Con il tuo cronografo passi, ma se quello di gara legge il 2% in meno la probabilità scende al {v1}%. Punta a una media di almeno {v3}.', { v1: Math.round(es.probabilitaPrudente * 100), v3: v(es.velNecessaria) })}</>}
                {es.giudizio === 'rischio' && <>{t('Rischi di non fare il minor. Per stare tranquillo serve una media di almeno {v1} con questa dispersione.', { v1: v(es.velNecessaria) })}</>}
              </div>
            </div>
            <div className="stats">
              <div className="stat"><div className="v">{num1(es.pfMedio)}</div><div className="l">{t('PF medio · minimo {v1}', { v1: num1(es.pfMin) })}</div></div>
              <div className="stat"><div className="v">{v(es.stat.media).replace(/ .*/, '')}</div><div className="l">{t('Media')}{' '}{unita === 'ms' ? 'm/s' : t('fps')}{' '}{t('su {n} colpi', { n: es.stat.n })}</div></div>
              <div className="stat"><div className="v">{v(es.stat.sd).replace(/ .*/, '')}</div><div className="l">{t('Dev. standard · ES {v1}', { v1: v(es.stat.es) })}</div></div>
            </div>
            <p className="prose" style={{ fontSize: 13, margin: '10px 0 0' }}>{t('Probabilità di passare il cronografo di gara: {v1}% con le tue letture, {v3}% se in gara legge il 2% in meno. Peso usato: {grani} gr.', { v1: Math.round(es.probabilita * 100), v3: Math.round(es.probabilitaPrudente * 100), grani: es.grani })}{esMajor && <>{' '}{t('Major {soglia}: {v3}% (serve circa {v5}).', { soglia: esMajor.soglia, v3: Math.round(esMajor.probabilita * 100), v5: v(esMajor.velNecessaria) })}</>}
            </p>
          </>
        )}
        {sessioni.length > 0 && (
          <div className="list" style={{ marginTop: 12 }}>
            {sessioni.map((s) => {
              const e = valutaSessione(s, r, div)
              return (
                <button key={s.id} className="item" style={{ textAlign: 'left', color: 'var(--text)' }} onClick={() => setForm(s)}>
                  <div style={{ flex: 1 }}>
                    <div className="title">{fmtMedio(s.data)}{s.temperatura !== null ? ` · ${s.temperatura}°C` : ''}</div>
                    <div className="meta">{t('{length} colpi · media', { length: s.velocita.length })}{' '}{e ? (s.unita === 'ms' ? `${num1(fromFps(e.stat.media, 'ms'))} m/s` : `${Math.round(e.stat.media)} fps`) : '—'}{s.note ? ` · ${s.note}` : ''}</div>
                  </div>
                  {e && <b style={{ color: GIUDIZIO[e.giudizio].colore }}>{t('PF {v1}', { v1: num1(e.pfMedio) })}</b>}
                </button>
              )
            })}
          </div>
        )}
      </section>

      {form === 'modifica' && <RicettaForm ricetta={r} onClose={() => setForm(null)} />}
      {form === 'crono' && <CronoForm ricetta={r} onClose={() => setForm(null)} />}
      {form === 'lotto' && <LottoForm ricetta={r} onClose={() => setForm(null)} />}
      {form && typeof form === 'object' && <CronoForm ricetta={r} sessione={form} onClose={() => setForm(null)} />}
    </div>
  )
}
