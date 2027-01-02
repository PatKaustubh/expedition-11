/* JEE workspace controls. Uses the existing curriculum, quiz and audio engines. */
(function () {
  const icons = {
    math: '<path d="M4 19 19 4M5 4h6v6M13 14h7M16.5 10.5v7"/>',
    physics: '<circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>',
    chemistry: '<path d="M9 3h6M10 3v7L5 19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2l-5-9V3M8 15h8"/>',
    sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9a5 5 0 0 1 0 6M19 6a9 9 0 0 1 0 12"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    book: '<path d="M3 5c4-1 7 0 9 2 2-2 5-3 9-2v14c-4-1-7 0-9 2-2-2-5-3-9-2zM12 7v14"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'
  };
  const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
  const subjects = [
    { id: 'math', name: 'Mathematics', detail: 'Algebra, calculus & geometry' },
    { id: 'physics', name: 'Physics', detail: 'Mechanics, waves & electricity' },
    { id: 'chemistry', name: 'Chemistry', detail: 'Physical, organic & inorganic' }
  ];
  let track = 'main', librarySubject = 'math', libraryMode = 'chapters', query = '', selectedYear = '', requestId = 0;
  let localBankPromise;
  let archiveFilter = 'all', archivePages = [], archiveQuestions = [];
  function loadLocalBank() {
    if (!localBankPromise) localBankPromise = fetch('/jee-practice-bank.json')
      .then(r => { if (!r.ok) throw new Error('Practice bank unavailable'); return r.json(); })
      .catch(() => { localBankPromise = null; return {}; });
    return localBankPromise;
  }
  try { track = localStorage.getItem('jeeTrack') === 'advanced' ? 'advanced' : 'main'; } catch (_) {}
  const trackName = () => track === 'advanced' ? 'JEE Advanced' : 'JEE Main';
  const el = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const art = '<svg class="hub-art" viewBox="0 0 240 200" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="1.4"><circle cx="132" cy="94" r="74"/><circle cx="132" cy="94" r="55"/><circle cx="132" cy="94" r="35"/><path d="M41 94h182M132 5v178M66 28l132 132M66 160 198 28"/><path d="m89 116 24-27 18 13 34-42" stroke-width="3"/><circle cx="113" cy="89" r="4" fill="currentColor"/><circle cx="165" cy="60" r="5" fill="currentColor"/></g></svg>';

  function setTrack(value) {
    track = value === 'advanced' ? 'advanced' : 'main';
    if (['papers','mainpaper'].includes(libraryMode))
      libraryMode = track === 'advanced' ? 'papers' : 'mainpaper';
    try { localStorage.setItem('jeeTrack', track); } catch (_) {}
    refreshJeeHub();
    if (el('jeeLibraryDialog')?.open) { requestId++; renderLibrary(); }
  }
  function switchStandard(value) {
    if ((state.standard || '11') !== value) switchClass();
    refreshJeeHub();
    if (el('jeeLibraryDialog')?.open) renderLibrary();
  }
  function trackButtons() {
    return '<div class="hub-segment" aria-label="Exam track">' +
      ['main','advanced'].map(t => '<button type="button" data-track="' + t + '" aria-pressed="' + (track === t) + '">' + (t === 'main' ? 'JEE Main' : 'JEE Advanced') + '</button>').join('') + '</div>';
  }
  function initHome() {
    const home = el('screen-home');
    if (!home || el('jeeHub')) return;
    const legacy = document.createElement('details');
    legacy.className = 'hub-legacy';
    const summary = document.createElement('summary');
    summary.textContent = 'More tools and activity';
    legacy.append(summary);
    while (home.firstChild) legacy.append(home.firstChild);
    const hub = document.createElement('section');
    hub.id = 'jeeHub';
    hub.innerHTML = '<header class="hub-heading"><div><div class="hub-kicker">EXPEDITION 11 / STUDENT WORKSPACE</div><h2>JEE practice hub</h2><p id="hubGreeting">Your study workspace</p></div>' +
      '<div class="hub-header-actions"><div class="hub-segment" aria-label="Class"><button type="button" data-class="11">Class 11</button><button type="button" data-class="12">Class 12</button></div>' +
      '<button type="button" class="install-entry hub-outline" onclick="showAppInstall()">Install app</button><button type="button" id="homeAudioToggle" class="hub-audio" aria-pressed="true">' + icon('sound') + '<span class="audio-label">Audio off</span></button></div></header>' +
      '<section class="study-strip"><div><strong data-account-title>Save your progress</strong><small data-cloud-status>Resume your PYQs on any device</small></div><button type="button" class="study-google" data-google-progress onclick="studySync.signin(this)">Continue with Google</button><button type="button" class="study-signout" data-study-signout hidden onclick="event.stopPropagation();studySync.signout(this)">Sign out</button></section>' +
      '<div class="hub-feature-grid"><div class="hub-feature"><div id="hubTrack">' + trackButtons() + '</div>' +
      '<h3 id="hubFeatureTitle">Practice for JEE Main</h3><p id="hubFeatureDesc">Build accuracy with chapter practice and focused revision.</p>' +
      '<div class="hub-feature-actions"><button type="button" class="hub-primary" data-hub-action="chapters">JEE practice sets ' + icon('arrow') + '</button>' +
      '<button type="button" class="hub-secondary" data-hub-action="pyqs">PYQs by year &amp; shift</button></div>' + art + '</div>' +
      '<aside class="hub-overview"><div class="hub-overview-icon">' + icon('target') + '</div><h3>Preparation overview</h3><p id="hubOverviewText">Your current class progress</p>' +
      '<div class="hub-metrics"><div><strong id="hubLevels">0</strong><span>Levels cleared</span></div><div><strong id="hubStreak">0</strong><span>Day streak</span></div></div>' +
      '<button type="button" class="hub-text-btn" data-hub-action="resume">Continue practice ' + icon('arrow') + '</button></aside></div>' +
      '<section id="studyPlan" aria-label="Daily study plan"></section>'+
      '<div class="hub-section-title"><div><div class="hub-kicker">CURRICULUM</div><h3>Curriculum subjects</h3><p>Browse your class chapters and levels by subject.</p></div>' +
      '<button type="button" class="hub-outline" data-hub-action="foundation">All chapters ' + icon('arrow') + '</button></div>' +
      '<div class="hub-subject-grid" id="hubSubjects"></div>' +
      '<div class="hub-challenge-card"><div><div class="hub-kicker">STUDY TOGETHER</div><h3>Challenge a classmate</h3><p>Share a short JEE Advanced set. Everyone gets the same questions.</p></div><button type="button" class="hub-primary" data-hub-action="challenge">Create challenge ' + icon('arrow') + '</button></div>' +
      '<div class="hub-section-title hub-tools-title"><div><div class="hub-kicker">REVISION</div><h3>Study tools</h3></div></div>' +
      '<div class="hub-tool-grid"><button type="button" data-hub-action="mocks">' + icon('target') + '<span><strong>JEE mock arena</strong><small>Timed tests and attempt history</small></span></button>' +
      '<button type="button" data-hub-action="mistakes">' + icon('book') + '<span><strong>Mistake bank</strong><small>Review questions you missed</small></span></button>' +
      '<button type="button" data-hub-action="formulas">' + icon('math') + '<span><strong>Formula sheets</strong><small>Quick revision by subject</small></span></button></div>';
    home.append(hub, legacy);
    hub.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.track) return setTrack(button.dataset.track);
      if (button.dataset.class) return switchStandard(button.dataset.class);
      if (button.id === 'homeAudioToggle') return AudioSys.toggleMute();
      if (button.dataset.subject) return openCurriculumSubject(button.dataset.subject);
      const action = button.dataset.hubAction;
      if (action === 'chapters' || action === 'pyqs') openJeeLibrary(action);
      if (action === 'foundation') sbNav('subjects');
      if (action === 'resume') { if (findResumeTarget()) resumePractice(); else sbNav('subjects'); }
      if (action === 'mocks') sbNav('mocks');
      if (action === 'mistakes') openMistakeBank();
      if (action === 'formulas') openFormulaSheet();
      if (action === 'challenge') showChallengeSetup();
    });
    refreshJeeHub();
  }
  const indiaDay=()=>Math.floor((Date.now()+19800000)/86400000);
  const reviewKey='pyq_due_v1';
  function reviewItems(){
    try{const list=JSON.parse(localStorage.getItem(reviewKey));return Array.isArray(list)?list:[];}catch{return [];}
  }
  function scheduleReview(q,right){
    if(!q.bankDoc||!q.id)return;
    const list=reviewItems(),today=indiaDay(),days=[1,3,7,14];
    const found=list.find(r=>r.id===q.id&&r.bank===q.bankDoc);
    if(!found){
      if(right)return;
      list.push({id:q.id,bank:q.bankDoc,start:today,step:0,due:today+1});
    }else if(found.due>today)return;
    else if(!right){found.start=today;found.step=0;found.due=today+1;}
    else if(++found.step===days.length)list.splice(list.indexOf(found),1);
    else found.due=Math.max(today+1,found.start+days[found.step]);
    try{localStorage.setItem(reviewKey,JSON.stringify(list));window.studySync?.profile();refreshPlan();}
    catch{const msg=document.querySelector('#visualPracticeDialog [data-save]');if(msg)msg.textContent='Could not save review dates.';}
  }
  async function openDuePyqs(button){
    const today=indiaDay(),batch=reviewItems().filter(r=>r.due<=today).sort((a,b)=>a.due-b.due).slice(0,5);
    if(!batch.length)return refreshPlan();
    button.disabled=true;
    try{
      const qs=await Promise.all(batch.map(async r=>{
        if(!/^[a-zA-Z0-9_]+$/.test(r.bank))throw Error();
        const doc=await fetchExpandedPyqDoc(r.bank);
        const q=doc?.questions?.find(q=>q.id===r.id);
        if(!q)throw Error();
        return {...q,bankDoc:r.bank};
      }));
      runVisualPractice(qs,'Spaced review · '+new Date(today*86400000).toISOString().slice(0,10));
    }catch{button.textContent='Reconnect and retry PYQ review';}
    finally{button.disabled=false;}
  }
  function refreshPlan(){
    const box=el('studyPlan');if(!box)return;
    const rows=getActiveData().flatMap(sub=>sub.chapters.map(ch=>{
      const scores=Object.values(state.progress[ch.id]?.stars||{});
      const earned=scores.reduce((n,v)=>n+Math.min(3,Number(v)||0),0);
      return {sub,ch,earned,attempted:scores.length,ratio:scores.length?earned/(3*scores.length):0};
    }));
    if(!rows.length)return;
    const weak=rows.filter(r=>r.attempted&&r.ratio<1).sort((a,b)=>a.ratio-b.ratio);
    const fresh=rows.filter(r=>!r.attempted);
    const target=weak[0]||fresh[indiaDay()%fresh.length]||rows.slice().sort((a,b)=>a.earned-b.earned)[0];
    const due=getDueRevisionItems().length;
    const scheduled=reviewItems().sort((a,b)=>a.due-b.due),ready=scheduled.filter(r=>r.due<=indiaDay()).length;
    const reminder=ready?'<button class="hub-primary" data-pyq-due>Review missed PYQs · '+ready+' due</button>':scheduled.length?'<p>Next PYQ review · '+new Date(scheduled[0].due*86400000).toISOString().slice(0,10)+'</p>':'';
    const total=TOTAL_LEVELS*3;
    const pct=Math.round(100*rows.reduce((n,r)=>n+r.earned,0)/(total*rows.length));
    box.innerHTML='<div class="hub-kicker">TODAY · CLASS '+esc(state.standard||'11')+'</div><h3>Your study plan</h3>'+
      '<div class="plan-grid"><button data-revise><b>01 · Recall</b><span>'+due+' due for review</span><small>Days 1, 3, 7 and 14</small></button>'+
      '<button data-focus><b>02 · '+(weak.length?'Improve':'Practice')+'</b><span>'+esc(target.ch.name)+'</span><small>'+esc(target.sub.name)+' · '+(target.attempted?Math.round(target.ratio*100)+'% of attempted stars':'Try your first level')+'</small></button>'+
      '<button data-india><b>03 · India daily</b><span>5 Advanced questions</span><small>Challenge friends &amp; view ranks</small></button></div>'+
      reminder+'<details><summary>Chapter mastery · '+pct+'% of course stars</summary><p>Stars earned across all levels in this class. This measures practice progress, not predicted exam marks.</p>'+
      rows.map((r,i)=>'<button data-topic="'+i+'"><span>'+esc(r.sub.name)+' · '+esc(r.ch.name)+'</span><progress max="'+total+'" value="'+r.earned+'"></progress><small>'+r.earned+' / '+total+'</small></button>').join('')+'</details>';
    function launch(r){setBodyThemeClass(r.sub.theme);state.curSubj=r.sub;state.curChap=r.ch;loadLevels();}
    box.querySelector('[data-focus]').onclick=()=>launch(target);
    box.querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>launch(rows[b.dataset.topic]));
    if(ready)box.querySelector('[data-pyq-due]').onclick=e=>openDuePyqs(e.currentTarget);
    box.querySelector('[data-revise]').onclick=openRevisionQueueModal;
    box.querySelector('[data-india]').onclick=()=>indiaBoard();
  }
  async function indiaBoard(result){
    const day=result?.day??indiaDay(),dialog=challengeDialog();
    dialog.setAttribute('aria-label','India daily challenge');
    dialog.innerHTML='<div class="library-shell">'+challengeHeader('India daily challenge')+
      '<p>Five JEE Advanced 2025 questions · New set at midnight IST.</p>'+
      '<div class="library-filters"><button class="hub-primary" data-play>Play today’s set</button></div>'+
      '<p role="status" data-note></p><h3>Community leaderboard</h3><p>Top 100 submissions. Ties share a rank. Scores are self-reported, not official JEE ranks.</p><ol class="daily-board"></ol></div>';
    bindChallengeClose(dialog);openChallengeDialog(dialog);
    const play=dialog.querySelector('[data-play]'),note=dialog.querySelector('[data-note]'),list=dialog.querySelector('ol');
    play.onclick=async()=>{
      play.disabled=true;
      try{
        const today=indiaDay(),all=await getAdvancedManifest();
        const pool=all.filter(q=>q.subject===['math','physics','chemistry'][today%3]&&q.answer&&!q.gradingReview);
        if(pool.length<5)throw Error();
        const set=Array.from({length:5},(_,i)=>pool[(Math.floor(today/3)*5+i)%pool.length]);
        if(!play.isConnected||!dialog.open)return;
        dialog.close();runAdvancedPractice(set,readAdvancedSeen(),{...makeChallengeInfo(set),day:today});
      }catch{note.textContent='Could not load the questions. Try again online.';}finally{play.disabled=false;}
    };
    const user=window.firebase?.auth?.()?.currentUser;
    if(!user||user.isAnonymous){note.textContent='Play as a guest or sign in to view and submit scores.';return;}
    try{
      const db=firebase.firestore(),base=db.collection('dailyBoards').doc(String(day));
      const claim=base.collection('claims').doc(user.uid),scores=base.collection('scores');
      if(result){
        if(day!==indiaDay())note.textContent='The day has ended. Your practice score is still available to share.';
        else await db.runTransaction(async tx=>{
          const prior=await tx.get(claim);
          if(prior.exists)return;
          const entry=scores.doc();
          tx.set(claim,{entry:entry.id});
          tx.set(entry,{score:result.score,day});
        });
      }
      const [own,top]=await Promise.all([claim.get(),scores.orderBy('score','desc').limit(100).get()]);
      const id=own.data()?.entry;
      if(id){
        const ownScore=(await scores.doc(id).get()).data()?.score;
        note.textContent='Your submitted score · '+ownScore+'/5. Only your first submission counts.';
      }
      if(top.empty)list.textContent='No submissions yet today.';
      let last=-1,rank=0;
      top.docs.forEach((doc,i)=>{
        const score=doc.data().score;
        if(score!==last){rank=i+1;last=score;}
        const row=document.createElement('li');
        row.textContent='#'+rank+'   '+(id===doc.id?'You':'Explorer '+doc.id.slice(-6))+' · '+score+'/5';list.append(row);
      });
    }catch{note.textContent='Leaderboard unavailable. Reopen when online to check your submission.';}
  }
  function refreshJeeHub() {
    if (!el('jeeHub')) return;
    window.studySync?.refresh();
    refreshPlan();
    el('hubTrack').innerHTML = trackButtons();
    el('hubFeatureTitle').textContent = 'Practice for ' + trackName();
    el('hubFeatureDesc').textContent = track === 'advanced'
      ? 'Practice original JEE Advanced papers by subject and year.'
      : 'Build accuracy with chapter practice and focused revision.';
    el('hubGreeting').textContent = 'Welcome back, ' + (state.explorerName || 'Explorer') + ' · Class ' + (state.standard || '11');
    document.querySelectorAll('#jeeHub [data-class]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.class === (state.standard || '11'))));
    let cleared = 0, total = 0;
    const data = getActiveData();
    el('hubSubjects').innerHTML = subjects.map(sub => {
      const curriculum = data.find(s => s.id === sub.id);
      const chapters = curriculum?.chapters || [];
      let done = 0;
      chapters.forEach(ch => { done += Math.min(TOTAL_LEVELS, Math.max(0, ((state.progress[ch.id] || {}).maxUnlocked || 1) - 1)); });
      const max = chapters.length * TOTAL_LEVELS;
      cleared += done; total += max;
      const percent = max ? Math.round(done * 100 / max) : 0;
      return '<button type="button" class="hub-subject" data-subject="' + sub.id + '"><span class="hub-subject-icon">' + icon(sub.id) + '</span>' +
        '<span class="hub-subject-arrow">' + icon('arrow') + '</span><strong>' + sub.name + '</strong><small>' + sub.detail + '</small>' +
        '<span class="hub-subject-meta"><span>' + chapters.length + ' chapters</span><span>' + percent + '%</span></span>' +
        '<span class="hub-progress"><span style="width:' + percent + '%"></span></span></button>';
    }).join('');
    el('hubLevels').textContent = cleared;
    el('hubStreak').textContent = state.streak || 0;
    el('hubOverviewText').textContent = total ? Math.round(cleared * 100 / total) + '% of class levels cleared' : 'No curriculum loaded';
    AudioSys.updateMuteLabel();
  }
  window.refreshJeeHub = refreshJeeHub;

  function ensureDialog() {
    if (el('jeeLibraryDialog')) return;
    const dialog = document.createElement('dialog');
    dialog.id = 'jeeLibraryDialog';
    dialog.className = 'jee-library';
    dialog.innerHTML = '<div class="library-shell"><header class="library-header"><div><div class="hub-kicker">JEE WORKSPACE</div><h2>Practice library</h2></div>' +
      '<button type="button" class="hub-outline" data-lib-close aria-label="Close practice library">Close ×</button></header>' +
      '<div class="library-controls"><div id="libraryTrack">' + trackButtons() + '</div>' +
      '<div class="hub-segment"><button type="button" data-mode="mainpaper">JEE Main</button><button type="button" data-mode="papers">JEE Advanced</button><button type="button" data-mode="chapters">Chapter practice</button><button type="button" data-mode="pyqs">Legacy archive</button></div>' +
      '<div class="hub-segment"><button type="button" data-class="11">Class 11</button><button type="button" data-class="12">Class 12</button></div></div>' +
      '<div class="study-account"><button type="button" class="study-google" data-google-progress onclick="studySync.signin(this)">Continue with Google</button><button type="button" class="study-signout" data-study-signout hidden onclick="event.stopPropagation();studySync.signout(this)">Sign out</button><small data-cloud-status>Save progress across devices</small></div>'+
      '<div id="librarySubjects"  class="library-subjects"></div><div id="libraryContent"></div></div>';
    document.body.append(dialog);
    dialog.addEventListener('click', event => {
      if (event.target === dialog) { dialog.close(); return; }
      const b = event.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-lib-close')) return dialog.close();
      if (b.dataset.track) return setTrack(b.dataset.track);
      if (b.dataset.class) return switchStandard(b.dataset.class);
      if (b.dataset.mode) { libraryMode = b.dataset.mode; if (libraryMode === 'papers' || libraryMode === 'mainpaper') { track = libraryMode === 'papers' ? 'advanced' : 'main'; try { localStorage.setItem('jeeTrack', track); } catch (_) {} refreshJeeHub(); } requestId++; return renderLibrary(); }
      if (b.dataset.libSubject) { mixedEntry=false; librarySubject = b.dataset.libSubject; selectedYear = ''; query = ''; requestId++; return renderLibrary(); }
      if (b.hasAttribute('data-start-main')) return startMainPractice();
      if (b.hasAttribute('data-start-visual')) return startVisualPractice();
      if (b.hasAttribute('data-view-main-pages')) {
        dialog.close();
        el('pyqViewerModal').classList.add('jee-practice-session');
        return renderPyqViewer('JEE Main source pages · ' + librarySubject + ' · ' + mainYear,
          mainPages.map(p => ({ ...p, subject: librarySubject, year: Number(mainYear) })));
      }
      if (b.dataset.chapter) return launchChapter(b.dataset.chapter, b);
      if (b.hasAttribute('data-start-pyq')) return launchPyq();
      if (b.hasAttribute('data-view-records')) {
        dialog.close(); return renderArchiveReview(0);
      }
      if (b.hasAttribute('data-view-pages')) {
        dialog.close();
        el('pyqViewerModal').classList.add('jee-practice-session');
        return renderPyqViewer('PYQ reference · ' + librarySubject + ' · ' + selectedYear,
          archivePages.map(p => ({ ...p, subject: librarySubject, year: selectedYear })));
      }
    });
    dialog.addEventListener('close', () => { requestId++; });
  }
  let mixedEntry = false;
  function openJeeLibrary(mode = 'chapters', subject = 'math') {
    ensureDialog();
    mixedEntry = mode === 'mixed';
    if(mixedEntry){track='main';mainYear='2026';refreshJeeHub();}
    libraryMode = mode === 'foundation' ? 'chapters' : track === 'advanced' ? 'papers' : 'mainpaper';
    librarySubject = subjects.some(s => s.id === subject) ? subject : 'math';
    query = ''; selectedYear = ''; archiveFilter = 'all'; requestId++;
    renderLibrary();
    showLastPaper();window.studySync?.refresh();
    if (!el('jeeLibraryDialog').open) el('jeeLibraryDialog').showModal();
  }
  window.openJeeLibrary = openJeeLibrary;
  function renderLibrary() {
    const dialog = el('jeeLibraryDialog');
    if (!dialog) return;
    el('libraryTrack').innerHTML = trackButtons();
    dialog.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === libraryMode)));
    dialog.querySelectorAll('[data-class]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.class === (state.standard || '11')));
      b.hidden = libraryMode !== 'chapters';
    });
    el('librarySubjects').innerHTML = subjects.map(s => '<button type="button" data-lib-subject="' + s.id + '" aria-pressed="' + (s.id === librarySubject) + '">' + icon(s.id) + s.name + '</button>').join('');
    const content = el('libraryContent');
    if (libraryMode === 'mainpaper') { renderMainLibrary(); return; }
    if (libraryMode === 'papers') { renderAdvancedLibrary(); return; }
    if (libraryMode === 'pyqs') { renderPyqLibrary(); return; }
    content.innerHTML = '<div class="library-filters"><label>Search chapters<input id="librarySearch" type="search" placeholder="Search by chapter name" value="' + esc(query) + '"></label>' +
      '<label>Questions<select id="libraryCount"><option>5</option><option selected>10</option><option>20</option></select></label></div>' +
      '<p class="library-note">Foundation questions · Class ' + esc(state.standard || '11') + ' practice sets</p><div id="libraryRows"></div>';
    el('librarySearch').addEventListener('input', e => { query = e.target.value; renderChapterRows(); });
    renderChapterRows();
  }
  function renderChapterRows() {
    const rows = el('libraryRows');
    if (!rows) return;
    const sub = getActiveData().find(s => s.id === librarySubject);
    const chapters = (sub?.chapters || []).filter(c => c.name.toLowerCase().includes(query.trim().toLowerCase()));
    rows.innerHTML = chapters.length ? chapters.map(c => {
      const cleared = Math.min(TOTAL_LEVELS, Math.max(0, ((state.progress[c.id] || {}).maxUnlocked || 1) - 1));
      return '<div class="library-row"><div><strong>' + esc(c.name) + '</strong><small>' + cleared + ' / ' + TOTAL_LEVELS + ' levels cleared</small></div>' +
        '<button type="button" class="hub-outline" data-chapter="' + esc(c.id) + '">Practice ' + icon('arrow') + '</button></div>';
    }).join('') : '<p class="library-empty">No chapters match your search.</p>';
  }
  async function launchChapter(id, button) {
    const sub = getActiveData().find(s => s.id === librarySubject);
    const chapter = sub?.chapters.find(c => c.id === id);
    if (!chapter) return;
    const count = Number(el('libraryCount')?.value || 10);
    const current = ++requestId;
    button.disabled = true; button.textContent = 'Loading…';
    try {
      const tier = track === 'advanced' ? 'advanced' : 'intermediate';
      const valid=await subjectPractice(chapter.id,track==='advanced'?15:1,count,true);
      if (current !== requestId || !el('jeeLibraryDialog').open) return;
      for(const q of valid)q.subjectName=sub.name;
      if (!valid.length) throw new Error('No ' + tier + ' set is available for this chapter yet.');
      el('jeeLibraryDialog').close();
      el('pyqViewerModal').classList.add('jee-practice-session');
      startPyqQuiz('Foundation · ' + sub.name + ' · ' + chapter.name + ' · ' + valid.length + ' practice questions', valid);
    } catch (error) {
      if (current !== requestId) return;
      button.disabled = false; button.textContent = 'Practice';
      showLibraryMessage(error.message || 'Could not load this set. Please try again.');
    }
  }
  function showLibraryMessage(message) {
    let msg = el('libraryMessage');
    if (!msg) { msg = document.createElement('p'); msg.id = 'libraryMessage'; msg.className = 'library-note'; el('libraryContent').prepend(msg); }
    msg.textContent = message;
  }
  let mainSource = [], mainPages = [], mainYear = '2026', advancedYear = '2026', visualSet = [];
  const expandedYears = [2023, 2024, 2025, 2026];
  function yearOptions(years, selected) {
    return years.map(y => '<option value="' + y + '"' + (String(y) === selected ? ' selected' : '') + '>' + y + '</option>').join('');
  }
  function showPaperPreview(panel,row,subject){
    const url=new URL(row.files[subject]||row.files.full);
    if(!panel.classList.contains('paper-reader')){
      const open=()=>{
        el('jeeLibraryDialog').close();
        const reader=document.createElement('dialog');reader.className='jee-library paper-session';
        reader.innerHTML='<div class="library-shell"><header class="library-header"><h2>'+esc(row.title)+'</h2><button class="hub-outline">Close ×</button></header><div class="paper-reader"></div></div>';
        document.body.append(reader);reader.querySelector('button').onclick=()=>reader.close();reader.onclose=()=>reader.remove();
        showPaperPreview(reader.querySelector('.paper-reader'),row,subject);reader.showModal();
      };
      if(panel.id==='scanStatus')return open();
      panel.innerHTML='<p>PDF · Self-check with the source paper</p><button class="hub-primary">Open full-screen paper</button>';
      panel.querySelector('button').onclick=open;return;
    }
    if(url.protocol!=='https:')return;
    panel.innerHTML='<p>Publisher PDF · Self-check your answers. The source may include worked solutions.</p><textarea aria-label="Your answers" placeholder="Record answers here while practising" style="width:100%;margin:8px 0"></textarea><iframe title="Exam paper" style="width:100%;height:55vh;border:0"></iframe><a target="_blank" rel="noopener noreferrer">Open paper separately</a>';
    panel.querySelector('iframe').src=url.href;panel.querySelector('a').href=url.href;
    const notes=panel.querySelector('textarea'),key='notes-'+url.pathname;
    try{notes.value=localStorage.getItem(key)||'';}catch{}
    notes.oninput=()=>{try{localStorage.setItem(key,notes.value);}catch{}};
  }
  async function convertedPractice(panel,row,bank,scope,current) {
    const entry=bank?.[row.title];
    panel.textContent='Original paper only · Self-check';
    if(!entry)return;
    const ids=Object.keys(entry.subjects).filter(s=>scope==='full'||s===scope);
    if(!ids.length)return;
    panel.textContent='Loading questions…';
    const docs=await Promise.all(ids.map(s=>fetchExpandedPyqDoc(entry.key+'_'+s)));
    if(current!==requestId||!panel.isConnected)return;
    const qs=docs.flatMap((d,i)=>(d?.questions||[]).map(q=>({...q,bankDoc:entry.key+'_'+ids[i]})));
    if(!qs.length){panel.textContent='Questions unavailable. Try the original paper.';return;}
    const total=(qs[0].year>=2025?25:30)*(scope==='full'?3:1);
    panel.setAttribute('aria-live','polite');
    panel.innerHTML='<p>'+qs.length+' of '+total+' questions · '+qs.filter(q=>q.answer&&!q.gradingReview).length+' graded · '+(entry.publisher==='ALLEN'?'ALLEN · ':entry.memory?'Memory-based paper · ':'')+(entry.nta?(qs[0].solutionSteps?'NTA key and worked solutions':qs[0].solutionReference?'NTA key · Paper Path solutions':'NTA answer key · AI explanations on request'):'Publisher answers and solutions')+'</p><button type="button" class="hub-primary">Attempt questions</button>';
    panel.querySelector('button').onclick=()=>{el('jeeLibraryDialog').close();runVisualPractice(qs,row.title);};
  }
  async function scanPicker(year,subject,current) {
    const [index,extra,supplements,bank]=await Promise.all(['scanIndex','paperExtras','ntaSupplements','convertedIndex'].map(k=>fetchExpandedPyqDoc(k)));
    if(current!==requestId)return;
    const rows=[...(index[year]||[]),...[...(extra[year]||[]),...(supplements[year]||[])].map(r=>({...r,subjects:Object.keys(r.files)}))], panel=el('mainYearContent');
    if(!rows.length){panel.textContent='Shifts unavailable. Please retry.';return;}
    panel.innerHTML='<div class="library-filters"><label>Exam shift<select id="scanShift">'+rows.map((r,i)=>'<option value="'+i+'">'+esc(r.title)+(r.files?' · PDF':'')+'</option>').join('')+'</select></label><label>Practice<select id="scanSubject"></select></label></div><p></p><div id="gradedScan"></div><p></p><button class="hub-primary" id="openScan">Original paper</button> <button class="hub-outline" id="oldBank">Original archive</button><p role="status" id="scanStatus"></p>';
    const row=()=>rows[Number(el('scanShift').value)];
    const change=()=>{el('scanStatus').replaceChildren();el('scanSubject').innerHTML=row().subjects.map(id=>'<option value="'+id+'" '+(subject===id?'selected':'')+'>'+esc(subjects.find(s=>s.id===id)?.name||'Full paper')+'</option>').join('');};
    function refresh(){
      el('scanStatus').replaceChildren();
      const panel=document.createElement('div');
      el('gradedScan').replaceChildren(panel);
      convertedPractice(panel,row(),bank,el('scanSubject').value,current);
    }
    el('scanShift').onchange=()=>{
      change();
      if(row().subjects.includes('full')&&bank?.[row().title]){
        for(const id of Object.keys(bank[row().title].subjects)){
          el('scanSubject').add(new Option(subjects.find(s=>s.id===id)?.name||id,id));
        }
      }
      if(!row().subjects.includes('full') && bank?.[row().title])el('scanSubject').add(new Option('All subjects','full'));
      refresh();
    };
    el('scanSubject').onchange=refresh;el('scanShift').onchange();
    el('oldBank').onclick=()=>{libraryMode='pyqs';selectedYear=String(year);renderLibrary();};
    el('openScan').onclick=async()=>{
      if(row().files)return showPaperPreview(el('scanStatus'),row(),subject);
      if(el('scanSubject').value==='full'&&!row().subjects.includes('full')){
        el('scanStatus').textContent='Choose one subject to view its original pages.';return;
      }
      const originalScope=()=>row().subjects.includes('full')?'full':el('scanSubject').value;
      const k=row().key+'_'+originalScope();
      const doc=await fetchExpandedPyqDoc(k);
      if(current!==requestId||k!==row().key+'_'+originalScope())return;
      if(!doc.pages?.length){el('scanStatus').textContent='Could not load pages. Please retry.';return;}
      el('jeeLibraryDialog').close();
      const dlg=document.createElement('dialog');dlg.className='jee-library paper-session';document.body.append(dlg);
      dlg.innerHTML='<div class="library-shell"><header class="library-header"><h2>'+esc(doc.title)+'</h2><button class="hub-outline" data-dismiss>Close ×</button></header><div class="library-filters"><button class="hub-outline" data-back>Previous</button><span data-counter></span><button class="hub-outline" data-forward>Next</button><label>Reveal page<input type="range" min="5" max="100" value="20"></label></div><textarea aria-label="Your answers" placeholder="Record your answers here before revealing the solution" style="width:100%;margin:10px 0"></textarea><div style="overflow:auto;background:white"><img style="display:block;width:100%;min-width:660px" alt="Scanned exam page"></div></div>';
      let page=0;const get=s=>dlg.querySelector(s),img=get('img'),slider=get('input'),notes=get('textarea');
      function reveal(){img.style.clipPath='inset(0 0 '+(100-Number(slider.value))+'% 0)';}
      function draw(){
        get('[data-counter]').textContent='Page '+(page+1)+' / '+doc.pages.length;
        get('[data-back]').disabled=page===0;get('[data-forward]').disabled=page===doc.pages.length-1;
        img.src=doc.pages[page];slider.value=20;reveal();dlg.scrollTop=0;
        try{notes.value=localStorage.getItem(k+'-notes-'+page)||'';}catch{notes.value='';}
      }
      notes.oninput=()=>{try{localStorage.setItem(k+'-notes-'+page,notes.value);}catch{}};
      slider.oninput=reveal;get('[data-back]').onclick=()=>{page--;draw();};get('[data-forward]').onclick=()=>{page++;draw();};
      get('[data-dismiss]').onclick=()=>dlg.close();dlg.onclose=()=>dlg.remove();draw();dlg.showModal();
    };
  }
  function textQuestion(q,source,buttons,zoom){
    const data=q.transcript;
    if(!data?.stem)return;
    const {stem,options,diagram,status}=data;
    const draft=status==='draft'||status==='clipped';
    const panel=document.createElement(draft?'details':'section');
    panel.className='question-transcript';
    if(draft){
      const summary=document.createElement('summary');
      summary.textContent=status==='clipped'?'Partial text · original clipped':'Text preview · unverified OCR';
      panel.append(summary);
    }
    const content=document.createElement('div');
    content.textContent=stem;
    panel.append(content);
    source.before(panel);
    if(!draft&&buttons.length===4&&options.length===4){
      buttons.forEach((button,i)=>{
        button.textContent='ABCD'[i]+'. '+options[i];
        button.classList.add('text-choice');
      });
    }else{
      options.forEach((value,i)=>{
        const line=document.createElement('div');
        line.textContent='ABCD'[i]+'. '+value;
        content.append(line);
      });
    }
    if(draft){
      const note=document.createElement('small');
      note.textContent='Use the scan for grading. Symbols and answer choices may be incomplete.';
      panel.insertBefore(note,content);
      return;
    }
    if(status==='reconstructed'){
      const note=document.createElement('small');
      note.textContent='Reconstructed from the scan and supporting material';
      panel.append(note);
    }
    const toggle=document.createElement('button');
    toggle.type='button';toggle.className='hub-outline';
    panel.append(toggle);
    function original(show){
      source.style.display=show?'block':'none';
      if(zoom)zoom.style.display=show?'':'none';
      toggle.textContent=show?'Hide original':'Show original';
      toggle.setAttribute('aria-expanded',String(show));
    }
    toggle.onclick=()=>original(source.style.display==='none');
    original(diagram);
  }
  window.arenaText=(q,holder,grid)=>{
    const img=holder.querySelector('img');
    if(img)textQuestion({...q,images:[q.questionPath]},img,grid.querySelectorAll('button.opt'));
  };

  function showRegions(container,regions,label){
    container.replaceChildren();
    for(const [src,x,y,w,h] of regions){
      const canvas=document.createElement('canvas'),image=new Image();
      canvas.width=w;canvas.height=h;canvas.style.cssText='display:block;width:100%;max-width:'+w+'px;margin:auto';
      canvas.setAttribute('aria-label',label);
      image.onload=()=>canvas.getContext('2d').drawImage(image,x,y,w,h,0,0,w,h);
      image.onerror=()=>canvas.replaceWith('Scan unavailable. Please reopen the paper.');
      image.src=src;container.append(canvas);
    }
  }
  const wholePacks=new Map();
  async function showExcerpt(container,q,range,label){
    const [offset,size]=range,url=q.images[0];
    container.textContent='Loading '+label+'…';
    try{
      if(!/^\/pyq-images\/converted\/(?:jan25-[0-4]|recovery)\.bin$/.test(url))throw Error();
      let bytes=wholePacks.get(url);
      if(!bytes){
        const response=await fetch(url,{headers:{Range:'bytes='+offset+'-'+(offset+size-1)}});
        if(!response.ok)throw Error();
        bytes=await response.blob();
        if(response.status===200){wholePacks.clear();wholePacks.set(url,bytes);}
      }
      const slice=bytes.size===size?bytes:bytes.slice(offset,offset+size);
      if(slice.size!==size)throw Error();
      const img=new Image(),src=URL.createObjectURL(new Blob([slice],{type:'image/webp'}));
      img.alt=label;
      try{img.src=src;await img.decode();container.replaceChildren(img);}
      finally{URL.revokeObjectURL(src);}
    }catch{
      const retry=document.createElement('button');retry.className='hub-outline';
      retry.textContent='Retry loading '+label;
      retry.onclick=()=>{wholePacks.delete(url);showExcerpt(container,q,range,label);};
      container.replaceChildren(retry);
    }
  }
  function addWorkedSolution(container,q) {
    if(q.solutionSteps?.length || q.reviewNote){
      const block=document.createElement('details'),summary=document.createElement('summary');
      block.style.cssText='margin:14px 0;padding:14px;background:#f4f7fc;color:#16263e;border:1px solid #b7cae5;border-radius:12px;line-height:1.65;overflow-wrap:anywhere;text-align:left';
      summary.textContent=q.reviewNote?'Answer review':q.gradingReview?'Worked solution and key discrepancy':'Worked solution';
      summary.style.cssText='font-weight:700;cursor:pointer';
      block.open=Boolean(q.answer&&!q.gradingReview);
      block.append(summary);
      if(q.gradingReview){
        const key=document.createElement('p');
        key.textContent='Published NTA key: '+q.answer+' (excluded from scoring)';
        block.append(key);
      }
      if(q.solutionSteps){
        const list=document.createElement('ol');
        list.style.paddingLeft='1.5em';
        for(const step of q.solutionSteps){
          const item=document.createElement('li');item.textContent=step;
          item.style.marginBlock='10px';list.append(item);
        }
        block.append(list);
      }
      if(q.reviewNote){
        const note=document.createElement('p');note.textContent=q.reviewNote;block.append(note);
      }
      const src=q.reviewSource||q.keySource;
      if(src?.startsWith('https://')){
        const link=document.createElement('a');
        link.href=src;link.rel='noopener noreferrer';link.target='_blank';link.style.color='#194ba0';
        link.textContent=q.reviewSource?'Compare source':'NTA final key';block.append(link);
      }
      container.append(block);
      if(q.solutionSteps)return;
    }
    if(q.questionBytes&&!q.solutionBytes)return;
    if(q.solutionBytes){
      const details=document.createElement('details'),label=document.createElement('summary'),body=document.createElement('div');
      details.className='advanced-images';label.style.cssText='cursor:pointer;color:#16263e;background:white;padding:12px';
      label.textContent=q.reviewNote?'Printed solution (may differ from review)':'View printed solution';
      details.append(label,body);container.append(details);
      details.ontoggle=()=>{if(details.open&&!body.textContent&&!body.firstChild)showExcerpt(body,q,q.solutionBytes,'solution '+q.number);};
      return;
    }
    if(q.steps?.length){
      const details=document.createElement('details');
      details.className='advanced-images';
      details.innerHTML='<summary style="cursor:pointer;color:#16263e;background:white;padding:12px">View worked solution</summary>';
      details.ontoggle=()=>{
        if(!details.open||details.querySelector('img,canvas'))return;
        if(q.stepRegions){
          const parts=document.createElement('div');details.append(parts);
          showRegions(parts,q.stepRegions,'Worked solution');return;
        }
        for(const src of q.steps){
          const img=new Image();img.alt='Printed solution for question '+q.number;img.src=src;details.append(img);
        }
      };
      container.append(details);return;
    }
    if(q.solutionReference==='https://paperpath.co.in/solutions/jee-main-2022-july-30-shift-2-solutions'){
      const link=document.createElement('a');
      link.textContent='Read worked solution · Paper Path Q'+q.solutionNumber+' ↗';
      link.href=q.solutionReference+'#:~:text=Q'+q.solutionNumber+'%20%C2%B7';
      link.target='_blank';link.rel='noopener noreferrer';link.style.cssText='display:block;margin:12px 0;color:inherit;text-decoration:underline';
      container.append(link);
    }
    if(!q.worked){
      if(!q.ntaId&&!q.images?.[0]?.startsWith('/pyq-images/shifts/'))return;
      const button=document.createElement('button'),output=document.createElement('div');
      button.className='hub-outline';button.textContent='Explain step by step with AI';
      output.className='paper-steps';output.setAttribute('role','status');
      container.append(document.createElement('br'),button,output);
      const cacheKey=paperOwner()+'solutions';
      const id=q.images[0]+'|'+q.answer;
      const cached=readAttempt(cacheKey)?.[id];
      if(typeof cached==='string'){
        button.textContent='View saved AI solution';
        button.onclick=()=>{renderPaperSolution(output,cached);button.remove();};
        return;
      }
      button.onclick=async()=>{
        button.disabled=true;output.textContent='Reading the question…';
        try{
          const res=await fetch('/api/ai-explain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'paper',image:q.images[0],key:q.answer})});
          const data=await res.json();if(!res.ok||!data.answer)throw Error();
          try{
            const recent=Object.entries(readAttempt(cacheKey)||{}).slice(-23);
            localStorage.setItem(cacheKey,JSON.stringify({...Object.fromEntries(recent),[id]:data.answer}));
          }catch{}
          if(output.isConnected){renderPaperSolution(output,data.answer);button.remove();}
        }catch{output.textContent='Could not generate a solution. Retry or review the source paper.';button.disabled=false;}
      };return;
    }
    const url=new URL(q.worked);
    if(url.protocol!=='https:'||!['static.zollege.in','image-static.collegedunia.com','www.esaral.com','cdn1.byjus.com','www.allenoverseas.com','allenwebsite-general.s3.ap-south-1.amazonaws.com','d23hiuzhfk4xdw.cloudfront.net'].includes(url.hostname))return;
    const details=document.createElement('details');
    const label=document.createElement('summary');label.textContent='View worked solution · Q'+q.number+' · '+(q.publisher?'Publisher':q.year===2023?'BYJU’S':'ALLEN');
    label.style.cssText='padding:14px 0;cursor:pointer;font-weight:700';
    const link=document.createElement('a');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open PDF separately if preview is unavailable';
    details.append(label,link);container.append(details);
    details.ontoggle=()=>{
      if(!details.open||details.querySelector('iframe'))return;
      const frame=document.createElement('iframe');frame.title='Worked solution for question '+q.number;
      frame.style.cssText='width:100%;height:58vh;border:0;background:white';frame.src=url.href;details.append(frame);
    };
  }
  async function renderMainLibrary() {
    const current = ++requestId, content = el('libraryContent');
    content.innerHTML = '<p class="library-note">Loading JEE Main archive…</p>';
    const years = [2021, 2022, ...expandedYears];
    content.innerHTML = '<div class="library-filters"><label>Exam year<select id="mainYear">' + yearOptions(years, mainYear) +
      '</select></label></div><div id="mainYearContent" class="library-note">Loading…</div>';
    el('mainYear').onchange = e => { mainYear = e.target.value; renderMainLibrary(); };
    const year = Number(mainYear), subject = librarySubject;
    if(year<2023)return scanPicker(year,subject,current);
    const [index,extra,bank] = await Promise.all(['shiftIndex','paperExtras','convertedIndex'].map(k=>fetchExpandedPyqDoc(k)));
    if (current !== requestId) return;
    const rows = [...(index[year]||[]),...(extra[year]||[])];
    const panel = el('mainYearContent');
    if (!rows.length) { panel.textContent = 'Could not load shifts. Please reopen the library.'; return; }
    panel.innerHTML = '<div class="library-filters"><label>Exam shift<select id="mainShift">' +
      rows.map((r,i)=>'<option value="'+i+'">'+esc(r.title)+(r.files?' · PDF':'')+'</option>').join('') +
      '</select></label><label>Practice<select id="mainScope"><option value="subject">Selected subject</option><option value="full">Full paper</option></select></label></div><div id="shiftStatus" role="status"></div>';
    if(mixedEntry)el('mainScope').value='full';
    let generation = 0;
    async function loadShift() {
      const token = ++generation, row = rows[Number(el('mainShift').value)];
      const status = el('shiftStatus');
      el('mainScope').parentElement.hidden=!!row.files&&!bank?.[row.title];
      if(row.files&&bank?.[row.title]){
        const panel=document.createElement('div'),original=document.createElement('button');
        original.className='hub-outline';original.textContent='Original paper';
        const preview=document.createElement('div');preview.id='scanStatus';
        original.onclick=()=>showPaperPreview(preview,row,subject);
        status.replaceChildren(panel,original,preview);
        return convertedPractice(panel,row,bank,el('mainScope').value==='full'?'full':subject,current);
      }
      if(row.files)return showPaperPreview(status,row,subject);
      status.textContent = 'Loading questions…';
      const ids = el('mainScope').value === 'full' ? ['math','physics','chemistry'] : [subject];
      const docs = await Promise.all(ids.map(id=>fetchExpandedPyqDoc(row.key+'_'+id)));
      if (current !== requestId || token !== generation) return;
      if (docs.some(d=>!d?.questions?.length)) { status.textContent='Paper unavailable. Please retry.'; return; }
      visualSet = docs.flatMap((d,i)=>d.questions.map(q=>({...q,bankDoc:row.key+'_'+ids[i]}))).sort((a,b)=>a.number-b.number);
      status.innerHTML='<p>'+visualSet.length+' questions · '+visualSet.filter(q=>q.answer&&!q.gradingReview).length+' with answer keys</p><button type="button" class="hub-primary" data-start-visual>Attempt shift</button>';
    }
    el('mainShift').onchange = el('mainScope').onchange = loadShift;
    await loadShift();
  }
  function startMainPractice() {
    if (!mainSource.length) return;
    let seen = {};
    try { seen = JSON.parse(localStorage.getItem('mainSeen') || '{}'); } catch (_) {}
    const subject = librarySubject, sub = subjects.find(s => s.id === subject);
    const pool = Factory.shuffleArray(mainSource.map((q,i) => ({q, id: subject + '-' + mainYear + '-' + i})));
    pool.sort((a,b) => (seen[a.id] || 0) - (seen[b.id] || 0));
    const picked = pool.slice(0, Number(el('mainCount').value));
    picked.forEach(x => { seen[x.id] = (seen[x.id] || 0) + 1; });
    try { localStorage.setItem('mainSeen', JSON.stringify(seen)); } catch (_) {}
    el('jeeLibraryDialog').close();
    el('pyqViewerModal').classList.add('jee-practice-session');
    startPyqQuiz('JEE Main ' + mainYear + ' · ' + sub.name + ' · ' + Date.now(),
      picked.map(x => ({ ...x.q, year: Number(mainYear), subjectName: sub.name })));
  }
  // The deployed index pins row IDs, so upstream reordering cannot silently change grading.
  const subjectPages=new Map();
  function subjectPage(offset) {
    if(!subjectPages.has(offset)){
      const url='https://datasets-server.huggingface.co/rows?dataset=ruh-ai%2Fgrafite-jee-mains-qna-no-img&config=default&split=train&offset='+offset+'&length=100';
      const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),18000);
      const page=fetch(url,{signal:controller.signal,referrerPolicy:'no-referrer'})
        .then(async r=>{
          if(!r.ok)throw Error('Question archive unavailable');
          const {rows}=await r.json();
          return new Map(rows.map(x=>[x.row_idx,x.row]));
        }).catch(e=>{subjectPages.delete(offset);throw e;}).finally(()=>clearTimeout(timer));
      subjectPages.set(offset,page);
    }
    return subjectPages.get(offset);
  }
  function subjectText(s){
    // Escape source markup, allowing only basic formatting without attributes.
    return esc(String(s).replace(/\\'/g,"'").replace(/&nbsp;/gi,' ').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&amp;/gi,'&')
      .replace(/<li(?:\s[^>]*)?>/gi,'\n\u2022 ').replace(/<br\s*\/?>|<\/p>/gi,'\n').replace(/<\/?(?:ol|ul|li|p|span|div|font|strong|em|b|i|u)(?:\s[^>]*)?>/gi,'')
      .replace(/\$\$([^$]+)\$\$/g,(_,m)=>'\\('+m+'\\)').trim())
      .replace(/&lt;(\/?(?:sub|sup))&gt;/gi,'<$1>').replace(/\n+/g,'<br>');
  }
  async function subjectItem(ref){
    if(!Array.isArray(ref))return {...ref,q:subjectText(ref.q),opts:ref.opts.map(subjectText),exp:subjectText(ref.exp)};
    const [i,id]=ref, page=await subjectPage(100*Math.floor(i/100)), row=page.get(i);
    if(row?.question_id!==id||!row.explanation||!row.question||!['integer','mcq'].includes(row.question_type))throw Error('Archive row changed');
    let opts,ans;
    if(row.question_type==='integer'){
      const n=Number(row.answer);
      if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid number');
      const pool=[...new Set([n+1,n-1,n+2,n-2,n+3,n*2,Math.floor(n/2)].filter(x=>x>=0&&x!==n))];
      opts=[n,...Factory.shuffleArray(pool).slice(0,3)].map(String);ans=0;
    }else{
      const entries=JSON.parse(row.options), keys=JSON.parse(row.correct_option);
      opts=entries.map(x=>subjectText(x.content));
      ans=entries.findIndex(x=>x.identifier===keys[0]);
      if(keys.length!==1||ans<0||opts.length!==4||new Set(opts).size!==4||opts.some(x=>!x))throw Error('Invalid choices');
    }
    return {q:subjectText(row.question),opts,ans,exp:subjectText(row.explanation),paper:row.paper_id};
  }
  async function subjectPractice(chapter,level,count,library=false){
    const levels=(await loadLocalBank())._subjectLevels?.[chapter];
    if(!levels?.[level-1])throw Error('Practice unavailable');
    let items=levels[level-1];
    if(library){
      const pool=level===15?levels.slice(10):levels.slice(0,10);
      const distinct=new Map(pool.flat().map(x=>[Array.isArray(x)?x[1]:x.q,x]));
      items=Factory.shuffleArray([...distinct.values()]).sort((a,b)=>Number(!!b.challenge)-Number(!!a.challenge));
    }
    const qs=await Promise.all(items.slice(0,count).map(subjectItem));
    shuffleFoundationOptions(qs);
    return qs;
  }
  window.subjectPractice=subjectPractice;
  window.subjectLevelSize=async (chapter,level)=>(await loadLocalBank())._subjectLevels?.[chapter]?.[level-1]?.length;
  function shuffleFoundationOptions(questions) {
    const groups = new Map();
    for (const q of questions) {
      // Preserve order when options refer to positions or to other options.
      if (q.opts.some(o => /(?:all|none) of (?:the )?above|\b[A-D]\s*(?:and|or|,|&)\s*[A-D]\b/i.test(String(o)))) continue;
      const n = q.opts.length;
      if (!groups.has(n)) groups.set(n, []);
      groups.get(n).push(q);
    }
    for (const [n, group] of groups) {
      const order=Factory.shuffleArray(Array.from({length:n},(_,i)=>i));
      const targets = Factory.shuffleArray(Array.from({length: group.length}, (_, i) => order[i % n]));
      group.forEach((q, i) => {
        const correct = q.opts[q.ans];
        const others = Factory.shuffleArray(q.opts.filter((_, j) => j !== q.ans));
        const target = targets[i];
        others.splice(target, 0, correct);
        q.opts = others; q.ans = target;
      });
    }
  }
  let advancedManifest;
  async function getAdvancedManifest() {
    if (!advancedManifest) advancedManifest = fetch('/advanced-2025/manifest.json').then(r => {
      if (!r.ok) throw Error('Paper unavailable');
      return r.json();
    }).catch(e => { advancedManifest = null; throw e; });
    return advancedManifest;
  }
  let advancedSet = [];
  async function renderAdvancedLibrary() {
    const current = ++requestId, content = el('libraryContent');
    content.innerHTML = '<div class="library-filters"><label>Exam year<select id="advancedYear">' +
      yearOptions(expandedYears, advancedYear) + '</select></label></div><div id="advancedYearContent" class="library-note">Loading…</div>';
    el('advancedYear').onchange = e => { advancedYear = e.target.value; renderAdvancedLibrary(); };
    const data = await fetchExpandedPyqDoc('worked_' + librarySubject + '_' + advancedYear);
    if (current !== requestId || libraryMode !== 'papers') return;
    advancedSet = Array.isArray(data.questions) ? data.questions.map(q=>({...q,bankDoc:'worked_'+librarySubject+'_'+advancedYear})) : [];
    el('advancedYearContent').innerHTML = '<h3>JEE Advanced ' + advancedYear + '</h3><p>' + advancedSet.length +
      ' original questions across Papers 1 and 2. Diagrams and option labels are preserved.</p>' +
      '<div class="library-filters"><label>Paper<select id="advancedPaper"><option value="all">Both papers</option><option value="1">Paper 1</option><option value="2">Paper 2</option></select></label></div>' +
      '<p>' + (advancedSet.some(q => q.answer) ? 'Check answers and open available worked solutions after attempting.' : 'Answer keys are unavailable for this year. Browse in self-study mode.') +
      '</p><button type="button" class="hub-primary" data-start-visual ' + (!advancedSet.length ? 'disabled' : '') + '>Attempt Advanced questions</button>';
  }
  function startVisualPractice() {
    const advanced = libraryMode === 'papers';
    let qs = advanced ? advancedSet : visualSet;
    if (advanced) {
      const paper = el('advancedPaper').value;
      if (paper !== 'all') qs = qs.filter(q => String(q.paper) === paper);
    }
    if (!qs.length) return;
    el('jeeLibraryDialog').close();
    runVisualPractice(qs, advanced ? 'JEE Advanced ' + advancedYear : qs[0].paperTitle);
  }
  // Each paper has a stable order so attempts can store just responses and timings.
  function arenaImage(path,alt,lazy=true){
    return '<img '+(lazy?'loading="lazy" ':'')+'src="'+esc(path)+'" alt="'+esc(alt)+'" style="display:block;background:white;width:100%;max-width:820px;height:auto;margin:8px auto">';
  }
  async function arenaPaper(chapter,level,version=2){
    const index=(Number(chapter.split('_').pop())-1)*15+level-1;
    const bank=await loadLocalBank();
    const data=bank._arenaV1?.[index];
    // Historical attempts must resolve to the exact questions originally graded.
    if(version===2&&!bank._arenaV2Changes)throw Error('Refresh to load updated papers');
    if(data?.length!==75)throw Error('Missing paper');
    return data.map((item,i)=>{
      if(version===2)item=bank._arenaV2Changes[index*75+i]??item;
      const [id,path,key,type,solutions,source,steps]=item;
      const subject=subjects[i%3].name;
      const advanced=id.startsWith('adv-');
      const difficulty=advanced?'JEE Advanced':'JEE Main';
      const label=subject+' · '+difficulty+' · '+(type==='numeric'?'Numerical answer':type==='multiple'?'Select all correct choices':'One correct choice');
      const opts=type==='single'?['A','B','C','D']:[];
      const exp=solutions?.length?solutions.map(src=>arenaImage(src,'Worked solution')).join(''):
        steps?.length?steps.map(esc).join('<br>'):'<a target="_blank" rel="noopener" href="'+esc(source)+'">Original paper</a> · Answer key only';
      return {id,subject,difficulty,label,type,key,opts,ans:opts.indexOf(key),questionPath:path,transcript:bank._arenaText?.[path],solutions,source,steps,
        q:arenaImage(path,label,false),exp};
    });
  }
  window.arenaPaper=arenaPaper;
  window.arenaCorrect=(q,value)=>q.type==='numeric'?numericMatches(decimal(value),q.key):
    q.type==='multiple'?optionsMatch(value,q.key):q.ans===value;

  function decimal(raw) {
    const text = String(raw).trim().replace(/−/g, '-');
    return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text) ? Number(text) : NaN;
  }
  function optionsMatch(selected, answer) {
    const canonical = options => [...options].map(a=>a.trim()).sort().join(',');
    return String(answer).split('|').some(key=>canonical(selected)===canonical(key.split(',')));
  }
  function numericMatches(value, key) {
    const clean = String(key).replace(/[\[\]]/g, '').replace(/−/g, '-').trim();
    return clean.split(/\s+OR\s+|\|/i).some(part => {
      const bounds = part.split(/\s+to\s+|:/i).map(decimal);
      return bounds.length <= 2 && bounds.every(Number.isFinite) && (bounds.length === 2
        ? value >= bounds[0] && value <= bounds[1] : Math.abs(value - bounds[0]) < 1e-9);
    });
  }
  function renderPaperSolution(output,raw){
    output.replaceChildren();
    const add=(parent,tag,text)=>{
      const node=document.createElement(tag);parent.append(node);
      if(text)node.textContent=text;
      return node;
    };
    add(output,'small','AI-generated solution · Check against the source');
    const inline=(parent,text)=>{
      for(const part of text.split(/(\*\*[^*]+\*\*|\$[^$]+\$|\*[^*]+\*)/g)){
        if(part.startsWith('**'))add(parent,'strong',part.slice(2,-2));
        else if(part.startsWith('*')&&part.endsWith('*'))add(parent,'em',part.slice(1,-1));
        else parent.append(document.createTextNode(part));
      }
    };
    let list;
    const source=String(raw).replace(/\r/g,'').replace(/^Based on the image[^\n]*?(?:problem\.|:\s*\n)/i,'')
      .replace(/\s+#{2,4}\s+/g,'\n### ').replace(/\s+\*\s+(?=\*\*)/g,'\n* ')
      .replace(/(### \*\*[^*]+\*\*)[ \t]+/g,'$1\n')
      .replace(/\s+(?=\*\*Step \d+)/gi,'\n');
    for(const block of source.split(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\])/g)){
      if(block.startsWith('$$')||block.startsWith('\\[')){
        add(output,'div',block).className='solution-equation';list=null;continue;
      }
      for(let line of block.split('\n').map(x=>x.trim()).filter(Boolean)){
        if(/^[-*•]\s/.test(line)){
          list ||= add(output,'ul');inline(add(list,'li'),line.slice(2));continue;
        }
        list=null;
        if(/^#{1,6}\s/.test(line)||/^\*\*[^*]+\*\*$/.test(line)){
          const heading=add(output,'h4');
          inline(heading,line.replace(/^#+\s*/,''));
          if(/final answer/i.test(line))heading.className='solution-result';
        }else if(!/^---+$/.test(line))inline(add(output,'p'),line);
      }
    }
    const math=()=>{if(output.isConnected&&typeof typesetMath==='function')typesetMath(output);};
    if(window.MathJax?.typesetPromise||window.MathJax?.startup?.promise)math();
    else el('MathJax-script')?.addEventListener('load',math,{once:true});
  }
  function paperOwner(){
    return 'pyq:v2:'+encodeURIComponent(window.firebase?.auth?.()?.currentUser?.uid||state.explorerName||'guest')+':';
  }
  function paperKey(questions,title){
    const signature=JSON.stringify([title,questions.map(q=>[q.id,q.subject,q.paper,q.number,q.reviewNote?'':q.answer,q.images[0]])]);
    let hash=2166136261;
    for(let i=0;i<signature.length;i++)hash=Math.imul(hash^signature.charCodeAt(i),16777619);
    return paperOwner()+(hash>>>0);
  }
  function readAttempt(key){
    try{return JSON.parse(localStorage.getItem(key));}catch{return null;}
  }
  function showLastPaper(){
    el('lastPyq')?.remove();
    const last=readAttempt(paperOwner()+'latest');
    if(!last||!Array.isArray(last.questions)||!last.questions.length||paperKey(last.questions,last.title)!==last.key)return;
    const progress=readAttempt(last.key);
    if(!progress||!last.questions[progress.index])return;
    const card=document.createElement('div');card.id='lastPyq';card.className='pyq-return';
    card.innerHTML='<div><strong>Continue where you left off</strong><br>'+esc(last.title)+' · '+esc(last.questions[progress.index].subject)+' · Question '+(progress.index+1)+' of '+last.questions.length+'</div><button class="hub-primary">Continue</button>';
    card.querySelector('button').onclick=async event=>{
      const button=event.currentTarget,library=el('jeeLibraryDialog');
      button.disabled=true;
      let questions=last.questions;
      try{
        const docs=new Set(questions.map(q=>q.bankDoc).filter(id=>/^c202[1-5]_/.test(id)));
        if(docs.size){
          const fresh=new Map();
          await Promise.all([...docs].map(async id=>{
            const doc=await fetchExpandedPyqDoc(id);
            for(const q of doc?.questions||[])fresh.set(q.id,{...q,bankDoc:id});
          }));
          const updated=questions.map(q=>fresh.get(q.id)||q);
          if(paperKey(updated,last.title)===last.key)questions=updated;
        }
      }catch{/* Retain the saved paper offline. */}
      button.disabled=false;
      if(!library.open||!card.isConnected||paperKey(questions,last.title)!==last.key)return;
      library.close();runVisualPractice(questions,last.title,true);
    };
    el('librarySubjects').before(card);
  }
  window.refreshLastPyq=showLastPaper;
  function runVisualPractice(questions, title, resume=false) {

    let dialog = el('visualPracticeDialog');
    if (!dialog) {
      dialog = document.createElement('dialog'); dialog.id = 'visualPracticeDialog'; dialog.className = 'jee-library';
      document.body.append(dialog);
    }
    const key=paperKey(questions,title),latest=paperOwner()+'latest';
    dialog.dataset.attempt=window.studySync?.begin(key)||'';
    const prior=readAttempt(key);
    if(prior&&!resume){
      dialog.innerHTML='<div class="library-shell"><div class="pyq-return"><div><h2>Continue where you left off?</h2>'+esc(title)+' · Question '+(prior.index+1)+' of '+questions.length+' · '+prior.responses.length+' checked</div><button class="hub-primary" data-resume>Continue</button><button class="hub-outline" data-reset>Start over</button><button class="hub-outline" data-close>Close</button></div></div>';
      dialog.querySelector('[data-resume]').onclick=()=>runVisualPractice(questions,title,true);
      dialog.querySelector('[data-close]').onclick=()=>dialog.close();
      dialog.querySelector('[data-reset]').onclick=()=>{
        if(!confirm('Clear your answers and review marks for this paper?'))return;
        localStorage.removeItem(key);runVisualPractice(questions,title,true);
      };
      if(!dialog.open)dialog.showModal();return;
    }
    const responses=new Map(prior?.responses),drafts=new Map(prior?.drafts);
    const corrected=new Set(prior?.corrected);
    questions.forEach((q,i)=>{
      if(q.gradingReview){responses.delete(i);corrected.delete(i);}
    });
    let retrying=prior?.retrying===true,retryDraft=prior?.retryDraft;
    const marks=new Set(prior?.marks),visited=new Set(prior?.visited);
    let index=prior?.index||0,selected=new Set(),checked=false,expanded=false,stored=false;
    function save(){
      if(window.studySync?.canSave(key)===false)return;
      try{
        const progress={index,retrying,retryDraft,corrected:[...corrected],responses:[...responses],drafts:[...drafts],marks:[...marks],visited:[...visited]};
        localStorage.setItem(key,JSON.stringify(progress));
        window.studySync?.paper(key,title,questions,progress);
        if(!stored){
          localStorage.setItem(latest,JSON.stringify({key,title,questions}));stored=true;
        }
      }catch{dialog.querySelector('[data-save]').textContent='Browser storage unavailable. Progress may not be saved.';}
    }
    function palette(){
      const panel=dialog.querySelector('[data-palette]');
      panel.innerHTML=questions.map((q,i)=>{
        const status=responses.has(i)?(responses.get(i).right?'correct':'incorrect'):drafts.has(i)?'draft':visited.has(i)?'skipped':'unseen';
        return '<button type="button" class="'+status+'" data-go="'+i+'" aria-label="'+esc(q.subject)+' question '+(i+1)+', '+status+(marks.has(i)?', marked for review':'')+'" '+(i===index?'aria-current="step"':'')+'>'+(i+1)+(marks.has(i)?' ★':'')+'</button>';
      }).join('');
      dialog.querySelector('[data-mark]').setAttribute('aria-pressed',String(marks.has(index)));
      dialog.querySelector('[data-mark]').textContent=marks.has(index)?'★ Marked for review':'☆ Mark for review';
      save();
    }
    function draft(){
      const number=el('visualNumber')?.value;
      if(number||selected.size)drafts.set(index,{number,selected:[...selected]});
      else drafts.delete(index);
      palette();
    }
    function review(){
      const all=questions.map((q,i)=>i);
      const missed=all.filter(i=>responses.has(i)&&!responses.get(i).right);
      const retry=missed.filter(i=>!corrected.has(i));
      const pending=all.filter(i=>questions[i].answer&&!questions[i].gradingReview&&questions[i].type!=='unknown'&&!responses.has(i));
      const correct=responses.size-missed.length;
      const ungraded=questions.length-responses.size-pending.length;
      dialog.innerHTML='<div class="library-shell paper-review"><header class="library-header"><div><div class="hub-kicker">'+esc(title)+'</div><h2>Paper review</h2></div><button class="hub-outline" data-close>Save &amp; close</button></header>'+
        '<h3>'+correct+' of '+responses.size+' correct on first try</h3><p>'+pending.length+' unchecked · '+ungraded+' self-study · '+marks.size+' marked</p>'+
        '<p>'+ (missed.length-retry.length)+' of '+missed.length+' mistakes corrected. Retries keep your original score.</p>'+
        '<div class="review-actions"></div><small data-save></small></div>';
      const panel=dialog.querySelector('.review-actions');
      function action(label,handler,primary=false){
        const btn=document.createElement('button');btn.className=primary?'hub-primary':'hub-outline';
        btn.textContent=label;btn.onclick=handler;panel.append(btn);
      }
      function jump(i,again=false){index=i;expanded=false;draw(again);}
      if(retry.length)action('Retry mistakes ('+retry.length+')',()=>{retryDraft=null;jump(retry[0],true);},true);
      if(pending.length)action('Continue unchecked ('+pending.length+')',()=>jump(pending[0]),!retry.length);
      action('Back to question '+(index+1),()=>draw());
      for(const [label,ids] of [['First-try mistakes',missed],['Marked for review',[...marks]]]){
        if(!ids.length)continue;
        const heading=document.createElement('h3');heading.textContent=label;panel.append(heading);
        for(const i of ids)action('Q'+(i+1)+' · '+questions[i].subject+(corrected.has(i)?' ✓ corrected':''),()=>jump(i));
      }
      dialog.querySelector('[data-close]').onclick=()=>dialog.close();
      const end=document.createElement('button');end.className='hub-outline';end.textContent='Finish and clear attempt';
      end.onclick=()=>{
        if(!confirm('Clear this paper’s answers, retries and review marks? Use Save & close to keep them.'))return;
        if(window.studySync?.canSave(key)===false)return;
        window.studySync?.paper(key,title,questions,null);
        try{localStorage.removeItem(key);if(readAttempt(latest)?.key===key)localStorage.removeItem(latest);}catch{}
        dialog.close();
      };
      panel.after(end);dialog.scrollTop=0;
    }
    function draw(retry=false) {
      if(!retry)retryDraft=null;
      retrying=retry;
      if(window.MathJax?.typesetClear)window.MathJax.typesetClear([dialog]);
      visited.add(index);
      selected = new Set(); checked = false;
      const saved=!retry&&responses.get(index);
      const q = questions[index], keyed = Boolean(q.answer) && !q.gradingReview && q.type !== 'unknown';
      dialog.innerHTML = '<div class="library-shell"><header class="library-header"><div><div class="hub-kicker">' + esc(title) +
        (q.paper ? ' · Paper ' + q.paper : '') + '</div><h2>Question ' + (index+1) + ' / ' + questions.length +
        '</h2></div><button type="button" class="hub-outline" data-close>Close ×</button></header>' +
        '<p class="library-note">Q' + q.number + ' · ' + esc(q.subject) + '</p>' +
        '<div class="pyq-tools"><button class="hub-outline" data-toggle aria-expanded="'+expanded+'">Question palette · '+questions.length+'</button><button class="hub-outline" data-mark></button><button class="hub-outline" data-review>Paper review</button><small data-save>Saved on this device</small></div>'+
        '<section class="pyq-nav" '+(expanded?'':'hidden')+'><div class="pyq-legend"><span class="correct">Correct</span><span class="incorrect">Incorrect</span><span class="draft">Draft</span><span class="skipped">Skipped</span><span class="unseen">Unseen</span><span>★ Review</span></div><div data-palette></div></section>'+
        '<div class="advanced-images">' + (q.regions||q.questionBytes?[]:q.images).map((src,i) => '<img src="' + esc(src) + '" alt="Question ' + q.number +
          ', segment ' + (i+1) + '">').join('') + '</div>' +
        (keyed ? '<div class="advanced-answer">' + (q.type === 'numeric'
          ? '<label>Numerical answer <input id="visualNumber" type="text" inputmode="decimal"></label>'
          : ['A','B','C','D'].map(a => '<button type="button" class="hub-outline" data-answer="' + a + '" aria-pressed="false">' + a + (q.publisher?' · '+('ABCD'.indexOf(a)+1):'') + '</button>').join('')) +
          '</div><button type="button" class="hub-primary" data-check>Check answer</button>'
          : '<p class="library-note">Self-study · This question is excluded from scoring.</p>') +
        '<div id="visualFeedback" role="status"></div><div class="advanced-answer">' +
        '<button type="button" class="hub-outline" data-prev ' + (index === 0 ? 'disabled' : '') + '>Previous</button>' +
        '<button type="button" class="hub-outline" data-next>' + (index === questions.length-1 ? 'Done' : 'Next') + '</button>' +
        (q.source?'<a href="' + esc(q.source) + '" target="_blank" rel="noopener noreferrer">Source paper ↗</a>':'') +
        (q.keySource ? '<a href="' + esc(q.keySource) + '" target="_blank" rel="noopener noreferrer">Answer key ↗</a>' : '') + '</div></div>';
      function showScore(){
        dialog.querySelector('.library-note').textContent='Q'+q.number+' · '+q.subject+' · '+[...responses.values()].filter(r=>r.right).length+' correct of '+responses.size+' attempted';
      }
      showScore();
      dialog.querySelector('[data-toggle]').onclick=e=>{
        expanded=!expanded;dialog.querySelector('.pyq-nav').hidden=!expanded;
        e.currentTarget.setAttribute('aria-expanded',String(expanded));
      };
      dialog.querySelector('[data-mark]').onclick=()=>{
        if(marks.has(index))marks.delete(index);else marks.add(index);
        palette();
      };
      dialog.querySelector('[data-palette]').onclick=e=>{
        const button=e.target.closest('[data-go]');if(!button)return;
        index=Number(button.dataset.go);expanded=false;draw();
      };
      function recordInput(){
        if(!retry)return draft();
        retryDraft={number:el('visualNumber')?.value,selected:[...selected]};save();
      }
      if(el('visualNumber'))el('visualNumber').oninput=recordInput;
      palette();
      const images=dialog.querySelector('.advanced-images');
      const zoom=document.createElement('button');
      zoom.type='button';zoom.className='hub-outline image-zoom';zoom.textContent='Enlarge question';
      zoom.setAttribute('aria-pressed','false');
      zoom.onclick=()=>{
        const large=images.classList.toggle('enlarged');
        zoom.textContent=large?'Fit to screen':'Enlarge question';
        zoom.setAttribute('aria-pressed',String(large));
      };
      images.before(zoom);
      textQuestion(q,images,dialog.querySelectorAll('[data-answer]'),zoom);
      if(q.questionBytes)showExcerpt(images,q,q.questionBytes,'question '+q.number);
      if(q.regions)showRegions(dialog.querySelector('.advanced-images'),q.regions,'Question '+q.number);
      if(!keyed){
        const feedback=el('visualFeedback');
        if(q.exp){const note=document.createElement('p');note.textContent=q.exp;feedback.append(note);}
        addWorkedSolution(feedback,q);
      }
      dialog.querySelector('[data-close]').onclick = () => dialog.close();
      dialog.querySelector('[data-prev]').onclick = () => { if (index > 0) { index--; draw(); } };
      dialog.querySelector('[data-review]').onclick=review;
      const next=dialog.querySelector('[data-next]');
      if(retry||index===questions.length-1){
        next.textContent='Paper review';next.onclick=review;
      }else next.onclick=()=>{index++;draw();};
      if(retry){
        dialog.querySelector('[data-prev]').hidden=true;
        dialog.querySelector('.hub-kicker').textContent='Retry · Original score preserved';
      }
      dialog.querySelectorAll('[data-answer]').forEach(b => b.onclick = () => {
        if (checked) return;
        const a = b.dataset.answer;
        if (q.type !== 'multiple') selected.clear();
        if (q.type === 'multiple' && selected.has(a)) selected.delete(a); else selected.add(a);
        dialog.querySelectorAll('[data-answer]').forEach(x => x.setAttribute('aria-pressed', String(selected.has(x.dataset.answer))));
        recordInput();
      });
      const check = dialog.querySelector('[data-check]');
      if (check) check.onclick = () => {
        const feedback = el('visualFeedback');
        if (checked) return;
        let right;
        if (q.type === 'numeric') {
          const raw = el('visualNumber').value.trim(), value = decimal(raw);
          if (!raw || !Number.isFinite(value)) { feedback.textContent = 'Enter a numerical value.'; return; }
          right = numericMatches(value, q.answer);
        } else {
          if (!selected.size) { feedback.textContent = 'Choose an option first.'; return; }
          right = optionsMatch(selected, q.answer);
        }
        if(retry){retrying=false;retryDraft=null;if(right)corrected.add(index);}
        else responses.set(index,{right,selected:[...selected],number:el('visualNumber')?.value});
        drafts.delete(index);palette();showScore();
        if(!saved&&!retry&&window.studySync?.canSave(key)!==false)scheduleReview(q,right);
        if(retry){
          const pending=[...responses].find(([i,r])=>i!==index&&!r.right&&!corrected.has(i));
          if(pending){next.textContent='Next mistake';next.onclick=()=>{index=pending[0];draw(true);};}
        }
        dialog.querySelectorAll('[data-answer]').forEach(btn=>btn.disabled=true);
        checked = true;check.disabled=true;
        if (el('visualNumber')) el('visualNumber').disabled = true;
        feedback.className = 'visual-feedback ' + (right ? 'correct' : 'wrong');
        feedback.textContent = (right ? 'Correct. ' : 'Incorrect. ') + 'Answer · ' + q.answer.replaceAll('|',' or ').replaceAll(':',' to ');
        if (q.exp) {
          const note=document.createElement('p'); note.style.whiteSpace='pre-line';note.textContent=q.exp; feedback.append(note);
        }
        addWorkedSolution(feedback,q);
      };
      const answer=retry?retryDraft:saved||drafts.get(index);
      if(answer && check){
        selected=new Set(answer.selected);
        if(el('visualNumber'))el('visualNumber').value=answer.number||'';
        dialog.querySelectorAll('[data-answer]').forEach(btn=>btn.setAttribute('aria-pressed',String(selected.has(btn.dataset.answer))));
        if(saved)check.click();
      }
      dialog.scrollTop = 0;
    }
    draw(retrying); if (!dialog.open) dialog.showModal();
  }
  function runAdvancedPractice(questions, seen, challengeInfo = null) {
    let dialog = el('advancedPracticeDialog');
    if (!dialog) {
      dialog = document.createElement('dialog'); dialog.id = 'advancedPracticeDialog'; dialog.className = 'jee-library';
      document.body.append(dialog);
    }
    let index = 0, correct = 0, submitted = false, selected = new Set();
    function draw() {
      submitted = false; selected = new Set();
      const q = questions[index];
      dialog.innerHTML = '<div class="library-shell"><header class="library-header"><div><div class="hub-kicker">JEE ADVANCED 2025 · PAPER 1</div>' +
        '<h2>Question ' + (index+1) + ' / ' + questions.length + '</h2></div><button type="button" class="hub-outline" data-close-advanced>Close ×</button></header>' +
        '<p class="library-note">' + esc(q.subject) + ' · Original Q' + q.number + ' · ' +
        (q.type === 'numeric' ? 'Numerical answer' : q.type === 'multiple' ? 'One or more correct' : 'Single correct') + '</p>' +
        '<div class="advanced-images">' + q.images.map((src,i) => '<img src="' + esc(src) + '" alt="Question ' + q.number + ', page segment ' + (i+1) + '">').join('') + '</div>' +
        '<div id="advancedAnswer" class="advanced-answer">' +
        (q.type === 'numeric' ? '<label>Numerical answer <input id="advancedNumber" type="text" inputmode="decimal" autocomplete="off"></label>'
          : ['A','B','C','D'].map(a => '<button type="button" class="hub-outline" data-answer="' + a + '" aria-pressed="false">' + a + '</button>').join('')) +
        '</div><div id="advancedFeedback" role="status"></div><button type="button" class="hub-primary" data-check>Check answer</button></div>';
      dialog.querySelector('[data-close-advanced]').onclick = () => dialog.close();
      textQuestion(q,dialog.querySelector('.advanced-images'),dialog.querySelectorAll('[data-answer]'));
      dialog.querySelectorAll('[data-answer]').forEach(b => b.onclick = () => {
        if (submitted) return;
        const a = b.dataset.answer;
        if (q.type !== 'multiple') selected.clear();
        if (q.type === 'multiple' && selected.has(a)) selected.delete(a); else selected.add(a);
        dialog.querySelectorAll('[data-answer]').forEach(btn => btn.setAttribute('aria-pressed', String(selected.has(btn.dataset.answer))));
      });
      dialog.querySelector('[data-check]').onclick = () => {
        if (submitted) {
          index++;
          if (index < questions.length) return draw();
          dialog.innerHTML = '<div class="library-shell"><h2>Practice complete</h2><p>' + correct + ' / ' + questions.length +
            ' fully correct</p><div class="library-filters"><button type="button" class="hub-primary" data-share-result>Share challenge</button>' +
            '<button type="button" class="hub-outline" data-close-advanced>Done</button></div></div>';
          dialog.querySelector('[data-close-advanced]').onclick = () => dialog.close();
          if(challengeInfo?.day!=null){
            const post=document.createElement('button');
            post.className='hub-outline';post.textContent='Submit anonymously & view ranks';
            post.onclick=()=>{dialog.close();indiaBoard({day:challengeInfo.day,score:correct});};
            dialog.querySelector('.library-filters').append(post);
          }
          dialog.querySelector('[data-share-result]').onclick = () => showChallengeShare(
            challengeInfo || makeChallengeInfo(questions), correct);
          return;
        }
        const feedback = el('advancedFeedback');
        let right;
        if (q.type === 'numeric') {
          const raw = el('advancedNumber').value.trim(), value = decimal(raw);
          if (!raw || !Number.isFinite(value)) { feedback.textContent = 'Enter a numerical value.'; return; }
          right = numericMatches(value, q.answer);
        } else {
          if (!selected.size) { feedback.textContent = 'Choose an option first.'; return; }
          right = optionsMatch(selected, q.answer);
        }
        submitted = true; if (right) correct++;
        dialog.querySelectorAll('#advancedAnswer input, #advancedAnswer button').forEach(control=>control.disabled=true);
        seen[q.id] = (seen[q.id] || 0) + 1;
        try { localStorage.setItem('advanced2025Seen', JSON.stringify(seen)); } catch (_) {}
        feedback.textContent = (right ? 'Correct. ' : 'Incorrect. ') + 'Final key: ' + q.answer.replace(':', ' to ');
        if(q.exp){const note=document.createElement('p');note.style.whiteSpace='pre-line';note.textContent=q.exp;feedback.append(note);}
        addWorkedSolution(feedback,q);
        dialog.querySelector('[data-check]').textContent = index === questions.length-1 ? 'Finish' : 'Next question';
      };
      dialog.scrollTop = 0;
    }
    draw(); if (!dialog.open) dialog.showModal();
  }
  async function renderPyqLibrary() {
    const current = ++requestId;
    const content = el('libraryContent');
    content.innerHTML = '<p class="library-note">Loading available years…</p>';
    const availability = await fetchPyqAvailability();
    if (current !== requestId || libraryMode !== 'pyqs') return;
    const years = (availability[librarySubject] || []).map(Number).filter(Number.isInteger).sort((a,b) => a-b);
    if (!years.length) { content.innerHTML = '<p class="library-empty">No archive years could be loaded. Check your connection and try again.</p>'; return; }
    if (!years.includes(Number(selectedYear))) selectedYear = String(years[0]);
    content.innerHTML = '<div class="library-filters"><label>Exam year<select id="libraryYear">' +
      years.map(y => '<option value="' + y + '"' + (String(y) === selectedYear ? ' selected' : '') + '>' + y + '</option>').join('') +
      '</select></label><label>Exam label<select id="libraryExamFilter"><option value="all">All archive questions</option>' +
      '<option value="main">JEE Main labelled</option><option value="advanced">JEE Advanced labelled</option></select></label></div>' +
      '<div id="libraryPyqStatus" class="library-note">Loading archive…</div><div id="libraryPyqPreview"></div>';
    el('libraryExamFilter').value = archiveFilter;
    el('libraryYear').addEventListener('change', e => { selectedYear = e.target.value; renderPyqLibrary(); });
    el('libraryExamFilter').addEventListener('change', e => { archiveFilter = e.target.value; renderPyqLibrary(); });
    const data = await fetchPyqData(librarySubject, Number(selectedYear));
    if (current !== requestId || libraryMode !== 'pyqs') return;
    const pattern = archiveFilter === 'advanced' ? /jee\s*adv(?:anced)?/i : /jee\s*main(?:s)?/i;
    const qs = (data.questions || []).filter(q => isPyqQuestionUsable(q) &&
      (archiveFilter === 'all' || pattern.test(String(q.exam || q.examType || ''))));
    archivePages = data.pages || [];
    archiveQuestions = data.questions || [];
    window.__jeePyqSet = qs;
    const status = el('libraryPyqStatus');
    status.innerHTML = qs.length
      ? esc(qs.length + ' readable questions') + ' · Archive questions may lack exam labels. <button type="button" class="hub-outline" data-start-pyq>Start PYQ set</button>'
      : archiveFilter !== 'all' ? 'No readable questions with this exam label. Choose All archive questions to include unlabelled records.'
      : 'No interactive questions are available for this year.';
    if (archiveFilter === 'all' && archiveQuestions.length > qs.length) {
      status.innerHTML += ' <button type="button" class="hub-outline" data-view-records>Browse all ' +
        archiveQuestions.length + ' source records</button>';
    }
    if (archivePages.length) status.innerHTML += ' <button type="button" class="hub-outline" data-view-pages>Read source pages</button>';
    el('libraryPyqPreview').innerHTML = qs.length ? '<p class="library-note">Question preview</p>' +
      qs.slice(0, 6).map((q,i) => '<div class="library-row"><div><strong>' + (i+1) + '. ' + esc(q.q.slice(0, 180)) +
      (q.q.length > 180 ? '…' : '') + '</strong><small>' + esc(q.exam || q.examType || 'Exam unlabelled') + '</small></div></div>').join('') : '';
  }
  function renderArchiveReview(pageIndex) {
    const modal = el('pyqViewerModal');
    modal.classList.add('jee-practice-session', 'pyq-fullscreen', 'show');
    el('pyqViewerTitle').textContent = 'Source records · ' + librarySubject + ' · ' + selectedYear;
    el('pyqQuizPalette').style.display = 'none';
    el('pyqResetBtn').style.display = 'none';
    const body = el('pyqViewerBody'), size = 20;
    const start = pageIndex * size;
    body.innerHTML = '<p class="library-note">Source text may contain extraction errors. These records are provided for review.</p>' +
      archiveQuestions.slice(start, start + size).map((q,i) => '<div class="library-row"><div><strong>' +
      (start+i+1) + '. ' + esc(q.q || 'Question text unavailable') + '</strong>' +
      (Array.isArray(q.opts) ? '<p>' + q.opts.map((o,j) => esc(String.fromCharCode(65+j) + '. ' + o)).join('<br>') + '</p>' : '') +
      (Number.isInteger(q.ans) && Array.isArray(q.opts) && q.opts[q.ans] !== undefined
        ? '<small>Answer: ' + esc(q.opts[q.ans]) + '</small>' : '') +
      (q.sol ? '<details><summary>Source solution</summary><p>' + esc(q.sol) + '</p></details>' : '') +
      '</div></div>').join('') +
      '<div class="library-filters"><button type="button" class="hub-outline" id="archivePrev">Previous</button>' +
      '<span>Page ' + (pageIndex+1) + ' of ' + Math.ceil(archiveQuestions.length/size) + '</span>' +
      '<button type="button" class="hub-outline" id="archiveNext">Next</button></div>';
    el('archivePrev').disabled = pageIndex === 0;
    el('archiveNext').disabled = start + size >= archiveQuestions.length;
    el('archivePrev').onclick = () => renderArchiveReview(pageIndex-1);
    el('archiveNext').onclick = () => renderArchiveReview(pageIndex+1);
    body.scrollTop = 0;
    typesetMath(body);
  }
  function launchPyq() {
    const qs = window.__jeePyqSet || [];
    if (!qs.length) return;
    const sub = subjects.find(s => s.id === librarySubject);
    el('jeeLibraryDialog').close();
    el('pyqViewerModal').classList.add('jee-practice-session');
    startPyqQuiz('PYQ archive · ' + sub.name + ' · ' + selectedYear,
      qs.map(q => ({ ...q, year: selectedYear, subjectName: sub.name })));
  }
  function groupNavigation() {
    const nav = el('sidebarNav');
    if (!nav || nav.querySelector('.hub-nav-group')) return;
    const items = Array.from(nav.querySelectorAll(':scope > .sb-item'));
    const collapse = el('sidebarCollapseBtn');
    const brand = nav.querySelector('.sb-brand');
    const groups = [
      ['Workspace', ['home']],
      ['Practice', ['subjects','jeepractice','mocks','timedquiz']],
      ['Review', ['formulas','notes','flashcards','analytics','leaderboard']]
    ];
    const used = new Set();
    groups.forEach(([label, keys]) => {
      const group = document.createElement('div'); group.className = 'hub-nav-group';
      const title = document.createElement('div'); title.className = 'hub-nav-label'; title.textContent = label; group.append(title);
      keys.forEach(key => { const item = items.find(i => i.dataset.sb === key); if (item) { group.append(item); used.add(item); } });
      nav.insertBefore(group, collapse || null);
    });
    const more = document.createElement('details'); more.className = 'hub-nav-more';
    const summary = document.createElement('summary'); summary.textContent = 'More tools'; more.append(summary);
    items.filter(i => !used.has(i)).forEach(i => more.append(i));
    nav.insertBefore(more, collapse || null);
    if (brand) brand.setAttribute('aria-label', 'Expedition JEE workspace');
  }

  function makeChallengeInfo(questions) {
    return { subject: questions[0].subject, ids: questions.map(q => q.id) };
  }
  function challengeUrl(info) {
    const url = new URL(location.origin + location.pathname);
    url.searchParams.set('challenge', 'adv2025');
    url.searchParams.set('subject', info.subject);
    url.searchParams.set('ids', info.ids.join(','));
    return url.href;
  }
  function challengeDialog() {
    let dialog = el('challengeDialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'challengeDialog';
      dialog.className = 'jee-library challenge-dialog';
      dialog.setAttribute('aria-label', 'Classmate challenge');
      document.body.append(dialog);
    }
    return dialog;
  }
  function openChallengeDialog(dialog) {
    if (!dialog.open) dialog.showModal();
  }
  function challengeHeader(title) {
    return '<header class="library-header"><div><div class="hub-kicker">STUDY TOGETHER</div><h2>' +
      title + '</h2></div><button type="button" class="hub-outline" data-challenge-close>Close ×</button></header>';
  }
  function bindChallengeClose(dialog) {
    dialog.querySelector('[data-challenge-close]').onclick = () => dialog.close();
  }
  function showChallengeSetup() {
    const dialog = challengeDialog();
    dialog.innerHTML = '<div class="library-shell">' + challengeHeader('Create a challenge') +
      '<p>Choose a subject and set size. The link opens the same JEE Advanced 2025 questions for everyone.</p>' +
      '<div class="library-filters"><label>Subject<select id="challengeSubject">' +
      subjects.map(s => '<option value="' + s.id + '">' + s.name + '</option>').join('') +
      '</select></label><label>Questions<select id="challengeCount"><option>5</option><option>10</option></select></label></div>' +
      '<p id="challengeStatus" role="status"></p><button type="button" class="hub-primary" data-generate>Generate link</button></div>';
    bindChallengeClose(dialog);
    dialog.querySelector('[data-generate]').onclick = async event => {
      const button = event.currentTarget;
      button.disabled = true;
      el('challengeStatus').textContent = 'Loading questions…';
      try {
        const subject = el('challengeSubject').value, count = Number(el('challengeCount').value);
        const all = await getAdvancedManifest();
        if (!dialog.open) return;
        const questions = Factory.shuffleArray(all.filter(q => q.subject === subject)).slice(0, count);
        if (questions.length !== count) throw Error('Not enough questions');
        showChallengeShare(makeChallengeInfo(questions));
      } catch (_) {
        if (dialog.open) el('challengeStatus').textContent = 'Could not load the question set. Please try again.';
      } finally { button.disabled = false; }
    };
    openChallengeDialog(dialog);
  }
  function showChallengeShare(info, score = null) {
    const dialog = challengeDialog();
    const subject = subjects.find(s => s.id === info.subject)?.name || 'JEE';
    const url = challengeUrl(info);
    dialog.setAttribute('aria-label','Share your challenge');
    const message = 'Try this ' + info.ids.length + '-question JEE Advanced ' + subject + ' challenge on Expedition' +
      (score === null ? '.' : '. I got ' + score + '/' + info.ids.length + ' fully correct.');
    dialog.innerHTML = '<div class="library-shell">' + challengeHeader('Share your challenge') +
      '<p>' + esc(subject) + ' · ' + info.ids.length + ' questions · JEE Advanced 2025</p>' +
      '<p>Anyone with the link can attempt this set. Answers are revealed after each attempt.</p>' +
      '<label class="challenge-link">Challenge link<input type="url" readonly value="' + esc(url) + '"></label>' +
      '<div class="library-filters"><button type="button" class="hub-primary" data-copy>Copy link</button>' +
      '<button type="button" class="hub-outline" data-share>Share…</button>' +
      '<button type="button" class="hub-outline" data-try>Try this set</button></div><p role="status" id="challengeStatus"></p></div>';
    bindChallengeClose(dialog);
    const input = dialog.querySelector('input');
    const status = el('challengeStatus');
    if(score!==null)input.value=message+' '+url;
    async function copyLink() {
      try {
        if (!navigator.clipboard?.writeText) throw Error('Clipboard unavailable');
        await navigator.clipboard.writeText(input.value);
        status.textContent = score===null?'Link copied.':'Score and link copied.';
      } catch (_) {
        input.focus(); input.select();
        status.textContent = 'Select and copy the link using your device controls.';
      }
    }
    dialog.querySelector('[data-copy]').onclick = copyLink;
    dialog.querySelector('[data-share]').onclick = async () => {
      if (!navigator.share) return copyLink();
      try { await navigator.share({ title: 'Expedition JEE challenge', text: message, url }); }
      catch (error) { if (error.name !== 'AbortError') await copyLink(); }
    };
    dialog.querySelector('[data-try]').onclick = async () => {
      const button = dialog.querySelector('[data-try]');
      button.disabled = true;
      try {
        const questions = await resolveChallenge(info);
        if (!dialog.open) return;
        dialog.close(); runAdvancedPractice(questions, readAdvancedSeen(), info);
      } catch (_) { status.textContent = 'Could not load this challenge. Please try again.'; }
      finally { button.disabled = false; }
    };
    openChallengeDialog(dialog);
  }
  function readAdvancedSeen() {
    try { return JSON.parse(localStorage.getItem('advanced2025Seen') || '{}'); } catch (_) { return {}; }
  }
  async function resolveChallenge(info) {
    if (!subjects.some(s => s.id === info.subject) || !Array.isArray(info.ids) ||
        info.ids.length < 1 || info.ids.length > 16 || new Set(info.ids).size !== info.ids.length) throw Error('Invalid challenge');
    const all = await getAdvancedManifest();
    const questions = info.ids.map(id => all.find(q => q.id === id && q.subject === info.subject));
    if (questions.some(q => !q)) throw Error('Invalid challenge');
    return questions;
  }
  function openIncomingChallenge() {
    const params = new URLSearchParams(location.search);
    if (params.get('challenge') !== 'adv2025') return;
    const app = el('mainApp');
    if (!app) return;
    const start = async () => {
      const info = { subject: params.get('subject'), ids: (params.get('ids') || '').split(',') };
      const dialog = challengeDialog();
      dialog.innerHTML = '<div class="library-shell">' + challengeHeader('Classmate challenge') +
        '<p role="status" id="challengeStatus">Loading challenge…</p></div>';
      bindChallengeClose(dialog); openChallengeDialog(dialog);
      try {
        const questions = await resolveChallenge(info);
        if (!dialog.open) return;
        const subject = subjects.find(s => s.id === info.subject).name;
        dialog.innerHTML = '<div class="library-shell">' + challengeHeader('Classmate challenge') +
          '<p>' + esc(subject) + ' · ' + questions.length + ' questions · JEE Advanced 2025</p>' +
          '<button type="button" class="hub-primary" data-start>Start challenge</button></div>';
        bindChallengeClose(dialog);
        dialog.querySelector('[data-start]').onclick = () => {
          dialog.close(); runAdvancedPractice(questions, readAdvancedSeen(), info);
        };
      } catch (_) {
        if (dialog.open) el('challengeStatus').textContent = 'This challenge is unavailable or the link is invalid.';
      }
    };
    if (getComputedStyle(app).display !== 'none') return void start();
    const observer = new MutationObserver(() => {
      if (getComputedStyle(app).display !== 'none') { observer.disconnect(); void start(); }
    });
    observer.observe(app, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
  }

  document.addEventListener('DOMContentLoaded', () => { initHome(); groupNavigation(); openIncomingChallenge(); });
})();

/* Christmas week. Calendar boundaries are in India, independent of device zone. */
(function christmasExpedition(){
  const ist = 19800000;
  function season(now) {
    const date = new Date(now + ist);
    const year = date.getUTCFullYear() - Number(date.getUTCMonth() === 0);
    const start = Date.UTC(year,11,25) - ist, bonusStart = Date.UTC(year+1,0,1) - ist, end = Date.UTC(year+1,0,6) - ist;
    return now >= start && now < end ? {year,bonusStart,end} : null;
  }

  const rounds = [
    ['Mathematics',
      ['Four red and three gold ornaments are all distinct. How many ways can they be arranged in a line with no two gold ornaments adjacent?',
        ['144','720','1,440','2,880'],2,'Arrange the four red ornaments in 4! ways. The five gaps around them can hold at most one gold ornament each. Choose three gaps and permute the gold ornaments. The total is 24 × 10 × 6 = 1,440.'],
      ['A star sits at (3, 4). Which line through the star is tangent to x² + y² = 25?',
        ['3x + 4y = 25','4x + 3y = 25','3x − 4y = −7','4x − 3y = 0'],0,'The radius from the origin to (3, 4) is normal to the tangent. So 3(x − 3) + 4(y − 4) = 0, which gives 3x + 4y = 25.']],
    ['Physics',
      ['A sled starts from rest and slides 10 m down a 37° incline. The kinetic friction coefficient is 0.25. Take g = 10 m/s², sin 37° = 0.6 and cos 37° = 0.8. Find its final speed.',
        ['4 m/s','2√30 m/s','10 m/s','4√5 m/s'],3,'Friction acts uphill. The net acceleration is g(sin θ − μ cos θ) = 10(0.6 − 0.2) = 4 m/s². Then v² = 2as = 80, giving v = 4√5 m/s.'],
      ['Two identical lamps of fixed resistance are connected in series to an ideal battery. They are then wired in parallel to the same battery. How does total power change?',
        ['Doubles','Quadruples','Halves','Stays the same'],1,'The equivalent resistance falls from 2R to R/2. Since the voltage stays fixed, total power V²/Rₑ increases by a factor of four.']],
    ['Chemistry',
      ['At 1 atm, which aqueous solution has the lowest freezing point? Assume ideal behaviour and full dissociation. Concentrations are in mol/kg.',
        ['0.15 NaCl','0.11 CaCl₂','0.30 glucose','0.08 AlCl₃'],1,'Compare i × m in ΔTf = iKf m. The values are 0.30, 0.33, 0.30 and 0.32. Calcium chloride gives the largest depression and the lowest freezing point.'],
      ['A sealed ornament holds an ideal gas at 300 K. Its pressure rises by 20% at constant volume with no loss of gas. What is the final temperature?',
        ['320 K','340 K','360 K','375 K'],2,'From PV = nRT with V and n fixed, P/T is constant. The pressure ratio is 1.2, so T₂ = 1.2 × 300 = 360 K.']],
    ['Advanced bonus',
      ['A fair die is rolled until the first six. Given that every earlier roll was odd, what is the probability that the six appeared on the third roll?',
        ['1/8','1/4','1/6','1/24'],0,'For a six on roll n with only odd rolls before it, the probability is (1/2)ⁿ⁻¹ × 1/6. Summing over n ≥ 1 gives 1/3. The third-roll case has probability 1/24, so the conditional probability is (1/24)/(1/3) = 1/8.'],
      ['A small bead slides from rest on a smooth track into a vertical circular loop of radius R. What minimum release height above the bottom keeps it in contact throughout the inside of the loop?',
        ['2R','3R','7R/2','5R/2'],3,'At the top, the limiting normal force is zero. Gravity supplies mv²/R, so v² = gR. Energy conservation gives mgh = 2mgR + mv²/2, hence h = 5R/2.']]
  ];

  // Keep the two original questions first in each round so existing stars still count.
  [
    [
      ['How many real solutions does |x² − 5| = 4 have?', ['1','2','3','4'],3,'Split the absolute value into x² = 9 and x² = 1. Each has two real roots, giving ±3 and ±1.'],
      ['If α and β are the roots of x² − 4x + 1 = 0, find α³ + β³.', ['52','60','64','48'],0,'The sum of the roots is 4 and the product is 1. Use (α + β)³ − 3αβ(α + β) = 64 − 12 = 52.'],
      ['Choose two distinct numbers at random from 1 to 10 inclusive. What is the probability their product is even?', ['2/9','7/9','1/2','4/5'],1,'Only two odd numbers give an odd product. There are 10 odd pairs out of 45 possible pairs. The complementary probability is 35/45 = 7/9.'],
      ['Find the coefficient of x⁴ in (1 + x)⁶(1 − x)².', ['15','−4','−10','6'],2,'Multiply by 1 − 2x + x². The required coefficient is C(6,4) − 2C(6,3) + C(6,2) = 15 − 40 + 15 = −10.']
    ],[
      ['A 1 kg cart moving at 6 m/s sticks to a stationary 2 kg cart. How much kinetic energy is lost?', ['6 J','12 J','18 J','0 J'],1,'Conservation of momentum gives a joint speed of 6/3 = 2 m/s. The kinetic energy falls from 18 J to 6 J, a loss of 12 J.'],
      ['A small satellite moves from one circular orbit to another with four times the original radius around the same planet. What is the new period?', ['2T','4T','8T','16T'],2,'Kepler’s law gives T² proportional to r³. The period ratio is √(4³) = 8.'],
      ['A 6 μF capacitor charged to 12 V is disconnected and placed in parallel with an uncharged 3 μF capacitor. Find the common voltage.', ['8 V','6 V','4 V','9 V'],0,'Initial charge is 72 μC. The parallel capacitance is 9 μF. With total charge conserved, the final potential is 72/9 = 8 V.'],
      ['A string fixed at both ends has a fundamental frequency of 120 Hz. Its tension is quadrupled without changing its length or mass. Find the new third harmonic.', ['360 Hz','480 Hz','1,440 Hz','720 Hz'],3,'Wave speed scales as the square root of tension. The new fundamental is 240 Hz. Its third harmonic is 3 × 240 = 720 Hz.']
    ],[
      ['How many unpaired electrons are in a free Fe³⁺ ion in its ground state? Iron has atomic number 26.', ['2','3','4','5'],3,'Neutral Fe is [Ar] 3d⁶ 4s². Remove the two 4s electrons and one 3d electron. Hund’s rule places the five remaining d electrons in separate orbitals.'],
      ['A first-order reaction is 75% complete in 20 minutes. How long does it take from the start to reach 93.75% completion?', ['25 min','30 min','40 min','60 min'],2,'A quarter remains after two half-lives, so each half-life is 10 minutes. At 93.75% completion, 1/16 remains. That takes four half-lives or 40 minutes.'],
      ['At constant temperature, a mixture at equilibrium for N₂(g) + 3H₂(g) ⇌ 2NH₃(g) is compressed to half its volume. What is Qc immediately after compression?', ['Kc/4','Kc/2','2Kc','4Kc'],0,'Every concentration doubles before reaction occurs. The numerator scales by 2² and the denominator by 2⁴. Thus Qc becomes Kc/4 and the mixture shifts toward ammonia.'],
      ['Which molecule has zero net dipole moment despite polar bonds?', ['NH₃','BF₃','H₂O','SO₂'],1,'BF₃ is trigonal planar. Its three equal bond dipoles at 120° cancel. The other molecules have pyramidal or bent geometries with nonzero resultant dipoles.']
    ],[
      ['A uniform solid sphere rolls without slipping down a slope through a vertical drop h, starting from rest. What fraction of its final kinetic energy is rotational?', ['1/5','2/7','2/5','5/7'],1,'For a solid sphere I = 2mR²/5 and ω = v/R. The rotational energy is mv²/5 and the translational energy is mv²/2. Their sum is 7mv²/10, so the fraction is 2/7.'],
      ['For real x, determine the minimum of (x² + 4)/(x² + 2x + 2).', ['1/2','2 − √2','3 − √5','1'],2,'Set the ratio equal to y. The resulting quadratic is (1 − y)x² − 2yx + 4 − 2y = 0. A real root requires −y² + 6y − 4 ≥ 0. The lower endpoint 3 − √5 is attained at a double root.'],
      ['Initially 1 mol of N₂O₄ is placed in an empty vessel. At equilibrium 50% dissociates into NO₂ and the total pressure is 3 bar. Find the dimensionless Kp for N₂O₄ ⇌ 2NO₂ with standard pressure 1 bar.', ['4','2','1','8'],0,'At equilibrium there are 0.5 mol N₂O₄ and 1 mol NO₂. Their partial pressures are 1 and 2 bar respectively. Divide each by 1 bar and evaluate Kp = 2²/1 = 4.'],
      ['A box contains three red and two blue balls. Draw twice without replacement. Given that at least one ball is red, what is the probability that the first ball is blue?', ['1/5','2/5','1/2','1/3'],3,'The chance of at least one red is 1 − (2/5)(1/4) = 9/10. A blue first ball requires red second under this condition. The joint probability is (2/5)(3/4) = 3/10. Divide to get 1/3.']
    ]
  ].forEach((extra,i)=>rounds[i].push(...extra));


  const newYearRound=['New Year Bonus',
    ['How many positive factors of 2025 are perfect squares?', ['6','4','8','12'],0,'2025 = 3⁴ × 5². A square has even exponents. There are three choices for the exponent of 3 and two for that of 5, giving 6.'],
    ['A firework bursts at rest into three equal pieces. Two fly at 12 m/s and 16 m/s in perpendicular directions. Find the speed of the third piece immediately after the burst.', ['4 m/s','14 m/s','20 m/s','28 m/s'],2,'Total momentum stays zero. Equal masses make the third velocity opposite to the sum of the other two. Its magnitude is √(12² + 16²) = 20 m/s.'],
    ['A first-order reaction is 75% complete in 40 minutes. What fraction of reactant remains after 1 hour?', ['1/16','1/8','1/4','3/8'],1,'A quarter remains after 40 min, which is two half-lives. In 60 min three half-lives pass, so the remaining fraction is (1/2)³.'],
    ['Two fair dice are rolled. Given that their sum is even, what is the probability that their product is divisible by 4?', ['1/4','1/3','2/3','1/2'],3,'An even sum requires matching parity. Of the 18 equally likely pairs, nine have two even numbers and hence a product divisible by 4. The other nine have odd products.'],
    ['A charged capacitor is disconnected from its battery. A dielectric of relative permittivity 4 fills the gap. What fraction of the initial stored energy remains?', ['1/4','1/2','2','4'],0,'The charge stays fixed while capacitance increases fourfold. Since U = Q²/(2C), the new energy is one quarter of the original.'],
    ['For N₂(g) + 3H₂(g) ⇌ 2NH₃(g), an equilibrium mixture is compressed to half its volume at constant temperature. Immediately after compression, what is Qc/Kc?', ['4','2','1/4','1/2'],2,'All concentrations double before reaction occurs. The numerator scales by 2² and the denominator by 2⁴. Since Qc initially equalled Kc, their new ratio is 1/4.']
  ];

  const css = `
    :host{display:block;margin:0 0 18px;color:#fff;line-height:1.45;font:normal 15px/1.45 system-ui,sans-serif;text-align:left}
    *{box-sizing:border-box}
    .winter{position:relative;isolation:isolate;overflow:hidden;border-radius:22px;background:linear-gradient(112deg,#092d36 20%,#105349 72%,#147267);color:white;box-shadow:inset 0 0 0 1px #ffffff21}
    .copy{padding:23px 28px}
    svg{position:absolute;bottom:0;right:0;height:100%;max-width:49%;z-index:-1}
    .label{font-size:11px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:#ffdc91}
    h2{margin:6px 0;font:700 clamp(25px,3.2vw,38px)/1.1 Georgia,serif;letter-spacing:-.6px}
    p{margin:7px 0 16px;color:#deeee9}
    button{cursor:pointer;border:0;border-radius:12px;padding:12px 17px;font:700 14px/1.35 system-ui;color:#152f33;background:#ffda8e}
    button:hover{filter:brightness(1.08)}button:focus-visible{outline:3px solid #47baff;outline-offset:2px}
    .actions{display:flex;gap:18px;align-items:center;flex-wrap:wrap}
    time{font:700 15px/1.3 ui-monospace,monospace;font-variant-numeric:tabular-nums;color:white;display:block}
    small{display:block;color:#c8e6de;font:500 12px/1.5 system-ui}
    dialog{box-sizing:border-box;width:min(520px,94vw);max-height:90dvh;padding:24px;border:1px solid #3e726b;border-radius:22px;background:#0c3237;color:#fff;text-align:left;overscroll-behavior:contain}
    dialog::backdrop{background:#03131cbd}
    .top{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .close{background:#ffffff15;color:white;padding:8px 12px}
    .list{display:grid;gap:10px;margin:16px 0}
    .list button{background:#16474b;color:#fff;text-align:left;border:1px solid #52807e}
    .list button:not(:disabled):hover{background:#20575a}
    .list button:disabled{cursor:default;filter:none}
    .list .correct{background:#17583e;border-color:#8ee9aa}
    .list .wrong{background:#652e39;border-color:#ff9f99}
    .stars{float:right;color:#ffda8e;letter-spacing:3px}
    .prompt{font-size:18px;font-weight:600;margin-top:16px}
    .winter-buttons{display:flex;gap:8px;flex-wrap:wrap}
    .rank-link{background:#123d43;color:white;border:1px solid #79aa9e}
    @media(max-width:500px){.winter-buttons{gap:5px}.winter-buttons button{padding:10px 9px!important;font-size:13px!important}}
    .ranks{padding:0 0 18px}.ranks div{display:flex;justify-content:space-between;padding:12px;border-bottom:1px solid #46706a}
    .ranks div{gap:12px;overflow-wrap:anywhere}.ranks strong{white-space:nowrap}.mine,.ranks strong{color:#ffdf99}.board{margin:12px 6px 0 0;background:#e1f6ee}
    .sync{margin-top:10px}.stars{font-size:12px;letter-spacing:1px}
    .calendar,.extras{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}
    .calendar button,.extras button{background:#184c49;color:white;border:1px solid #468578;padding:10px 6px}
    .calendar .today,.extras button:first-child,.gift-link{background:#a32743;color:white;border:1px solid #ee8394}
    .calendar button:disabled{opacity:.6;cursor:default}
    .extras button:last-child{grid-column:1/-1}
    .gift-label{margin-top:22px}
    canvas{display:block;width:min(100%,44vh);height:auto;margin:12px auto}
    :host(.welcome) .copy{padding:16px}
    :host(.welcome) h2{font-size:26px}
    :host(.welcome) svg{max-width:36%;height:auto}
    :host(.welcome) .actions{align-items:flex-start;flex-direction:column;gap:10px}
    :host(.welcome) .copy p{font-size:14px;margin:5px 0 10px}
    :host(.welcome) .winter-buttons button{font-size:13px;padding:10px}
    @media(max-width:600px){
      .winter-buttons{max-width:100%}
      :host(.welcome) .rank-link{display:none}
      .winter svg{height:auto;max-width:45%;width:45%}
      .copy{padding:14px}
    }
    :host(.student-home) .winter-buttons{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));width:min(100%,540px)}
    :host(.student-home) .winter-buttons button{padding:11px 6px;overflow-wrap:anywhere}
    :host(.student-home) .shortcut{background:#123d43;border:1px solid #79aa9e;color:white}
    :host(.student-home) .actions{flex-direction:column;align-items:flex-start;gap:12px}
    :host(.student-home) .copy p{margin-bottom:12px}
    @media(max-width:640px){
      :host(.student-home) .winter-buttons{grid-template-columns:repeat(2,minmax(0,1fr))}
      :host(.student-home) .winter-buttons button{padding:10px 4px!important;min-height:44px}
    }
    .notice{display:block;margin:12px 0 0;font:600 13px/1.5 system-ui;color:#fff2c9;max-width:455px;background:#08192fbb;border-radius:10px;padding:8px 12px}
    :host(.newyear) .winter{background:radial-gradient(ellipse at 95% 10%,#6646aa 0,transparent 46%),linear-gradient(115deg,#101735,#262667 80%,#343870)}
    :host(.newyear) .winter:before{content:'✦    ✧  ⋆    ✦';position:absolute;right:6%;top:4%;font:38px Georgia;color:#ffe198;pointer-events:none;z-index:-1}
    :host(.newyear) dialog{background:#151d43;border-color:#928bde}
    :host(.newyear) .gift-link,:host(.newyear) .rank-link,:host(.newyear) .shortcut,:host(.newyear) .rounds button{background:#333673;color:white;border-color:#928bde}
    :host(.newyear) .new-round{background:#ffe1a2;color:#21224c;grid-column:1/-1}
    :host(.newyear) .winter-buttons{flex-wrap:wrap}
    @media(max-width:640px){:host(.newyear) .winter:before{font-size:17px;right:5%;top:10px}}
    .snow{animation:drift 12s linear infinite}
    @keyframes drift{to{transform:translateY(80px)}}
    @media(prefers-reduced-motion:reduce){.snow{animation:none}}
    @media(max-width:740px){.copy{padding:18px}.copy p{max-width:100%;font-size:13px}.copy .actions{flex-direction:column;align-items:flex-start;gap:10px}.actions button{padding:11px 12px}.winter svg{height:auto;width:53%;max-width:53%;bottom:0;right:-2%}.copy h2{font-size:clamp(23px,6vw,30px)}dialog{padding:18px}time{font-size:13px}}
    @media(max-width:390px){.winter svg{max-width:46%;width:46%}}
    :host(.newyear) .winter{container-type:inline-size;background:linear-gradient(110deg,#101638,#292064)}
    :host(.newyear) .winter:before{display:none}
    .celebrate{position:absolute;inset:0 0 0 45%;isolation:isolate}
    .winter svg.summit{position:absolute;width:100%;height:100%;max-width:none;inset:0;mask-image:linear-gradient(90deg,transparent,#000 20%);pointer-events:none}
    .celebrate .burst{animation:skyBloom 3.6s ease-out infinite;transform-origin:0 0}
    @keyframes skyBloom{
      0%{opacity:0;transform:translateY(56px) scale(.025)}
      9%{opacity:1;transform:translateY(0) scale(.075)}
      35%{opacity:1;transform:scale(.9)}
      59%{opacity:.92;transform:translateY(4px) scale(1)}
      85%,100%{opacity:0;transform:translateY(28px) scale(1.13)}
    }
    .celebrate.paused .burst{animation:none}
    .spark-toggle{position:absolute;right:12px;top:12px;background:#0b103dcc;border:1px solid #ffffff66;color:#fff;font:700 14px system-ui;width:34px;height:34px;padding:0;border-radius:50%}
    @media(prefers-reduced-motion:reduce){.celebrate .burst{animation:none}.spark-toggle{display:none}}
    .star-card{position:absolute;bottom:22px;left:16%;right:6%;padding:15px 20px;background:linear-gradient(120deg,#16183af7,#30205afa);border:1px solid #f4daa466;box-shadow:0 6px 25px #090d2a55;border-radius:18px}
    .star-line{display:flex;align-items:center;justify-content:space-between;gap:6px;color:#fff;font-weight:700;font-size:15px}
    .star-line b{font-size:19px;color:#ffdc85;font-variant-numeric:tabular-nums}
    .star-line i{font-style:normal;color:#ffdc85;margin-right:6px}
    .star-line span:last-child{color:#eee6ff;font-size:13px}
    .progress-track{display:flex;gap:4px;margin:9px 0 7px}
    .progress-track span{flex:1;border-radius:8px;height:8px;background:#ffffff29;overflow:hidden}
    .progress-track span:before{content:'';background:linear-gradient(90deg,#ffb852,#fff0ac);display:block;width:var(--fill);height:100%}
    .star-card small{color:#e2dcff}
    :host(.newyear) .copy{position:relative;width:52%;padding:25px 20px 25px 28px}
    :host(.newyear) .copy h2{font-size:clamp(32px,4.2cqw,48px);margin:7px 0}
    :host(.newyear) .copy p{margin:0 0 14px;color:#e4deff;font-size:14px}
    :host(.newyear) .notice{background:transparent;color:#f4deaf;font-size:13px;padding:0;margin:9px 0 0}
    :host(.newyear) .actions{gap:14px}
    :host(.newyear) .deadline{color:#ede5ff}
    :host(.newyear) .deadline+time{color:#ffdf9c}
    :host(.newyear) .launch{background:#ece4ff;color:#29194d}
    :host(.newyear) .new-round{background:linear-gradient(110deg,#ffda81,#ffedb8);font-size:15px}
    @container(min-width:430px) and (max-width:920px){
      .winter .celebrate{background:linear-gradient(#221858,#623a98 40%,transparent 85%)}
      .winter .celebrate svg.summit{width:415px;margin:auto;mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)}
    }
    @container(max-width:920px){
      :host(.newyear) .winter .copy{width:100%;padding:215px 18px 18px}
      .winter .celebrate{inset:0 0 auto;height:210px;z-index:1;pointer-events:none}
      .winter .spark-toggle{pointer-events:auto;top:9px;right:9px}
      .winter svg.summit{mask-image:linear-gradient(#000 68%,transparent);height:210px;width:100%;max-width:none;inset:0}
      .winter .star-card{bottom:0;left:16px;right:16px;padding:10px 14px;border-radius:14px}
      .winter .star-line{font-size:14px}
      .winter .star-line b{font-size:16px}
      .winter .progress-track{margin:6px 0;height:7px}
      .winter .star-card small{font-size:11px}
      :host(.newyear) .winter .copy h2{font-size:28px}
      :host(.newyear) .winter .copy .label{margin-top:8px}
      :host(.newyear) .winter .copy p{margin-bottom:10px}
      :host(.newyear) .winter .copy .notice{font-size:12px}
      :host(.newyear) .copy .actions>div:last-child{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
    }
  `;
  function summitScene(){
    const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
    const shell=(x,y,r,color,delay)=>`<g transform="translate(${x} ${y}) scale(${r})" stroke="${color}" fill="${color}">
      <g class="burst" style="animation-delay:${delay}s">
      ${repeat(32,i=>`<g transform="rotate(${i*11.25}) scale(${[1,.64,.84,.57][i%4]})">
        <path d="M0 -11 Q1 -48 6 -77" fill="none" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 4 3 5 6 4 15 4 22"/>
        <circle cx="7" cy="-84" r="2.3"/><circle cx="5" cy="-94" r="1.5" fill="white"/>
        </g>`)}
      <circle r="5" fill="#fff8bd"/></g></g>`;
    return `<svg class="summit" viewBox="0 0 600 390" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <defs>
        <linearGradient id="night" x2="0" y2="1"><stop stop-color="#201859"/><stop offset=".42" stop-color="#7036a3"/><stop offset=".63" stop-color="#ee779c"/><stop offset="1" stop-color="#151939"/></linearGradient>
        <linearGradient id="ridge" x2=".2" y2="1"><stop stop-color="#6263c8"/><stop offset=".84" stop-color="#171b48"/></linearGradient>
        <radialGradient id="aura"><stop stop-color="#ffdb91" stop-opacity=".55"/><stop offset="1" stop-color="#fa7b9e" stop-opacity="0"/></radialGradient>
      </defs>
      <path fill="url(#night)" d="M0 0H600V390H0Z"/>
      <circle cx="326" cy="216" r="180" fill="url(#aura)"/>
      ${repeat(84,i=>`<circle cx="${(i*107)%600}" cy="${(i*i*43+7*i)%219}" r="${i%3*.45+.6}" fill="#ffefd8" opacity=".7"/>`)}
      ${shell(170,106,.88,'#ffdc86',-1.2)}
      ${shell(392,65,.57,'#96f8ff',-2.2)}
      ${shell(520,124,.9,'#ffaddd',-1.67)}
      ${shell(272,53,.36,'#efdfff',-.72)}
      <path fill="#855196" d="M0 198L58 180 136 238 217 190 310 233 427 176 488 223 561 167 600 194V390H0Z"/>
      <path fill="#45418a" d="M0 252L122 206 174 237 243 214 362 265 494 198 563 225 600 210V390H0Z"/>
      <path d="M321 156V91" stroke="#ffe6af" stroke-width="4"/><circle cx="321" cy="90" r="4" fill="#fffbc1"/>
      <path d="M323 94Q340 86 357 96T393 97L381 112 392 127Q373 134 356 126T323 125Z" fill="#ffcc55"/>
      <text x="336" y="117" fill="#361956" font-family="system-ui" font-size="21" font-weight="900">11</text>
      <path fill="url(#ridge)" d="M-20 345L148 245 182 255 250 199 270 205 321 148 352 176 369 174 459 253 482 238 633 326V390H0Z"/>
      <path fill="#252563" d="M321 148L300 216 336 204 372 247 411 265 454 336 514 321 369 174 352 176Z"/>
      <path fill="#fff3dc" d="M197 243L250 199 270 205 321 148 352 176 369 174 428 227 374 201 395 229 331 185 328 205 313 182 278 225 284 208 245 233 254 213Z"/>
      <path fill="#bda9fb" d="M321 148L352 176 369 174 428 227 374 201 395 229 331 185 328 205Z"/>
      <path fill="#181947" d="M0 263Q133 249 284 319L600 237V390H0Z"/>
      <path d="M142 351C146 287 423 293 319 259S329 224 295 208L310 189" stroke="#ffde93" stroke-dasharray="4 7" stroke-linecap="round" stroke-width="3" fill="none"/>
      ${repeat(32,i=>`<path transform="translate(${i*20} ${343-(i%5)*9}) scale(${.5+(i%7)*.13})" fill="#0d1130" d="M0 -60L-12 -33H-7L-18 -12H-11L-23 10H23L11 -12H18L7 -33H12Z"/>`)}
      <path fill="#0d1130" d="M0 321Q174 303 305 338L600 298V390H0Z"/>
    </svg>`;
  }
  function scene(id) {
    const fir=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path fill="#073d39" d="M0 0l-23 46h10l-22 34h14l-24 35h90L21 80h14L13 46h10Z"/><path fill="#e0f8eb" d="M0 0l-16 32 16-6 16 6ZM-13 46l-14 22 27-10 27 10-14-22 10 1-23-9-23 9ZM-21 80l-15 22 36-13 36 13-15-22 14 1-35-12-35 12Z"/></g>`;
    return `<svg aria-hidden="true" viewBox="0 0 430 210" preserveAspectRatio="xMaxYMax meet">
      <defs><pattern id="${id}" width="90" height="80" patternUnits="userSpaceOnUse"><g fill="white"><circle cx="8" cy="16" r="1.7"/><circle cx="51" cy="44" r="1"/><circle cx="78" cy="10" r="1"/><circle cx="30" cy="71" r="1.4"/></g></pattern></defs>
      <circle cx="290" cy="52" r="44" fill="#fff5c5" opacity=".09"/><circle cx="290" cy="52" r="32" fill="#fff1ca"/>
      <path fill="#327c77" d="M10 186L130 85l46 38 67-65 88 80 64-74 50 48v104H10Z"/>
      <path fill="#bde4dd" d="M193 107l50-49 55 50-39-22-9 12-16-13Z"/>
      ${fir(360,58,1.1)}${fir(404,26,1.6)}${fir(102,105,.72)}
      <path fill="#bfe2df" d="M0 210Q80 153 220 166T430 145V210Z"/>
      <path fill="#ab3940" d="M189 124h125v58H189Z"/><path fill="#762d37" d="M189 124l36-38 36 38v58h-72Z"/>
      <path fill="#ffe290" d="M203 136h14v17h-14Zm26 0h15v46h-15Zm41 0h14v17h-14Zm23 0h14v17h-14Z"/>
      <path fill="#ecfffc" d="M177 130l47-52h66l36 52h-66l-36-36-33 36Z"/>
      ${fir(339,90,.97)}${fir(151,37,1.31)}
      <path fill="#ffdb78" d="M151 18l4 10 11 1-9 7 3 11-9-6-10 6 3-11-9-7 11-1Z"/>
      <path stroke="#ffc568" stroke-width="2" fill="none" d="M136 93q20 14 37 4m-56 37q40 18 70-2"/>
      ${[[135,93],[170,98],[117,134],[151,142],[186,132],[149,72],[140,119],[160,159]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="5" fill="${i%2?'#ffda8e':'#f46056'}"/>`).join('')}
      <path fill="#f2fffd" d="M0 210q97-42 205-24t225-13v37Z"/>
      <path fill="#e34c47" d="M116 168h32v26h-32Zm36 6h24v20h-24Z"/><path fill="#ffda8e" d="M128 168h7v26h-7Zm33 6h6v20h-6Z"/>
      <rect class="snow" width="430" y="-80" height="290" fill="url(#${id})" opacity=".65"/>
    </svg>`;
  }

  document.addEventListener('DOMContentLoaded',()=>{
    function checkWinter(){
    const event = season(Date.now());
    if (!event) {
      const now = Date.now();
      const next = Date.UTC(new Date(now+ist).getUTCFullYear(),11,25)-ist;
      setTimeout(checkWinter, Math.min(86400000, Math.max(1000,next-now)));
      return;
    }
    document.body.classList.add('christmas-season');
    const panels=[],memory=new Map(),prefix='e11:christmas:'+event.year+':';
    let session,earned=0,bonus=false;
    const capacity=()=>rounds.length*6;
    const allowed=k=>k>=0&&k<capacity()&&(k<18||k>=24||unlocked());
    const eventName=()=>bonus?'New Year Bonus':'Christmas';

    const mask=stars=>(stars||[]).reduce((v,i)=>v|(1<<i),0);
    const indices=bits=>Array.from({length:capacity()},(_,i)=>i).filter(i=>bits&(1<<i));
    const count=i=>indices((earned>>>(6*i))&63).length;
    const total=()=>indices(earned).length;
    const unlocked=()=>count(3)>0||count(0)+count(1)+count(2)===18;
    // One card per subject per day. Earlier gifts stay open until the event ends.
    const gifts=[
      ['How many subsets of a set with 5 elements have even size?','16. Toggle one fixed element to pair each even subset with an odd subset. Half of the 32 subsets are even.'],
      ['Two snowballs have equal momentum. If one has twice the mass, how do their kinetic energies compare?','The heavier one has half the kinetic energy because K = p²/(2m).'],
      ['Why does ice float on liquid water?','Hydrogen bonding creates an open lattice in ice. It takes more space per molecule, making ice less dense.'],
      ['What is the sum of the roots of x³ − 6x² + 11x − 6 = 0?','6. By Vieta’s formula the sum is the negative of the x² coefficient divided by the leading coefficient.'],
      ['A pendulum clock goes up a mountain. Does it gain or lose time?','It loses time. As g decreases, the period 2π√(L/g) increases.'],
      ['What is the oxidation state of chromium in Cr₂O₇²⁻?','+6. Balance the charge using 2x + 7(−2) = −2.'],
      ['Find the number of diagonals in a regular octagon.','20. Each of 8 vertices connects to 5 non-neighbours. Divide by 2 because every diagonal was counted twice.'],
      ['A satellite is in circular orbit. How much work does gravity do over half an orbit?','Zero. Gravity stays perpendicular to the instantaneous displacement, so the speed stays constant.'],
      ['Which has the larger bond angle, NH₃ or H₂O?','NH₃, about 107° versus 104.5°. Water has two lone pairs that compress the bond angle more strongly.'],
      ['Evaluate the infinite sum 1 + 2/3 + 4/9 + …','3. The common ratio is 2/3, so the sum is 1/(1 − 2/3).'],
      ['What happens to the energy of an isolated charged capacitor if its capacitance doubles?','It halves. The charge is fixed and U = Q²/(2C).'],
      ['What is the pH of 0.001 M HCl assuming complete dissociation and ideal behaviour?','3. The hydrogen ion concentration is 10⁻³ M and pH = −log₁₀[H⁺].'],
      ['When does x + 9/x attain its minimum for x > 0?','At x = 3. AM–GM gives a lower bound of 6, attained when x = 9/x.'],
      ['What fraction of a projectile’s flight time has elapsed at its highest point, for equal launch and landing heights without drag?','Half. Vertical acceleration is constant, so ascent and descent take equal time.'],
      ['How many sigma and pi bonds are there in ethyne?','Three sigma and two pi. The carbon triple bond contains one sigma and two pi bonds, plus two C–H sigma bonds.'],
      ['A fair coin is tossed four times. What is the probability of exactly two heads?','3/8. Choose two of four positions for heads, giving six outcomes out of sixteen.'],
      ['A star is 3 light-years away. How long does its light take to reach us in vacuum?','3 years. A light-year is the distance light travels in vacuum in one year.'],
      ['How many radial nodes are there in a 4p orbital?','Two. The radial node count is n − ℓ − 1 = 4 − 1 − 1.'],
      ['If z = 1 + i, what is z⁸?','16. Squaring gives 2i, raising to the fourth gives −4, and squaring again gives 16.'],
      ['A thin hoop rolls without slipping. What fraction of its kinetic energy is rotational?','Half. I = mR² and ω = v/R make the rotational and translational energies equal.'],
      ['At the halfway point of a weak acid titration with strong base, how are pH and pKa related?','pH = pKa under the usual buffer approximation. Equal concentrations of acid and conjugate base make the logarithmic term zero.'],
      ['What is the slope of the tangent to y = x³ − 3x at x = 2?','9. Differentiate to get 3x² − 3, then substitute x = 2.'],
      ['A string’s vibrating length is halved at fixed tension and linear density. How does the fundamental frequency change?','It doubles. Wave speed is unchanged and f = v/(2L).'],
      ['Why does a catalyst leave the equilibrium constant unchanged at fixed temperature?','It speeds up both directions without changing the standard Gibbs energy difference. K depends on that difference and temperature.']
    ];
    const daysOpen=()=>Math.min(8,8-Math.ceil((event.bonusStart-Date.now())/86400000));
    const dayLabel=d=>d===7?'Jan 1':'Dec '+(25+d);
    const missed=()=>indices(session.tried&~earned).filter(allowed);

    function read(k){
      try{return JSON.parse(localStorage.getItem(k))||memory.get(k)||{};}catch{return memory.get(k)||{};}
    }
    function persist(s){
      const data={bits:earned,tried:s.tried,reviewed:s.reviewed,cursor:s.cursor,dirty:s.dirty};
      memory.set(s.key,data);
      try{localStorage.setItem(s.key,JSON.stringify(data));}catch{}
    }
    function status(s,text){
      if(session!==s)return;
      s.message=text;
      for(const p of panels)p.root.querySelector('.sync').textContent=text;
    }
    function redraw(){
      for(const p of panels)if(p.dialog.open&&p.root.querySelector('.rounds'))p.menu();
    }
    function flush(s){
      if(session!==s||!s.ref||s.busy||Date.now()>=event.end)return;
      const bits=earned,version=s.version,cursor=s.cursor,dirty=s.dirty;
      const attempted=s.tried,seen=s.reviewed;
      if(!dirty&&!bits&&!attempted&&!seen)return;
      s.busy=true;
      status(s,'Saving event progress…');
      s.db.runTransaction(async tx=>{
        const snap=await tx.get(s.ref);
        if(session!==s||Date.now()>=event.end)return;
        const old=snap.data()||{},stars=indices(bits|mask(old.stars));
        const entry=old.entry||s.scores.doc().id;
        const tried=(old.tried||0)|attempted,reviewed=(old.reviewed||0)|seen;
        tx.set(s.ref,{entry,stars,tried,reviewed,cursor:dirty?cursor:old.cursor??cursor,updated:firebase.firestore.FieldValue.serverTimestamp()});
        if(!old.entry||old.stars.length!==stars.length)tx.set(s.scores.doc(entry),{score:stars.length});
        return {entry,stars,tried,reviewed};
      }).then(saved=>{
        if(!saved||session!==s)return;
        s.entry=saved.entry;
        earned|=mask(saved.stars);s.tried|=saved.tried;s.reviewed|=saved.reviewed;
        if(version===s.version)s.dirty=false;
        persist(s);
        status(s,'Saved to your account');
      }).catch(()=>status(s,'Sync pending · reconnect or reopen to retry')).finally(()=>{
        s.busy=false;
        if(version!==s.version)flush(s);
      });
    }
    function mark(cursor){
      const s=session;
      s.cursor=cursor;s.dirty=true;s.version++;
      persist(s);flush(s);
    }
    function watch(s){
      s.stop?.();
      status(s,'Checking saved progress…');
      s.stop=s.ref.onSnapshot({includeMetadataChanges:true},snap=>{
        if(session!==s||snap.metadata.hasPendingWrites)return;
        const remote=snap.data()||{},bits=mask(remote.stars);
        s.entry=remote.entry;
        earned|=bits;
        s.tried|=remote.tried||0;s.reviewed|=remote.reviewed||0;
        if(!s.dirty&&remote.cursor!=null)s.cursor=remote.cursor;
        persist(s);
        if(snap.metadata.fromCache)status(s,'Offline · sync pending');
        else if(s.dirty||earned!==bits||s.tried!==(remote.tried||0)||s.reviewed!==(remote.reviewed||0)){s.dirty=true;persist(s);flush(s);}
        else status(s,remote.entry?'Saved to your account':'Ready to sync');
        redraw();
      },()=>{if(session===s){s.stop=null;status(s,'Sync unavailable · reopen to retry');}});
    }
    function connect(){
      let user;
      try{user=window.firebase?.auth?.()?.currentUser;}catch{}
      const linked=!!user&&!user.isAnonymous;
      const id=user?.uid||(typeof state!=='undefined'&&state.explorerName)||'guest';
      const key=prefix+'v2:'+id;
      if(key===session?.key&&session.linked===linked)return;
      const prev=session;
      prev?.stop?.();
      panels.forEach(p=>p.dialog.close());
      const local=read(key);
      const s=session={key,linked,ownName:linked?String(user.displayName||'').trim().split(/\s+/)[0]:'',cursor:local.cursor??-1,dirty:!!local.dirty,version:0};
      const legacy=Number(read(prefix+id))&255;
      const carry=prev&&!prev.linked&&prev.key!==key&&(linked||user?.isAnonymous);
      const guest=carry?earned:0;
      s.tried=(local.tried||0)|(carry?prev.tried:0);
      s.reviewed=(local.reviewed||0)|(carry?prev.reviewed:0);
      earned=(local.bits||0)|guest|mask(indices(legacy).map(i=>Math.floor(i/2)*6+i%2));
      if(carry&&prev.dirty){s.cursor=prev.cursor;s.dirty=true;}
      // Transferred guest stars now belong to this profile only.
      if(carry&&(guest||prev.dirty||prev.reviewed||prev.tried)){
        memory.delete(prev.key);
        try{localStorage.removeItem(prev.key);localStorage.removeItem(prev.key.replace(prefix+'v2:',prefix));}catch{}
      }
      if(earned||s.dirty||s.tried||s.reviewed)persist(s);
      if(!linked){status(s,'Sign in with Google to sync stars and join the leaderboard.');return;}
      try{
        s.db=firebase.firestore();
        const board=s.db.collection('christmasBoards').doc(String(event.year));
        s.ref=board.collection('players').doc(id);
        s.scores=board.collection('scores');
        watch(s);
      }catch{status(s,'Cloud sync unavailable');}
    }
    function rankLabel(id,s,isNewYear){
      if(id===s.entry)return s.ownName&&!s.ownName.includes('@')?s.ownName+' (you)':'You';
      const names=isNewYear?['Nova','Orbit','Aurora','Spark','Comet','Zenith']:['Holly','Comet','Snowflake','Pine','Rudolph','Gingerbread'];
      return names[id.charCodeAt(0)%names.length]+' · '+id.slice(-5);
    }
    function finishText(isNewYear,stars,max,roundStars){
      if(stars===max)return 'All '+max+' stars earned! Challenge complete.';
      if(isNewYear&&roundStars===6)return 'New Year round complete! 6/6 stars earned.';
      return '';
    }
    const retry=()=>{if(session?.ref){if(!session.stop)watch(session);else if(session.dirty)flush(session);}};
    window.addEventListener('online',retry);
    function switchEvent(){
      bonus=true;
      rounds.push(newYearRound);
      document.body.classList.replace('christmas-season','newyear-season');
      for(const {root,host,dialog} of panels){
        dialog.close();
        host.classList.add('newyear');
        root.querySelector('.winter svg')?.remove();
        const art=document.createElement('div');
        art.className='celebrate';
        art.innerHTML=summitScene()+'<button class="spark-toggle" type="button" aria-label="Pause fireworks" title="Pause fireworks">Ⅱ</button><div class="star-card"><div class="star-line"><span><i>★</i>Your stars</span><span><b>0</b> / 30</span></div><div class="progress-track" role="progressbar" aria-label="Stars earned" aria-valuemin="0" aria-valuemax="30">'+'<span></span>'.repeat(5)+'</div><small></small></div>';
        root.querySelector('.winter').prepend(art);
        const toggle=art.querySelector('button');
        toggle.onclick=()=>{
          const paused=art.classList.toggle('paused');
          toggle.textContent=paused?'▶':'Ⅱ';
          toggle.title=paused?'Play fireworks':'Pause fireworks';
          toggle.setAttribute('aria-label',toggle.title);
        };

        root.querySelector('.winter').setAttribute('aria-label','New Year Bonus');
        dialog.setAttribute('aria-label','New Year Bonus');
        root.querySelector('.copy .label').textContent='✦ '+(event.year+1)+'  /  January 1–5';
        root.querySelector('.copy h2').textContent='New Year Bonus';
        root.querySelector('.copy p').textContent='30 JEE questions · 24 recall cards';
        root.querySelector('.notice').textContent='Your Christmas stars carry over. Solve six new questions to climb the leaderboard.';
        root.querySelector('.deadline').textContent='Ends Jan 5 · 11:59 PM IST';
        root.querySelector('.new-round').hidden=false;
      }
    }
    function update(){
      const now=Date.now();
      if(!bonus&&now>=event.bonusStart&&now<event.end)switchEvent();
      const left=Math.ceil(((bonus?event.end:event.bonusStart)-now)/1000);
      if(left<=0){
        clearInterval(clock);
        setTimeout(checkWinter,1000);
        session?.stop?.();session=null;
        window.removeEventListener('online',retry);
        document.body.classList.remove('christmas-season','newyear-season');
        panels.forEach(({host,dialog})=>{dialog.close();host.remove();});
        return false;
      }
      connect();

      const two=n=>String(Math.floor(n)%60).padStart(2,'0');
      const remaining=Math.floor(left/86400)+'d '+two(left/3600%24)+':'+two(left/60)+':'+two(left);
      panels.forEach(({root,refreshHome})=>{
        if(session)refreshHome?.();
        if(bonus){
          const stars=total(), track=root.querySelector('.progress-track');
          if(track.getAttribute('aria-valuenow')!==String(stars)||track.dataset.mask!==String(earned)){
            track.dataset.mask=String(earned);
            track.setAttribute('aria-valuenow',stars);
            root.querySelector('.star-line b').textContent=stars;
            [...track.children].forEach((el,i)=>el.style.setProperty('--fill',Math.min(6,Math.max(0,stars-i*6))*100/6+'%'));
            const won=count(4);
            root.querySelector('.star-card small').textContent=stars===30?'All 30 stars earned!':won===6?'All six New Year stars earned!':won+' of 6 New Year stars earned';
            root.querySelector('.new-round').textContent=won===6?'Review New Year questions':won?'Continue New Year round':'Play six new questions';
          }
        }
        const eventLabel=root.querySelector('dialog .top .label');
        const deadline=total()===capacity()?'Challenge complete · Event ends in':'Event ends in';
        if(eventLabel.textContent!==deadline)eventLabel.textContent=deadline;
        root.querySelectorAll('time').forEach(t=>t.textContent=remaining);
        root.querySelector('.launch').textContent=total()===capacity()?'Review all '+capacity()+' stars':earned?'Continue · '+total()+'/'+capacity()+' ★':'Start challenge →';
      });
      return true;
    }
    for(const selector of ['#jeeHub .hub-heading','#screen-subjects > .study-strip','#introModal .intro-content h1']){
      const anchor=document.querySelector(selector);
      if(!anchor) continue;
      const host=document.createElement('div');
      host.className='christmas-expedition';
      if(selector.startsWith('#introModal'))host.classList.add('welcome');
      const root=host.attachShadow({mode:'open'});
      root.innerHTML=`<style>${css}</style><section class="winter" aria-label="Christmas event">
        ${scene('snow'+panels.length)}
        <div class="copy"><div class="label">★ Christmas week</div>
        <h2>Christmas Expedition</h2><p>24 JEE questions · Daily gifts · Share your stars</p>
        <div class="actions"><div class="winter-buttons"><button hidden class="new-round">Play six new questions</button><button class="launch">Start challenge →</button><button class="gift-link">Daily gifts</button><button class="rank-link">Leaderboard</button></div><div><small class="deadline">Ends Dec 31 · 11:59 PM IST</small><time role="timer"></time></div></div><aside class="notice">New Year Bonus begins at midnight IST on Jan 1. Six new questions. Your stars carry over. Ends Jan 5 at 11:59 PM IST.</aside></div>
        </section><dialog aria-label="Christmas Expedition"><div class="top"><div><div class="label">Event ends in</div><time role="timer"></time></div><button class="close">Close ×</button></div><small class="sync" role="status"></small><div class="body"></div></dialog>`;
      if(selector.startsWith('#jeeHub')){
        host.classList.add('student-home');
        anchor.before(host);
      }else anchor.after(host);
      const dialog=root.querySelector('dialog'),body=root.querySelector('.body');
      const eventPanel={root,host,dialog,menu};
      panels.push(eventPanel);
      const button=(label,fn,parent=body)=>{
        const b=document.createElement('button');
        b.type='button';b.innerHTML=label;b.onclick=fn;parent.append(b);return b;
      };
      async function leaderboard(){
        if(!update())return;
        const s=session;
        body.innerHTML='<h2>'+eventName()+' leaderboard</h2><p>Top 100 · Equal stars share a rank</p><div class="ranks" role="status"></div>';
        dialog.scrollTop=0;
        const rows=body.querySelector('.ranks');
        const finished=finishText(bonus,total(),capacity(),bonus?count(4):0);
        if(finished){
          const summary=document.createElement('p');
          summary.className='mine';summary.textContent='★ '+finished;
          body.querySelector('h2').after(summary);
          button('Share scorecard',results).className='board';
        }
        button('All rounds',menu).focus();
        if(!s.scores){
          rows.textContent='Sign in to see the '+eventName()+' rankings.';
          button('Continue with Google',b=>{dialog.close();window.studySync.signin(b.currentTarget);});
          return;
        }
        rows.textContent='Loading scores…';
        try{
          const result=await s.scores.where('score','>',0).orderBy('score','desc').limit(100).get({source:'server'});
          if(session!==s||!rows.isConnected)return;
          rows.textContent='';
          const heading=document.createElement('p');
          heading.textContent='Your stars · '+total()+'/'+capacity();
          rows.append(heading);
          let last,rank;
          result.docs.forEach((doc,index)=>{
            const score=doc.data().score;
            if(last!==score){rank=index+1;last=score;}
            const line=document.createElement('div'),value=document.createElement('strong');
            value.textContent=score+' ★';
            line.append('#'+rank+'   '+rankLabel(doc.id,s,bonus),value);
            if(doc.id===s.entry)line.className='mine';
            rows.append(line);
          });
          if(result.size===1&&result.docs[0].id===s.entry)rows.append('You’re the first player on the board. Other players appear when they sync their first star.');
          if(!result.size)rows.append('No stars yet. Earn the first one!');
        }catch{rows.textContent='Rankings unavailable. Check your connection and try again.';button('Retry',leaderboard,rows);}
      }
      function calendar(){
        if(!update())return;
        body.innerHTML='<h2>Daily gifts</h2><p>Three quick recall cards a day. Reveal the answer, then mark it reviewed. Your stars stay separate.</p><div class="calendar"></div><p>'+(daysOpen()===8?'All 24 cards are open through Jan 5.':'New gifts open at midnight IST.')+'</p>';
        const grid=body.querySelector('.calendar');
        for(let d=0;d<8;d++){
          const locked=d>=daysOpen(),done=indices((session.reviewed>>>(3*d))&7).length;
          const btn=button(dayLabel(d)+'<small>'+(locked?'Locked':done===3?'✓ Reviewed':done+'/3 cards')+'</small>',()=>{
            const first=[0,1,2].find(n=>!(session.reviewed&(1<<(3*d+n))));
            card(3*d+(first??0));
          },grid);
          btn.disabled=locked;
          if(d===daysOpen()-1)btn.className='today';
        }
        button('All rounds',menu);
        dialog.scrollTop=0;
      }
      function card(k){
        if(!update()||k>=daysOpen()*3)return;
        const [prompt,answer]=gifts[k],d=Math.floor(k/3);
        body.innerHTML='<div class="label gift-label">'+dayLabel(d)+' · '+rounds[k%3][0]+' · '+(k%3+1)+'/3</div><div class="prompt">'+prompt+'</div><p role="status"></p><div class="actions"></div>';
        const actions=body.querySelector('.actions');
        button('Daily gifts',calendar,actions).className='close';
        const reveal=button('Reveal answer',()=>{
          body.querySelector('[role=status]').textContent=answer;
          reveal.remove();
          button('Mark reviewed ✓',()=>{
            if(!update()||!dialog.open)return;
            session.reviewed|=1<<k;
            mark(session.cursor);
            const next=[1,2].map(n=>3*d+(k+n)%3).find(n=>!(session.reviewed&(1<<n)));
            if(next!==undefined)return card(next);
            body.innerHTML='<h2>Gift complete!</h2><p>'+dayLabel(d)+' · 3 of 3 cards reviewed. You have reviewed '+indices(session.reviewed).length+' cards in all.</p>';
            button('Daily gifts',calendar).focus();
            button('All rounds',menu).className='close';
          },actions).focus();
        },actions);
        reveal.focus();
      }
      function results(){
        if(!update())return;
        body.innerHTML='<h2>'+eventName()+' scorecard</h2><p>Share your stars without sharing your account details.</p>';
        const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
        canvas.width=canvas.height=1080;
        canvas.setAttribute('aria-label',total()+' of '+capacity()+' stars. '+rounds.map(([name],i)=>name+' '+count(i)+'/6').join(', '));
        const bg=ctx.createLinearGradient(0,0,1080,1080);
        bg.addColorStop(0,bonus?'#101735':'#06252c');bg.addColorStop(1,bonus?'#503790':'#126353');
        ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1080);
        ctx.strokeStyle='#e6ba73';ctx.lineWidth=3;ctx.strokeRect(38,38,1004,1004);
        ctx.textAlign='center';
        function line(text,y,size,color='#fff7e1'){
          ctx.fillStyle=color;ctx.font='bold '+size+'px system-ui';ctx.fillText(text,540,y,900);
        }
        line('✦   EXPEDITION 11   /   JEE   ✦',128,34,'#ffdc90');
        line(total()===capacity()?eventName()+' champion':bonus?'New Year Bonus':'Christmas Expedition',245,74);
        line(total()+' / '+capacity()+' ★',405,128,'#ffda8e');
        rounds.forEach(([name],i)=>{
          const y=510+i*(bonus?82:94);
          ctx.fillStyle='#ffffff12';ctx.fillRect(100,y-56,880,78);
          ctx.font='bold 39px system-ui';ctx.textAlign='left';ctx.fillStyle='#ffffff';ctx.fillText(name,130,y);
          ctx.textAlign='right';ctx.fillStyle='#ffda8e';ctx.fillText('★'.repeat(count(i))+'☆'.repeat(6-count(i)),944,y);
        });
        ctx.textAlign='center';
        line(indices(session.reviewed).length+' recall cards reviewed',942,38);
        line(bonus?'JAN 1 - 5, '+(event.year+1):'DEC 25, '+event.year+'   —   DEC 31, '+event.year,1001,28,'#c1e2d3');
        body.append(canvas);
        const actions=document.createElement('div');actions.className='actions';body.append(actions);
        button('All rounds',menu,actions).className='close';
        button('Download PNG',()=>{
          const link=document.createElement('a');
          link.download='Expedition-'+eventName()+'-'+(event.year+Number(bonus))+'.png';link.href=canvas.toDataURL();link.click();
        },actions);
        if(navigator.canShare)canvas.toBlob(blob=>{
          if(!blob||!actions.isConnected)return;
          const data={files:[new File([blob],eventName()+'.png',{type:'image/png'})]};
          if(navigator.canShare(data))button('Share',()=>navigator.share(data).catch(e=>{
            if(e.name!=='AbortError')actions.append('Use Download PNG to share this card.');
          }),actions);
        });
        dialog.scrollTop=0;
      }
      function review(){
        if(!update())return;
        const todo=missed();
        body.innerHTML='<h2>Second chance</h2><p>'+(todo.length?'Retry a missed question. Solve it to earn its star and clear it from this list.':'No missed questions left. Incorrect answers from now on will appear here.')+'</p><div class="list"></div>';
        todo.forEach(k=>button(rounds[Math.floor(k/6)][0]+' · Question '+(1+k%6),()=>question(Math.floor(k/6),1+k%6,true),body.querySelector('.list')));
        button('All rounds',menu);
        dialog.scrollTop=0;
      }

      function menu(){
        if(!update())return;
        body.innerHTML='<h2>'+(total()===capacity()?'★ '+eventName()+' champion':'Collect your stars')+'</h2><p>'+total()+' of '+capacity()+' stars · '+(unlocked()?'Advanced bonus unlocked!':'Finish all three subjects to unlock the bonus.')+'</p><div class="extras"></div><div class="resume"></div><div class="list rounds"></div><small>One star per correct answer. Retry freely. Only you see your name here. Other players see a nickname.</small>';
        const extras=body.querySelector('.extras');
        button('Daily gifts',calendar,extras);
        button('Second chance ('+missed().length+')',review,extras);
        button('Share scorecard',results,extras);
        const pos=session.cursor;
        if(total()<capacity()&&allowed(pos)){
          const i=Math.floor(pos/6),n=pos%6+1;
          button('Resume '+rounds[i][0]+' · Q'+n,()=>question(i,n),body.querySelector('.resume'));
        }
        rounds.forEach(([name],i)=>{
          const locked=i===3&&!unlocked();
          const stars='★'.repeat(count(i))+'☆'.repeat(6-count(i));
          const b=button('<span class="stars">'+(locked?'Locked':stars)+'</span>'+name,()=>question(i,1),body.querySelector('.list'));
          b.disabled=locked;
          b.setAttribute('aria-label',name+(locked?' locked':' '+count(i)+' of 6 stars'));
        });
        button(eventName()+' leaderboard',leaderboard).className='board';
        if(!session.linked)button('Sign in to sync',b=>{dialog.close();window.studySync.signin(b.currentTarget);}).className='close';
        dialog.scrollTop=0;
        if(dialog.open)body.querySelector('button').focus();
      }

      function question(i,n,revision=false){
        if(!update()||!dialog.open)return;
        mark(6*i+n-1);
        const [prompt,answers,right,why]=rounds[i][n];
        body.innerHTML='<div class="label" style="margin-top:18px">'+rounds[i][0]+' · '+n+' of 6</div><div class="prompt">'+prompt+'</div><div class="list"></div><div role="status"></div><div class="actions"></div>';
        const list=body.querySelector('.list'),actions=body.querySelector('.actions');
        button('All rounds',menu,actions).className='close';
        answers.forEach((answer,j)=>button(String.fromCharCode(65+j)+' · '+answer,()=>{
          if(!update()||!dialog.open)return;
          const ok=j===right;
          for(const option of list.children)option.disabled=true;
          list.children[j].className=ok?'correct':'wrong';
          list.children[right].className='correct';
          const bit=1<<(6*i+n-1),newStar=ok&&!(earned&bit);
          if(newStar)earned|=bit;
          if(!ok){session.tried|=bit;mark(6*i+n-1);}
          if(ok){
            const nextOpen=Array.from({length:capacity()},(_,j)=>(6*i+n+j)%capacity()).find(k=>!(earned&(1<<k))&&allowed(k));
            mark(nextOpen??-1);
            update();
          }
          body.querySelector('[role=status]').innerHTML='<strong>'+(ok?(newStar?'★ Star earned':'Correct · star already earned'):'Correct answer · '+answers[right])+'</strong><p>'+why+'</p>';
          actions.replaceChildren();
          if(!ok)button('Try again',()=>question(i,n,revision),actions).className='close';
          const finished=ok&&newStar&&(i===4||total()===capacity())?finishText(bonus,total(),capacity(),bonus?count(4):0):'';
          if(finished){
            const note=document.createElement('p');
            note.className='mine';note.textContent='★ '+finished;
            actions.before(note);
            button('Share scorecard',results,actions).focus();
            button('Leaderboard',leaderboard,actions);
            button('All rounds',menu,actions).className='close';
            return;
          }
          const next=revision?button('Second chance',review,actions):button(n<6?'Next question →':'See stars',n<6?()=>question(i,n+1):menu,actions);
          next.focus();
        },list));
        dialog.scrollTop=0;
        list.firstChild.focus();
      }
      root.querySelector('.close').onclick=()=>dialog.close();
      if(host.classList.contains('student-home')){
        const shortcuts=root.querySelector('.winter-buttons');
        const addShortcut=(label,open)=>{
          const link=button(label,()=>{
            if(!update())return;
            retry();
            dialog.showModal();
            open();
          },shortcuts);
          link.className='shortcut';
          return link;
        };
        const second=addShortcut('Second chance',review);
        addShortcut('Share scorecard',results);
        const bonus=addShortcut('Advanced bonus',()=>unlocked()?question(3,1):menu());
        eventPanel.refreshHome=()=>{
          const pending=missed().length;
          second.textContent='Second chance'+(pending?' ('+pending+')':'');
          bonus.textContent=unlocked()?'Advanced bonus':'Advanced bonus (locked)';
          root.querySelector('.copy p').textContent=(host.classList.contains('newyear')?'':total()+' of '+capacity()+' stars | ')+indices(session.reviewed).length+' of 24 cards reviewed';
        };
      }
      root.querySelector('.gift-link').onclick=()=>{if(update()){retry();dialog.showModal();calendar();}};
      root.querySelector('.rank-link').onclick=()=>{if(update()){retry();dialog.showModal();void leaderboard();}};
      root.querySelector('.new-round').onclick=()=>{
        if(!update()||!bonus)return;
        retry();dialog.showModal();
        const next=[1,2,3,4,5,6].find(n=>!(earned&(1<<(23+n))));
        question(4,next||1);
      };
      root.querySelector('.launch').onclick=()=>{if(update()){retry();menu();dialog.showModal();}};
    }
    const clock=setInterval(update,1000);
    update();
    }
    checkWinter();
  });
})();
