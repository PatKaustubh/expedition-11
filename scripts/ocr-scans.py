import os,glob,json,pathlib,tesserocr as tr,threading,concurrent.futures
from PIL import Image
t=pathlib.Path(os.environ['TEMP'])/'jeebuild';local=threading.local()
def run(path):
 p=pathlib.Path(path);june='scan2022_06' in path;width=610 if june else 630;out=t/(('j' if june else '')+p.parent.name+'_'+p.stem+'.json')
 if out.exists():return
 if not hasattr(local,'api'):local.api=tr.PyTessBaseAPI(path=str(t),lang='eng',psm=6)
 a=local.api;im=Image.open(path);rows=[]
 for x in ([0,width] if '2022' in path else [0]):
  a.SetImage(im.crop((x,0,x+width,im.height)) if '2022' in path else im);a.Recognize();it=a.GetIterator()
  if it:
   for line in tr.iterate_level(it,tr.RIL.TEXTLINE):
    try: rows.append([x,*line.BoundingBox(tr.RIL.TEXTLINE),line.GetUTF8Text(tr.RIL.TEXTLINE).strip()])
    except:pass
 out.write_text(json.dumps(rows))
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:list(ex.map(run,glob.glob('pyq-images/scans/scan2022*/*.webp')+glob.glob('pyq-images/scans/scan2021_07*/*.webp')))
