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
