/**
 * Titoli nati dal nome di un file ("4^_WINTER_2026_MA5_RoccaMassima_") resi leggibili:
 * trattini bassi → spazi, "4^" → "4ª". Un titolo scritto normalmente resta com'è.
 */
export function titoloPulito(s: string): string {
  if (!s) return s
  let t = s.replace(/\.pdf$/i, '')
  if (/_/.test(t)) t = t.replace(/_+/g, ' ')
  t = t.replace(/(\d)\s*\^/g, '$1ª').replace(/\s+/g, ' ').trim()
  return t
}
