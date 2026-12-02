import type { AnalisiGara } from '../db/types'
import { leggiDateGara } from '../analisi/date'
import { analizza, type RisultatoGara } from '../risultati/motore'
import { punteggioReale } from '../risultati/reale'
import { t as tx, SEP } from '../i18n/i18n'

export type Corso = 'Short' | 'Medium' | 'Long'

export interface PuntoGara {
  id: number
  gara: string
  breve: string
  data: string
  pct: number
  reale: number // punteggio reale (100 = GM in forma), indipendente da chi c'era
  realePrecisione: number | null
  realeVelocita: number | null
  forzaCampo: number // vincitore sulla stessa scala
  livelloCampo: string
  pos: number
  tot: number
  posClasse: number
  totClasse: number
  /** la gara ha il Verify: A, C, D e miss sono noti */
  verify: boolean
  aPct: number
  aPctTop10: number
  precisione: number
  precisioneTop10: number
  tempoRel: number // tuo tempo / tempo medio dei primi 10 (sotto 1 = più veloce)
  mancati100: number // mancati ogni 100 colpi
  mancati100Top10: number
  ns: number
  pe: number
  costoErrori: number // punti gara persi per mancati, no-shoot, procedure
  puntiVincitore: number
  perCorso: Partial<Record<Corso, { pct: number; n: number }>>
}

const abbrevia = (g: string) => g
  .replace(/CAMPIONATO/gi, tx('Camp.')).replace(/NATIONAL/gi, tx('Naz.')).replace(/ITALIANO|ITALIAN/gi, tx('Ita')).replace(/FEDERALE/gi, tx('Fed.'))
  .replace(/PROVA/gi, 'prova').replace(/TROFEO/gi, tx('Trofeo')).replace(/\s+-\s+.*$/, '').replace(/\s+/g, ' ').trim().slice(0, 26)

/** Tipo di corso dal libretto abbinato, se c'è. */
export function tipiDaLibretto(r: RisultatoGara, analisi: AnalisiGara[]): Record<number, Corso> | undefined {
  const an = r.abbinamento ? analisi.find((a) => a.id === r.abbinamento!.analisiId) : analisi.find((a) => {
    const sez = a.lettura.sezioni[a.sezione] ?? a.lettura.sezioni[0]
    const d = sez && leggiDateGara(sez.info.date)
    return d && r.data >= d.inizio && r.data <= d.fine
  })
  if (!an || !r.abbinamento) return undefined
  const sez = an.lettura.sezioni[an.sezione] ?? an.lettura.sezioni[0]
  const t: Record<number, Corso> = {}
  for (const [rn, bn] of Object.entries(r.abbinamento.mappa)) { const st = sez?.stages.find((z) => z.numero === bn); if (st) t[+rn] = st.tipo }
  return t
}

export function puntiGara(risultati: RisultatoGara[], analisi: AnalisiGara[]): PuntoGara[] {
  return [...risultati].sort((a, b) => a.data.localeCompare(b.data)).map((r) => {
    const a = analizza(r, tipiDaLibretto(r, analisi))
    const re = punteggioReale(r)
    const top10 = r.concorrenti.slice(0, 10)
    let mi10 = 0, h10 = 0
    for (const c of top10) for (const s of Object.values(c.stages)) { mi10 += s.MI ?? 0; h10 += (s.A ?? 0) + (s.C ?? 0) + (s.D ?? 0) + (s.MI ?? 0) }
    const perCorso: PuntoGara['perCorso'] = {}
    for (const s of a.stages) {
      const x = (perCorso[s.corso] ??= { pct: 0, n: 0 })
      x.pct += re?.stages.find((z) => z.n === s.n)?.indice ?? s.s.pct; x.n++
    }
    for (const k of Object.keys(perCorso) as Corso[]) perCorso[k]!.pct /= perCorso[k]!.n
    return {
      id: r.id!, gara: r.gara, breve: abbrevia(r.gara), data: r.data,
      pct: a.base.pct, pos: a.base.pos, verify: r.conVerify,
      reale: re?.indice ?? a.base.pct, realePrecisione: re?.precisione ?? null, realeVelocita: re?.velocita ?? null,
      forzaCampo: re?.forza ?? 100, livelloCampo: re?.livello ?? 'medio', tot: a.totale, posClasse: a.posClasse, totClasse: a.totClasse,
      aPct: a.mio.aPct, aPctTop10: a.top10.aPct, precisione: a.mio.precisione, precisioneTop10: a.top10.precisione,
      tempoRel: a.top10.tempo ? a.mio.tempo / a.top10.tempo : 1,
      mancati100: a.colpiTot ? (a.tot.MI / a.colpiTot) * 100 : 0,
      mancati100Top10: h10 ? (mi10 / h10) * 100 : 0,
      ns: a.tot.NS, pe: a.tot.PE,
      costoErrori: a.stages.reduce((x, s) => x + s.guadagnoErrori, 0),
      puntiVincitore: a.vincitore.punti,
      perCorso,
    }
  })
}

