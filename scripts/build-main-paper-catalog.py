"""Discover official NTA paper links from a public index and the NTA site.
Only official NTA URLs are retained. Downloads are checked before publication.
"""
from html.parser import HTMLParser
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import re, json, urllib.request
import pymupdf
ROOT=Path(__file__).resolve().parents[1]
class Parser(HTMLParser):
    def __init__(self): super().__init__(); self.year=None; self.a=None; self.links=[]
    def handle_starttag(self,t,attrs):
        a=dict(attrs)
        if t=='details' and re.fullmatch(r'jm-20\d\d',a.get('id','')): self.year=int(a['id'][-4:])
        if t=='a': self.a=[a.get('href',''),a.get('aria-label',''),'']
    def handle_data(self,d):
        if self.a: self.a[2]+=d
    def handle_endtag(self,t):
        if t=='a' and self.a:
            self.links.append((self.year,*self.a)); self.a=None
        if t=='details': self.year=None
def parse(url):
    p=Parser()
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=45) as r:
        p.feed(r.read().decode('utf8'))
    return p.links
papers={}
for year,url,label,_ in parse('https://www.winjeetacademy.com/jee-main-papers'):
    m=re.match(r'JEE Main (\d+ \w+ 20\d\d Shift \d+) - English(?: \+ Hindi)? \(PDF\)',label)
    if year in (2023,2024,2025) and m and url.startswith('https://nta.ac.in/Download/ExamPaper/'):
        papers[(year,m[1])]=url
for _,url,_,label in parse('https://jeemain.nta.nic.in/question-papers-2025/'):
    m=re.fullmatch(r'B Tech (\d+\w* \w+ 2026 Shift \d+)',label.strip())
    if m and url.startswith('https://cdnbbsr.s3waas.gov.in/'): papers[(2026,m[1])]=url
def check(item):
    (year,label),url=item
    try:
        req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'})
        with urllib.request.urlopen(req,timeout=35) as r:
            data=r.read()
        if not data.startswith(b'%PDF'): return None
        with pymupdf.open(stream=data,filetype='pdf') as pdf:
            if not len(pdf) or pdf.is_repaired: return None
            first=pdf[0].get_text(sort=True)
        date=re.search(r'Creation Date\s*:\s*(20\d\d)-',first)
        if not date or int(date[1])!=year: return None
        title=re.search(r'B\s*Tech\s+(\d+)\w*\s+(\w+)\s+(20\d\d)\s+Shift\s+(\d)',first,re.I)
        def norm(s):
            s=re.sub(r'(\d+)(?:st|nd|rd|th)\b',r'\1',s.lower())
            return re.sub(r'\b(april|january|february|march|june|july|august|september|october|november|december|may)\b',lambda m:m[0][:3],s)
        if title:
            actual=f'{int(title[1])} {title[2]} {title[3]} Shift {title[4]}'
            if norm(actual)!=norm(label): return None
        return year,{'title':'JEE Main '+label,'url':url}
    except Exception as e:
        print('Unavailable',year,label,str(e)); return None
with ThreadPoolExecutor(max_workers=12) as ex: checked=list(ex.map(check,papers.items()))
out=ROOT/'pyq-archive'
for year in (2023,2024,2025,2026):
    rows=[p for y,p in filter(None,checked) if y==year]
    rows.sort(key=lambda x:x['title'])
    (out/f'mainPapers_{year}.json').write_text(json.dumps({'exam':'JEE Main','year':year,'papers':rows},separators=(',',':')),encoding='utf8')
    print(year,len(rows),'official paper links')
(out/'main-paper-availability.json').write_text(json.dumps([y for y in (2023,2024,2025,2026) if json.loads((out/f'mainPapers_{y}.json').read_text())['papers']]),encoding='utf8')
