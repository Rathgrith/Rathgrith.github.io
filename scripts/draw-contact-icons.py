# Source grids for the redrawn 16px contact icons. Usage: python3 scripts/draw-contact-icons.py assets/images/icons/16
# Multi-colour 16px icons: lowercase cells get an automatic 1px inner outline
# where they touch empty space; uppercase cells are drawn as-is.
import sys
def build(rows, palette, outline):
    H = len(rows); W = len(rows[0]); assert H == 16 and all(len(r) == 16 for r in rows)
    out = [[None]*W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            c = rows[y][x]
            if c == '.': continue
            if c.islower():
                edge = any(not (0 <= y+dy < H and 0 <= x+dx < W) or rows[y+dy][x+dx] == '.' for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)))
                out[y][x] = outline if edge else palette[c]
            else: out[y][x] = palette[c]
    return out
def svg(cells):
    by = {}
    for y, row in enumerate(cells):
        x = 0
        while x < 16:
            col = row[x]
            if col is None: x += 1; continue
            s = x
            while x < 16 and row[x] == col: x += 1
            by.setdefault(col, []).append(f"M{s} {y}h{x-s}v1h-{x-s}z")
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges">'
            + ''.join(f'<path fill="{c}" d="{"".join(d)}"/>' for c, d in by.items()) + '</svg>\n')
OUT = '#26323b'
twitter = [
'................',
'................',
'..........bbb...',
'.........bbbbb..',
'.........bbEbbBB',
'........bbbbbbB.',
'.bb....bbbbbbb..',
'.bbb..bbbbbbbb..',
'..bbbbbbhhhbbb..',
'..bbbbbhhhhbbb..',
'...bbbbbhhhbbb..',
'....bbbbbbbbb...',
'.....bbbbbbb....',
'.......K..K.....',
'......KK.KK.....',
'................']
scholar = [
'................',
'................',
'.......bb.......',
'.....bbhhbb.....',
'...bbbhhhhbbb...',
'.bbbbbbbbbbbbb..',
'bbbbbbbbbbbbbbb.',
'.bbbbbbbbbbbbbT.',
'...bbbbbbbbbb.T.',
'....cccccccc..T.',
'....cddddddc..T.',
'....cccccccc.TTT',
'.....cccccc..TTT',
'................',
'................',
'................']
icons = {
 'contact-twitter': build(twitter, {'b': '#63b1d5', 'h': '#a4d6e7', 'B': '#e8c36f', 'E': '#16202a', 'K': '#c08a4a'}, OUT),
 'contact-scholar': build(scholar, {'b': '#3f5f8f', 'h': '#99b9df', 'c': '#6286b7', 'd': '#c4d6ed', 'T': '#ddba62'}, OUT),
}
for k, v in icons.items(): open(sys.argv[1] + '/' + k + '.svg', 'w').write(svg(v))
