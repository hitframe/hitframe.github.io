/**
 * Scheda di uno stage da condividere: disegno con i segni, strategia passo per passo e consigli del coach.
 * Statica (nessun tocco): serve per immagine e PDF. I figli diretti sono i blocchi che il PDF non taglia.
 */
import { TIPI_BERSAGLIO } from '../analisi/mappa'
import { fmtHf, fmtS } from '../analisi/motore'
import { etichetteSegni, NOMI_STILE, type SchemaStage, type Segno, type Stile, type Strategia } from '../analisi/schema'
import type { StageLetto } from '../analisi/tipi'
import { t } from '../i18n/i18n'

export interface DatiScheda {
  gara: string
  s: StageLetto
  nGara: number
  img: { url: string; w: number; h: number } | null
  schema: SchemaStage | null
  piano: Strategia | null
  consigliata?: Stile
  profilo: string
}

function Disegno({ img, segni }: { img: NonNullable<DatiScheda['img']>; segni: Segno[] }) {
  const et = etichetteSegni(segni)
  const punti = segni.filter((x) => x.k !== 'bers')
  const linee: { a: Segno; b: Segno }[] = []
  let corrente = segni.find((x) => x.k === 'P')
  for (const x of segni) {
    if (x.k === 'pos') corrente = x
    else if (x.k === 'bers' && corrente) linee.push({ a: corrente, b: x })
  }
  return (
    <div className="ss-disegno" style={{ aspectRatio: `${img.w} / ${img.h}` }}>
      <img src={img.url} alt="" />
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
        {/* attributi espliciti: la cattura in immagine non applica le classi CSS agli SVG */}
        {linee.map((l, i) => <line key={i} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} stroke="rgba(20,20,8,.4)" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />)}
        {punti.length > 1 && <polyline points={punti.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#141408" strokeWidth={3} strokeDasharray="8 6" vectorEffect="non-scaling-stroke" />}
      </svg>
      {segni.map((x, i) => (
        <span key={i} className={`segno ${x.k}${x.k === 'bers' && TIPI_BERSAGLIO[x.tipo ?? 'carta'].metallo ? ' metallo' : ''}${x.vis && x.vis !== 'piena' ? ' parz' : ''}${x.mov ? ' mov' : ''}`}
          style={{ left: `${x.x / 10}%`, top: `${x.y / 10}%` }}>{et[i]}</span>
      ))}
    </div>
  )
}

export default function StageScheda({ d }: { d: DatiScheda }) {
  const { s, piano, schema } = d
  const coach = (piano && schema?.coach?.[piano.stile]) || []
  return (
    <div className="scheda-export scheda-stage">
      <div>
        <div className="se-testa">
          <div>
            <div className="se-kicker">{d.gara}</div>
            <div className="se-titolo">{t('Stage {nGara}', { nGara: d.nGara })}</div>
            {d.nGara !== s.numero && <div className="se-kicker" style={{ marginTop: 2 }}>{t('n.{numero} sulla locandina', { numero: s.numero })}</div>}
          </div>
          <div className="se-marchio"><span>{t('Hit')}</span>{t('frame')}</div>
        </div>
        <div className="se-dati">
          <div><b>{t('Tipo')}</b>{s.tipo}</div>
          <div><b>{t('Colpi minimi')}</b>{t('{colpi} · {puntiMax} punti', { colpi: s.colpi, puntiMax: s.puntiMax })}</div>
          {s.posizionePartenza && <div><b>{t('Partenza')}</b>{s.posizionePartenza}</div>}
          {s.prontoArma && <div><b>{t('Pronto arma')}</b>{s.prontoArma}</div>}
        </div>
      </div>

      {d.img && (
        <div className="se-disegno">
          <Disegno img={d.img} segni={schema?.segni ?? []} />
        </div>
      )}

      {piano && (
        <div>
          <div className="se-sez">{t('Strategia {v1}', { v1: NOMI_STILE[piano.stile].toLowerCase() })}{piano.stile === d.consigliata ? t(' ★ consigliata') : ''}</div>
          <div className="se-sim" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <div><b>{t('Tempo stimato')}</b><span className="t">{fmtS(piano.tempo)}</span></div>
            <div><b>{t('Hit factor')}</b><span className="t">{fmtHf(piano.hf)}</span></div>
            <div><b>{t('Ricariche')}</b><span className="t">{piano.ricariche.length}</span></div>
          </div>
        </div>
      )}

      {piano && piano.stringhe.length > 0 && (
        <div>
          <div className="se-sez">{t('Stringhe')}</div>
          <ul>{piano.stringhe.map((x) => <li key={x.n}><b>{x.n}</b>{' '}{t('· {testo} ({colpi} colpi)', { testo: x.testo, colpi: x.colpi })}</li>)}</ul>
        </div>
      )}

      {piano && (
        <div>
          <div className="se-sez">{t('Passo per passo')}</div>
          <ol>{piano.passi.map((x, i) => <li key={i}><b>{x.titolo}</b>{x.dettaglio ? ` – ${x.dettaglio}` : ''} <span style={{ color: '#888' }}>({fmtS(x.tempo)})</span></li>)}</ol>
        </div>
      )}

      {piano && piano.consigli.length > 0 && (
        <div>
          <div className="se-sez">{t('Attenzione')}</div>
          <ul>{piano.consigli.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
      )}

      {coach.length > 0 && (
        <div>
          <div className="se-sez">{t('Il coach')}</div>
          <ol>{coach.map((c, i) => <li key={i}>{c}</li>)}</ol>
        </div>
      )}

      {!schema?.segni?.length && (
        <div><p style={{ color: '#888' }}>{t('Stage non ancora studiato: mancano i segni sul disegno.')}</p></div>
      )}

      <div className="se-piede">{t('Tempi stimati sul profilo {profilo}. Studio dello stage fatto con Hitframe · hitframe.github.io', { profilo: d.profilo })}</div>
    </div>
  )
}
