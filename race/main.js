// Main loop, game states (menu / play / pause), audio, skid marks, lap timer. Physics runs in fixed ~480 Hz sub-steps.
const S=Input.S,skids=[],lk=[null,null,null,null];
let ac,mg,eb,xb,nbuf,o1,o2,fl,gn,bp,sq,rhp,rlp,rg,last=performance.now(),lastG=0,lastGr=0;
// audio graph: engine tone -> engine bus (eb); tyres + one-shot effects -> effects bus (xb); both -> master (mg)
function begin(){if(!ac){ac=new(window.AudioContext||window.webkitAudioContext)();
 mg=ac.createGain();eb=ac.createGain();xb=ac.createGain();mg.connect(ac.destination);eb.connect(mg);xb.connect(mg);
 o1=ac.createOscillator();o2=ac.createOscillator();fl=ac.createBiquadFilter();gn=ac.createGain();
 o1.type='sawtooth';o2.type='square';fl.type='lowpass';gn.gain.value=0;
 o1.connect(fl);o2.connect(fl);fl.connect(gn);gn.connect(eb);o1.start();o2.start();
 nbuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=nbuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const ns=ac.createBufferSource();ns.buffer=nbuf;ns.loop=true;bp=ac.createBiquadFilter();bp.type='bandpass';bp.Q.value=2;sq=ac.createGain();sq.gain.value=0;ns.connect(bp);bp.connect(sq);sq.connect(xb);ns.start();
 const rs_=ac.createBufferSource();rs_.buffer=nbuf;rs_.loop=true;rs_.playbackRate.value=.93;rhp=ac.createBiquadFilter();rhp.type='highpass';rhp.frequency.value=1100;rlp=ac.createBiquadFilter();rlp.type='lowpass';rlp.frequency.value=7500;rg=ac.createGain();rg.gain.value=0;rs_.connect(rhp);rhp.connect(rlp);rlp.connect(rg);rg.connect(xb);rs_.start()}   // rain hiss (s19)
 if(ac.state==='suspended')ac.resume()}
addEventListener('keydown',begin);addEventListener('pointerdown',begin);
function snd(){if(!ac)return;const t=ac.currentTime,f=Math.max(10,Car.rpm/30),on=Game.mode==='play';
 mg.gain.setTargetAtTime(Cfg.master,t,.05);eb.gain.setTargetAtTime(Cfg.engine,t,.05);xb.gain.setTargetAtTime(Cfg.sfx,t,.05);
 o1.frequency.setTargetAtTime(f,t,.03);o2.frequency.setTargetAtTime(f*.5,t,.03);
 fl.frequency.setTargetAtTime(300+Car.thrF*1500+Car.rpm*.25,t,.05);gn.gain.setTargetAtTime(on&&Car.run?.03+.06*Car.thrF:0,t,.05);
 const sl=Math.max(Car.rhoR,Car.rhoF);sq.gain.setTargetAtTime(on&&sl>1.05?Math.min(.12,(sl-1.05)*.25)*Math.min(1,Math.abs(Car.vx)/6):0,t,.05);bp.frequency.setTargetAtTime(1400+Math.min(Math.abs(Car.vx),40)*25,t,.1);
 const w=Render.wx(),rv=Math.min(1,Math.abs(Car.vx)/35);rg.gain.setTargetAtTime(w*(Game.mode==='pause'?.02:.035+.03*rv*(on?1:0)),t,.4);rlp.frequency.setTargetAtTime(6500+rv*1800,t,.3)}   // rain + wet-tyre hiss, louder with speed
