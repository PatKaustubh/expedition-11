import cv2,json,os,numpy as np
from pathlib import Path
A=Path('pyq-archive')
keys=Path('scripts/july-keys.txt').read_text().splitlines()
index=json.loads((A/'convertedIndex.json').read_text())
def load(k,i):return cv2.imread(f'pyq-images/scans/scan2021_{k}/full-{i}.webp',0)
for base in range(0,len(keys),4):
 k,end=keys[base].split();end=int(end)
 pages=[None]+json.loads((A/f'scan2021_{k}_full.json').read_text())['pages']
 def locate(first,last,p,y,w):
  tpl=load('0720_1',p)[y-3:y+22,152:154+w]
  z=[]
  for i in range(first,last):
   im=load(k,i)
   v=cv2.matchTemplate(im[:,142:202],tpl,cv2.TM_CCOEFF_NORMED).max(axis=1)
   for pos in np.where(v>.56)[0]:
    if pos<120 or pos>1650 or pos!=max(range(pos-10,pos+11),key=lambda j:v[j]):continue
    z.append((float(v[pos]),i,int(pos)+3))
  z.sort(reverse=True)
  print(k,p,len(z),round(z[89][0],2) if len(z)>=90 else '-',round(z[90][0],2) if len(z)>90 else '-')
  return [(i,y) for v,i,y in sorted(z[:90],key=lambda r:r[1:])]+[(last,0)]
 q=locate(2,end,2,419,17);s=locate(end+2,len(pages),20,479,35)
 if k=='0722_2' and len(s)==89:s=sorted(s+[(33,1125),(38,708)])
 assert len(s)==len(q)==91
 def cut(a,b):
  return [[pages[i],125,y,1015,bottom-y] for i in range(a[0],min(b[0]+1,len(pages))) for y in [a[1]-7 if i==a[0] else 130] for bottom in [b[1]-7 if i==b[0] else 1660] if bottom-y>18]
 for h,sub in enumerate(['physics','chemistry','math']):
  path=A/f'c2021_{k}_{sub}.json'
  bank={x['number']:x for x in json.loads(path.read_text())['questions']}
  title=next(iter(bank.values()))['paperTitle']
  z=keys[base+h+1].split();answers=list(''.join(z[:5]))+z[5:]
  for j,v in enumerate(answers):
   if j+1 in bank:continue
   i=h*30+j
   imgs=cut(q[i],q[i+1]);steps=cut(s[i],s[i+1])
   assert imgs and steps
   rec=dict(id='c2021_'+k+'-'+sub+str(j+1),number=j+1,subject=sub,paperTitle=title,year=2021,answer=v,type='single' if j<20 else 'numeric',images=[p[0] for p in imgs],steps=[p[0] for p in steps],regions=imgs,stepRegions=steps,publisher=True)
   if v=='?':
    assert k=='0720_1' and j==24 and sub=='math'
    rec.update(answer='1',exp='The publisher reports 1.25 before rounding and lists 1 as the NTA answer.')
   bank[j+1]=rec
  path.write_text(json.dumps(dict(questions=[bank[n] for n in sorted(bank)]),separators=(',',':')))
  index[title]['subjects'][sub]=len(bank)
(A/'convertedIndex.json').write_text(json.dumps(index,separators=(',',':')))
