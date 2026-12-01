// Codemod: avvolge in t() i testi italiani di file .tsx (testi JSX, attributi testuali, toast).
// Uso: node scripts/i18n-avvolgi.mjs src/pages/Home.tsx [altri file]
// Poi: node scripts/i18n-mancanti.mjs per l'elenco da tradurre in src/i18n/en.ts.
import fs from 'fs'
import path from 'path'
import { parse } from '@babel/parser'
import traverseMod from '@babel/traverse'
const traverse = traverseMod.default ?? traverseMod

const ATTR = new Set(['aria-label', 'title', 'placeholder', 'alt', 'label', 'sub', 'testo', 'titolo', 'etichetta', 'descrizione', 'vuoto', 'conferma'])
const haLettere = (s) => /[A-Za-zÀ-ÿ]{2,}/.test(s)
const sembraCodice = (s) => (/^[a-z0-9_./#:-]+$/.test(s) && /[0-9_./#:]/.test(s)) || /^https?:/.test(s)
const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

for (const file of process.argv.slice(2)) {
  const src = fs.readFileSync(file, 'utf8')
  const ast = parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'] })
  const mod = []
  // Se il file usa già un nome "t" locale (variabili, parametri), importa la funzione come "tr".
  let ombra = false
  traverse(ast, { Scope(p) { const b = p.scope.bindings.t; if (b && b.kind !== 'module') ombra = true } })
  const F = ombra ? 'tr' : 't'
  // 1) Frasi miste testo + valori semplici: "Ciao {nome}, hai {n} gare" -> t('Ciao {nome}, hai {n} gare', { nome, n })
  const coperti = []
  const semplice = (e) => {
    if (!e) return false
    switch (e.type) {
      case 'Identifier': case 'NumericLiteral': case 'StringLiteral': return true
      case 'MemberExpression': case 'OptionalMemberExpression': return semplice(e.object) && (!e.computed || semplice(e.property))
      case 'ThisExpression': return true
      case 'CallExpression': case 'OptionalCallExpression': return (e.callee.type === 'Identifier' || semplice(e.callee)) && e.arguments.every(semplice)
      case 'BinaryExpression': return /^[-+*/%]$/.test(e.operator) && semplice(e.left) && semplice(e.right)
      case 'LogicalExpression': return e.operator === '??' && semplice(e.left) && semplice(e.right)
      case 'TSNonNullExpression': return semplice(e.expression)
      default: return false
    }
  }
  const pulisci = (raw) => {
    const righe = raw.split(/\r\n|\n|\r/)
    let ultima = 0
    righe.forEach((r, i) => { if (/[^ \t]/.test(r)) ultima = i })
    let out = ''
    righe.forEach((r, i) => {
      let x = r.replace(/\t/g, ' ')
      if (i !== 0) x = x.replace(/^[ ]+/, '')
      if (i !== righe.length - 1) x = x.replace(/[ ]+$/, '')
      if (x) { if (i !== ultima) x += ' '; out += x }
    })
    return out
  }
  const nomeDi = (e, usati, i) => {
    let n = e.type === 'Identifier' ? e.name : (e.type === 'MemberExpression' || e.type === 'OptionalMemberExpression') && !e.computed ? e.property.name : (e.type === 'TSNonNullExpression' ? nomeDi(e.expression, new Set(), i) : 'v' + i)
    if (!/^\w+$/.test(n)) n = 'v' + i
    let k = n, j = 2
    while (usati.has(k)) k = n + j++
    usati.add(k)
    return k
  }
  const figli = (p) => {
    const ch = p.node.children
    let i = 0
    while (i < ch.length) {
      const ok = (c) => c.type === 'JSXText' || (c.type === 'JSXExpressionContainer' && semplice(c.expression))
      if (!ok(ch[i])) { i++; continue }
      let j = i
      while (j < ch.length && ok(ch[j])) j++
      let run = ch.slice(i, j)
      // togli i bordi fatti solo di spazi/a capo
      while (run.length && run[0].type === 'JSXText' && !/\S/.test(run[0].value)) run.shift()
      while (run.length && run[run.length - 1].type === 'JSXText' && !/\S/.test(run[run.length - 1].value)) run.pop()
      const testi = run.filter((c) => c.type === 'JSXText')
      const espr = run.filter((c) => c.type !== 'JSXText' && c.expression.type !== 'StringLiteral')
      if (espr.length && testi.some((c) => haLettere(c.value))) {
        const usati = new Set()
        let frase = ''
        const vars = []
        run.forEach((c, k) => {
          if (c.type === 'JSXText') frase += pulisci(c.value)
          else if (c.expression.type === 'StringLiteral' && !/[{}]/.test(c.expression.value)) frase += c.expression.value
          else {
            const nome = nomeDi(c.expression, usati, k)
            const sorg = src.slice(c.expression.start, c.expression.end)
            vars.push(sorg === nome ? nome : `${nome}: ${sorg}`)
            frase += `{${nome}}`
          }
        })
        const lead = /^ /.test(frase) ? "{' '}" : ''
        const trail = / $/.test(frase) ? "{' '}" : ''
        frase = frase.trim()
        const start = run[0].start, end = run[run.length - 1].end
        mod.push({ start, end, testo: `${lead}{${F}(${q(frase)}, { ${vars.join(', ')} })}${trail}` })
        coperti.push([start, end])
      }
      i = j
    }
  }
  traverse(ast, { JSXElement: figli, JSXFragment: figli })
  const dentro = (n) => coperti.some(([a, b]) => n.start >= a && n.end <= b)
  traverse(ast, {
    JSXText(p) {
      const raw = p.node.value
      if (!haLettere(raw) || dentro(p.node)) return
      const core = raw.replace(/\s+/g, ' ').trim()
      if (!core || sembraCodice(core)) return
      const lead = /^[ \t]+\S/.test(raw) ? "{' '}" : ''
      const trail = /\S[ \t]+$/.test(raw) ? "{' '}" : ''
      mod.push({ start: p.node.start, end: p.node.end, testo: `${lead}{${F}(${q(core)})}${trail}` })
    },
    JSXAttribute(p) {
      const v = p.node.value
      if (!v || v.type !== 'StringLiteral') return
      const nome = p.node.name.name
      if (typeof nome !== 'string' || !ATTR.has(nome)) return
      if (!haLettere(v.value) || sembraCodice(v.value)) return
      mod.push({ start: v.start, end: v.end, testo: `{${F}(${q(v.value)})}` })
    },
    StringLiteral(p) {
      // testi nei ternari/&& mostrati a schermo: {x ? 'Sì' : 'No'} o title={x ? 'A' : 'B'}
      const v = p.node.value
      if (!haLettere(v) || sembraCodice(v) || /^[A-Z0-9_]+$/.test(v)) return
      let q2 = p.parentPath
      if (!(q2.isConditionalExpression() && p.key !== 'test') && !(q2.isLogicalExpression() && p.key === 'right')) return
      while (q2.parentPath && (q2.parentPath.isConditionalExpression() || q2.parentPath.isLogicalExpression())) q2 = q2.parentPath
      const box = q2.parentPath
      if (!box || !box.isJSXExpressionContainer()) return
      const su = box.parentPath
      if (su.isJSXAttribute()) { const nome = su.node.name.name; if (typeof nome !== 'string' || !ATTR.has(nome)) return }
      else if (!(su.isJSXElement() || su.isJSXFragment())) return
      mod.push({ start: p.node.start, end: p.node.end, testo: `${F}(${q(v)})` })
    },
    CallExpression(p) {
      const c = p.node.callee
      const nome = c.type === 'Identifier' ? c.name : ''
      if (!/^(toast|setErrore|alert|confirm|mostra|avviso)$/.test(nome)) return
      const a = p.node.arguments[0]
      if (a && a.type === 'StringLiteral' && haLettere(a.value)) mod.push({ start: a.start, end: a.end, testo: `${F}(${q(a.value)})` })
    },
  })
  if (!mod.length) { console.log(`${file}: niente da fare`); continue }
  let out = src
  for (const m of mod.sort((a, b) => b.start - a.start)) out = out.slice(0, m.start) + m.testo + out.slice(m.end)
  const reImp = /import \{([^}]*)\} from '([./]*i18n\/i18n)'/
  const spec = ombra ? 't as tr' : 't'
  if (!reImp.test(out)) {
    let rel = path.relative(path.dirname(file), 'src/i18n/i18n').replace(/\\/g, '/')
    if (!rel.startsWith('.')) rel = './' + rel
    const imp = `import { ${spec} } from '${rel}'\n`
    const tutti = [...out.matchAll(/^import [\s\S]*?from '[^']+'\r?\n/gm)]
    const ultimo = tutti[tutti.length - 1]
    out = ultimo ? out.slice(0, ultimo.index + ultimo[0].length) + imp + out.slice(ultimo.index + ultimo[0].length) : imp + out
  } else if (!new RegExp(ombra ? '\\btr\\b' : '(^|[\\s,])t([\\s,]|$)').test(out.match(reImp)[1])) {
    out = out.replace(reImp, (m, a, b) => `import {${a.trimEnd()}, ${spec} } from '${b}'`)
  }
  fs.writeFileSync(file, out)
  console.log(`${file}: ${mod.length} testi`)
}
