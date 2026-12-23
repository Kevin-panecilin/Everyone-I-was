"""Plays a known solution of all twelve levels in a real browser.

pip install playwright && playwright install chromium
python3 -m http.server 8000        (in the project folder, in another terminal)
python3 tests/play_all_levels.py
"""
import asyncio
from playwright.async_api import async_playwright
# U D L R move, . waits, | rests and starts the next self
SOL=["DD|RRRRR","UURRRRR|R..RRRRRR","RR|RRR|RRRRR","RR|RRRRDD|RRRR.RRR","DDRRRR|R.RRRDD","RUUDDRRDDUURRR|R.RRUUDDRRDDUUR","LLD.DDDRRDD|RRD.DDDLLDD|.DDDDDD",
"LLLRRRDDD|.RRLLDDD","RRRR.RDDLDD|DDRRRRDD","R.RRRRRRR|DDRRRRRRRRUU","LLLDDD.DDRRD|RRRDDD.DDLLLLD|...DDDDD.LD",
"LLDLRRRDDLL.DDRD|RRDRLLLDDRR.DDLLLD|LLULRDDRRDDDD.LD|RRURLDDLLDDDDLD"]
K={'U':'ArrowUp','D':'ArrowDown','L':'ArrowLeft','R':'ArrowRight','.':' '}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        g=await b.new_page(viewport={'width':900,'height':820});errors=[]
        g.on('pageerror',lambda e:errors.append(str(e)))
        await g.goto('http://localhost:8000/');await g.wait_for_timeout(800)
        for i,s in enumerate(SOL):
            await g.evaluate(f'__g.load({i})');selves=s.split('|')
            for j,moves in enumerate(selves):
                for ch in moves: await g.keyboard.press(K[ch]);await g.wait_for_timeout(12)
                if j<len(selves)-1: await g.keyboard.press('Enter');await g.wait_for_timeout(850)
            await g.wait_for_timeout(300);mode=(await g.evaluate('__g.st()'))['mode']
            print('level',i+1,'ok' if mode in('win','perf') else 'FAILED')
            if mode not in('win','perf'): errors.append(f'level {i+1}')
        await g.click('#bl');await g.wait_for_timeout(300)
        async with g.expect_download(timeout=90000) as d: await g.click('text=Save as audio file')
        print('saved',(await d.value).suggested_filename)
        await b.close();print('errors:',errors or 'none');raise SystemExit(bool(errors))
asyncio.run(main())
