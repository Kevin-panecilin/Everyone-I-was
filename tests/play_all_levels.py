"""Plays the whole game in a real browser, the way a person would.

    pip install playwright && playwright install chromium
    python3 tests/play_all_levels.py            (it serves the folder by itself)

Plays the solutions that the hints in js/levels.js show, so it contains none of its own.
Set CHROMIUM to use a browser that is already installed. It needs the graphics chip, on a Mac:
CHROMIUM_ARGS='--use-angle=metal --enable-gpu --ignore-gpu-blocklist'. The parts run side by side.
"""
import asyncio, functools, http.server, json, os, threading
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEY = {'U': 'ArrowUp', 'D': 'ArrowDown', 'L': 'ArrowLeft', 'R': 'ArrowRight', '.': ' '}
errors = []


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def check(ok, what):
    print('  ok    ' if ok else '  FAILED', what)
    if not ok: errors.append(what)


async def page(browser, url, saved=None, size=(900, 820)):
    c = await browser.new_context(viewport={'width': size[0], 'height': size[1]}, accept_downloads=True, locale='en-US')
    if saved: await c.add_init_script(f"if(!localStorage.getItem('everyone-i-was'))localStorage.setItem('everyone-i-was',{json.dumps(json.dumps(saved))})")
    g = await c.new_page(); g.on('pageerror', lambda e: errors.append('page error: ' + str(e)))
    await g.goto(url); await g.wait_for_function('window.__g && __g.st().loaded', timeout=20000); return g

state = lambda g: g.evaluate('__g.st()')
async def until(g, what, ms=4000): await g.wait_for_function(what, timeout=ms)
async def walk(g, moves, rest=True):
    for ch in moves: await g.keyboard.press(KEY[ch]); await g.wait_for_timeout(8)
    if rest: await g.keyboard.press('Enter'); await until(g, "['play','win','perf'].includes(__g.st().mode)")


async def levels(g, some):
    """Every level, by keyboard, up to its music."""
    ways = await g.evaluate('LEVELS.map(l => l.way || null)')
    for i in some:
        await g.evaluate(f'__g.load({i})')
        for j, w in enumerate(ways[i]): await walk(g, w, j < len(ways[i]) - 1)
        try: await until(g, "__g.st().mode === 'perf' && __g.st().playing && __g.song()", 6000); ok = True
        except Exception: ok = False
        check(ok, f'level {i + 1} is solved and plays its music')


async def again(g):
    """Walk an old self again; look along the timeline; walk by tapping."""
    await g.evaluate('__g.load(0)'); await walk(g, 'DD'); await walk(g, 'R', False)
    await g.click('#names button >> nth=0'); await g.click('text=Walk this one again'); await until(g, "__g.st().mode === 'play'")
    s = await state(g); check(s['ci'] == 0 and s['t'] == 0 and s['n'] == 2, 'an old self starts over while the other stays')
    await g.click('#bb'); await until(g, "__g.st().mode === 'play'"); s = await state(g); w = await g.evaluate('__g.selves()'); check(s['ci'] == -1 and w[0][-1] == [0, 2] and w[1][-1] == [1, 0], 'changing your mind keeps the old walk')
    await g.evaluate('__g.load(0)'); await walk(g, 'D'); await walk(g, 'RRR', False)
    check('Closed' in (await state(g))['msg'], 'the gate stays shut while nobody is on the plate')
    await g.click('#names button >> nth=0'); await g.click('text=Walk this one again'); await until(g, "__g.st().mode === 'play'"); await walk(g, 'DD')
    s = await state(g); check(s['ci'] == -1 and s['n'] == 2, 'the corrected self rests again')
    await g.click('#names button >> nth=1'); await g.click('text=Walk this one again'); await until(g, "__g.st().mode === 'play' && __g.st().ci === 1"); await walk(g, 'RRRRR', False)
    check((await state(g))['mode'] in ('win', 'perf'), 'and with the plate held, the other one gets home')
    await g.click('#names button >> nth=0'); await g.click('text=Walk this one again'); await until(g, "__g.st().mode === 'play'"); await walk(g, 'R', False)
    kept = await g.evaluate('JSON.parse(localStorage.getItem("everyone-i-was")).best[0].map(p => p.length)'); held = await g.evaluate('__g.solved()[0].E.map(p => p.length)')
    check(kept == held == [9, 9], 'walking again after a win leaves the finished piece alone')
    await g.evaluate('__g.load(1)'); await walk(g, 'UURRRRR'); await walk(g, 'R', False); await g.wait_for_timeout(500)
    b = await g.locator('#score').bounding_box(); await g.mouse.move(b['x'] + 20, b['y'] + 40); await g.mouse.down(); await g.mouse.move(b['x'] + b['width'] * .8, b['y'] + 40, steps=8); await g.wait_for_timeout(350)
    s = await state(g); check(s['vt'] > 7 and s['t'] == 1, 'dragging the timeline looks ahead without taking steps'); await g.mouse.up(); await until(g, 'Math.abs(__g.st().vt - 1) < .05')
    s = await state(g); check(abs(s['vt'] - 1) < .05, 'letting go returns to now')
    await g.evaluate('__g.load(0)'); p = await g.evaluate('SCENE.spot([0, 2])'); await g.wait_for_timeout(1700); await g.mouse.click(*p); await until(g, '__g.st().t === 2'); check(True, 'tapping a tile walks there')


