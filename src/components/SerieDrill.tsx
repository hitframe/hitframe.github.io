/**
 * Le ripetizioni di un drill riprese in video nello stesso giorno: media, costanza, la più veloce contro la più lenta
 * (dove si perde il tempo) e, se hai segnato le zone, quale ritmo rende di più.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Clapperboard, Gauge } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../db/db'
import type { Corsa } from '../db/types'
import { SEP, t } from '../i18n/i18n'
import { fmt } from '../lib/date'
import { sintesiCorsa } from '../video/corse'

const f2 = (n: number | null | undefined) => (n == null ? '—' : n.toFixed(2).replace('.', SEP))
const somma = (v: number[]) => v.reduce((a, b) => a + b, 0)
const media = (v: number[]) => (v.length ? somma(v) / v.length : null)

interface Rip {
  c: Corsa
  n: number
  tempo: number | null
  primo: number | null
  split: number | null
  parti: Record<'primo' | 'split' | 'transizione' | 'ricarica' | 'movimento', number>
  hf: number | null
}

/** Tempo speso per tipo di intervallo nella run: serve a dire dove la più lenta perde. */
function parti(c: Corsa): Rip['parti'] {
  const p = { primo: c.colpi[0] ?? 0, split: 0, transizione: 0, ricarica: 0, movimento: 0 }
  c.colpi.forEach((x, i) => {
    if (!i) return
    const g = x - c.colpi[i - 1]
    const tipo = c.tipi[i]
    if (tipo === 'split') p.split += g
    else if (tipo === 'transizione') p.transizione += g
    else if (tipo === 'ricarica') p.ricarica += g
    else p.movimento += g // movimento, ricarica in movimento e pause non indicate
  })
  return p
}

const NOMI: Record<keyof Rip['parti'], string> = {
  primo: 'primo colpo', split: 'split', transizione: 'transizioni', ricarica: 'ricariche', movimento: 'movimenti e pause',
}

