import { addDays } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { DRILLS, type Drill } from '../allenamento/drills'
import type { FaseProgramma, Programma } from '../allenamento/programmi'
import { db, nowIso } from '../db/db'
import type { Evento } from '../db/types'
import { dopoSalvataggio, primaDiEliminare } from '../google/calendar'
import { fmtMedio, fromKey, toKey } from '../lib/date'
import { Sheet, useToast } from './ui'
import { t as tr } from '../i18n/i18n'

const GIORNI = [tr('Lun'), tr('Mar'), tr('Mer'), tr('Gio'), tr('Ven'), tr('Sab'), tr('Dom')] // indice 0 = lunedì

interface Sessione { data: string; tipo: 'fuoco' | 'bianco'; fase: FaseProgramma; nFase: number; drill: Drill[] }

const drill = (ids: string[]) => ids.map((id) => DRILLS.find((d) => d.id === id)).filter(Boolean) as Drill[]

function costruisci(p: Programma, da: string, giorniFuoco: number[], giorniBianco: number[]): Sessione[] {
  const out: Sessione[] = []
  let inizio = fromKey(da)
  p.fasi.forEach((fase, nFase) => {
    const fine = addDays(inizio, fase.settimane * 7)
    let iF = 0, iB = 0
    for (let d = inizio; d < fine; d = addDays(d, 1)) {
      const gs = (d.getDay() + 6) % 7
      if (giorniFuoco.includes(gs)) out.push({ data: toKey(d), tipo: 'fuoco', fase, nFase, drill: drill(fase.fuoco[iF++ % fase.fuoco.length]) })
      else if (giorniBianco.includes(gs)) out.push({ data: toKey(d), tipo: 'bianco', fase, nFase, drill: drill(fase.bianco[iB++ % fase.bianco.length]) })
    }
    inizio = fine
  })
  return out
}

/** Prossimo lunedì (o domani se oggi è domenica). */
function prossimoLunedi(): string {
  const d = addDays(new Date(), 1)
  return toKey(addDays(d, (8 - d.getDay()) % 7))
}

