// Run with node --test tests/expanded-pyq.test.cjs
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=id=>JSON.parse(fs.readFileSync(path.join(root,'pyq-archive',id+'.json'),'utf8'));
test('expanded archives have distinct IDs and existing source images',()=>{
  const ids=new Set();
  for(const year of [2023,2024,2025,2026]) for(const subject of ['math','physics','chemistry']) {
    for(const prefix of ['advanced','mainVisual']) {
      const doc=read(prefix+'_'+subject+'_'+year);
      assert.ok(Buffer.byteLength(JSON.stringify(doc))<1048576);
      assert.ok(doc.questions.length>=25);
      for(const q of doc.questions) {
        assert.equal(q.subject,subject); assert.equal(q.year,year);
        assert.ok(!ids.has(q.id),'Duplicate '+q.id); ids.add(q.id);
        assert.ok(q.images.length);
        for(const image of q.images) assert.ok(fs.existsSync(path.join(root,image.slice(1))),image);
        assert.ok(q.source.startsWith('https://'));
        if(q.answer) assert.ok(['single','multiple','numeric'].includes(q.type));
      }
    }
  }
});
test('Main keys match published source coverage',()=>{
  for(const year of [2023,2024,2025,2026]) {
    const qs=['math','physics','chemistry'].flatMap(s=>read('mainVisual_'+s+'_'+year).questions);
    assert.ok(qs.filter(q=>q.answer && q.keySource).length>=qs.length-3);
    assert.ok(read('mainPapers_'+year).papers.length>0);
  }
});
test('Advanced keyed years and self-study years remain separate',()=>{
  for(const s of ['math','physics','chemistry']) {
    assert.ok(read('advanced_'+s+'_2023').questions.every(q=>!q.answer));
    assert.ok(read('advanced_'+s+'_2026').questions.every(q=>q.answer));
  }
});
test('shift catalog resolves to complete distinct papers',()=>{
 const catalog=read('shiftIndex');
 for(const [year,rows] of Object.entries(catalog))for(const row of rows){
  const qs=['math','physics','chemistry'].flatMap(subject=>read(row.key+'_'+subject).questions);
  assert.equal(qs.length,year>=2025?75:90);
  assert.equal(new Set(qs.map(q=>q.number)).size,qs.length);
  for(const q of qs){
   assert.equal(q.paperTitle,row.title);
   for(const src of q.images)assert.ok(fs.existsSync(path.join(root,src)));
  }
 }
});
