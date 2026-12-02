import { useState } from 'react'
import { db, nowIso } from '../db/db'
import { LIVELLI_GARA, TIPI_EVENTO, type DettagliGara, type Evento, type TipoEvento } from '../db/types'
import { linkMaps } from '../lib/maps'
import { dopoSalvataggio, primaDiEliminare } from '../google/calendar'
import { MapPin, Plus, X } from 'lucide-react'
import SceltaDrill from './SceltaDrill'
import { Link } from 'react-router-dom'
import { tuttiDrill } from '../allenamento/servizi'
import { linkIscrizione } from '../lib/mare'
import { useLiveQuery } from 'dexie-react-hooks'
import { capitalize, fmt, oggiKey, toKey, fromKey } from '../lib/date'
import { addDays } from 'date-fns'
import { numOrNull, Segmented, Sheet, useToast } from './ui'
import { t as tr } from '../i18n/i18n'

const TITOLI_DEFAULT: Record<TipoEvento, string> = {
  fuoco: tr('Allenamento a fuoco'),
  bianco: tr('Allenamento in bianco'),
  gara: '',
  altro: '',
}

function giorniTra(da: string, a: string): string[] {
  const out: string[] = []
  for (let d = fromKey(da); toKey(d) <= a && out.length < 10; d = addDays(d, 1)) out.push(toKey(d))
  return out
}

function nuovoEvento(data: string, tipo: TipoEvento): Evento {
  return {
    tipo,
    titolo: TITOLI_DEFAULT[tipo],
    data,
    dataFine: data,
    ora: '',
    durataMin: null,
    luogo: '',
    note: '',
    colpiPianificati: null,
    colpiSparati: null,
    completato: false,
    creato: nowIso(),
  }
}

const garaVuota = (): DettagliGara => ({
  aperturaIscrizione: '',
  livello: tr('Level II'),
  organizzatore: '',
  iscrizioneUrl: '',
  scadenzaIscrizione: '',
  iscritto: false,
  numeroStage: null,
  colpiTotali: null,
})