// one-shot effects: filtered noise burst (nz) and pitch-dropping tone (tn)
function nz(dur,fq,q,vol,type,at){const t=ac.currentTime+(at||0),s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=nbuf;f.type=type||'bandpass';f.frequency.value=fq;f.Q.value=q;
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f);f.connect(g);g.connect(xb);s.start(t,Math.random()*.4);s.stop(t+dur+.05)}
function tn(f0,f1,dur,vol,type,at){const t=ac.currentTime+(at||0),o=ac.createOscillator(),g=ac.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(xb);o.start(t);o.stop(t+dur+.05)}
const sfx={
 shift(neutral){if(!Cfg.shiftSnd)return;
  if(neutral){tn(160,80,.09,.14);nz(.04,1600,1.2,.12)}                                            // lever slips out of gear: soft click
  else{tn(120,48,.13,.3);nz(.05,2200,1.2,.22);nz(.04,900,2,.16,'bandpass',.075);tn(240,100,.05,.08,'triangle',.08)}}, // clunk into gear + gate tock
 grind(){if(!Cfg.shiftSnd)return;nz(.4,1200,.7,.35);tn(110,70,.4,.12,'sawtooth');nz(.12,2600,3,.1,'bandpass',.12)},
 sel(){if(!Cfg.shiftSnd)return;tn(150,75,.1,.2);nz(.04,2000,1.2,.14)},
 beep(){tn(1000,1000,.22,.05,'square')},
 deny(){tn(180,150,.18,.1,'square')},
 crank(){tn(24,34,.7,.1,'sawtooth');nz(.7,320,1,.12,'lowpass')},
 fire(){nz(.18,260,1,.25,'lowpass');tn(70,45,.2,.15)},
 stall(){tn(80,28,.3,.28);nz(.25,420,1,.18,'lowpass')},
 kill(){tn(95,38,.22,.14)},
 hit(){const v=Math.min(1,Car.hitV/15);nz(.35,260+200*(1-v),.7,.15+.4*v,'lowpass');tn(110,38,.25,.15+.3*v);nz(.12,1800,1.5,.06+.14*v);nz(.22,3400,2.5,.04+.14*v,'bandpass');nz(.3,1100,4,.03+.1*v,'bandpass',.04);if(v>.5)nz(.18,5200,3,.05*v,'highpass',.1)},   // metal crunch layered on the thud (s20)
 scrape(){const t=performance.now();if(t-scrT<140)return;scrT=t;const v=Math.min(1,Car.hitV/15);nz(.16,2600+Math.random()*1800,5,.04+.05*(1-v*.5),'bandpass');nz(.1,700,2,.03,'lowpass')}};let scrT=0; // tree impact: thud, scale with impact speed
let rvT=0;
function beeper(dt){if(!ac||Game.mode!=='play'||!Car.auto||Car.sel!=='R'||!Car.run){rvT=0;return}rvT-=dt;if(rvT<=0){rvT=.9;if(sfx.beep)sfx.beep()}}
function events(){const ev=Car.ev.splice(0),g=Car.gear,gr=Car.grind;
 if(Game.mode==='play'&&ev.includes('hit')){const e=Car.hitE||0,rn=()=>Math.random()-.5;   // s25: effects scale with the EFFECTIVE impact speed (Car.hitE, m/s, see impact.js)
  for(let i=0;i<Math.min(12,2+e*.8|0);i++)Render.smoke(Car.hitX,Car.hitY,rn()*5,rn()*5,0xb8a98a,1.3,.55,Car.z);   // dust burst at the contact
  if(e>4)for(let i=0;i<Math.min(10,e|0);i++)Render.smoke(Car.hitX,Car.hitY,rn()*10,rn()*10,0xffb347,.22,.3,Car.z+.3);   // metal sparks
  if(e>8)for(let i=0;i<Math.min(8,e*.5|0);i++)Render.smoke(Car.hitX,Car.hitY,rn()*8,rn()*8,0xd5e6f2,.16,.7,Car.z+.4)}   // glass / paint chips
 if(Game.mode==='play'&&ev.includes('hit')&&navigator.vibrate)navigator.vibrate(Math.min(90,25+Car.hitV*4)); // phone rumble on impacts
 if(ac&&Game.mode==='play'){ev.forEach(e=>sfx[e]&&sfx[e]());if(gr>0&&lastGr<=0)sfx.grind();else if(g!==lastG&&!Car.auto)sfx.shift(g===0)}
 lastG=g;lastGr=gr}
