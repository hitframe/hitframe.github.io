# Unisce le traduzioni numerate (/tmp/tr_*.txt) alle chiavi (/tmp/keys.txt) e le aggiunge a src/i18n/en.ts
import glob, json, sys
keys = dict(l.rstrip('\n').split('\t', 1) for l in open('/tmp/keys.txt', encoding='utf8'))
tr = {}
for f in sorted(glob.glob('/tmp/tr_*.txt')):
    for l in open(f, encoding='utf8'):
        if '\t' in l: n, v = l.rstrip('\n').split('\t', 1); tr[n] = v
mancano = [n for n in keys if n not in tr]
if mancano: print('senza traduzione:', mancano[:20], len(mancano))
import re
bad = [n for n in tr if set(re.findall(r'\{\w+\}', keys[n])) != set(re.findall(r'\{\w+\}', tr[n]))]
if bad: print('segnaposto diversi:', [(keys[n], tr[n]) for n in bad])
q = lambda s: "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"
righe = ''.join(f"  {q(keys[n])}: {q(tr[n])},\n" for n in keys if n in tr)
p = 'src/i18n/en.ts'
s = open(p, encoding='utf8').read()
i = s.rstrip().rfind('}')
s = s[:i].rstrip() + '\n  // interfaccia (prima passata)\n' + righe + '}\n'
open(p, 'w', encoding='utf8').write(s)
print(len(righe.splitlines()), 'aggiunte')
