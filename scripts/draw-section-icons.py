# Source grids for the redrawn 16px section masks. Usage: python3 scripts/draw-section-icons.py assets/images/sections
import sys
def grid_to_svg(rows):
    assert len(rows) == 16 and all(len(r) == 16 for r in rows), [len(r) for r in rows]
    d = []
    for y, row in enumerate(rows):
        x = 0
        while x < 16:
            if row[x] == 'X':
                s = x
                while x < 16 and row[x] == 'X': x += 1
                d.append(f"M{s} {y}h{x-s}v1h-{x-s}z")
            else: x += 1
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" '
            'shape-rendering="crispEdges"><path fill="currentColor" d="' + ''.join(d) + '"/></svg>\n')
icons = {
'services': [
'......XXXX......',
'..XX..XXXX..XX..',
'..XXXXXXXXXXXX..',
'...XXXXXXXXXX...',
'..XXXXXXXXXXXX..',
'..XXXXX..XXXXX..',
'XXXXXX....XXXXXX',
'XXXXX......XXXXX',
'XXXXX......XXXXX',
'XXXXXX....XXXXXX',
'..XXXXX..XXXXX..',
'..XXXXXXXXXXXX..',
'...XXXXXXXXXX...',
'..XXXXXXXXXXXX..',
'..XX..XXXX..XX..',
'......XXXX......'],
'publications': [
'................',
'................',
'.XXXX......XXXX.',
'X....XX..XX....X',
'X.XXX..XX..XXX.X',
'X......XX......X',
'X.XXXX.XX.XXXX.X',
'X......XX......X',
'X.XXX..XX..XXX.X',
'X......XX......X',
'X.XXXX.XX.XXXX.X',
'X......XX......X',
'X......XX......X',
'.XXXXX.XX.XXXXX.',
'......XXXX......',
'................'],
'miscellaneous': [
'................',
'............X...',
'............X...',
'...........XXX..',
'..........XXXXX.',
'.....X.....XXX..',
'.....X......X...',
'....XXX.....X...',
'...XXXXX........',
'.XXXXXXXXX......',
'...XXXXX........',
'....XXX.....X...',
'.....X.....XXX..',
'.....X......X...',
'................',
'................'],
}
for k, rows in icons.items():
    open(sys.argv[1] + '/' + k + '.svg', 'w').write(grid_to_svg(rows))
