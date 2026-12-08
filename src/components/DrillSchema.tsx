import { Maximize2, Trash2, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent as PE } from 'react'
import type { ElementoSchema, Schema, TipoElemento } from '../allenamento/schemi'
import { t as tr, SEP } from '../i18n/i18n'

const COL = {
  carta: '#c9a77a', cartaBordo: '#8a6c45', ns: '#f4f4f2', acciaio: '#2f6fd6', acciaioBordo: '#173f80',
  tiratore: 'var(--accent)', muro: '#5b5b63', freccia: 'var(--gara)', linea: 'var(--fuoco)', tavolo: '#7a5a3a',
}

const LINEARI: TipoElemento[] = ['muro', 'freccia', 'linea']

interface Vista { minX: number; maxX: number; minY: number; maxY: number; W: number; H: number; sx: number; sy: number }

function calcolaVista(el: ElementoSchema[], fissa?: { minX: number; maxX: number; minY: number; maxY: number }, hMax = 400): Vista {
  let minX: number, maxX: number, minY: number, maxY: number
  if (fissa) ({ minX, maxX, minY, maxY } = fissa)
  else {
    const xs = el.flatMap((e) => [e.x, e.x2 ?? e.x])
    const ys = el.flatMap((e) => [e.y, e.y2 ?? e.y])
    minX = Math.min(-2.5, ...xs) - 1.4; maxX = Math.max(2.5, ...xs) + 1.4
    minY = Math.min(-1, ...ys) - 1.8; maxY = Math.max(3, ...ys) + 2.4
  }
  const W = 360
  const sx = W / (maxX - minX)
  const sy = Math.min(sx, hMax / (maxY - minY))
  return { minX, maxX, minY, maxY, W, H: (maxY - minY) * sy, sx, sy }
}

const px = (v: Vista, x: number) => (x - v.minX) * v.sx
const py = (v: Vista, y: number) => v.H - (y - v.minY) * v.sy

/** Bersaglio IPSC ottagonale (46 × 58 cm) visto di fronte, con zone A, C e D accennate. */
function Sagoma({ cx, cy, h, fill, stroke, zone = true }: { cx: number; cy: number; h: number; fill: string; stroke: string; zone?: boolean }) {
  const ottagono = (w: number, hh: number, tx: number, ty: number) => {
    const l = cx - w / 2, r = cx + w / 2, t = cy - hh / 2, b = cy + hh / 2
    return `M${l + tx},${t} L${r - tx},${t} L${r},${t + ty} L${r},${b - ty} L${r - tx},${b} L${l + tx},${b} L${l},${b - ty} L${l},${t + ty} Z`
  }
  const w = h * 0.79
  return (
    <g>
      <path d={ottagono(w, h, w * 0.27, h * 0.24)} fill={fill} stroke={stroke} strokeWidth={1} />
      {zone && h >= 14 && (
        <>
          <path d={ottagono(w * 0.66, h * 0.8, w * 0.17, h * 0.17)} fill="none" stroke={stroke} strokeWidth={0.6} opacity={0.55} />
          <rect x={cx - w * 0.15} y={cy - h * 0.3} width={w * 0.3} height={h * 0.56} rx={w * 0.12} fill="none" stroke={stroke} strokeWidth={0.6} opacity={0.7} />
        </>
      )}
    </g>
  )
}