// lap timer: start line crossing + half-way checkpoint (no shortcut laps). Best lap is saved per car.
const Lap={on:false,t0:0,half:false,n:0,last:0,best:0,prev:0,cur:0};S.lap=Lap;
function lap(now){if(Track.lap===false){Lap.on=false;Lap.cur=0;return}const c=Car,s=Track.start,ca=Math.cos(s.th),sa=Math.sin(s.th),dx=c.x-s.x,dy=c.y-s.y,d=dx*ca+dy*sa,lat=-dx*sa+dy*ca,m=Track.pts[Track.pts.length>>1];
 if(Math.hypot(c.x-m[0],c.y-m[1])<25)Lap.half=true;
 if(Lap.prev<=0&&d>0&&Math.abs(lat)<10){if(!Lap.on){Lap.on=true;Lap.t0=now;Lap.half=false}else if(Lap.half){Lap.last=now-Lap.t0;if(!Lap.best||Lap.last<Lap.best){Lap.best=Lap.last;Rec.set(Cfg.car,Lap.best)}Lap.n++;Lap.t0=now;Lap.half=false}}
 Lap.prev=d;Lap.cur=Lap.on?now-Lap.t0:0}
let smkN=0;
// race bookkeeping: progress for positions, finish after Net.laps laps
function race(t){if(!Net.racing)return;Game.total=(Lap.on?Lap.n:-1)+Track.prog(Car.x,Car.y);
 if(!Game.fin&&Lap.n>=Net.laps){Game.fin=t-Game.t0;Game.place=Net.peerFin?2:1;Net.send({t:'fin',time:Game.fin})}}
function skid(){const c=Car,ca=Math.cos(c.th),sa=Math.sin(c.th);
 [[-c.B,-.85,c.rhoR],[-c.B,.85,c.rhoR],[c.A,-.85,c.rhoF],[c.A,.85,c.rhoF]].forEach((w,i)=>{
  const x=c.x+ca*w[0]-sa*w[1],y=c.y+sa*w[0]+ca*w[1];
  if(w[2]>1.12){if(lk[i])Render.skid(lk[i][0],lk[i][1],x,y,c.z);lk[i]=[x,y];
   if(smkN++%Cfg.q().smoke===0){const gr=Track.mu(x,y)<.7;Render.smoke(x,y,(c.vx*ca-c.vy*sa)*.2,(c.vx*sa+c.vy*ca)*.2,gr?0x8a7a55:0xe2e2e2,gr?1.5:1.1,Math.min(.55,(w[2]-1.1)*.9)*(gr?.75:1),c.z)}}else lk[i]=null});
 if(skids.length>2500)skids.splice(0,skids.length-2500)}
// game states: 'menu' (showroom camera) | 'play' | 'pause'
const Game={mode:'menu',cd:0,goT:0,fin:0,total:-1,place:1,t0:0,
 applyCar(){const sp=Cars.find(x=>x.id===Cfg.car)||Cars[1];Car.setCar(sp);Render.setCar(sp,Cfg.colOf(sp))},
 restart(){Car.reset();Input.reset();Render.clear();Render.repair();lastG=0;lastGr=0;Object.assign(Lap,{on:false,half:false,n:0,last:0,prev:0,cur:0,best:Rec.get(Cfg.car)})},
 setMap(id,temp){if(!Maps[id])return;if(!temp){Cfg.map=id;Cfg.save()}Maps.use(id);Car.setMap();Render.setMap(Track);this.restart()},
 start(mp){begin();if(mp&&Track.id!=='circuit')this.setMap('circuit',1);if(!mp)Net.racing=false;Car.startRun=mp?true:!!Cfg.engStart;this.applyCar();S.cockpit=Cfg.cam==='cockpit';S.day=+Cfg.day||0;S.analogClutch=!!Cfg.clutch;this.restart();if(mp&&Cfg.trans)Car.gear=1;this.cd=0;this.goT=0;this.fin=0;this.total=-1;
  if(mp){const s=Track.start,ca=Math.cos(s.th),sa=Math.sin(s.th),lat=Net.slot?2.6:-2.6;Car.x=s.x-ca*5-sa*lat;Car.y=s.y-sa*5+ca*lat;this.cd=3}   // two grid slots 5 m behind the line, 3 s countdown
  this.mode='play';Menu.hide()},
 startRace(slot){Net.racing=true;Net.slot=slot;Net.peer=null;Net.peerFin=0;this.start(true)},
 toTrack(){if(Net.racing)return;const n=Track.nearest(Car.x,Car.y,Car.th);Object.assign(Car,{x:n.x,y:n.y,th:n.th,vx:0,vy:0,r:0,wr:0,gear:0,del:0,auto:false,shT:0,lk:false,roll:0,rv:0,flip:false,rq:0,rs:false,dead:false});if(Track.hgt)Car.z=Track.hgt(n.x,n.y,99);Input.reset();Render.clear();Object.assign(Lap,{on:false,half:false,cur:0})}, // lifted back onto the centre line, lap is voided
 pause(){this.mode='pause';Menu.show('pause')},
 resume(){this.mode='play';Menu.hide()},
 toMenu(){this.mode='menu';Net.racing=false;Car.startRun=!!Cfg.engStart;this.restart();Menu.show('main')}};
