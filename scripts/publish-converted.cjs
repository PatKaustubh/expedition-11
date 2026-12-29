const fs=require('node:fs'),admin=require('firebase-admin'),assert=require('node:assert/strict');
admin.initializeApp({credential:admin.credential.applicationDefault(),projectId:'expedition-11-3c997'});
(async()=>{
const db=admin.firestore(),col=db.collection('pyqBank'),docs=new Map();
for(const name of fs.readdirSync("pyq-archive").filter(n=>/^(convertedIndex|c202[1-6]_\w+_(math|chemistry|physics))\.json$/.test(n))){
 const obj=JSON.parse(fs.readFileSync('pyq-archive/'+name));for(const q of obj.questions||[])for(const p of [...q.images,...(q.steps||[])])assert(fs.existsSync('.'+p));
 for(const page of obj.pages||[])assert(fs.existsSync("."+page));
 docs.set(name.slice(0,-5),obj);
}
const refs=[...docs.keys()].map(k=>col.doc(k));
if(process.argv.includes('--apply'))await db.runTransaction(async tx=>{
 for(const s of await tx.getAll(...refs)){
  const next=docs.get(s.id);
  if(!s.exists)tx.create(s.ref,next);
  else if(s.id==='convertedIndex'){
   for(const [title,row] of Object.entries(s.data()))assert.deepEqual(next[title],row);
   tx.set(s.ref,next);
  }else assert.deepEqual(s.data(),next);
 }
});
for(const s of await db.getAll(...refs))assert.deepEqual(s.data(),docs.get(s.id));
console.log('Verified',docs.size,'documents');
await admin.app().delete();
})().catch(e=>{console.error(e.message.slice(0,200));process.exit(1)});
