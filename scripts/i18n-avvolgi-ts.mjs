// Codemod per file .ts/.tsx di logica e contenuti: avvolge in t() le stringhe italiane "da mostrare"
// (valori di proprietà, elementi di array, return, argomenti) e trasforma i template `... ${x} ...` in t('... {x} ...', { x }).
// Salta confronti, chiavi, regex, import, tipi. Uso: node scripts/i18n-avvolgi-ts.mjs file...
import fs from 'fs'
import path from 'path'
import { parse } from '@babel/parser'
import traverseMod from '@babel/traverse'
const traverse = traverseMod.default ?? traverseMod

const IT = /[àèéìòùÈ’]|\b(il|lo|la|i|di|che|non|per|con|un|una|uno|del|della|dei|delle|sono|sei|gli|le|da|in|al|alla|dal|nel|sul|più|tra|e|o|ti|ci|si|se|ma)\b/i
const PAROLA_IT = /^[A-ZÀ-Ú][a-zà-ù’'.]+$/ // singola parola con maiuscola: etichetta
const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`
const SALTA_PROP = new Set(['id', 'tipo', 't', 'key', 'variante', 'verso', 'modalita', 'calcolo', 'tempo', 'colore', 'icona', 'icon', 'path', 'to', 'href', 'url', 'className', 'regex', 'pattern', 'mime', 'campo', 'fonte', 'stato', 'ruolo', 'role', 'model', 'modello', 'categoria', 'categorie', 'divisione', 'classe', 'cls', 'div', 'fattore', 'focus', 'priorita', 'zona', 'posto', 'unita'])
const SALTA_CALL = /^(t|tr|tn|RegExp|require|console\.\w+|\w+\.(includes|startsWith|endsWith|indexOf|split|replace|replaceAll|match|test|search|get|getItem|setItem|removeItem|has|delete|querySelector|querySelectorAll|getElementById|addEventListener|createElement|setAttribute|getAttribute|add|remove|toggle|where|equals|anyOf|put|bulkPut|table|open|fetch|postMessage)|fetch|import|localStorage\.\w+|db\.\w+|nomeFileDa|encodeURIComponent|sha256)$/

const INVARIATI = new Set(['Short', 'Medium', 'Long', 'Master', 'Grand Master', 'Production', 'Production Optics', 'Open', 'Standard', 'Classic', 'Optics', 'Revolver', 'PCC', 'Minor', 'Major', 'Split', 'Verify'])
const daTradurre = (s) => {
  if (INVARIATI.has(s)) return false
  if (!/[a-zà-ù]{2,}/i.test(s)) return false
  if (/^[a-z0-9_\-./#:?=&%]+$/.test(s)) return false // codice, id, percorsi
  if (/^https?:|^mailto:|^data:|^#|^\.|^[\w-]+\.(png|jpe?g|svg|json|pdf|csv)$/i.test(s)) return false
  if (/^[A-Z0-9_ ]+$/.test(s) && !/\s/.test(s)) return false
  if (/\s/.test(s)) return IT.test(s) || /^[A-ZÀ-Ú0-9]/.test(s) || (s.match(/[a-zà-ù]{3,}/gi) ?? []).length >= 2
  return PAROLA_IT.test(s)
}

for (const file of process.argv.slice(2)) {
  const src = fs.readFileSync(file, 'utf8')
  const ast = parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'] })
  let ombra = false
  traverse(ast, { Scope(p) { const b = p.scope.bindings.t; if (b && b.kind !== 'module') ombra = true } })
  const F = ombra ? 'tr' : 't'
  const mod = []
  const contesto = (p) => {
    const par = p.parentPath
    if (par.isImportDeclaration() || par.isExportDeclaration() || par.isExportAllDeclaration()) return false
    if (par.isTSLiteralType() || p.findParent((x) => x.isTSType() || x.isTSEnumDeclaration())) return false
    if (par.isObjectProperty() && p.key === 'key') return false
    if (par.isObjectProperty() && p.key === 'value') { const k = par.node.key.name ?? par.node.key.value; if (SALTA_PROP.has(k)) return false }
    if (par.isBinaryExpression() || par.isSwitchCase() || par.isMemberExpression() || par.isAssignmentPattern() && false) return false
    if (!process.env.JSX && (par.isJSXAttribute() || par.isJSXExpressionContainer())) return false // già gestito dal codemod JSX
    const attr = p.findParent((x) => x.isJSXAttribute())
    if (attr && /^(className|style|key|to|href|id|src|type|name|value|rel|target|accept|inputMode|autoComplete|role|htmlFor|d|fill|stroke|viewBox|transform|points|vectorEffect|strokeDasharray|data-\w+|download)$/.test(attr.node.name.name)) return false
    if (p.findParent((x) => x.isObjectProperty() && /^(className|style)$/.test(x.node.key.name ?? ''))) return false
    if (par.isCallExpression() || par.isNewExpression() || par.isOptionalCallExpression()) {
      const c = src.slice(par.node.callee.start, par.node.callee.end)
      if (SALTA_CALL.test(c)) return false
    }
    if (p.findParent((x) => x.isCallExpression() && /^(t|tr|tn)$/.test(x.node.callee.name ?? ''))) return false
    if (!process.env.JSX && p.findParent((x) => x.isJSXElement() || x.isJSXFragment()) && par.isConditionalExpression()) return false
    if (par.isTaggedTemplateExpression()) return false
    if (p.findParent((x) => x.isTSAsExpression() && x.node.typeAnnotation.type === 'TSTypeReference' && x.node.typeAnnotation.typeName.name === 'const')) return false
    return true
  }
  traverse(ast, {
    StringLiteral(p) {
      if (!daTradurre(p.node.value) || !contesto(p)) return
      const graffe = p.parentPath.isJSXAttribute()
      mod.push({ start: p.node.start, end: p.node.end, testo: graffe ? `{${F}(${q(p.node.value)})}` : `${F}(${q(p.node.value)})` })
    },
    TemplateLiteral(p) {
      const n = p.node
      const statico = n.quasis.map((x) => x.value.cooked).join(' ')
      if (!daTradurre(statico.trim()) || !/[a-zà-ù]{3,}/i.test(statico) || !contesto(p)) return
      if (n.expressions.some((e) => e.type === 'JSXElement')) return
      if (/[{}]/.test(statico)) return
      const usati = new Set(); let frase = ''; const vars = []
      n.quasis.forEach((x, i) => {
        frase += x.value.cooked
        const e = n.expressions[i]
        if (!e) return
        let nome = e.type === 'Identifier' ? e.name : (e.type === 'MemberExpression' && !e.computed ? e.property.name : 'v' + i)
        let k = nome, j = 2
        while (usati.has(k)) k = nome + j++
        usati.add(k)
        const sorg = src.slice(e.start, e.end)
        vars.push(sorg === k ? k : `${k}: ${sorg}`)
        frase += `{${k}}`
      })
      mod.push({ start: n.start, end: n.end, testo: vars.length ? `${F}(${q(frase)}, { ${vars.join(', ')} })` : `${F}(${q(frase)})` })
    },
  })
  // niente annidamenti: tieni solo le modifiche più esterne
  mod.sort((a, b) => a.start - b.start || b.end - a.end)
  const tenute = []
  for (const m of mod) if (!tenute.some((x) => m.start >= x.start && m.end <= x.end)) tenute.push(m)
  if (!tenute.length) { console.log(`${file}: niente da fare`); continue }
  let out = src
  for (const m of tenute.sort((a, b) => b.start - a.start)) out = out.slice(0, m.start) + m.testo + out.slice(m.end)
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
  console.log(`${file}: ${tenute.length}`)
}
