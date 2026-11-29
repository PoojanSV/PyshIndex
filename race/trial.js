// C9.5 City checkpoint run (session 18). Press G while driving in the city: a light beacon appears on a street 350-900 m away, a DOM arrow + distance + timer
// guide you there; reach 5 checkpoints as fast as you can. Best total time is saved (localStorage 'stickshift.trial'). G again cancels.
// Self-contained: only reads Car / Track / Game / BigMap / Render.api and draws its own tiny DOM panel + one additive beacon mesh. No cost while no run is active.
const Trial=(()=>{
 const N=5,el=document.createElement('div');el.id='trial';el.innerHTML='<i id="tarr"></i><div><b id="ttxt"></b><small id="tsub"></small></div>';document.body.appendChild(el);
 const arr=el.querySelector('#tarr'),txt=el.querySelector('#ttxt'),sub=el.querySelector('#tsub');
 let on=false,n=0,t=0,tx=0,ty=0,leg=0,beacon=null,acc=0,flash=0;const best=()=>(typeof store!=='undefined'&&store.get('stickshift.trial'))||0;
 const ft=ms=>{const s=ms/1000,m=Math.floor(s/60);return m+':'+(s-m*60).toFixed(1).padStart(4,'0')};
 function mkBeacon(){const A=Render.api,T=A.THREE,g=new T.Group();
  const pm=new T.MeshBasicMaterial({color:0x35e6a0,transparent:true,opacity:.32,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false});
  const pil=new T.Mesh(new T.CylinderGeometry(1.4,1.4,190,16,1,true),pm);pil.position.y=95;
  const rm=new T.MeshBasicMaterial({color:0x7dffc8,transparent:true,opacity:.7,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false});
  const ring=new T.Mesh(new T.RingGeometry(8,10.5,40).rotateX(-Math.PI/2),rm);ring.position.y=.35;g.add(pil,ring);g.userData={pm,rm,pil};A.scene.add(g);return g}
 function pick(){const C=Car,R=Track.roads.filter(r=>(r.type==='art'||r.type==='dia'||r.type==='loc')&&!r.link&&r.pts.length>3);
  for(let i=0;i<400;i++){const r=R[Math.floor(Math.random()*R.length)],p=r.pts[1+Math.floor(Math.random()*(r.pts.length-2))],d=Math.hypot(p[0]-C.x,p[1]-C.y),lo=i<250?350:200,hi=i<250?900:1400;
   if(d<lo||d>hi)continue;if(Track.hgt&&Track.hgt(p[0],p[1],99)>.5)continue;tx=p[0];ty=p[1];leg=d;return true}return false}
 function msg(m){Car.msg=m;Car.msgT=2.4}
 function next(){if(!pick()){stop(true);return}if(!beacon)beacon=mkBeacon();beacon.position.set(tx,0,ty);beacon.visible=true}
 function start(){if(Track.id!=='city'){msg('CHECKPOINT RUN IS A CITY MODE');return}on=true;n=0;t=0;flash=0;next();if(!on)return;el.style.display='flex';msg('CHECKPOINT RUN: 1 / '+N+' — follow the beacon');if(typeof sfx!=='undefined'&&sfx.beep)sfx.beep()}
 function stop(quiet){on=false;el.style.display='none';if(beacon)beacon.visible=false;if(!quiet)msg('RUN CANCELLED')}
 function finish(){const b=best(),nb=!b||t<b;if(nb&&typeof store!=='undefined')store.set('stickshift.trial',Math.round(t));msg('RUN COMPLETE '+ft(t)+(nb?' — NEW BEST!':' · best '+ft(b)));Car.msgT=5;stop(true)}
 function update(dt,c,mode){if(!on){return}
  if(Track.id!=='city'){stop(true);return}
  if(mode==='play'&&!(typeof BigMap!=='undefined'&&BigMap.open))t+=dt*1000;
  const dx=tx-c.x,dy=ty-c.y,d=Math.hypot(dx,dy);
  if(d<13&&Math.abs((c.z||0)-0)<2.2){n++;if(typeof sfx!=='undefined'&&sfx.beep){sfx.beep();setTimeout(()=>sfx.beep&&sfx.beep(),140)}
   if(n>=N){finish();return}msg('CHECKPOINT '+n+' / '+N+' — next: '+(N-n)+' to go');flash=.6;next();return}
  if(beacon){const u=beacon.userData,p=.55+.25*Math.sin(performance.now()/260);u.pm.opacity=(.26+.1*p)*(d<60?.6:1);u.rm.opacity=.55+.3*p;beacon.scale.set(1,1,1)}
  acc+=dt;if(acc<.1)return;acc=0;   // DOM updates 10x per second
  arr.style.transform='rotate('+(Math.atan2(dy,dx)-c.th)+'rad)';txt.textContent='CHECKPOINT '+(n+1)+' / '+N+' · '+(d>=1000?(d/1000).toFixed(2)+' km':Math.round(d)+' m');
  const b=best();sub.textContent=ft(t)+(b?'  ·  best '+ft(b):'');el.classList.toggle('fl',flash>0);flash=Math.max(0,flash-.1)}
 addEventListener('keydown',e=>{if(e.code!=='KeyG'||e.repeat||typeof Game==='undefined'||Game.mode!=='play'||(typeof BigMap!=='undefined'&&BigMap.open))return;if(e.target&&/TEXTAREA|INPUT/.test(e.target.tagName))return;on?stop():start()});
 return{start,stop,update,get on(){return on},get tx(){return tx},get ty(){return ty},get n(){return n},toggle(){on?stop():start()}}})();
