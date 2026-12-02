/**
 * Locandine in testo libero (molte gare estere, es. match book australiani o briefing scritti a mano in Word):
 * "STAGE 11 … START POSITION: … HANDGUN READY CONDITION: … Rounds to be scored: 24 Rounds, 120 Points. Targets: 11 IPSC Targets, 2 IPSC Mini Poppers."
 * Ultima possibilità dopo il formato tabellare IPSC/FITDS e quello da club. Niente rete, niente AI.
 */
import type { PaginaPdf, StageLetto, TipoCorso } from './tipi'

const norm = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Testo della pagina riga per riga, dall'alto in basso. */
function righePagina(p: PaginaPdf): string[] {
  const ord = p.items.filter((i) => i.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x)
  const out: { y: number; parti: string[] }[] = []
  for (const it of ord) {
    const r = out.find((x) => Math.abs(x.y - it.y) <= 2)
    if (r) r.parti.push(it.str)
    else out.push({ y: it.y, parti: [it.str] })
  }
  return out.map((r) => norm(r.parti.join(' '))).filter(Boolean)
}

const ETICHETTE: [keyof Pick<StageLetto, 'posizionePartenza' | 'prontoTiratore' | 'prontoArma' | 'procedura' | 'note' | 'segnalePartenza'> | 'punteggio' | 'bersagli' | 'altro', RegExp][] = [
  ['posizionePartenza', /^(start(ing)? position|start location)\s*:?/i],
  ['prontoArma', /^((handgun|firearm|gun|pcc|handgun\/pcc) ready (condition|position)|ready condition)\s*:?/i],
  ['prontoTiratore', /^(competitor|shooter) ready (condition|position)\s*:?/i],
  ['segnalePartenza', /^(time starts?|start signal)\s*:?/i],
  ['procedura', /^(stage procedure|procedure|course description)\s*:?/i],
  ['note', /^(briefing notes|design notes|notes)\s*:?/i],
  ['punteggio', /^(scoring|rounds to be scored|minimum (number of )?rounds( required)?|min\.? rounds|round count|number of rounds)\b/i],
  ['bersagli', /^targets?\s*:/i],
  ['altro', /^(safety angles?|range|regards|page \d+|stage \d+)/i],
]

const num = (t: string, re: RegExp) => { const m = t.match(re); return m ? Number(m[1]) : 0 }

export function stageTesto(p: PaginaPdf): Omit<StageLetto, 'numero'> | null {
  const rr = righePagina(p)
  const testo = rr.join('\n')
  if (!/\bstage\s*(no\.?|number|#)?\s*:?\s*\d{1,2}\b/i.test(testo)) return null
  const colpi = num(testo, /(?:rounds to be scored|minimum (?:number of )?rounds(?: required)?|min\.? rounds|round count|number of rounds)\s*:?\s*(\d{1,3})/i)
  if (!colpi) return null

  // blocchi: dall'etichetta fino alla prossima etichetta nota
  const blocchi: Record<string, string[]> = {}
  let corrente: string | null = null
  for (const r of rr) {
    const e = ETICHETTE.find(([, re]) => re.test(r))
    if (e) {
      corrente = e[0]
      const resto = r.replace(e[1], '').trim()
      ;(blocchi[corrente] ??= []).push(resto)
    } else if (corrente) (blocchi[corrente] ??= []).push(r)
  }
  const b = (k: string) => norm((blocchi[k] ?? []).join(' '))
  const bersagliTesto = `${b('bersagli')} ${b('punteggio')}`
  const conta = (re: RegExp) => [...bersagliTesto.matchAll(re)].reduce((a, m) => a + Number(m[1]), 0)
  const bersagli = {
    carta: conta(/(\d+)\s+(?:IPSC\s+)?(?:paper\s+)?targets?\b/gi),
    miniCarta: conta(/(\d+)\s+(?:IPSC\s+)?mini\s+(?:paper\s+)?targets?\b/gi),
    popper: conta(/(\d+)\s+(?:IPSC\s+)?poppers?\b/gi),
    miniPopper: conta(/(\d+)\s+(?:IPSC\s+)?mini\s+poppers?\b/gi),
    piastre: conta(/(\d+)\s+(?:IPSC\s+)?(?:metal\s+)?plates?\b/gi),
    noShoot: conta(/(\d+)\s+(?:IPSC\s+)?no-?shoots?\b/gi),
  }
  // "2 IPSC Mini Targets" è contato anche come carta dalla prima espressione: lo tolgo
  bersagli.carta = Math.max(0, bersagli.carta - bersagli.miniCarta)
  const puntiMax = num(bersagliTesto, /(\d{2,3})\s*points?/i) || bersagli.carta * 10 + bersagli.miniCarta * 10 + (bersagli.popper + bersagli.miniPopper + bersagli.piastre) * 5
  const m = testo.match(/\b(short|medium|long)\s+course\b/i)
  const tipo = (m ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() : colpi <= 12 ? 'Short' : colpi <= 24 ? 'Medium' : 'Long') as TipoCorso
  const etichetteDisegno = [...new Set(testo.match(/\b(T|MT|P|MP|PP|PL|NS|SW)\d{1,2}\b/g) ?? [])].sort((a, c) => a.localeCompare(c, 'en', { numeric: true }))
  return {
    pagina: p.numero,
    lingua: 'en',
    tipo,
    colpi,
    puntiMax,
    segnalePartenza: b('segnalePartenza'),
    bersagli,
    posizionePartenza: b('posizionePartenza'),
    prontoTiratore: b('prontoTiratore'),
    prontoArma: b('prontoArma'),
    procedura: b('procedura'),
    note: b('note'),
    etichetteDisegno,
    tabellaTopY: 0,
    flag: {} as StageLetto['flag'],
    attivazioni: [],
  }
}
