"""Taille la police des titres : Saira Extra Condensed Black, dont les fûts finissent en crocs.
Source : https://fonts.google.com/specimen/Saira+Extra+Condensed (SIL Open Font License 1.1).
Usage : python3 outils/police.py SairaExtraCondensed-Black.ttf donnees/polices/Croc.ttf"""
import sys
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

BAS, HAUT = 0.2, 0.09  # longueur du croc sous la ligne et au-dessus des capitales, en part de capitale


def contours(gs, g):
    r = DecomposingRecordingPen(gs)
    gs[g].draw(r)
    tout, c = [], None
    for op, a in r.value:
        if op == 'moveTo':
            c = [('L', [a[0]])]
        elif op == 'lineTo':
            c.append(('L', [a[0]]))
        elif op == 'qCurveTo':
            c.append(('Q', list(a)))
        elif op == 'closePath':
            if c[-1][1][-1] != c[0][1][0]:
                c.append(('L', [c[0][1][0]]))
            tout.append(c)
    return tout


def debout(a, b):
    return abs(a[1] - b[1]) > 1.2 * abs(a[0] - b[0])


def tailler(c, cap, fut):
    """Déplace les coins des bouts plats posés sur la ligne ou sur le haut des capitales."""
    n, d = len(c) - 1, {}
    for i in range(1, n + 1):
        if c[i][0] != 'L':
            continue
        a, z = c[i - 1][1][-1], c[i][1][-1]
        if abs(a[1] - z[1]) >= 3 or not 0 < abs(a[0] - z[0]) < fut * 1.75:
            continue
        avant = (c[i - 1] if i > 1 else c[n])[1]
        avant = avant[-2] if len(avant) > 1 else (c[i - 2] if i > 1 else c[n - 1])[1][-1]
        apres = (c[i + 1] if i < n else c[1])[1][0]
        # Un vrai fût : les deux côtés partent à la verticale. Un ventre de B ou de D garde son pied plat.
        if not (debout(a, avant) and debout(z, apres)):
            continue
        g, r = min(a, z), max(a, z)
        if abs(a[1]) < 8:
            d[g], d[r] = (g[0], g[1] + cap * BAS * 0.55), (r[0], r[1] - cap * BAS)
        elif abs(a[1] - cap) < 8:
            d[g], d[r] = (g[0], g[1] + cap * HAUT), (r[0], r[1] - cap * HAUT * 0.6)
    return [(o, [d.get(tuple(p), p) for p in ps]) for o, ps in c]


f = TTFont(sys.argv[1])
gs, table = f.getGlyphSet(), f.getBestCmap()
b = BoundsPen(gs)
gs[table[ord('I')]].draw(b)
fut, cap = b.bounds[2] - b.bounds[0], b.bounds[3]
neuf = {}
for ch, g in table.items():
    if g in neuf:
        continue
    p = TTGlyphPen(None)
    for c in contours(gs, g):
        c = tailler(c, cap, fut) if chr(ch).isalnum() else c
        p.moveTo(c[0][1][0])
        for o, ps in c[1:]:
            (p.lineTo if o == 'L' else p.qCurveTo)(*ps)
        p.closePath()
    neuf[g] = p.glyph()
for g, x in neuf.items():
    f['glyf'][g] = x
for t in ('GSUB', 'fpgm', 'prep', 'cvt ', 'gasp'):
    if t in f:
        del f[t]
# La licence interdit de garder le nom d'origine sur une version modifiée.
for n in f['name'].names:
    if n.nameID in (1, 3, 4, 6, 16):
        n.string = 'FangshiftCroc' if n.nameID == 6 else 'Fangshift Croc'
f.save(sys.argv[2])
