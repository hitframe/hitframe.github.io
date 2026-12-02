import { useLiveQuery } from 'dexie-react-hooks'
import { BadgeCheck, Copy, KeyRound, Lock, Mail, Share2, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader, Segmented, useToast } from '../components/ui'
import { db, getImp, setImp } from '../db/db'
import { getAccount } from '../google/auth'
import { fmt } from '../lib/date'
import {
  calcolaStato, CHIAVE_PUBBLICA, chiavePubblicaDa, CONTATTO, firmaLicenza, GIORNI_PROVA, impostaStato, leggiLicenza, NOMI_LICENZA, scadenzaPer, useLicenza,
  type DatiLicenza, type TipoLicenza,
} from './licenza'
import { t as tr } from '../i18n/i18n'

/** Tiene aggiornato lo stato della licenza (da montare una volta, nel layout). */
export function GestoreLicenza() {
  const chiave = useLiveQuery(() => getImp<string | null>('licenza', null))
  const inizio = useLiveQuery(() => getImp<string | null>('inizioProva', null))
  const [account, setAcc] = useState(getAccount())
  useEffect(() => {
    const f = () => setAcc(getAccount())
    window.addEventListener('hf-account', f)
    return () => window.removeEventListener('hf-account', f)
  }, [])
  useEffect(() => {
    if (chiave === undefined || inizio === undefined) return
    if (!account) { impostaStato({ tipo: 'libera', giorniRimasti: null, scade: null, dati: null, inizioProva: null }); return }
    // primo accesso: parte la prova (la data viaggia con la sincronizzazione su tutti i dispositivi)
    if (!inizio) { void setImp('inizioProva', new Date().toISOString()); return }
    void calcolaStato(chiave, inizio, account.email).then(impostaStato)
  }, [chiave, inizio, account])
  // a mezzanotte la prova può finire: ricontrollo ogni ora
  useEffect(() => {
    const t = setInterval(() => {
      if (account && inizio) void calcolaStato(chiave ?? null, inizio, account.email).then(impostaStato)
    }, 3600_000)
    return () => clearInterval(t)
  }, [chiave, inizio, account])
  return null
}

/** Barra in alto: sempre visibile in sola lettura, altrimenti solo negli ultimi giorni. */
export function BannerLicenza() {
  const s = useLicenza()
  if (s.tipo === 'scaduta') {
    return (
      <Link to="/impostazioni#licenza" className="banner-licenza bloccato">
        <Lock size={16} /> <span><b>{tr('Sola lettura')}</b>{' '}{tr('· la prova è finita. I tuoi dati sono al sicuro: inserisci una licenza per continuare.')}</span>
      </Link>
    )
  }
  if ((s.tipo === 'prova' || s.tipo === 'licenza') && s.giorniRimasti !== null && s.giorniRimasti <= 3) {
    return (
      <Link to="/impostazioni#licenza" className="banner-licenza">
        <Timer size={16} /> <span>{s.tipo === 'prova' ? tr('Prova gratuita') : tr('Licenza')}: {s.giorniRimasti === 1 ? tr('ultimo giorno') : tr('ancora {giorniRimasti} giorni', { giorniRimasti: s.giorniRimasti })}</span>
      </Link>
    )
  }
  return null
}

/** Una riga discreta per la Home durante la prova. */
export function RigaProva() {
  const s = useLicenza()
  if (s.tipo !== 'prova' || (s.giorniRimasti ?? 0) <= 3) return null
  return <Link to="/impostazioni#licenza" className="riga-prova"><Timer size={14} />{' '}{tr('Prova gratuita: {giorniRimasti} giorni', { giorniRimasti: s.giorniRimasti })}</Link>
}

/** Quanto è stata usata l'app: va nella richiesta di licenza, così chi la concede vede chi la usa davvero. */
function useRiepilogoUso(): string {
  return useLiveQuery(async () => {
    const [eventi, prove, risultati, analisi, corse, prof] = await Promise.all([
      db.eventi.toArray(), db.prove.count(), db.risultati.count(), db.analisi.count(), db.corse.count(), db.profilo.get('me'),
    ])
    const sessioni = eventi.filter((e) => (e.tipo === 'fuoco' || e.tipo === 'bianco') && e.completato).length
    return [
      tr('In questi giorni ho registrato: {sessioni} sessioni di allenamento, {prove} prove dei drill, {risultati} gare analizzate, {analisi} locandine, {corse} video.', { sessioni, prove, risultati, analisi, corse }),
      prof?.divisione ? tr('Divisione {divisione}{v1}.', { divisione: prof.divisione, v1: prof.classe ? tr(', classe {classe}', { classe: prof.classe }) : '' }) : '',
    ].filter(Boolean).join('\n')
  }) ?? ''
}

const mailRichiesta = (email: string, uso: string) =>
  `mailto:${CONTATTO}?subject=${encodeURIComponent(tr('Licenza Hitframe'))}&body=${encodeURIComponent(
    tr('Ciao, vorrei una licenza Hitframe per l’account {email}.\n\n{uso}\n\nCosa mi è piaciuto / cosa migliorerei:\n', { email, uso }),
  )}`

