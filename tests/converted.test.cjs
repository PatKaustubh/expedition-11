const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('Converted questions have subject-specific keys and local media',()=>{
 const ids=new Set(),packs=new Map();
 for(const [title,row] of Object.entries(require('../pyq-archive/convertedIndex.json'))){
  for(const [subject,count] of Object.entries(row.subjects)){
   const {questions}=require('../pyq-archive/'+row.key+'_'+subject+'.json');
   assert.equal(questions.length,count);
   for(const q of questions){
    assert(!ids.has(q.id));ids.add(q.id);
    assert.equal(q.subject,subject);assert.equal(q.paperTitle,title);
    if(q.questionBytes){
      if(!packs.has(q.images[0]))packs.set(q.images[0],fs.readFileSync('.'+q.images[0]));
      const file=packs.get(q.images[0]);
      for(const [start,len] of [q.questionBytes,q.solutionBytes].filter(Boolean)){
        assert(start>=0&&len>0&&start+len<=file.length);
        assert.equal(file.toString('ascii',start,start+4),'RIFF');
        assert.equal(file.readUInt32LE(start+4)+8,len);
      }
    }
    if(q.type==='unknown'){
      assert(q.solutionBytes&&!q.answer&&q.exp.includes('Self-study'));
    }else if(q.type==='single')assert.match(q.answer,/^[ABCD](\|[ABCD])*$/);
    else{
     assert.equal(q.type,'numeric');
     for(const option of q.answer.split(' OR ')){
      const bounds=option.split(':');
      assert(bounds.length<=2);
      for(const bound of bounds)assert.match(bound,/^-?\d+(\.\d+)?$/);
      if(bounds.length===2)assert(Number(bounds[0])<=Number(bounds[1]));
     }
    }
    assert(q.images.length && ((q.ntaId && q.keySource && row.nta) || q.steps?.length || q.solutionBytes || (q.questionBytes&&q.exp?.length>100) || q.worked?.startsWith('https://')));
    for(const path of [...q.images,...q.steps||[]]){
     if(q.questionBytes)assert.match(path,/^\/pyq-images\/converted\/(?:jan25-[0-4]|recovery)\.bin$/);
     else if(q.regions)assert(path.startsWith('/pyq-images/scans/scan'+row.key.slice(1)+'/'));
     else assert(path.startsWith('/pyq-images/converted/'+row.key+'/'));
     assert(fs.statSync('.'+path).size>0);
    }
   }
  }
 }
 assert(ids.size>=7965);
});

