import cv2,json,numpy as np,os
from pathlib import Path
T=Path(os.environ['TEMP'])/'jeebuild';A=Path('pyq-archive')
read=lambda p:json.loads(p.read_text())
meta=read(T/'anchors.json')
sheet=np.full((30*30,30*40),255,np.uint8)
digits=cv2.imread(str(T/'digits.png'),0)
new={}
for r,(name,hits) in enumerate(list(meta.items())[30:]):
 pages=read(A/(name+'.json'))['pages']
 imgs=[cv2.imread('.'+p,0) for p in pages]
 if r==11:
  hits=[]
  for i,p in enumerate(pages):
   for c,x,y,_,_,text in read(T/('j'+name+'-'+str(i+1)+'.json')):
    if 'NTA' in text:hits.append((1,i*2+int(c>0),x+c,y))
  print('r11',len(hits))
 if len(hits)!=30:continue
 xs=[int(np.median([x for _,c,x,y in hits if c%2==j])) for j in range(2)]
 if r in (28,29):xx=xs
 else:xx=[x-51 for x in xs]
 starts=[]
 for i,(v,c,x,y) in enumerate(hits):
  n=i+1 if i<20 else i-19
  pc,py=(hits[i-1][1],hits[i-1][3]+45) if i else (0,140)
  best=(-1,0,0)
  for a in range(pc,c+1):
   left=xx[a%2];top=py if a==pc else 136;bottom=y-18 if a==c else 1515
   if bottom-top<24:continue
   part=imgs[a//2][top:bottom,left-9:left+39]
   for rr in [2,3,6,9,17,20,21,25,26]:
    tpl=digits[32*rr+3:32*rr+24,40*(n-1):40*(n-1)+ (21 if n<10 else 31)]
    _,score,_,(dx,dy)=cv2.minMaxLoc(cv2.matchTemplate(part,tpl,cv2.TM_CCOEFF_NORMED))
    best=max(best,(score,a,top+dy+4))
  score,a,b=best
  if score<0.45:starts.append(None);continue
  starts.append((a,b));left=xx[a%2]
  sheet[30*r:30*r+30,40*i:40*i+40]=imgs[a//2][b-6:b+24,left-4:left+36]
 new[name]=[xs,starts,hits]
cv2.imwrite(str(T/'digit2.png'),sheet)
(T/'june.json').write_text(json.dumps(new))