async def opening(g):
    """The first picture, the chord you think over, the hints, the other language, and the road home at the end."""
    check((await state(g))['mode'] == 'title', 'the game opens with its title'); await g.click('#tb'); await until(g, "__g.st().mode === 'play'")
    try: await until(g, "__g.st().ac === 'running' && __g.st().bed === '0:0'", 5000); ok = True
    except Exception: ok = False
    check(ok, 'a chord is held while you think'); await g.wait_for_timeout(500)
    await g.click('#bh'); await g.click('text=Tell me the plan'); await g.click('text=Show the steps'); check('Follow the numbers' in (await state(g))['msg'], 'the hints lead up to the steps')
    await g.click('#bl'); await g.click('#mrow >> text=中文'); check(await g.text_content('#ttl') == '第一个你', 'the game speaks Chinese'); await g.click('#mrow >> text=English'); await g.click('#mrow >> text=Close')
    await walk(g, 'DD'); await walk(g, 'RRRRR', False); await until(g, "__g.st().playing && __g.song()", 6000); await g.click('#bl'); await g.click('text=Play all of it so far')
    await until(g, "__g.st().mode === 'full' && __g.st().playing && __g.st().vt > 1", 9000); await g.evaluate('__g.jump(__g.song().segs.slice(-1)[0].b + 1)')
    try: await until(g, '__g.st().road', 3000); ok = True
    except Exception: ok = False
    check(ok, 'at the end everyone walks home on one road'); await g.evaluate('__g.jump(__g.song().beat(__g.song().dur) + 9)'); await until(g, '!__g.st().playing', 9000); await g.click('text=Back to the game'); check((await state(g))['mode'] == 'play', 'and the game goes on')


async def screens(browser, url):
    """On screens of every shape, each tile can be seen and tapped and no control lies outside."""
    async def one(size):
        g = await page(browser, url, None, size); bad = await g.evaluate("""async () => { const bad = [], wait = ms => new Promise(r => setTimeout(r, ms)); for (const lang of [0, 1]) { if (lang) __g.speak(); for (let i = 0; i < LEVELS.length; i++) { __g.load(i); __g.settle(); await wait(60); const l = LEVELS[i], say = document.getElementById('say').getBoundingClientRect(), p = document.getElementById('panel').getBoundingClientRect(), side = innerHeight <= 520 && innerWidth >= 600;
          l.m.forEach((r, z) => [...r].forEach((c, x) => { if (c === ' ') return; const [a, b] = SCENE.spot([x, z]); if (a < 6 || a > innerWidth - 6 || b < 6 || b > innerHeight - 6 || (side ? a > p.left : b > p.top) || String(SCENE.pick(a, b)) !== x + ',' + z) bad.push([lang, i + 1, x, z]) }));
          for (const e of document.querySelectorAll('.bar button, .corner, header p, h1')) { const q = e.getBoundingClientRect(); if (q.width && (q.left < -1 || q.right > innerWidth + 1 || q.top < -1 || q.bottom > innerHeight + 1)) bad.push([lang, i + 1, e.id]) } } } return bad }""")
        check(not bad, f'everything fits on {size[0]} × {size[1]}' + (f': {bad[:6]}' if bad else '')); await g.context.close()
    await asyncio.gather(*(one(s) for s in [(390, 844), (320, 568), (844, 390), (667, 375), (820, 1180), (1440, 900)]))


async def saves(g):
    """An old save opens in the new version, and the whole piece can be played and kept."""
    n = await g.evaluate('__g.solved().map(s => s.l)'); check(n == list(range(12)), f'a save from before still counts ({len(n)} of 12 levels)')
    await g.click('#tl'); await g.click('text=Play the whole piece')
    await until(g, "__g.st().mode === 'full' && __g.st().playing && __g.st().vt > 1", 9000); check(True, 'the whole piece plays'); await g.click('text=Stop')
    await g.click('#bl')
    async with g.expect_download(timeout=30000) as d: await g.click('text=Save as audio file')
    size = os.path.getsize(await (await d.value).path()); check(size > 15e6, f'saved {(await d.value).suggested_filename}, {size / 1e6:.0f} MB')


def before(ways, maps, steps):
    """A save as the previous version wrote it: levels 5, 7 and 8 the other way up, no version number."""
    best = {}
    for i, w in enumerate(ways):
        if not w: continue
        y0 = next(y for y, r in enumerate(maps[i]) if 'S' in r); E = []
        for s in w:
            p = [[maps[i][y0].index('S'), y0]]
            for c in s: d = {'U': (0, -1), 'D': (0, 1), 'L': (-1, 0), 'R': (1, 0), '.': (0, 0)}[c]; p.append([p[-1][0] + d[0], p[-1][1] + d[1]])
            p += [p[-1]] * (steps[i] + 1 - len(p)); E.append([[x, len(maps[i]) - 1 - y] if i in (4, 6, 7) else [x, y] for x, y in p])
        best[str(i)] = E
    return {'best': best, 'lv': 3, 'seen': 12, 'ins': {'0': ['violin', 'horn']}}


async def main():
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=s.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{s.server_port}/'
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--autoplay-policy=no-user-gesture-required'] + os.environ.get('CHROMIUM_ARGS', '').split())
        g = await page(b, url); old = before(*await g.evaluate('[LEVELS.map(l => l.way || null), LEVELS.map(l => l.m), LEVELS.map(l => l.T)]'))
        pages = await asyncio.gather(*(page(b, url, k) for k in (None, None, None, old)))
        done = await asyncio.gather(levels(g, [0, 1, 2]), levels(pages[0], [3, 4, 5, 6]), levels(pages[1], [7, 8, 9]), levels(pages[2], [10, 11]), again(await page(b, url)), opening(await page(b, url)), saves(pages[3]), return_exceptions=True) + [None]
        try: await screens(b, url)
        except Exception as e: done.append(e)
        for e in done:
            if e: errors.append(repr(e)[:300])
        await b.close()
    print('errors:', errors or 'none'); raise SystemExit(bool(errors))

asyncio.run(main())
