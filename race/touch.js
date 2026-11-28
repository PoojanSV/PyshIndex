// Touch controls (phones / tablets) + fullscreen manager.
// Left thumb: steering strip + H-pattern shifter. Right thumb: clutch / brake / throttle. Top row: pause, camera, time of day, high beam, engine, reset.
// Shown automatically on touch devices (or after the first touch on any device); hidden in menus and when a gamepad is connected.
// Fullscreen: browsers only allow it after a user gesture, so it is requested on the first tap / click / key press (Settings > Fullscreen).
const Touch=(()=>{
const S=Input.S,T=Input.T,doc=document,el=(t,c,h)=>{const e=doc.createElement(t);if(c)e.className=c;if(h!==undefined)e.innerHTML=h;return e};
const root=el('div');root.id='touch';
const strip=el('div','tc strip','<i class="knob"></i><span>◀</span><span>▶</span>');
const shift=el('div','tc shifter');
shift.innerHTML='<svg viewBox="0 0 100 100" class="gate"><path d="M16 18V82M50 18V82M84 18V82M16 50H84"/></svg>';
const GP=[[1,16,18],[2,16,82],[3,50,18],[4,50,82],[5,84,18],[-1,84,82],[0,50,50]],gb={};
for(const[g,x,y]of GP){const b=el('b','g'+(g===0?' n':''),g===-1?'R':g===0?'N':g);b.style.left=x+'%';b.style.top=y+'%';b.dataset.g=g;shift.appendChild(b);gb[g]=b}
const knob=el('i','stk');shift.appendChild(knob);
const pClu=el('div','tc pedal clu','<b>CLUTCH</b>'),pBrk=el('div','tc pedal brk','<b>BRAKE</b>'),pThr=el('div','tc pedal thr','<b>GAS</b>');
const top=el('div','tc top'),btn={},engSlot=el('div','engslot');
[['pause','❚❚','Pause'],['cam','CAM','Camera'],['day','TIME','Day / night'],['dip','HIGH','High beam (hold)'],['reset','↺','Restart']].forEach(([k,t,ti])=>{const b=el('div','tb',t);b.title=ti;b.dataset.k=k;top.appendChild(b);btn[k]=b});
top.appendChild(engSlot);root.append(strip,shift,pClu,pBrk,pThr,top);doc.body.appendChild(root);
// the existing engine switch lives in the top row on touch screens
const eng=doc.getElementById('eng');
// ---- layout unit: 1u = 1% of the smaller of (height, width/1.55) so the layout also fits 4:3 tablets
function size(){const u=Math.min(innerHeight,innerWidth/1.55)/100;root.style.setProperty('--u',u+'px')}addEventListener('resize',size);size();
// ---- pointer handling: every control tracks its own pointer so steering + pedals + shifter work together (multi-touch)
const held=new Map();   // pointerId -> {k, el}
function setSteer(e){const r=strip.getBoundingClientRect(),w=r.width-r.height,x=(e.clientX-(r.left+r.width/2))/(w/2);let v=Math.max(-1,Math.min(1,x));
 v=Math.abs(v)<.06?0:Math.sign(v)*(Math.abs(v)-.06)/.94;T.steer=Math.max(-1,Math.min(1,v*Cfg.steerSens));strip.style.setProperty('--sx',v)}
function down(e){const t=e.target.closest('.tc,.tb');if(!t||e.pointerType==='mouse'&&e.button)return;
 on();e.preventDefault();try{t.setPointerCapture(e.pointerId)}catch(_){}
 let k=null;
 if(t===strip){k='steer';setSteer(e)}
 else if(t.closest('.shifter')){const g=e.target.closest('[data-g]');if(g){Input.setGear(+g.dataset.g,true);k='gear'}else k='gear'}
 else if(t===pClu){k='clu';T.clu=1;t.classList.add('on')}
 else if(t===pBrk){k='brk';T.brk=1;t.classList.add('on')}
 else if(t===pThr){k='thr';T.thr=1;t.classList.add('on')}
 else if(t.classList.contains('tb')){k=t.dataset.k;t.classList.add('on');
  if(k==='pause')S.pauseEdge=1;else if(k==='cam')S.camEdge=1;else if(k==='day')S.dayEdge=1;else if(k==='reset')S.resetEdge=1;else if(k==='dip')T.dip=1}
 held.set(e.pointerId,{k,t})}
function move(e){const h=held.get(e.pointerId);if(!h)return;if(h.k==='steer'){e.preventDefault();setSteer(e)}
 else if(h.k==='gear'){const g=doc.elementFromPoint(e.clientX,e.clientY),b=g&&g.closest&&g.closest('[data-g]');if(b&&+b.dataset.g!==h.last&&shift.contains(b)){h.last=+b.dataset.g;Input.setGear(h.last,true)}}}
function up(e){const h=held.get(e.pointerId);if(!h)return;held.delete(e.pointerId);h.t.classList.remove('on');
 if(h.k==='steer'){T.steer=null;strip.style.setProperty('--sx',0)}else if(h.k==='clu')T.clu=0;else if(h.k==='brk')T.brk=0;else if(h.k==='thr')T.thr=0;else if(h.k==='dip')T.dip=0}
root.addEventListener('pointerdown',down);root.addEventListener('pointermove',move);root.addEventListener('pointerup',up);root.addEventListener('pointercancel',up);
root.addEventListener('contextmenu',e=>e.preventDefault());
// the engine switch is a normal button: tapping it toggles the engine (handled in main.js)
// ---- visibility
let shown=false,isTouch=matchMedia('(pointer:coarse)').matches; // touchscreen laptops keep the keyboard layout until the screen is actually touched
function on(){}
addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!isTouch){isTouch=true;doc.body.classList.add('touch');orient()}},true);
if(isTouch)doc.body.classList.add('touch');
// ---- per-frame: show/hide + mirror state (only touches the DOM when something changed)
let lg=-9,lr=-9,lx='';
function update(c,mode){
 const vis=isTouch&&mode==='play'&&!S.pad;if(vis!==shown){shown=vis;root.style.display=vis?'block':'none';(vis?engSlot:doc.body).appendChild(eng);eng.classList.toggle('tb-eng',vis);if(!vis){held.clear();T.steer=null;T.clu=T.brk=T.thr=T.dip=0;[pClu,pBrk,pThr,...Object.values(btn)].forEach(b=>b.classList.remove('on'))}}
 T.active=vis;S.touchUI=isTouch&&!S.pad&&(mode==='play'||mode==='pause');  // HUD keeps the touch layout behind the pause menu
 doc.body.classList.toggle('tshow',vis);
 if(!vis)return;
 if(c.gear!==lg){lg=c.gear;for(const k in gb)gb[k].classList.toggle('cur',+k===c.gear)}
 if(S.gear!==lr){lr=S.gear;for(const k in gb)gb[k].classList.toggle('req',+k===S.gear)}
 const p=GP.find(q=>q[0]===S.gear)||GP[6],x=p[1]+'%,'+p[2]+'%';if(x!==lx){lx=x;knob.style.left=p[1]+'%';knob.style.top=p[2]+'%'}
 btn.dip.classList.toggle('on',S.dip);btn.day.classList.toggle('night',S.day<.25);
 pClu.style.setProperty('--v',S.clu);pBrk.style.setProperty('--v',S.brk);pThr.style.setProperty('--v',c.thrF)}
