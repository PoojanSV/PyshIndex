// Input: Gamepad (standard mapping) with keyboard fallback. Exposes Input.S
const Input=(()=>{
const K={},P={},S={mapEdge:0,steer:0,thr:0,brk:0,clu:0,gear:0,stick:[0,0],dipEdge:0,analogClutch:true,clutchEdge:0,cockpit:false,dip:false,day:false,dayEdge:0,startEdge:0,camEdge:0,resetEdge:0,pauseEdge:0,trackEdge:0,lookYaw:0,lookPitch:0,lookHeld:false,lookIdle:0,autoMode:'',pad:null,nav:[],menu:true,menuCam:'main',selReq:null,auto:false};
const T={steer:null,thr:0,brk:0,clu:0,dip:0,active:false}; // touch controls write here (touch.js); active = on-screen controls visible
let flick=0,zone=false,kbGear=0,latch=0,pend=null,shiftT=0,mode=1,lastQ=0,ag=1,agT=0; // mode/ag/agT: automatic gearbox (D / R / N, gear in use, shift hold-off)
addEventListener('keydown',e=>{if(!K[e.code]){K[e.code]=1;const c=e.code;
 if(c==='KeyL')S.dipEdge=1;if(c==='KeyM'&&!(e.target&&/TEXTAREA|INPUT/.test(e.target.tagName)))S.mapEdge=1;if(c==='KeyT')S.clutchEdge=1;if(c==='KeyV')S.dayEdge=1;if(c==='KeyU'&&!(e.target&&/TEXTAREA|INPUT/.test(e.target.tagName))&&typeof Game!=='undefined'&&Game.mode==='play'){Cfg.rain=Cfg.rain?0:1;Cfg.save()}if(c==='KeyE')S.startEdge=1;if(c==='KeyC')S.camEdge=1;if(c==='KeyP')S.resetEdge=1;if(c==='KeyB'&&!(e.target&&/TEXTAREA|INPUT/.test(e.target.tagName)))S.trackEdge=1;
 const typing=e.target&&/TEXTAREA|INPUT/.test(e.target.tagName),g=(typing||Cfg.trans)?undefined:{Digit1:1,Digit2:2,Digit3:3,Digit4:4,Digit5:5,KeyR:-1,KeyN:0,Digit0:0}[c];if(g!==undefined){kbGear=g;pend=null}
 if(Cfg.trans&&!typing){const a={KeyR:'R',KeyN:'N',KeyH:'P',Digit0:'N',Digit1:'D',Digit2:'D',Digit3:'D',Digit4:'D',Digit5:'D'}[c];if(a)S.selReq=a}
 if(!typing){if(c==='KeyX'){if(Cfg.trans)stepSel(1);else{kbGear=Math.min(5,kbGear+1);pend=null}}if(c==='KeyZ'){if(Cfg.trans)stepSel(-1);else{kbGear=Math.max(-1,kbGear-1);pend=null}}   // shift up / down one gear (keeps the clutch hand free)
  if(c==='KeyF'&&window.Touch)Touch.toggle()}}
 if(/Arrow|Space/.test(e.code)&&!(e.target&&/TEXTAREA|INPUT|BUTTON/.test(e.target.tagName)&&e.code==='Space'))e.preventDefault()});
addEventListener('keyup',e=>K[e.code]=0);
// ---- free look: drag on the game view (mouse left / right button, or one finger on empty screen) turns the CAMERA only (S.lookYaw / S.lookPitch).
// Nothing here touches steering, pedals or gears. render.js applies the offsets and eases them back to the default view shortly after release.
{const cv=document.getElementById('c'),PI2=Math.PI*2;let pid=null,lx=0,ly=0,moved=0,dragged=false;
 const can=()=>typeof Game!=='undefined'&&Game.mode==='play'&&!(typeof BigMap!=='undefined'&&BigMap.open);
 cv.addEventListener('pointerdown',e=>{dragged=false;if(pid!==null||!can()||(e.pointerType==='mouse'&&e.button>2))return;pid=e.pointerId;lx=e.clientX;ly=e.clientY;moved=0;S.lookHeld=true;try{cv.setPointerCapture(pid)}catch(_){}});
 cv.addEventListener('pointermove',e=>{if(e.pointerId!==pid)return;const dx=e.clientX-lx,dy=e.clientY-ly;lx=e.clientX;ly=e.clientY;moved+=Math.abs(dx)+Math.abs(dy);
  S.lookYaw=((S.lookYaw+dx*.0065+Math.PI)%PI2+PI2)%PI2-Math.PI;S.lookPitch=Math.max(-1.2,Math.min(.9,S.lookPitch-dy*.005))});   // drag right = view turns right, drag up = look up
 const end=e=>{if(e.pointerId!==pid)return;pid=null;S.lookHeld=false;dragged=moved>6};
 cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
 cv.addEventListener('contextmenu',e=>{if(can())e.preventDefault()});
 addEventListener('click',e=>{if(dragged){dragged=false;e.stopImmediatePropagation()}},true);addEventListener('pointerdown',()=>{dragged=false},true);}   // s25: a drag whose click never came (touch) must not swallow the NEXT click (e.g. the map's X button)   // a camera drag that ends over the mini-map must not open the big map
// Left stick -> gear. 8 sectors of 45deg; E/W = neutral channel. Hysteresis on stick magnitude.
function stickGear(x,y){const m=Math.hypot(x,y);if(m<(zone?.4:.65)){zone=false;return null}zone=true;
 const a=(Math.atan2(x,-y)*180/Math.PI+360)%360;return[3,5,0,-1,4,2,0,1][Math.round(a/45)%8]}
const GP={1:[-.8,-.8],2:[-.8,.8],3:[0,-.9],4:[0,.9],5:[.8,-.8],'-1':[.8,.8],0:[0,0]};
const ramp=(v,t,r)=>v+Math.max(-r,Math.min(r,t-v));
const edge=(n,d)=>{const e=d&&!P[n];P[n]=d;return e};
function poll(dt){
 shiftT=Math.max(0,shiftT-dt);
 const p=(navigator.getGamepads?[...navigator.getGamepads()]:[]).find(x=>x&&x.connected);S.pad=p?p.id:null;
 if(p){const b=i=>(p.buttons[i]&&p.buttons[i].value)||0,tv=i=>{const x=p.buttons[i];return x?(x.value||(x.pressed?1:0)):0}, // tv: digital-trigger fallback
   dz=v=>{const d=Cfg.dead;return Math.abs(v)<d?0:Math.sign(v)*(Math.abs(v)-d)/(1-d)};
  const sx=dz(p.axes[2]||0);S.steer=Math.max(-1,Math.min(1,sx*(.6+.4*Math.abs(sx))*Cfg.steerSens));
  S.stick=[p.axes[0]||0,p.axes[1]||0];
  if(Cfg.trans){const sy=S.stick[1];if(Math.abs(sy)>.7&&!flick){flick=1;stepSel(sy>0?1:-1)}else if(Math.abs(sy)<.35)flick=0}   // auto: flick the left stick down/up = next / previous of P R N D
  const sgr=stickGear(S.stick[0],S.stick[1]);if(sgr!==null)latch=sgr;S.gear=latch;
  const rc=tv(6);S.clu=S.analogClutch?rc:ramp(S.clu,rc>.3?1:0,dt*(rc>.3?8:1));S.thr=tv(7);S.brk=tv(5);
  S.dip=b(4)>.5;if(edge('x',b(2)>.5))S.dayEdge=1;if(edge('a',b(0)>.5)){S.startEdge=1;S.nav.push('ok')}if(edge('b',b(1)>.5))S.nav.push('back');
  [['du',12,'u'],['dd',13,'d'],['dl',14,'l'],['dr',15,'r']].forEach(q=>{if(edge(q[0],b(q[1])>.5))S.nav.push(q[2])});if(edge('y',b(3)>.5))S.camEdge=1;if(edge('bk',b(8)>.5))S.clutchEdge=1;if(edge('st',b(9)>.5))S.resetEdge=1;if(edge('r3',b(11)>.5))S.trackEdge=1;if(edge('l3',b(10)>.5))S.mapEdge=1;
 }else{const k=c=>K[c]?1:0,tc=T.active&&!k('ShiftLeft')&&!k('ShiftRight');
  S.thr=ramp(S.thr,k('KeyW')|k('ArrowUp')|T.thr,dt*4);S.brk=ramp(S.brk,k('KeyS')|k('ArrowDown')|k('Space')|T.brk,dt*5);
  if(tc&&Cfg.tclutch&&!T.clu)S.clu=ramp(S.clu,autoClutch(),dt*(autoClutch()>S.clu?8:3));   // touch auto-clutch: dips for shifts, slips for launches
  else{const kc=k('ShiftLeft')|k('ShiftRight')|T.clu;S.clu=ramp(S.clu,kc,dt*(kc?8:S.analogClutch?5:1))}
  if(pend!==null&&S.clu>=.9){kbGear=pend;pend=null}                                          // touch gear tap: engage once the clutch is down
  const kst=k('KeyD')+k('ArrowRight')-k('KeyA')-k('ArrowLeft');
  S.steer=T.steer!==null?ramp(S.steer,T.steer,dt*8):ramp(S.steer,kst,dt*3);
  S.gear=kbGear;S.stick=GP[kbGear]||GP[0];S.dip=!!K.KeyL||!!T.dip;}
 S.auto=!!Cfg.trans;S.smap=Cfg.smap;if(S.auto){S.clu=0;S.gear=Car.gear;S.stick=GP[0]}
}
// Automatic gearbox lives in physics.js (autoControl). Input only sends the requested selector position: S.selReq = 'P' | 'R' | 'N' | 'D'.
function stepSel(d){const O=['P','R','N','D'],k=O.indexOf(S.selReq||Car.sel);S.selReq=O[Math.max(0,Math.min(3,k+d))]}
// touch auto-clutch target: pulled in while a gear tap is pending (shiftT), slipping while the wheels turn the engine too slowly, otherwise out
function autoClutch(){const c=Car,g=c.gear;if(shiftT>0||pend!==null)return 1;if(g===0)return 0;if(!c.run)return 1;
 const sp=c.spec,r=Math.abs(g<0?sp.rev:sp.gr[g-1])*sp.fd,lock=Math.abs(c.wr)*r*9.549;
 if(lock>=1800)return S.brk>.05?.95:0;if(S.brk>.05||S.thr<.05)return .95;return .62-.4*(lock/1800)}
// touch gear tap: with the clutch assist on, the clutch dips first and the gear is engaged once it is down (neutral needs no clutch)
function setGear(g,assist){if(assist&&Cfg.tclutch&&!Cfg.trans&&g!==0){pend=g;shiftT=.5}else{kbGear=g;pend=null}}
return{S,T,poll,setGear,selTouch(s){S.selReq=s},reset(){S.lookYaw=S.lookPitch=S.lookIdle=0;S.selReq=null;latch=0;kbGear=0;S.gear=0;pend=null;shiftT=0;mode=1;lastQ=0;ag=1;agT=0}}})();