export default function ProgrammaForm({ programma: p, onClose }: { programma: Programma; onClose: () => void }) {
  const toast = useToast()
  const esistenti = useLiveQuery(() => db.eventi.filter((e) => e.programma === p.id).toArray(), [p.id]) ?? []
  const [da, setDa] = useState(prossimoLunedi())
  const [fuoco, setFuoco] = useState<number[]>([2, 5]) // mer, sab
  const [bianco, setBianco] = useState<number[]>([0, 3]) // lun, gio
  const [oraFuoco, setOraFuoco] = useState('15:00')
  const [oraBianco, setOraBianco] = useState('21:00')
  const [occupato, setOccupato] = useState(false)
  const sessioni = useMemo(() => costruisci(p, da, fuoco, bianco), [p, da, fuoco, bianco])

  const toggle = (lista: number[], set: (v: number[]) => void, altra: number[], setAltra: (v: number[]) => void, g: number) => {
    if (lista.includes(g)) set(lista.filter((x) => x !== g))
    else {
      set([...lista, g])
      if (altra.includes(g)) setAltra(altra.filter((x) => x !== g))
    }
  }

  async function rimuoviEsistenti() {
    for (const e of esistenti) {
      await primaDiEliminare(e)
      await db.eventi.delete(e.id!)
    }
  }

  async function crea() {
    setOccupato(true)
    await rimuoviEsistenti()
    const ids: number[] = []
    for (const s of sessioni) {
      const ev: Evento = {
        tipo: s.tipo,
        titolo: `${s.tipo === 'fuoco' ? tr('Fuoco') : tr('In bianco')} · ${p.nome} · ${s.fase.titolo}`,
        data: s.data,
        dataFine: s.data,
        ora: s.tipo === 'fuoco' ? oraFuoco : oraBianco,
        durataMin: s.tipo === 'fuoco' ? 120 : 20,
        luogo: '',
        note: [`${p.nome} – fase ${s.nFase + 1}: ${s.fase.titolo}`, `Obiettivo: ${s.fase.obiettivo}`, ...s.drill.map((d) => `• ${d.nome}`)].join('\n'),
        colpiPianificati: s.tipo === 'fuoco' ? s.drill.reduce((t, d) => t + d.colpi * 10, 0) : null,
        colpiSparati: null,
        completato: false,
        creato: nowIso(),
        programma: p.id,
        drill: s.drill.map((d) => d.id),
      }
      ids.push((await db.eventi.add(ev)) as number)
    }
    toast(tr('{length} sessioni aggiunte al calendario', { length: ids.length }))
    onClose()
    for (const id of ids) await dopoSalvataggio(id)
  }

  async function elimina() {
    setOccupato(true)
    await rimuoviEsistenti()
    toast(tr('Programma rimosso dal calendario'))
    onClose()
  }

  const fine = sessioni.length ? sessioni[sessioni.length - 1].data : da

  return (
    <Sheet title={p.nome} onClose={onClose}>
      <div className="form">
        <p className="prose" style={{ margin: 0 }}>{p.descrizione}</p>
        <div className="card" style={{ background: 'var(--bg)' }}>
          <div className="title" style={{ fontWeight: 700 }}>{tr('Regole')}</div>
          <ul className="prose" style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 14 }}>{p.regole.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
        {p.fasi.map((f, i) => (
          <div key={f.titolo} className="card" style={{ background: 'var(--bg)' }}>
            <div className="title" style={{ fontWeight: 700 }}>{tr('Fase {v1} · {titolo}', { v1: i + 1, titolo: f.titolo })} <span className="meta">{tr('({settimane} settimane)', { settimane: f.settimane })}</span></div>
            <p className="prose" style={{ margin: '4px 0', fontSize: 14 }}>{f.obiettivo}</p>
            <p className="prose" style={{ margin: '4px 0', fontSize: 13, color: 'var(--muted)' }}><b>{tr('Per passare avanti:')}</b> {f.passaggio}</p>
            <div className="meta" style={{ fontSize: 13 }}>{tr('A fuoco:')}{' '}{[...new Set(f.fuoco.flat())].map((id) => DRILLS.find((d) => d.id === id)?.nome).join(', ')}
            </div>
            <div className="meta" style={{ fontSize: 13 }}>{tr('In bianco:')}{' '}{[...new Set(f.bianco.flat())].map((id) => DRILLS.find((d) => d.id === id)?.nome).join(', ')}
            </div>
          </div>
        ))}

        <div className="field">
          <label htmlFor="pr-da">{tr('Inizio')}</label>
          <input id="pr-da" type="date" className="input" value={da} onChange={(e) => e.target.value && setDa(e.target.value)} />
        </div>
        <div className="field">
          <span className="label">{tr('Giorni a fuoco')}</span>
          <div className="chips">
            {GIORNI.map((g, i) => (
              <button key={g} type="button" className={`chip-giorno${fuoco.includes(i) ? ' fuoco' : ''}`} aria-pressed={fuoco.includes(i)}
                onClick={() => toggle(fuoco, setFuoco, bianco, setBianco, i)}>{g}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="label">{tr('Giorni in bianco')}</span>
          <div className="chips">
            {GIORNI.map((g, i) => (
              <button key={g} type="button" className={`chip-giorno${bianco.includes(i) ? ' bianco' : ''}`} aria-pressed={bianco.includes(i)}
                onClick={() => toggle(bianco, setBianco, fuoco, setFuoco, i)}>{g}</button>
            ))}
          </div>
        </div>
        <div className="fields-2">
          <div className="field">
            <label htmlFor="pr-of">{tr('Ora a fuoco')}</label>
            <input id="pr-of" type="time" className="input" value={oraFuoco} onChange={(e) => setOraFuoco(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="pr-ob">{tr('Ora in bianco')}</label>
            <input id="pr-ob" type="time" className="input" value={oraBianco} onChange={(e) => setOraBianco(e.target.value)} />
          </div>
        </div>

        <div className="card" style={{ background: 'var(--bg)' }}>
          <div className="title" style={{ fontWeight: 600, marginBottom: 6 }}>
            {sessioni.filter((s) => s.tipo === 'fuoco').length}{' '}{tr('a fuoco ·')}{' '}{sessioni.filter((s) => s.tipo === 'bianco').length}{' '}{tr('in bianco · fino al {v1}', { v1: fmtMedio(fine) })}
          </div>
          <div className="list" style={{ gap: 4, maxHeight: 220, overflowY: 'auto' }}>
            {sessioni.map((s) => (
              <div key={s.data} className="meta" style={{ fontSize: 13, color: 'var(--muted)' }}>
                <span className={`dot ${s.tipo}`} style={{ display: 'inline-block', marginRight: 6 }} />
                {fmtMedio(s.data)} · {s.fase.titolo} · {s.drill.map((d) => d.nome).join(', ')}
              </div>
            ))}
          </div>
        </div>

        {esistenti.length > 0 && (
          <p className="prose" style={{ margin: 0, fontSize: 13 }}>{tr('Il programma è già in calendario ({length} sessioni): verrà sostituito, anche su Google Calendar.', { length: esistenti.length })}</p>
        )}

        <div className="row">
          {esistenti.length > 0 && <button className="btn ghost" onClick={elimina} disabled={occupato}>{tr('Rimuovi')}</button>}
          <div className="spacer" />
          <button className="btn" onClick={onClose}>{tr('Annulla')}</button>
          <button className="btn primary" onClick={crea} disabled={occupato || !sessioni.length}>
            {esistenti.length ? tr('Sostituisci') : tr('Metti in calendario')}
          </button>
        </div>
      </div>
    </Sheet>
  )
}
