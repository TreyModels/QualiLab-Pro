from pathlib import Path
exec(Path('test/react-checks.py').read_text().split("if __name__=='__main__':")[0].replace("react-results.json","extended-react-results.json").replace("lambda d:d.accept()","lambda d:d.accept('Test') if d.type=='prompt' else d.accept()"))
def suite(p):
 j=sample();load(p,j)
 l=p.locator;s=p.select_option;c=p.click
 def tab(name):c('[data-tab='+name+']')
 def q(name):c('[data-qtab='+name+']')
 def v(name):c('[data-vtab='+name+']')
 def room():return p.evaluate("""()=>[...document.querySelectorAll('main,.view,.cmp-irr,.panel,.tabs')].filter(e=>e.clientWidth&&e.scrollWidth-e.clientWidth>3).map(e=>e.className+' '+(e.scrollWidth-e.clientWidth))""")
 tab('queries');q('matrix')
 s('#scope','doc:d0')
 check('Scoped direct references',2,sum(r[-1] for r in matrix(p)))
 c('#save-query');s('#scope','all')
 check('Unscoped direct references',9,sum(r[-1] for r in matrix(p)))
 s('#stored','');s('#stored',index=1)
 check('Saved scope restored',2,sum(r[-1] for r in matrix(p)))
 s('#scope','all')
 q('boolean');s('#bool-code-a','c0');s('#bool-code-b','c2');s('#bool-op','OVERLAP')
 check('Strict overlap only',1,l('#boolean-results [data-hit-doc]').count())
 q('frequency')
 check('Frequency table remote',7,int(l('.dtable tbody tr:has-text("remote") td').nth(1).inner_text()))
 q('irr');p.set_input_files('#b-file',jsonfile(j));p.wait_for_function("document.getElementById('rated').textContent.startsWith('35 ')")
 s('#agreement-mode','characters');check('Character match', '100.0%',l('#irr-overall-pct').inner_text())
 check('UTF-16 B units',sum(len(d['content'].encode('utf-16-le'))//2 for d in j['docs'])*len(j['codes']),int(l('#irr-overall-count').inner_text().replace(',','')))
 s('#scope','doc:d0');s('#agreement-mode','characters')
 check('Scope protects imported intervals',5*len(j['docs'][0]['content']),int(l('#irr-overall-count').inner_text()))
 tab('framework');c('.edit-summary');p.fill('#summary-text','Hello, World.');c('#pop button[type=submit]')
 exported=download(p,'#framework-export');check('Framework summary CSV',True,'Hello, World.' in exported)
 p.reload();p.wait_for_selector('#doc-info h1');tab('queries');q('irr');s('#agreement-mode','characters')
 check('Reload interval ratings','100.0%',l('#irr-overall-pct').inner_text())
 p.set_viewport_size({'width':375,'height':805})
 for a in ['queries','visuals','framework','autocode']:
  tab(a)
  for t in {'queries':['matrix','irr','frequency','kwic','boolean'],'visuals':['map','treemap','compare','cluster','cloud']}.get(a,['']):
   if t:(v if a=='visuals' else q)(t)
   p.wait_for_timeout(160);check('Mobile no overflow '+a+' '+t,[],room())

if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=BROWSER,args=['--no-sandbox']);p=launch(b);p.set_default_timeout(16000);suite(p);print(len(results),sum(r['passed'] for r in results))
  assert len(results)==22 and all(r['passed'] for r in results)