test('August keys and dispute reviews carry evidence',()=>{
 const questions=Object.values(require('../pyq-archive/convertedIndex.json')).flatMap(row=>
   Object.keys(row.subjects).flatMap(subject=>require('../pyq-archive/'+row.key+'_'+subject+'.json').questions));
 const august=questions.filter(q=>q.id.startsWith('c2021_nta'));
 assert.equal(august.length,270);
 assert.equal(august.filter(q=>q.gradingReview).length,10);
 for(const q of august){
   assert(q.solutionSteps.length>=2 && q.solutionSteps.every(step=>step.trim()));
   assert(q.ntaId && q.keySource.startsWith('https://nta.ac.in/'));
 }
 const reviews=questions.filter(q=>q.reviewNote);
 assert.equal(reviews.length,40);
 for(const q of reviews)assert.equal(new URL(q.reviewSource).protocol,'https:');
 assert.deepEqual(reviews.filter(q=>q.answer).map(q=>q.id).sort(),['c2022_0726_2-chemistry20','c2022_0728_2-physics16']);
});
for(const version of [1,2])test('45 Arena papers use unique scans, balanced subjects and genuine Advanced questions v'+version,async()=>{
 const crypto=require('node:crypto'),seen=new Set(),hashes=new Set();
 const bank=require('../jee-practice-bank.json');
 const changes=bank._arenaV2Changes;
 assert.equal(Object.keys(changes).length,154);
 const originals=new Set(bank._arenaV1.flat().map(q=>q[0]));
 for(const [slot,q] of Object.entries(changes)){
   assert(Number.isInteger(+slot)&&slot>=0&&slot<3375);
   assert(!originals.has(q[0]));
 }
 const papers=bank._arenaV1.map((paper,j)=>paper.map((q,i)=>version===1?q:changes[j*75+i]??q));
 const js=fs.readFileSync('expedition-hub.js','utf8');
 const render=new Function('loadLocalBank','subjects','esc',js.slice(js.indexOf('function arenaImage('),js.indexOf('window.arenaPaper='))+';return arenaPaper')(
   async()=>bank,[{},{},{}],String);
 for(const [j,paper] of papers.entries()){
   const args=['mixed_'+(1+Math.floor(j/15)),j%15+1];
   const expected=paper.map(q=>[q[0],q[2]]);
   const keys=questions=>questions.map(q=>[q.id,q.key]);
   assert.deepEqual(keys(await render(...args,version)),expected);
   if(version===2)assert.deepEqual(keys(await render(...args)),expected);
 }
 const archive=new Map();
 for(const name of fs.readdirSync('pyq-archive').filter(s=>/^(advanced_|c202).*\.json$/.test(s))){
   for(const q of require('../pyq-archive/'+name).questions)archive.set(q.id,q);
 }
 assert.equal(papers.length,45);
 for(const [j,paper] of papers.entries()){
   assert.equal(paper.length,75);
   const advanced=[0,0,0];
   for(const [i,[id,path,key,type,steps]] of paper.entries()){
     const q=archive.get(id);
     assert(q&&!q.gradingReview&&q.answer&&q.answer===key&&q.type===type);
     assert.equal(q.subject,['math','physics','chemistry'][i%3]);
     assert(!q.regions&&!q.questionBytes);
     assert.deepEqual(q.images,[path]);
     assert(!seen.has(id));seen.add(id);
     const hash=crypto.createHash('sha256').update(fs.readFileSync('.'+path)).digest('hex');
     assert(!hashes.has(hash),id);hashes.add(hash);
     if(id.startsWith('adv-'))advanced[i%3]++;
     else assert(steps?.length||q.solutionSteps?.length);
   }
   assert.deepEqual(advanced,j<30?[0,0,0]:[4,4,4]);
 }
 assert.equal(seen.size,3375);
});
test('Subject levels pin distinct archive rows and local worked questions across the curriculum',()=>{
 const bank=require('../jee-practice-bank.json')._subjectLevels;
 const page=fs.readFileSync('index.html','utf8');
 const curriculum=page.slice(page.indexOf('const DATA_12'),page.indexOf("id: 'mix_3'"));
 const ids=[...curriculum.matchAll(/id:\s*'([\w]+)'/g)].map(m=>m[1]).filter(k=>!['math','physics','chemistry','mixed'].includes(k)&&!k.includes('mix_'));
 assert.deepEqual(Object.keys(bank).sort(),ids.sort());
 assert(bank.sets.flat().every(q=>!Array.isArray(q)&&! /\b(?:relation|function|mapping)s?\b/i.test(q.q)));
 assert.match(bank.sets[0][0].q,/natural number/);
 for(const levels of Object.values(bank)){
   assert.equal(levels.length,15);
   assert(levels[14].some(ref=>ref.challenge));
   for(const set of levels){
     const seen=new Set();
     assert.equal(set.length,10);
     for(const ref of set){
       const id=Array.isArray(ref)?ref[1]:ref.q;
       assert(id&&!seen.has(id),id);
       seen.add(id);
       if(Array.isArray(ref))assert(Number.isInteger(ref[0])&&ref[0]>=0);
       else{
         assert(ref.exp.trim().length>0&&ref.opts[ref.ans]);
         assert.equal(new Set(ref.opts).size,4);
         assert(!ref.exp.includes('first principle applies'));
       }
     }
   }
 }
});
test('Precomputed text uses original options in order and requires no inference during play',()=>{
 const bank=require('../jee-practice-bank.json');
 const js=fs.readFileSync('expedition-hub.js','utf8');
 assert(!js.includes('readScan('));
 for(const [i,original] of bank._arenaV1.slice(0,2).flat().entries()){
  const row=bank._arenaV2Changes[i]||original;
  const text=bank._arenaText[row[1]];
  assert(text.stem&&text.options.length===4&&text.status!=='draft');
 }
 const seen=new Set();
 for(const file of fs.readdirSync('pyq-archive').filter(n=>n.endsWith('.json'))){
  const doc=JSON.parse(fs.readFileSync('pyq-archive/'+file));
  for(const q of doc.questions||[]){
    if(!q.images?.length)continue;
    const t=q.transcript;
    if(!t)continue;
    seen.add(q.id);
    assert(t.stem.trim()&&[0,4].includes(t.options.length));
    if(t.status==='draft')assert(t.diagram);
    if(q.images.length===1&&bank._arenaText[q.images[0]])assert.deepEqual(t,bank._arenaText[q.images[0]]);
  }
 }
 assert(seen.size>11000);
});
