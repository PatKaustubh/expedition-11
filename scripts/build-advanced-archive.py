"""Build visual JEE Advanced archives from official English PDFs.
Requires PyMuPDF. Usage: python scripts/build-advanced-archive.py [download-directory]
Images are served by the site. Metadata is imported into Firestore separately.
"""
import json, re, sys, pathlib, urllib.request, tempfile
import pymupdf as fitz
ROOT = pathlib.Path(__file__).resolve().parents[1]
CACHE = pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else pathlib.Path(tempfile.gettempdir()) / 'expedition-official-papers'
CACHE.mkdir(parents=True, exist_ok=True)
SUBJECTS = ['math','physics','chemistry']
OUT = ROOT / 'pyq-archive'
OUT.mkdir(exist_ok=True)
def pos(page, word):
    return (page, float(word[1]))
def clean_key(raw):
    raw = raw.strip().replace('−','-').replace('–','-')
    if re.fullmatch(r'[A-D]+(?:\s+or\s+[A-D]+)+',raw,re.I):
        alternatives = re.split(r'\s+or\s+',raw.upper())
        return ('multiple' if any(len(a)>1 for a in alternatives) else 'single',
                '|'.join(','.join(a) for a in alternatives))
    if re.fullmatch(r'[A-D]{2,4}',raw,re.I):
        return 'multiple', ','.join(raw.upper())
    if re.fullmatch(r'[A-D](?:\s*,\s*[A-D])*',raw,re.I):
        return ('multiple' if ',' in raw else 'single', ','.join(re.findall('[A-D]',raw.upper())))
    if re.fullmatch(r'[A-D](?:\s+or\s+[A-D])+',raw,re.I):
        return ('single', '|'.join(re.findall('[A-D]',raw.upper())))
    return ('numeric', raw) if re.search(r'\d',raw) else ('unknown', '')
def build(year, paper):
    url = f'https://jeeadv.ac.in/past_qps/{year}_{paper}_English.pdf'
    file = CACHE / f'{year}-p{paper}.pdf'
    if not file.exists():
        urllib.request.urlretrieve(url, file)
    doc = fitz.open(file)
    anchors, cuts, answers = [], [], []
    for i,p in enumerate(doc):
        words=p.get_text('words')
        for w in words:
            m=re.fullmatch(r'Q\.(\d+)',w[4])
            if m and w[0]<150: anchors.append((i,w[1],int(m[1])))
            if w[4] in ('SECTION','END') and w[0]>120:
                cuts.append(pos(i,w))
        # Answer lines can be located precisely even when their text is split into spans.
        for b in p.get_text('dict')['blocks']:
            for line in b.get('lines',[]):
                text=''.join(s['text'] for s in line['spans']).strip()
                m=re.match(r'Answer(?:\s+Q\s*\d+)?\s*:\s*(.+)',text,re.I)
                if m: answers.append((i,line['bbox'][1],m[1].strip()))
    anchors.sort()
    if len([a for a in anchors if a[2]==1]) != 3:
        raise ValueError(f'{year} paper {paper}: unexpected subject boundaries')
    groups={s:[] for s in SUBJECTS}; subject=-1
    for n,(page,y,num) in enumerate(anchors):
        if num==1: subject+=1
        end = anchors[n+1][:2] if n+1<len(anchors) else (len(doc),0)
        start=(page,y)
        stop=min([end]+[c for c in cuts if start<c<end])
        keylines=[a for a in answers if start<(a[0],a[1])<end]
        # An answer is never included in the image shown to the student.
        if keylines: stop=min(stop, (keylines[0][0],keylines[0][1]-2))
        kind,key=clean_key(keylines[0][2]) if keylines else ('unknown','')
        images=[]
        folder=ROOT/'pyq-images'/'advanced'/str(year)/f'p{paper}'
        folder.mkdir(parents=True,exist_ok=True)
        for pi in range(page,min(stop[0]+1,len(doc))):
            p=doc[pi]
            top=max(45,y-3) if pi==page else 45
            bottom=min(p.rect.height-42,stop[1]-3) if pi==stop[0] else p.rect.height-42
            if bottom-top<12: continue
            rect=fitz.Rect(45,top,p.rect.width-38,bottom)
            pix=p.get_pixmap(matrix=fitz.Matrix(1.65,1.65),clip=rect,alpha=False)
            name=f'{SUBJECTS[subject]}-{num}-{len(images)+1}.jpg'
            (folder/name).write_bytes(pix.tobytes('jpeg',jpg_quality=85))
            images.append('/'+(folder/name).relative_to(ROOT).as_posix())
        if not images: raise ValueError(f'Empty question {year} {paper} {num}')
        s=SUBJECTS[subject]
        groups[s].append(dict(id=f'adv-{year}-p{paper}-{s}-{num}',subject=s,year=year,paper=paper,
            number=num,type=kind,answer=key,images=images,source=url))
    doc.close()
    return groups
availability={s:[] for s in SUBJECTS}
for year in range(2023,2027):
    combined={s:[] for s in SUBJECTS}
    for paper in (1,2):
        for s,qs in build(year,paper).items(): combined[s].extend(qs)
    for s,qs in combined.items():
        name=f'advanced_{s}_{year}'
        (OUT/(name+'.json')).write_text(json.dumps({'questions':qs,'exam':'JEE Advanced','year':year},ensure_ascii=False,separators=(',',':')),encoding='utf8')
        availability[s].append(year)
        print(name,len(qs),'keyed',sum(bool(q['answer']) for q in qs))
(OUT/'advanced-availability.json').write_text(json.dumps(availability,separators=(',',':')),encoding='utf8')
