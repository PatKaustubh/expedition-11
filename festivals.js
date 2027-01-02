(function(){
// Inclusive 2027 event windows in India. Each lab has three targets and a live model.
const labs = [
['01-13','01-16','Lohri · Makar Sankranti · Pongal','🪁','155790','ffe07e','Kite flight','Raise a kite on a taut 20 m line. Set its elevation in degrees.','Height (m)','20 sin θ',[0,30,90],x=>20*Math.sin(x*Math.PI/180),90,0],
['01-25','01-27','Republic Day','🇮🇳','155348','ffbf74','Wheel of motion','Set the wheel speed in rpm. Count spokes passing a point each second.','Spokes/s','24 × rpm ÷ 60',[5,15,25],x=>.4*x],
['02-09','02-13','Vasant Panchami','🌼','774509','ffea79','String tuner','Tune a 0.5 m string of linear density 0.01 kg/m by adjusting tension in N.','Fundamental (Hz)','√(T / 0.01) ÷ (2L)',[4,9,25],x=>10*Math.sqrt(x)],
['03-05','03-07','Maha Shivaratri','🌌','362463','bfdeff','Night sky','Choose a telescope objective focal length in cm with a 2 cm eyepiece at normal adjustment.','Magnification magnitude','fₒ ÷ 2',[8,16,26],x=>x/2],
['03-09','03-11','Eid al-Fitr*','🌙','054d51','fcda89','Crescent orbit','Choose orbital radius in Earth-orbit units around the Sun.','Period (years)','√(r³)',[4,9,16],x=>Math.sqrt(x**3)],
['03-20','03-24','Holi','🎨','862658','75f8ec','Pigment mixer','Add water in mL to 10 mL of 1 M dye. Assume additive volumes.','Concentration (M)','10 ÷ (10 + water)',[10,15,30],x=>10/(10+x)],
['03-27','03-29','Easter','🥚','51458a','ffcadb','Egg hunt','Hide 2 identical tokens in different eggs. Choose the number of eggs.','Possible placements','n(n − 1) ÷ 2',[4,7,12],x=>x*(x-1)/2],
['04-06','04-09','Gudi Padwa · Ugadi','🌿','62335d','ceff94','Banner builder','Stack rows of flags starting with 3 and adding 2 per row. Set row count.','Total flags','n(n + 2)',[3,6,11],x=>x*(x+2)],
['04-13','04-16','Vaisakhi · Vishu · Bihu','🌾','365725','ffe090','Harvest planner','Set the width in m of a rectangular field with perimeter 80 m. Use the shorter side.','Area (m²)','w(40 − w)',[5,12,19],x=>x*(40-x),20],
['05-16','05-18','Eid al-Adha*','✨','154364','fddcb9','Star tiles','Choose the number of vertices of a convex polygon to design a tile.','Diagonals','n(n − 3) ÷ 2',[5,8,13],x=>x*(x-3)/2,30,3],
['05-19','05-22','Buddha Purnima','🪷','63374c','ffd6ca','Ripple tank','Set wave frequency in Hz for ripples travelling at 120 cm/s.','Wavelength (cm)','120 ÷ frequency',[3,8,20],x=>120/x],
['06-19','06-23','Summer Solstice','☀️','903922','fff29d','Solar array','Set the angle in degrees between sunlight and the panel normal. Peak output is 200 W.','Power (W)','200 cos θ',[60,30,0],x=>200*Math.cos(x*Math.PI/180),90,0],
['07-03','07-07','Rath Yatra','🛞','782426','ffd889','Chariot pull','Choose the net horizontal force in kN on a 2000 kg chariot.','Acceleration (m/s²)','1000 F ÷ 2000',[3,7,16],x=>x/2],
['07-31','08-02','Friendship Day','🤝','433676','fac8ff','Study circles','Form a team of three from a group. Choose group size.','Distinct teams','n(n − 1)(n − 2) ÷ 6',[5,8,10],x=>x*(x-1)*(x-2)/6,20,3],
['08-14','08-16','Independence Day','🕊️','075647','ffcf94','Flag hoist','Set time in seconds to hoist a 5 kg flag 12 m. Use g = 10 m/s².','Average lifting power (W)','600 ÷ time',[4,10,24],x=>600/x],
['08-17','08-19','Raksha Bandhan','🧵','85234b','ffdf94','Thread patterns','Choose the number of beads in a line. Each can independently be red or gold.','Colour sequences','2ⁿ',[3,6,9],x=>2**x,12],
['08-24','08-27','Janmashtami','🪈','193c70','96ffcc','Flute maker','Set the length in cm of an ideal open pipe. Sound speed is 340 m/s.','Fundamental (Hz)','17000 ÷ length',[10,20,25],x=>17000/x],
['09-03','09-07','Ganesh Chaturthi','🌺','8a3527','ffdbaa','Sweet stacks','Stack modaks in square layers starting at 1 × 1. Choose layer count.','Total modaks','n(n + 1)(2n + 1) ÷ 6',[3,5,8],x=>x*(x+1)*(2*x+1)/6],
['09-10','09-14','Onam','🌸','355219','ffcd84','Pookalam rings','Choose outer radius in cm for a flower ring of inner radius 2 cm.','Area ÷ π (cm²)','R² − 4',[4,7,11],x=>x*x-4,30,3],
['09-30','10-08','Navratri · Durga Puja','💃','751b67','ffda72','Garba circle','Choose the speed in m/s around a circle of radius 4 m.','Centripetal acceleration (m/s²)','v² ÷ 4',[2,5,8],x=>x*x/4],
['10-09','10-11','Dussehra','🏹','80351b','fff194','Archery range','Set launch speed in m/s at 45°. Ignore drag, use level ground and g = 10 m/s².','Range (m)','v² ÷ 10',[5,12,20],x=>x*x/10],
['10-26','10-31','Diwali · Bhai Dooj','🪔','482161','ffce65','Light circuit','Connect identical 12 Ω lamps in parallel across 6 V. Set lamp count.','Total power (W)','n × 6² ÷ 12',[4,9,15],x=>3*x],
['11-03','11-06','Chhath Puja','🌅','8b4025','ffdfaa','Sunrise optics','Aim a ray from air into water. Set the incidence angle in degrees. Water index is 4/3.','Refraction angle (°)','arcsin(0.75 sin i)',[30,45,60],x=>Math.asin(.75*Math.sin(x*Math.PI/180))*180/Math.PI,90],
['11-12','11-16','Guru Nanak Jayanti','🕯️','214f72','ffe6ac','Community kitchen','Heat water by 10 K. Choose the mass in kg. Specific heat is 4.2 kJ/kg/K.','Heat (kJ)','4.2 × mass × 10',[2,6,12],x=>42*x],
['12-20','12-24','Winter Solstice','❄️','204066','abfaff','Ice lab','Choose ice mass in grams at 0°C. Latent heat of fusion is 334 J/g.','Melting energy (J)','334 × mass',[2,5,10],x=>334*x]
];
const day = s => Date.parse('2027-'+s+'T00:00:00+05:30');
const schedule = [
 ['01-01','01-05','New Year Bonus','🎆','','','Six bonus questions'],
 ...labs,
 ['12-25','12-31','Christmas','🎄','','','Christmas Expedition']
];
const active = now => schedule.find(([a,b])=>day(a)<=now && now<day(b)+86400000);
if(typeof document==='undefined'){module.exports={labs,schedule,active,day}; return}
const date = s=>new Date(day(s)).toLocaleDateString('en-GB',{timeZone:'Asia/Kolkata',day:'numeric',month:'short'});
const modal=document.createElement('dialog');
modal.id='festLab';
document.body.append(modal);
const memory=new Map();
const user=()=>{try{return window.firebase?.auth()?.currentUser?.uid||'guest'}catch{return 'guest'}};
let current,owner,ready=false;
function key(){return 'e11:festival:2027:'+current[0]+':'+owner}
function score(){
 try{return Number(localStorage.getItem(key()))||memory.get(key())||0}catch{return memory.get(key())||0}
}
function open(title,html){
 modal.innerHTML='<button class="exit">Close ×</button><h2>'+title+'</h2>'+html;
 modal.querySelector('.exit').onclick=()=>modal.close();
 if(!modal.open)modal.showModal();
}
function calendar(){
 open('Festival calendar · 2027','<p>India time · Each event runs through the last date shown. * Eid dates are tentative.</p>'+schedule.map(e=>
 '<article '+(e===current?'aria-current="date"':'')+'><small>'+date(e[0])+' – '+date(e[1])+(e===current?' · LIVE':'')+'</small><br><b>'+e[3]+' '+e[2]+'</b><br>'+e[6]+'</article>').join(''));
 modal.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
}
function play(){
 if(current!==active(Date.now())||owner!==user())return refresh();
 const [,,name,icon,,,title,prompt,unit,formula,targets,model,max=30,min=1]=current;
 const n=score();
 if(n>=3)return open(icon+' '+title,'<p>★★★ · All three targets reached!</p><p>'+unit+' = '+formula+'</p><button class="calendar">Festival calendar</button>');
 const fmt=x=>Number(x.toFixed(3));
 const goal=targets[n];
 open(icon+' '+title,`<small>${name} · Target ${n+1} of 3</small><p>${prompt}</p>
 <strong>Target · ${unit} = ${fmt(model(goal))}</strong>
 <label>Input <b></b><input type="range" min="${min}" max="${max}" value="${min}"></label>
 <output></output><details><summary>Formula hint</summary>${unit} = ${formula}</details>
 <p role="status"></p><button class="check">Check setting</button><p><small>Stars saved on this browser only.</small></p>`);
 const slider=modal.querySelector('input'), status=modal.querySelector('[role=status]');
 slider.oninput=()=>{
   modal.querySelector('b').textContent=slider.value;
   modal.querySelector('output').textContent=unit+' = '+fmt(model(+slider.value));
   status.textContent='';
 };
 slider.oninput();
 const check=modal.querySelector('.check');
 check.onclick=()=>{
   if(current!==active(Date.now())||owner!==user())return refresh();
   if(+slider.value!==goal){status.textContent='Try again. Compare the live reading with the target.';return}
   memory.set(key(),n+1);
   try{localStorage.setItem(key(),String(n+1))}catch{}
   status.textContent='★ Matched! '+unit+' = '+formula+' = '+fmt(model(goal));
   slider.disabled=true;
   check.textContent=n===2?'See results':'Next target →';
   check.onclick=play;
   refresh();
 };
}
modal.onclick=e=>{if(e.target.matches('.calendar'))calendar()};
function refresh(){
 const now=Date.now(), event=active(now), uid=user();
 if(!ready||current!==event||owner!==uid){
   ready=true;current=event;owner=uid;
   modal.close();
   document.querySelectorAll('.festHost').forEach(el=>el.remove());
   const body=document.body;
   body.toggleAttribute('data-festival',!!event?.[4]);
   body.style.setProperty('--fest','#'+(event?.[4]||'23315e'));
   body.style.setProperty('--lightFest','#'+(event?.[5]||'ffe0a0'));
   body.style.setProperty('--turn',schedule.indexOf(event)*13+'deg');
 }
 if(now<day('01-01')||now>=day('12-31')+86400000)return;
 const next=schedule.find(e=>day(e[0])>now);
 for(const a of document.querySelectorAll('#jeeHub .hub-heading,#screen-subjects > .study-strip,#introModal .intro-content h1')){
   if(a.parentElement.querySelector('.festHost'))continue;
   const host=document.createElement('div');
   host.className='festHost';
   if(event?.[4]){
     host.innerHTML=`<div class="emblem" aria-hidden="true">${event[3]}</div><small>LIMITED EDITION · <time></time></small><h2>${event[2]}</h2><p>${event[6]} · <span></span></p><button class="lab">Play lab →</button> `;
     host.querySelector('.lab').onclick=play;
   }else if(next)host.textContent='Next · '+next[3]+' '+next[2]+' · '+date(next[0])+' ';
   const btn=document.createElement('button');
   btn.textContent='Festival calendar';btn.onclick=calendar;host.append(btn);
   if(a.matches('.hub-heading')&&event?.[4])a.before(host);else a.after(host);
 }
 if(event?.[4]){
   const sec=Math.ceil((day(event[1])+86400000-now)/1000);
   document.querySelectorAll('.festHost time').forEach(t=>{
     t.textContent=Math.floor(sec/86400)+'d '+[sec/3600%24,sec/60%60,sec%60].map(x=>String(Math.floor(x)).padStart(2,'0')).join(':')+' left';
     const h=t.closest('.festHost');
     h.querySelector('span').textContent=score()+'/3 ★';
     h.querySelector('.lab').textContent=['Play lab →','Continue →','Continue →','View results'][score()];
   });
 }
}
refresh();setInterval(refresh,1000);
document.addEventListener('visibilitychange',refresh);
})();