// engine switch goes into the top row on touch screens (CSS moves it); keep a reference for main.js
// ---- fullscreen -------------------------------------------------------------------------------------------------
const fsEl=()=>doc.fullscreenElement||doc.webkitFullscreenElement,canFs=!!(doc.documentElement.requestFullscreen||doc.documentElement.webkitRequestFullscreen);
let tried=false;
function enter(){const d=doc.documentElement;if(fsEl()||!canFs)return;
 const p=(d.requestFullscreen||d.webkitRequestFullscreen).call(d,{navigationUI:'hide'});
 const after=()=>{ // keep Esc for pause (Chrome/Edge keyboard lock: hold Esc to leave fullscreen) and lock landscape on phones
  try{navigator.keyboard&&navigator.keyboard.lock&&navigator.keyboard.lock(['Escape']).catch(()=>{})}catch(_){}
  try{screen.orientation&&screen.orientation.lock&&isTouch&&screen.orientation.lock('landscape').catch(()=>{})}catch(_){}};
 if(p&&p.then)p.then(after).catch(()=>{});else after()}
function leave(){if(fsEl()){(doc.exitFullscreen||doc.webkitExitFullscreen).call(doc)}}
function toggle(){fsEl()?leave():enter()}
// first gesture of the session -> fullscreen (once; if the player leaves fullscreen we never force it back).
// Browsers only count some events as a user gesture: key down, mouse down, and for touch only pointerup / touchend / click (not pointerdown).
const GEST=['keydown','pointerup','touchend','click'];
function first(e){if(tried)return;if(e.type==='keydown'&&(e.code==='Escape'||e.key==='F11'))return;tried=true;
 GEST.forEach(t=>removeEventListener(t,first,true));if(Cfg.fs)enter()}
GEST.forEach(t=>addEventListener(t,first,true));
doc.addEventListener('fullscreenchange',()=>doc.body.classList.toggle('fs',!!fsEl()));
// ---- portrait hint (phones): the game is a landscape game
const rot=el('div','rot','<div><b>⟲</b><p>Rotate your phone<br>to landscape to drive</p></div>');rot.id='rotate';doc.body.appendChild(rot);
function orient(){doc.body.classList.toggle('portrait',isTouch&&innerHeight>innerWidth)}addEventListener('resize',orient);orient();
return{update,enter,leave,toggle,get supported(){return canFs}}})();
