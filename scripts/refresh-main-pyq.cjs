// Refresh only the Main documents created by import-expanded-pyq.cjs.
// This repairs source labels and adds NTA final-key matches. Dry run by default.
const admin = require('firebase-admin');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) throw Error('Set GOOGLE_APPLICATION_CREDENTIALS.');
admin.initializeApp({credential:admin.credential.applicationDefault(),projectId:'expedition-11-3c997'});
const db=admin.firestore(), col=db.collection('pyqBank');
const dir=path.resolve(__dirname,'../pyq-archive'), docs={};
for (const y of [2023,2024,2025,2026]) {
  for (const id of ['mainPapers_'+y,...['math','physics','chemistry'].map(s=>'mainVisual_'+s+'_'+y)])
    docs[id]=JSON.parse(fs.readFileSync(path.join(dir,id+'.json'),'utf8'));
}
(async()=>{
  const refs=Object.keys(docs).map(id=>col.doc(id));
  const apply=process.argv.includes('--apply');
  await db.runTransaction(async tx=>{
    const snaps=await tx.getAll(...refs);
    for (const s of snaps) {
      const d=s.data(), year=Number(s.id.slice(-4));
      if (!s.exists || d.exam!=='JEE Main' || d.year!==year ||
          (s.id.startsWith('mainVisual_') && (!Array.isArray(d.questions) ||
            d.questions.some(q=>!String(q.id).startsWith('main-'+year+'-')))))
        throw Error('Unexpected existing document: '+s.id);
    }
    if (apply) {
      const backup=path.join(os.tmpdir(),'expedition-main-backup-'+Date.now()+'.json');
      fs.writeFileSync(backup,JSON.stringify(Object.fromEntries(snaps.map(s=>[s.id,s.data()])),null,2));
      for (const s of snaps) tx.set(s.ref,docs[s.id]);
      console.log('Backup:',backup);
    }
  });
  console.log((apply?'Refreshed':'Dry run')+' '+refs.length+' Main documents.');
  await admin.app().delete();
})().catch(e=>{console.error(e.message);process.exitCode=1;});
