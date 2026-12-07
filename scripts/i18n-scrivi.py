# Riscrive src/i18n/en.ts: dizionario esistente + /tmp/trad.tsv (it \t en), senza duplicati, ordine stabile.
import re
p = 'src/i18n/en.ts'
s = open(p, encoding='utf8').read()
testa = s[:s.index('{') + 1]
q = lambda x: "'" + x.replace('\\', '\\\\').replace("'", "\\'").replace('\n', '\\n') + "'"
def unq(x):
    return re.sub(r"\\(.)", lambda m: {'n': '\n', '\\': '\\', "'": "'"}.get(m.group(1), m.group(1)), x)
voci = {}
for m in re.finditer(r"^\s*'((?:[^'\\]|\\.)*)'\s*:\s*'((?:[^'\\]|\\.)*)',?\s*$", s, re.M):
    voci.setdefault(unq(m.group(1)), unq(m.group(2)))
for l in open('/tmp/trad.tsv', encoding='utf8'):
    if '\t' not in l: continue
    k, v = l.rstrip('\n').split('\t', 1)
    voci[k.replace('\\n', '\n')] = v.replace('\\n', '\n')
extra = ''.join(l + '\n' for l in s.split('\n') if re.match(r'^\s*"', l))  # voci con virgolette doppie
corpo = ''.join(f"  {q(k)}: {q(v)},\n" for k, v in voci.items())
open(p, 'w', encoding='utf8').write(testa + '\n' + corpo + extra + '}\n')
print(len(voci), 'voci')
