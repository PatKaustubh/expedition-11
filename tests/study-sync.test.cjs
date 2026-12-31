const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');

test('Signed-in student can retry a failed sync and an old tab cannot replace newer progress',async()=>{
  let receive,fail;
  const storage=new Map();
  const user={uid:'learner',isAnonymous:false};
  const auth={currentUser:user,onIdTokenChanged:fn=>fn(user)};
  const col={onSnapshot(_,next,error){receive=next;fail=error;return ()=>{};}};
  const firebase={auth:()=>auth,firestore:()=>({collection:()=>({doc:()=>({collection:()=>col})})}),
    appCheck:()=>({getToken:async()=>true})};
  const status={append(_,button){this.button=button;}};
  const active={open:false,dataset:{attempt:'pyq_17'}};
  const document={addEventListener(){},createElement:()=>({}),getElementById:id=>id==='visualPracticeDialog'?active:null,
    querySelectorAll:q=>q.includes('data-cloud-status')?[status]:[]};
  const window={firebase,addEventListener(){}};
  const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  vm.runInNewContext(fs.readFileSync(require.resolve('../study-sync.js'),'utf8'),
    {window,document,localStorage,firebase,state:{explorerName:'Explorer'},setTimeout,clearTimeout,TextEncoder});
  fail({code:'permission-denied'});
  assert.equal(status.button.textContent,'Retry sync');
  const retry=status.button.onclick({stopPropagation(){}});
  await new Promise(resolve=>setImmediate(resolve));
  const snapshot=(index)=>({metadata:{},docs:[{id:'pyq_17',data:()=>({
    updated:{toMillis:()=>index},revision:String(index),data:JSON.stringify({progress:{index},title:'Practice',questions:[]})
  })}]});
  receive(snapshot(3));await retry;
  assert.match(status.textContent,/Synced/);
  active.open=true;
  receive(snapshot(7));
  const key='pyq:v2:learner:17';
  assert.equal(window.studySync.canSave(key),false);
  assert.equal(JSON.parse(storage.get(key)).index,7);
  window.studySync.begin(key);
  assert.equal(window.studySync.canSave(key),true);
});

test('an open dashboard cannot interrupt profile and PYQ restoration',()=>{
  const page=fs.readFileSync(require.resolve('../index.html'),'utf8');
  const refresh=page.slice(page.indexOf('function updateHomeStats()'),page.indexOf('function updateStats()'));
  let receive,loads=0,updates=0;
  const storage=new Map(),status={};
  const user={uid:'test',isAnonymous:false};
  const col={onSnapshot(_,next){receive=next;return ()=>{};}};
  const firebase={auth:()=>({currentUser:user,onIdTokenChanged:f=>f(user)}),
    firestore:()=>({collection:()=>({doc:()=>({collection:()=>col})})})};
  const ctx={firebase,addEventListener(){},state:{xp:45},__lastKnownXpForActivity:0,
    document:{addEventListener(){},getElementById:id=>id==='mainApp'?{style:{display:'block'}}:null,
      querySelectorAll:q=>q.includes('data-cloud-status')?[status]:[]},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    loadSave(){loads++;},updateStats(){updates++;throw Error('unavailable widget');},console:{warn(){}}};
  ctx.window=ctx;
  vm.runInNewContext(refresh+';'+fs.readFileSync(require.resolve('../study-sync.js'),'utf8'),ctx);
  const doc=(id,obj)=>({id,data:()=>({data:JSON.stringify(obj),revision:'a',updated:{toMillis:()=>1}})});
  receive({metadata:{},docs:[doc('profile',{xp:45}),doc('pyq_13',{progress:{index:12},title:'Paper',questions:[]})]});
  assert.equal(loads,1);assert.equal(updates,1);
  assert.equal(ctx.__lastKnownXpForActivity,45);
  assert.equal(JSON.parse(storage.get('pyq:v2:test:13')).index,12);
  assert.match(status.textContent,/Synced/);
});

test('Christmas rounds and India cutoff stay aligned with saved event stars',()=>{
  const source=fs.readFileSync('expedition-hub.js','utf8');
  const event=source.split('(function christmasExpedition(){')[1].split('  const css =')[0];
  const {season,rounds,newYearRound}=vm.runInNewContext(event+';({season,rounds,newYearRound})');
  const start=Date.parse('2026-12-24T18:30:00Z'),end=Date.parse('2026-12-31T18:30:00Z');
  assert.equal(season(start-1),null);
  assert.equal(season(start).bonusStart,end);
  assert.equal(season(end-1).year,2026);
  const final=Date.parse('2027-01-05T18:30:00Z');
  assert.equal(season(end).end,final);
  assert.equal(season(final-1).year,2026);
  assert.equal(season(final),null);
  assert.equal(rounds.length,4);
  const prompts=new Set();
  for(const [name,...questions] of [...rounds,newYearRound]){
    assert.equal(questions.length,6,name);
    for(const [prompt,answers,correct,explanation] of questions){
      assert.equal(new Set(answers).size,4);
      assert.ok(answers[correct]&&explanation);
      prompts.add(prompt);
    }
  }
  assert.equal(prompts.size,30);
});

