// Stringhe italiane passate come valori dentro t(..., { ... }): vanno tradotte anch'esse.
import fs from 'fs'
import { parse } from '@babel/parser'
import traverseMod from '@babel/traverse'
const traverse = traverseMod.default ?? traverseMod
for (const file of process.argv.slice(2)) {
  const src = fs.readFileSync(file, 'utf8')
  if (!/\bt[rx]?\(/.test(src)) continue
  const ast = parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'] })
  traverse(ast, {
    CallExpression(p) {
      if (!/^t[rx]?$/.test(p.node.callee.name ?? '') || !p.node.arguments[1]) return
      p.get('arguments.1').traverse({
        'StringLiteral|TemplateLiteral'(q) {
          const s = q.node.type === 'StringLiteral' ? q.node.value : q.node.quasis.map((x) => x.value.cooked).join('…')
          if (!/[a-zà-ù]{3,}/i.test(s)) return
          if (q.findParent((x) => x.isCallExpression() && /^t[rx]?$/.test(x.node.callee.name ?? '') && x !== p)) return
          if (q.parentPath.isCallExpression() && /replace|join|split|padStart|toFixed|includes/.test(src.slice(q.parentPath.node.callee.start, q.parentPath.node.callee.end))) return
          console.log(`${file}:${q.node.loc.start.line}\t${s.slice(0, 80)}`)
        },
      })
    },
  })
}
