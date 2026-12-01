/**
 * Esportazione di schede: immagine JPEG e PDF A4 costruiti nell'app (window.print non va nella PWA su iPhone),
 * poi condivisi con il menu del telefono o scaricati.
 */

/** Condivide un file con il menu del telefono; se non si può, lo scarica. */
export async function condividiOScarica(file: File, titolo: string): Promise<'condiviso' | 'scaricato' | 'annullato'> {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: titolo }); return 'condiviso' } catch (e) {
      if ((e as Error).name === 'AbortError') return 'annullato'
      // troppo tempo dal tocco: iOS rifiuta la condivisione, si scarica
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url; a.download = file.name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'scaricato'
}

export async function jpegDaNodo(nodo: HTMLElement): Promise<Blob> {
  const { toJpeg } = await import('html-to-image')
  const url = await toJpeg(nodo, { quality: 0.92, pixelRatio: 2, backgroundColor: '#ffffff' })
  return (await fetch(url)).blob()
}

/**
 * PDF A4 da un nodo: si cattura una copia fuori schermo larga come un foglio.
 * I figli diretti sono i blocchi da non tagliare; con nuovaPagina ogni figlio inizia una pagina.
 */
export async function pdfDaNodo(nodo: HTMLElement, opz: { larghezza?: number; nuovaPagina?: boolean; classe?: string } = {}): Promise<Blob> {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')])
  const copia = nodo.cloneNode(true) as HTMLElement
  if (opz.classe) copia.classList.add(opz.classe)
  Object.assign(copia.style, { position: 'fixed', left: '-10000px', top: '0', width: `${opz.larghezza ?? 760}px`, maxWidth: 'none' })
  document.body.appendChild(copia)
  // le immagini della copia devono essere caricate prima della cattura
  await Promise.all([...copia.querySelectorAll('img')].map((i) => (i.complete ? null : new Promise((ok) => { i.onload = ok; i.onerror = ok }))))
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const M = 10, W = 210 - 2 * M, H = 297 - 2 * M
  try {
    const blocchi = opz.nuovaPagina ? [...copia.children] as HTMLElement[] : [copia]
    let prima = true
    for (const blocco of blocchi) {
      const tela = await toCanvas(blocco, { pixelRatio: 2, backgroundColor: '#ffffff', style: { position: 'static', left: '0', margin: '0' }, width: blocco.offsetWidth })
      const top0 = blocco.getBoundingClientRect().top, scala = tela.height / blocco.offsetHeight
      const tagli = [...blocco.children].map((c) => Math.round((c.getBoundingClientRect().top - top0) * scala)).filter((t) => t > 0)
      const pxPerMm = tela.width / W
      const altPag = Math.floor(H * pxPerMm)
      if (tela.height > altPag && tela.height <= altPag * 1.25) {
        // poco più di una pagina: si rimpicciolisce e sta in un foglio
        if (!prima) doc.addPage()
        const w = W * altPag / tela.height
        doc.addImage(tela.toDataURL('image/jpeg', 0.9), 'JPEG', M + (W - w) / 2, M, w, H)
        prima = false
        continue
      }
      for (let y = 0; y < tela.height;) {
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
        if (!prima) doc.addPage()
        doc.addImage(pezzo.toDataURL('image/jpeg', 0.9), 'JPEG', M, M, W, h / pxPerMm)
        prima = false
        y += h
      }
    }
  } finally { copia.remove() }
  return doc.output('blob')
}

export const nomeFileDa = (s: string) => `hitframe-${s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
