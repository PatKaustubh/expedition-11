from pathlib import Path
import os,json,re,glob,pymupdf as fitz,concurrent.futures,datetime
from PIL import Image
T=Path(os.environ['TEMP'])/'jeebuild'; A=Path('pyq-archive')
read=lambda n:json.loads((A/(n+'.json')).read_text())
def save(n,d):(A/(n+'.json')).write_text(json.dumps(d,separators=(',',':')))
def parse(job):
 file,key,title,url,sub=job
 year=int(key[1:5]);doc=fitz.open(file)
 single='February' in file or year==2022 or '2025_10_' in file
 split=300 if year==2023 or (year==2025 and not '2025_9_' in file) else 297
 markers=[];answers=[];sections=[];regions=[]
 for pi,p in enumerate(doc):
  words=p.get_text('words')
  for w in words:
   if w[4] in ('PHYSICS','MATHEMATICS','CHEMISTRY'):sections.append((pi,w[4].lower().replace('mathematics','math')))
  for col in range(1 if single else 2):
   left=0 if not col else split;right=p.rect.width if col or single else split
   rid=len(regions);regions.append((pi,left,right))
   pool=[w for w in words if left<=w[0]<right]
   for x,y,x1,y1,t,*_ in pool:
    if y>p.rect.height-32:continue
    if re.fullmatch(r'[1-9]\d?\.',t) and (round(x) in (57,35,36,45,49,60,44,56,305,311,320,46,50,59,304)):
     markers.append((rid,y,int(t[:-1])))
    if t in ('Official','Ans.','Answer','Correct','Sol.','Solution:') and x-left<105:
     line=' '.join(w[4] for w in sorted(pool) if w[0]>=x-1 and abs(w[1]-y)<4)
     if t=='Correct' and 'Answer' not in line:continue
     if t=='Answer' and not re.match(r'Answer\s*\(',line):continue
     if t=='Ans.' and any(a[0]==rid and abs(y-a[1])<3 and a[2].startswith('Official') for a in answers[-3:]):continue
     answers.append((rid,y,line))
 markers.sort();answers.sort()
 out={};count=25 if year==2025 else 30
 def crop(a,b,tag):
  paths=[]
  for j in range(a[0],b[0]+1):
   if j>=len(regions):break
   pi,l,r=regions[j];p=doc[pi];top=a[1]-3 if j==a[0] else 46;end=b[1]-3 if j==b[0] else p.rect.height-36
   if end-top<12:continue
   clip=fitz.Rect(l+2,top,r-2,end)
   pix=p.get_pixmap(matrix=fitz.Matrix(2.15,2.15),clip=clip,alpha=False)
   dst=Path('pyq-images/converted')/key/(tag+'-'+str(j-a[0])+'.webp');dst.parent.mkdir(exist_ok=True,parents=True)
   Image.frombytes('RGB',(pix.width,pix.height),pix.samples).save(dst,quality=86,method=1)
   paths.append('/'+dst.as_posix())
  return paths
 for j,(rid,y,num) in enumerate(markers):
  start=(rid,y);stop=markers[j+1][:2] if j+1<len(markers) else (len(regions),0)
  hits=[a for a in answers if start<a[:2]<stop]
  if hits and year==2021 and re.fullmatch(r"Sol\.\s+\(?\d+\)?",hits[0][2]):hits[0]=(*hits[0][:2],hits[0][2].replace("Sol.","Ans."))
  if not hits or hits[0][2].startswith('Sol') or hits[0][0]-rid>2:continue
  ar,ay,line=hits[0]
  if year==2021:
   ss=[s for ip,s in sections if ip<=regions[rid][0]]
   if not ss:continue
   subject=ss[-1]
   prior=[m for m in markers[:j] if regions[m[0]][0]>=max(ip for ip,s in sections if ip<=regions[rid][0])]
   n=num+(20 if any(m[2]==20 for m in prior) and num<=10 else 0)
  elif year==2025 and '2025_9_' not in file and '2025_10_' not in file:
   ss=[s for ip,s in sections if ip<=regions[rid][0]]
   if not ss:continue
   subject=ss[-1];n=(num-1)%count+1
  else:
   order=['physics','chemistry','math'] if year==2023 else ['math','physics','chemistry']
   if num>count*3:continue
   subject=sub if sub!='full' else order[(num-1)//count];n=(num-1)%count+1
  if n>count:continue
  m=re.match(r'(?:Official\s+Ans\.?\s+by\s+NTA|Ans\.|Answer|Correct Answer:)\s*\(?\s*([A-D]|-?\d+(?:\.\d+)?)\s*(?:\)|$)',line)
  if not m or re.search(r'\bor\b|bonus|drop',line,re.I) and not line.startswith('Correct Answer'):continue
  val=m[1]
  if '2025_10_' in file and n>20 and '(' in line:
   match=re.fullmatch(r'Correct Answer: \([1-4]\) (\d+)',line)
   if not match:continue
   val=match[1]
  if n<=20:
   if val in '1234' and len(val)==1:val='ABCD'[int(val)-1]
   if val not in ['A','B','C','D']:continue
  elif val.isalpha():continue
  code=subject+str(n)
  if code in out:continue
  existing=A/(key+'_'+subject+'.json')
  if os.environ.get('ONLY_MISSING') and existing.exists():
   if any(q['number']==n for q in json.loads(existing.read_text())['questions']):continue
  imgs=crop(start,(ar,ay),code)
  if not imgs:continue
  q=dict(id=key+'-'+code,subject=subject,number=n,year=year,paperTitle=title,answer=val,type='single' if n<=20 else 'numeric',images=imgs,source=url or '',publisher=True)
  if url:q['worked']=url+'#page='+str(regions[ar][0]+1)
  if stop[0]-ar<4 and not (url and os.environ.get('ONLY_MISSING')):q['steps']=crop((ar,ay),stop,code+'sol')
  if q.get("steps") or url:out[code]=q
 for s in set(q['subject'] for q in out.values()):
  qs=[q for q in out.values() if q['subject']==s]
  if os.environ.get('ONLY_MISSING') and (A/(key+'_'+s+'.json')).exists():qs.extend(read(key+'_'+s)['questions'])
  save(key+'_'+s,dict(questions=sorted(qs,key=lambda q:q['number'])))
 print(key,sub,len(out),flush=True)
if __name__=='__main__':
 jobs=[]
 for path in Path('../jee pyq/2021').glob('*.pdf'):
  if 'Copy' in path.name or 'July' in path.name:continue
  day,mon,slot=re.search(r'(\d+) (\w+) 2021 (Morning|Evening)',path.name).groups()
  k='scan2021_'+datetime.datetime.strptime(mon,'%B').strftime('%m')+day+'_'+('1' if slot=='Morning' else '2')
  title=next(r['title'] for r in read('scanIndex')['2021'] if r['key']==k)
  jobs.append((str(path),'c'+k[4:],title,'','full'))
 for year,rows in read('paperExtras').items():
  if year=='2026':continue
  for i,row in enumerate(rows):
   for s,u in row['files'].items():
    path=T/f'{year}_{i}_{s}.pdf'
    if path.exists():jobs.append((str(path),f'c{year}_pdf{i}',row['title'],u,s))
 with concurrent.futures.ProcessPoolExecutor(4) as ex:list(ex.map(parse,jobs))