export default function SerieDrill({ drillId }: { drillId: string }) {
  const corse = useLiveQuery(() => db.corse.filter((c) => c.drillId === drillId).toArray(), [drillId]) ?? []
  const prove = useLiveQuery(() => db.prove.where('drillId').equals(drillId).toArray(), [drillId]) ?? []
  const giorni = useMemo(() => {
    const m = new Map<string, Corsa[]>()
    for (const c of corse) m.set(c.data, [...(m.get(c.data) ?? []), c])
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 8)
  }, [corse])
  const [scelto, setScelto] = useState<string | null>(null)
  if (!giorni.length) return null
  const giorno = scelto && giorni.some(([g]) => g === scelto) ? scelto : giorni[0][0]
  const lista = (giorni.find(([g]) => g === giorno)?.[1] ?? []).sort((a, b) => (a.id ?? 0) - (b.id ?? 0))

  const rip: Rip[] = lista.map((c, i) => {
    const s = sintesiCorsa(c)
    const pr = c.provaId ? prove.find((p) => p.id === c.provaId) : undefined
    return { c, n: i + 1, tempo: c.tempoTimer ?? s.totale, primo: s.primo, split: s.split, parti: parti(c), hf: pr?.hf ?? null }
  })
  const tempi = rip.map((r) => r.tempo).filter((x): x is number => x != null)
  const m = media(tempi)
  const dev = m != null && tempi.length > 1 ? Math.sqrt(somma(tempi.map((x) => (x - m) ** 2)) / (tempi.length - 1)) : null
  const ordinati = [...rip].filter((r) => r.tempo != null).sort((a, b) => a.tempo! - b.tempo!)
  const veloce = ordinati[0]
  const lenta = ordinati[ordinati.length - 1]
  const max = Math.max(...tempi, 0.01)

  // dove perde la più lenta rispetto alla più veloce (stesso numero di colpi, altrimenti il confronto non regge)
  const confrontabile = veloce && lenta && veloce !== lenta && veloce.c.colpi.length === lenta.c.colpi.length
  const perdite = confrontabile
    ? (Object.keys(veloce.parti) as (keyof Rip['parti'])[])
      .map((k) => ({ k, d: lenta.parti[k] - veloce.parti[k] }))
      .filter((x) => x.d > 0.04)
      .sort((a, b) => b.d - a.d)
    : []
  const conHf = rip.filter((r) => r.hf != null)
  const migliorHf = conHf.length >= 2 ? [...conHf].sort((a, b) => b.hf! - a.hf!)[0] : null

  return (
    <section className="card" id="serie">
      <div className="card-title"><span><Clapperboard size={16} style={{ verticalAlign: -2 }} /> {t('Ripetizioni dai video')}</span></div>
      {giorni.length > 1 && (
        <div className="chips" style={{ marginBottom: 10 }}>
          {giorni.map(([g, v]) => (
            <button key={g} type="button" className={`chip${g === giorno ? ' on' : ''}`} onClick={() => setScelto(g)}>{fmt(g, 'd MMM')} · {v.length}</button>
          ))}
        </div>
      )}

      <div className="stats">
        <div className="stat"><div className="v">{rip.length}</div><div className="l">{t('Ripetizioni')}</div></div>
        <div className="stat"><div className="v">{f2(m)}</div><div className="l">{t('Media (s)')}</div></div>
        <div className="stat"><div className="v">{dev != null ? `±${f2(dev)}` : '—'}</div><div className="l">{t('Costanza')}</div></div>
      </div>

      <div className="serie-barre" role="list" aria-label={t('Tempo di ogni ripetizione')}>
        {rip.map((r) => (
          <Link key={r.c.id} to={`/video/run/${r.c.id}`} role="listitem" className={`serie-riga${r === veloce ? ' veloce' : r === lenta && rip.length > 1 ? ' lenta' : ''}`}>
            <span className="n">#{r.n}</span>
            <span className="barra"><span style={{ width: `${r.tempo ? (r.tempo / max) * 100 : 0}%` }} /></span>
            <span className="v">{f2(r.tempo)}</span>
            <span className="hf">{r.hf != null ? `HF ${f2(r.hf)}` : ''}</span>
          </Link>
        ))}
      </div>
      <div className="meta" style={{ marginTop: 6 }}>
        {t('Primo colpo medio {p} · split medio {s}', { p: f2(media(rip.map((r) => r.primo).filter((x): x is number => x != null))), s: f2(media(rip.map((r) => r.split).filter((x): x is number => x != null))) })}
      </div>

      {rip.length >= 2 && veloce && lenta && veloce !== lenta && (
        <div className="serie-analisi">
          <Gauge size={16} color="var(--accent)" />
          <div>
            <b>{t('La più lenta (#{l}) perde {d} s sulla più veloce (#{v}).', { l: lenta.n, v: veloce.n, d: f2(lenta.tempo! - veloce.tempo!) })}</b>{' '}
            {!confrontabile
              ? t('Hanno un numero di colpi diverso: controlla che i colpi rilevati siano giusti.')
              : perdite.length
                ? t('Il tempo se ne va in: {elenco}.', { elenco: perdite.slice(0, 3).map((x) => `${t(NOMI[x.k])} +${f2(x.d)} s`).join(', ') })
                : t('La differenza è distribuita su tutta la run: nessun punto debole preciso.')}
            {dev != null && m != null && (
              <> {dev / m < 0.04 ? t('Serie molto costante: puoi alzare il ritmo.') : dev / m < 0.08 ? t('Costanza buona.') : t('Tempi molto diversi tra le ripetizioni: lavora su un ritmo ripetibile prima di spingere.')}</>
            )}
            {migliorHf && (
              <> {migliorHf === veloce
                ? t('La più veloce ha anche l’HF più alto ({hf}): il ritmo regge la precisione.', { hf: f2(migliorHf.hf) })
                : t('L’HF più alto è della #{n} ({hf} in {s} s), non della più veloce: a quel ritmo rendi di più.', { n: migliorHf.n, hf: f2(migliorHf.hf), s: f2(migliorHf.tempo) })}</>
            )}
            {!conHf.length && <> {t('Segna le zone sulle prove (A, C, D, Miss) per sapere quale ritmo rende di più.')}</>}
          </div>
        </div>
      )}
    </section>
  )
}
