"""Verify in-place v4 to v6 migration. Use V4_HTML to regenerate the v4 fixture."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os, json
from playwright.sync_api import sync_playwright
results=[]
def check(name,expected,actual):
    results.append(dict(name=name,expected=expected,actual=actual,passed=expected==actual))
    print(expected==actual,name,str(actual)[:110],flush=True)
    Path('migration-results.json').write_text(json.dumps(results,indent=2,ensure_ascii=False))
with TemporaryDirectory() as td, sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium' if Path('/tmp/chromium').exists() else None),args=['--no-sandbox'])
    p=b.new_page(offline=True,viewport=dict(width=1400,height=920))
    p.on("dialog",lambda d:d.accept())
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.set_default_timeout(10000)
    f=Path(td)/'workbench.html'
    old=os.getenv('V4_HTML')
    fixture=Path('test/v4-workspace.json')
    if old:
        f.write_bytes(Path(old).read_bytes())
        p.goto(f.as_uri())
        p.click('#btn-open-import')
        p.fill('#import-title','Migration sample')
        p.fill('#import-content','First line.\nText with accents. 你好，世界。')
        p.click('#form-import-source button[type=submit]')
        p.click('#projects')
        p.click('#btn-create-snapshot')
        p.wait_for_function("document.getElementById('save-status-text').textContent==='Saved locally'")
        original=p.evaluate("localStorage.qualilab_pro_workspace_v4")
        fixture.write_text(original,encoding='utf8')
    else:
        original=fixture.read_text(encoding='utf8')
        f.write_text('<html></html>')
        p.goto(f.as_uri())
        p.evaluate('v=>localStorage.setItem("qualilab_pro_workspace_v4",v)',original)
    raw=json.loads(original)['projects'][0]
    f.write_bytes(Path('dist/QualiLab-Pro.html').read_bytes())
    p.reload()
    p.wait_for_selector('#active-project-name')
    check('Detect the earlier workspace at the same file location','Loaded earlier version',p.inner_text('#status'))
    check('Keep imported sources and the v4 study', [5,raw['name']],[p.locator('[data-source]').count(),p.inner_text('#active-project-name')])
    p.click('#projects')
    check('Keep the stored v4 recovery point',1,p.locator('[data-restore-snap]').count())
    p.click('[data-close-modal=modal-projects]')
    p.click('#btn-open-import')
    p.fill('#import-title','Post-migration sample')
    p.fill('#import-content','A sixth source')
    p.click('#form-import-source button[type=submit]')
    p.wait_for_function("document.getElementById('status').textContent.includes('Saved locally')")
    p.reload()
    p.wait_for_selector('#active-project-name')
    p.click('#exports')
    with p.expect_download() as dl:p.click('[data-option="0"]')
    data=json.loads(dl.value.path().read_text('utf-8-sig'))
    check('Keep edits after first v6 save and reload',6,len(data['docs']))
    check('Preserve every prior coded passage and offset',True,raw['spans']==data['spans'] and all(a['content']==z['content'] for a,z in zip(raw['docs'],data['docs'])))
    check('Leave the original v4 local storage entry untouched',True,original==p.evaluate("localStorage.qualilab_pro_workspace_v4"))
    check('Migrate and reload without browser errors',[],errors)
    b.close()
assert all(t['passed'] for t in results)

