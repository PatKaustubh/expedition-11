"""Extract one representative official NTA Main paper per year as visual study records.
Requires PyMuPDF. Run after build-main-paper-catalog.py. Questions are self-study
until an independently verified answer key is supplied.
"""
import json, re, pathlib, sys, tempfile, urllib.request
import pymupdf as fitz
from PIL import Image, ImageDraw, ImageFont
import io
ROOT=pathlib.Path(__file__).resolve().parents[1]
CACHE=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else pathlib.Path(tempfile.gettempdir())/'expedition-official-papers'
CACHE.mkdir(parents=True,exist_ok=True)
subjects={'Mathematics':'math','Physics':'physics','Chemistry':'chemistry'}
KEY_URLS={
 2402:'https://nta.ac.in/Download/Notice/Notice_20240424132602.pdf',
 2501:'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2025/02/2025021039.pdf',
 2023:'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2023/04/2023042948.pdf',
 2024:'https://nta.ac.in/download/notice/notice_20240212120843.pdf',
 2025:'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2025/04/2025041892.pdf',
 2026:'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/04/20260420409057044.pdf'
}
def load_keys(year):
    file=CACHE/f'key-{year}.pdf'
    if not file.exists(): urllib.request.urlretrieve(KEY_URLS[year],file)
    keys={}
    with fitz.open(file) as doc:
        for page in doc:
            for line in page.get_text(sort=True).splitlines():
                for qid,value in re.findall(r'\b(\d{7,13})\s+(\d+(?:\.\d+)?|DROP)\b',line):
                    keys[qid]=value
    return keys

import hashlib
for year in (2026,2023,2024,2025):
 for paper in json.loads((ROOT/'pyq-archive'/f'mainPapers_{year}.json').read_text())['papers']:
  shift=hashlib.sha256(paper['url'].encode()).hexdigest()
  file=CACHE/'catalog-check'/(shift+'.pdf')
  try:
    if year==2023 and "Jan" in paper["title"]: continue
    keys=load_keys(year)
    if year==2024 and 'Apr' in paper['title']: keys=load_keys(2402)
    if year==2025 and 'Jan' in paper['title']: keys=load_keys(2501)
    doc=fitz.open(file); entries=[]; headings=[]; option_ids=[]
    for i,p in enumerate(doc):
        for b in p.get_text('blocks'):
            if len(b)<5 or not isinstance(b[4],str): continue
            m=re.search(r'Question Number\s*:\s*(\d+)\s+Question Id\s*:\s*(\d+)\s+Question Type\s*:\s*(\w+)',b[4])
            if m: entries.append((i,b[1],b[3],int(m[1]),m[2],m[3]))
            opt=re.match(r'\s*(\d{7,13})\.',b[4])
            if opt: option_ids.append((i,b[1],opt[1]))
        for b in p.get_text('dict')['blocks']:
            for line in b.get('lines',[]):
                t=''.join(s['text'] for s in line['spans'])
                m=re.search(r'\b(Mathematics|Physics|Chemistry)\s+Section\s+[AB]',t,re.I)
                if m: headings.append((i,line['bbox'][1],subjects[m[1].title()]))
    entries.sort(); headings.sort(); seen=set(); groups={s:[] for s in subjects.values()}
    for n,(page,y,bottom,num,qid,kind) in enumerate(entries):
        if qid in seen: continue
        seen.add(qid)
        preceding=[h for h in headings if h[:2]<(page,y)]
        if not preceding: raise ValueError(f'No subject for {year} Q{num}')
        subject=preceding[-1][2]
        stop=entries[n+1][:2] if n+1<len(entries) else (len(doc),0)
        folder=ROOT/'pyq-images'/'shifts'/shift[:12]/subject
        folder.mkdir(parents=True,exist_ok=True); images=[]
        parts=[]
        for pi in range(page,min(stop[0]+1,len(doc))):
            p=doc[pi]; top=y if pi==page else 0
            end=stop[1] if pi==stop[0] else p.rect.height
            for info in p.get_image_info():
                rect=fitz.Rect(info['bbox'])
                if rect.y0<top or rect.y1>end: continue
                # NTA renders the prompt near the left margin and options indented.
                # Exclude page headers and reproduce only the actual question images.
                if rect.x0>120 or rect.width<4: continue
                pix=p.get_pixmap(matrix=fitz.Matrix(1.7,1.7),clip=rect,alpha=False)
                parts.append((rect.x0,Image.open(io.BytesIO(pix.tobytes('png'))).convert('RGB')))
        if parts:
            prompt_x=parts[0][0]
            width=max(520,max(im.width for _,im in parts)+70)
            height=sum(im.height+22 for _,im in parts)+24
            canvas=Image.new('RGB',(width,height),'white'); draw=ImageDraw.Draw(canvas)
            cursor=12; option=0
            for x,im in parts:
                is_option=x>prompt_x+20
                if is_option:
                    if option<4: draw.text((12,cursor+3),chr(65+option)+'.',fill='#17243b')
                    option+=1
                canvas.paste(im,(52 if is_option else 12,cursor))
                cursor+=im.height+22
            path=folder/f'q{num}-1.jpg'
            canvas.crop((0,0,width,cursor+8)).save(path,quality=88)
            images.append('/'+path.relative_to(ROOT).as_posix())
        if not images: raise ValueError(f'Empty {year} Q{num}')
        opts=[v for pi,oy,v in sorted(option_ids) if (page,y)<(pi,oy)<stop]
        key=keys.get(qid,''); answer=''; answer_type='numeric' if kind=='SA' else 'single'
        if kind=='SA' and re.fullmatch(r'-?\d+(?:\.\d+)?',key) and len(key)<7:
            answer=key
        elif kind=='MCQ' and len(opts)==4 and key in opts:
            answer='ABCD'[opts.index(key)]
        groups[subject].append(dict(id=f'main-{year}-{qid}',subject=subject,year=year,number=num,
            type=answer_type,answer=answer,images=images,source=paper['url'],paperTitle=paper['title'],
            keySource=KEY_URLS[2402 if year==2024 and 'Apr' in paper['title'] else 2501 if year==2025 and 'Jan' in paper['title'] else year] if answer else ''))
    expected=25 if year>=2025 else 30
    if any(len(qs)!=expected or sum(bool(q['answer']) for q in qs)<expected-3 for qs in groups.values()): raise ValueError([(len(qs),sum(bool(q['answer']) for q in qs)) for qs in groups.values()])
    for subject,qs in groups.items():
        if len(qs)!=expected: raise ValueError(f'Unexpected {year} {subject} count: {len(qs)}')
        (ROOT/'pyq-archive'/f'shift_{shift[:12]}_{subject}.json').write_text(
            json.dumps({'exam':'JEE Main','year':year,'questions':qs},separators=(',',':')),encoding='utf8')
    print('OK',paper['title'])
    doc.close()
  except Exception as e: print('SKIP',paper['title'],str(e)[:90])
