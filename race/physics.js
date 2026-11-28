// Vehicle physics: RWD car, bicycle model + weight transfer, normalised friction-ellipse tyres,
// engine torque curve + inertia, slipping clutch, H-gearbox, brakes, drag. Solved semi-implicitly
// (engine+axle coupled 2x2 linear solve) so it stays stable at 480 Hz.
const Car=(()=>{
let m=1200,Iz=1700,FD=3.7,PW=1,GRIP=1,OFF=1,LIM=7300,GR={'-1':-3.4,0:0,1:3.6,2:2.2,3:1.5,4:1.1,5:.85}; // per-car, set by Car.setCar()
const g=9.81,A=1.15,B=1.45,L=A+B,H=.52,R=.32,Ie=.3,Ia=2,
TC=[[0,0],[800,90],[1500,150],[2500,215],[3500,255],[4500,275],[5500,255],[6500,215],[7200,160],[7600,0]];
const T=Math.tanh,tq=r=>{for(let i=1;i<TC.length;i++)if(r<=TC[i][0]){const a=TC[i-1],b=TC[i];return a[1]+(b[1]-a[1])*(r-a[0])/(b[0]-a[0])}return 0};
const fc=p=>Math.sin(1.5*Math.atan(1.73*p)); // peaks at p=1, falls to ~70% when sliding
function tire(kn,an,N){const p=Math.hypot(kn,an);if(p<1e-6)return[0,0,0];const F=N*fc(p);return[F*kn/p,-F*an/p,p]}
const c={A,B,x:0,y:0,th:0,vx:0,vy:0,r:0,wr:0,we:100,run:true,thrF:0,gear:0,del:0,axf:0,grind:0,muF:1.15,muR:1.15,rhoF:0,rhoR:0,rpm:955,spd:0,crank:0,stalled:false,lim:7300,startRun:true,ev:[],spec:null,shake:0,hitV:0,hitT:0};
c.reset=()=>{const s=Track.start;Object.assign(c,{x:s.x,y:s.y,th:s.th,vx:0,vy:0,r:0,wr:0,we:c.startRun?100:0,run:c.startRun,crank:0,stalled:false,gear:0,del:0,thrF:0,axf:0,grind:0,ev:[],shake:0,hitV:0,hitT:0})};
c.reset();
// tree trunks (Track.trees, radius .4*scale) are static circles in a coarse grid; the car is 3 circles. Impulse response (restitution .25),
// push-out of the penetration, and a yaw kick from the lever arm. Stopping the wheels this abruptly can stall the engine, like a real car.
const GC=16,grid=new Map(),CC=[1.45,0,-1.45],CR=.95;
for(const t of Track.trees){const k=Math.floor(t[0]/GC)+','+Math.floor(t[1]/GC);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(t)}
function collide(dt){c.hitT=Math.max(0,c.hitT-dt);
 const ca=Math.cos(c.th),sa=Math.sin(c.th),gx=Math.floor(c.x/GC),gy=Math.floor(c.y/GC);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const cell=grid.get((gx+i)+','+(gy+j));if(!cell)continue;
  for(const t of cell)for(const lx of CC){
   const rx=ca*lx,ry=sa*lx,dx=c.x+rx-t[0],dy=c.y+ry-t[1],rr=CR+.4*t[2],d2=dx*dx+dy*dy;if(d2>=rr*rr)continue;
   const d=Math.sqrt(d2)||1e-3,nx=dx/d,ny=dy/d;c.x+=nx*(rr-d);c.y+=ny*(rr-d);
   const vwx=c.vx*ca-c.vy*sa,vwy=c.vx*sa+c.vy*ca,vn=(vwx-c.r*ry)*nx+(vwy+c.r*rx)*ny;
   if(vn<0){const cr=rx*ny-ry*nx,jj=-1.25*vn/(1/m+cr*cr/Iz),ux=vwx+jj*nx/m,uy=vwy+jj*ny/m;
    c.vx=ux*ca+uy*sa;c.vy=-ux*sa+uy*ca;c.r+=jj*cr/Iz;
    if(vn<-1.5&&c.hitT<=0){c.hitT=.35;c.hitV=-vn;c.hitX=t[0];c.hitY=t[1];c.shake=Math.min(1,-vn/14);c.ev.push('hit')}}}}}
// ignition switch: on -> starter cranks ~0.7 s then engine fires (any gear, like a real car); off -> engine killed, gear stays where it is
c.toggleEngine=()=>{if(c.run){c.run=false;c.stalled=false;c.ev.push('kill')}else if(c.crank>0){c.crank=0}else{c.crank=.7;c.stalled=false;c.ev.push('crank')}};
c.setCar=s=>{m=s.m;Iz=1700*s.m/1200;PW=s.pw;FD=s.fd;GRIP=s.grip;OFF=s.off||s.grip;LIM=c.lim=s.lim;c.spec=s;
 GR={'-1':-(s.rev||3.4),0:0,1:s.gr[0],2:s.gr[1],3:s.gr[2],4:s.gr[3],5:s.gr[4]}};
c.stats=s=>{let P=0;for(let r=1000;r<=s.lim;r+=100)P=Math.max(P,tq(r)*s.pw*r*.10472);
 return{hp:Math.round(P/745.7),top:Math.round(Math.min(Math.cbrt(.92*P/.39),s.lim*.10472*R/(s.gr[4]*s.fd))*3.6)}};
// per-frame: gearbox, pedals filter, steering, surface grip
c.control=(I,dt)=>{
 const q=I.gear;
 if(q!==c.gear){ // stick left the gate -> neutral; engaging needs clutch down and no wrong-way motion
  if(q===0)c.gear=0;
  else if(I.clu>.7&&!(q<0&&c.vx>2)&&!(q>0&&c.vx<-2))c.gear=q;
  else{c.grind=.5;c.gear=0}}
 c.grind=Math.max(0,c.grind-dt);c.shake=Math.max(0,c.shake-dt*2.2);
 c.thrF+=(I.thr-c.thrF)*Math.min(1,dt*18);
 const dm=.52/Math.sqrt(1+(Math.abs(c.vx)/9)**2),st=3*dt;      // steering lock shrinks with speed
 c.del+=Math.max(-st,Math.min(st,I.steer*dm-c.del));
 if(I.startEdge){I.startEdge=0;c.toggleEngine()}
 if(c.crank>0){c.crank-=dt;if(c.crank<=0){c.crank=0;c.run=true;c.stalled=false;c.we=Math.max(c.we,100);c.ev.push('fire')}}
 const ca=Math.cos(c.th),sa=Math.sin(c.th);
 const mf=Track.mu(c.x+ca*A,c.y+sa*A),mr=Track.mu(c.x-ca*B,c.y-sa*B);c.muF=mf*(mf<.7?OFF:GRIP);c.muR=mr*(mr<.7?OFF:GRIP);
};
c.step=(dt,I)=>{
 const sg=c.vx<0?-1:1,vxa=Math.max(Math.abs(c.vx),1.2),ratio=GR[c.gear]*FD;
 const Fzf=Math.max(800,m*g*B/L-m*c.axf*H/L),Fzr=Math.max(800,m*g*A/L+m*c.axf*H/L);
 // front axle: lateral grip + braking, friction circle
 const Nf=c.muF*Fzf;let[,fyf,pf]=tire(0,(Math.atan2(c.vy+A*c.r,vxa)-c.del*sg)/.15,Nf);
 let fxf=-I.brk*9000*T(c.vx/.4);const hf=Math.hypot(fxf,fyf);if(hf>Nf){fxf*=Nf/hf;fyf*=Nf/hf}c.rhoF=pf;
 // rear axle (driven): slip ratio from wheel speed, derivative for implicit solve
 const Nr=c.muR*Fzr,an=Math.atan2(c.vy-B*c.r,vxa)/.15,vm=Math.max(Math.abs(c.vx),2);
 const rear=w=>tire((w*R-c.vx)/vm/.12,an,Nr),r0=rear(c.wr),dF=(rear(c.wr+.2)[0]-r0[0])/.2;
 // engine
 c.rpm=c.we*9.549;let thr=c.thrF;
 if(c.run){thr=Math.max(thr,Math.min(.8,Math.max(0,(1000-c.rpm)/120)));if(c.rpm>LIM)thr=0}else thr=0;
 const Te=thr*PW*tq(c.rpm)-(18+.012*c.rpm)*(c.run?1-thr:.8)*T(c.we/3);
 // clutch (smooth friction): capacity follows pedal, bite point mid-travel
 const x=Math.min(1,Math.max(0,(I.clu-.2)/.65)),e=1-x*x*(3-2*x),cap=ratio?560*Math.max(1,PW)*e:0,eps=4;
 const sl=c.we-c.wr*ratio,Tc0=cap*T(sl/eps),a1=cap/eps*(1-T(sl/eps)**2);
 const Tb=I.brk*1700,Tb0=Tb*T(c.wr),Tb1=Tb*(1-T(c.wr)**2);
 const a=Ie/dt+a1,b=-a1*ratio,d=Ia/dt+a1*ratio*ratio+R*dF+Tb1,r1=Te-Tc0,r2=ratio*Tc0-R*r0[0]-Tb0,det=a*d-b*b;
 c.we=Math.max(0,c.we+(r1*d-b*r2)/det);c.wr+=(a*r2-b*r1)/det;
 if(c.run&&c.rpm<320){c.run=false;c.stalled=true;c.ev.push('stall')} // stalled: engine just cuts out, the gear is NOT touched
 const rr=rear(c.wr),fxr=rr[0],fyr=rr[1];c.rhoR=rr[2];
 // body (x fwd, y right, yaw clockwise on screen)
 const cd=Math.cos(c.del),sd=Math.sin(c.del),vs=Math.hypot(c.vx,c.vy);
 const Fx=fxr+fxf*cd-fyf*sd-.39*vs*c.vx-176*T(c.vx/.5),Fy=fyr+fyf*cd+fxf*sd-.39*vs*c.vy-300*T(c.vy/.3);
 const Mz=A*(fyf*cd+fxf*sd)-B*fyr-600*c.r,axb=Fx/m;
 const nvx=c.vx+(axb+c.vy*c.r)*dt,nvy=c.vy+(Fy/m-c.vx*c.r)*dt;
 c.vx=nvx;c.vy=nvy;c.r+=Mz/Iz*dt;c.axf+=(axb-c.axf)*Math.min(1,dt*15);
 const ca=Math.cos(c.th),sa=Math.sin(c.th);
 c.x+=(c.vx*ca-c.vy*sa)*dt;c.y+=(c.vx*sa+c.vy*ca)*dt;c.th+=c.r*dt;collide(dt);c.spd=c.vx*3.6;
};
return c})();
