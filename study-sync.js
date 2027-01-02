/* Student-owned Firestore progress. JSON preserves nested Maps encoded as entry
   arrays, which Firestore cannot store directly. Each attempt has its own revision. */
(() => {
  'use strict';
  const profileKey='math_expedition_v9',legacyKey='pyq_quiz_progress_v1';
  const extras=['mistake_bank_v1','activity_log_v1','streak_freeze_v1','daily_challenge_state_v1',
    'exam_countdown_date_v1','weekly_xp_goal_v1','expedition11_quickNotes','pyqSavedQuestions','expedition11_revision_queue_v1','pyq_due_v1'];
  function profileData(){
    const profile=local(profileKey);
    if(!profile)return null;
    return {...profile,study:Object.fromEntries(extras.map(k=>[k,localStorage.getItem(k)]))};
  }
  let session,guestUid,stop,auth;
  const local=(k,fallback=null)=>{try{return JSON.parse(localStorage.getItem(k))??fallback;}catch{return fallback;}};
  const prefix=uid=>'pyq:v2:'+encodeURIComponent(uid)+':';
  const getUser=()=>auth?.currentUser;
  const linked=()=>getUser()&&!getUser().isAnonymous;
  function status(message){
    const user=getUser();
    document.querySelectorAll('[data-study-signout]').forEach(n=>n.hidden=!linked());
    document.querySelectorAll('[data-account-title]').forEach(n=>{
      n.textContent=linked()?'Signed in'+(user.email?' · '+user.email:''):'Save your progress';
    });
    document.querySelectorAll('[data-cloud-status],#visualPracticeDialog [data-save]').forEach(n=>{
      n.textContent=message;
      if(session?.failed&&linked()){
        const retry=document.createElement('button');
        retry.className='hub-outline';retry.type='button';retry.textContent='Retry sync';
        retry.onclick=async e=>{
          e.stopPropagation();retry.disabled=true;
          try{
            await firebase.appCheck?.().getToken(false);
            await connect(getUser());
          }catch{
            status('Device verification failed. Check your connection and allow reCAPTCHA, then retry.');
          }finally{retry.disabled=false;}
        };
        n.append(' ',retry);
      }
    });
    document.querySelectorAll('[data-google-progress]').forEach(n=>n.hidden=!!linked());
  }
  function refresh(){
    if(document.getElementById('jeeLibraryDialog')?.open)window.refreshLastPyq?.();
  }
  function mergeProfile(a,b){
    if(!a)return b;if(!b)return a;
    const result={...a,...b,progress:{...a.progress}};
    for(const [id,chapter] of Object.entries(b.progress||{})){
      const old=a.progress?.[id]||{},stars={...old.stars};
      for(const [level,n] of Object.entries(chapter.stars||{}))stars[level]=Math.max(stars[level]||0,n);
      const mockBest={...old.mockBest};
      for(const [level,score] of Object.entries(chapter.mockBest||{}))mockBest[level]=Math.max(mockBest[level]??score,score);
      result.progress[id]={...old,...chapter,...(Object.keys(mockBest).length?{mockBest}:{}),maxUnlocked:Math.max(old.maxUnlocked||1,chapter.maxUnlocked||1),stars};
    }
    result.activityRewards={...a.activityRewards};
    for(const [key,value] of Object.entries(b.activityRewards||{})){
      result.activityRewards[key]=Math.max(result.activityRewards[key]||0,value);
    }
    for(const field of ['xp','bestNoHintStreak','totalNoHintSolves'])result[field]=Math.max(a[field]||0,b[field]||0);
    if(a.weeklyXpWeekStart===b.weeklyXpWeekStart)result.weeklyXp=Math.max(a.weeklyXp||0,b.weeklyXp||0);
    for(const field of ['mockHistory','reflectionHistory']){
      const list=[...(a[field]||[]),...(b[field]||[])];
      if(field==='mockHistory'){
        result[field]=[...new Map(list.map(x=>[x.id||JSON.stringify(x),x])).values()].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,200);
        continue;
      }
      result[field]=[...new Map(list.map(x=>[JSON.stringify(x),x])).values()].slice(-200);
    }
    return result;
  }
  function paint(s){
    if(s!==session)return;
    status(s.error||(!s.ready?'Connecting to Firestore…':s.pending.size?'Saving progress…':'Synced to your account'));
  }
  function apply(s,id,data,time){
    if(id==='profile'){
      const profile=mergeProfile(local(profileKey),data);
      if(!profile)return;
      if(profile.study){
        for(const key of extras){
          const value=profile.study[key];
          if(typeof value==='string')localStorage.setItem(key,value);
          else if(value===null)localStorage.removeItem(key);
        }
        delete profile.study;
      }
      localStorage.setItem(profileKey,JSON.stringify(profile));
      loadSave();
      // An optional dashboard widget must not interrupt the remaining PYQ restores.
      if(document.getElementById('mainApp')?.style.display==='block'){
        try{window.updateHomeStats?.();}
        catch(error){console.warn('Dashboard refresh failed after restore',error.name);}
      }
    }else if(id==='legacy'){
      localStorage.setItem(legacyKey,JSON.stringify(data));
    }else{
      const key=prefix(s.uid)+id.slice(4),latest=prefix(s.uid)+'latest';
      if(data===null){
        localStorage.removeItem(key);
        if(local(latest)?.key===key)localStorage.removeItem(latest);
      }else{
        localStorage.setItem(key,JSON.stringify(data.progress));
        if(time>=s.latest){
          s.latest=time;
          localStorage.setItem(latest,JSON.stringify({key,title:data.title,questions:data.questions}));
        }
      }
      refresh();
    }
  }
  function persist(s){
    try{localStorage.setItem(s.outbox,JSON.stringify([...s.pending]));}catch{}
  }
  function queue(id,data,delay=350){
    const s=session;if(!s||!s.ready||s.uid!==getUser()?.uid||s.conflicts.has(id))return;
    const text=JSON.stringify(data);
    if(new TextEncoder().encode(text).length>=950000){
      s.error='This save is too large for cloud sync. Kept on this device.';paint(s);return;
    }
    if(s.pending.get(id)?.data===text||(!s.pending.has(id)&&s.values.get(id)===text))return;
    s.pending.set(id,{data:text,base:s.versions.get(id)||'',revision:crypto.randomUUID()});
    persist(s);paint(s);clearTimeout(s.timers.get(id));
    s.timers.set(id,setTimeout(()=>flush(s,id),delay));
  }
  async function flush(s,id){
    if(s!==session||!s.ready||s.busy.has(id)||!s.pending.has(id))return;
    const item=s.pending.get(id),ref=s.col.doc(id);s.busy.add(id);
    try{
      const remote=await firebase.firestore().runTransaction(async tx=>{
        const doc=await tx.get(ref),current=doc.data();
        if(current?.revision===item.revision)return null;
        if((current?.revision||'')!==item.base)return current||{};
        tx.set(ref,{data:item.data,revision:item.revision,updated:firebase.firestore.FieldValue.serverTimestamp()});
        return null;
      });
      if(session!==s)return;
      if(remote){
        s.error='A newer save exists on another device. Reopen the paper to use it.';
        s.conflicts.add(id);s.pending.delete(id);
        if(remote.data){
          s.values.set(id,remote.data);s.versions.set(id,remote.revision);
          apply(s,id,JSON.parse(remote.data),remote.updated.toMillis());
        }
      }else{
        s.values.set(id,item.data);s.versions.set(id,item.revision);
        if(s.pending.get(id)===item)s.pending.delete(id);
        else if(s.pending.has(id))s.pending.get(id).base=item.revision;
        if(!s.conflicts.size)s.error='';
      }
      persist(s);
    }catch(e){
      s.error='Saved on this device · Cloud sync pending';
      if(session===s) s.timers.set(id,setTimeout(()=>flush(s,id),30000));
    }finally{
      s.busy.delete(id);paint(s);
      if(s.pending.has(id)&&s.pending.get(id)!==item)flush(s,id);
    }
  }
  function connect(user){
    if(user?.isAnonymous)guestUid=user.uid;
    if(session&&session.uid===user?.uid&&!user.isAnonymous&&!session.failed)return session.started;
    stop?.();stop=null;session=null;
    if(!user||user.isAnonymous){status('Saved on this device · Sign in to sync');return;}
    const uid=user.uid,outbox='study:pending:'+uid;
    for(const key of [legacyKey,...extras]){
      const value=localStorage.getItem(prefix(uid)+'archive:'+key);
      if(value!==null&&localStorage.getItem(key)===null)localStorage.setItem(key,value);
    }
    const s=session={uid,outbox,ready:false,latest:0,versions:new Map(),values:new Map(),timers:new Map(),
      pending:new Map(local(outbox,[])),busy:new Set(),conflicts:new Set(),
      col:firebase.firestore().collection('students').doc(uid).collection('progress')};
    paint(s);
    const localPaper=[uid,guestUid].filter(Boolean).map(owner=>{
      const last=local(prefix(owner)+'latest');
      return last&&{title:last.title,questions:last.questions,progress:local(last.key),id:'pyq_'+last.key.split(':').pop()};
    }).find(x=>x?.progress);
    guestUid=null;
    let resolve;
    s.started=new Promise(r=>resolve=r);
    stop=s.col.onSnapshot({includeMetadataChanges:true},snapshot=>{
      if(session!==s||snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
      try{
        const first=!s.ready;
        for(const doc of snapshot.docs){
          const {data,revision,updated}=doc.data(),id=doc.id;
          if(s.versions.get(id)===revision||s.pending.has(id))continue;
          const active=document.getElementById('visualPracticeDialog');
          if(active?.open&&active.dataset.attempt===id&&id.startsWith('pyq_')&&local(prefix(uid)+id.slice(4))){
            s.conflicts.add(id);s.error='A newer save is available. Close and reopen this paper to continue.';
          }
          s.versions.set(id,revision);s.values.set(id,data);
          apply(s,id,JSON.parse(data),updated.toMillis());
        }
        if(first){
          s.ready=true;s.failed=false;if(!s.conflicts.size)s.error='';
          for(const id of s.pending.keys())flush(s,id);
          if(localPaper&&!s.values.has(localPaper.id)&&!s.pending.has(localPaper.id)){
            apply(s,localPaper.id,localPaper,Date.now());queue(localPaper.id,localPaper,0);
          }
          if(!s.pending.has('profile')&&local(profileKey)?.explorerName&&local(profileKey).explorerName!=='Explorer')queue('profile',profileData());
          if(!s.values.has('legacy')&&local(legacyKey))queue('legacy',local(legacyKey));
          resolve(true);
        }
        paint(s);
      }catch(e){s.failed=true;
        s.error=e.name==='QuotaExceededError'?'Browser storage full. Free some space and retry sync.':'Unable to restore progress on this browser';
        paint(s);resolve(false);}
    },error=>{
      if(session!==s)return;
      s.ready=false;s.failed=true;
      s.error=error.code==='permission-denied'
        ?'Device verification or account access failed. Saved locally.'
        :'Cloud sync unavailable · Saved locally';
      paint(s);resolve(false);
    });
    return s.started;
  }
  function flushAll(){if(session)for(const id of session.pending.keys())flush(session,id);}
  window.addEventListener('online',()=>{if(session?.failed)connect(getUser());else flushAll();});
  window.addEventListener('storage',event=>{
    if(event.key==='study:logout'){
      window.__switchingPlayer=true;
      location.reload();
    }
  });
  window.addEventListener('pagehide',flushAll);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flushAll();});
  window.studySync={
    canSave(key){
      if(!session)return true;
      const id='pyq_'+key.split(':').pop();
      if(!key.startsWith(prefix(session.uid))||session.conflicts.has(id)){
        status('A newer session is available. Close and reopen this paper to continue.');
        return false;
      }
      return true;
    },
    begin(key){
      const id='pyq_'+key.split(':').pop();
      if(session?.conflicts.delete(id)&&!session.conflicts.size)session.error='';
      return id;
    },
    paper(key,title,questions,progress){
      if(!session||!key.startsWith(prefix(session.uid)))return;
      if(!session.ready){
        paint(session);
        const current=session;
        current.started.then(ok=>{if(ok&&current===session&&!current.values.has('pyq_'+key.split(':').pop()))window.studySync.paper(key,title,questions,progress);});
        return;
      }
      queue('pyq_'+key.split(':').pop(),progress?{title,questions,progress}:null);
      paint(session);
    },
    profile(){if(!window.__switchingPlayer&&state.explorerName!=='Explorer')queue('profile',profileData(),1000);},
    legacy(){queue('legacy',local(legacyKey,{}));},
    async signin(button){
      button.disabled=true;
      let phase='authentication';
      try{
        if(!window.firebase?.auth){status('Sign-in is offline. Reconnect and refresh the page.');return;}
        if(!linked()){
          const result=await linkAccountWithGoogle();
          if(result.status==='cancelled')return;
        }
        phase='sync';
        if(!linked())throw new Error('Account unavailable');
        const account=getUser();
        const ready=await Promise.race([connect(account),new Promise(r=>setTimeout(()=>r(false),15000))]);
        if(!ready){
          if(session&&!session.ready&&!session.failed){
            session.failed=true;session.error='Still waiting for cloud progress. Saved locally.';paint(session);
          }
          return;
        }
        phase='home';
        refreshLoginPanelDisplay();refresh();
        if(button.id==='introGoogle'){
          if(state.explorerName&&state.explorerName!=='Explorer')startApp();
          else {
            status('Google connected. Enter a name and start your expedition.');
            document.getElementById('explorerNameInput').focus();
          }
        }
      }catch(e){
        const code=/^(auth|app|firestore)\/[a-z-]+$/.test(e?.code)?e.code:'unknown';
        console.warn('[Expedition] Google sign-in',phase,code);
        if(linked()){
          if(phase==='home'){
            status('Signed in. Reload the page to reopen your dashboard.');
          }else{
            if(session){session.failed=true;session.error='Progress sync interrupted.';}
            status('Signed in. Progress sync interrupted. Retry sync or reload. ('+code+')');
          }
          return;
        }
        status(({
          'auth/account-exists-with-different-credential':'Use the existing sign-in method for this email.',
          'auth/popup-blocked':'Allow pop-ups for this site, then try Google again.',
          'auth/network-request-failed':'Check your connection and try Google again.',
          'auth/too-many-requests':'Too many sign-in attempts. Wait before trying again.',
          'auth/unauthorized-domain':'Sign-in is unavailable on this domain. Open expedition-11.pages.dev.',
          'auth/user-disabled':'This account is disabled. Contact the site administrator.'
        })[code]||'Google sign-in failed ('+code+'). Reopen Google and choose the alternate sign-in button.');
      }
      finally{button.disabled=false;}
    },
    refresh(){if(session)paint(session);else status('Saved on this device');},
    async signout(button){
      if(!linked()||!confirm('Sign out of Expedition 11 on this device? You can then choose another Google account.'))return;
      button.disabled=true;
      try{await confirmSwitchPlayer();}finally{button.disabled=false;}
    },
    switchPlayer(uid){
      if(!uid)return;
      for(const key of [legacyKey,...extras]){
        const value=localStorage.getItem(key);
        if(value!==null){
          try{localStorage.setItem(prefix(uid)+'archive:'+key,value);}catch{}
          localStorage.removeItem(key);
        }
      }
    },
    async drain(){
      const s=session;
      if(!s)return true;
      const until=Date.now()+4500;
      flushAll();
      while(s.pending.size&&Date.now()<until&&!s.failed){
        await new Promise(resolve=>setTimeout(resolve,75));
      }
      return s.ready&&!s.pending.size&&!s.error;
    }
  };
  if(window.firebase?.auth&&window.firebase?.firestore){
    auth=firebase.auth();
    auth.onIdTokenChanged(user=>connect(user));
  }
})();
