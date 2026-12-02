import fs from 'fs'
import { parse } from '@babel/parser'
import traverseMod from '@babel/traverse'
const traverse = traverseMod.default ?? traverseMod
const IT = /[àèéìòù’]|\b(il|la|di|che|non|per|con|un|una|del|della|sono|sei|gli|le|da|in|al|alla|dal|nel|sul|più|colpi|punti|gara|tempo|giorni|bersagli|tiratore|arma)\b/i
let tot = 0, car = 0
const per = {}
for (const f of process.argv.slice(2)) {
  const src = fs.readFileSync(f, 'utf8')
  let ast; try { ast = parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'] }) } catch { continue }
  traverse(ast, {
    'StringLiteral|TemplateLiteral'(p) {
      const s = p.node.type === 'StringLiteral' ? p.node.value : p.node.quasis.map((q) => q.value.cooked).join('{}')
      if (!/\s/.test(s) || !IT.test(s)) return
      if (p.parentPath.isCallExpression() && /^(t|tr|tn)$/.test(p.parentPath.node.callee.name ?? '')) return
      if (p.parentPath.isImportDeclaration()) return
      tot++; car += s.length; per[f] = (per[f] ?? 0) + 1
    },
  })
}
console.log(tot, 'stringhe,', car, 'caratteri')
console.log(Object.entries(per).sort((a, b) => b[1] - a[1]).slice(0, 45).map(([f, n]) => n + ' ' + f).join('\n'))
