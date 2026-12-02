// Elenca i testi passati a t()/tn()/<T s> che non hanno ancora la traduzione inglese.
// Uso: node scripts/i18n-mancanti.mjs
import fs from 'fs'
import path from 'path'
const radice = path.resolve('src')
const file = []
const giro = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) giro(p); else if (/\.(ts|tsx)$/.test(f) && !p.includes('/i18n/en')) file.push(p) } }
giro(radice)
const en = fs.readFileSync('src/i18n/en.ts', 'utf8')
const chiavi = new Set()
const re = /^\s*'((?:[^'\\]|\\.)*)'\s*:/gm
let m; while ((m = re.exec(en))) chiavi.add(m[1].replace(/\\'/g, "'"))
const re2 = /"((?:[^"\\]|\\.)*)"\s*:/g
while ((m = re2.exec(en))) chiavi.add(m[1])
const mancanti = new Map()
const pat = [/\bt[rx]?\(\s*'((?:[^'\\]|\\.)*)'/g, /\bt[rx]?\(\s*"((?:[^"\\]|\\.)*)"/g, /\btn\([^,]+,\s*'((?:[^'\\]|\\.)*)',\s*'((?:[^'\\]|\\.)*)'/g, /<T s="([^"]*)"/g]
for (const f of file) {
  const s = fs.readFileSync(f, 'utf8')
  for (const r of pat) { r.lastIndex = 0; let x; while ((x = r.exec(s))) for (const g of x.slice(1)) { if (g === undefined) continue; const k = g.replace(/\\'/g, "'"); if (!chiavi.has(k)) mancanti.set(k, path.relative('.', f)) } }
}
for (const [k, f] of mancanti) console.log(`${f}\t${k}`)
console.error(`${mancanti.size} testi senza traduzione`)