function Elemento({ e, v, sel }: { e: ElementoSchema; v: Vista; sel: boolean }) {
  const x = px(v, e.x), y = py(v, e.y)
  const s = Math.max(16, Math.min(30, v.sx * 0.6))
  const evid = sel ? { filter: 'drop-shadow(0 0 4px var(--accent))' } : undefined
  const etichetta = (dy: number) => (
    <>
      {e.id && <text x={x} y={y + dy} textAnchor="middle" fontSize={10} fontWeight={700} fill="var(--text)">{e.id}</text>}
      {e.nota && <text x={x} y={y - s * 0.75 - 4} textAnchor="middle" fontSize={9.5} fill="var(--accent)">{e.nota}</text>}
    </>
  )
  switch (e.t) {
    case 'carta':
    case 'mini':
      return <g style={evid}><Sagoma cx={x} cy={y} h={e.t === 'mini' ? s * 0.75 : s} fill={COL.carta} stroke={COL.cartaBordo} />{etichetta(s * 0.5 + 11)}</g>
    case 'noshoot':
      return <g style={evid}><Sagoma cx={x} cy={y} h={s} fill={COL.ns} stroke="#999" zone={false} /><text x={x} y={y + 3} textAnchor="middle" fontSize={8} fontWeight={800} fill="#c33">{tr('NS')}</text></g>
    case 'popper':
    case 'miniPopper': {
      // sagoma del popper IPSC: testa tonda, collo stretto, corpo che si allarga, base
      const h = e.t === 'popper' ? s * 1.35 : s * 0.85
      const top = y - h / 2
      const rT = h * 0.17, collo = h * 0.07, base = h * 0.2
      const yC = top + rT * 2
      const corpo = `M${x - collo},${yC - rT * 0.25} L${x - base},${y + h / 2 - h * 0.08} L${x + base},${y + h / 2 - h * 0.08} L${x + collo},${yC - rT * 0.25} Z`
      return (
        <g style={evid}>
          <path d={corpo} fill={COL.acciaio} stroke={COL.acciaioBordo} strokeWidth={1} />
          <circle cx={x} cy={top + rT} r={rT} fill={COL.acciaio} stroke={COL.acciaioBordo} strokeWidth={1} />
          <rect x={x - base * 1.15} y={y + h / 2 - h * 0.08} width={base * 2.3} height={h * 0.08} fill={COL.acciaioBordo} />
          {e.id && <text x={x} y={y + h / 2 + 11} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="var(--text)">{e.id}</text>}
        </g>
      )
    }
    case 'piastra': {
      const r = s * 0.24
      const asta = e.variante !== 'terra'
      return (
        <g style={evid}>
          {asta
            ? <line x1={x} y1={y + r} x2={x} y2={y + r + s * 0.75} stroke={COL.acciaioBordo} strokeWidth={2} />
            : <line x1={x - r * 1.2} y1={y + r + 2} x2={x + r * 1.2} y2={y + r + 2} stroke={COL.acciaioBordo} strokeWidth={2.5} />}
          <circle cx={x} cy={y} r={r} fill={COL.acciaio} stroke={COL.acciaioBordo} strokeWidth={1} />
          {e.id && <text x={x} y={y + (asta ? r + s * 0.75 + 10 : r + 13)} textAnchor="middle" fontSize={9} fill="var(--muted)">{e.id}</text>}
        </g>
      )
    }
    case 'bobber': {
      // perno in basso, braccio che oscilla: l'arco con le frecce indica il movimento
      const L = s * 1.25
      const piatto = e.variante === 'piatto'
      const passata = e.variante === 'passata'
      const ang = (g: number) => [x + Math.sin((g * Math.PI) / 180) * L, y - Math.cos((g * Math.PI) / 180) * L]
      const [ax, ay] = ang(-55), [bx, by] = ang(55)
      const [tx, ty] = ang(25)
      return (
        <g style={evid}>
          <path d={`M${ax},${ay} A${L},${L} 0 0 1 ${bx},${by}`} fill="none" stroke="var(--gara)" strokeWidth={1.4} strokeDasharray="4 3" markerEnd="url(#punta)" markerStart="url(#punta)" />
          <line x1={x} y1={y} x2={tx} y2={ty} stroke={COL.acciaioBordo} strokeWidth={2.5} />
          <circle cx={x} cy={y} r={3.5} fill="var(--text)" />
          {piatto
            ? <circle cx={tx} cy={ty} r={s * 0.3} fill={COL.acciaio} stroke={COL.acciaioBordo} />
            : <Sagoma cx={tx} cy={ty} h={s} fill={COL.carta} stroke={COL.cartaBordo} />}
          {passata && <rect x={x - L * 1.05} y={y - L * 1.2} width={L * 0.95} height={L * 1.15} fill="#5b5b63" opacity={0.9} rx={2} />}
          {e.id && <text x={x} y={y + 14} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="var(--text)">{e.id}</text>}
          {e.nota && <text x={tx + s * 0.6} y={ty - s * 0.4} fontSize={9.5} fill="var(--accent)">{e.nota}</text>}
        </g>
      )
    }
    case 'tiratore': {
      const r = 9
      const dir = e.verso === 'indietro' ? 1 : -1
      return (
        <g style={evid}>
          <circle cx={x} cy={y} r={r} fill={COL.tiratore} />
          <path d={`M${x - 5},${y + dir * 4} L${x},${y + dir * (r + 7)} L${x + 5},${y + dir * 4}`} fill={COL.tiratore} />
          <text x={x} y={y + 3.5} textAnchor="middle" fontSize={9} fontWeight={800} fill="var(--accent-ink)">{tr('TU')}</text>
          {e.verso === 'indietro' && <text x={x} y={y + 26} textAnchor="middle" fontSize={9} fill="var(--muted)">{tr('di spalle')}</text>}
        </g>
      )
    }
    case 'box': {
      const l = 1.3 * v.sx
      return <g style={evid}><rect x={x - l / 2} y={y - l / 2} width={l} height={l} fill="none" stroke="var(--muted)" strokeDasharray="5 3" strokeWidth={1.5} />{e.id && <text x={x - l / 2 + 4} y={y - l / 2 + 11} fontSize={9} fill="var(--muted)">{e.id}</text>}</g>
    }
    case 'barile': {
      const r = Math.max(7, 0.3 * v.sx)
      return <g style={evid}><circle cx={x} cy={y} r={r} fill="#1f5fae" stroke="#163f72" strokeWidth={1.5} /><circle cx={x} cy={y} r={r * 0.55} fill="none" stroke="#0e2a4d" strokeWidth={2} /></g>
    }
    case 'tavolo': {
      const w = 1.2 * v.sx, h = Math.max(10, 0.5 * v.sy)
      return <g style={evid}><rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={2} fill={COL.tavolo} /><text x={x} y={y + 3} textAnchor="middle" fontSize={8} fill="#fff">{tr('tavolo')}</text></g>
    }
    case 'muro':
    case 'freccia':
    case 'linea': {
      const x2 = px(v, e.x2 ?? e.x), y2 = py(v, e.y2 ?? e.y)
      if (e.t === 'muro') return <line style={evid} x1={x} y1={y} x2={x2} y2={y2} stroke={COL.muro} strokeWidth={7} strokeLinecap="round" />
      if (e.t === 'linea') return <line style={evid} x1={x} y1={y} x2={x2} y2={y2} stroke={COL.linea} strokeWidth={2} strokeDasharray="6 4" />
      return <line style={evid} x1={x} y1={y} x2={x2} y2={y2} stroke={COL.freccia} strokeWidth={3} markerEnd="url(#punta)" />
    }
  }
}

