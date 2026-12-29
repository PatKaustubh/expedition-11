import cv2,json,os,collections,numpy as np
from pathlib import Path
T=Path(os.environ['TEMP'])/'jeebuild';A=Path('pyq-archive')
read=lambda p:json.loads(p.read_text())
anchors=read(T/'anchors.json')
data={}
sheet=np.full((30*32,30*40),255,np.uint8)
for r,(name,hits) in enumerate(list(anchors.items())[30:]):
 pages=read(A/(name+'.json'))['pages']
 imgs=[cv2.imread('.'+p,0) for p in pages]
 xs=[collections.Counter(x for _,c,x,y in hits if c%2==j).most_common(1)[0][0]-51 for j in range(2)]
 if r==11:continue
 candidates=[]
 for c in range(len(pages)*2):
  x=xs[c%2];im=imgs[c//2]
  strip=im[:,x-4:x+44]<165
  ys=np.where(strip[:,:19].sum(axis=1)>0)[0]
  for z in np.split(ys,np.where(np.diff(ys)>3)[0]+1):
   if not len(z) or z[0]<140 or z[-1]>1510 or not 8<=z[-1]-z[0]<=21:continue
   y=int(z[0]);patch=strip[y:z[-1]+1]
   if patch[:,33:].sum()>4 or patch[:,:14].sum()<12:continue
   candidates.append((c,y))
 starts=[]
 for j,(_,c,x,y) in enumerate(hits):
  prev=(hits[j-1][1],hits[j-1][3]+46) if j else (-1,0)
  opts=[(a,b)for a,b in candidates if prev<(a,b)<(c,y-40)]
  if not opts:starts.append(None);continue
  a,b=opts[-1];xx=xs[a%2]
  sheet[32*r:32*r+32,40*j:40*j+40]=imgs[a//2][b-7:b+25,xx-4:xx+36]
  starts.append((a,b))
 data[name]=[xs,starts]
cv2.imwrite(str(T/'digits.png'),sheet)
(T/'positions.json').write_text(json.dumps(data))
