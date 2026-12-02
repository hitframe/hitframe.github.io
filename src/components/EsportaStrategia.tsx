/**
 * Condivisione dello studio degli stage: la scheda di uno stage (immagine o PDF), tutta la gara in un PDF,
 * oppure il file per il team che si apre in Hitframe.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { FileJson, FileText, Loader2, Share2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { creaPacchetto } from '../analisi/condividi'
import { chiaveMappa, immagineDisegno } from '../analisi/mappa'
import { inGara } from '../analisi/ordine'
import { leggiScorta, strategie } from '../analisi/schema'
import { db, normalizzaProfilo } from '../db/db'
import type { AnalisiGara } from '../db/types'
import { condividiOScarica, jpegDaNodo, nomeFileDa, pdfDaNodo } from '../lib/esporta'
import { titoloPulito } from '../lib/testo'
import StageScheda, { type DatiScheda } from './StageScheda'
import { Sheet, useToast } from './ui'
import { t } from '../i18n/i18n'

const etichettaProfilo = (p: { divisione: string; classe: string }) => t('{divisione} · classe {classe}', { divisione: p.divisione, classe: p.classe })

/** Lo stage che stai guardando: immagine o PDF. */
export function EsportaStage({ d, onClose }: { d: DatiScheda; onClose: () => void }) {
  const toast = useToast()
  const nodo = useRef<HTMLDivElement>(null)
  const [lavoro, setLavoro] = useState('')
  const nome = nomeFileDa(`${d.gara}-stage-${d.nGara}`)

  async function esegui(tipo: 'jpg' | 'pdf') {
    if (!nodo.current) return
    setLavoro(tipo === 'jpg' ? t('Preparo l’immagine…') : t('Preparo il PDF…'))
    try {
      const blob = tipo === 'jpg' ? await jpegDaNodo(nodo.current) : await pdfDaNodo(nodo.current, { classe: 'per-pdf' })
      const esito = await condividiOScarica(new File([blob], `${nome}.${tipo}`, { type: tipo === 'jpg' ? 'image/jpeg' : 'application/pdf' }), t('Stage {nGara}', { nGara: d.nGara }))
      if (esito === 'scaricato') toast(tipo === 'jpg' ? t('Immagine salvata') : t('PDF salvato'))
    } catch { toast(t('Non riesco a creare il file')) } finally { setLavoro('') }
  }

  return (
    <Sheet title={t('Condividi lo stage {nGara}', { nGara: d.nGara })} onClose={onClose}>
      <div className="form">
        <div className="row">
          <button className="btn primary" onClick={() => esegui('jpg')} disabled={!!lavoro}><Share2 size={18} />{' '}{t('Immagine')}</button>
          <button className="btn" onClick={() => esegui('pdf')} disabled={!!lavoro}><FileText size={18} />{' '}{t('PDF')}</button>
        </div>
        {lavoro && <p className="meta" style={{ margin: 0 }}><Loader2 size={14} className="spin" style={{ verticalAlign: -2 }} /> {lavoro}</p>}
        <div ref={nodo}><StageScheda d={d} /></div>
      </div>
    </Sheet>
  )
}

