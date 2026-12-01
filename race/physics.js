// Vehicle physics: RWD car, bicycle model + weight transfer, normalised friction-ellipse tyres,
// engine torque curve + inertia, slipping clutch, H-gearbox, brakes, drag. Solved semi-implicitly
// (engine+axle coupled 2x2 linear solve) so it stays stable at 480 Hz.
const Car=(()=>{
let m=1200,Iz=1700,FD=3.7,PW=1,GRIP=1,OFF=1,LIM=7300,GR={'-1':-3.4,0:0,1:3.6,2:2.2,3:1.5,4:1.1,5:.85}; // per-car, set by Car.setCar()
const g=9.81,A=1.15,B=1.45,L=A+B,H=.52,R=.32,Ie=.2,Ia=2,
TC=[[0,45],[600,115],[1000,160],[1500,195],[2500,238],[3500,265],[4500,282],[5500,262],[6500,222],[7200,165],[7600,0]];   // fuller low end (session 11): the engine pulls from idle, so keyboard clutch drops don't stall / crawl
const T=Math.tanh,tq=r=>{for(let i=1;i<TC.length;i++)if(r<=TC[i][0]){const a=TC[i-1],b=TC[i];return a[1]+(b[1]-a[1])*(r-a[0])/(b[0]-a[0])}return 0};
// Driving assist level (Settings > Driving assist): 0 realistic, 1 balanced (default), 2 arcade. Read live from Cfg.
const AS=()=>{const a=typeof Cfg!=='undefined'?+Cfg.assist:1;return a===0||a===2?a:1};
const FALL=[.7,.86,.93];   // tyre force left when fully sliding (fraction of peak): realistic cars lose a lot, arcade ones hardly any
const fc=p=>p<=1?Math.sin(1.5*Math.atan(1.73*p)):(f=>f+(1-f)*Math.exp(-(p-1)*(p-1)/1.2))(FALL[AS()]); // peaks at p=1, then eases down to FALL (smooth, no kink)
function tire(kn,an,N){const p=Math.hypot(kn,an);if(p<1e-6)return[0,0,0];const F=N*fc(p);return[F*kn/p,-F*an/p,p]}
const c={A,B,x:0,y:0,z:0,pz:0,sl:0,th:0,vx:0,vy:0,r:0,wr:0,we:100,run:true,thrF:0,gear:0,del:0,axf:0,grind:0,muF:1.15,muR:1.15,rhoF:0,rhoR:0,rpm:955,spd:0,crank:0,stalled:false,lim:7300,startRun:true,auto:false,sel:'P',pk:false,ae:-1,thm:1,shT:0,tg:0,lk:false,agT:0,tcs:1,msg:'',msgT:0,ev:[],spec:null,shake:0,hitV:0,hitT:0,dq:[],dqT:0,dmF:0,dmS:0,dmT:0,roll:0,rv:0,flip:false,rq:0,rs:false,dead:false,tpT:0};
c.reset=()=>{const s=Track.start;Object.assign(c,{x:s.x,y:s.y,z:0,pz:0,sl:0,th:s.th,vx:0,vy:0,r:0,wr:0,we:c.startRun?100:0,run:c.startRun,crank:0,stalled:false,gear:0,del:0,thrF:0,axf:0,grind:0,ev:[],dq:[],dqT:0,dmF:0,dmS:0,dmT:0,roll:0,rv:0,flip:false,rq:0,rs:false,dead:false,tpT:0,shake:0,hitV:0,hitT:0,auto:false,sel:'P',pk:false,ae:-1,thm:1,shT:0,tg:0,lk:false,agT:0,msgT:0})};
c.reset();
// ---- s23 ROLLOVER v2: the car body is a rigid box in the roll plane (half-width RA, height RH, centre of gravity RC above the ground, radii of gyration RK2 = I/m).
// It can only pivot about its LOWEST corner (rollStep): I_p x roll'' = -m g d(CG height)/d(roll), with I_p = m (RK2 + R^2) about that corner. Each time a different corner
// lands (side, roof, back on the wheels) angular momentum is conserved about the NEW pivot and a part is lost in the crunch -> heavy, inelastic, no springs / no jiggle.
// trip(): a flank hit only starts a roll if the lateral momentum (about the tyre contact on the obstacle side, minus the impulse at the hit height) lifts the CG over the barrier.
let RA=.93,RH=1.5,RC=.7,RK2=(4*.93*.93+1.5*1.5)/12;c.rg=[RA,RH,RC];
function setRG(s){const b=(s&&s.body)||[1,1,1];RA=.93*b[2];RH=1.5*b[1];RC=.7*b[1];RK2=(4*RA*RA+RH*RH)/12;c.rg=[RA,RH,RC]}
function lowc(p,e){const s=Math.sin(p),co=Math.cos(p);let bi=0,bv=-1e9;for(let i=0;i<4;i++){const zz=i<2?RA:-RA,yy=(i&1)?RH:0,v=(RC-yy)*co+zz*(s+e);if(v>bv){bv=v;bi=i}}return bi}   // corner 0 (+z,0) 1 (+z,top) 2 (-z,0) 3 (-z,top); the lowest one carries the car
function rollStep(dt){
 let p=c.roll,w=c.rv;const i=lowc(p,w<0?-1e-7:1e-7),s=Math.sin(p),co=Math.cos(p),z1=i<2?RA:-RA,y1=(i&1)?RH:0;
 w+=(-g*(z1*co-(RC-y1)*s)/(RK2+z1*z1+(y1-RC)*(y1-RC))-.6*w)*dt;p+=w*dt;
 const j=lowc(p,w<0?-1e-7:1e-7);
 if(j!==i){const s2=Math.sin(p),c2=Math.cos(p),z2=j<2?RA:-RA,y2=(j&1)?RH:0,az=(y1-RC)*s2+z1*c2,ay=(y1-RC)*c2-z1*s2,bz=(y2-RC)*s2+z2*c2,by=(y2-RC)*c2-z2*s2,
   r0=(RK2+az*bz+ay*by)/(RK2+bz*bz+by*by),wb=Math.abs(w),q=Math.round(p/1.5707963),qm=((q%4)+4)%4,
   r=r0+(1-r0)*.65*Math.min(1,Math.max(0,(wb-3)/6));   // a fast tumble rolls over the rounded roof / sill edges instead of slamming flat: part of the momentum is kept
  w*=r*(qm&1||qm===2?.62+.38*Math.min(1,Math.max(0,(wb-3)/5)):.8);   // angular momentum about the new pivot, minus the crunch
  if(wb>1.1){const pw=Math.min(1,wb/7);c.dmT+=pw*.35;   // landing thump: camera shake, sound, crushed body where it lands
   if(c.hitT<=0){c.hitT=.3;c.hitV=wb*1.6;c.ev.push('hit');c.shake=Math.max(c.shake,Math.min(1,wb/5))}
   if(qm&&c.dq.length<10)c.dq.push([(Math.random()-.5)*2.2,qm&1?(qm===1?.92:-.92):0,pw,1,qm&1?.6:1.45,0,qm&1?(qm===1?-1:1):0,qm&1?0:-1])}}
 const q2=Math.round(p/1.5707963);
 if(Math.abs(w)<.15&&Math.abs(p-q2*1.5707963)<.035){c.rv=0;c.rs=true;c.roll=((q2%4)+4)%4===0?0:q2*1.5707963;return}   // settled flat on wheels / side / roof
 c.roll=p;c.rv=w}
function trip(sd,vb0,va0){   // sd = side of the obstacle (+1 right), vb0 / va0 = lateral speed (car frame) before / after the impulse
 if(c.tpT>0||c.flip||Math.abs(c.roll)>.35)return;const vb=vb0*sd,va=va0*sd;if(vb<1)return;
 const L=(vb*RC-(vb-va)*.22*RC/.7)*(1+.9*Math.min(1,Math.max(0,(vb-8)/20)));if(L<=0)return;   // angular momentum / m about the near tyre contact: CG speed x CG height, minus the impulse acting low on the flank
 c.tpT=.3;c.rs=false;c.rv+=sd*L/(RK2+RA*RA+RC*RC);c.vy*=.5}   // the rest of the sideways speed has gone into the roll
// tree trunks (Track.trees, radius .4*scale) are static circles in a coarse grid; the car is 3 circles. Impulse response (restitution .25),
// push-out of the penetration, and a yaw kick from the lever arm. Stopping the wheels this abruptly can stall the engine, like a real car.
const GC=16,CK=(i,j)=>(i+4096)*8192+(j+4096),grid=new Map(),bgrid=new Map(),dgrid=new Map(),CC=[1.45,0,-1.45],CR=.95;let stamp=0;
// (re)build the obstacle grids from the ACTIVE map (`Track`): circles = trees / posts / poles (radius .4*scale), boxes = [cx,cy,hx,hy,th] oriented boxes (buildings, barriers, parked cars).
// Two layers (session 14, flyovers): `Track.boxes` + circles = GROUND layer (ignored while the car is high, c.z > 1.3), `Track.deckBoxes` = deck rails (only while c.z > .8).
function addB(mp,b){const cs=Math.cos(b[4]),sn=Math.sin(b[4]),ex=Math.abs(cs)*b[2]+Math.abs(sn)*b[3],ey=Math.abs(sn)*b[2]+Math.abs(cs)*b[3],o={b,cs,sn,s:0};
 for(let i=Math.floor((b[0]-ex)/GC);i<=Math.floor((b[0]+ex)/GC);i++)for(let j=Math.floor((b[1]-ey)/GC);j<=Math.floor((b[1]+ey)/GC);j++){const k=CK(i,j);if(!mp.has(k))mp.set(k,[]);mp.get(k).push(o)}}
function buildGrid(){grid.clear();bgrid.clear();dgrid.clear();c.dyn=[];c.z=0;c.pz=0;c.sl=0;
 for(const t of Track.trees.concat(Track.posts)){const k=CK(Math.floor(t[0]/GC),Math.floor(t[1]/GC));if(!grid.has(k))grid.set(k,[]);grid.get(k).push(t)}
 for(const b of Track.boxes||[])addB(bgrid,b);
 for(const b of Track.deckBoxes||[])addB(dgrid,b)}
buildGrid();c.setMap=buildGrid;
// shared collision response: push the car out along (nx,ny) by pen, then an impulse on the car circle at lever arm (rx,ry); (hx,hy) = contact point for the dust burst
function resp(nx,ny,pen,rx,ry,hx,hy,ca,sa,wd,mu){c.x+=nx*pen;c.y+=ny*pen;   // s25: wd = width of the obstacle face (m), mu = share of the closing speed this car has to absorb (1 = static obstacle, ~.52 = another car) -> see impact.js
 const vwx=c.vx*ca-c.vy*sa,vwy=c.vx*sa+c.vy*ca,vn=(vwx-c.r*ry)*nx+(vwy+c.r*rx)*ny;
 if(vn<0){const cr=rx*ny-ry*nx,jj=-1.25*vn/(1/m+cr*cr/Iz),ux=vwx+jj*nx/m,uy=vwy+jj*ny/m;
  const ovy=c.vy;c.vx=ux*ca+uy*sa;c.vy=-ux*sa+uy*ca;c.r+=jj*cr/Iz;
  // damage queue (s20): contact point in the car frame (clamped to the body footprint) + power; Render.draw feeds it to CarBody. type 1 = impact (dent), 2 = scrape (scratch)
  const cvx=vwx-c.r*ry,cvy=vwy+c.r*rx,vt=Math.abs(-cvx*ny+cvy*nx),ddx=hx-c.x,ddy=hy-c.y,dlx=Math.max(-2.2,Math.min(2.3,ddx*ca+ddy*sa)),dlz=Math.max(-.93,Math.min(.93,-ddx*sa+ddy*ca));
  if(Cfg.dmgfx&&Math.abs(dlz)>.45&&Math.abs(c.z)<.5)trip(Math.sign(dlz),ovy,c.vy);   // s23: only a hard, low flank hit tips the car (see trip)
  if(vn<-1.5&&c.hitT<=0){c.hitT=.35;c.hitV=-vn;c.hitX=hx;c.hitY=hy;c.shake=Math.min(1,-vn/14);c.ev.push('hit');const ve=-vn*(mu==null?1:mu),pw=Math.min(1,ve/16),sv=Impact.sev(ve,wd);c.hitE=ve;if(c.dq.length<10)c.dq.push([dlx,dlz,pw,1,null,nx*ca+ny*sa,-nx*sa+ny*ca,0,wd==null?1.2:wd]);
   {const w=Math.max(0,Math.min(1,(Math.abs(dlz)-.4)/.4)),fr=dlx>1?1:0;c.dmT+=sv;c.dmF=Math.min(1.5,c.dmF+sv*fr);c.dmS=Math.max(-1.5,Math.min(1.5,c.dmS+Math.sign(dlz||1)*sv*(fr?.5:1)*(w*.7+(fr?.3:0))));   // s22 P5: front hits hurt the engine, off-centre / side hits bend the steering (read in control() when Cfg.dmgfx)
    if(Cfg.dmgfx&&c.dmF>.5&&c.dmF-sv*fr<=.5){c.msg='ENGINE DAMAGED';c.msgT=3}}}
  else if(vn<-.15&&vt>1.2&&c.dqT<=0&&c.dq.length<10){c.dqT=.05;c.dq.push([dlx,dlz,Math.min(1,vt/24),2,null,nx*ca+ny*sa,-nx*sa+ny*ca]);c.ev.push('scrape')}}}
function boxPass(mp,ca,sa,gx,gy){
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const cell=mp.get(CK(gx+i,gy+j));if(!cell)continue;
  for(const o of cell){if(o.s===stamp)continue;o.s=stamp;const b=o.b,cs=o.cs,sn=o.sn,hx=b[2],hy=b[3];
   for(const lx of CC){const rx=ca*lx,ry=sa*lx,dx=c.x+rx-b[0],dy=c.y+ry-b[1],px=dx*cs+dy*sn,py=-dx*sn+dy*cs,qx=Math.max(-hx,Math.min(hx,px)),qy=Math.max(-hy,Math.min(hy,py)),ex=px-qx,ey=py-qy,d2=ex*ex+ey*ey;
    if(d2>=CR*CR)continue;let nx,ny,pen;
    if(d2>1e-8){const d=Math.sqrt(d2);nx=ex/d;ny=ey/d;pen=CR-d}
    else{const ax=hx-Math.abs(px),ay=hy-Math.abs(py);if(ax<ay){nx=px<0?-1:1;ny=0;pen=CR+ax}else{nx=0;ny=py<0?-1:1;pen=CR+ay}}
    resp(nx*cs-ny*sn,nx*sn+ny*cs,pen,rx,ry,b[0]+qx*cs-qy*sn,b[1]+qx*sn+qy*cs,ca,sa,2*(Math.abs(nx)>Math.abs(ny)?hy:hx),1)}}}}
// moving AI traffic (city map): `c.dyn` = [cx,cy,hx,hy,th,z,vx,vy] set every frame by citygfx.js; collision in the traffic car's frame (relative velocity), the AI car is not pushed
c.dyn=[];
function dynPass(ca,sa){for(const b of c.dyn){if(Math.abs(c.z-b[5])>1.6)continue;const ddx=c.x-b[0],ddy=c.y-b[1];if(ddx*ddx+ddy*ddy>30)continue;
  const wx=c.vx*ca-c.vy*sa-b[6],wy=c.vx*sa+c.vy*ca-b[7],pvx=wx,pvy=wy;c.vx=wx*ca+wy*sa;c.vy=-wx*sa+wy*ca;
  const cs=Math.cos(b[4]),sn=Math.sin(b[4]),hx=b[2],hy=b[3];
  for(const lx of CC){const rx=ca*lx,ry=sa*lx,dx=c.x+rx-b[0],dy=c.y+ry-b[1],px=dx*cs+dy*sn,py=-dx*sn+dy*cs,qx=Math.max(-hx,Math.min(hx,px)),qy=Math.max(-hy,Math.min(hy,py)),ex=px-qx,ey=py-qy,d2=ex*ex+ey*ey;
   if(d2>=CR*CR)continue;let nx,ny,pen;
   if(d2>1e-8){const d=Math.sqrt(d2);nx=ex/d;ny=ey/d;pen=CR-d}
   else{const ax=hx-Math.abs(px),ay=hy-Math.abs(py);if(ax<ay){nx=px<0?-1:1;ny=0;pen=CR+ax}else{nx=0;ny=py<0?-1:1;pen=CR+ay}}
   resp(nx*cs-ny*sn,nx*sn+ny*cs,pen,rx,ry,b[0]+qx*cs-qy*sn,b[1]+qx*sn+qy*cs,ca,sa,2*(Math.abs(nx)>Math.abs(ny)?hy:hx),1300/(1300+(c.m||1200)))}
  {const qx_=c.vx*ca-c.vy*sa,qy_=c.vx*sa+c.vy*ca,dvx=qx_-pvx,dvy=qy_-pvy;if(b[8]!==undefined&&dvx*dvx+dvy*dvy>.04){const mr=(c.m||1200)/1300;(c.dynHits||(c.dynHits=[])).push([b[8],-dvx*mr,-dvy*mr])}}   // s19b: the velocity the player lost goes to the AI car (citygfx traffic reads + clears c.dynHits)
  const ux=c.vx*ca-c.vy*sa+b[6],uy=c.vx*sa+c.vy*ca+b[7];c.vx=ux*ca+uy*sa;c.vy=-ux*sa+uy*ca}}
function collide(dt){c.hitT=Math.max(0,c.hitT-dt);c.dqT=Math.max(0,c.dqT-dt);
 const ca=Math.cos(c.th),sa=Math.sin(c.th),gx=Math.floor(c.x/GC),gy=Math.floor(c.y/GC),hi=c.z>1.3;
 if(!hi)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const cell=grid.get(CK(gx+i,gy+j));if(!cell)continue;
  for(const t of cell)for(const lx of CC){
   const rx=ca*lx,ry=sa*lx,dx=c.x+rx-t[0],dy=c.y+ry-t[1],rr=CR+.4*t[2],d2=dx*dx+dy*dy;if(d2>=rr*rr)continue;
   const d=Math.sqrt(d2)||1e-3;resp(dx/d,dy/d,rr-d,rx,ry,t[0],t[1],ca,sa,.8*t[2],1)}}
 stamp++;
 if(!hi&&bgrid.size)boxPass(bgrid,ca,sa,gx,gy);
 if(c.z>.8&&dgrid.size)boxPass(dgrid,ca,sa,gx,gy);
 if(c.dyn.length)dynPass(ca,sa)}
