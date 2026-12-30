from pathlib import Path
import io,json,re,requests,os,pymupdf as fitz
from PIL import Image, ImageDraw, ImageFont
A=Path('pyq-archive')
T=Path(os.environ['TEMP'])/'jeebuild'
def pdf(url,filename):
 p=T/filename
 if not p.exists():
  r=requests.get(url,timeout=45);r.raise_for_status();p.write_bytes(r.content)
 return fitz.open(p)
urls=['https://nta.ac.in/Download/Notice/Notice_20210806221131.pdf','https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2022/08/2022080776.pdf']
index=json.loads((A/'convertedIndex.json').read_text())
for year,rows in json.loads((A/'ntaSupplements.json').read_text()).items():
 old=year=='2021';ku=urls[int(not old)]
 kd=pdf(ku,'key'+year[-1]+'.pdf')
 for j,row in enumerate(rows):
  page=[9,7,8][j] if old else 10
  ks=dict(re.findall(r'(676033\d{4}|1547715456\d+)\n([^\n]+)',kd[page].get_text()))
  url=row['files']['full'];doc=pdf(url,url.split('/')[-1])
  txt='\n'.join(p.get_text() for p in doc)
  ids=re.findall(r'Question Id : (\d+)' if old else r'Question ID:\s*(\d+)',txt)
  opts=iter(re.findall(r'(\d{10})\. ',txt))
  imgs=[Image.open(io.BytesIO(b['image'])).convert('RGB') for p in doc for b in p.get_text('dict')['blocks'] if b['type']]
  assert len(set(ids))==len(ids)==90 and len(imgs)==330
  name='c'+year+'_nta'+str(j)
  out=Path('pyq-images/converted')/name
  bank={};it=iter(imgs)
  for i,qid in enumerate(ids):
   s=['physics','chemistry','math'][i//30];n=i%30+1
   a=ks[qid].strip()
   pieces=[next(it)]
   if n<=20:
    choices=[next(opts) for _ in range(4)] if old else list('1234')
    a='|'.join('ABCD'[choices.index(v)] for v in a.split(' or '))
    pieces.extend(next(it) for _ in range(4))
   else:assert re.fullmatch(r'-?\d+(\.\d+)?',a),a
   panel=Image.new('RGB',(max(705,max(p.width for p in pieces)+68),sum(p.height+25 for p in pieces)+20),'white')
   draw=ImageDraw.Draw(panel);y=12
   for k,p in enumerate(pieces):
    if k:draw.text((10,y),'ABCD'[k-1]+'.',font=ImageFont.truetype('arial.ttf',20),fill='black')
    panel.paste(p,(50 if k else 10,y));y+=p.height+25
   out.mkdir(exist_ok=True)
   path=out/(s+str(n)+'.jpg');panel.save(path,quality=95)
   bank.setdefault(s,[]).append(dict(id=name+'-'+s+str(n),number=n,subject=s,paperTitle=row['title'],year=int(year),answer=a,type='single' if n<=20 else 'numeric',images=['/'+path.as_posix()],source=url,keySource=ku+'#page='+str(page+1),ntaId=qid))
  for s,qs in bank.items():
   dest=A/(name+'_'+s+'.json')
   if dest.exists():
    previous={q['ntaId']:q for q in json.loads(dest.read_text(encoding='utf8'))['questions']}
    for q in qs:
     saved=previous[q['ntaId']]
     if saved['answer']!=q['answer']:raise ValueError('Recheck solution for '+q['id'])
     for field in ('solutionSteps','gradingReview','solutionReference','solutionNumber'):
      if field in saved:q[field]=saved[field]
   dest.write_text(json.dumps(dict(questions=qs),ensure_ascii=False,separators=(',',':')),encoding='utf8')
  index[row['title']]=dict(key=name,subjects={s:30 for s in bank},nta=True)
  print(name,len(ids))
(A/'convertedIndex.json').write_text(json.dumps(index,separators=(',',':')))
