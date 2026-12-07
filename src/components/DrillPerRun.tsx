/** Scelta del drill di una run video (con i suggeriti in cima) e creazione di un drill nuovo direttamente dalla run. */
import { useLiveQuery } from 'dexie-react-hooks'
import { CheckCircle2, Circle, Plus, Search, Sparkles, Star } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { CATEGORIE_DRILL, type CategoriaDrill, type Drill } from '../allenamento/drills'
import { idPersonale, tuttiDrill } from '../allenamento/servizi'
import { db } from '../db/db'
import type { Corsa, DrillPersonale } from '../db/types'
import { t } from '../i18n/i18n'
import { usePreferiti } from '../lib/preferiti'
import { descriviSequenza, suggerisciDrill } from '../video/drillRun'
import { Segmented, Sheet } from './ui'

type Filtro = 'suggeriti' | 'tutti' | 'preferiti' | 'miei'

export function SceltaDrillRun({ c, scelto, dellaSessione, onScegli, onCrea, onClose }: {
  c: Pick<Corsa, 'colpi' | 'partenzaStandard'>
  scelto: string | null
  dellaSessione: string[]
  onScegli: (id: string | null) => void
  onCrea: () => void
  onClose: () => void
}) {
  const personali = useLiveQuery(() => db.drillPersonali.toArray()) ?? []
  const { isPreferito } = usePreferiti()
  const tutti = useMemo(() => tuttiDrill(personali).filter((d) => d.modalita === 'fuoco'), [personali])
  const suggeriti = useMemo(() => suggerisciDrill(c, tutti, dellaSessione), [c, tutti, dellaSessione])
  const [filtro, setFiltro] = useState<Filtro>(suggeriti.length || dellaSessione.length ? 'suggeriti' : 'tutti')
  const [cerca, setCerca] = useState('')
  const mieiId = new Set(personali.map((p) => idPersonale(p.id!)))
  const n = c.colpi.length

  const base: Drill[] = filtro === 'suggeriti'
    ? [...suggeriti.map((s) => s.drill), ...tutti.filter((d) => dellaSessione.includes(d.id) && !suggeriti.some((s) => s.drill.id === d.id))]
    : tutti
  const lista = base
    .filter((d) => filtro !== 'preferiti' || isPreferito(d.id))
    .filter((d) => filtro !== 'miei' || mieiId.has(d.id))
    .filter((d) => !cerca.trim() || d.nome.toLowerCase().includes(cerca.trim().toLowerCase()) || t(d.categoria).toLowerCase().includes(cerca.trim().toLowerCase()))
    .sort((a, b) => (filtro === 'suggeriti' ? 0 : Number(b.colpi === n) - Number(a.colpi === n) || a.nome.localeCompare(b.nome)))

  const scegli = (id: string | null) => { onScegli(id); onClose() }

  return (
    <Sheet title={t('Che drill hai fatto?')} onClose={onClose}>
      <div className="form">
        <button type="button" className="item" onClick={() => { onClose(); onCrea() }} style={{ borderColor: 'var(--accent)' }}>
          <Plus size={20} color="var(--accent)" />
          <div style={{ flex: 1, textAlign: 'left' }}>
            <div className="title">{t('Crea un drill da questa run')}</div>
            <div className="meta">{t('{n} colpi con la sequenza che hai indicato: le prossime run di questo drill si etichettano da sole.', { n })}</div>
          </div>
        </button>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <Search size={18} color="var(--muted)" />
          <input className="input" style={{ flex: 1 }} value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder={t('Cerca per nome o categoria')} aria-label={t('Cerca drill')} />
        </div>
        <Segmented<Filtro> label={t('Mostra')} value={filtro} onChange={setFiltro}
          options={[{ value: 'suggeriti', label: t('Suggeriti') }, { value: 'tutti', label: t('Tutti') }, { value: 'preferiti', label: t('Preferiti') }, { value: 'miei', label: t('Miei') }]} />
        <div className="list" style={{ maxHeight: '46vh', overflowY: 'auto' }}>
          {lista.length === 0 && (
            <div className="meta" style={{ padding: 8 }}>
              {filtro === 'suggeriti' ? t('Nessun drill con {n} colpi e questi tempi: crealo dalla run o guarda tra tutti.', { n }) : t('Nessun drill trovato.')}
            </div>
          )}
          {lista.map((d) => {
            const on = scelto === d.id
            const sugg = suggeriti.find((s) => s.drill.id === d.id)
            return (
              <button key={d.id} type="button" className="item" onClick={() => scegli(d.id)} aria-pressed={on}>
                {on ? <CheckCircle2 size={20} color="var(--accent)" /> : <Circle size={20} color="var(--muted)" />}
                <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                  <div className="title">{d.nome} {isPreferito(d.id) && <Star size={13} fill="var(--accent)" color="var(--accent)" style={{ verticalAlign: -1 }} />}</div>
                  <div className="meta">
                    {t(d.categoria)} · {d.colpi === 1 ? t('1 colpo') : t('{n} colpi', { n: d.colpi })}
                    {dellaSessione.includes(d.id) ? t(' · della sessione') : ''}{mieiId.has(d.id) ? t(' · creato da te') : ''}
                    {d.colpi !== n ? t(' · la run ne ha {n}', { n }) : ''}
                  </div>
                </div>
                {sugg && sugg.somiglianza >= 0.8 && <span className="badge"><Sparkles size={12} style={{ verticalAlign: -1 }} /> {t('simile')}</span>}
              </button>
            )
          })}
        </div>
        {scelto && <button type="button" className="btn ghost" onClick={() => scegli(null)}>{t('Nessun drill (es. stage di allenamento)')}</button>}
      </div>
    </Sheet>
  )
}

