import asyncio, json, sys
from playwright.async_api import async_playwright
URL='file:///home/claude/academy/dist/Maker-Academy.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1280,'height':900})
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        await pg.goto(URL); await pg.wait_for_timeout(500)
        ids = await pg.evaluate("window.__app.lessons.map(l=>l.id)")
        problems=[]
        for i in ids:
            await pg.evaluate(f"location.hash='#/lesson/{i}'"); await pg.wait_for_timeout(120)
            r = await pg.evaluate("""()=>{const emb=[...document.querySelectorAll('.embed')]; const empty=emb.filter(e=>!e.innerHTML.trim()).map(e=>e.dataset.w); return {h1:document.querySelector('h1').textContent, empty, q:document.querySelectorAll('.qq').length}}""")
            if r['empty']: problems.append((i, 'empty embeds', r['empty']))
        for t in ['tools','tools/sandbox:esp32','tools/sandbox:pi','tools/terminal','tools/mqtt','tools/pinoutPi','tools/pinsEsp32','tools/power','tools/breadboard','glossary','fix','fix/led','fix/led/hw','me']:
            await pg.evaluate(f"location.hash='#/{t}'"); await pg.wait_for_timeout(150)
        print('errors:', errs[:10]); print('problems:', problems)
        await b.close()
asyncio.run(main())
