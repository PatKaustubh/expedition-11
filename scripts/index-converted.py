from pathlib import Path
import json,collections
from PIL import Image
A=Path('pyq-archive')
idx={};paths=set();tot=collections.Counter()
for p in sorted(A.glob('c202*.json')):
 doc=json.loads(p.read_text())
 key,sub=p.stem.rsplit('_',1)
 qs=doc['questions']
 title=qs[0]['paperTitle']
 entry=idx.setdefault(title,dict(key=key,subjects={},memory=key.startswith('c2025_pdf') and int(key.split('pdf')[1])<9))
 assert key==entry['key']
 if qs[0].get('questionBytes') and key.startswith('c2025_'):entry.update(memory=False,publisher='ALLEN')
 entry['subjects'][sub]=len(qs)
 tot[qs[0]['year']]+=len(qs)
 for q in qs:
  assert q['subject']==sub and q['images'] and (q.get('steps') or q.get('worked') or q.get("ntaId") or q.get('solutionBytes') or (q.get('questionBytes') and q.get('exp'))) and (q['answer'] or (q.get('solutionBytes') and q['type']=='unknown'))
  if q.get("ntaId"):entry["nta"]=True
  if q.get("regions"):continue
  if len(q.get('steps',[]))>1:
   parts=[Image.open('.'+x).convert('RGB') for x in q['steps']]
   out=Image.new('RGB',(max(x.width for x in parts),sum(x.height for x in parts)),'white')
   y=0
   for x in parts:out.paste(x,(0,y));y+=x.height
   name=q['steps'][0].replace('-0.webp','-joined.webp')
   if name==q['steps'][0]:name=name[:-5]+'-joined.webp'
   out.save('.'+name,quality=90,method=0)
   q['steps']=[name]
  paths.update(q['images']+q.get('steps',[]))
 p.write_text(json.dumps(doc,separators=(',',':')))
(A/'convertedIndex.json').write_text(json.dumps(idx,separators=(',',':')))
print(tot,sum(tot.values()),len(idx),len(paths))
print('complete',sum(sum(d['subjects'].values())==(75 if d['key'].startswith(('c2025','c2026')) else 90) for d in idx.values()))
import os;unused=open(Path(os.environ['TEMP'])/'unused-webps','w')
for p in Path('pyq-images/converted').rglob('*.webp'):
 if '/'+p.as_posix() not in paths:print(p,file=unused)
