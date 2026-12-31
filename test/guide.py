"""Guide checks against a standalone QualiLab file. All work uses an isolated offline context."""
from pathlib import Path
import csv, io, json, os, sys
from playwright.sync_api import sync_playwright

app = Path(sys.argv[1] if len(sys.argv)>1 else 'dist/QualiLab-Pro.html').resolve().as_uri()
checks = []
def check(name, expected, actual):
    record=dict(name=name,expected=expected,actual=actual,passed=actual==expected)
    checks.append(record)
    Path('guide-results.json').write_text(json.dumps(checks,indent=2,ensure_ascii=False))
    print('PASS' if record['passed'] else 'FAIL',name,actual,flush=True)
    assert record['passed'],record

def run(b):
    p=b.new_page(viewport={'width':1440,'height':900},offline=True,has_touch=True)
    p.set_default_timeout(14000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("dialog",lambda d:d.accept('Time gained and lost') if d.type=='prompt' else d.accept())
    p.goto(app)
    c=p.click
    def reveal():
        c('#guide-top')
        p.wait_for_selector('#guide[open]')
    def back():
        c('.gd-close')
    def step():
        return p.locator('[data-lesson][aria-current=step]').get_attribute('data-lesson')
    def check_width():
        return p.evaluate("""()=>{const nodes=[...document.querySelectorAll('#guide, #guide .gd-page, #guide .gd-index, #guide .gd-frame')];return nodes.every(n=>n.scrollWidth<=n.clientWidth+1)}""")
    p.wait_for_selector('#doc-info h1')
    p.keyboard.press('?')
    p.wait_for_selector('#guide[open]')
    check('Guide keyboard shortcut and desktop navigation',14,p.locator('[data-guide]').count())
    if os.getenv("GUIDE_SHOTS"):p.screenshot(path='guide-desktop.png')
    p.fill('#guide-search','κ')
    p.keyboard.press('Enter')
    check('Search by Greek symbol routes to coder agreement','Coder Agreement',p.inner_text('.gd-brow').title())
    c('[data-guide-action=irr]')
    p.wait_for_selector('#agreement-mode')
    reveal()
    c('#guide-here')
    check('Current screen routes to agreement help','page',p.locator('[data-guide=agreement]').get_attribute('aria-current'))
    p.fill('#guide-search','[.*?]xxxx')
    check('Punctuation is treated as a literal search','No matching topics',p.inner_text('.gd-page h3'))
    p.fill('#guide-search','')
    c('[data-guide=new]')
    with p.expect_download() as file:c('[data-guide-action=csv]')
    data=list(csv.DictReader(io.StringIO(file.value.path().read_text('utf-8-sig'))))
    check('CSV template has two importable source rows',[2,'I save time, but I miss the office.'],[len(data),data[0]['content']])
    c('[data-guide=practice]')
    check('Opening the guide leaves the current study alone','Remote Work Study',p.inner_text('#active-project-name'))
    c('#guide-task')
    check('Separate practice project created and next task unlocked',['Practice · Remote work','2'],[p.inner_text('#active-project-name'),step()])
    c('#guide-task')
    c('#in-vivo')
    check('Exercise selects the exact target phrase','finish complex architecture specs before 11 a.m.',p.input_value('#code-name'))
    c('#code-form button[type=submit]')
    reveal()
    check('Detect real coding progress','3',step())
    c('#guide-task')
    check('Demo query checks co-occurrence in three interviews',3,p.locator('#boolean-results [data-hit-doc]').count())
    c('#save-query')
    reveal()
    check('Detect the saved query','4',step())
    for ref,stance,note,next_step in [('s2','support','Commute removed.','5'),('s19','challenge','Waiting for help.','6')]:
        c('#guide-task')
        c('[data-cite='+ref+']')
        if stance=='support':p.fill('#claim-title','Working remotely saves time.')
        p.locator('input[name=stance][value='+stance+']').evaluate('e=>e.click()')
        p.fill('#cite-note',note)
        c('#cite-form button[type=submit]')
        p.wait_for_selector('#cite-form',state='hidden')
        reveal()
        check('Exercise detects '+stance+' evidence on a finding',next_step,step())
    with p.expect_download() as dl:c('#guide-task')
    doc=json.loads(dl.value.path().read_text('utf-8-sig'))
    check('Training export includes evidence and confirms task completion',[2,True],[len(doc['findings'][0]['evidence']),p.locator('.gd-finish').is_visible()])
    p.keyboard.press("Escape")
    p.wait_for_selector("#guide",state="hidden")
    c('#btn-open-projects')
    p.locator('[data-switch-proj]').filter(has_text="Remote Work Study").first.click()
    check('Switching back leaves the original reference count intact','21',p.locator('[data-source] small').evaluate_all('els=>String(els.reduce((s,n)=>s+Number(n.textContent),0))'))
    for width in [320,390,768,1024]:
        p.set_viewport_size(dict(width=width,height=820))
        reveal()
        if os.getenv("GUIDE_SHOTS") and width==390:p.screenshot(path='guide-mobile.png')
        oks=[]
        for chapter in p.locator('#guide-mobile option').evaluate_all("ns=>ns.map(n=>n.value)"):
            if width<741:p.select_option('#guide-mobile',chapter)
            else:c('[data-guide='+chapter+']')
            oks.append(check_width())
        check(f'All guide topics fit {width}px',True,all(oks))
        if width<741:p.select_option('#guide-mobile','practice')
        else:c('[data-guide=practice]')
        back()
    p.set_viewport_size(dict(width=390,height=820))
    p.tap('#mobile-more')
    p.locator('[data-option]').filter(has_text='Guide').tap()
    check('Touch access through More opens Guide',True,p.locator('#guide').is_visible())
    check('No unhandled guide exceptions',[],errors)
    p.close()
if __name__=='__main__':
    with sync_playwright() as pw:
        binary=os.getenv('CHROMIUM','/tmp/chromium' if Path('/tmp/chromium').is_file() else None)
        b=pw.chromium.launch(executable_path=binary,args=['--no-sandbox'])
        run(b)
        b.close()
    print(len(checks),'guide checks passed')
