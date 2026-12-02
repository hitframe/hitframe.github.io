import { lazy, Suspense, useState } from 'react'
import { CATEGORIE_DRILL } from '../allenamento/drills'
import { EditorSchema } from './DrillSchema'
const Drill3D = lazy(() => import('./Drill3D'))
import { colpi as contaColpi, corso, isBersaglio, isPosizione, vede } from '../stage/geometria'
import { db, nowIso } from '../db/db'
import type { DrillPersonale } from '../db/types'
import { numOrNull, Segmented, Sheet, useToast } from './ui'
import { t as tr, SEP } from '../i18n/i18n'

export default function DrillForm({ drill, onClose }: { drill?: DrillPersonale; onClose: () => void }) {
  const toast = useToast()
  const [d, setD] = useState<DrillPersonale>(() => drill ?? {
    nome: '', categoria: 'Transizioni', modalita: 'fuoco', descrizione: '', distanza: '', bersagli: '', colpi: 6, partenza: tr('Mani in resa, arma in fondina'), obiettivo: null, creato: nowIso(),
    schema: { elementi: [{ t: 'tiratore', x: 0, y: 0 }, { t: 'carta', x: 0, y: 7, id: 'T1', nota: '×2' }] },
  })
  const [passiTxt, setPassiTxt] = useState((drill?.passi ?? []).join('\n'))
  const [attTxt, setAttTxt] = useState((drill?.attenzione ?? []).join('\n'))
  const [selEl, setSelEl] = useState<number | null>(null)
  const [anteprima3d, setAnteprima3d] = useState(false)
  const [obTxt, setObTxt] = useState(drill?.obiettivo ? String(drill.obiettivo).replace('.', SEP) : '')
  const [conferma, setConferma] = useState(false)
  const set = <K extends keyof DrillPersonale>(k: K, v: DrillPersonale[K]) => setD((p) => ({ ...p, [k]: v }))

  async function salva(e: React.FormEvent) {
    e.preventDefault()
    const righe = (t: string) => t.split('\n').map((x) => x.replace(/^\s*(\d+[.)]|[-•])\s*/, '').trim()).filter(Boolean)
    const pulito = { ...d, nome: d.nome.trim(), obiettivo: numOrNull(obTxt), passi: righe(passiTxt), attenzione: righe(attTxt) }
    if (pulito.id) await db.drillPersonali.put(pulito)
    else await db.drillPersonali.add(pulito)
    toast(drill ? tr('Drill aggiornato') : tr('Drill creato'))
    onClose()
  }

  async function elimina() {
    if (!d.id) return
    await db.drillPersonali.delete(d.id)
    toast(tr('Drill eliminato'))
    onClose()
  }

  return (
    <Sheet title={drill ? tr('Modifica drill') : tr('Nuovo drill')} onClose={onClose}>
      <form className="form" onSubmit={salva}>
        <div className="field">
          <label htmlFor="dr-nome">{tr('Nome')}</label>
          <input id="dr-nome" className="input" value={d.nome} onChange={(e) => set('nome', e.target.value)} required />
        </div>
        <div className="fields-2">
          <Segmented label={tr('Modalità')} value={d.modalita} onChange={(v) => set('modalita', v)}
            options={[{ value: 'fuoco', label: tr('A fuoco') }, { value: 'bianco', label: tr('In bianco') }]} />
          <select className="select" aria-label={tr('Categoria')} value={d.categoria} onChange={(e) => set('categoria', e.target.value)}>
            {CATEGORIE_DRILL.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="dr-desc">{tr('Descrizione')}</label>
          <textarea id="dr-desc" className="textarea" style={{ minHeight: 90 }} value={d.descrizione} onChange={(e) => set('descrizione', e.target.value)} />
        </div>
        <div className="fields-3">
          <div className="field">
            <label htmlFor="dr-dist">{tr('Distanza')}</label>
            <input id="dr-dist" className="input" value={d.distanza} onChange={(e) => set('distanza', e.target.value)} placeholder="7 m" />
          </div>
          <div className="field">
            <label htmlFor="dr-colpi">{d.modalita === 'bianco' ? tr('Azioni') : tr('Colpi')}</label>
            <input id="dr-colpi" className="input" inputMode="numeric" value={d.colpi} onChange={(e) => set('colpi', Number(e.target.value) || 0)} />
          </div>
          <div className="field">
            <label htmlFor="dr-ob">{tr('Obiettivo (s)')}</label>
            <input id="dr-ob" className="input" inputMode="decimal" value={obTxt} onChange={(e) => setObTxt(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="dr-bers">{tr('Bersagli')}</label>
          <input id="dr-bers" className="input" value={d.bersagli} onChange={(e) => set('bersagli', e.target.value)} placeholder={tr('3 IPSC + 2 mini popper')} />
        </div>
        <div className="field">
          <label htmlFor="dr-part">{tr('Partenza')}</label>
          <input id="dr-part" className="input" value={d.partenza} onChange={(e) => set('partenza', e.target.value)} />
        </div>
        <details className="guida" open={!drill?.stage}>
          <summary>{tr('Disegno e spiegazione')}</summary>
          <div className="form" style={{ marginTop: 10 }}>
            {drill?.stage
              ? <p className="prose" style={{ margin: 0 }}>{tr('Il disegno viene dallo studio dello stage {numero}.', { numero: drill.stage.numero })}</p>
              : (() => {
                const sc = d.schema ?? { elementi: [] }
                const pos = selEl !== null && sc.elementi[selEl] && isPosizione(sc.elementi[selEl]) ? sc.elementi[selEl] : null
                const n = contaColpi(sc)
                return (
                  <>
                    <EditorSchema schema={sc} onChange={(x) => set('schema', x)} onSelect={setSelEl}
                      extra={(m) => pos && (
                        <g pointerEvents="none">
                          {sc.elementi.filter(isBersaglio).map((b, i) => {
                            const ok = vede(sc, pos, b)
                            const [x1, y1] = m(pos.x, pos.y), [x2, y2] = m(b.x, b.y)
                            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={ok ? 'var(--ok)' : 'var(--fuoco)'} strokeWidth={ok ? 1.5 : 1} strokeDasharray={ok ? undefined : '3 4'} opacity={0.8} />
                          })}
                        </g>
                      )} />
                    <button type="button" className="btn ghost" style={{ alignSelf: 'flex-start', minHeight: 34 }} onClick={() => setAnteprima3d(!anteprima3d)}>{anteprima3d ? tr('Chiudi il 3D') : tr('Anteprima 3D')}</button>
                    {anteprima3d && <Suspense fallback={<p className="prose">{tr('Carico la vista 3D…')}</p>}><Drill3D schema={sc} altezza={300} /></Suspense>}
                    <p className="prose" style={{ margin: 0, fontSize: 12 }}>
                      {tr('{n} colpi · {tipo}', { n, tipo: corso(n).tipo })}{corso(n).oltre ? tr(' (oltre i 32 di un long course)') : ''}{tr('. Con Sposta tocca un box o il tiratore: in verde i bersagli visibili, in rosso quelli coperti da pareti e barili.')}{n !== d.colpi && d.modalita === 'fuoco' && <> <button type="button" className="btn ghost" style={{ minHeight: 28, padding: '0 8px' }} onClick={() => set('colpi', n)}>{tr('Usa {n} colpi', { n })}</button></>}
                    </p>
                  </>
                )
              })()}
            <div className="field">
              <label htmlFor="dr-all">{tr('Allestimento')}</label>
              <input id="dr-all" className="input" value={d.allestimento ?? ''} onChange={(e) => set('allestimento', e.target.value)} placeholder={tr('Cosa preparare: bersagli, distanze, tavolo…')} />
            </div>
            <div className="field">
              <label htmlFor="dr-passi">{tr('Esecuzione, un passo per riga')}</label>
              <textarea id="dr-passi" className="textarea" style={{ minHeight: 90 }} value={passiTxt} onChange={(e) => setPassiTxt(e.target.value)} placeholder={tr('Mani in resa\nAl beep due colpi su T1\n…')} />
            </div>
            <div className="field">
              <label htmlFor="dr-att">{tr('Attenzione a, uno per riga')}</label>
              <textarea id="dr-att" className="textarea" value={attTxt} onChange={(e) => setAttTxt(e.target.value)} />
            </div>
          </div>
        </details>
        <div className="row">
          {drill && (conferma
            ? <button type="button" className="btn danger" onClick={elimina}>{tr('Conferma eliminazione')}</button>
            : <button type="button" className="btn ghost" onClick={() => setConferma(true)}>{tr('Elimina')}</button>)}
          <div className="spacer" />
          <button type="button" className="btn" onClick={onClose}>{tr('Annulla')}</button>
          <button type="submit" className="btn primary" disabled={!d.nome.trim()}>{tr('Salva')}</button>
        </div>
      </form>
    </Sheet>
  )
}
