import { t } from '../i18n/i18n'
/**
 * Su iPhone l'app installata apre i link esterni in un browser interno.
 * Qui si sceglie una volta in quale browser aprirli (Safari, Chrome…), con gli schemi URL di iOS.
 */
export type Browser = 'app' | 'safari' | 'chrome' | 'firefox' | 'edge' | 'brave'

export const BROWSER: { id: Browser; nome: string }[] = [
  { id: 'safari', nome: 'Safari' },
  { id: 'chrome', nome: 'Chrome' },
  { id: 'firefox', nome: 'Firefox' },
  { id: 'edge', nome: 'Edge' },
  { id: 'brave', nome: 'Brave' },
  { id: 'app', nome: t('Dentro Hitframe') },
]

const CHIAVE = 'hf-browser'

export const suIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const installata = () => (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches
/** Ha senso chiedere il browser: iPhone con l'app installata sulla schermata Home. */
export const sceltaBrowserUtile = () => suIos() && installata()

export function browserScelto(): Browser | null {
  try { return (localStorage.getItem(CHIAVE) as Browser | null) ?? null } catch { return null }
}
export function salvaBrowser(b: Browser) {
  try { localStorage.setItem(CHIAVE, b) } catch { /* niente */ }
}

export function urlPer(url: string, b: Browser): string {
  const senza = url.replace(/^https?:\/\//i, '')
  const https = /^https:/i.test(url)
  switch (b) {
    case 'safari': return `x-safari-${https ? 'https' : 'http'}://${senza}`
    case 'chrome': return `${https ? 'googlechromes' : 'googlechrome'}://${senza}`
    case 'firefox': return `firefox://open-url?url=${encodeURIComponent(url)}`
    case 'edge': return `microsoft-edge-${https ? 'https' : 'http'}://${senza}`
    case 'brave': return `brave://open-url?url=${encodeURIComponent(url)}`
    default: return url
  }
}

export function apriNelBrowser(url: string, b: Browser) {
  if (b === 'app') window.open(url, '_blank', 'noopener')
  else window.location.href = urlPer(url, b)
}

/** Intercetta i link esterni: alla prima volta chiede il browser, poi usa quello scelto. */
export function installaSceltaBrowser() {
  if (!sceltaBrowserUtile()) return
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!a || a.hasAttribute('download')) return
    const href = a.href
    if (!/^https?:/i.test(href) || new URL(href).origin === location.origin) return
    const b = browserScelto()
    if (b === 'app') return
    e.preventDefault()
    if (b) apriNelBrowser(href, b)
    else window.dispatchEvent(new CustomEvent('hf-scegli-browser', { detail: href }))
  }, true)
}
