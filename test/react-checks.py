"""Run python react-checks.py HTML [chromium_binary]. Requires Playwright, Python 3.10+. Writes cases.json and react-results.json."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from collections import Counter
from xml.etree import ElementTree as X
import io,json,sys,os,csv,time
APP=Path(sys.argv[1] if len(sys.argv)>1 else "dist/QualiLab-Pro.html").resolve().as_uri()
BROWSER=sys.argv[2] if len(sys.argv)>2 else os.getenv('CHROMIUM', '/tmp/chromium' if Path('/tmp/chromium').exists() else None)
def sample():
    docs=[dict(id=f'd{i}',title=f'Trial {i}',role=r,mode=m,tenure=t,content=v) for i,(r,m,t,v) in enumerate([
      ('Instructor','Desk','Senior','Focus time helps. Athena said Slack is useful. Remote remote.'),
      ('Student','Desk','New','Lost a whole day. Remote work. Slack and slack and slacker.'),
      ('Instructor','','Senior','中文试验，远程工作很好。 Éléphant éléphant. C++ + C++ remote.'),
      ('','Field','','Uninterrupted working sessions. Remote.'),
      ('Student','Field','New','Acute burnout. Remote work remote work.'),
      ('Student','Desk','New','I love Zoom.\n'+('x'*170)+' xyz.'),
      ('Instructor','Field','Senior','No ratings available.')])]
    codes=[dict(id=f'c{i}',name=n,parentId=p,color=q,desc=n+' & test') for i,(n,p,q) in enumerate([
     ('Benefit',None,'#000011'),('Focus','c0','#000012'),('Risk',None,'#000013'),('Deep focus','c1','#000014'),('No ratings',None,'#000015')])]
    spans=[dict(id=f's{i}',docId=f'd{d}',codeId=f'c{c}',start=a,end=b) for i,(d,c,a,b) in enumerate([(0,1,0,5),(0,2,1,7),(1,2,0,4),(2,3,0,4),(3,1,0,8),(4,2,0,5),(4,0,7,11),(5,1,0,175),(5,2,177,179)])]
    coderB={f'd{i}|c{j}':(i+j)%3==0 for i in range(6) for j in range(4) if not (i==0 and j==0)}
    return dict(id='synth',name='Analysis fixture',docs=docs,codes=codes,spans=spans,coderB=coderB)
def binary_agreement(p):
    a={s['docId']+'|'+s['codeId'] for s in p['spans']}
    b=p['coderB'];n=len(b)
    na=sum(k in a for k in b);nb=sum(b.values()); actual=sum(v==(k in a) for k,v in b.items())/n
    expected=(na*nb+(n-na)*(n-nb))/(n*n)
    alpha=1-(1-actual)*(2*n)*(2*n-1)/(2*(na+nb)*(2*n-na-nb))
    return [f'{actual:.1%}',f'{(actual-expected)/(1-expected):.2f}',f'{alpha:.2f}']
results=[]
def check(name,expected,actual):
    r=dict(name=name,expected=expected,actual=actual,passed=expected==actual)
    print('PASS' if r['passed'] else 'FAIL',name, str(actual)[:250],flush=True)
    results.append(r)
    Path('react-results.json').write_text(json.dumps(results,indent=2,ensure_ascii=False))
def launch(b):
    p=b.new_page(viewport=dict(width=1390,height=880),offline=True)
    p.set_default_timeout(9000)
    p.on('pageerror',lambda err:check('Uncaught exception',None,str(err)))
    p.on('dialog',lambda d:d.accept());p.goto(APP);p.wait_for_selector('#doc-info h1')
    return p
def active(p):
    p.wait_for_function("document.getElementById('status').textContent.includes('Saved locally')")
    return p.evaluate("""()=>new Promise((ok,fail)=>{const req=indexedDB.open('QualiLabProDB');req.onsuccess=()=>{const r=req.result.transaction('workspaces','readonly').objectStore('workspaces').get('main-v6');r.onsuccess=()=>{let w=r.result;ok(w.projects.find(p=>p.id===w.activeProjectId))}}})""")
def jsonfile(j):return dict(name='trial.json',mimeType='application/json',buffer=json.dumps(j).encode())
def load(p,j):
    p.click('#btn-open-import')
    p.set_input_files('#import-file-input',jsonfile(j))
    p.click('#confirm-import');p.wait_for_selector('#modal-import',state='hidden')
def download(p,sel):
    with p.expect_download() as d:p.click(sel)
    return d.value.path().read_bytes().decode('utf-8-sig')
def matrix(p):
    return p.locator('#matrix-table tbody tr').evaluate_all("rs=>rs.map(r=>Array.from(r.querySelectorAll('td')).slice(1).map(t=>Number(t.textContent)))")
def main(p):
    j=sample();Path('test/cases.json').write_text(json.dumps(j,indent=2,ensure_ascii=False))
    load(p,j)
    check('Input spans retained',9,len(active(p)['spans']))
    c=p.click;s=p.select_option;l=p.locator
    def tab(name):c('[data-tab='+name+']')
    def q(name):c('[data-qtab='+name+']')
    def v(name):c('[data-vtab='+name+']')
    tab('queries');q('matrix')
    check('Docs by direct codes',[[0,0,0,0,1,0,0,1],[1,0,0,1,0,1,0,3],[1,1,0,0,1,1,0,4],[0,0,1,0,0,0,0,1],[0]*8],matrix(p))
    s('#matrix-row-mode','parents')
    check('Docs by parent incl descendant',[[1,0,1,1,1,1,0,5],[1,1,0,0,1,1,0,4],[0]*8],matrix(p))
    s('#matrix-row-mode','children')
    check('Child direct references',[3,1],[row[-1] for row in matrix(p)])
    s('#matrix-row-mode','all')
    for key in ['mode','role','tenure']:
        s('#matrix-col-mode',key)
        check(f'{key} totals include all 9 references',9,sum(r[-1] for r in matrix(p)))
    q('boolean')
    s('#bool-code-a','c0');s('#bool-code-b','c2')
    for op,indices in [('AND',[0,4,5]),('OR',[0,1,2,3,4,5]),('NOT',[2,3]),('NEAR',[0,4,5])]:
        s('#bool-op',op)
        check(op+' docs (near gap <120)',indices,l('#boolean-results [data-hit-doc]').evaluate_all('els=>els.map(e=>Number(e.dataset.hitDoc.slice(1)))'))
    s('#bool-code-a','c1');s('#bool-code-b','c1')
    check('NEAR avoids counting same reference against itself',0,l('#boolean-results [data-hit-doc]').count())
    q('kwic')
    for term,n in [('C++',2),('中文',1),('remote',7),('Athena',1),('NOT-HERE',0)]:
        p.fill('#kwic-input',term);check('KWIC '+term,n,l('#kwic-results [data-hit-doc]').count())
    p.fill('#kwic-input','remote');s('#autocode-target-select','c1');c('#btn-autocode-matches');c('[data-pending="0"]');c('#accept-matches')
    check('Selective keyword adds 6',15,len(active(p)['spans']));c('#btn-undo')
    check('Undo removes 6',9,len(active(p)['spans']));q('irr')
    check('Rated count excludes missing','23 of 35 pairs rated',l('#rated').inner_text())
    check('Agreement, kappa, alpha',binary_agreement(j),[l('#irr-overall-'+v).inner_text() for v in ('pct','kappa','alpha')])
    check('Unrated code', ['N/A','N/A'],l('#irr-table tbody tr').last.locator('td').all_inner_texts()[-2:])
    q('matrix');matrix_csv=download(p,'#btn-export-csv');tab('framework')
    check('Report parent count',9,l('#framework-table [data-go-ref]').count())
    s('#framework-theme-filter','all')
    check('Report all count',9,l('#framework-table [data-go-ref]').count())
    check('Matrix CSV all references',9,sum(int(row[-1]) for row in list(csv.reader(io.StringIO(matrix_csv)))[1:]))
    c('#exports');md=download(p,'button:has-text("Codebook · Markdown")')
    check('Markdown deep hierarchy',True,'Deep focus' in md)
    def qdc():
        c('#exports');doc=X.fromstring(download(p,'button:has-text("Codebook · QDC")'))
        return {node.attrib['name']:node.attrib['guid'] for node in doc.iter() if 'guid' in node.attrib}
    first=qdc();second=qdc()
    check('QDC XML code count',5,len(first));check('Stable QDC identifiers',True,first==second)
    tab('visuals');v('map')
    check('Concept nodes',5,l('#concept-map-svg [data-node-id]').count())
    c('#btn-open-rel-modal');c('#form-new-rel button[type=submit]');check('Relationship added',1,len(active(p)['relationships']))
    c('[data-del-rel]');check('Relationship removed',0,len(active(p)['relationships']))
    v('treemap');check('Hierarchy includes grandchild',True,'Deep focus' in l('#treemap-container').inner_text())
    v('cluster')
    check('Pairwise Jaccard d0/d1 = 1/2','0.50',l('#similarity-table tbody tr').first.locator('td').nth(1).inner_text())
    check('Dendrogram all coded-source merges',5,l('#dendrogram-svg path[stroke-width]').count())
    v('compare');s('#compare-doc-a','d0');s('#compare-doc-b','d1')
    check('Compared cases share risk',True,'Risk' in l('#compare-diagram-stage>div').nth(1).inner_text())
    v('cloud')
    check('Accessible frequency chart',[4,3,1,1,0],list(map(int,l('#code-freq-chart button b').all_inner_texts())))
    check('Word cloud avoids truncated accented word',0,l('[data-cw="phant"]').count())
    tab('autocode')
    n=l('[data-sent]').count();c('#btn-autocode-sentiment');check('Sentiment selected additions',9+n,len(active(p)['spans']))
    c('#btn-autocode-sentiment');check('Sentiment rerun idempotent',9+n,len(active(p)['spans']))
    c('[data-autotheme="remote"]');c('#accept-matches');check('TFIDF remote adds seven',9+n+7,len(active(p)['spans']))
    check('TFIDF avoids truncated accented word',0,l('[data-autotheme="phant"]').count())
    expected=int(l('[data-ner=Slack] small').last.inner_text());c('[data-ner=Slack]')
    check('Linked entity result count',expected,l('#kwic-results [data-hit-doc]').count())
    duplicate=sample();duplicate['name']='Duplicate sources';duplicate['docs'][1]={**duplicate['docs'][0],'id':'d1'}
    load(p,duplicate)
    tab('queries');q('irr')
    other={**duplicate,'docs':[duplicate['docs'][0]],'spans':duplicate['spans'][:2]}
    p.set_input_files('#b-file',jsonfile(other));p.wait_for_function("document.getElementById('rated').innerText.startsWith('5 ')")
    check('Only one matching coder B source for repeated title/text','5 of 35 pairs rated',l('#rated').inner_text())
    print('Results',len(results),sum(record['passed'] for record in results))
if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=BROWSER,args=['--no-sandbox']);p=launch(b);main(p)
        assert len(results)==43 and all(r['passed'] for r in results)
