// Elenca stringhe italiane rimaste fuori da t() nei file .tsx (dentro JSX o attributi).
import fs from 'fs'
import { parse } from '@babel/parser'
import traverseMod from '@babel/traverse'
const traverse = traverseMod.default ?? traverseMod
const IT = /\b(il|la|di|che|non|per|con|un|una|del|della|sono|sei|gli|le|da|in|al|alla|colpi|punti|gara|gare|tempo|nessun[oa]?|stage|prova|giorni|settimane|ore|minuti|salva|elimina|annulla)\b|[àèéìòù’]/i
const SKIP = new Set(['className', 'style', 'key', 'to', 'href', 'id', 'type', 'name', 'value', 'rel', 'target', 'accept', 'inputMode', 'autoComplete', 'role'])
let tot = 0
for (const file of process.argv.slice(2)) {
  const src = fs.readFileSync(file, 'utf8')
  const ast = parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'] })
  traverse(ast, {
    'StringLiteral|TemplateLiteral'(p) {
      const n = p.node
      const testo = n.type === 'StringLiteral' ? n.value : n.quasis.map((q) => q.value.cooked).join('…')
      if (!/[a-zà-ù]{3,}/i.test(testo) || !IT.test(testo)) return
      if (p.parentPath.isImportDeclaration() || p.parentPath.isTSLiteralType?.()) return
      const call = p.findParent((x) => x.isCallExpression())
      if (call && /^(t|tr|tn)$/.test(call.node.callee.name ?? '')) return
      const attr = p.findParent((x) => x.isJSXAttribute())
      if (attr && SKIP.has(attr.node.name.name)) return
      if (!p.findParent((x) => x.isJSXElement() || x.isJSXFragment())) return
      if (p.findParent((x) => x.isObjectProperty() && x.node.key.name === 'className')) return
      tot++
      console.log(`${file}:${n.loc.start.line}\t${testo.slice(0, 90)}`)
    },
  })
}
console.error(tot + ' sospetti')