/** Ingrandimento dell'editor: origine e scala della viewBox (k = 1 tutto il campo). */
export interface Zoom { x: number; y: number; k: number }

function Tela({ schema, v, sel, children, svgRef, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, etichetta, zoom }: {
  schema: Schema; v: Vista; sel?: number | null; children?: React.ReactNode; svgRef?: React.Ref<SVGSVGElement>
  onPointerDown?: (e: PE<SVGSVGElement>) => void; onPointerMove?: (e: PE<SVGSVGElement>) => void; onPointerUp?: (e: PE<SVGSVGElement>) => void
  onPointerCancel?: (e: PE<SVGSVGElement>) => void; etichetta: string; zoom?: Zoom
}) {
  const k = zoom?.k ?? 1
  const tutte = [...new Set(schema.elementi.filter((e) => ['carta', 'mini', 'popper', 'miniPopper', 'piastra', 'bobber'].includes(e.t) && e.y > 0).map((e) => Math.round(e.y * 2) / 2))].sort((a, b) => a - b)
  // niente etichette sovrapposte
  const distanze = tutte.filter((d, i) => i === 0 || (d - tutte[i - 1]) * v.sy >= 14)
  return (
    <svg ref={svgRef} viewBox={zoom ? `${zoom.x} ${zoom.y} ${v.W / k} ${v.H / k}` : `0 0 ${v.W} ${v.H}`} width="100%" role="img" aria-label={etichetta} className="drill-schema"
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel ?? onPointerUp} style={{ touchAction: onPointerDown ? 'none' : undefined }}>
      <defs>
        <marker id="punta" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={COL.freccia} /></marker>
      </defs>
      <rect x={0} y={0} width={v.W} height={v.H} fill="var(--bg)" rx={10} />
      {/* parapalle */}
      <rect x={0} y={0} width={v.W} height={10} fill="#2a2a30" rx={4} />
      {/* linea di tiro */}
      <line x1={8} x2={v.W - 8} y1={py(v, 0)} y2={py(v, 0)} stroke="var(--faint)" strokeDasharray="2 4" />
      {/* distanze */}
      {distanze.map((d) => (
        <g key={d}>
          <line x1={22} x2={v.W - 8} y1={py(v, d)} y2={py(v, d)} stroke="var(--surface-3)" strokeDasharray="1 5" />
          <text x={6} y={py(v, d) + 3} fontSize={9.5} fontWeight={700} fill="var(--muted)">{String(d).replace('.', SEP)} m</text>
        </g>
      ))}
      {k > 1 && (() => {
        // griglia di riferimento quando ingrandisci: 1 m, e 50 cm da ×3
        const p = k >= 3 ? 0.5 : 1
        const xs: number[] = [], ys: number[] = []
        for (let x = Math.ceil(v.minX / p) * p; x <= v.maxX; x += p) xs.push(x)
        for (let y = Math.ceil(v.minY / p) * p; y <= v.maxY; y += p) ys.push(y)
        return (
          <g aria-hidden="true">
            {xs.map((x) => <line key={`x${x}`} x1={px(v, x)} x2={px(v, x)} y1={0} y2={v.H} stroke="var(--surface-3)" strokeWidth={(Math.abs(x % 1) < 0.01 ? 1 : 0.5) / k} />)}
            {ys.map((y) => <line key={`y${y}`} x1={0} x2={v.W} y1={py(v, y)} y2={py(v, y)} stroke="var(--surface-3)" strokeWidth={(Math.abs(y % 1) < 0.01 ? 1 : 0.5) / k} />)}
            {ys.filter((y) => Math.abs(y % 1) < 0.01).map((y) => <text key={`t${y}`} x={(zoom?.x ?? 0) + 4 / k} y={py(v, y) - 2 / k} fontSize={9 / k} fill="var(--muted)">{y} m</text>)}
          </g>
        )
      })()}
      {schema.elementi.map((e, i) => (k === 1 || LINEARI.includes(e.t)
        ? <Elemento key={i} e={e} v={v} sel={sel === i} />
        // ingrandendo, i simboli restano della stessa misura a schermo: si vede meglio dove cadono
        : <g key={i} transform={`translate(${px(v, e.x)} ${py(v, e.y)}) scale(${1 / k}) translate(${-px(v, e.x)} ${-py(v, e.y)})`}><Elemento e={e} v={v} sel={sel === i} /></g>))}
      {children}
    </svg>
  )
}

