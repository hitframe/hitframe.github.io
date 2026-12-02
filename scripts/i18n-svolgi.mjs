// Toglie t() da chiamate la cui chiave corrisponde al pattern dato (stringhe tecniche avvolte per sbaglio).
// Uso: node scripts/i18n-svolgi.mjs '<regex>' file...
import fs from 'fs'
import { parse } from '@babel/parser'
import traverseMod from '@babel/traverse'
const traverse = traverseMod.default ?? traverseMod
const re = new RegExp(process.argv[2])
for (const file of process.argv.slice(3)) {
  const src = fs.readFileSync(file, 'utf8')
  if (!/\bt[rx]?\(/.test(src)) continue
  const ast = parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'] })
  const mod = []
  traverse(ast, {
    CallExpression(p) {
      const n = p.node
      if (!/^t[rx]?$/.test(n.callee.name ?? '') || n.arguments[0]?.type !== 'StringLiteral') return
      const k = n.arguments[0].value
      if (!re.test(k)) return
      const vars = {}
      const o = n.arguments[1]
      if (o && o.type === 'ObjectExpression') for (const pr of o.properties) vars[pr.key.name ?? pr.key.value] = src.slice(pr.value.start, pr.value.end)
      let testo
      if (!o) testo = `'${k.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`
      else testo = '`' + k.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${').replace(/\n/g, '\\n').replace(/\{(\w+)\}/g, (m, v) => (v in vars ? '${' + vars[v] + '}' : m)) + '`'
      mod.push({ start: n.start, end: n.end, testo })
    },
  })
  if (!mod.length) continue
  let out = src
  for (const m of mod.sort((a, b) => b.start - a.start)) out = out.slice(0, m.start) + m.testo + out.slice(m.end)
  fs.writeFileSync(file, out)
  console.log(file, mod.length)
}
