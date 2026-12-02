import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, nowIso } from '../db/db'
import { TIPI_COMPONENTE, TIPI_PALLA, type Componente, type Lotto, type Ricetta, type SessioneCrono, type TipoComponente } from '../db/types'
import { oggiKey } from '../lib/date'
import { consumoLotto, costoColpo, euro, leggiVelocita } from '../munizioni/calcoli'
import { numOrNull, Segmented, Sheet, useToast } from './ui'
import { t as tr, SEP } from '../i18n/i18n'

const txt = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n).replace('.', SEP))

function Elimina({ onConferma }: { onConferma: () => void }) {
  const [c, setC] = useState(false)
  return c
    ? <button type="button" className="btn danger" onClick={onConferma}>{tr('Conferma eliminazione')}</button>
    : <button type="button" className="btn ghost" onClick={() => setC(true)}>{tr('Elimina')}</button>
}

/* ---------- Componente di magazzino ---------- */

export function ComponenteForm({ comp, tipo, onClose }: { comp?: Componente; tipo?: TipoComponente; onClose: () => void }) {
  const toast = useToast()
  const [c, setC] = useState<Componente>(() => comp ?? {
    tipo: tipo ?? 'palle', nome: '', quantita: 0, confezione: null, prezzoConfezione: null, sogliaMinima: null, riusi: null, note: '', creato: nowIso(),
  })
  const [f, setF] = useState({ quantita: txt(comp?.quantita ?? null), confezione: txt(comp?.confezione), prezzo: txt(comp?.prezzoConfezione), soglia: txt(comp?.sogliaMinima), riusi: txt(comp?.riusi) })
  const u = TIPI_COMPONENTE[c.tipo].unita

  async function salva(e: React.FormEvent) {
    e.preventDefault()
    const v: Componente = {
      ...c, nome: c.nome.trim(),
      quantita: numOrNull(f.quantita) ?? 0,
      confezione: numOrNull(f.confezione),
      prezzoConfezione: numOrNull(f.prezzo),
      sogliaMinima: numOrNull(f.soglia),
      riusi: c.tipo === 'bossoli' ? numOrNull(f.riusi) : null,
    }
    if (v.id) await db.componenti.put(v)
    else await db.componenti.add(v)
    toast(tr('Magazzino aggiornato'))
    onClose()
  }

  return (
    <Sheet title={comp ? tr('Modifica componente') : tr('Nuovo componente')} onClose={onClose}>
      <form className="form" onSubmit={salva}>
        <Segmented<TipoComponente> label={tr('Tipo')} value={c.tipo} onChange={(t) => setC({ ...c, tipo: t })}
          options={(Object.keys(TIPI_COMPONENTE) as TipoComponente[]).map((t) => ({ value: t, label: TIPI_COMPONENTE[t].label }))} />
        <div className="field">
          <label htmlFor="co-nome">{tr('Nome')}</label>
          <input id="co-nome" className="input" value={c.nome} onChange={(e) => setC({ ...c, nome: e.target.value })} required
            placeholder={{ palle: tr('Es. 125 gr RN coated'), polvere: tr('Es. Vihtavuori N320'), inneschi: tr('Es. Fiocchi small pistol'), bossoli: tr('Es. 9x21 misti') }[c.tipo]} />
        </div>
        <div className="fields-2">
          <div className="field">
            <label htmlFor="co-q">{tr('Quantità in magazzino ({u})', { u })}</label>
            <input id="co-q" className="input" inputMode="decimal" value={f.quantita} onChange={(e) => setF({ ...f, quantita: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="co-s">{tr('Avvisami sotto ({u})', { u })}</label>
            <input id="co-s" className="input" inputMode="decimal" value={f.soglia} onChange={(e) => setF({ ...f, soglia: e.target.value })} />
          </div>
        </div>
        <div className="fields-2">
          <div className="field">
            <label htmlFor="co-conf">{tr('Confezione ({u})', { u })}</label>
            <input id="co-conf" className="input" inputMode="decimal" value={f.confezione} onChange={(e) => setF({ ...f, confezione: e.target.value })} placeholder={c.tipo === 'polvere' ? '500' : '1000'} />
          </div>
          <div className="field">
            <label htmlFor="co-p">{tr('Prezzo confezione (€)')}</label>
            <input id="co-p" className="input" inputMode="decimal" value={f.prezzo} onChange={(e) => setF({ ...f, prezzo: e.target.value })} />
          </div>
        </div>
        {c.tipo === 'bossoli' && (
          <div className="field">
            <label htmlFor="co-r">{tr('Ricariche medie per bossolo')}</label>
            <input id="co-r" className="input" inputMode="numeric" value={f.riusi} onChange={(e) => setF({ ...f, riusi: e.target.value })} placeholder="8" />
            <span className="hint">{tr('Il costo del bossolo viene diviso per il numero di ricariche.')}</span>
          </div>
        )}
        <div className="row">
          {comp && <Elimina onConferma={async () => { await db.componenti.delete(comp.id!); toast(tr('Componente eliminato')); onClose() }} />}
          <div className="spacer" />
          <button type="button" className="btn" onClick={onClose}>{tr('Annulla')}</button>
          <button type="submit" className="btn primary" disabled={!c.nome.trim()}>{tr('Salva')}</button>
        </div>
      </form>
    </Sheet>
  )
}

/* ---------- Ricetta ---------- */

export function RicettaForm({ ricetta, onClose, onCreata }: { ricetta?: Ricetta; onClose: () => void; onCreata?: (id: number) => void }) {
  const toast = useToast()
  const comp = useLiveQuery(() => db.componenti.toArray()) ?? []
  const [r, setR] = useState<Ricetta>(() => ricetta ?? {
    nome: '', calibro: '9x21', palla: '', pesoPalla: 125, tipoPalla: TIPI_PALLA[0], polvere: '', carica: null, innesco: '', bossolo: '', oal: null, note: '',
    pallaId: null, polvereId: null, innescoId: null, bossoloId: null, archiviata: false, creato: nowIso(),
  })
  const [f, setF] = useState({ peso: txt(ricetta?.pesoPalla ?? 125), carica: txt(ricetta?.carica), oal: txt(ricetta?.oal) })
  const set = <K extends keyof Ricetta>(k: K, v: Ricetta[K]) => setR((p) => ({ ...p, [k]: v }))

  function collega(campo: 'pallaId' | 'polvereId' | 'innescoId' | 'bossoloId', testo: 'palla' | 'polvere' | 'innesco' | 'bossolo', id: string) {
    const c = comp.find((x) => x.id === Number(id))
    setR((p) => ({ ...p, [campo]: c?.id ?? null, [testo]: c ? c.nome : p[testo] }))
  }

  async function salva(e: React.FormEvent) {
    e.preventDefault()
    const v: Ricetta = { ...r, nome: r.nome.trim() || `${r.calibro} ${r.pesoPalla} gr`, pesoPalla: numOrNull(f.peso) ?? 0, carica: numOrNull(f.carica), oal: numOrNull(f.oal) }
    if (v.id) { await db.ricette.put(v); toast(tr('Ricetta aggiornata')) }
    else { const id = (await db.ricette.add(v)) as number; toast(tr('Ricetta creata')); onCreata?.(id) }
    onClose()
  }

  const sel = (tipo: TipoComponente, campo: 'pallaId' | 'polvereId' | 'innescoId' | 'bossoloId', testo: 'palla' | 'polvere' | 'innesco' | 'bossolo', label: string, placeholder: string) => {
    const opzioni = comp.filter((c) => c.tipo === tipo)
    return (
      <div className="field">
        <label htmlFor={`ri-${testo}`}>{label}</label>
        {opzioni.length > 0 && (
          <select className="select" aria-label={tr('{label} dal magazzino', { label })} value={r[campo] ?? ''} onChange={(e) => collega(campo, testo, e.target.value)}>
            <option value="">{tr('— non collegato al magazzino —')}</option>
            {opzioni.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        )}
        {!r[campo] && <input id={`ri-${testo}`} className="input" value={r[testo]} onChange={(e) => set(testo, e.target.value)} placeholder={placeholder} />}
      </div>
    )
  }

  const costo = costoColpo({ ...r, carica: numOrNull(f.carica) }, comp)

  return (
    <Sheet title={ricetta ? tr('Modifica ricetta') : tr('Nuova ricetta')} onClose={onClose}>
      <form className="form" onSubmit={salva}>
        <div className="fields-2">
          <div className="field">
            <label htmlFor="ri-nome">{tr('Nome')}</label>
            <input id="ri-nome" className="input" value={r.nome} onChange={(e) => set('nome', e.target.value)} placeholder={tr('Es. Gara 125 coated')} />
          </div>
          <div className="field">
            <label htmlFor="ri-cal">{tr('Calibro')}</label>
            <input id="ri-cal" className="input" value={r.calibro} onChange={(e) => set('calibro', e.target.value)} />
          </div>
        </div>
        {sel('palle', 'pallaId', 'palla', tr('Palla'), tr('Marca e modello'))}
        <div className="fields-2">
          <div className="field">
            <label htmlFor="ri-peso">{tr('Peso palla (grani)')}</label>
            <input id="ri-peso" className="input" inputMode="decimal" value={f.peso} onChange={(e) => setF({ ...f, peso: e.target.value })} required />
          </div>
          <div className="field">
            <label htmlFor="ri-tipo">{tr('Tipo palla')}</label>
            <select id="ri-tipo" className="select" value={r.tipoPalla} onChange={(e) => set('tipoPalla', e.target.value)}>
              {TIPI_PALLA.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
        </div>
        {sel('polvere', 'polvereId', 'polvere', tr('Polvere'), tr('Marca e nome'))}
        <div className="fields-2">
          <div className="field">
            <label htmlFor="ri-car">{tr('Carica (grani)')}</label>
            <input id="ri-car" className="input" inputMode="decimal" value={f.carica} onChange={(e) => setF({ ...f, carica: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="ri-oal">{tr('OAL (mm)')}</label>
            <input id="ri-oal" className="input" inputMode="decimal" value={f.oal} onChange={(e) => setF({ ...f, oal: e.target.value })} />
          </div>
        </div>
        <p className="prose" style={{ margin: 0, fontSize: 12 }}>{tr('Hitframe registra i tuoi dati ma non suggerisce cariche: parti sempre dai manuali di ricarica e dai dati del produttore della polvere.')}</p>
        {sel('inneschi', 'innescoId', 'innesco', tr('Innesco'), tr('Marca e tipo'))}
        {sel('bossoli', 'bossoloId', 'bossolo', tr('Bossolo'), tr('Marca o misti'))}
        <div className="field">
          <label htmlFor="ri-note">{tr('Note')}</label>
          <textarea id="ri-note" className="textarea" value={r.note} onChange={(e) => set('note', e.target.value)} placeholder={tr('Crimp, lubrificazione, arma usata…')} />
        </div>
        {costo.totale !== null && <div className="badge" style={{ alignSelf: 'flex-start' }}>{tr('Costo per colpo {v1}', { v1: euro(costo.totale) })}{costo.completo ? '' : tr(' (parziale)')}</div>}
        <div className="row">
          {ricetta && (
            <button type="button" className="btn ghost" onClick={async () => { await db.ricette.update(ricetta.id!, { archiviata: !ricetta.archiviata }); toast(ricetta.archiviata ? tr('Ricetta riattivata') : tr('Ricetta archiviata')); onClose() }}>
              {ricetta.archiviata ? tr('Riattiva') : tr('Archivia')}
            </button>
          )}
          <div className="spacer" />
          <button type="button" className="btn" onClick={onClose}>{tr('Annulla')}</button>
          <button type="submit" className="btn primary">{tr('Salva')}</button>
        </div>
      </form>
    </Sheet>
  )
}

/* ---------- Sessione al cronografo ---------- */

export function CronoForm({ ricetta, sessione, onClose }: { ricetta: Ricetta; sessione?: SessioneCrono; onClose: () => void }) {
  const toast = useToast()
  const armi = useLiveQuery(() => db.armi.toArray()) ?? []
  const [s, setS] = useState<SessioneCrono>(() => sessione ?? {
    ricettaId: ricetta.id!, armaId: null, data: oggiKey(), unita: 'ms', velocita: [], pesoMisurato: null, temperatura: null, note: '', creato: nowIso(),
  })
  const [vel, setVel] = useState(sessione ? sessione.velocita.map(txt).join('  ') : '')
  const [f, setF] = useState({ peso: txt(sessione?.pesoMisurato), temp: txt(sessione?.temperatura) })
  const lette = leggiVelocita(vel)

  async function salva(e: React.FormEvent) {
    e.preventDefault()
    const v: SessioneCrono = { ...s, velocita: lette, pesoMisurato: numOrNull(f.peso), temperatura: numOrNull(f.temp) }
    if (v.id) await db.crono.put(v)
    else await db.crono.add(v)
    toast(tr('Sessione salvata'))
    onClose()
  }

  return (
    <Sheet title={sessione ? tr('Modifica sessione') : tr('Sessione al cronografo')} onClose={onClose}>
      <form className="form" onSubmit={salva}>
        <div className="fields-2">
          <div className="field">
            <label htmlFor="cr-data">{tr('Data')}</label>
            <input id="cr-data" type="date" className="input" value={s.data} onChange={(e) => setS({ ...s, data: e.target.value })} />
          </div>
          <Segmented<'ms' | 'fps'> label={tr('Unità')} value={s.unita} onChange={(u) => setS({ ...s, unita: u })}
            options={[{ value: 'ms', label: 'm/s' }, { value: 'fps', label: 'fps' }]} />
        </div>
        <div className="field">
          <label htmlFor="cr-v">{tr('Velocità dei colpi')}</label>
          <textarea id="cr-v" className="textarea" value={vel} onChange={(e) => setVel(e.target.value)} placeholder={s.unita === 'ms' ? '265 268 262 270 266 …' : '870 878 862 …'} />
          <span className="hint">{tr('Separate da spazio o a capo. Lette: {length}', { length: lette.length })}{lette.length && lette.length < 10 ? tr(' · meglio almeno 10 colpi') : ''}</span>
        </div>
        <div className="fields-2">
          <div className="field">
            <label htmlFor="cr-peso">{tr('Peso palla pesata (gr)')}</label>
            <input id="cr-peso" className="input" inputMode="decimal" value={f.peso} onChange={(e) => setF({ ...f, peso: e.target.value })} placeholder={`${ricetta.pesoPalla}`} />
            <span className="hint">{tr('Vuoto = peso della ricetta')}</span>
          </div>
          <div className="field">
            <label htmlFor="cr-t">{tr('Temperatura (°C)')}</label>
            <input id="cr-t" className="input" inputMode="decimal" value={f.temp} onChange={(e) => setF({ ...f, temp: e.target.value })} />
          </div>
        </div>
        {armi.length > 0 && (
          <div className="field">
            <label htmlFor="cr-arma">{tr('Arma')}</label>
            <select id="cr-arma" className="select" value={s.armaId ?? ''} onChange={(e) => setS({ ...s, armaId: e.target.value ? Number(e.target.value) : null })}>
              <option value="">—</option>
              {armi.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="cr-note">{tr('Note')}</label>
          <input id="cr-note" className="input" value={s.note} onChange={(e) => setS({ ...s, note: e.target.value })} placeholder={tr('Cronografo usato, lotto…')} />
        </div>
        <div className="row">
          {sessione && <Elimina onConferma={async () => { await db.crono.delete(sessione.id!); toast(tr('Sessione eliminata')); onClose() }} />}
          <div className="spacer" />
          <button type="button" className="btn" onClick={onClose}>{tr('Annulla')}</button>
          <button type="submit" className="btn primary" disabled={!lette.length}>{tr('Salva')}</button>
        </div>
      </form>
    </Sheet>
  )
}

/* ---------- Lotto prodotto, acquistato o rettifica ---------- */

export function LottoForm({ ricetta, tipo = 'produzione', onClose }: { ricetta?: Ricetta; tipo?: 'produzione' | 'acquisto' | 'rettifica'; onClose: () => void }) {
  const toast = useToast()
  const comp = useLiveQuery(() => db.componenti.toArray()) ?? []
  const [data, setData] = useState(oggiKey())
  const [qTxt, setQ] = useState('')
  const [descr, setDescr] = useState('')
  const [prezzo, setPrezzo] = useState('')
  const [scarica, setScarica] = useState(true)
  const q = Math.round(numOrNull(qTxt) ?? 0)
  const costo = ricetta ? costoColpo(ricetta, comp).totale : null
  const consumo = ricetta && tipo === 'produzione' ? consumoLotto(ricetta, q) : null

  async function salva(e: React.FormEvent) {
    e.preventDefault()
    const l: Lotto = {
      ricettaId: tipo === 'produzione' ? ricetta?.id ?? null : null,
      descrizione: tipo === 'produzione' ? ricetta?.nome ?? '' : descr.trim() || (tipo === 'rettifica' ? tr('Rettifica conteggio') : tr('Munizioni commerciali')),
      data,
      quantita: q,
      costoColpo: tipo === 'produzione' ? costo : tipo === 'acquisto' && numOrNull(prezzo) && q ? numOrNull(prezzo)! / q : null,
      note: '',
      creato: nowIso(),
    }
    await db.transaction('rw', db.lotti, db.componenti, async () => {
      await db.lotti.add(l)
      if (consumo && scarica && ricetta) {
        const scala = async (id: number | null | undefined, n: number) => {
          if (!id || !n) return
          const c = await db.componenti.get(id)
          if (c) await db.componenti.update(id, { quantita: Math.max(0, Math.round((c.quantita - n) * 10) / 10) })
        }
        await scala(ricetta.pallaId, consumo.palle)
        await scala(ricetta.innescoId, consumo.inneschi)
        await scala(ricetta.polvereId, consumo.polvereG)
      }
    })
    toast(tipo === 'produzione' ? tr('{q} colpi aggiunti alla scorta', { q }) : tr('Scorta aggiornata'))
    onClose()
  }

  const titolo = { produzione: tr('Colpi ricaricati'), acquisto: tr('Munizioni acquistate'), rettifica: tr('Rettifica scorta') }[tipo]
  return (
    <Sheet title={titolo} onClose={onClose}>
      <form className="form" onSubmit={salva}>
        {tipo === 'produzione' && ricetta && <div className="badge" style={{ alignSelf: 'flex-start' }}>{ricetta.nome}</div>}
        {tipo !== 'produzione' && (
          <div className="field">
            <label htmlFor="lo-d">{tr('Descrizione')}</label>
            <input id="lo-d" className="input" value={descr} onChange={(e) => setDescr(e.target.value)} placeholder={tipo === 'rettifica' ? tr('Es. conteggio dopo inventario') : tr('Es. Fiocchi 9x21 124 gr')} />
          </div>
        )}
        <div className="fields-2">
          <div className="field">
            <label htmlFor="lo-q">{tipo === 'rettifica' ? tr('Colpi (+ o −)') : tr('Colpi')}</label>
            <input id="lo-q" className="input" inputMode="numeric" value={qTxt} onChange={(e) => setQ(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="lo-data">{tr('Data')}</label>
            <input id="lo-data" type="date" className="input" value={data} onChange={(e) => setData(e.target.value)} />
          </div>
        </div>
        {tipo === 'acquisto' && (
          <div className="field">
            <label htmlFor="lo-p">{tr('Prezzo totale (€)')}</label>
            <input id="lo-p" className="input" inputMode="decimal" value={prezzo} onChange={(e) => setPrezzo(e.target.value)} />
          </div>
        )}
        {consumo && (consumo.palle || consumo.inneschi || consumo.polvereG) ? (
          <label className="row" style={{ fontSize: 14 }}>
            <input type="checkbox" checked={scarica} onChange={(e) => setScarica(e.target.checked)} />{tr('Scarica dal magazzino:')}{' '}{consumo.palle ? `${consumo.palle} palle` : ''}{consumo.inneschi ? ` · ${consumo.inneschi} inneschi` : ''}{consumo.polvereG ? tr(' · {v0} g di polvere', { v0: consumo.polvereG.toFixed(0) }) : ''}
          </label>
        ) : null}
        {tipo === 'produzione' && costo !== null && q > 0 && <p className="prose" style={{ margin: 0 }}>{tr('Costo del lotto: {v1} ({v3} a colpo)', { v1: euro(costo * q, 2), v3: euro(costo) })}</p>}
        <div className="row">
          <div className="spacer" />
          <button type="button" className="btn" onClick={onClose}>{tr('Annulla')}</button>
          <button type="submit" className="btn primary" disabled={!q}>{tr('Salva')}</button>
        </div>
      </form>
    </Sheet>
  )
}