/** Sezione "Licenza" in Impostazioni. */
export function SezioneLicenza() {
  const toast = useToast()
  const s = useLicenza()
  const account = getAccount()
  const [codice, setCodice] = useState('')
  const [errore, setErrore] = useState('')
  const firmaLocale = (() => { try { return !!localStorage.getItem('hf-chiave-firma') } catch { return false } })()
  const uso = useRiepilogoUso()
  if (!account) return null

  async function attiva() {
    setErrore('')
    const d = await leggiLicenza(codice)
    if (typeof d === 'string') { setErrore(d); return }
    if (d.e.toLowerCase() !== account!.email.toLowerCase()) { setErrore(tr('Questa licenza è per {e}, ma sei entrato con {email}.', { e: d.e, email: account!.email })); return }
    if (d.x && d.x < new Date().toISOString().slice(0, 10)) { setErrore(tr('Licenza scaduta il {v0}.', { v0: fmt(d.x, 'd MMM yyyy') })); return }
    await setImp('licenza', codice.trim())
    setCodice('')
    toast(tr('Licenza {v0} attivata', { v0: NOMI_LICENZA[d.t].toLowerCase() }))
  }

  const descr = s.tipo === 'licenza'
    ? s.dati?.t === 'perpetua' ? tr('Licenza perpetua attiva.') : tr('Licenza {v0} attiva fino al {v1}.', { v0: NOMI_LICENZA[s.dati!.t].toLowerCase(), v1: fmt(s.scade!, 'd MMM yyyy') })
    : s.tipo === 'prova' ? tr('Prova gratuita di {GIORNI_PROVA} giorni: {v1} (fino al {v2}).', { GIORNI_PROVA, v1: s.giorniRimasti === 1 ? tr('ultimo giorno') : tr('ancora {n} giorni', { n: s.giorniRimasti }), v2: fmt(s.scade!, 'd MMM yyyy') })
    : s.tipo === 'scaduta' ? tr('La prova è finita il {v0}: Hitframe è in sola lettura. I tuoi dati restano tutti; con una licenza riparti da dove eri.', { v0: fmt(s.scade!, 'd MMM yyyy') })
    : ''

  return (
    <section className="card form" id="licenza">
      <div className="card-title" style={{ marginBottom: 0 }}>
        <span><KeyRound size={18} style={{ verticalAlign: -3 }} />{' '}{tr('Licenza')}</span>
        {s.tipo === 'licenza' && <span className="badge" style={{ color: 'var(--ok)' }}><BadgeCheck size={12} /> {NOMI_LICENZA[s.dati!.t]}</span>}
        {s.tipo === 'scaduta' && <span className="badge" style={{ color: 'var(--accent-strong)' }}><Lock size={12} />{' '}{tr('Sola lettura')}</span>}
      </div>
      <p className="prose" style={{ margin: 0 }}>{descr}</p>
      {!(s.tipo === 'licenza' && s.dati?.t === 'perpetua') && (
        <>
          <div className="field">
            <label htmlFor="lic-cod">{tr('Codice di licenza')}</label>
            <textarea id="lic-cod" className="input" rows={2} value={codice} onChange={(e) => setCodice(e.target.value)} placeholder={tr('HF1-…')} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} />
            <span className="hint">{tr('La licenza vale per l’account con cui sei entrato:')}{' '}<b>{account.email}</b>.</span>
          </div>
          <div className="row">
            <button className="btn primary" onClick={attiva} disabled={!codice.trim()}>{tr('Attiva')}</button>
            <a className="btn ghost" href={mailRichiesta(account.email, uso)}><Mail size={16} />{' '}{tr('Chiedi una licenza')}</a>
          </div>
          {errore && <div role="alert" style={{ color: 'var(--accent-strong)', fontSize: 13 }}>{errore}</div>}
        </>
      )}
      {firmaLocale && <Link to="/licenze" className="btn ghost" style={{ alignSelf: 'flex-start' }}><KeyRound size={16} />{' '}{tr('Genera licenze')}</Link>}
    </section>
  )
}

interface Emessa extends DatiLicenza { codice: string; creata: string }