export function DrillSchema({ schema, titolo }: { schema: Schema; titolo: string }) {
  const v = calcolaVista(schema.elementi)
  return <Tela schema={schema} v={v} etichetta={tr('Disegno del drill {titolo}', { titolo })} />
}

/* ---------- Editor per i drill personali ---------- */

type Strumento = { t: TipoElemento | 'sposta'; label: string; variante?: string }
const STRUMENTI: Strumento[] = [
  { t: 'sposta', label: tr('Sposta') }, { t: 'carta', label: tr('Carta') }, { t: 'mini', label: tr('Mini') }, { t: 'noshoot', label: 'No-shoot' },
  { t: 'popper', label: tr('Popper') }, { t: 'miniPopper', label: tr('Mini popper') },
  { t: 'piastra', label: tr('Piastra su asta'), variante: 'asta' }, { t: 'piastra', label: tr('Piastra a terra'), variante: 'terra' },
  { t: 'bobber', label: tr('Bobber laterale'), variante: 'laterale' }, { t: 'bobber', label: tr('Bobber in passata'), variante: 'passata' }, { t: 'bobber', label: tr('Bobber con piatto'), variante: 'piatto' },
  { t: 'tiratore', label: tr('Tiratore') }, { t: 'box', label: tr('Box') }, { t: 'tavolo', label: tr('Tavolo') }, { t: 'barile', label: tr('Barile') },
  { t: 'muro', label: tr('Parete') }, { t: 'linea', label: tr('Fault line') }, { t: 'freccia', label: tr('Movimento') },
]
const chiave = (x: Strumento) => `${x.t}${x.variante ? `:${x.variante}` : ''}`

/** Posizioni a 25 cm; ingrandendo, a 10 cm. */
const arrot = (n: number, passo = 0.25) => Number((Math.round(n / passo) * passo).toFixed(2))
const CAMPI = [
  { nome: '12 × 12 m', l: 12, p: 12 }, { nome: '12 × 25 m', l: 12, p: 25 }, { nome: '20 × 25 m', l: 20, p: 25 }, { nome: '30 × 30 m', l: 30, p: 30 },
]

