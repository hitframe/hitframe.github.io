import { Fragment } from 'react'
import { t } from './i18n'

/** Testo tradotto con **grassetto** (doppio asterisco). */
export function T({ s, v }: { s: string; v?: Record<string, string | number> }) {
  const parti = t(s, v).split('**')
  return <>{parti.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : <Fragment key={i}>{p}</Fragment>))}</>
}