/** Pagina riservata (#/licenze): genera licenze firmate. Funziona solo con la chiave privata di chi distribuisce l'app. */
export function PaginaLicenze() {
  const toast = useToast()
  const [privata, setPrivata] = useState(() => { try { return localStorage.getItem('hf-chiave-firma') ?? '' } catch { return '' } })
  const [bozzaPriv, setBozzaPriv] = useState('')
  const [ok, setOk] = useState<boolean | null>(null)
  const [email, setEmail] = useState('')
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<TipoLicenza>('g14')
  const [ultimo, setUltimo] = useState<Emessa | null>(null)
  const emesse = useLiveQuery(() => getImp<Emessa[]>('licenzeEmesse', [])) ?? []

  useEffect(() => {
    if (!privata) { setOk(null); return }
    void chiavePubblicaDa(privata).then((p) => setOk(p === CHIAVE_PUBBLICA)).catch(() => setOk(false))
  }, [privata])

  async function salvaPriv() {
    const k = bozzaPriv.trim()
    try {
      if ((await chiavePubblicaDa(k)) !== CHIAVE_PUBBLICA) { toast(tr('Chiave di firma non corretta')); return }
    } catch { toast(tr('Chiave di firma non corretta')); return }
    localStorage.setItem('hf-chiave-firma', k)
    setPrivata(k)
    setBozzaPriv('')
  }

  async function genera(e: React.FormEvent) {
    e.preventDefault()
    const d: DatiLicenza = { e: email.trim().toLowerCase(), t: tipo, i: new Date().toISOString().slice(0, 10), x: scadenzaPer(tipo), ...(nome.trim() ? { n: nome.trim() } : {}) }
    const codice = await firmaLicenza(d, privata)
    const nuova: Emessa = { ...d, codice, creata: new Date().toISOString() }
    await setImp('licenzeEmesse', [nuova, ...emesse])
    setUltimo(nuova)
    setEmail(''); setNome('')
  }

  const testoInvio = (x: Emessa) => `Ciao${x.n ? ` ${x.n}` : ''}! Ecco la tua licenza Hitframe (${NOMI_LICENZA[x.t].toLowerCase()}${x.x ? `, valida fino al ${fmt(x.x, 'd MMM yyyy')}` : ''}).\n\n1. Apri https://hitframe.github.io ed entra con Google usando ${x.e}\n2. Impostazioni → Licenza → incolla il codice e premi Attiva\n\n${x.codice}`
  const copia = async (t: string) => { await navigator.clipboard.writeText(t); toast(tr('Copiato')) }
  const condividi = async (x: Emessa) => {
    const t = testoInvio(x)
    if (navigator.share) { try { await navigator.share({ text: t }) } catch { /* annullato */ } } else await copia(t)
  }

  if (!privata || ok === false) {
    return (
      <div className="page">
        <PageHeader title={tr('Genera licenze')} sub={tr('Riservato a chi distribuisce Hitframe')} />
        <section className="card form">
          <p className="prose" style={{ margin: 0 }}>{tr('Incolla la chiave di firma (resta solo su questo dispositivo).')}</p>
          <input className="input" type="password" value={bozzaPriv} onChange={(e) => setBozzaPriv(e.target.value)} placeholder={tr('Chiave di firma')} aria-label={tr('Chiave di firma')} />
          <button className="btn primary" style={{ alignSelf: 'flex-start' }} onClick={salvaPriv} disabled={!bozzaPriv.trim()}>{tr('Continua')}</button>
        </section>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader title={tr('Genera licenze')} sub={tr('{length} licenze emesse', { length: emesse.length })} />
      <form className="card form" onSubmit={genera}>
        <div className="field">
          <label htmlFor="gl-email">{tr('Email Google del tiratore')}</label>
          <input id="gl-email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={tr('nome@gmail.com')} />
        </div>
        <div className="field">
          <label htmlFor="gl-nome">{tr('Nome (facoltativo)')}</label>
          <input id="gl-nome" className="input" value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
        <Segmented<TipoLicenza> label={tr('Tipo')} value={tipo} onChange={setTipo}
          options={[{ value: 'g14', label: tr('14 giorni') }, { value: 'g30', label: tr('30 giorni') }, { value: 'perpetua', label: tr('Perpetua') }]} />
        <span className="hint" style={{ marginTop: -8 }}>{tipo === 'perpetua' ? tr('Non scade mai.') : tr('Valida da oggi fino al {v0}.', { v0: fmt(scadenzaPer(tipo)!, 'd MMM yyyy') })}</span>
        <button className="btn primary" type="submit" style={{ alignSelf: 'flex-start' }}><KeyRound size={16} />{' '}{tr('Genera')}</button>
      </form>

      {ultimo && (
        <section className="card form">
          <div className="card-title" style={{ marginBottom: 0 }}>{tr('Licenza per {e}', { e: ultimo.e })}</div>
          <code className="codice-licenza">{ultimo.codice}</code>
          <div className="row">
            <button className="btn primary" onClick={() => condividi(ultimo)}><Share2 size={16} />{' '}{tr('Invia')}</button>
            <button className="btn" onClick={() => copia(ultimo.codice)}><Copy size={16} />{' '}{tr('Copia codice')}</button>
          </div>
        </section>
      )}

      {emesse.length > 0 && (
        <section className="card">
          <div className="card-title">{tr('Licenze emesse')}</div>
          <div className="list">
            {emesse.map((x) => (
              <div key={x.codice} className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="title" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.n ? `${x.n} · ` : ''}{x.e}</div>
                  <div className="meta">{tr('{v0} · emessa il {v2}', { v0: NOMI_LICENZA[x.t], v2: fmt(x.i, 'd MMM yyyy') })}{x.x ? tr(' · scade il {v0}', { v0: fmt(x.x, 'd MMM yyyy') }) : ''}</div>
                </div>
                <button className="btn icon ghost" aria-label={tr('Invia di nuovo')} onClick={() => condividi(x)}><Share2 size={16} /></button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
