import cv2,numpy as np,json,os
from pathlib import Path
T=Path(os.environ['TEMP'])/'jeebuild'
A=Path('pyq-archive')
read=lambda p:json.loads(p.read_text())
def templ(k):
 name='scan2022_'+k
 c,x,y,*_=next(z for z in read(T/(('j' if k.startswith('06') else '')+name+'_physics-1.json')) if 'NTA' in z[-1])
 return cv2.imread('pyq-images/scans/'+name+'/physics-1.webp',0)[y-3:y+19,x-2:x+120]
tpl=[templ('0725_1'),templ('0629_1')]
meta={}
for row in read(A/'scanIndex.json')['2022']:
 k=row['key'];june='_06' in k
 for sub in row['subjects']:
  name=k+'_'+sub;pages=read(A/(name+'.json'))['pages']
  hits=[]
  samples=[]
  for i,p in enumerate(pages):
   for c,x,y,r,b,text in read(T/(('j' if june else '')+name+'-'+str(i+1)+'.json')):
    if 'Official Ans' in text and 'NTA' in text and x>0 and x<280:
     samples.append((i,x+c,y))
  if not samples:continue
  i,x,y=samples[0]
  mask=cv2.imread('.'+pages[i],0)[y-3:y+20,x-2:x+132]
  for i,p in enumerate(pages):
   im=cv2.imread('.'+p,0)
   for col in [0,1]:
    start=510*col if june else 630*col
    scores=cv2.matchTemplate(im[:,start:start+410],mask,cv2.TM_CCOEFF_NORMED)
    for y,x in zip(*np.where((scores==cv2.dilate(scores,np.ones((30,80),np.uint8))) & (scores>.45))):
     hits.append((round(float(scores[y,x]),3),i*2+col,int(x)+start+2,int(y)+3))
  hits.sort(reverse=True);print(name,len(hits),hits[29][0] if len(hits)>=30 else '-',hits[30][0] if len(hits)>30 else '-',flush=True)
  meta[name]=sorted(hits[:30],key=lambda z:(z[1],z[3]))
(T/'anchors.json').write_text(json.dumps(meta))
