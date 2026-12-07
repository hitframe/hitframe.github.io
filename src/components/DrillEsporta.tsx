import { useLiveQuery } from 'dexie-react-hooks'
import { Download, FileText, Share2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { ISTRUZIONI, type Istruzioni } from '../allenamento/schemi'
import { obiettivoPer, type Drill } from '../allenamento/drills'
import { fmtHf, fmtS } from '../analisi/motore'
import { db, normalizzaProfilo } from '../db/db'
import type { DrillPersonale } from '../db/types'
import { fmtLungo, oggiKey } from '../lib/date'
import { DrillSchema } from './DrillSchema'
import { correzioneDrill, simula, useRealiDrill } from './DrillSimulazione'
import { useCorrezioneVideo } from '../analisi/useCorrezione'
import { Sheet, useToast } from './ui'
import { t as tr } from '../i18n/i18n'

/** Scheda del drill da condividere: disegno, spiegazione e simulazione con il profilo. */
export default function DrillEsporta({ d, personale, onClose }: { d: Drill; personale?: DrillPersonale; onClose: () => void }) {
  const toast = useToast()
  const profilo = useLiveQuery(async () => normalizzaProfilo(await db.profilo.get('me')))
  const nodo = useRef<HTMLDivElement>(null)
  const [lavoro, setLavoro] = useState(false)
  const reali = useRealiDrill(d.id, d.colpi)
  const gara = useCorrezioneVideo()
  if (!profilo) return null
  const ist: Partial<Istruzioni> | undefined = personale
    ? { allestimento: personale.allestimento, passi: personale.passi, attenzione: personale.attenzione, schema: personale.schema }
    : ISTRUZIONI[d.id]
  const sim = d.modalita === 'fuoco' ? simula(ist?.schema, profilo, d.colpi) : null
  const f = sim ? correzioneDrill(reali, sim[sim.consiglio.scelta].tempo, gara).fattore : 1
  const ob = d.personale ? personale?.obiettivo ?? null : obiettivoPer(d, profilo.classe)
  const nomeFile = `hitframe-${d.nome.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

  async function immagine(condividi: boolean) {
    if (!nodo.current) return
    setLavoro(true)
    try {
      const { toJpeg } = await import('html-to-image')
      const url = await toJpeg(nodo.current, { quality: 0.92, pixelRatio: 2, backgroundColor: '#ffffff' })
      if (condividi && navigator.canShare) {
        const blob = await (await fetch(url)).blob()
        const file = new File([blob], `${nomeFile}.jpg`, { type: 'image/jpeg' })
        if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: d.nome }); return }
      }
      const a = document.createElement('a')
      a.href = url; a.download = `${nomeFile}.jpg`
      document.body.appendChild(a); a.click(); a.remove()
      toast(tr('Immagine salvata'))
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast(tr('Non riesco a creare l’immagine'))
    } finally { setLavoro(false) }
  }

  // window.print() non funziona nell'app installata su iPhone: il PDF si costruisce qui.
  async function pdf() {
    if (!nodo.current) return
    setLavoro(true)
    try {
      const [{ toCanvas }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')])
      // copia fuori schermo a larghezza "da foglio", col disegno più contenuto
      const radice = nodo.current.cloneNode(true) as HTMLDivElement
      radice.classList.add('per-pdf')
      document.body.appendChild(radice)
      let tela: HTMLCanvasElement, tagli: number[] = []
      try {
        tela = await toCanvas(radice, { pixelRatio: 2, backgroundColor: '#ffffff', style: { position: 'static', left: '0' } })
        // punti dove si può andare a pagina senza tagliare un blocco
        const top0 = radice.getBoundingClientRect().top, scala = tela.height / radice.offsetHeight
        tagli = [...radice.children].map((c) => Math.round((c.getBoundingClientRect().top - top0) * scala)).filter((t) => t > 0)
      } finally { radice.remove() }
      const doc = new jsPDF({ unit: 'mm', format: 'a4' })
      const M = 10, W = 210 - 2 * M, H = 297 - 2 * M
      const pxPerMm = tela.width / W
      const altPag = Math.floor(H * pxPerMm)
      if (tela.height > altPag && tela.height <= altPag * 1.3) {
        // poco più di una pagina: si rimpicciolisce e sta tutto in un foglio
        const w = W * altPag / tela.height
        doc.addImage(tela.toDataURL('image/jpeg', 0.92), 'JPEG', M + (W - w) / 2, M, w, H)
      } else for (let y = 0, i = 0; y < tela.height; i++) {
        let h = Math.min(altPag, tela.height - y)
        if (y + h < tela.height) {
          const t = tagli.filter((t) => t > y + altPag * 0.3 && t <= y + altPag).pop()
          if (t) h = t - y
        }
        const pezzo = document.createElement('canvas')
        pezzo.width = tela.width; pezzo.height = h
        const ctx = pezzo.getContext('2d')!
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, pezzo.width, h)
        ctx.drawImage(tela, 0, y, tela.width, h, 0, 0, tela.width, h)
        if (i) doc.addPage()
        doc.addImage(pezzo.toDataURL('image/jpeg', 0.92), 'JPEG', M, M, W, h / pxPerMm)
        y += h
      }
      const blob = doc.output('blob')
      const file = new File([blob], `${nomeFile}.pdf`, { type: 'application/pdf' })
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: d.nome }); return } catch (e) {
          // se è passato troppo tempo dal tocco, iOS rifiuta la condivisione: si scarica il file
          if ((e as Error).name === 'AbortError') return
        }
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = file.name
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      toast(tr('PDF salvato'))
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast(tr('Non riesco a creare il PDF'))
    } finally { setLavoro(false) }
  }

  return (
    <Sheet title={tr('Esporta il drill')} onClose={onClose}>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn primary" onClick={() => immagine(true)} disabled={lavoro}><Share2 size={18} />{' '}{tr('Condividi immagine')}</button>
        <button className="btn" onClick={() => immagine(false)} disabled={lavoro}><Download size={18} />{' '}{tr('JPEG')}</button>
        <button className="btn" onClick={pdf} disabled={lavoro}><FileText size={18} />{' '}{tr('PDF')}</button>
      </div>
      <div className="scheda-export" ref={nodo}>
        <div className="se-testa">
          <div>
            <div className="se-kicker">{tr(d.categoria)} · {d.modalita === 'fuoco' ? tr('a fuoco') : tr('in bianco')}</div>
            <div className="se-titolo">{d.nome}</div>
          </div>
          <div className="se-marchio"><span>{tr('Hit')}</span>{tr('frame')}</div>
        </div>
        {d.descrizione && <p className="se-descr">{d.descrizione}</p>}
        <div className="se-dati">
          <div><b>{tr('Distanza')}</b>{d.distanza || '—'}</div>
          <div><b>{tr('Bersagli')}</b>{d.bersagli || '—'}</div>
          <div><b>{d.modalita === 'bianco' ? tr('Azioni') : tr('Colpi')}</b>{d.colpi}</div>
          <div><b>{tr('Partenza')}</b>{d.partenza || '—'}</div>
          {ob ? <div><b>{tr('Obiettivo')}{' '}{d.personale ? '' : `classe ${profilo.classe}`}</b>{fmtS(ob)}</div> : null}
        </div>
        {!!ist?.schema?.elementi.length && <div className="se-disegno"><DrillSchema schema={ist.schema} titolo={d.nome} /></div>}
        {ist?.allestimento && <><div className="se-sez">{tr('Allestimento')}</div><p>{ist.allestimento}</p></>}
        {!!ist?.passi?.length && <><div className="se-sez">{tr('Esecuzione')}</div><ol>{ist.passi.map((p, i) => <li key={i}>{p}</li>)}</ol></>}
        {!!ist?.attenzione?.length && <><div className="se-sez">{tr('Attenzione a')}</div><ul>{ist.attenzione.map((p, i) => <li key={i}>{p}</li>)}</ul></>}
        {sim && (
          <>
            <div className="se-sez">{tr('Simulazione con il profilo di')}{' '}{profilo.nome || tr('tiratore')} ({profilo.classe})</div>
            <div className="se-sim">
              {(['aggressivo', 'conservativo'] as const).map((x) => (
                <div key={x} className={sim.consiglio.scelta === x ? 'vince' : ''}>
                  <b>{x}</b><span className="t">{fmtS(sim[x].tempo * f)}</span><span>{tr('HF {v1}', { v1: fmtHf(sim[x].hf / f) })}</span>
                </div>
              ))}
            </div>
            <p style={{ marginTop: 6 }}>{sim.consiglio.testo}</p>
          </>
        )}
        <div className="se-piede">{profilo.nome ? `${profilo.nome} · ` : ''}{profilo.divisione} · {fmtLungo(oggiKey())}</div>
      </div>
    </Sheet>
  )
}
