import { useLiveQuery } from 'dexie-react-hooks'
import { Brain, Loader2, Medal, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { chiedi, ErroreAI, estraiJson, getConfigAI } from '../ai/ai'
import { CardObiettivo, useDatiAtleta } from '../components/Obiettivi'
import AbilitaMisurate from '../components/AbilitaMisurate'
import { abilitaPerAI, useAbilita } from '../video/useAbilita'
import { Empty, PageHeader, useToast } from '../components/ui'
import { db, getImp, setImp } from '../db/db'
import { fmt } from '../lib/date'
import { costruisciQuadro, ISTRUZIONI_AI, NOMI_CLASSI, riassuntoPerAI, type CommentoAI } from '../quadro/calcoli'
import { t as tr, SEP } from '../i18n/i18n'

const f1 = (n: number) => n.toFixed(1).replace('.', SEP)

export default function Quadro() {
  const toast = useToast()
  const dati = useDatiAtleta()
  const risultati = useLiveQuery(() => db.risultati.toArray())
  const profilo = useLiveQuery(() => db.profilo.get('me'))
  const salvato = useLiveQuery(() => getImp<{ data: string; c: CommentoAI } | null>('quadroAI', null))
  const [occupato, setOccupato] = useState(false)
  const abilita = useAbilita()
  const [errore, setErrore] = useState('')
  const q = useMemo(() => (dati && risultati ? costruisciQuadro(dati.punti, risultati, dati.eventi, dati.diario, profilo) : null), [dati, risultati, profilo])

  if (!q || !dati) return <div className="page" />

  async function chiediAI() {
    const cfg = await getConfigAI()
    if (!cfg) { toast(tr('Configura prima l’AI in Impostazioni')); return }
    setOccupato(true)
    setErrore('')
    try {
      const testo = await chiedi(cfg, { sistema: ISTRUZIONI_AI, testo: JSON.stringify(riassuntoPerAI(q!, dati!.punti, profilo, abilitaPerAI(abilita))), maxToken: 8000 })
      const c = estraiJson<CommentoAI>(testo)
      await setImp('quadroAI', { data: new Date().toISOString(), c })
    } catch (e) {
      setErrore(e instanceof ErroreAI ? e.message : tr('Commento non riuscito, riprova'))
    } finally {
      setOccupato(false)
    }
  }

  const cr = q.crescita
  const ultime = dati.punti.slice(-5)
  const mioRecente = ultime.length ? ultime.reduce((a, p) => a + p.reale, 0) / ultime.length : 0
  return (
    <div className="page">
      <PageHeader title={tr('Il mio quadro')} sub={q.periodo ? tr('Dal {v0} al {v1}', { v0: fmt(q.periodo.da, 'd MMM yyyy'), v1: fmt(q.periodo.a, 'd MMM yyyy') }) : tr('Storico, crescita e dove puoi arrivare')} />

      {q.gare === 0 ? (
        <div className="card">
          <Empty icon={<Medal size={28} />} text={tr('Importa i risultati delle tue gare: qui trovi lo storico, la crescita e il livello a cui puoi ambire.')}
            action={<Link to="/risultati" className="btn primary">{tr('Vai a Risultati')}</Link>} />
        </div>
      ) : (
        <>
          <div className="stats zone">
            <div className="stat"><div className="v">{q.gare}</div><div className="l">{tr('Gare')}</div></div>
            <div className="stat"><div className="v">{f1(q.mediaReale)}</div><div className="l">{tr('Reale medio')}</div></div>
            <div className="stat"><div className="v">{f1(q.mediaPct)}%</div><div className="l">{tr('Media in classifica')}</div></div>
          </div>

          <section className="card">
            <div className="card-title">{tr('Crescita')}</div>
            {cr ? (
              <p style={{ margin: 0 }}>
                {cr.trendReale >= 0 ? <TrendingUp size={18} color="var(--ok)" style={{ verticalAlign: -3 }} /> : <TrendingDown size={18} color="var(--fuoco)" style={{ verticalAlign: -3 }} />}{' '}{tr('Punteggio reale da')}{' '}<b>{f1(cr.primeReale)}</b>{' '}{tr('delle prime gare a')}{' '}<b>{f1(cr.ultimeReale)}</b>{' '}{tr('delle ultime (')}{cr.trendReale >= 0 ? '+' : ''}{tr('{v0} a gara). Regolarità: ±{v2} tra una gara e l’altra.', { v0: f1(cr.trendReale), v2: f1(q.regolarita) })}</p>
            ) : <p className="prose" style={{ margin: 0 }}>{tr('Servono almeno 3 gare per misurare la crescita.')}</p>}
            {q.migliore && <p className="prose" style={{ margin: '8px 0 0', fontSize: 14 }}>{tr('Gara migliore:')}{' '}<Link to={`/risultati/${q.migliore.id}`}>{q.migliore.gara}</Link>{' '}{tr('({v1}) con {v3} reale e {v5}%.', { v1: fmt(q.migliore.data, 'd MMM yyyy'), v3: f1(q.migliore.reale), v5: f1(q.migliore.pct) })}</p>}
          </section>

          {q.classi.length > 0 && (
            <section className="card">
              <div className="card-title">{tr('Il tuo livello tra i tiratori incontrati')}</div>
              <div className="list">
                {q.classi.map((c) => (
                  <div key={c.cls} style={{ display: 'grid', gridTemplateColumns: '108px 1fr 48px', gap: 10, alignItems: 'center', fontSize: 14 }}>
                    <span className="label" style={{ color: c.cls === q.livello.simile ? 'var(--accent)' : undefined }}>{NOMI_CLASSI[c.cls]}</span>
                    <div className="progresso" style={{ marginTop: 0, height: 10 }}><span style={{ width: `${Math.min(100, c.mediana)}%`, background: c.cls === q.livello.simile ? 'var(--accent-fill)' : 'var(--surface-3)', outline: '1px solid var(--border)' }} /></div>
                    <b style={{ textAlign: 'right' }}>{f1(c.mediana)}</b>
                  </div>
                ))}
                <div style={{ display: 'grid', gridTemplateColumns: '108px 1fr 48px', gap: 10, alignItems: 'center', fontSize: 14 }}>
                  <span className="label" style={{ color: 'var(--text)' }}>{tr('Tu (ultime)')}</span>
                  <div className="progresso" style={{ marginTop: 0, height: 10 }}><span style={{ width: `${Math.min(100, mioRecente)}%`, background: 'var(--ok)' }} /></div>
                  <b style={{ textAlign: 'right' }}>{f1(mioRecente)}</b>
                </div>
              </div>
              <p className="prose" style={{ fontSize: 13, margin: '10px 0 0' }}>{tr('Mediana del punteggio reale per classe, calcolata su tutti i tiratori delle gare che hai importato.')}{q.livello.simile && <>{' '}{tr('Oggi il tuo livello è vicino a quello tipico della classe')}{' '}<b>{NOMI_CLASSI[q.livello.simile]}</b>{q.livello.sopra ? <>{tr('; fai meglio del {v1}% dei {v3} incontrati', { v1: Math.round(q.livello.percentile[q.livello.sopra] ?? 0), v3: NOMI_CLASSI[q.livello.sopra] })}</> : ''}.</>}
              </p>
            </section>
          )}

          {q.ambizione && (
            <section className="card">
              <div className="card-title">{tr('A cosa puoi ambire')}</div>
              <p style={{ margin: 0 }}>{tr('Con il livello delle ultime gare e la tendenza attuale, nei prossimi mesi è realistico un punteggio reale tra')}{' '}<b>{f1(q.ambizione.realeTra[0])}</b> e <b>{f1(q.ambizione.realeTra[1])}</b>{tr('. In un campo come quelli che hai trovato finora corrisponde a circa')}{' '}<b>{Math.round(q.ambizione.pctTra[0])}–{Math.round(q.ambizione.pctTra[1])}%</b>{' '}{tr('in classifica.')}</p>
              <p className="prose" style={{ fontSize: 12, margin: '6px 0 0' }}>{tr('Stima prudente: livello recente più una parte della tendenza, con la tua variabilità da gara a gara.')}</p>
            </section>
          )}

          {(q.forti.length > 0 || q.deboli.length > 0) && (
            <section className="card">
              <div className="card-title">{tr('Punti di forza e da migliorare')}</div>
              <ul className="obiettivo-righe azioni">{q.forti.map((t) => <li key={t} style={{ color: 'var(--ok)' }}><span style={{ color: 'var(--text)' }}>{t}</span></li>)}</ul>
              <ul className="obiettivo-righe azioni">{q.deboli.map((t) => <li key={t} style={{ color: 'var(--fuoco)' }}><span style={{ color: 'var(--text)' }}>{t}</span></li>)}</ul>
            </section>
          )}
        </>
      )}

      <AbilitaMisurate profilo={profilo} />

      <section className="card">
        <div className="card-title">{tr('Allenamento e testa')}</div>
        <div className="stats">
          <div className="stat"><div className="v">{q.allenamento.sessioni}</div><div className="l">{tr('Sessioni ({fuoco} a fuoco, {bianco} in bianco)', { fuoco: q.allenamento.fuoco, bianco: q.allenamento.bianco })}</div></div>
          <div className="stat"><div className="v">{f1(q.allenamento.perMese)}</div><div className="l">{tr('Sessioni al mese')}</div></div>
          <div className="stat"><div className="v">{q.allenamento.colpi}</div><div className="l">{tr('Colpi sparati')}</div></div>
        </div>
        {q.testa ? (
          <p className="prose" style={{ margin: '10px 0 0', fontSize: 14 }}>{tr('Dal diario ({voci} voci): umore {v3}/5, energia {v5}/5, concentrazione {v7}/5', { voci: q.testa.voci, v3: f1(q.testa.umore), v5: f1(q.testa.energia), v7: f1(q.testa.concentrazione) })}{q.testa.sonno ? tr(', {v0} ore di sonno', { v0: f1(q.testa.sonno) }) : ''}.
          </p>
        ) : <p className="prose" style={{ margin: '10px 0 0', fontSize: 14 }}>{tr('Scrivi nel diario: umore, energia e concentrazione entrano nel quadro.')}</p>}
      </section>

      {(profilo?.obiettivi?.length ?? 0) > 0 && (
        <section className="card">
          <div className="card-title"><span>{tr('Obiettivi')}</span><Link to="/profilo">{tr('Modifica')}</Link></div>
          <div className="list">{profilo!.obiettivi!.map((o) => <CardObiettivo key={o.id} o={o} dati={dati} compatta />)}</div>
        </section>
      )}

      <section className="card">
        <div className="card-title"><span><Sparkles size={18} style={{ verticalAlign: -3 }} />{' '}{tr('Il commento del coach (AI)')}</span></div>
        {salvato?.c ? (
          <div className="commento-ai">
            <p style={{ marginTop: 0 }}>{salvato.c.sintesi}</p>
            <p>{salvato.c.crescita}</p>
            <p><b>{tr('A cosa puoi ambire.')}</b> {salvato.c.ambizione}</p>
            {salvato.c.puntiForza?.length > 0 && <><div className="label">{tr('Punti di forza')}</div><ul className="obiettivo-righe azioni">{salvato.c.puntiForza.map((x) => <li key={x}>{x}</li>)}</ul></>}
            {salvato.c.daMigliorare?.length > 0 && <><div className="label" style={{ marginTop: 8 }}>{tr('Da migliorare')}</div><ul className="obiettivo-righe azioni">{salvato.c.daMigliorare.map((x) => <li key={x}>{x}</li>)}</ul></>}
            {salvato.c.prossimi30giorni?.length > 0 && <><div className="label" style={{ marginTop: 8 }}>{tr('Prossimi 30 giorni')}</div><ul className="obiettivo-righe azioni">{salvato.c.prossimi30giorni.map((x) => <li key={x}>{x}</li>)}</ul></>}
            {salvato.c.mente && <p><Brain size={16} style={{ verticalAlign: -3 }} /> {salvato.c.mente}</p>}
            <div className="meta">{tr('Aggiornato il {v1}', { v1: fmt(salvato.data.slice(0, 10), 'd MMM yyyy') })}</div>
          </div>
        ) : (
          <p className="prose" style={{ margin: 0, fontSize: 14 }}>{tr('L’AI che hai collegato in Impostazioni legge il tuo storico (gare, allenamenti, diario, obiettivi) e ti scrive un quadro della situazione con le priorità dei prossimi 30 giorni. Partono solo numeri e statistiche: nessun nome degli altri tiratori.')}</p>
        )}
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn primary" onClick={chiediAI} disabled={occupato}>
            {occupato ? <Loader2 size={18} className="spin" /> : <Sparkles size={18} />} {salvato?.c ? tr('Aggiorna il commento') : tr('Chiedi il quadro al coach')}
          </button>
        </div>
        {errore && <div role="alert" style={{ color: 'var(--accent-strong)', fontSize: 13, marginTop: 8, wordBreak: 'break-word' }}>{errore}</div>}
      </section>
    </div>
  )
}