export default function EventoForm({
  evento, data, tipo = 'fuoco', onClose, onSalvato,
}: { evento?: Evento; data?: string; tipo?: TipoEvento; onClose: () => void; onSalvato?: (id: number) => void }) {
  const toast = useToast()
  // se la gara era ridotta al tuo giorno, nel modulo si rivedono le date complete
  const [e, setE] = useState<Evento>(() => {
    const base = evento ?? nuovoEvento(data ?? oggiKey(), tipo)
    const per = base.gara?.periodo
    return per ? { ...base, data: per.inizio, dataFine: per.fine } : base
  })
  const [confermaElimina, setConfermaElimina] = useState(false)
  const [sceltaDrill, setSceltaDrill] = useState(false)
  const personali = useLiveQuery(() => db.drillPersonali.toArray()) ?? []
  const armi = useLiveQuery(() => db.armi.toArray()) ?? []
  const set = <K extends keyof Evento>(k: K, v: Evento[K]) => setE((p) => ({ ...p, [k]: v }))
  const gara: DettagliGara = e.gara ?? garaVuota()
  const setGara = <K extends keyof DettagliGara>(k: K, v: DettagliGara[K]) => setE((p) => ({ ...p, gara: { ...(p.gara ?? garaVuota()), [k]: v } }))

  const cambiaTipo = (t: TipoEvento) => {
    setE((p) => ({
      ...p,
      tipo: t,
      titolo: !p.titolo || Object.values(TITOLI_DEFAULT).includes(p.titolo) ? TITOLI_DEFAULT[t] : p.titolo,
      gara: t === 'gara' ? p.gara ?? garaVuota() : p.gara,
      dataFine: t === 'gara' ? p.dataFine : p.data,
    }))
  }

  const passato = e.data <= oggiKey()
  const valido = e.titolo.trim() !== '' && e.data !== ''

  async function salva(ev: React.FormEvent) {
    ev.preventDefault()
    if (!valido) return
    const fine = e.tipo === 'gara' && e.dataFine >= e.data ? e.dataFine : e.data
    let pulito: Evento = {
      ...e,
      titolo: e.titolo.trim(),
      dataFine: fine,
      gara: e.tipo === 'gara' ? { ...gara, periodo: undefined, turno: gara.turno?.trim() || undefined } : undefined,
    }
    // iscritto a una gara su più giorni: in calendario resta solo il tuo giorno
    const giorno = gara.giornoGara
    if (e.tipo === 'gara' && gara.iscritto && fine !== e.data && giorno && giorno >= e.data && giorno <= fine) {
      pulito = { ...pulito, data: giorno, dataFine: giorno, gara: { ...pulito.gara!, periodo: { inizio: e.data, fine } } }
    }
    const id = (pulito.id ? await db.eventi.put(pulito) : await db.eventi.add(pulito)) as number
    onSalvato?.(id)
    toast(evento?.id ? tr('Evento aggiornato') : tr('Evento aggiunto'))
    onClose()
    dopoSalvataggio(id).then((r) => r === 'ok' && toast(tr('Inviato a Google Calendar')))
  }

  async function elimina() {
    if (!e.id) return
    await primaDiEliminare(e)
    await db.eventi.delete(e.id)
    toast(tr('Evento eliminato'))
    onClose()
  }

  return (
    <Sheet title={evento?.id ? tr('Modifica evento') : tr('Nuovo evento')} onClose={onClose}>
      <form className="form" onSubmit={salva}>
        <Segmented
          label={tr('Tipo di evento')}
          value={e.tipo}
          onChange={cambiaTipo}
          options={(Object.keys(TIPI_EVENTO) as TipoEvento[]).map((t) => ({ value: t, label: TIPI_EVENTO[t].breve }))}
        />

        <div className="field">
          <label htmlFor="ev-titolo">{e.tipo === 'gara' ? tr('Nome della gara') : tr('Titolo')}</label>
          <input id="ev-titolo" className="input" value={e.titolo} onChange={(x) => set('titolo', x.target.value)}
            placeholder={e.tipo === 'gara' ? tr('Es. 3ª prova Campionato Italiano') : ''} required />
        </div>

        <div className="fields-2">
          <div className="field">
            <label htmlFor="ev-data">{e.tipo === 'gara' ? tr('Dal') : tr('Data')}</label>
            <input id="ev-data" type="date" className="input" value={e.data}
              onChange={(x) => setE((p) => ({ ...p, data: x.target.value, dataFine: p.dataFine < x.target.value ? x.target.value : p.dataFine }))} required />
          </div>
          {e.tipo === 'gara' ? (
            <div className="field">
              <label htmlFor="ev-fine">{tr('Al')}</label>
              <input id="ev-fine" type="date" className="input" min={e.data} value={e.dataFine} onChange={(x) => set('dataFine', x.target.value)} />
            </div>
          ) : (
            <div className="field">
              <label htmlFor="ev-ora">{tr('Ora')}</label>
              <input id="ev-ora" type="time" className="input" value={e.ora} onChange={(x) => set('ora', x.target.value)} />
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="ev-luogo">{e.tipo === 'gara' ? tr('Campo di tiro') : tr('Luogo')}</label>
          <input id="ev-luogo" className="input" value={e.luogo} onChange={(x) => set('luogo', x.target.value)}
            placeholder={e.tipo === 'bianco' ? tr('Casa') : tr('Poligono')} />
        </div>
        {e.tipo !== 'bianco' && (
          <div className="field">
            <label htmlFor="ev-maps">{tr('Posizione su Google Maps')}</label>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <input id="ev-maps" type="url" className="input" value={e.mapsUrl ?? ''} onChange={(x) => set('mapsUrl', x.target.value)}
                placeholder={e.luogo ? tr('Automatico dal luogo, oppure incolla il link del pin') : tr('Incolla un link di Google Maps')} />
              {linkMaps(e) && (
                <a className="btn icon" href={linkMaps(e)} target="_blank" rel="noreferrer" aria-label={tr('Apri in Google Maps')}><MapPin size={20} /></a>
              )}
            </div>
            <span className="hint">{e.mapsUrl ? tr('Uso il link che hai incollato.') : e.luogo ? tr('Link creato dal nome del luogo: finisce anche su Google Calendar.') : ''}</span>
          </div>
        )}

        {e.tipo === 'gara' ? (
          <>
            <div className="fields-2">
              <div className="field">
                <label htmlFor="ev-livello">{tr('Livello')}</label>
                <select id="ev-livello" className="select" value={gara.livello} onChange={(x) => setGara('livello', x.target.value)}>
                  {LIVELLI_GARA.map((l) => <option key={l}>{l}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ev-org">{tr('Organizzatore')}</label>
                <input id="ev-org" className="input" value={gara.organizzatore} onChange={(x) => setGara('organizzatore', x.target.value)} />
              </div>
            </div>
            <div className="fields-2">
              <div className="field">
                <label htmlFor="ev-stage">{tr('Stage')}</label>
                <input id="ev-stage" inputMode="numeric" className="input" value={gara.numeroStage ?? ''} onChange={(x) => setGara('numeroStage', numOrNull(x.target.value))} />
              </div>
              <div className="field">
                <label htmlFor="ev-colpitot">{tr('Colpi minimi')}</label>
                <input id="ev-colpitot" inputMode="numeric" className="input" value={gara.colpiTotali ?? ''} onChange={(x) => setGara('colpiTotali', numOrNull(x.target.value))} />
              </div>
            </div>
            <div className="fields-2">
              <div className="field">
                <label htmlFor="ev-apre">{tr('Apertura iscrizioni')}</label>
                <input id="ev-apre" type="date" className="input" value={gara.aperturaIscrizione ?? ''} onChange={(x) => setGara('aperturaIscrizione', x.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="ev-scad">{tr('Scadenza iscrizione')}</label>
                <input id="ev-scad" type="date" className="input" min={gara.aperturaIscrizione || undefined} value={gara.scadenzaIscrizione} onChange={(x) => setGara('scadenzaIscrizione', x.target.value)} />
              </div>
            </div>
            <label className="check">
              <input type="checkbox" checked={gara.iscritto} onChange={(x) => setGara('iscritto', x.target.checked)} />{tr('Iscritto')}</label>
            {gara.iscritto && (
              <div className="fields-2">
                {e.dataFine > e.data && (
                  <div className="field">
                    <label htmlFor="ev-giorno">{tr('Il tuo giorno')}</label>
                    <select id="ev-giorno" className="input" value={gara.giornoGara ?? ''} onChange={(x) => setGara('giornoGara', x.target.value || undefined)}>
                      <option value="">{tr('Tutti i giorni')}</option>
                      {giorniTra(e.data, e.dataFine).map((g) => <option key={g} value={g}>{capitalize(fmt(g, 'EEEE d MMMM'))}</option>)}
                    </select>
                  </div>
                )}
                <div className="field">
                  <label htmlFor="ev-turno">{tr('Turno o squadra')}</label>
                  <input id="ev-turno" className="input" value={gara.turno ?? ''} onChange={(x) => setGara('turno', x.target.value)} placeholder={tr('Es. Squadra 4, mattina')} />
                </div>
              </div>
            )}
            {gara.iscritto && e.dataFine > e.data && gara.giornoGara && (
              <span className="hint" style={{ marginTop: -8 }}>{tr('In calendario resta solo il tuo giorno; le date complete restano salvate nella gara.')}</span>
            )}
            {(gara.aperturaIscrizione || gara.scadenzaIscrizione) && !gara.iscritto && (
              <span className="hint" style={{ marginTop: -8 }}>{tr('Promemoria in Home e, se collegato, su Google Calendar con notifica.')}</span>
            )}
            <div className="field">
              <label htmlFor="ev-url">{tr('Link iscrizione')}</label>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <input id="ev-url" type="url" className="input" style={{ flex: 1 }} value={gara.iscrizioneUrl} onChange={(x) => setGara('iscrizioneUrl', x.target.value)} placeholder="https://mare2.fitds.it/" />
                <a className="btn" href={linkIscrizione(gara.iscrizioneUrl)} target="_blank" rel="noreferrer">{tr('MA.RE.')}</a>
              </div>
              <span className="hint">{tr('Vuoto: si apre il portale MA.RE. della FITDS.')}</span>
            </div>
          </>
        ) : (
          <div className="fields-2">
            <div className="field">
              <label htmlFor="ev-durata">{tr('Durata (minuti)')}</label>
              <input id="ev-durata" inputMode="numeric" className="input" value={e.durataMin ?? ''} onChange={(x) => set('durataMin', numOrNull(x.target.value))} />
            </div>
            {e.tipo === 'fuoco' && (
              <div className="field">
                <label htmlFor="ev-colpi">{tr('Colpi pianificati')}</label>
                <input id="ev-colpi" inputMode="numeric" className="input" value={e.colpiPianificati ?? ''} onChange={(x) => set('colpiPianificati', numOrNull(x.target.value))} />
              </div>
            )}
          </div>
        )}

        {passato && e.tipo !== 'altro' && (
          <div className="fields-2">
            <label className="check">
              <input type="checkbox" checked={e.completato} onChange={(x) => set('completato', x.target.checked)} />
              {e.tipo === 'gara' ? tr('Gara disputata') : tr('Svolto')}
            </label>
            {e.tipo !== 'bianco' && (
              <div className="field">
                <label htmlFor="ev-sparati">{tr('Colpi sparati')}</label>
                <input id="ev-sparati" inputMode="numeric" className="input" value={e.colpiSparati ?? ''} onChange={(x) => set('colpiSparati', numOrNull(x.target.value))} />
              </div>
            )}
          </div>
        )}

        {armi.length > 1 && (e.tipo === 'fuoco' || e.tipo === 'gara') && (
          <div className="field">
            <label htmlFor="ev-arma">{tr('Arma')}</label>
            <select id="ev-arma" className="select" value={e.armaId ?? ''} onChange={(x) => set('armaId', x.target.value ? Number(x.target.value) : null)}>
              <option value="">{armi.find((a) => a.principale)?.nome ?? tr('Principale')}{' '}{tr('(principale)')}</option>
              {armi.filter((a) => !a.principale).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </div>
        )}

        {(e.tipo === 'fuoco' || e.tipo === 'bianco' || (e.drill?.length ?? 0) > 0) && (
          <div className="field">
            <span className="label">{tr('Drill e stage della sessione')}</span>
            {(e.drill?.length ?? 0) > 0 && (
              <div className="list" style={{ gap: 6 }}>
                {e.drill!.map((id, i) => {
                  const d = tuttiDrill(personali).find((x) => x.id === id)
                  return (
                    <div key={id} className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
                      <span className="badge" style={{ minWidth: 26, textAlign: 'center' }}>{i + 1}</span>
                      {evento?.id
                        ? <Link to={`/allenamento/${id}?evento=${evento.id}`} style={{ flex: 1, fontWeight: 600 }} onClick={onClose}>{d?.nome ?? tr('Drill eliminato')}</Link>
                        : <span style={{ flex: 1, fontWeight: 600 }}>{d?.nome ?? tr('Drill eliminato')}</span>}
                      <button type="button" className="btn icon ghost" style={{ width: 34, minHeight: 34 }} aria-label={tr('Togli dalla sessione')}
                        onClick={() => set('drill', e.drill!.filter((x) => x !== id))}><X size={15} /></button>
                    </div>
                  )
                })}
              </div>
            )}
            <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setSceltaDrill(true)}>
              <Plus size={16} /> {(e.drill?.length ?? 0) ? tr('Modifica elenco') : tr('Aggiungi drill o stage')}
            </button>
            {!evento?.id && (e.drill?.length ?? 0) > 0 && <span className="hint">{tr('Dopo il salvataggio i drill diventano cliccabili: al poligono li apri e registri le prove nella sessione.')}</span>}
          </div>
        )}
        {sceltaDrill && <SceltaDrill scelti={e.drill ?? []} modalita={e.tipo === 'bianco' ? 'bianco' : 'fuoco'} onConferma={(ids) => set('drill', ids)} onClose={() => setSceltaDrill(false)} />}

        <div className="field">
          <label htmlFor="ev-note">{tr('Note')}</label>
          <textarea id="ev-note" className="textarea" style={{ minHeight: 90 }} value={e.note} onChange={(x) => set('note', x.target.value)}
            placeholder={e.tipo === 'gara' ? tr('Squad, orari, obiettivi…') : tr('Cosa allenare, drill, obiettivi…')} />
        </div>

        <div className="row">
          {evento?.id && (confermaElimina ? (
            <button type="button" className="btn danger" onClick={elimina}>{tr('Conferma eliminazione')}</button>
          ) : (
            <button type="button" className="btn ghost" onClick={() => setConfermaElimina(true)}>{tr('Elimina')}</button>
          ))}
          <div className="spacer" />
          <button type="button" className="btn" onClick={onClose}>{tr('Annulla')}</button>
          <button type="submit" className="btn primary" disabled={!valido}>{tr('Salva')}</button>
        </div>
      </form>
    </Sheet>
  )
}
