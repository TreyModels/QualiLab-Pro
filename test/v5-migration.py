"""Exercise v5 to v6 database migration. Runs from v5 fixture or V5_HTML."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import json,os
out=[]
def check(title,passed):
    out.append(dict(name=title,expected=True,actual=bool(passed),passed=bool(passed)))
    print(title,passed)
    Path('v5-upgrade.json').write_text(json.dumps(out,indent=2))
    assert passed,title
def read(p,key):
    return p.evaluate("""key=>new Promise((ok,no)=>{const r=indexedDB.open("QualiLabProDB");r.onsuccess=()=>{const db=r.result; const a=db.transaction('workspaces').objectStore('workspaces').get(key);a.onsuccess=()=>{ok(a.result);db.close()};a.onerror=no}})""",key)
with TemporaryDirectory() as td,sync_playwright() as tool:
    b=tool.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium' if Path('/tmp/chromium').exists() else None),args=['--no-sandbox'])
    p=b.new_page(offline=True,viewport=dict(width=1440,height=890))
    p.set_default_timeout(18000)
    f=Path(td)/"Workbench.html"
    fixture=Path("test/v5-workspace.json")
    if os.getenv("V5_HTML"):
        f.write_bytes(Path(os.environ['V5_HTML']).read_bytes())
        p.goto(f.as_uri())
        p.click('#btn-open-import');p.fill('#import-title','Sample from v5');p.fill('#import-content','Two lines.\nQualitative data 你好.')
        p.click('#form-import-source button[type=submit]')
        p.click('#projects');p.click('#btn-create-snapshot')
        p.wait_for_function("document.querySelector('#status')?.textContent==='Saved locally'")
        original=read(p,'main-v5')
        fixture.write_text(json.dumps(original,ensure_ascii=False))
    else:
        original=json.loads(fixture.read_text())
        f.write_text('<html></html>')
        p.goto(f.as_uri())
        p.evaluate("""w=>new Promise((ok,no)=>{const r=indexedDB.open('QualiLabProDB',1);r.onupgradeneeded=()=>r.result.createObjectStore('workspaces');r.onsuccess=()=>{let db=r.result;let tx=db.transaction('workspaces','readwrite');tx.objectStore('workspaces').put(w,'main-v5');tx.oncomplete=()=>{db.close();ok(true)};tx.onerror=no}})""",original)
    f.write_bytes(Path('dist/QualiLab-Pro.html').read_bytes())
    p.reload();p.wait_for_selector('#doc-info h1')
    check("Recognize v5 IndexedDB without altering either database entry",p.inner_text('#status')=='Loaded earlier version' and read(p,'main-v6')==None and read(p,'main-v5')==original)
    p.click('[data-tab=findings]');p.click('#example-claim')
    p.wait_for_function("document.querySelector('#status')?.textContent==='Saved locally'")
    p.reload();p.wait_for_selector('#doc-info h1')
    before=original['projects'][0];new=read(p,'main-v6')['projects'][0]
    check("Preserve imported v5 source, codes, ranges, memos and checkpoints",len(new['docs'])==5 and len(new['snapshots'])==1 and all(before[k]==new[k] for k in ['docs','codes','spans','memos','snapshots','relationships','coderB']))
    check("Saving a finding keeps v5 data separate",read(p,'main-v5')==original and len(new['findings'][0]['evidence'])==4)
    p.click('[data-tab=findings]')
    check("Migrated findings re-open with four current quotations",p.locator('.ev-row').count()==4 and not p.locator('.ev-issue').count())
    b.close()