// ignition switch: on -> starter cranks ~0.7 s then engine fires (any gear, like a real car); off -> engine killed, gear stays where it is
c.toggleEngine=()=>{if(c.run){c.run=false;c.stalled=false;c.ev.push('kill')}else if(c.crank>0){c.crank=0}else if(c.auto&&(c.sel==='D'||c.sel==='R')){c.msg='SHIFT TO P OR N TO START';c.msgT=1.8;c.ev.push('deny')}else{c.crank=.7;c.stalled=false;c.ev.push('crank')}};
c.setCar=s=>{m=s.m;Iz=1700*s.m/1200;PW=s.pw*1.18;FD=s.fd;GRIP=s.grip;OFF=s.off||s.grip;LIM=c.lim=s.lim;c.spec=s;setRG(s);
 GR={'-1':-(s.rev||3.4),0:0,1:s.gr[0],2:s.gr[1],3:s.gr[2],4:s.gr[3],5:s.gr[4]}};
c.stats=s=>{let P=0;for(let r=1000;r<=s.lim;r+=100)P=Math.max(P,tq(r)*s.pw*r*.10472);
 return{hp:Math.round(P/745.7),top:Math.round(Math.min(Math.cbrt(.92*P/.39),s.lim*.10472*R/(s.gr[4]*s.fd))*3.6)}};