/** Tutta la gara: PDF con uno stage per pagina, oppure il file da aprire in Hitframe. */
export function EsportaGara({ a, onClose }: { a: AnalisiGara; onClose: () => void }) {
  const toast = useToast()
  const profilo = useLiveQuery(async () => normalizzaProfilo(await db.profilo.get('me')))
  const evento = useLiveQuery(async () => (a.eventoId ? (await db.eventi.get(a.eventoId)) ?? null : null), [a.eventoId])
  const nodo = useRef<HTMLDivElement>(null)
  const [schede, setSchede] = useState<DatiScheda[] | null>(null)
  const [lavoro, setLavoro] = useState('')
  const sez = a.lettura.sezioni[a.sezione] ?? a.lettura.sezioni[0]
  const gara = titoloPulito(evento?.titolo || sez.info.nome || a.nomeFile)
  const studiati = sez.stages.filter((s) => a.schemi?.[chiaveMappa(a.sezione, s.numero)]?.segni?.length).length

  // prepara le schede di tutti gli stage (disegni dal PDF, strategia consigliata sul tuo profilo)
  useEffect(() => {
    if (!profilo) return
    let ok = true
    void (async () => {
      const out: DatiScheda[] = []
      for (const s of sez.stages) {
        const schema = a.schemi?.[chiaveMappa(a.sezione, s.numero)] ?? null
        let img: DatiScheda['img'] = null
        if (a.pdf) img = await immagineDisegno(String(a.id), a.pdf, s.pagina, s.tabellaTopY, s.disegnoTopY).catch(() => null)
        const piani = schema?.segni?.length ? strategie(schema, s, profilo, leggiScorta()) : null
        const piano = piani?.tutte.find((x) => x.stile === piani.consigliata) ?? null
        out.push({ gara, s, nGara: inGara(a, s.numero), img, schema, piano, consigliata: piani?.consigliata, profilo: etichettaProfilo(profilo) })
      }
      out.sort((x, y) => x.nGara - y.nGara)
      if (ok) setSchede(out)
    })()
    return () => { ok = false }
  }, [profilo, a]) // eslint-disable-line react-hooks/exhaustive-deps

  async function pdf() {
    if (!nodo.current) return
    setLavoro(t('Preparo il PDF di tutti gli stage…'))
    try {
      const blob = await pdfDaNodo(nodo.current, { nuovaPagina: true, classe: 'per-pdf' })
      const esito = await condividiOScarica(new File([blob], `${nomeFileDa(gara)}-strategia.pdf`, { type: 'application/pdf' }), gara)
      if (esito === 'scaricato') toast(t('PDF salvato'))
    } catch { toast(t('Non riesco a creare il PDF')) } finally { setLavoro('') }
  }

  async function file() {
    setLavoro(t('Preparo il file per il team…'))
    try {
      const p = await creaPacchetto(a, profilo?.nome ?? '')
      const blob = new Blob([JSON.stringify(p)], { type: 'application/json' })
      const esito = await condividiOScarica(new File([blob], `${nomeFileDa(gara)}-strategia.json`, { type: 'application/json' }), gara)
      if (esito === 'scaricato') toast(t('File salvato'))
    } catch { toast(t('Non riesco a creare il file')) } finally { setLavoro('') }
  }

  return (
    <Sheet title={t('Condividi la strategia di gara')} onClose={onClose}>
      <div className="form">
        <p className="prose" style={{ margin: 0, fontSize: 14 }}>
          {t('{studiati} stage studiati su {length}. Gli stage senza segni compaiono solo con il disegno.', { studiati, length: sez.stages.length })}</p>
        <div className="card" style={{ background: 'var(--bg)' }}>
          <div className="title" style={{ fontWeight: 700 }}><FileText size={16} style={{ verticalAlign: -3 }} />{' '}{t('PDF di tutta la gara')}</div>
          <p className="prose" style={{ margin: '4px 0 10px', fontSize: 13 }}>{t('Uno stage per pagina: disegno con il percorso, strategia consigliata, passo per passo e consigli del coach. Si legge con qualsiasi telefono.')}</p>
          <button className="btn primary" onClick={pdf} disabled={!schede || !!lavoro}>{schede ? t('Crea il PDF') : t('Preparo gli stage…')}</button>
        </div>
        <div className="card" style={{ background: 'var(--bg)' }}>
          <div className="title" style={{ fontWeight: 700 }}><FileJson size={16} style={{ verticalAlign: -3 }} />{' '}{t('File per chi usa Hitframe')}</div>
          <p className="prose" style={{ margin: '4px 0 10px', fontSize: 13 }}>{t('Con locandina, segni degli stage, consigli del coach e ordine in gara. Chi lo apre in')}{' '}<b>{t('Gare → Locandine → Importa dal team')}</b>{' '}{t('ritrova tutto, con i tempi calcolati sul proprio profilo.')}</p>
          <button className="btn" onClick={file} disabled={!!lavoro}>{t('Crea il file')}</button>
        </div>
        {lavoro && <p className="meta" style={{ margin: 0 }}><Loader2 size={14} className="spin" style={{ verticalAlign: -2 }} /> {lavoro}</p>}
        {/* le schede da catturare per il PDF: una per pagina */}
        <div style={{ position: 'absolute', left: -10000, top: 0, width: 760 }} aria-hidden="true">
          <div ref={nodo} className="esporta-gara">{schede?.map((d) => <StageScheda key={d.s.numero} d={d} />)}</div>
        </div>
      </div>
    </Sheet>
  )
}
