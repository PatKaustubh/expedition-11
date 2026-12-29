import json,re,os
from pathlib import Path
from PIL import Image
A=Path('pyq-archive')
T=Path(os.environ['TEMP'])/'jeebuild'
for row in json.loads((A/'scanIndex.json').read_text())['2022']:
 key=row['key'];dest='c'+key[4:]
 june='_06' in key
 width=610 if june else 630
 for sub in row['subjects']:
  pages=json.loads((A/(key+'_'+sub+'.json')).read_text())['pages']
  images=[];starts=[];keys=[];solutions=[]
  for path in pages:
   im=Image.open('.'+path);im.load()
   lines=json.loads((T/(('j' if june else '')+key+'_'+Path(path).stem+'.json')).read_text())
   for offset in (0,width):
    i=len(images);images.append(im.crop((offset,0,offset+width,im.height)))
    for c,x,y,r,b,t in lines:
     if c!=offset or y<80:continue
     m=re.match(r"^[‘“'\"]?(\d{1,2})[.,]\s*",t)
     if m and x<((58 if c else 183) if june else (55 if c else 115)) and 0<int(m[1])<=30:starts.append((i,y,int(m[1])))
     a=re.search(r'(?:Off?icial A[nm]s[.,] by NTA|^Ans[.,])\s*\(([A-D]|-?\d+)\)\s*$',t)
     if a:keys.append((i,y,a[1],'NTA' in t))
     if re.match(r'^[‘“]?Sol[.,]',t):solutions.append((i,y))
  def crop(a,b,name):
   result=[]
   for i in range(a[0],min(len(images),b[0]+1)):
    im=images[i];y=a[1]-6 if i==a[0] else (126 if june else 103);end=b[1]-6 if i==b[0] else im.height-(125 if june else 72)
    if end-y<24:continue
    path=Path('pyq-images/converted')/dest/(sub+name+'-'+str(i-a[0])+'.webp')
    path.parent.mkdir(parents=True,exist_ok=True)
    im.crop((0,y,width,end)).save(path,quality=88,method=1)
    result.append('/'+path.as_posix())
   return result
  qs={}
  starts.sort();keys.sort()
  for j,(i,y,n) in enumerate(starts):
   a=i,y;b=starts[j+1][:2] if j+1<len(starts) else (len(images),0)
   ans=[k for k in keys if a<k[:2]<b]
   if not ans or not ans[0][3] or len(set(k[2] for k in ans))!=1 or sum(k[3] for k in ans)!=1:continue
   mid=ans[0][:2];v=ans[0][2]
   if mid[0]-i>1 or b[0]-mid[0]>3 or any(a<s<mid for s in solutions):continue
   if v.isdigit() or v.startswith('-'):
    if n<=10:n+=20
    if n<=20 or len(ans)<2:continue
   elif n>20:continue
   if n in qs:continue
   imgs=crop(a,mid,str(n));steps=crop(mid,b,str(n)+'sol')
   if imgs and steps:qs[n]=dict(id=dest+'-'+sub+str(n),number=n,year=2022,subject=sub,paperTitle=row['title'],images=imgs,steps=steps,answer=v,type='single' if n<=20 else 'numeric',publisher=True)
  if qs:(A/(dest+'_'+sub+'.json')).write_text(json.dumps(dict(questions=list(qs.values())),separators=(',',':')))
  print(key,sub,len(qs),flush=True)