// in-game engine on/off switch (also E key / gamepad A)
const eng=document.getElementById('eng'),engT=eng.querySelector('small');
eng.onmousedown=e=>e.preventDefault();eng.onclick=()=>{S.startEdge=1};
function engUI(){const on=Car.run,st=Car.crank>0,txt=on?'ON':st?'START':'OFF';eng.classList.toggle('on',on);eng.classList.toggle('st',st);
 if(engT.textContent!==txt)engT.textContent=txt;const d=Game.mode==='play'?'flex':'none';if(eng.style.display!==d)eng.style.display=d}
const fpsEl=document.getElementById('fps');let fpsN=0,fpsT=0,fpsMax=0,fpsShown=false;
function fpsTick(t){if(!Cfg.fps){if(fpsShown){fpsEl.style.display='none';fpsShown=false}return}
 if(!fpsShown){fpsEl.style.display='block';fpsShown=true;fpsN=0;fpsT=t;fpsMax=0}
 fpsN++;const d=t-fpsT;if(d>=500){fpsEl.textContent=Math.round(fpsN*1000/d)+' FPS · '+(d/fpsN).toFixed(1)+' ms · '+(Cfg.gfx==='low'?'LOW':Cfg.gfx==='med'?'MED':'HIGH')+(Cfg.dyn?' · '+Math.round(Render.dyn()*100)+'%':'');fpsEl.style.color=fpsN*1000/d<30?'#ff8a7a':fpsN*1000/d<50?'#ffd37a':'#9f9';fpsN=0;fpsT=t}}
// ---- frame pacing + dynamic resolution (session 12): constant frame rate = (1) a frame-rate limit so cheap frames are not faster than expensive ones,
// (2) the render resolution follows the load: slow frames -> smaller canvas right away, headroom for a few seconds -> bigger again (never above 100 %).
let nextT=0,rf=16.7,lastRaf=0,dynN=0,dynSum=0,dynGood=0,dynNeed=6,dynRaised=0;
function pace(t){const d=t-lastRaf;lastRaf=t;if(d>3&&d<40)rf+=(d-rf)*.05;   // rf = measured display refresh interval
 const iv=Cfg.cap?1000/Cfg.cap:0;if(!iv){nextT=t;return true}
 if(t<nextT-Math.min(iv*.45,rf*.5))return false;nextT+=iv;if(nextT<t)nextT=t;return true}
function dynRes(ms){if(!Cfg.dyn||ms>250)return;const tgt=Cfg.cap===30?33.3:16.7;dynN++;dynSum+=ms;if(dynSum<600)return;
 const a=dynSum/dynN,cur=Render.dyn();dynN=dynSum=0;
 if(a>tgt*1.14){dynGood=0;if(dynRaised>0)dynNeed=Math.min(60,dynNeed*2);dynRaised=0;const nk=Math.max(.5,+(cur*(a>tgt*1.5?.82:.93)).toFixed(3));if(nk<cur)Render.setDyn(nk)}
 else if(a<=tgt*1.07){if(dynRaised>0)dynRaised--;if(++dynGood>=dynNeed&&cur<1){Render.setDyn(Math.min(1,+(cur+.05).toFixed(3)));dynGood=0;dynRaised=4}}
 else dynGood=0}
