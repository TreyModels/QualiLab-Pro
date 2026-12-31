"""Generate the standalone comparison from the TSV and evidence directory."""
from pathlib import Path
import json,csv,collections,sys,hashlib
root=Path(__file__).resolve().parent.parent
here=root/'audit'
dest=Path(sys.argv[1]) if len(sys.argv)>1 else root/'dist'/'QualiLab-Audit.html'
def read(name):
    return json.loads((root/'evidence'/name).read_text(encoding='utf-8'))
with (here/'nvivo.tsv').open(encoding='utf-8') as fh:
    head,*features=csv.reader(fh,delimiter='\t')
assert len(features)==248 and len(set(r[1] for r in features))==248
assert collections.Counter(x[7] for x in features)==dict(present=38,partial=58,missing=152)
assert all(x[5].startswith(('https://community.lumivero.com/','https://lumivero.com/')) for x in features)
core_names={
'stale_tab':'A second tab cannot overwrite a newer save',
'snapshots_independent':'Undo preserves a later checkpoint',
'csv_unquoted':'An extra unquoted comma prompts an import error',
'legacy_reset':'Opening a v3 study leaves the legacy store intact',
'code_memo_rename':'A memo follows a renamed code',
'doc_memo_edit':'Editing a source memo retains its link type',
'csv_multiline':'Quoted CSV fields preserve line breaks',
'crlf_backup':'Windows line endings retain their coded offsets',
'three_level_markdown':'Markdown retains third-level codes',
'malformed_backup':'Invalid project relationships and ranges block import',
'unicode_selection':'Multilingual text and emoji retain exact offsets through CSV',
'stale_selected_source':'Switching sources clears an unfinished selection',
'restore_reload':'A restored checkpoint persists after reload',
'delete_undo':'Undo restores the source and its deleted references',
'export_round_trip':'All 2,800 passages match the source after project and CSV export',
'qdc_export':'Repeated QDC exports retain code identifiers',
'over_quota_local':'A source over 6 MiB survives reload',
'codebook_remove':'Deleted codes leave no second-coder ratings',
'media_roundtrip':'Timed annotations survive reattachment of a WAV file',
'image_regions':'Image coding, zoom and annotated PNG export',
'groups_many_to_many':'A case can have several sources and a source can belong to several cases'}
old_core={r['case']:r for r in read('v4-core.json')}
old_analysis=read('v4-analysis.json')
qa=[]
def describe(x):
    if isinstance(x,str):return x.strip().replace('—','·')
    return json.dumps(x,ensure_ascii=False)
for t in read('core-tests.json'):
    k=t['case']
    prior=old_core.get(k)
    qa.append(['Project workflows',core_names[k],t['result']=='pass',prior and prior['result']=='pass',
      'All assertions passed in a fresh offline browser context.' if t['result']=='pass' else t['reason'],
      describe(prior['reason']) if prior and prior['result']!='pass' else '',k])
for group,filename in [('Analysis','react-results.json'),('Scopes and layouts','extended-react-results.json'),('Coding and exchange','workflow-results.json'),('Migration from v4','migration-results.json'),('Migration from v5','v5-upgrade.json'),('Studio','studio-results.json'),('Guide','guide-results.json'),('Findings and intersections','finding-results.json')]:
    for i,t in enumerate(read(filename)):
        prior=old_analysis[i] if group=='Analysis' else None
        before=''
        if prior and (not prior['passed'] or prior['name']!=t['name']):
            before=prior['name']+' · Expected '+describe(prior['expected'])+' · Observed '+describe(prior['actual'])
        note='Expected '+describe(t['expected'])+' · Observed '+describe(t['actual'])
        name=t['name'].strip()
        if name.startswith('Mobile no overflow '):
            name='375 px layout · '+' / '.join(name[19:].split()).title()
            note='No tested outer panel exceeded its available width by more than 3 pixels.'
        if name.startswith('In vivo creates'):note='The new code ID matches the selected range from 0 to 11.'
        qa.append([group,name,t['passed'],None if not prior else prior['passed'],note,before,filename])
assert len(qa)==225 and all(t[2] for t in qa)
assert sum(t[3] is False for t in qa)==22 and sum(t[3] is True for t in qa)==39
content=(here/'template.html').read_text(encoding='utf-8')
digest=hashlib.sha256((root/'dist'/'QualiLab-Pro.html').read_bytes()).hexdigest()
dest.parent.mkdir(exist_ok=True,parents=True)
dest.write_text(content.replace('@@SHA@@',digest).replace('@@PAYLOAD@@',json.dumps([head,features,qa],ensure_ascii=False,separators=(',',':')).replace('</','<\\/')),encoding='utf-8')
print(dest,len(features),len(qa),digest)

