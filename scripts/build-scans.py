import pathlib,json,re,datetime,pymupdf as f,io
from PIL import Image
P=pathlib.Path
root=P('../jee pyq')
idx={'2021':[],'2022':[]}
def save(k,obj):
 (P('pyq-archive')/(k+'.json')).write_text(json.dumps(obj,separators=(',',':')))
def record(year,month,day,shift,subject,doc,start,end):
 key=f'scan{year}_{month:02}{day:02}_{shift}'
 title=f'JEE Main {day} {datetime.date(year,month,day):%b} {year} Shift {shift}'
 row=next((r for r in idx[str(year)] if r['key']==key),None)
 if not row:
  row=dict(key=key,title=title,subjects=[]);idx[str(year)].append(row)
 row['subjects'].append(subject)
 folder=P('pyq-images')/'scans'/key;folder.mkdir(parents=True,exist_ok=True)
 pages=[]
 for i in range(start,end):
  p=doc[i];scale=1260/p.rect.width
  pix=p.get_pixmap(matrix=f.Matrix(scale,scale),colorspace=f.csGRAY)
  path=folder/f'{subject}-{i-start+1}.webp'
  Image.frombytes('L',(pix.width,pix.height),pix.samples).save(path,quality=81,method=2)
  pages.append('/'+path.as_posix())
 save(key+'_'+subject,dict(subject=subject,pages=pages,title=title))
for path in sorted(root.glob('2021/*.pdf')):
 if 'Copy' in path.name:continue
 day,mon,slot=re.search(r'(\d+) (\w+) 2021 (Morning|Evening)',path.name).groups()
 d=f.open(path);starts=[(p.number,re.search('CHEMISTRY|PHYSICS|MATHEMATICS',p.get_text())) for p in d]
 cuts=[(n,m[0].lower().replace('mathematics','math')) for n,m in starts if m]
 if len(cuts)!=3:cuts=[(0,'full')]
 for j,(a,s) in enumerate(cuts):record(2021,datetime.datetime.strptime(mon,'%B').month,int(day),1 if slot=='Morning' else 2,s,d,a,cuts[j+1][0] if j+1<len(cuts) else len(d))
 d.close();print(path.name[:48],flush=True)
for path in sorted(root.glob('2022*/*.pdf')):
 d=f.open(path);cuts=[p.number for p in d if 'Held On' in p.get_text()]+[len(d)]
 assert len(cuts)==21
 for j,a in enumerate(cuts[:-1]):
  record(2022,7 if j<10 else 6,29-j%10//2,2-j%2,path.parent.name.split()[1].rstrip('s') if 'maths' in path.parent.name else path.parent.name.split()[1],d,a,cuts[j+1])
 d.close()
save('scanIndex',idx)
