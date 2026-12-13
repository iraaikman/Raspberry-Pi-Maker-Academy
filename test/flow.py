import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file:///home/claude/academy/dist/Maker-Academy.html#/lesson/meet-the-boards'); await pg.wait_for_timeout(300)
        # answer all quizzes: try each option until right
        n = await pg.locator('.qq').count()
        for i in range(n):
            q = pg.locator('.qq').nth(i)
            for j in range(await q.locator('.opt').count()):
                if await q.evaluate("e=>e.classList.contains('solved')"): break
                o = q.locator('.opt').nth(j)
                if await o.is_enabled(): await o.click()
        print('complete enabled:', await pg.locator('.complete').is_enabled())
        await pg.locator('.complete').click(); await pg.wait_for_timeout(300)
        print('now at:', await pg.evaluate("location.hash"), '| xp:', await pg.evaluate("window.__app.S.xp"))
        # terminal missions
        await pg.evaluate("location.hash='#/tools/terminal'"); await pg.wait_for_timeout(200)
        for c in ['pwd','ls','mkdir projects','cd projects',"echo \"print('hello pi')\" > hello.py",'cat hello.py','python3 hello.py','vcgencmd measure_temp','cd ~']:
            await pg.locator('.term input').fill(c); await pg.locator('.term input').press('Enter')
        print('terminal:', (await pg.locator('.mission').inner_text())[:60])
        # breadboard + mqtt + fix tree + glossary search
        await pg.evaluate("location.hash='#/tools/mqtt'"); await pg.wait_for_timeout(200)
        await pg.locator('.mgo').click(); print('mqtt:', (await pg.locator('.tool .out').inner_text())[:60])
        await pg.evaluate("location.hash='#/glossary'"); await pg.wait_for_timeout(200)
        await pg.locator('.search').fill('pull'); print('gloss hits:', await pg.locator('.gloss > div').count())
        await pg.evaluate("location.hash='#/me'"); await pg.wait_for_timeout(200)
        print('me stats:', (await pg.locator('.stats').inner_text()).replace('\n',' '))
        print('errors:', errs)
        await b.close()
asyncio.run(main())
