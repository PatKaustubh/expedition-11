const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('Converted questions have subject-specific keys and local media',()=>{
 const ids=new Set();
 for(const [title,row] of Object.entries(require('../pyq-archive/convertedIndex.json'))){
  for(const [subject,count] of Object.entries(row.subjects)){
   const {questions}=require('../pyq-archive/'+row.key+'_'+subject+'.json');
   assert.equal(questions.length,count);
   for(const q of questions){
    assert(!ids.has(q.id));ids.add(q.id);
    assert.equal(q.subject,subject);assert.equal(q.paperTitle,title);
    assert.match(q.answer,q.type==='single'?/^[ABCD](\|[ABCD])*$/:/^-?\d+(\.\d+)?$/);
    assert(q.images.length && ((q.ntaId && q.keySource && row.nta) || q.steps?.length || q.worked?.startsWith('https://')));
    for(const path of [...q.images,...q.steps||[]]){
     if(q.regions)assert(path.startsWith('/pyq-images/scans/scan'+row.key.slice(1)+'/'));
     else assert(path.startsWith('/pyq-images/converted/'+row.key+'/'));
     assert(fs.statSync('.'+path).size>0);
    }
   }
  }
 }
 assert(ids.size>4900);
});
