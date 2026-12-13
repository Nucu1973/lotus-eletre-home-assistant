# Pune cardul Lotus în fișierele dashboardului „Acasă”.
#   python build.py <dir cu fișierele vii> <dir ieșire> prev|final [ver_js ver_css]
# prev  -> app-md3-lx.js / app-md3-lx.css / index-md3-lx.html (copie de probă, nu atinge nimic)
# final -> app-md3.js / app-md3.css / index-md3.html cu versiunile date
import sys, re, time, pathlib

live, out, mode = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), sys.argv[3]
here = pathlib.Path(__file__).parent
out.mkdir(parents=True, exist_ok=True)
rd = lambda p: p.read_bytes().decode('utf-8')
wr = lambda p, s: p.write_bytes(s.encode('utf-8'))
S, E = '/* LOTUS-CARD:START */', '/* LOTUS-CARD:END */'

js, css, idx = rd(live / 'app-md3.js'), rd(live / 'app-md3.css'), rd(live / 'index-md3.html')
block = S + '\n' + rd(here / 'lotus-card.js').strip() + '\n' + E
if S in js:
    a, b = js.index(S), js.index(E) + len(E)
else:
    a = js.index('function eletreCard() {')
    m = re.compile(r'\r?\n}\r?\n').search(js, a)   # fișierul viu are sfârșituri de linie amestecate
    b = m.end() - (2 if m.group().endswith('\r\n') else 1)
    assert b - a < 1500, 'sfârșitul lui eletreCard nu e unde mă aștept'
js = js[:a] + block + js[b:]
assert js.count('function eletreCard()') == 1, 'eletreCard dublat'

cblock = S + '\n' + rd(here / 'lotus-card.css').strip() + '\n' + E
if S in css:
    a, b = css.index(S), css.index(E) + len(E)
    css = css[:a] + cblock + css[b:]
else:
    css = css.rstrip('\n') + '\n' + cblock + '\n'

if mode == 'prev':
    t = str(int(time.time()))
    idx = re.sub(r'app-md3\.css\?v=\d+', 'app-md3-lx.css?v=' + t, idx)
    idx = re.sub(r'app-md3\.js\?v=\d+', 'app-md3-lx.js?v=' + t, idx)
    wr(out / 'app-md3-lx.js', js); wr(out / 'app-md3-lx.css', css); wr(out / 'index-md3-lx.html', idx)
else:
    vj, vc = sys.argv[4], sys.argv[5]
    idx = re.sub(r'app-md3\.css\?v=\d+', 'app-md3.css?v=' + vc, idx)
    idx = re.sub(r'app-md3\.js\?v=\d+', 'app-md3.js?v=' + vj, idx)
    wr(out / 'app-md3.js', js); wr(out / 'app-md3.css', css); wr(out / 'index-md3.html', idx)
print(mode, len(js), len(css), len(idx))
