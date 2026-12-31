"""Check the standalone report independently of the workbench totals."""
from pathlib import Path
import os,csv,io
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium' if Path('/tmp/chromium').exists() else None),args=['--no-sandbox'])
    p=b.new_page(offline=True,viewport={'width':1340,'height':860})
    p.set_default_timeout(8000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(Path('dist/QualiLab-Audit.html').resolve().as_uri())
    def download():
        with p.expect_download() as d:p.click('#download')
        return list(csv.reader(io.StringIO(d.value.path().read_text('utf-8-sig'))))[1:]
    def count(n):
        assert p.inner_text('#total').startswith(str(n)+' of '),p.inner_text('#total')
    count(210)
    p.click('#next');assert '26' in p.inner_text('#page')
    p.click('#prev');assert '1–25' in p.inner_text('#page')
    p.select_option('#product','Desktop');count(173)
    p.click('[data-state=missing]');count(152)
    p.select_option('#priority','High');count(20)
    p.click('#clear');count(248)
    with open('audit/nvivo.tsv',encoding='utf-8') as f:expected=list(csv.reader(f,delimiter='\t'))[1:]
    assert download()==expected
    p.check('#change');count(40)
    p.click('#clear');p.fill('#search','QDPX');assert len(download())>=2
    p.fill('#search','unfindable-12345');count(0);assert p.is_disabled('#download')
    p.click('#clear')
    p.evaluate('window.dispatchEvent(new Event("beforeprint"))')
    assert p.locator('article').count()==248
    assert len(set(p.locator('article a').evaluate_all('els=>els.map(e=>e.getAttribute("href"))')))==101
    p.evaluate('window.dispatchEvent(new Event("afterprint"))')
    p.click('#tests');count(225)
    p.select_option('#status','fixed');count(22)
    assert len(download())==22
    p.select_option('#status','prior');count(61)
    p.select_option('#status','new');count(164)
    for mode in ['#features','#tests']:
        p.click(mode)
        for width in [320,375,390,768,1024,1340]:
            p.set_viewport_size(dict(width=width,height=780))
            assert p.evaluate('document.documentElement.scrollWidth<=window.innerWidth'),(mode,width)
    assert not errors,errors
    print('Audit filters, CSV, source links, pagination, print view, desktop and phone layouts passed.')
    b.close()
