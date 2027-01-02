const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8');
function fn(name,source=html){
 const start=source.indexOf('function '+name+'(');
 assert.ok(start>=0);
 return source.slice(start,source.indexOf('\n}',start)+2);
}
function setup(){
 const stub=()=>{},el={value:'7'};
 const ctx=vm.createContext({state:{xp:0,activityRewards:{}},weekly:0,updates:0,
  addWeeklyXp:n=>ctx.weekly+=n,window:{_mtxDet:7,DB_Engine:{syncPlayerScore:()=>ctx.updates++}},
  document:{getElementById:()=>el},doSave:stub,updateStats:stub,floatXpGain:stub,showToast:stub});
 for(const f of ['claimActivityXp','awardMiniGameXp','checkMatrix','finishTimedQuiz'])vm.runInContext(fn(f),ctx);
 return ctx;
}
test('each game caps lifetime and weekly XP, including partial checks',()=>{
 const c=setup(),ids=new Set([...html.matchAll(/awardMiniGameXp\('([a-z]+)', 150/g)].map(m=>m[1]));
 assert.equal(ids.size,12);
 for(const id of ids){
   c._mgCurrentGame=id;
   for(const amount of [50,50,150,150,50])c.awardMiniGameXp(id,amount);
 }
 assert.deepEqual([c.state.xp,c.weekly,c.updates],[1800,1800,24]);
});
test('matrix replay after profile reload gives no extra XP',()=>{
 const c=setup();c._mgCurrentGame='matrix';c.checkMatrix();c.checkMatrix();
 const d=setup();d._mgCurrentGame='matrix';d.state=JSON.parse(JSON.stringify(c.state));d.checkMatrix();
 assert.deepEqual([d.state.xp,d.weekly,d.updates],[150,0,0]);
});
test('timed quiz retries credit only new chapter best',()=>{
 const c=setup();
 for(const correct of [4,4,2,5,5]){
   c.tcqState={correct,qCount:5,subjId:'math',chapId:'sets'};
   c.finishTimedQuiz();c.finishTimedQuiz();
 }
 assert.deepEqual([c.state.xp,c.weekly,c.updates],[60,60,2]);
});
test('cloud and local rewards merge by maximum per activity',()=>{
 const source=fs.readFileSync('study-sync.js','utf8').replace(/^  /gm,'');
 const merge=vm.runInNewContext('('+fn('mergeProfile',source)+')');
 const result=merge({activityRewards:{a:50,b:150}},{activityRewards:{a:150,b:50,c:150}});
 assert.deepEqual({...result.activityRewards},{a:150,b:150,c:150});
});
