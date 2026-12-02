/**
 * Ordine degli stage in gara. La locandina FITDS numera gli stage in un modo,
 * in gara (e nei risultati) spesso l'ordine è diverso. La mappa sta nell'analisi:
 * numero sulla locandina → numero in gara. Senza mappa i numeri coincidono.
 *
 * Le run video e i risultati usano il numero IN GARA (quello del cartello allo stage);
 * lo studio dello stage, il disegno e gli schemi usano il numero della LOCANDINA.
 */
import type { AnalisiGara } from '../db/types'
import { t } from '../i18n/i18n'

type ConOrdine = Pick<AnalisiGara, 'ordineGara'> | null | undefined

/** Numero in gara dello stage n della locandina. */
export function inGara(a: ConOrdine, nLocandina: number): number {
  return a?.ordineGara?.mappa[nLocandina] ?? nLocandina
}

/** Numero sulla locandina dello stage n in gara. */
export function sullaLocandina(a: ConOrdine, nGara: number): number {
  const m = a?.ordineGara?.mappa
  if (!m) return nGara
  for (const [l, g] of Object.entries(m)) if (g === nGara) return Number(l)
  return nGara
}

/** L'ordine in gara è diverso da quello della locandina? */
export function ordineDiverso(a: ConOrdine): boolean {
  const m = a?.ordineGara?.mappa
  return !!m && Object.entries(m).some(([l, g]) => Number(l) !== g)
}

/** Dalla mappa dei risultati (stage risultati → stage locandina) alla mappa dell'analisi (locandina → gara). */
export function daAbbinamento(mappaRisultati: Record<number, number>): Record<number, number> {
  const out: Record<number, number> = {}
  for (const [g, l] of Object.entries(mappaRisultati)) out[l] = Number(g)
  return out
}

/** Etichetta breve: "Stage 5" oppure "Stage 5 · n.2 sulla locandina". */
export function etichettaStage(a: ConOrdine, nGara: number): string {
  const l = sullaLocandina(a, nGara)
  return l === nGara ? t('Stage {nGara}', { nGara }) : t('Stage {nGara} · n.{l} sulla locandina', { nGara, l })
}

/** L'ordine noto per questa gara: quello salvato nell'analisi o, in mancanza, quello ricavato dai risultati. */
export function ordineNoto(
  a: (Pick<AnalisiGara, 'ordineGara'> & { id?: number }) | null | undefined,
  r: { abbinamento?: { analisiId: number; mappa: Record<number, number> } } | null | undefined,
): Pick<AnalisiGara, 'ordineGara'> | null {
  if (a?.ordineGara) return a
  if (a?.id != null && r?.abbinamento && r.abbinamento.analisiId === a.id) return { ordineGara: { mappa: daAbbinamento(r.abbinamento.mappa), fonte: 'risultati' } }
  return a ?? null
}
