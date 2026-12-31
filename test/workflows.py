"""Real pointer, touch, round-trip and format checks against the standalone file."""
from pathlib import Path
import importlib.util,io
from docx import Document
spec=importlib.util.spec_from_file_location("base","test/react-checks.py")
base=importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
from playwright.sync_api import sync_playwright
import json
results=[]
def check(name, expected, actual):
    row=dict(name=name,expected=expected,actual=actual,passed=expected==actual)
    results.append(row)
    print('PASS' if row['passed'] else 'FAIL', name, str(actual)[:180],flush=True)
    Path("workflow-results.json").write_text(json.dumps(results,indent=2,ensure_ascii=False))
base.check=check

def new(p, name):
    p.click('#btn-open-projects')
    p.fill('#new-project-name',name)
    p.click('#form-new-project button')
    p.wait_for_selector('#modal-projects',state='hidden')
def upload(p,name,content):
    p.click('#btn-open-import')
    p.set_input_files('#import-file-input',dict(name=name,mimeType='application/octet-stream',buffer=content.encode() if isinstance(content,str) else content))
def read_codes(p):
    p.click('#exports')
    return base.download(p,'[data-option="4"]')
def suite(b):
    p=base.launch(b)
    print("Browser",b.version)
    c=p.click
    source=base.sample()
    source['docs'][0]['content']='Useful time away from the office. More words.'
    source['spans']=[s for s in source['spans'] if s['docId']!='d0']
    base.load(p,source)
    p.wait_for_selector('#transcript-container [data-start="0"]')
    p.evaluate("document.fonts.ready")
    x,y,end=p.locator('#transcript-container [data-start="0"]').first.evaluate("""e=>{let r=new Range();r.setStart(e.firstChild,0);r.setEnd(e.firstChild,11);let a=r.getBoundingClientRect();return [a.x+.1,a.y+a.height/2,a.right-.1]}""")
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(end,y,steps=12);p.mouse.up()
    c('#in-vivo')
    check('In vivo keeps the exact words selected by mouse','Useful time',p.input_value('#code-name'))
    c('#code-form button[type=submit]')
    latest=base.active(p)
    added=latest['codes'][-1]
    span=latest['spans'][-1]
    check('In vivo creates the code and range together',[0,11,True],[span['start'],span['end'],added['id'] == span['codeId']])
    c('#edit-doc');c('#whole');c('[data-pick=c0]');c('[data-pick=c2]');c('#apply-list')
    state=base.active(p)
    check('One action applies two whole-source codes', ['c0','c2'],sorted([s['codeId'] for s in state['spans'] if s['docId']=='d0' and s['start']==0 and s['end']==len(source['docs'][0]['content'])]))
    c('[data-code=c0]');c('#edit-code');c('details summary');p.select_option('#merge-target','c2');c('#merge')
    state=base.active(p)
    check('Merge reparents descendants and removes identical references',['c2',2,False],[next(k['parentId'] for k in state['codes'] if k['id']=='c1'),len([s for s in state['spans'] if s['docId']=='d0']),any(s['codeId']=='c0' for s in state['spans'])])
    c('#btn-undo')
    check('Undo restores the full pre-merge tree',6,len(base.active(p)['codes']))
    c('#btn-redo')
    check('Redo reapplies merge',5,len(base.active(p)['codes']))
    xml=read_codes(p)
    p.reload();p.wait_for_selector('#doc-info h1')
    check('Codebook IDs and XML remain stable across reload',True,xml==read_codes(p))
    new(p,'Codebook exchange')
    upload(p,'codes.qdc',xml)
    c('#confirm-import')
    check('QDC round trip retains three levels, definitions and colors',True,xml==read_codes(p))
    upload(p,'again.qdc',xml)
    check('Duplicate QDC identifiers are blocked',True,'already in use' in p.inner_text('#import-error'))
    p.keyboard.press('Escape')
    simple="""<CodeBook xmlns="urn:QDA-XML:codebook:1.0"><Codes><Code guid="{41111111-abcd-4eef-bedf-123456789012}" color="#abc" name="River &amp; 石" isCodable="false"><Description>α &lt; β</Description></Code></Codes><Sets/></CodeBook>"""
    upload(p,'extended.qdc',simple)
    check('QDC gives notice before dropping restrictions and sets',True,'restrictions' in p.inner_text('#modal-import .danger'))
    c('#confirm-import')
    q=base.active(p)['codes'][-1]
    check('QDC normalizes braced identifiers and short colors',['#aabbcc','41111111-abcd-4eef-bedf-123456789012','River & 石','α < β'],[q[k] for k in ['color','guid','name','desc']])
    upload(p,'references.ris','TY  - JOUR\nTI  - First\nAU  - A\nAU  - B\nAB  - Wrapped\n   abstract\nER  -\nTY  - BOOK\nT1  - Second\nPY  - 2012\nER  -\n')
    c('#confirm-import')
    docs=base.active(p)['docs']
    check('RIS preserves authors, wrapped abstracts and entry boundaries',['A, B','Wrapped abstract','Second','2012'],[docs[0]['role'],docs[0]['content'],docs[1]['title'],docs[1]['tenure']])
    buf=io.BytesIO();doc=Document();doc.add_paragraph('Transcript 试验');doc.add_paragraph('Second line');doc.save(buf)
    upload(p,'interview.docx',buf.getvalue())
    p.wait_for_function("document.querySelector('#import-content').value.includes('Second line')")
    c('#form-import-source button[type=submit]')
    check('DOCX extracts both Unicode paragraphs',['Transcript 试验','Second line'],base.active(p)['docs'][-1]['content'].splitlines()[::2])
    base.load(p,base.sample())
    c('[data-tab=queries]');c('[data-qtab=matrix]')
    def mat():
        return p.locator('#matrix-table tbody tr').evaluate_all("rs=>rs.map(r=>Array.from(r.querySelectorAll('td')).slice(1).map(t=>t.textContent))")
    for unit in ['row','column']:
        p.select_option('#measure',unit)
        table=mat()
        check('Matrix '+unit+' shares and absolute totals',['33.3%' if unit=='row' else '50.0%','3','0.0%'],[table[1][0],table[1][-1],table[-1][0]])
        data=base.download(p,'#btn-export-csv')
        check('Matrix '+unit+' percentages in CSV',True,table[1][0] in data)
    new(p,"Codebook limits")
    def nested(n):
        return '<CodeBook><Codes>'+''.join(f'<Code name="C{k}" color="#aaa">' for k in range(n))+'</Code>'*n+'</Codes></CodeBook>'
    upload(p,'deep.qdc',nested(100))
    c('#confirm-import')
    check('Import the maximum supported QDC depth',100,len(base.active(p)['codes']))
    upload(p,'too-deep.qdc',nested(101))
    check('Reject deeper hierarchies before committing',True,'too deep' in p.inner_text('#import-error'))
    p.keyboard.press('Escape')
    guid=base.active(p)['codes'][0]['guid']
    upload(p,'duplicate.qdc',simple.replace('41111111-abcd-4eef-bedf-123456789012',guid.upper()))
    check('Compare incoming identifiers without regard to letter case',True,'already in use' in p.inner_text('#import-error'))
    p.keyboard.press('Escape')
    upload(p,'repeated.qdc','<CodeBook><Codes>'+f'<Code name="a" guid="{guid}"/><Code name="b" guid="{guid.upper()}"/></Codes></CodeBook>')
    check('Reject a codebook with internally duplicated identifiers',True,'Duplicate code IDs' in p.inner_text('#import-error'))
    p.close()
    p=b.new_page(viewport={'width':390,'height':844},offline=True,has_touch=True,is_mobile=True)
    p.on("pageerror",lambda e:check('Touch page exception',None,str(e)))
    p.goto(base.APP);p.tap('#tap');p.select_option('#brush','c_flex')
    p.locator('[data-sentence="0"]').first.tap()
    check('Touch selects and codes a complete sentence','c_flex',base.active(p)['spans'][-1]['codeId'])
    p.tap('#done');p.close()
    p=b.new_page(offline=True)
    p.add_init_script("Object.defineProperty(window,'indexedDB',{value:null});Object.defineProperty(window,'localStorage',{value:null})")
    p.goto(base.APP)
    check('Blocked browser storage prompts a backup','Unsaved · Export now',p.inner_text('#status'))
    p.click('#exports')
    check('Backup download still works with both stores disabled',4,len(json.loads(base.download(p,'[data-option="0"]'))['docs']))
    p.close()
if __name__=='__main__':
    with sync_playwright() as tool:
        b=tool.chromium.launch(executable_path=base.BROWSER,args=['--no-sandbox'])
        suite(b)
        b.close()
    assert len(results)==24 and all(t['passed'] for t in results)