const PARTENZE = [
  'Mani in resa, arma in fondina',
  'Mani lungo i fianchi, arma in fondina',
  'Arma in mano, pronto',
  'Arma sul tavolo',
  'Di spalle ai bersagli, arma in fondina',
  'Seduto, arma in fondina',
]

/** Drill nuovo con i dati della run: colpi, sequenza degli intervalli, distanza e partenza. */
export function CreaDrillDaRun({ c, onCreato, onClose }: {
  c: Pick<Corsa, 'colpi' | 'tipi' | 'partenzaStandard' | 'distanzaTipica' | 'titolo' | 'tempoTimer'>
  onCreato: (id: string) => void
  onClose: () => void
}) {
  const n = c.colpi.length
  const sequenza = descriviSequenza(c.tipi, c.partenzaStandard)
  const indicare = c.tipi.filter((x) => x === 'lungo').length
  const categoriaIniziale: CategoriaDrill = c.tipi.includes('ricarica') || c.tipi.includes('ricaricaMov') ? 'Ricariche'
    : c.tipi.includes('movimento') ? 'Movimento' : c.tipi.includes('transizione') ? 'Transizioni' : n === 1 && c.partenzaStandard ? 'Estrazione' : 'Split'
  const [nome, setNome] = useState('')
  const [categoria, setCategoria] = useState<CategoriaDrill>(categoriaIniziale)
  const [distanza, setDistanza] = useState(c.distanzaTipica ? String(c.distanzaTipica) : '')
  const [bersagli, setBersagli] = useState('')
  const [partenza, setPartenza] = useState(c.partenzaStandard ? PARTENZE[0] : PARTENZE[2])
  const [obiettivo, setObiettivo] = useState('')
  const [note, setNote] = useState('')

  async function salva(e: FormEvent) {
    e.preventDefault()
    if (!nome.trim()) return
    const m = Number(distanza.replace(',', '.'))
    const nb = Number(bersagli)
    const nuovo: Omit<DrillPersonale, 'id'> = {
      nome: nome.trim(),
      categoria,
      modalita: 'fuoco',
      descrizione: note.trim() || sequenza,
      distanza: m > 0 ? `${m} m` : '',
      bersagli: nb > 0 ? (nb === 1 ? t('1 bersaglio IPSC') : t('{n} bersagli IPSC', { n: nb })) : '',
      colpi: n,
      partenza: t(partenza),
      obiettivo: Number(obiettivo.replace(',', '.')) || null,
      creato: new Date().toISOString(),
      tipi: c.tipi.map((x, i) => (i === 0 ? 'primo' : x)),
      passi: [t(partenza) + '.', sequenza + '.'],
    }
    const id = (await db.drillPersonali.add(nuovo as DrillPersonale)) as number
    onCreato(idPersonale(id))
    onClose()
  }

  return (
    <Sheet title={t('Nuovo drill dalla run')} onClose={onClose}>
      <form className="form" onSubmit={salva}>
        <div className="card" style={{ margin: 0, padding: 12 }}>
          <div className="meta">{t('Sequenza registrata ({n} colpi)', { n })}</div>
          <div className="title" style={{ marginTop: 2 }}>{sequenza}</div>
          {indicare > 0 && <div className="meta" style={{ color: 'var(--accent)', marginTop: 4 }}>{t('{n} pause da indicare (ricarica o movimento): sistemale nella tabella dei colpi, poi crea il drill.', { n: indicare })}</div>}
        </div>
        <label className="field"><span>{t('Nome')}</span>
          <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder={t('Es. 2-ricarica-2 a 10 m')} required autoFocus />
        </label>
        <label className="field"><span>{t('Categoria')}</span>
          <select className="select" value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaDrill)}>
            {CATEGORIE_DRILL.map((x) => <option key={x} value={x}>{t(x)}</option>)}
          </select>
        </label>
        <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
          <label className="field" style={{ flex: 1 }}><span>{t('Distanza (m)')}</span>
            <input className="input" inputMode="decimal" value={distanza} onChange={(e) => setDistanza(e.target.value)} placeholder="7" />
          </label>
          <label className="field" style={{ flex: 1 }}><span>{t('Bersagli')}</span>
            <input className="input" inputMode="numeric" value={bersagli} onChange={(e) => setBersagli(e.target.value)} placeholder="1" />
          </label>
        </div>
        <label className="field"><span>{t('Partenza')}</span>
          <select className="select" value={partenza} onChange={(e) => setPartenza(e.target.value)}>
            {PARTENZE.map((x) => <option key={x} value={x}>{t(x)}</option>)}
          </select>
        </label>
        <label className="field"><span>{t('Obiettivo (s)')}</span>
          <input className="input" inputMode="decimal" value={obiettivo} onChange={(e) => setObiettivo(e.target.value)} placeholder={c.tempoTimer ? String(c.tempoTimer) : ''} />
        </label>
        <label className="field"><span>{t('Note')}</span>
          <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Cosa allena, come lo imposti…')} />
        </label>
        <button type="submit" className="btn primary" disabled={!nome.trim()}><Plus size={18} /> {t('Crea e collega')}</button>
      </form>
    </Sheet>
  )
}
