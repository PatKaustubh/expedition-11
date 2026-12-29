from pathlib import Path
import os,re,json,requests,pymupdf as fitz,collections
from PIL import Image
T=Path(os.environ['TEMP'])/'jeebuild'
A=Path('pyq-archive')
rows=json.loads((A/'paperExtras.json').read_text())['2026']
urls=list(dict.fromkeys(x for x in re.findall('https[^ "<>]+?\\.pdf',requests.get('https://www.esaral.com/jee/jee-main-2026-question-paper/',timeout=15).text) if 'jan' in x.lower() and 'solution' in x.lower() and not re.search('math|chemistry|physics',x,re.I)))
files=json.loads((T/'janlinks.json').read_text())
assert len(urls)==10,len(urls)
for idx,row in enumerate(rows):
 dest=Path('pyq-images/converted')/('c2026_pdf'+str(idx));dest.mkdir(exist_ok=True)
 bank=collections.defaultdict(list)
 for sub in (['math','physics','chemistry'] if not idx else ['full']):
  name=f'jan{idx}' if idx else '21_1_'+sub
  url=urls[idx] if idx else files[name]
  d=fitz.open(T/(name+'.pdf'))
  marks=[];ans=[];regions=[]
  for p in d:
   for side in [0,1]:
    words=[w for w in p.get_text('words') if (w[0]>=300)==side]
    j=len(regions);regions.append((p,301 if side else 16,582 if side else 301))
    for x,y,r,b,t,*_ in words:
     if round(x) in (31,32,309,310,311,312,318,322) and re.fullmatch(r'\d+\.',t):marks.append((j,y,int(t[:-1])))
     if t=='Correct':
      line=' '.join(w[4] for w in sorted(words) if w[0]>=x-1 and abs(w[1]-y)<3)
      if line.startswith(('Correct Answer:','Correct Option:')):ans.append((j,y,line))
  marks.sort();ans.sort()
  assert len(marks)==len(ans)==(75 if idx else 25),(name,len(marks),len(ans))
  def crop(a,b,label):
   parts=[]
   for j in range(a[0],min(b[0]+1,len(regions))):
    p,l,r=regions[j];top=a[1]-4 if a[0]==j else 42;end=b[1]-4 if b[0]==j else 815
    if end-top<10:continue
    pix=p.get_pixmap(matrix=fitz.Matrix(2.35,2.35),clip=fitz.Rect(l,top,r,end))
    parts.append(Image.frombytes('RGB',(pix.width,pix.height),pix.samples))
   im=Image.new('RGB',(max(x.width for x in parts),sum(x.height for x in parts)),'white');y=0
   for x in parts:im.paste(x,(0,y));y+=x.height
   path=dest/(label+'.webp');im.save(path,quality=87,method=0)
   return ['/'+path.as_posix()]
  for i,m in enumerate(marks):
   b=marks[i+1][:2] if i+1<len(marks) else (len(regions),0)
   a=ans[i];assert m[:2]<a[:2]<b,(name,i,m,a,b)
   s=['math','physics','chemistry'][i//25] if idx else sub
   if idx==9 and i==74:continue # duplicate Q75 belongs to a different subject
   n=(m[2]-1)%25+1 if idx else i+1
   code=s+str(n)
   v=a[2].split(':',1)[1].strip()
   if not re.fullmatch('[A-D]' if n<=20 else r'-?\d+(?:\.\d+)?',v):
    print('skip',name,code,v[:20]);continue
   bank[s].append(dict(id=dest.name+'-'+code,subject=s,year=2026,paperTitle=row['title'],number=n,answer=v,type='single' if n<=20 else 'numeric',publisher=True,source=url,images=crop(m[:2],a[:2],code),steps=crop(a[:2],b,code+'sol')))
 for s,qs in bank.items():(A/(dest.name+'_'+s+'.json')).write_text(json.dumps(dict(questions=qs),separators=(',',':')))
 print(idx,sum(map(len,bank.values())),flush=True)