// ---- AUTOMATIC GEARBOX (P R N D). Selector with interlocks, park pawl (pk), torque-converter style clutch (ae) and shift scheduling.
// c.sel = selector, c.tg = target gear, c.shT = shift timer (clutch opens, gear swaps at .22, clutch closes again), c.lk = converter locked.
const rt=n=>(n<0?GR[-1]:GR[n])*FD;
function pick(){const v=Math.abs(c.vx)/R*9.549;for(let n=1;n<5;n++)if(v*rt(n)<LIM-900)return n;return 5}
function autoControl(I,dt){
 if(!c.auto){c.auto=true;c.sel=c.gear<0?'R':c.gear>0?'D':(Math.abs(c.vx)<.5?'P':'N');c.tg=c.gear;c.shT=0;c.lk=false}
 c.thm=1;c.msgT=Math.max(0,c.msgT-dt);c.agT=Math.max(0,c.agT-dt);
 const q=I.selReq;I.selReq=null;
 if(q&&q!==c.sel){const sp=Math.abs(c.vx);let m='';
  if(q==='P'&&sp>1.2)m='STOP FIRST - cannot select P while moving';
  else if(q==='R'&&c.vx>1.5)m='STOP FIRST - still rolling forward';
  else if(q==='D'&&c.vx<-1.5)m='STOP FIRST - still rolling backward';
  else if(c.sel==='P'&&(q==='R'||q==='D')&&I.brk<.2)m='PRESS BRAKE to leave P';
  if(m){c.msg=m;c.msgT=1.6;c.ev.push('deny')}
  else{c.sel=q;c.ev.push('sel');c.lk=false;
   if(q==='P'||q==='N'){c.gear=0;c.tg=0;c.shT=0}else{c.tg=q==='D'?pick():-1;c.shT=.4}}}
 c.pk=c.sel==='P';
 if(c.shT>0){c.shT=Math.max(0,c.shT-dt);if(c.shT<=.22&&c.gear!==c.tg)c.gear=c.tg}
 else if((c.sel==='D'||c.sel==='R')&&c.gear===0){c.tg=c.sel==='D'?pick():-1;c.shT=.4}
 else if(c.sel==='D'&&c.gear<0||c.sel==='R'&&c.gear>0){c.tg=c.sel==='D'?pick():-1;c.shT=.4}
 // shift scheduling in D: up on wheel-locked rpm (later with more throttle), down when slow, kick-down on full throttle
 if(c.sel==='D'&&c.shT<=0&&c.agT<=0&&c.run&&c.gear>0){const g=c.gear,lr=Math.abs(c.wr)*rt(g)*9.549,ped=I.thr,sm=I.smap===2?1.22:I.smap===0?.8:1,up=Math.min(LIM-700,(2400+(LIM-3100)*Math.pow(ped,1.3))*sm);let n=g;
  const dn=g>1?lr*rt(g-1)/rt(g):0;
  if(g<5&&lr>up&&lr*rt(g+1)/rt(g)>1500)n=g+1;
  else if(g>1&&dn<LIM-800&&((ped>.85&&lr<3300)||lr<(1250+500*ped)*sm))n=g-1;
  if(n!==g){c.tg=n;c.shT=.4;c.agT=.9;c.lk=false}}
 // clutch (torque converter): creep, engine tracks a target rpm on throttle, locks up when synchronised, opens briefly for shifts
 let e=0;
 if(c.run&&c.gear!==0){const rpm=c.rpm,ped=I.thr,capF=560*Math.max(1,PW),lr=c.wr*rt(c.gear)*9.549,slp=Math.abs(rpm-lr);
  let t=34*PW*Math.pow(Math.max(0,rpm-850)/1000,2)/capF;                              // converter: transmitted torque ~ (engine rpm)^2, so the engine settles where its torque matches
  if(ped<.04&&lr>1150&&I.brk<.3)t=Math.max(t,.6);                                       // engine braking when coasting
  let ef=Math.min(1,Math.max(0,t)+(I.brk>.1?0:.035*Math.max(0,1-Math.abs(c.vx)/2.2)));
  if(I.brk>.5&&lr<1800)ef=0;                                                          // hard braking: decouple so the engine never stalls
  if(c.shT>0){if(c.shT>.22)e=0;else{const r=1-c.shT/.22;e=lr>1100?r*r*(3-2*r):ef;c.thm=.4}}
  else{if(c.lk){if(lr<950||slp>500||c.rhoR>1.5)c.lk=false}else if(lr>1100&&slp<150&&c.rhoR<1.2)c.lk=true;e=c.lk?1:ef}
  const tcs=c.rhoR>1?Math.max(.06,1-(c.rhoR-1)*1.2):1;c.tcs=tcs<c.tcs?tcs:Math.min(1,c.tcs+dt*1.2);c.thm*=Math.max(.15,c.tcs);   // traction control: tyres spinning -> cut engine torque
  if(rpm<550)e=Math.min(e,.02)}
 c.ae=e}
