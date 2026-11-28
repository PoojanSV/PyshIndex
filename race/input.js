// Input: Gamepad (standard mapping) with keyboard fallback. Exposes Input.S
const Input=(()=>{
const K={},P={},S={steer:0,thr:0,brk:0,clu:0,gear:0,stick:[0,0],dipEdge:0,analogClutch:true,clutchEdge:0,cockpit:false,dip:false,day:false,dayEdge:0,startEdge:0,camEdge:0,resetEdge:0,pad:null,nav:[],menu:true,menuCam:'main'};
let zone=false,kbGear=0,latch=0;
addEventListener('keydown',e=>{if(!K[e.code]){K[e.code]=1;const c=e.code;
 if(c==='KeyL')S.dipEdge=1;if(c==='KeyT')S.clutchEdge=1;if(c==='KeyV')S.dayEdge=1;if(c==='KeyE')S.startEdge=1;if(c==='KeyC')S.camEdge=1;if(c==='KeyP')S.resetEdge=1;
 const g={Digit1:1,Digit2:2,Digit3:3,Digit4:4,Digit5:5,KeyR:-1,KeyN:0,Digit0:0}[c];if(g!==undefined)kbGear=g}
 if(/Arrow|Space/.test(e.code))e.preventDefault()});
addEventListener('keyup',e=>K[e.code]=0);
// Left stick -> gear. 8 sectors of 45deg; E/W = neutral channel. Hysteresis on stick magnitude.
function stickGear(x,y){const m=Math.hypot(x,y);if(m<(zone?.4:.65)){zone=false;return null}zone=true;
 const a=(Math.atan2(x,-y)*180/Math.PI+360)%360;return[3,5,0,-1,4,2,0,1][Math.round(a/45)%8]}
const GP={1:[-.8,-.8],2:[-.8,.8],3:[0,-.9],4:[0,.9],5:[.8,-.8],'-1':[.8,.8],0:[0,0]};
const ramp=(v,t,r)=>v+Math.max(-r,Math.min(r,t-v));
const edge=(n,d)=>{const e=d&&!P[n];P[n]=d;return e};
function poll(dt){
 const p=(navigator.getGamepads?[...navigator.getGamepads()]:[]).find(x=>x&&x.connected);S.pad=p?p.id:null;
 if(p){const b=i=>(p.buttons[i]&&p.buttons[i].value)||0,tv=i=>{const x=p.buttons[i];return x?(x.value||(x.pressed?1:0)):0}, // tv: digital-trigger fallback
   dz=v=>{const d=Cfg.dead;return Math.abs(v)<d?0:Math.sign(v)*(Math.abs(v)-d)/(1-d)};
  const sx=dz(p.axes[2]||0);S.steer=Math.max(-1,Math.min(1,sx*(.6+.4*Math.abs(sx))*Cfg.steerSens));
  S.stick=[p.axes[0]||0,p.axes[1]||0];const sgr=stickGear(S.stick[0],S.stick[1]);if(sgr!==null)latch=sgr;S.gear=latch;
  const rc=tv(6);S.clu=S.analogClutch?rc:ramp(S.clu,rc>.3?1:0,dt*(rc>.3?8:1));S.thr=tv(7);S.brk=tv(5);
  S.dip=b(4)>.5;if(edge('x',b(2)>.5))S.dayEdge=1;if(edge('a',b(0)>.5)){S.startEdge=1;S.nav.push('ok')}if(edge('b',b(1)>.5))S.nav.push('back');
  [['du',12,'u'],['dd',13,'d'],['dl',14,'l'],['dr',15,'r']].forEach(q=>{if(edge(q[0],b(q[1])>.5))S.nav.push(q[2])});if(edge('y',b(3)>.5))S.camEdge=1;if(edge('bk',b(8)>.5))S.clutchEdge=1;if(edge('st',b(9)>.5))S.resetEdge=1;
 }else{const k=c=>K[c]?1:0;
  S.thr=ramp(S.thr,k('KeyW')|k('ArrowUp'),dt*4);S.brk=ramp(S.brk,k('KeyS')|k('ArrowDown'),dt*5);
  const kc=k('ShiftLeft')|k('ShiftRight');S.clu=ramp(S.clu,kc,dt*(kc?8:S.analogClutch?5:1));
  S.steer=ramp(S.steer,k('KeyD')+k('ArrowRight')-k('KeyA')-k('ArrowLeft'),dt*3);
  S.gear=kbGear;S.stick=GP[kbGear];S.dip=!!K.KeyL;}
}
return{S,poll,reset(){latch=0;kbGear=0;S.gear=0}}})();
