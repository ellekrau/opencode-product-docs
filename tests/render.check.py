"""Abre o HTML gerado no navegador (Playwright) e confere que nada quebra.
Uso: python3 tests/render.check.py caminho/index.html"""
import asyncio, sys
from playwright.async_api import async_playwright

async def main(path):
    fails = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file://' + path); await pg.wait_for_timeout(500)
        def check(ok, msg):
            print(('ok   ' if ok else 'FAIL ') + msg)
            if not ok: fails.append(msg)
        check(await pg.locator('#geral').is_visible(), 'abre na Visão geral quando há system.json')
        check(await pg.locator('#geral .dom').count() == 7, 'mapa do sistema com 7 domínios internos')
        check(await pg.locator('#geral .col').count() == 4, 'domínios em 4 colunas pela ordem das conexões')
        check(await pg.locator('#geral .ext').count() == 2, 'parceiros de fora separados')
        check('próxima sessão' in (await pg.locator('nav.side').inner_text()).lower(), 'progresso da doc indica a próxima sessão')
        await pg.click('#geral .dom >> nth=0'); await pg.wait_for_timeout(200)
        check(await pg.locator('#produto').is_visible(), 'clicar num domínio abre o Produto')
        check(await pg.locator('#produto section.doc').count() >= 5, 'aba Produto tem seções')
        check(await pg.locator('#p-mapa .bp-head').count() == 5, 'mapa do produto com 5 etapas')
        check(await pg.locator('nav.side a[data-c]').count() >= 5, 'menu lateral montado')
        await pg.click('[data-tab=tecnico]'); await pg.wait_for_timeout(200)
        check(await pg.locator('#tecnico').is_visible(), 'troca para aba Técnico')
        check(await pg.locator('#t-impacto .risk').count() >= 1, 'mapa de impacto com risco')
        check('qualidade da doc' in (await pg.locator('nav.side').inner_text()).lower(), 'qualidade da doc no menu técnico')
        await pg.click('[data-tab=produto]'); await pg.fill('#q', 'banco'); await pg.wait_for_timeout(200)
        check(await pg.locator('#produto mark').count() >= 1, 'busca destaca resultado')
        await pg.fill('#q', 'zzzz-nada'); await pg.wait_for_timeout(200)
        check(await pg.locator('#nores').is_visible(), 'busca sem resultado avisa')
        await pg.fill('#q', '')
        await pg.check('#srcToggle')
        check(await pg.locator('#produto .src').first.is_visible(), 'mostrar fontes funciona')
        await pg.click('#p-mapa .sys >> nth=0'); await pg.wait_for_timeout(200)
        check(await pg.locator('#tecnico').is_visible(), 'clicar num sistema abre o técnico')
        await pg.evaluate("localStorage.setItem('docs-theme','dark')"); await pg.reload(); await pg.wait_for_timeout(300)
        check(await pg.evaluate("document.documentElement.dataset.theme") == 'dark', 'tema escuro')
        await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(200)
        w = await pg.evaluate("document.documentElement.scrollWidth")
        check(w <= 400, f'celular sem rolagem lateral da página ({w}px)')
        check(not errs, 'sem erro de JavaScript ' + ('; '.join(errs) if errs else ''))
        await b.close()
    sys.exit(1 if fails else 0)

asyncio.run(main(sys.argv[1]))
