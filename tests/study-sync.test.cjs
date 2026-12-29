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