// mouse cursor: hidden while driving (anything but the menus) and in fullscreen (menus too, after 2 s without mouse movement; moving the mouse brings it back).
// The big map keeps its cursor because you drag / zoom it with the mouse.
let curT=performance.now(),curHid=false;
['mousemove','mousedown','wheel'].forEach(e=>addEventListener(e,()=>{curT=performance.now()},true));
const isFs=()=>!!(document.fullscreenElement||document.webkitFullscreenElement)||(screen.width>0&&innerWidth>=screen.width-1&&innerHeight>=screen.height-1);   // 2nd test: F11 browser fullscreen (no fullscreenchange event)
function cursorTick(t){const hide=!BigMap.open&&(Game.mode==='play'||(isFs()&&t-curT>2000));if(hide!==curHid){curHid=hide;document.body.classList.toggle('nocur',hide)}}
function frame(t){
 if(!pace(t)){requestAnimationFrame(frame);return}
 const ms=t-last,dt=Math.min(.05,ms/1e3||.016);last=t;dynRes(ms);fpsTick(t);
 cursorTick(t);
 Input.poll(dt);const nv=S.nav.splice(0);S.menu=Game.mode==='menu';S.menuCam=Menu.cam;if(nv.length)begin();
 if(S.mapEdge){S.mapEdge=0;if(Game.mode==='play')BigMap.toggle()}
 if(BigMap.open&&Game.mode!=='play')BigMap.close();
 if(Game.mode==='play'&&BigMap.open){BigMap.input(nv,dt);S.startEdge=S.dayEdge=S.camEdge=S.clutchEdge=S.resetEdge=S.pauseEdge=S.trackEdge=0}   // big map open: car frozen
 else if(Game.mode==='play'){
  if(nv.includes('back'))Game.pause();                       // gamepad B
  else{
   if(nv.includes('l'))Trial.toggle();                          // D-pad left = city checkpoint run on / off
   if(S.trackEdge){S.trackEdge=0;Game.toTrack()}
   if(S.pauseEdge){S.pauseEdge=0;Game.pause()}                  // touch pause button
   if(S.dayEdge){S.dayEdge=0;S.day=S.day<.25?.5:S.day<.75?1:0}   // night -> dusk -> day -> night
   if(S.camEdge){S.camEdge=0;S.cockpit=!S.cockpit;S.lookYaw=S.lookPitch=0}
   if(S.clutchEdge){S.clutchEdge=0;S.analogClutch=!S.analogClutch;Cfg.clutch=S.analogClutch?1:0;Cfg.save()}
   if(S.resetEdge){S.resetEdge=0;Game.restart()}
   if(Game.cd>0){Game.cd-=dt;if(Game.cd<=0){Game.cd=0;Game.goT=.9;Game.t0=t}  // countdown: gears, clutch and revs work, the car is held on the grid
    const q={x:Car.x,y:Car.y,th:Car.th};Car.control(S,dt);const n=Math.ceil(dt*480);for(let i=0;i<n;i++)Car.step(dt/n,S);Car.x=q.x;Car.y=q.y;Car.th=q.th;Car.vx=Car.vy=Car.r=0}
   else{Car.control(S,dt);const n=Math.ceil(dt*480);for(let i=0;i<n;i++)Car.step(dt/n,S);if(Game.goT>0)Game.goT-=dt;skid();lap(t);race(t)}}
 }else{S.startEdge=S.dayEdge=S.camEdge=S.clutchEdge=S.resetEdge=S.pauseEdge=S.trackEdge=0;Menu.pad(nv)
  if(Game.mode==='pause'&&Net.racing&&!Game.cd){ // a race cannot be paused: the car coasts under the menu
   const Sp=Object.assign({},S,{thr:0,brk:.35,steer:0,clu:0,gear:Car.gear});Car.control(Sp,dt);const n=Math.ceil(dt*480);for(let i=0;i<n;i++)Car.step(dt/n,Sp);skid();lap(t);race(t)}}
 Net.tick(t);Render.ghost(Net.racing&&Net.on?Net.peer:null,dt);
 Car.wet=Render.wx();events();beeper(dt);snd();engUI();Touch.update(Car,Game.mode);Trial.update(dt,Car,Game.mode);Render.draw(Car,S,dt);if(Game.mode==='menu')Hud.clear();else Hud.draw(Car,S);if(BigMap.open)BigMap.draw(Car,S);
 requestAnimationFrame(frame)}
S.day=+Cfg.day||0;S.cockpit=Cfg.cam==='cockpit';S.analogClutch=!!Cfg.clutch;Game.applyCar();if(Cfg.map!=='circuit')Game.setMap(Cfg.map,1);Menu.show('main');
requestAnimationFrame(frame);
