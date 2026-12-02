// Traduzione di GDA Split (public/split/index.html): dizionario + T() sulle stringhe dell'interfaccia + traduttore del DOM statico.
// Uso: node scripts/split-traduci.mjs dizionario.tsv   (it \t en, una riga per voce). Idempotente.
import fs from 'fs'
import { parse } from '@babel/parser'
import traverseMod from '@babel/traverse'
const traverse = traverseMod.default ?? traverseMod
const FILE = 'public/split/index.html'
const diz = {}
for (const l of fs.readFileSync(process.argv[2], 'utf8').split('\n')) { const i = l.indexOf('\t'); if (i > 0) diz[l.slice(0, i)] = l.slice(i + 1) }
let html = fs.readFileSync(FILE, 'utf8')
const ultimo = html.lastIndexOf('<script>')
const fine = html.indexOf('</script>', ultimo)
let js = html.slice(ultimo + 8, fine)
// togli un eventuale blocco precedente
js = js.replace(/\/\* HF-I18N-INIZIO \*\/[\s\S]*?\/\* HF-I18N-FINE \*\/\n?/, '')
const ast = parse(js, { sourceType: 'script', errorRecovery: true })
const mod = []
traverse(ast, {
  StringLiteral(p) {
    if (!(p.node.value in diz)) return
    const par = p.parentPath
    if (par.isObjectProperty() && p.key === 'key') return
    if (par.isBinaryExpression() && /^[=!]==?$/.test(par.node.operator)) return
    if (par.isSwitchCase()) return
    if (par.isCallExpression() && par.node.callee.name === 'HFT') return
    mod.push({ s: p.node.start, e: p.node.end, t: `HFT(${js.slice(p.node.start, p.node.end)})` })
  },
})
for (const m of mod.sort((a, b) => b.s - a.s)) js = js.slice(0, m.s) + m.t + js.slice(m.e)
// prompt Instagram: in inglese chiedo il testo in inglese
js = js.replace("return 'Scrivi in italiano il testo per Instagram", "return (HF_LANG==='en'?'IMPORTANT: write the whole post in clear international English (ignore \"in italiano\" below); hashtags mostly in English.\\n':'')+'Scrivi in italiano il testo per Instagram")
const blocco = `/* HF-I18N-INIZIO */
const HF_LANG=(()=>{try{return localStorage.getItem('hf-lingua')==='en'?'en':'it'}catch(e){return 'it'}})();
const EN_SPLIT=${JSON.stringify(diz)};
function HFT(s){return HF_LANG==='en'&&Object.prototype.hasOwnProperty.call(EN_SPLIT,s)?EN_SPLIT[s]:s}
(function(){if(HF_LANG!=='en')return;document.documentElement.lang='en';
const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement&&/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
const nodi=[];while(w.nextNode())nodi.push(w.currentNode);
for(const n of nodi){const k=n.nodeValue.replace(/\\s+/g,' ').trim();if(k&&Object.prototype.hasOwnProperty.call(EN_SPLIT,k)){const m=n.nodeValue.match(/^\\s*/)[0],f=n.nodeValue.match(/\\s*$/)[0];n.nodeValue=m+EN_SPLIT[k]+f}}
for(const el of document.querySelectorAll('[aria-label],[title],[placeholder]'))for(const a of ['aria-label','title','placeholder']){const v=el.getAttribute(a);if(v&&Object.prototype.hasOwnProperty.call(EN_SPLIT,v.trim()))el.setAttribute(a,EN_SPLIT[v.trim()])}})();
/* HF-I18N-FINE */
`
js = '\n' + blocco + js.replace(/^\n/, '')
html = html.slice(0, ultimo + 8) + js + html.slice(fine)
fs.writeFileSync(FILE, html)
console.log(`voci ${Object.keys(diz).length}, stringhe avvolte ${mod.length}`)