test('Christmas gifts unlock three distinct cards each midnight in India',()=>{
  const source=fs.readFileSync('expedition-hub.js','utf8');
  const end=Date.parse('2026-12-31T18:30:00Z');
  let now=end-7*86400000;
  const {gifts,daysOpen}=vm.runInNewContext(source.slice(source.indexOf('    const gifts=['),source.indexOf('    const missed=()=>'))+';({gifts,daysOpen})',{event:{bonusStart:end},Date:{now:()=>now}});
  assert.equal(gifts.length,24);
  assert.equal(new Set(gifts.map(([q])=>q)).size,24);
  assert(gifts.every(([q,a])=>q&&a));
  for(let day=1;day<=8;day++){
    assert.equal(daysOpen(),day);
    now+=86399999;
    assert.equal(daysOpen(),day);
    now++;
  }
});

test('Every subject level uses three safe cues independent of answers, stored hints and solutions',()=>{
  const html=fs.readFileSync('index.html','utf8');
  const {getHintForTier,chapterCues}=vm.runInNewContext(html.slice(html.indexOf('const chapterCues ='),html.indexOf('function unlockHintTier('))+';({getHintForTier,chapterCues})');
  const bank=JSON.parse(fs.readFileSync('jee-practice-bank.json','utf8'))._subjectLevels;
  const rows=process.env.HINT_ARCHIVE ? JSON.parse(fs.readFileSync(process.env.HINT_ARCHIVE,'utf8')) : null;
  let count=0;
  for(const [chapter,levels] of Object.entries(bank)){
    assert.equal(chapterCues[chapter].length,3);
    for(const level of levels)for(const ref of level){
      let q=ref;
      if(Array.isArray(ref)){
        const row=rows?.[ref[1]];
        if(rows)assert(row,ref[1]);
        q=row?{q:row[2],opts:row[3]?JSON.parse(row[3]).map(x=>x.content):[row[5]]}:{q:''};
      }
      const hints=[1,2,3].map(tier=>{
        const cue=getHintForTier(q,tier,chapter);
        assert.equal(cue,getHintForTier({...q,ans:'SECRET',exp:'SECRET',hint:'SECRET',['hint_'+tier]:'SECRET'},tier,chapter));
        assert(!/[\\$<>{}*]|SECRET|\b(?:answer|option|correct)\b/i.test(cue),cue);
        assert(cue.length>15 && /[.?]$/.test(cue),cue);
        return cue;
      });
      assert.equal(new Set(hints).size,3);
      count++;
    }
  }
  assert.equal(count,12450);
  const q={q:'The distance of the Sun from earth and its angular diameter is (2000) s',exp:'Diameter = 1.45 x 10^9 m'};
  for(const tier of [1,2,3])assert(!getHintForTier(q,tier,'grav').includes('1.45'));
  assert(getHintForTier(q,3,'grav').includes('3600'));
});

test('Google credential linking, returning account and cancellation preserve the correct session',async()=>{
  const html=fs.readFileSync('index.html','utf8');
  const code=html.slice(html.indexOf('async function linkAccountWithGoogle()'),html.indexOf('function isAccountLinked()'));
  const popup=Symbol(),credential={},state={xp:50,explorerName:'Student'};
  let calls=0,choice=credential;
  const auth={currentUser:{uid:'guest',isAnonymous:true,providerData:[],linkWithCredential:async c=>{
    assert.equal(c,credential);
    return {user:{uid:'guest',getIdToken:async()=>{}}};
  }},signInWithCredential:async c=>{
    assert.equal(c,credential);calls++;return {user:{uid:'existing'}};
  }};
  const signin=vm.runInNewContext(code+';linkAccountWithGoogle',{
    googlePopupChoice:popup,ensureAnonymousAuth:async()=>{},firebase:{auth:Object.assign(()=>auth,{GoogleAuthProvider:class {setCustomParameters(){}}})},requestGoogleCredential:async()=>choice,
    dbReady:true,db:{ref:()=>({once:async()=>({val:()=>({username:'Returning',xp:130})})})},
    safeKeyPart:x=>x,state,doSave(){},window:{}
  });
  assert.equal((await signin()).user.uid,'guest');
  auth.currentUser.linkWithCredential=async()=>{throw {code:'auth/credential-already-in-use'}};
  assert.equal((await signin()).user.uid,'existing');
  assert.equal(state.xp,130);
  auth.currentUser.linkWithCredential=async()=>{throw {code:'auth/email-already-in-use'}};
  assert.equal((await signin()).user.uid,'existing');
  auth.currentUser.isAnonymous=false;
  await assert.rejects(signin(),{code:'auth/email-already-in-use'});
  auth.currentUser.isAnonymous=true;
  choice=popup;
  // Firebase supplies the credential after the alternate popup verifies Google.
  auth.currentUser.linkWithPopup=async()=>{throw {code:'auth/credential-already-in-use',credential}};
  assert.equal((await signin()).user.uid,'existing');
  choice=null;
  assert.equal((await signin()).status,'cancelled');
  assert.equal(calls,3);
});
