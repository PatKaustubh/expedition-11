const test=require('node:test'),assert=require('node:assert/strict');
const {labs,schedule,active,day}=require('../festivals.js');
test('festival windows include final IST second and never overlap',()=>{
 let end=0;
 for(const e of schedule){
   const start=day(e[0]);
   assert.ok(start>=end);
   end=day(e[1])+86400000;
   assert.equal(active(start),e);
   assert.equal(active(end-1),e);
   assert.notEqual(active(end),e);
 }
 assert.equal(active(Date.parse('2027-01-05T18:30Z')),undefined);
});
test('every lab has three distinct reachable targets',()=>{
 for(const [,,name,,,,,,,,targets,model,max=30,min=1] of labs){
   assert.equal(new Set(targets).size,3);
   for(const target of targets){
     const hits=[];
     for(let x=min;x<=max;x++)if(model(x).toFixed(3)===model(target).toFixed(3))hits.push(x);
     assert.deepEqual(hits,[target],name);
   }
 }
});
