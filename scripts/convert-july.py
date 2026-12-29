import os,re,json
from pathlib import Path
from PIL import Image
A=Path('pyq-archive')
T=Path(os.environ['TEMP'])/'jeebuild'
keys=Path('scripts/july-keys.txt').read_text().splitlines()
expected=(list(range(1,21))+list(range(1,11)))*3
for base in range(0,len(keys),4):
 k,end=keys[base].split();end=int(end)
 key='scan2021_'+k
 doc=json.loads((A/(key+'_full.json')).read_text())
 out=Path('pyq-images/converted/c2021_'+k);out.mkdir(exist_ok=True,parents=True)
 pages=[None]+doc['pages']
 def locate(first,last,prefix):
  marks=[]
  for i in range(first,last):
   for _,x,y,r,b,t in json.loads((T/(key+'_full-'+str(i)+'.json')).read_text()):
    if not 135<=x<=175:continue
    m=re.match(prefix+r'([0-9itIlsgé]{1,2})[., ]',t)
    if m:marks.append((i,y,int(m[1].translate(str.maketrans('itIlsgé','1111596')))))
  # Align the repeated 20 MCQ and 10 numerical labels, allowing missed OCR markers.
  cost={(0,0):(0,[])}
  for i in range(91):
   for j in range(len(marks)+1):
    if i==j==0:continue
    opts=[]
    for a,b,w in [(1,0,2),(0,1,3),(1,1,0 if i and j and expected[i-1]==marks[j-1][2] else 3)]:
     if i<a or j<b:continue
     score,path=cost[i-a,j-b];opts.append((score+w,path+([(i-1,j-1)] if w==0 else [])))
    cost[i,j]=min(opts,key=lambda x:x[0])
  d={i:marks[j][:2] for i,j in cost[90,len(marks)][1]}
  d[90]=(last,0)
  return d
 q=locate(2,end,'Q');s=locate(end+2,len(pages),'Sol')
 def crop(a,b,name):
  parts=[]
  for i in range(a[0],min(b[0]+1,len(pages))):
   top=a[1]-6 if i==a[0] else 130;bottom=b[1]-6 if i==b[0] else 1660
   if bottom-top<18:continue
   im=Image.open('.'+pages[i]);parts.append(im.crop((125,top,1140,min(bottom,im.height))))
  if not parts:return []
  im=Image.new('RGB',(1015,sum(x.height for x in parts)),'white');y=0
  for x in parts:im.paste(x,(0,y));y+=x.height
  path=out/(name+'.webp');im.save(path,quality=86,method=0)
  return ['/'+path.as_posix()]
 for h,sub in enumerate(['physics','chemistry','math']):
  z=keys[base+h+1].split();answers=list(''.join(z[:5]))+z[5:];assert len(answers)==30
  qs=[]
  for j,v in enumerate(answers):
   i=h*30+j
   if i not in q or i+1 not in q or i not in s or v=='?':continue
   stop=min(t for t in s if t>i)
   if stop-i>3:continue
   name=sub+str(j+1)
   imgs=crop(q[i],q[i+1],name);steps=crop(s[i],s[stop],name+'sol')
   if imgs and steps:qs.append(dict(id=out.name+'-'+name,subject=sub,year=2021,paperTitle=next(r['title'] for r in json.loads((A/'scanIndex.json').read_text())['2021'] if r['key']==key),number=j+1,answer=v,type='single' if j<20 else 'numeric',publisher=True,images=imgs,steps=steps))
  if qs:(A/(out.name+'_'+sub+'.json')).write_text(json.dumps(dict(questions=qs)))
  print(k,sub,len(qs))
