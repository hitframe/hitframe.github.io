import fs from 'fs'
import { parse } from '@babel/parser'
import traverseMod from '@babel/traverse'
const traverse = traverseMod.default ?? traverseMod
const IT = /[àèéìòù’]|\b(il|la|di|che|non|per|con|un|una|del|della|sono|sei|gli|le|da|in|al|alla|dal|nel|sul|più|colpi|colpo|punti|gara|gare|tempo|giorni|bersagli|bersaglio|tiratore|arma|stage|prova|prove|nessun[ao]?|ricarica|ricariche|minuti|secondi|settimane|mesi|anni|ore)\b/i
for (const f of process.argv.slice(2)) {
  const src = fs.readFileSync(f, 'utf8')
  const ast = parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'] })
  traverse(ast, {
    'StringLiteral|TemplateLiteral'(p) {
      const s = p.node.type === 'StringLiteral' ? p.node.value : p.node.quasis.map((q) => q.value.cooked).join('…')
      if (!IT.test(s) || !/[a-zà-ù]{3,}/i.test(s)) return
      if (p.findParent((x) => x.isCallExpression() && /^(t|tr|tx|tn)$/.test(x.node.callee.name ?? ''))) return
      if (p.parentPath.isImportDeclaration() || p.findParent((x) => x.isTSType())) return
      if (p.parentPath.isBinaryExpression() || p.parentPath.isSwitchCase()) return
      const a = p.findParent((x) => x.isJSXAttribute()); if (a && /^(className|style|key|to|href|id)$/.test(a.node.name.name)) return
      if (p.parentPath.isObjectProperty() && p.key === 'key') return
      console.log(`${f}:${p.node.loc.start.line}\t${s.slice(0, 100)}`)
    },
  })
}
