const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const hub = fs.readFileSync('expedition-hub.js','utf8');
const rules = new Function(hub.slice(hub.indexOf('  function decimal('),hub.indexOf('  function renderPaperSolution('))+'return {decimal,numericMatches,optionsMatch}')();

test('Grade alternate keys, inclusive ranges and unordered multi-select',()=>{
  assert.equal(rules.numericMatches(rules.decimal('−.5'),'[-1 to -0.5] OR 3'),true);
  assert.equal(rules.numericMatches(3,'1:2|3'),true);
  assert.equal(rules.numericMatches(0,'2|'),false);
  assert.equal(rules.numericMatches(1,'1:2:3'),false);
  assert.ok(Number.isNaN(rules.decimal('0x10')));
  assert.ok(rules.optionsMatch(new Set(['D','B']),'A|B, D'));
  assert.ok(!rules.optionsMatch(new Set(['D']),'A|B,D'));
});

test('Students sharing a name write only their own leaderboard rows',async()=>{
  const html=fs.readFileSync('index.html','utf8');
  const source=html.slice(html.indexOf('  async syncPlayerScore('));
  const method=source.slice(0,source.indexOf('\n  },')+4);
  const rows=new Map();
  for(const [uid,xp] of [['first',99],['second',5]]){
    const env={localStorage:{setItem(){}},state:{xp},ensureAnonymousAuth:async()=>{},getPlayerUid:()=>uid,
      safeKeyPart:x=>x,getWeekKey:()=>1,dbReady:true,setBackendStatus(){},flushOfflineQueue(){},
      db:{ref:key=>({set:value=>rows.set(key,value)})}};
    const engine=new Function(...Object.keys(env),'return ({'+method+'})')(...Object.values(env));
    await engine.syncPlayerScore('Sam',xp);
    assert.equal(rows.get('leaderboard/'+uid).xp,xp);
    assert.equal(rows.get('leaderboard/first').xp,99);
  }
});

const pageHtml=fs.readFileSync('index.html','utf8');
const buildDays=new Function('TOTAL_LEVELS',pageHtml.slice(pageHtml.indexOf('function buildStudyDays('),pageHtml.indexOf('async function generateStudyPlan('))+'return buildStudyDays')(15);
const subjects=['math','physics','chemistry'];
const sample=subjects.flatMap((subjId,i)=>Array.from({length:[16,14,10][i]},(_,k)=>({subjId,ch:subjId+k,cleared:0,weakness:0})));
test('32-day plan rotates subjects, budgets review and never restarts the same chapter',()=>{
 for(let hours=1;hours<=6;hours++){
  const days=buildDays(sample,'balanced',hours,32);
  assert.equal(days.length,32);
  const starts=new Set();
  for(const {tasks,review} of days){
   assert.equal(tasks.reduce((sum,t)=>sum+t.minutes,review),hours*60);
   assert.equal(new Set(tasks.map(t=>t.subjId)).size,tasks.length);
   for(const t of tasks)if(t.action.includes('try level 1')){
    assert(!starts.has(t.ch));starts.add(t.ch);
   }
  }
  if(hours>=3)assert.equal(starts.size,40);
  const counts=subjects.map(id=>days.flatMap(d=>d.tasks).filter(t=>t.subjId===id).length);
  assert(Math.max(...counts)-Math.min(...counts)<=1);
 }
});
test('revision needs prior progress, weak-first prioritises errors and levels stop at 15',()=>{
 assert.deepEqual(buildDays(sample,'revision',1,4),[]);
 const weak={...sample[1],cleared:3,weakness:0.8};
 const done={...sample[2],cleared:15,weakness:0.1};
 const chapters=[sample[0],done,weak];
 assert.equal(buildDays(chapters,'weakfirst',1,2)[0].tasks[0].action,'Resume level 4');
 const days=buildDays(chapters,'revision',6,90);
 assert.equal(days.length,60);
 for(const day of days){
  assert.equal(day.tasks.length,2);
  assert(day.tasks.every(t=>t.cleared && !t.action.includes('level 16')));
 }
});
const plannerCode=pageHtml.slice(pageHtml.indexOf('function plannerDay('),pageHtml.indexOf('let plannerStop='));
const {createChecklist,rollChecklist,updateChecklist}=new Function('crypto',plannerCode+'return {createChecklist,rollChecklist,updateChecklist}')(require('node:crypto'));
function checklist(length=7){
 const days=buildDays(sample,'balanced',6,length).map(day=>({...day,reviewTask:'Review'}));
 return createChecklist(days,100,100+length,6,'balanced');
}
test('missed tasks spread across remaining days once without losing completed work',()=>{
 const p=checklist();
 updateChecklist(p,p.id,0,true,100);
 const first={...p.tasks[0]};
 assert(rollChecklist(p,102));
 assert.deepEqual(p.tasks[0],first);
 assert.equal(p.tasks.length,28);
 assert.equal(new Set(p.tasks.map(t=>t.id)).size,28);
 assert.equal(new Set(p.tasks.slice(1,8).map(t=>t.day)).size,5);
 assert(p.tasks.slice(1).every(t=>t.day>=102&&t.day<107&&t.minutes>0));
 for(let day=102;day<107;day++)assert.equal(p.tasks.filter(t=>t.day===day).reduce((sum,t)=>sum+t.minutes,0),360);
 const snapshot=JSON.stringify(p);
 assert.equal(rollChecklist(p,102),false);
 assert.equal(JSON.stringify(p),snapshot);
});
test('checklist retains both student edits, rejects stale plans and respects the deadline',()=>{
 const p=checklist(3);
 updateChecklist(p,p.id,0,true,100);
 updateChecklist(p,p.id,1,true,100);
 assert.equal(p.tasks.filter(t=>t.done!==null).length,2);
 assert.throws(()=>updateChecklist(p,'stale',0,false,101),/replaced/);
 updateChecklist(p,p.id,0,false,101);
 assert(p.tasks[0].day>=101);
 rollChecklist(p,104);
 assert(p.tasks.every(t=>t.day<103));
 assert.equal(p.tasks[1].done,100);
 assert.equal(p.tasks.filter(t=>t.done===null).length,11);
});
test('Event completion distinguishes six bonus stars from the full challenge and keeps names private',()=>{
  const start=hub.indexOf('function rankLabel(');
  const {rankLabel,finishText}=new Function(hub.slice(start,hub.indexOf('const retry=',start))+'return {rankLabel,finishText}')();
  const s={entry:'test12345',ownName:'Sam'};
  assert.equal(rankLabel(s.entry,s,true),'Sam (you)');
  assert.equal(rankLabel(s.entry,{...s,ownName:'sam@example.org'},true),'You');
  assert.doesNotMatch(rankLabel('other56789',s,true),/Sam|Snowflake|you/);
  assert.match(finishText(true,30,30,6),/30 stars earned/);
  assert.match(finishText(true,12,30,6),/6\/6/);
  assert.equal(finishText(true,29,30,5),'');
  assert.equal(finishText(false,12,24,6),'');
});