// per-frame: gearbox, pedals filter, steering, surface grip
c.control=(I,dt)=>{
 const q=I.gear;
 if(I.auto)autoControl(I,dt);else{c.auto=false;c.ae=-1;c.pk=false;c.thm=1;c.shT=0;
 if(q!==c.gear){ // stick left the gate -> neutral; engaging needs clutch down and no wrong-way motion
  if(q===0)c.gear=0;
  else if(I.clu>.7&&!(q<0&&c.vx>2)&&!(q>0&&c.vx<-2))c.gear=q;
  else{c.grind=.5;c.gear=0}}}
 c.grind=Math.max(0,c.grind-dt);c.shake=Math.max(0,c.shake-dt*2.2);
 c.thrF+=((I.auto&&I.thr>.03?.18+.82*I.thr:I.thr)-c.thrF)*Math.min(1,dt*18);
 if(!I.auto){const a=AS(),th=[9,1.25,1.12][a],gain=[0,.9,1.5][a],fl0=[1,.3,.22][a],fl=fl0+(1-fl0)*Math.max(0,Math.min(1,(2300-c.rpm)/800)),tg=a?Math.max(fl,1-gain*Math.max(0,c.rhoR-th-7*Math.max(0,1-Math.abs(c.vx)/4))):1;   // (slip ratio is inflated below ~4 m/s, so the threshold is relaxed there: clutch launches stay lively)   // traction control: rear tyres spinning / sliding -> cut engine torque
  c.tcs=tg<c.tcs?tg:Math.min(1,c.tcs+dt*(a===2?2.5:1.8));c.thm=c.tcs}
 const dm=.52/Math.pow(1+(Math.abs(c.vx)/7)**2,.7),st=3*dt;      // steering lock shrinks with speed: ~30 deg parked, ~4 deg at 100 km/h (full input = just past the grip limit, so keys / touch can't spin the car)
 c.del+=Math.max(-st,Math.min(st,I.steer*dm+(Cfg.dmgfx?c.dmS*.022*Math.min(1,Math.abs(c.vx)/12):0)-c.del));   // s22: bent steering pulls to one side after side / offset hits
 if(I.startEdge){I.startEdge=0;c.toggleEngine()}
 if(c.crank>0){c.crank-=dt;if(c.crank<=0){c.crank=0;c.run=true;c.stalled=false;c.we=Math.max(c.we,100);c.ev.push('fire')}}
 const ca=Math.cos(c.th),sa=Math.sin(c.th);
 // height (session 14): maps with flyovers provide Track.hgt(x,y,z) = deck height under the car (a car UNDER a deck stays on the ground). c.sl = road slope along the heading (grade force + pitch)
 if(Track.hgt){const tz=Track.hgt(c.x,c.y,c.z);if(tz>.01&&Math.abs(tz-c.z)<.6)c.z=tz;else c.z+=(tz-c.z)*Math.min(1,dt*10);if(c.z<.01&&tz<.01)c.z=0;
  const sl=(Track.hgt(c.x+ca*3,c.y+sa*3,c.z)-Track.hgt(c.x-ca*3,c.y-sa*3,c.z))/6;c.sl+=(sl-c.sl)*Math.min(1,dt*8);c.pz=Math.atan(c.sl)}else{c.z=0;c.sl=c.pz=0}
 const mf=Track.mu(c.x+ca*A,c.y+sa*A),mr=Track.mu(c.x-ca*B,c.y-sa*B);const wg=c.wet||0;c.muF=mf*(mf<.7?OFF:GRIP)*(1-(mf<.7?.1:.22)*wg);c.muR=mr*(mr<.7?OFF:GRIP)*(1-(mr<.7?.1:.22)*wg);   // rain (s19): tarmac grip -22 %, grass / dirt -10 % at full rain
};
c.step=(dt,I)=>{
 const sg=c.vx<0?-1:1,vxa=Math.max(Math.abs(c.vx),1.2),ratio=GR[c.gear]*FD;
 const Fzf=Math.max(800,m*g*B/L-m*c.axf*H/L),Fzr=Math.max(800,m*g*A/L+m*c.axf*H/L);
 // front axle: lateral grip + braking, friction circle
 const a_=AS(),Nf=c.muF*Fzf*[1,1.06,1.12][a_];let[,fyf,pf]=tire(0,(Math.atan2(c.vy+A*c.r,vxa)-c.del*sg)/.15,Nf);
 let fxf=-I.brk*9000*T(c.vx/.4);const hf=Math.hypot(fxf,fyf);if(hf>Nf){fxf*=Nf/hf;fyf*=Nf/hf}c.rhoF=pf;
 // rear axle (driven): slip ratio from wheel speed, derivative for implicit solve
 const Nr=c.muR*Fzr*[1,1.12,1.2][a_],an=Math.atan2(c.vy-B*c.r,vxa)/.15,vm=Math.max(Math.abs(c.vx),2);
 const rear=w=>tire((w*R-c.vx)/vm/.12,an,Nr),r0=rear(c.wr),dF=(rear(c.wr+.2)[0]-r0[0])/.2;
 // engine
 c.rpm=c.we*9.549;let thr=c.thrF*c.thm;
 if(c.run){const idl=c.rpm<1000?Math.min(.38,.15+(1000-c.rpm)/650):.15*Math.max(0,1-(c.rpm-1000)/150);thr=Math.max(thr,idl);if(c.rpm>LIM)thr=0}else thr=0;   // idle governor: holds ~1000 rpm unloaded, but is far too weak to drag the car along or fight the clutch (session 12: was up to 80 % throttle, so nothing could stall)
 const Te=thr*PW*(Cfg.dmgfx?1-.3*Math.min(1,c.dmF):1)*tq(c.rpm)-(18+.012*c.rpm)*(c.run?1-thr:.8)*T(c.we/3);
 // clutch (smooth friction): capacity follows pedal, bite point mid-travel
 const x=Math.min(1,Math.max(0,(I.clu-.2)/.65)),e=c.ae>=0?c.ae:1-x*x*(3-2*x),cap=ratio?560*Math.max(1,PW)*e*(a_&&c.ae<0&&c.run&&Math.abs(c.gear)<=(a_===2?2:1)?Math.min(1,Math.max(0,(c.rpm-440)/(a_===2?1300:900))):1):0,eps=4;   // anti-stall (assist 1-2, ONLY in 1st / reverse (arcade: 2nd too), session 12): clutch lets go a little when revs sag; a wrong gear for the speed now really stalls
 const sl=c.we-c.wr*ratio,Tc0=cap*T(sl/eps),a1=cap/eps*(1-T(sl/eps)**2);
 const Tb=Math.max(I.brk*1700,c.pk?5200:0),Tb0=Tb*T(c.wr),Tb1=Tb*(1-T(c.wr)**2);
 const a=Ie/dt+a1,b=-a1*ratio,d=Ia/dt+a1*ratio*ratio+R*dF+Tb1,r1=Te-Tc0,r2=ratio*Tc0-R*r0[0]-Tb0,det=a*d-b*b;
 c.we=Math.max(0,c.we+(r1*d-b*r2)/det);c.wr+=(a*r2-b*r1)/det;
 if(c.run&&c.rpm<450){c.stT=(c.stT||0)+dt;if(c.stT>.12){c.run=false;c.stalled=true;c.stT=0;c.ev.push('stall')}}else c.stT=Math.max(0,(c.stT||0)-dt*2); // stalled: engine just cuts out, the gear is NOT touched
 const rr=rear(c.wr),fxr=rr[0],fyr=rr[1];c.rhoR=rr[2];
 // body (x fwd, y right, yaw clockwise on screen)
 const cd=Math.cos(c.del),sd=Math.sin(c.del),vs=Math.hypot(c.vx,c.vy),lf=c.roll?1-Math.min(1,Math.max(0,(Math.abs(c.roll-6.283185*Math.round(c.roll/6.283185))-.06)/.3)):1;   // wheels lifted by the roll carry no side force
 const Fx=fxr+fxf*cd-fyf*lf*sd-.39*vs*c.vx-176*T(c.vx/.5)-m*g*c.sl,Fy=fyr*lf+fyf*lf*cd+fxf*sd-.39*vs*c.vy-300*T(c.vy/.3);
 const Mz=A*(fyf*lf*cd+fxf*sd)-B*fyr*lf-[600,1300,2100][a_]*c.r,axb=Fx/m;
 const ox=c.vx,oy=c.vy,or=c.r,nvx=c.vx+(axb+c.vy*c.r)*dt,nvy=c.vy+(Fy/m-c.vx*c.r)*dt;
 c.vx=nvx;c.vy=nvy;c.r+=Mz/Iz*dt;
 // s23 ROLLOVER v2 (see rollStep / trip): roll angle c.roll (rad, + = right side down), rate c.rv, c.rs = settled. |roll| > .5 = body on the ground (tyres do nothing, slides, decel 6 m/s2 + tumble drag); > .9 = engine dead.
 c.tpT=Math.max(0,c.tpT-dt);
 if(Cfg.dmgfx&&(c.roll||c.rv)){if(!c.rs)rollStep(dt);
  const aw=Math.abs(c.roll-6.283185*Math.round(c.roll/6.283185));c.flip=aw>.5;
  if(aw>.9&&!c.dead){c.dead=true;c.run=false;c.stalled=true;c.msg='ROLLED OVER - PRESS B';c.msgT=4}}
 else{if(c.roll||c.rv){c.roll=0;c.rv=0}c.flip=false;c.dead=false}
 if(c.flip){const sp=Math.hypot(ox,oy),dc=6+1.2*Math.min(8,Math.abs(c.rv)),f=sp>1e-6?Math.max(0,sp-dc*dt)/sp:0;c.vx=ox*f;c.vy=oy*f;c.r=or*Math.exp(-(1.5+.25*Math.abs(c.rv))*dt)}c.axf+=(axb-c.axf)*Math.min(1,dt*15);
 const ca=Math.cos(c.th),sa=Math.sin(c.th);
 c.x+=(c.vx*ca-c.vy*sa)*dt;c.y+=(c.vx*sa+c.vy*ca)*dt;c.th+=c.r*dt;collide(dt);c.spd=c.vx*3.6;
};
return c})();
