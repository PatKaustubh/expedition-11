import json,os
from pathlib import Path
A=Path('pyq-archive');T=Path(os.environ['TEMP'])/'jeebuild'
read=lambda p:json.loads(p.read_text())
idx=read(A/'convertedIndex.json')
rows=read(Path('scripts/june-regions.json'));names=list(rows);names.insert(11,'unresolved')
keys=Path('scripts/june-keys.txt').read_text().splitlines()
keys[1]='ACCCD CDCCD ?BCBA AA?CC 10 14 2223 4 12 4 5 1086 1 18'
# Exclude failed template matches after reviewing the numbered crop sheet.
skip={1:[9,24,27],4:[8,16,25],7:[23,30],10:[4],12:[26],13:[16],16:[4,13,14,20,23,25,29],19:[11,16],22:[5,9,20,23,24],24:[5,20],27:[7,18,27],28:[1,2,3]}
for r,name in enumerate(names):
 if name not in rows or keys[r]=='-':continue
 xs,starts,hits=rows[name]
 key,sub=('c'+name[4:]).rsplit('_',1)
 pages=read(A/(name+'.json'))['pages']
 title=next(t for t,row in idx.items() if row['key']==key)
 path=A/('c'+name[4:]+'.json')
 bank={q['number']:q for q in read(path)['questions']} if path.exists() else {}
 z=keys[r].split();answers=list(''.join(z[:4]))+z[4:];assert len(answers)==30
 for n in skip.get(r,[]):starts[n-1]=None
 starts.append([len(pages)*2,0])
 def cut(a,b):
  out=[]
  divider=xs[1]-(14 if r in (28,29) else 64)
  for c in range(a[0],min(b[0]+1,len(pages)*2)):
   top=a[1]-12 if c==a[0] else 128;end=b[1]-12 if c==b[0] else 1510
   if end-top>16:out.append([pages[c//2],divider if c%2 else 0,top,1260-divider if c%2 else divider,end-top])
  return out
 for i,v in enumerate(answers):
  n=i+1
  if v in ['?','E'] or '|' in v:continue
  if n in bank and bank[n]['answer']!=v:
   print('Reviewed correction',name,n,v,bank[n]['answer'])
  if not starts[i]:continue
  _,c,x,y=hits[i];mid=[c,y]
  a=cut(starts[i],mid);b=cut(mid,next(z for z in starts[i+1:] if z))
  if not a or not b:continue
  bank[n]=dict(id=key+'-'+sub+str(n),number=n,subject=sub,paperTitle=title,year=2022,answer=v,type='single' if n<=20 else 'numeric',images=[p[0] for p in a],steps=[p[0] for p in b],regions=a,stepRegions=b,publisher=True)
 path.write_text(json.dumps(dict(questions=[bank[n] for n in sorted(bank)]),separators=(',',':')))
for p in A.glob('c202*.json'):
 qs=read(p)['questions'];q=qs[0];idx[q['paperTitle']]['subjects'][q['subject']]=len(qs)
(A/'convertedIndex.json').write_text(json.dumps(idx,separators=(',',':')))
print(sum(sum(r['subjects'].values()) for r in idx.values()),sum(sum(r['subjects'].values())==(75 if r['key'][1:5]>='2025' else 90) for r in idx.values()))