export type Mappatore = (x: number, y: number) => [number, number]

export function EditorSchema({ schema, onChange, campo, extra, onSelect, strumenti }: {
  schema: Schema; onChange: (s: Schema) => void
  /** campo in metri (stage designer); senza, l'editor dei drill da 12 o 25 m */
  campo?: { larghezza: number; profondita: number }
  /** disegni aggiuntivi sopra lo schema (raggi visivi, percorso) */
  extra?: (m: Mappatore) => React.ReactNode
  onSelect?: (i: number | null) => void
  strumenti?: (TipoElemento | 'sposta')[]
}) {
  const el = schema.elementi
  const [strumentoK, setStrumentoK] = useState('carta')
  const strumentoSel = STRUMENTI.find((x) => chiave(x) === strumentoK) ?? STRUMENTI[1]
  const strumento = strumentoSel.t
  const [sel, setSelInt] = useState<number | null>(null)
  const setSel = (i: number | null) => { setSelInt(i); onSelect?.(i) }
  const [dimInt, setDim] = useState(() => {
    const maxY = Math.max(10, ...schema.elementi.map((e) => Math.max(e.y, e.y2 ?? 0) + 2))
    const maxX = Math.max(5, ...schema.elementi.map((e) => Math.max(Math.abs(e.x), Math.abs(e.x2 ?? 0)) + 1))
    return CAMPI.find((c) => c.l / 2 >= maxX && c.p >= maxY) ?? CAMPI[CAMPI.length - 1]
  })
  const dim = campo ? { l: campo.larghezza, p: campo.profondita } : dimInt
  const svg = useRef<SVGSVGElement>(null)
  const trascina = useRef<{ i: number; dx: number; dy: number; linea?: boolean } | null>(null)
  // la vista copre sempre tutti gli elementi: niente bersagli finiti fuori dal campo e impossibili da toccare
  const fuori = (k: 'x' | 'y', f: (...v: number[]) => number) => f(...el.map((e) => f(e[k], (k === 'x' ? e.x2 : e.y2) ?? e[k])))
  const v = calcolaVista(schema.elementi, {
    minX: Math.min(-dim.l / 2, el.length ? fuori('x', Math.min) - 1 : 0), maxX: Math.max(dim.l / 2, el.length ? fuori('x', Math.max) + 1 : 0),
    minY: Math.min(dim.p > 12 ? -3 : -5, el.length ? fuori('y', Math.min) - 1.5 : 0), maxY: Math.max(dim.p, el.length ? fuori('y', Math.max) + 1 : 0),
  }, dim.p > 12 ? 560 : 400)
  const mappa: Mappatore = (x, y) => [px(v, x), py(v, y)]

  const punto = (e: PE<SVGSVGElement>) => {
    const p = svg.current!.createSVGPoint()
    p.x = e.clientX; p.y = e.clientY
    const q = p.matrixTransform(svg.current!.getScreenCTM()!.inverse())
    return { x: q.x / v.sx + v.minX, y: (v.H - q.y) / v.sy + v.minY }
  }
  const aggiorna = (i: number, patch: Partial<ElementoSchema>) => onChange({ elementi: el.map((e, k) => (k === i ? { ...e, ...patch } : e)) })
  const vicino = (x: number, y: number) => {
    let best = -1, dist = 0.9
    el.forEach((e, i) => {
      const d = LINEARI.includes(e.t)
        ? Math.min(Math.hypot(e.x - x, e.y - y), Math.hypot((e.x2 ?? e.x) - x, (e.y2 ?? e.y) - y))
        : Math.hypot(e.x - x, e.y - y)
      if (d < dist) { dist = d; best = i }
    })
    return best
  }

  // ---- zoom con due dita (o rotella / pulsanti), pan con due dita o trascinando il vuoto quando sei ingrandito
  const [zoom, setZoom] = useState<Zoom>({ x: 0, y: 0, k: 1 })
  const passo = zoom.k >= 2 ? 0.1 : 0.25
  const dita = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ d0: number; z0: Zoom; u: { x: number; y: number } } | null>(null)
  const pan = useRef<{ cx: number; cy: number; z0: Zoom } | null>(null)
  const inAttesa = useRef<{ p: { x: number; y: number }; cx: number; cy: number; mosso: boolean } | null>(null)
  const limita = (z: Zoom): Zoom => {
    const k = Math.min(6, Math.max(1, z.k))
    const w = v.W / k, h = v.H / k
    return { k, x: Math.min(v.W - w, Math.max(0, z.x)), y: Math.min(v.H - h, Math.max(0, z.y)) }
  }
  /** punto dello schermo → coordinate della viewBox (unità SVG, non metri) */
  const inVista = (cx: number, cy: number, z: Zoom) => {
    const r = svg.current!.getBoundingClientRect()
    return { x: z.x + ((cx - r.left) / r.width) * (v.W / z.k), y: z.y + ((cy - r.top) / r.height) * (v.H / z.k) }
  }
  /** zoom attorno a un punto dello schermo */
  const zoomSu = (cx: number, cy: number, k: number, z0 = zoom) => {
    const u = inVista(cx, cy, z0)
    const r = svg.current!.getBoundingClientRect()
    const w = v.W / k, h = v.H / k
    setZoom(limita({ k, x: u.x - ((cx - r.left) / r.width) * w, y: u.y - ((cy - r.top) / r.height) * h }))
  }
  const zoomCentro = (fattore: number) => {
    const r = svg.current!.getBoundingClientRect()
    zoomSu(r.left + r.width / 2, r.top + r.height / 2, zoom.k * fattore)
  }
  // rotella del mouse / pinch del trackpad sul Mac
  useEffect(() => {
    const el = svg.current
    if (!el) return
    const ruota = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 30) return
      e.preventDefault()
      setZoom((z) => {
        const k = Math.min(6, Math.max(1, z.k * Math.exp(-e.deltaY * 0.01)))
        const r = el.getBoundingClientRect()
        const u = { x: z.x + ((e.clientX - r.left) / r.width) * (v.W / z.k), y: z.y + ((e.clientY - r.top) / r.height) * (v.H / z.k) }
        const w = v.W / k, h = v.H / k
        return limita({ k, x: u.x - ((e.clientX - r.left) / r.width) * w, y: u.y - ((e.clientY - r.top) / r.height) * h })
      })
    }
    el.addEventListener('wheel', ruota, { passive: false })
    return () => el.removeEventListener('wheel', ruota)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  const crea = (p: { x: number; y: number }) => {
    const nuovo: ElementoSchema = { t: strumento as TipoElemento, x: arrot(p.x, passo), y: arrot(p.y, passo), ...(strumentoSel.variante ? { variante: strumentoSel.variante } : {}) }
    if (strumento === 'bobber') { nuovo.id = `B${el.filter((x) => x.t === 'bobber').length + 1}`; nuovo.nota = strumentoSel.variante === 'piatto' ? '×1' : '×2' }
    if (LINEARI.includes(strumento as TipoElemento)) { nuovo.x2 = nuovo.x; nuovo.y2 = nuovo.y }
    if (['carta', 'mini'].includes(strumento)) {
      nuovo.id = `T${el.filter((x) => x.t === 'carta' || x.t === 'mini').length + 1}`
      nuovo.nota = '×2'
    }
    if (strumento === 'popper' || strumento === 'miniPopper') nuovo.id = `${strumento === 'popper' ? 'PP' : 'MP'}${el.filter((x) => x.t === strumento).length + 1}`
    if (strumento === 'piastra') nuovo.id = `PL${el.filter((x) => x.t === 'piastra').length + 1}`
    if (strumento === 'box') nuovo.id = `P${el.filter((x) => x.t === 'box').length + 1}`
    const i = el.length
    onChange({ elementi: [...el, nuovo] })
    setSel(i)
    return i
  }

  function down(e: PE<SVGSVGElement>) {
    svg.current!.setPointerCapture(e.pointerId)
    dita.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (dita.current.size === 2) {
      // secondo dito: è uno zoom, annullo quello che il primo dito stava iniziando
      const [a, b] = [...dita.current.values()]
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      pinch.current = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: zoom, u: inVista(mid.x, mid.y, zoom) }
      inAttesa.current = null
      pan.current = null
      const t = trascina.current
      trascina.current = null
      if (t?.linea) { onChange({ elementi: el.filter((_, k) => k !== t.i) }); setSel(null) }
      return
    }
    if (dita.current.size > 2) return
    const p = punto(e)
    if (strumento === 'sposta') {
      const i = vicino(p.x, p.y)
      setSel(i >= 0 ? i : null)
      if (i >= 0) trascina.current = { i, dx: p.x - el[i].x, dy: p.y - el[i].y }
      else if (zoom.k > 1) pan.current = { cx: e.clientX, cy: e.clientY, z0: zoom }
      return
    }
    // aggiungo al rilascio (o al primo movimento per le linee): così due dita non lasciano bersagli per sbaglio
    inAttesa.current = { p, cx: e.clientX, cy: e.clientY, mosso: false }
  }
  function move(e: PE<SVGSVGElement>) {
    if (dita.current.has(e.pointerId)) dita.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch.current && dita.current.size >= 2) {
      const [a, b] = [...dita.current.values()]
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const k = Math.min(6, Math.max(1, pinch.current.z0.k * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d0)))
      const r = svg.current!.getBoundingClientRect()
      const u = pinch.current.u
      setZoom(limita({ k, x: u.x - ((mid.x - r.left) / r.width) * (v.W / k), y: u.y - ((mid.y - r.top) / r.height) * (v.H / k) }))
      return
    }
    if (pan.current) {
      const r = svg.current!.getBoundingClientRect()
      const z0 = pan.current.z0
      setZoom(limita({ ...z0, x: z0.x - ((e.clientX - pan.current.cx) / r.width) * (v.W / z0.k), y: z0.y - ((e.clientY - pan.current.cy) / r.height) * (v.H / z0.k) }))
      return
    }
    const att = inAttesa.current
    if (att && Math.hypot(e.clientX - att.cx, e.clientY - att.cy) > 8) {
      att.mosso = true
      if (LINEARI.includes(strumento as TipoElemento)) {
        const i = crea(att.p)
        trascina.current = { i, dx: 0, dy: 0, linea: true }
        inAttesa.current = null
      }
    }
    const t = trascina.current
    if (!t) return
    const p = punto(e)
    if (t.linea) aggiorna(t.i, { x2: arrot(p.x, passo), y2: arrot(p.y, passo) })
    else {
      const o = el[t.i]
      if (!o) return
      const nx = arrot(p.x - t.dx, passo), ny = arrot(p.y - t.dy, passo)
      const patch: Partial<ElementoSchema> = { x: nx, y: ny }
      if (LINEARI.includes(o.t)) { patch.x2 = (o.x2 ?? o.x) + nx - o.x; patch.y2 = (o.y2 ?? o.y) + ny - o.y }
      aggiorna(t.i, patch)
    }
  }
  function up(e: PE<SVGSVGElement>) {
    dita.current.delete(e.pointerId)
    if (pinch.current) { if (dita.current.size < 2) pinch.current = null; return }
    pan.current = null
    const att = inAttesa.current
    inAttesa.current = null
    if (att && !att.mosso && e.type === 'pointerup') crea(att.p)
    const t = trascina.current
    trascina.current = null
    // linea troppo corta = annulla
    if (t?.linea) {
      const x = el[t.i]
      if (x && Math.hypot((x.x2 ?? x.x) - x.x, (x.y2 ?? x.y) - x.y) < 0.5) { onChange({ elementi: el.filter((_, k) => k !== t.i) }); setSel(null) }
    }
  }

  const s = sel !== null ? el[sel] : null
  return (
    <div className="form" style={{ gap: 10 }}>
      <div className="chips">
        {STRUMENTI.filter((x) => !strumenti || strumenti.includes(x.t)).map((x) => (
          <button type="button" key={chiave(x)} className={`chip-giorno${strumentoK === chiave(x) ? ' attivo' : ''}`} style={{ padding: '0 10px', minHeight: 34 }} onClick={() => setStrumentoK(chiave(x))}>{x.label}</button>
        ))}
      </div>
      <p className="prose" style={{ margin: 0, fontSize: 12 }}>
        {strumento === 'sposta' ? tr('Trascina un elemento per spostarlo, toccalo per modificarlo. Due dita per ingrandire.') : LINEARI.includes(strumento as TipoElemento) ? tr('Trascina sul disegno per tracciare.') : tr('Tocca il disegno per aggiungere. I bersagli in alto, tu in basso. Due dita per ingrandire.')}
      </p>
      <div className="tela-zoom">
        <Tela schema={schema} v={v} sel={sel} svgRef={svg} onPointerDown={down} onPointerMove={move} onPointerUp={up} etichetta={tr('Editor del disegno')} zoom={zoom}>{extra?.(mappa)}</Tela>
        <div className="tela-zoom-tasti">
          <button type="button" aria-label={tr('Ingrandisci')} onClick={() => zoomCentro(1.6)} disabled={zoom.k >= 6}><ZoomIn size={18} /></button>
          <button type="button" aria-label={tr('Riduci')} onClick={() => zoomCentro(1 / 1.6)} disabled={zoom.k <= 1}><ZoomOut size={18} /></button>
          {zoom.k > 1 && <button type="button" aria-label={tr('Vedi tutto il campo')} onClick={() => setZoom({ x: 0, y: 0, k: 1 })}><Maximize2 size={16} /></button>}
        </div>
        {zoom.k > 1 && <span className="tela-zoom-k">×{String(Math.round(zoom.k * 10) / 10).replace('.', SEP)} · {tr('passo 10 cm')}</span>}
      </div>
      {el.some((e) => e.id || e.t === 'tiratore') && (
        <div className="chips" aria-label={tr('Elementi del disegno')}>
          {el.map((e, i) => (e.id || e.t === 'tiratore') && (
            <button type="button" key={i} className={`chip${sel === i ? ' on' : ''}`} onClick={() => { setStrumentoK('sposta'); setSel(sel === i ? null : i) }}>
              {e.t === 'tiratore' ? tr('Tu') : e.id}
            </button>
          ))}
        </div>
      )}
      {!campo && (
        <div className="row" style={{ fontSize: 13 }}>
          <span className="label">{tr('Campo')}</span>
          {CAMPI.map((c) => <button type="button" key={c.nome} className={`chip-giorno${dim.l === c.l && dim.p === c.p ? ' attivo' : ''}`} style={{ minHeight: 30, padding: '0 10px' }} onClick={() => setDim(c)}>{c.nome}</button>)}
        </div>
      )}
      {s && sel !== null && (
        <div className="card" style={{ background: 'var(--bg)', padding: 12 }}>
          <div className="fields-3">
            {['carta', 'mini', 'popper', 'miniPopper', 'piastra', 'box', 'noshoot', 'bobber'].includes(s.t) && (
              <div className="field"><label htmlFor="se-id">{tr('Nome')}</label><input id="se-id" className="input" value={s.id ?? ''} onChange={(e) => aggiorna(sel, { id: e.target.value })} /></div>
            )}
            {['carta', 'mini', 'popper', 'miniPopper', 'bobber'].includes(s.t) && (
              <div className="field"><label htmlFor="se-nota">{tr('Colpi / nota')}</label><input id="se-nota" className="input" value={s.nota ?? ''} onChange={(e) => aggiorna(sel, { nota: e.target.value })} /></div>
            )}
            {!LINEARI.includes(s.t) && (
              <div className="field"><label htmlFor="se-x">{tr('Laterale (m)')}</label><input id="se-x" className="input" inputMode="decimal" value={String(s.x).replace('.', SEP)} onChange={(e) => { const n = Number(e.target.value.replace(',', '.')); if (Number.isFinite(n)) aggiorna(sel, { x: n }) }} /></div>
            )}
            {!LINEARI.includes(s.t) && (
              <div className="field"><label htmlFor="se-y">{tr('Distanza (m)')}</label><input id="se-y" className="input" inputMode="decimal" value={String(s.y).replace('.', SEP)} onChange={(e) => { const n = Number(e.target.value.replace(',', '.')); if (Number.isFinite(n)) aggiorna(sel, { y: n }) }} /></div>
            )}
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            {s.t === 'piastra' && (
              <button type="button" className="btn" style={{ minHeight: 36 }} onClick={() => aggiorna(sel, { variante: s.variante === 'terra' ? 'asta' : 'terra' })}>
                {s.variante === 'terra' ? tr('A terra') : tr('Su asta da 1 m')}
              </button>
            )}
            {s.t === 'tiratore' && (
              <button type="button" className="btn" style={{ minHeight: 36 }} onClick={() => aggiorna(sel, { verso: s.verso === 'indietro' ? 'avanti' : 'indietro' })}>
                {s.verso === 'indietro' ? tr('Di spalle') : tr('Fronte ai bersagli')}
              </button>
            )}
            <div className="spacer" />
            <button type="button" className="btn ghost" style={{ minHeight: 36 }} onClick={() => { onChange({ elementi: el.filter((_, k) => k !== sel) }); setSel(null) }}><Trash2 size={16} />{' '}{tr('Togli')}</button>
          </div>
        </div>
      )}
    </div>
  )
}
