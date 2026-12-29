from pathlib import Path
import json,os,pymupdf as f,re
from PIL import Image
A=Path('pyq-archive');T=Path(os.environ['TEMP'])/'jeebuild'
keys=[[31,40,8,84,7,1,34,19,2,2929,12,10,242,3,2,3,120,6,750,25,747,54,5,154,0,7,None,3,2,43],[80,100,576,1633,4,18,7,42,10,479,20,5,5,12,440,2,6,25,25,16,None,1107,266,3,14,2,4,45,2,3]]
idx=json.loads((A/'convertedIndex.json').read_text())
for j in [0,1]:
 d=f.open(T/f'2022_{j}_full.pdf')
 ls=[(i,w[1],int(w[4][:-1]))for i,p in enumerate(d)for w in p.get_text('words')if round(w[0])in(44,45)and re.fullmatch(r'\d+\.',w[4])]+[(len(d),0,91)]
 assert [n for _,_,n in ls]==list(range(1,92))
 for (i,y,n),(ii,yy,_)in zip(ls,ls[1:]):
  if (n-1)%30<20:continue
  v=keys[j][(n-1)//30*10+(n-1)%30-20]
  if v is None:continue
  s=['math','physics','chemistry'][(n-1)//30];num=(n-1)%30+1
  path=A/f'c2022_pdf{j}_{s}.json';bank=json.loads(path.read_text())['questions']
  if any(q['number']==num for q in bank):continue
  sol=[(l,w[1]) for l in range(i,min(ii+1,len(d))) for w in d[l].get_text('words') if w[4]=='Solution:' and (i,y)<(l,w[1])<(ii,yy)]
  assert len(sol)==1,(n,sol)
  l,end=sol[0]
  parts=[]
  for z in range(i,l+1):
   top=y-4 if z==i else 0;bottom=end-4 if z==l else d[z].rect.height-40
   if bottom-top<14:continue
   pix=d[z].get_pixmap(matrix=f.Matrix(2,2),clip=f.Rect(28,top,595,bottom))
   parts.append(Image.frombytes('RGB',(pix.width,pix.height),pix.samples))
  im=Image.new('RGB',(max(x.width for x in parts),sum(x.height for x in parts)),'white');offset=0
  for x in parts:im.paste(x,(0,offset));offset+=x.height
  pic=Path(f'pyq-images/converted/c2022_pdf{j}/{s}{num}.webp');im.save(pic,quality=90)
  a=bank[0];bank.append(dict(id=f'c2022_pdf{j}-{s}{num}',number=num,subject=s,paperTitle=a['paperTitle'],year=2022,answer=str(v),type='numeric',images=['/'+pic.as_posix()],source=a['source'],worked=a['source']+'#page='+str(l+1),publisher=True))
  idx[a['paperTitle']]['subjects'][s]=len(bank)
  path.write_text(json.dumps(dict(questions=bank),separators=(',',':')))
(A/'convertedIndex.json').write_text(json.dumps(idx,separators=(',',':')))
