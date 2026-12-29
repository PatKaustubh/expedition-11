import os,json,re,collections
from pathlib import Path
A=Path('pyq-archive');T=Path(os.environ['TEMP'])/'jeebuild'
read=lambda p:json.loads(p.read_text())
index=read(A/'convertedIndex.json')
for row in read(A/'scanIndex.json')['2022']:
 k=row['key'];dest='c'+k[4:];june='_06' in k
 width=610 if june else 630
 for sub in row['subjects']:
  pages=read(A/(k+'_'+sub+'.json'))['pages'];lots=[]
  for i,page in enumerate(pages):
   for c,x,y,r,b,t in read(T/(('j' if june else '')+k+'_'+Path(page).stem+'.json')):
    if y<120 or y>(1510 if june else 1690):continue
    lots.append((2*i+int(c>0),y,x,t))
  lots.sort();keys=[i for i,z in enumerate(lots) if re.search(r'NTA|[fF]icial A[nm]s',z[-1]) and not 'SECTION' in z[-1]]
  path=A/(dest+'_'+sub+'.json')
  bank={q['number']:q for q in read(path)['questions']} if path.exists() else {}
  def clips(a,b):
   parts=[]
   for i in range(a[0],min(len(pages)*2,b[0]+1)):
    y=a[1]-6 if i==a[0] else 128
    bottom=b[1]-6 if i==b[0] else (1510 if june else 1690)
    if bottom-y>20:parts.append([pages[i//2],width*(i%2),y,width,bottom-y])
   return parts
  marks=[]
  for j,pos in enumerate(keys):
   a=keys[j-1]+1 if j else 0
   c,y,x,t=lots[pos]
   opts=[]
   for z in lots[a:pos]:
    col,top,left,text=z
    if left>(188 if not col%2 else 60) or left<4:continue
    if col==c and y-top<44:continue
    if re.match(r"^[‘'“]?(?:S[oae]l|Ans|[Oo]ff|JEE|SECT)",text,re.I):continue
    m=re.match(r"^[‘'“]?(\d{1,2})(?:[.,]|\s)",text)
    n=int(m[1]) if m else 0
    if n>30:continue
    if len(text)>8 and (n or len(keys)==30):opts.append((z,n))
   likely=[o for o in opts if o[1] and (len(keys)!=30 or o[1] in (j+1,j-19))]
   if len(likely)==1:marks.append(likely[0]);continue
   opts=[o for o in opts if len(o[0][-1])>17 and not o[1] and re.match(r"^.{1,4}\s+[A-Z]",o[0][-1])]
   marks.append(opts[0] if len(opts)==1 else None)
  before=len(bank)
  for j,pos in enumerate(keys):
   if not marks[j]:continue
   start,n=marks[j];mid=lots[pos];t=mid[-1]
   if j+1<len(keys):
    if not marks[j+1]:continue
    end=marks[j+1][0]
   else:end=(len(pages)*2,0)
   if mid[0]-start[0]>1 or end[0]-mid[0]>3:continue
   m=re.search(r'NTA\s*\(([A-D]|-?\d+)\s*[)}]?$',t)
   if not m:continue
   v=m[1]
   if len(keys)==30:n=j+1
   elif not n:continue
   elif n<=10 and not v.isalpha():n+=20
   if n in bank or (n<=20)!=v.isalpha():continue
   if len(keys)!=30 and j+1<len(keys) and marks[j+1][1] not in (n+1,n-19):continue
   other=[m[1] for z in lots[pos+1:pos+4] if (m:=re.match(r"^Ans[.,]?\s*\(([A-D]|-?\d+)[)}]",z[-1]))]
   if other and other[0]!=v:continue
   if not v.isalpha() and not other:continue
   imgs=clips(start,mid);steps=clips(mid,end)
   if not imgs or not steps:continue
   bank[n]=dict(id=dest+'-'+sub+str(n),number=n,subject=sub,paperTitle=row['title'],year=2022,answer=v,type='single' if n<=20 else 'numeric',images=[p[0] for p in imgs],steps=[p[0] for p in steps],regions=imgs,stepRegions=steps,publisher=True)
  if len(bank)>before:
   path.write_text(json.dumps(dict(questions=[bank[n] for n in sorted(bank)]),separators=(',',':')))
   index[row['title']]['subjects'][sub]=len(bank)
for path in A.glob('c2023_pdf*.json'):
 qs=read(path)['questions'];index[qs[0]['paperTitle']]['subjects'][qs[0]['subject']]=len(qs)
(A/'convertedIndex.json').write_text(json.dumps(index,separators=(',',':')))
print(sum(sum(r['subjects'].values()) for r in index.values()))