/** Pendenza della retta dei minimi quadrati (unità per gara). */
export function pendenza(y: number[]): number {
  const n = y.length
  if (n < 2) return 0
  const mx = (n - 1) / 2, my = y.reduce((a, b) => a + b, 0) / n
  let num = 0, den = 0
  y.forEach((v, i) => { num += (i - mx) * (v - my); den += (i - mx) ** 2 })
  return den ? num / den : 0
}

export interface Giudizio { titolo: string; testo: string; tipo: 'forte' | 'debole' }

export function puntiForzaDebolezza(p: PuntoGara[]): Giudizio[] {
  if (!p.length) return []
  const out: Giudizio[] = []
  const m = (f: (x: PuntoGara) => number) => p.reduce((a, x) => a + f(x), 0) / p.length
  const n = p.length
  const veloce = p.filter((x) => x.tempoRel < 1).length
  const tr = m((x) => x.tempoRel)
  if (veloce >= Math.ceil(n / 2)) out.push({ tipo: 'forte', titolo: tx('Velocità'), testo: tx('Più veloce della media dei primi 10 in {veloce} gare su {n} (in media {v2}% di tempo in meno).', { veloce, n, v2: Math.round((1 - tr) * 100) }) })
  else if (tr > 1.08) out.push({ tipo: 'debole', titolo: tx('Velocità'), testo: tx('In media il {v0}% più lento dei primi 10: movimento e transizioni sono il margine da recuperare.', { v0: Math.round((tr - 1) * 100) }) })
  // A e miss solo dalle gare con il Verify: senza, i colpi non si conoscono
  const pv = p.filter((x) => x.verify), nv = pv.length
  const mv = (f: (x: PuntoGara) => number) => pv.reduce((a, x) => a + f(x), 0) / Math.max(1, nv)
  if (nv) {
    const gapA = mv((x) => x.aPctTop10 - x.aPct)
    if (gapA > 0.03) out.push({ tipo: 'debole', titolo: tx('Zone A'), testo: tx('Colpi in A al {v0}% contro il {v1}% dei primi 10: è il distacco più costante.', { v0: Math.round(mv((x) => x.aPct) * 100), v1: Math.round(mv((x) => x.aPctTop10) * 100) }) })
    else if (gapA < 0) out.push({ tipo: 'forte', titolo: tx('Zone A'), testo: tx('Precisione in A pari o migliore dei primi 10 ({v0}%).', { v0: Math.round(mv((x) => x.aPct) * 100) }) })
    const mi = mv((x) => x.mancati100), mi10 = mv((x) => x.mancati100Top10)
    const costo = pv.reduce((a, x) => a + x.costoErrori, 0)
    if (mi > mi10 * 1.2 && mi > 0.8) out.push({ tipo: 'debole', titolo: tx('Miss'), testo: tx('{v0} miss ogni 100 colpi contro {v1} dei primi 10. In {nv} gare ti sono costati {v3} punti gara.', { v0: mi.toFixed(1).replace('.', SEP), v1: mi10.toFixed(1).replace('.', SEP), nv, v3: costo.toFixed(0) }) })
    else if (mi <= mi10) out.push({ tipo: 'forte', titolo: tx('Miss'), testo: tx('Miss sotto la media dei primi 10 ({v0} ogni 100 colpi).', { v0: mi.toFixed(1).replace('.', SEP) }) })
  }
  // Tendenze nel tempo
  if (n >= 3) {
    const pr = pendenza(p.map((x) => x.reale))
    if (pr > 0.5) out.push({ tipo: 'forte', titolo: tx('Livello in crescita'), testo: tx('Il punteggio reale sale di circa {v0} a gara: dal {v1} al {v2}, al netto di chi c\'era in gara.', { v0: pr.toFixed(1).replace('.', SEP), v1: p[0].reale.toFixed(1).replace('.', SEP), v2: p[n - 1].reale.toFixed(1).replace('.', SEP) }) })
    else if (pr < -0.5) out.push({ tipo: 'debole', titolo: tx('Livello in calo'), testo: tx('Il punteggio reale scende di circa {v0} a gara, al netto della forza del campo.', { v0: (-pr).toFixed(1).replace('.', SEP) }) })
    const pt = pendenza(p.map((x) => x.tempoRel))
    const pa = nv >= 3 ? pendenza(pv.map((x) => x.aPct)) : 0, pm = nv >= 3 ? pendenza(pv.map((x) => x.mancati100)) : 0
    if (pa > 0.01) out.push({ tipo: 'forte', titolo: tx('Precisione in crescita'), testo: tx('Le A salgono di circa {v0} punti a gara: dal {v1}% al {v2}%.', { v0: Math.round(pa * 100), v1: Math.round(pv[0].aPct * 100), v2: Math.round(pv[nv - 1].aPct * 100) }) })
    if (pm < -0.15) out.push({ tipo: 'forte', titolo: tx('Meno miss'), testo: tx('Da {v0} a {v1} miss ogni 100 colpi.', { v0: pv[0].mancati100.toFixed(1).replace('.', SEP), v1: pv[nv - 1].mancati100.toFixed(1).replace('.', SEP) }) })
    if (pt > 0.02 && pa > 0) out.push({ tipo: 'debole', titolo: tx('Velocità in calo'), testo: tx('Stai guadagnando precisione ma perdi tempo: dal {v0} al {v1} rispetto ai primi 10 (100 = loro media). Ora che le A tengono, rialza il ritmo.', { v0: Math.round(p[0].tempoRel * 100), v1: Math.round(p[n - 1].tempoRel * 100) }) })
    else if (pt > 0.02) out.push({ tipo: 'debole', titolo: tx('Velocità in calo'), testo: tx('Tempo relativo ai primi 10 in aumento gara dopo gara.') })
  }
  const corsi: Corso[] = ['Short', 'Medium', 'Long']
  const perCorso = corsi.map((c) => {
    let s = 0, k = 0
    for (const x of p) { const v = x.perCorso[c]; if (v) { s += v.pct * v.n; k += v.n } }
    return { c, pct: k ? s / k : 0, k }
  }).filter((x) => x.k >= 2)
  if (perCorso.length >= 2) {
    const ord = [...perCorso].sort((a, b) => b.pct - a.pct)
    const nome = (c: Corso) => (c === 'Short' ? 'corti' : c === 'Medium' ? 'medi' : 'lunghi')
    if (ord[0].pct - ord[ord.length - 1].pct > 3) {
      out.push({ tipo: 'forte', titolo: tx('Stage {v0}', { v0: nome(ord[0].c) }), testo: tx('Il tuo terreno: {v0} di punteggio reale medio su {k} stage.', { v0: ord[0].pct.toFixed(1).replace('.', SEP), k: ord[0].k }) })
      out.push({ tipo: 'debole', titolo: tx('Stage {v0}', { v0: nome(ord[ord.length - 1].c) }), testo: tx('{v0} di punteggio reale medio su {k} stage: qui perdi di più.', { v0: ord[ord.length - 1].pct.toFixed(1).replace('.', SEP), k: ord[ord.length - 1].k }) })
    }
  }
  return out
}
