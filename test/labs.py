import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/academy/dist/Maker-Academy.html'
LABS={'blink':[0],'loops-timing':[0],'buttons':[0,1],'pwm':[0],'analog-input':[0],'gpiozero':[0,1],'interrupts-async':[0]}
async def press(sim, n, hold=250, gap=250):
    btn = sim.locator('.pushbtn')
    for _ in range(n):
        await btn.dispatch_event('pointerdown'); await asyncio.sleep(hold/1000)
        await btn.dispatch_event('pointerup'); await asyncio.sleep(gap/1000)
async def pot(sim):
    for v in [100,400,700,950,300]:
        await sim.locator('.pot input').evaluate(f"(e)=>{{e.value={v}; e.dispatchEvent(new Event('input'))}}"); await asyncio.sleep(0.35)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1280,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL)
        for lid, idxs in LABS.items():
            for which in ['starter','solution']:
                await pg.evaluate("localStorage.clear()")
                await pg.evaluate(f"location.hash='#/lesson/{lid}'"); await pg.wait_for_timeout(200)
                for k in idxs:
                    sim = pg.locator('.sim').nth(k)
                    if which=='solution':
                        if await sim.locator('.sol').count()==0: continue
                        await sim.locator('.sol').click(); await sim.locator('.sol').click()
                    await sim.locator('.run').click(); await asyncio.sleep(0.4)
                    if lid in ('buttons','gpiozero','interrupts-async') and not (lid=='gpiozero' and k==1): await press(sim, 3)
                    if lid in ('analog-input',) or (lid=='gpiozero' and k==1): await pot(sim)
                    wait = {'blink':4.5 if which=='solution' else 4.5,'loops-timing':6,'pwm':1.4}.get(lid,0.6)
                    await asyncio.sleep(wait)
                    passed = await sim.evaluate("e=>e.classList.contains('passed')")
                    await sim.locator('.stop').click(timeout=1000) if await sim.locator('.stop').is_enabled() else None
                    await asyncio.sleep(0.2)
                    con = (await sim.locator('.console').inner_text())[-160:].replace('\n',' | ')
                    print(f"{lid}[{k}] {which:8s} passed={passed}  ...{con}")
        print('page errors:', errs)
        await b.close()
asyncio.run(main())
