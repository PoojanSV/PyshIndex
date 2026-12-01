// Big map: click / tap the mini-map (or press M, pad L3) to open a full-screen map you can drag, zoom (wheel / pinch / + -) and read.
// The car is frozen while it is open (not during a multiplayer race, where it cannot be opened). Close: Esc, X key, M, the X button, pad B / L3.
const BigMap=(()=>{
const st=document.createElement('style');st.textContent=
'#bmap{position:fixed;inset:0;z-index:8;display:none;background:#05070d;touch-action:none}'+
'#bmap canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab}#bmap canvas.dr{cursor:grabbing}'+
'#bmap .bt{position:absolute;top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));display:flex;flex-direction:column;gap:8px}'+
'#bmap button{width:44px;height:44px;padding:0;border-radius:12px;border:1px solid #2a3550;background:rgba(8,10,16,.84);color:#dfe7f3;font:700 20px system-ui;cursor:pointer;display:flex;align-items:center;justify-content:center}'+
'#bmap button:hover{background:#1c2740}#bmap button:active{background:#2a3a60}';
document.head.appendChild(st);
const root=document.createElement('div');root.id='bmap';
root.innerHTML='<canvas></canvas><div class="bt"><button data-a="x" title="Close (Esc / X / M)">\u2715</button><button data-a="in" title="Zoom in (+)">+</button><button data-a="out" title="Zoom out (-)">\u2212</button><button data-a="car" title="Centre on car (Space)">\u2316</button><button data-a="fit" title="Whole map (Home)">\u2922</button></div>';
document.body.appendChild(root);
const cv=root.querySelector('canvas'),g=cv.getContext('2d');
let open=false,W=1,H=1,dpr=1,cx=0,cy=0,sc=1,minSc=.05,maxSc=8,fitSc=.1,tw=null,mouse=null,lastT=0,bmap=null,sorted=[],bnd=null;
const held={},ptr=new Map();let pd=0,pmx=0,pmy=0;
const RANK={loc:1,art:2,dia:3,rab:4,ramp:5,hwy:6},MINW={loc:1.3,art:2.1,dia:2.5,rab:1.5,ramp:1.8,hwy:3.4};
const ZC={day:{out:'#c9ddb0',park:'#a6d08b',down:'#d6d3cd',mid:'#e2dfd5',house:'#e9e5da',ind:'#d1cdbf'},night:{out:'#18281b',park:'#1b3a22',down:'#252c36',mid:'#20272f',house:'#1b2229',ind:'#262a2b'}};
const ZR=1560,ZN=156,zimg={};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

function zoneImg(day){const k=day?'d':'n';if(zimg[k]&&zimg[k].m===Track)return zimg[k].c;
 const c=document.createElement('canvas');c.width=c.height=ZN;const x=c.getContext('2d'),pal=ZC[day?'day':'night'],cell=2*ZR/ZN;
 for(let j=0;j<ZN;j++)for(let i=0;i<ZN;i++){x.fillStyle=pal[Track.zone(-ZR+(i+.5)*cell,-ZR+(j+.5)*cell)]||pal.out;x.fillRect(i,j,1,1)}
 zimg[k]={m:Track,c};return c}

function setup(){ // per map: sorted road list + bounds
 if(bmap===Track)return;bmap=Track;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
 if(Track.roads){sorted=Track.roads.slice().sort((a,b)=>(RANK[a.type]||0)-(RANK[b.type]||0));for(const r of Track.roads){x0=Math.min(x0,r.bb[0]);y0=Math.min(y0,r.bb[1]);x1=Math.max(x1,r.bb[2]);y1=Math.max(y1,r.bb[3])}}
 else{sorted=[];for(const p of Track.pts||[[0,0]]){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}}
 bnd=[x0-60,y0-60,x1+60,y1+60]}
function size(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2);if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
 fitSc=Math.min(W/(bnd[2]-bnd[0]),H/(bnd[3]-bnd[1]))*.94;minSc=fitSc*.97}
function zoomAt(px,py,f){const n=clamp(sc*f,minSc,maxSc),wx=cx+(px-W/2)/sc,wy=cy+(py-H/2)/sc;sc=n;cx=wx-(px-W/2)/sc;cy=wy-(py-H/2)/sc}
function go(a,b,s){tw={cx:a,cy:b,sc:clamp(s,minSc,maxSc)}}
const toCar=()=>go(Car.x,Car.y,Math.max(sc,Math.min(W,H)/700));
const toFit=()=>go((bnd[0]+bnd[2])/2,(bnd[1]+bnd[3])/2,fitSc);

function show(){if(open)return;setup();open=true;root.style.display='block';size();tw=null;for(const k in held)held[k]=0;
 cx=Car.x;cy=Car.y;sc=Track.roads?clamp(Math.min(W,H)/900,minSc,maxSc):fitSc;if(document.activeElement&&document.activeElement.blur)document.activeElement.blur()}
function close(){if(!open)return;open=false;root.style.display='none';ptr.clear();pd=0;cv.classList.remove('dr');for(const k in held)held[k]=0}

// ---- pointer: drag = pan, wheel / pinch = zoom, double click = zoom in
cv.addEventListener('pointerdown',e=>{try{cv.setPointerCapture(e.pointerId)}catch(_){}ptr.set(e.pointerId,[e.clientX,e.clientY]);tw=null;cv.classList.add('dr');
 if(ptr.size===2){const a=[...ptr.values()];pd=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);pmx=(a[0][0]+a[1][0])/2;pmy=(a[0][1]+a[1][1])/2}});
cv.addEventListener('pointermove',e=>{mouse=e.pointerType==='mouse'?[e.clientX,e.clientY]:null;const p=ptr.get(e.pointerId);if(!p)return;
 if(ptr.size===1){cx-=(e.clientX-p[0])/sc;cy-=(e.clientY-p[1])/sc}
 p[0]=e.clientX;p[1]=e.clientY;
 if(ptr.size===2){const a=[...ptr.values()],d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]),mx=(a[0][0]+a[1][0])/2,my=(a[0][1]+a[1][1])/2;
  if(pd>0){zoomAt(mx,my,d/pd);cx-=(mx-pmx)/sc;cy-=(my-pmy)/sc}pd=d;pmx=mx;pmy=my}});
const pup=e=>{ptr.delete(e.pointerId);pd=0;if(ptr.size===2){const a=[...ptr.values()];pd=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);pmx=(a[0][0]+a[1][0])/2;pmy=(a[0][1]+a[1][1])/2}if(!ptr.size)cv.classList.remove('dr')};
cv.addEventListener('pointerup',pup);cv.addEventListener('pointercancel',pup);cv.addEventListener('pointerleave',()=>{mouse=null});
cv.addEventListener('wheel',e=>{e.preventDefault();tw=null;zoomAt(e.clientX,e.clientY,Math.exp(-e.deltaY*(e.deltaMode===1?.05:.0015)))},{passive:false});
cv.addEventListener('dblclick',e=>{tw=null;const wx=cx+(e.clientX-W/2)/sc,wy=cy+(e.clientY-H/2)/sc;go(wx,wy,sc*2)});
cv.addEventListener('contextmenu',e=>e.preventDefault());
root.querySelector('.bt').addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('button');if(!b)return;b.blur();const a=b.dataset.a;
 if(a==='x')close();else if(a==='in')go(cx,cy,(tw?tw.sc:sc)*1.6);else if(a==='out')go(cx,cy,(tw?tw.sc:sc)/1.6);else if(a==='car')toCar();else if(a==='fit')toFit()});

// ---- keyboard (captured first so the car keys do nothing while the map is open; M is left to input.js so it toggles)
const KEYS=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Equal','NumpadAdd','Minus','NumpadSubtract','Space','Enter','Home','Digit0'];
addEventListener('keydown',e=>{if(!open)return;const k=e.code;
 if(k==='Escape'||k==='KeyX'){e.preventDefault();e.stopImmediatePropagation();close();return}   // s25: X closes too (it is gear-up while driving, so swallow it)
 if(k==='KeyM'||!KEYS.includes(k))return;e.preventDefault();e.stopImmediatePropagation();held[k]=1;tw=null;
 if(k==='Equal'||k==='NumpadAdd')go(cx,cy,(tw?tw.sc:sc)*1.4);else if(k==='Minus'||k==='NumpadSubtract')go(cx,cy,(tw?tw.sc:sc)/1.4);
 else if(k==='Space'||k==='Enter')toCar();else if(k==='Home'||k==='Digit0')toFit()},true);
addEventListener('keyup',e=>{held[e.code]=0});addEventListener('blur',()=>{for(const k in held)held[k]=0});

// ---- open by clicking the mini-map (rect published by hud.js as Hud.mr)
const inMini=(x,y)=>{const r=Hud.mr;return r&&x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h};
const canOpen=()=>!open&&Game.mode==='play'&&!Net.racing;
addEventListener('click',e=>{if(e.target&&e.target.closest&&e.target.closest('#bmap'))return;   // s25: the map's own buttons sit over the mini-map rect: the X click closed the map and then re-opened it
 if(canOpen()&&inMini(e.clientX,e.clientY))show()});
addEventListener('mousemove',e=>{if(open)return;document.body.style.cursor=canOpen()&&inMini(e.clientX,e.clientY)?'pointer':''},true);

// ---- called every frame by main.js while open
function input(nv,dt){
 for(const n of nv){if(n==='back')close();else if(n==='ok')toCar();else{const s=.22*Math.min(W,H)/sc;tw=null;if(n==='u')cy-=s;else if(n==='d')cy+=s;else if(n==='l')cx-=s;else if(n==='r')cx+=s}}
 const sp=.9*Math.min(W,H)/sc*dt;let dx=0,dy=0;
 if(held.ArrowLeft||held.KeyA)dx-=1;if(held.ArrowRight||held.KeyD)dx+=1;if(held.ArrowUp||held.KeyW)dy-=1;if(held.ArrowDown||held.KeyS)dy+=1;
 const p=(navigator.getGamepads?[...navigator.getGamepads()]:[]).find(x=>x&&x.connected);let z=0;
 if(p){const dz=v=>Math.abs(v)<.2?0:v;dx+=dz(p.axes[0]||0);dy+=dz(p.axes[1]||0);z=-dz(p.axes[3]||0)}
 if(dx||dy){tw=null;cx+=dx*sp;cy+=dy*sp}
 if(z){tw=null;zoomAt(W/2,H/2,Math.exp(z*dt*1.6))}}

// ---- drawing
function road(r,tx,ty,step){const P=r.pts,n=P.length;g.beginPath();g.moveTo(tx(P[0][0]),ty(P[0][1]));for(let i=1;i<n;i+=step)g.lineTo(tx(P[i][0]),ty(P[i][1]));if(step>1)g.lineTo(tx(P[n-1][0]),ty(P[n-1][1]));if(r.closed)g.closePath();g.stroke()}
function nice(m){const e=Math.pow(10,Math.floor(Math.log10(m))),f=m/e;return(f<1.5?1:f<3.5?2:f<7.5?5:10)*e}
function draw(c,S){
 const now=performance.now(),dt=Math.min(.05,(now-lastT)/1e3||.016);lastT=now;setup();size();
 if(tw){const k=1-Math.exp(-dt*9);cx+=(tw.cx-cx)*k;cy+=(tw.cy-cy)*k;sc+=(tw.sc-sc)*k;if(Math.abs(tw.sc-sc)<sc*.002&&Math.hypot(tw.cx-cx,tw.cy-cy)*sc<.5){cx=tw.cx;cy=tw.cy;sc=tw.sc;tw=null}}
 sc=clamp(sc,minSc,maxSc);cx=clamp(cx,bnd[0],bnd[2]);cy=clamp(cy,bnd[1],bnd[3]);
 const day=S.day>.7,tx=x=>W/2+(x-cx)*sc,ty=y=>H/2+(y-cy)*sc,vx0=cx-W/2/sc-60,vx1=cx+W/2/sc+60,vy0=cy-H/2/sc-60,vy1=cy+H/2/sc+60;
 g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle=ZC[day?'day':'night'].out;g.fillRect(0,0,W,H);
 if(Track.zone){g.imageSmoothingEnabled=true;g.drawImage(zoneImg(day),tx(-ZR),ty(-ZR),2*ZR*sc,2*ZR*sc)}
 g.lineJoin=g.lineCap='round';
 if(Track.ponds)for(const p of Track.ponds){g.fillStyle=day?'#7fb6e6':'#1d3b57';g.beginPath();g.ellipse(tx(p.x),ty(p.y),Math.max(1,p.rx*sc),Math.max(1,p.ry*sc),p.th||0,0,7);g.fill()}
 if(Track.roads){
  const vis=sorted.filter(r=>r.bb[2]>vx0&&r.bb[0]<vx1&&r.bb[3]>vy0&&r.bb[1]<vy1),step=sc<.12?4:sc<.3?2:1;
  for(const pass of [1,0])for(const r of vis){const hw=r.type==='hwy';
   g.strokeStyle=hw?(pass?(day?'#8a5a10':'#5a4012'):(day?'#f2b43c':'#b8862a')):pass?(day?'#8a93a3':'#161b24'):(day?'#fff':'#4a5468');
   g.lineWidth=Math.max(MINW[r.type]||1.4,r.w*sc)+(pass?(sc>1?2.5:1.6):0);road(r,tx,ty,step)}
  if(sc>.8){g.setLineDash([sc*5,sc*7]);g.lineWidth=Math.max(1,sc*.35);for(const r of vis){if(r.type==='loc'||r.type==='ramp'||r.type==='rab')continue;g.strokeStyle=r.type==='hwy'?'#fff':(day?'#c9a227':'#d6b94a');road(r,tx,ty,1)}g.setLineDash([])}
  for(const b of Track.bridges||[]){const sm=b.samples;if(!sm||sm.length<2)continue;let seen=false;for(const q of sm)if(q[0]>vx0&&q[0]<vx1&&q[1]>vy0&&q[1]<vy1){seen=true;break}if(!seen)continue;
   const path=()=>{g.beginPath();sm.forEach((q,i)=>i?g.lineTo(tx(q[0]),ty(q[1])):g.moveTo(tx(q[0]),ty(q[1])));g.stroke()};
   g.strokeStyle='#ff7a1a';g.lineWidth=Math.max(3.4,b.w*sc+2.6);path();g.strokeStyle=day?'#fffbe8':'#d6d2b8';g.lineWidth=Math.max(1.8,b.w*sc*.8);path()}
  if(sc>.7)for(const f of Track.foot||[]){if(f.x<vx0||f.x>vx1||f.y<vy0||f.y>vy1)continue;const ca=Math.cos(f.th),sa=Math.sin(f.th);g.strokeStyle=day?'#6b7280':'#aab4c4';g.lineWidth=Math.max(3,sc*2.4);g.beginPath();g.moveTo(tx(f.x-ca*f.hx),ty(f.y-sa*f.hx));g.lineTo(tx(f.x+ca*f.hx),ty(f.y+sa*f.hx));g.stroke()}
  // road names (rotated along the road, spaced out)
  if(sc>.22){g.textAlign='center';g.textBaseline='middle';const placed=[],fs=sc>1.2?13:11;g.font='600 '+fs+'px system-ui';g.lineJoin='round';
   for(const r of vis){if(r.type==='rab'||r.type==='ramp'&&sc<1.5||r.type==='loc'&&sc<.9)continue;const P=r.pts,every=r.type==='loc'?28:42;
    for(let i=every>>1;i<P.length-2;i+=every){const sx=tx(P[i][0]),sy=ty(P[i][1]);if(sx<20||sx>W-20||sy<20||sy>H-20)continue;if(placed.some(q=>Math.abs(q[0]-sx)<90&&Math.abs(q[1]-sy)<26))continue;
     let a=Math.atan2(P[i+1][1]-P[i-1][1],P[i+1][0]-P[i-1][0]);if(a>Math.PI/2)a-=Math.PI;else if(a<-Math.PI/2)a+=Math.PI;placed.push([sx,sy]);
     g.save();g.translate(sx,sy);g.rotate(a);g.lineWidth=3.5;g.strokeStyle=day?'rgba(255,255,255,.85)':'rgba(10,14,20,.85)';g.strokeText(r.name,0,0);g.fillStyle=day?'#2a3446':'#cbd5e4';g.fillText(r.name,0,0);g.restore()}}}
  // interchange badges
  if(Track.inter&&Track.nodes)for(const x of Track.inter){const n=Track.nodes[x.n];if(!n||n.x<vx0||n.x>vx1||n.y<vy0||n.y>vy1)continue;const sx=tx(n.x),sy=ty(n.y);
   g.fillStyle='#ff7a1a';g.beginPath();g.arc(sx,sy,10,0,7);g.fill();g.fillStyle='#fff';g.font='800 11px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText('J'+x.no,sx,sy+.5)}
 }else if(Track.pts){ // circuit
  const P=Track.pts,tw2=Math.max(3,(Track.w||14)*sc);g.beginPath();P.forEach((p,i)=>i?g.lineTo(tx(p[0]),ty(p[1])):g.moveTo(tx(p[0]),ty(p[1])));g.closePath();
  g.lineWidth=tw2+3;g.strokeStyle=day?'#555':'#2a2f3a';g.stroke();g.lineWidth=tw2;g.strokeStyle=day?'#b8b8b8':'#5b6478';g.stroke()}
 // start / spawn marker
 if(Track.start){const s=Track.start,sx=tx(s.x),sy=ty(s.y);g.fillStyle='#fff';g.strokeStyle='#111';g.lineWidth=2;g.beginPath();g.rect(sx-6,sy-6,12,12);g.fill();g.stroke();g.fillStyle='#111';g.fillRect(sx-6,sy-6,6,6);g.fillRect(sx,sy,6,6)}
 // C9.5 checkpoint run: pulsing green target
 if(typeof Trial!=='undefined'&&Trial.on){const sx=tx(Trial.tx),sy=ty(Trial.ty),pu=1+.25*Math.sin(now/200);g.fillStyle='rgba(53,230,160,.3)';g.beginPath();g.arc(sx,sy,16*pu,0,7);g.fill();g.fillStyle='#35e6a0';g.strokeStyle='#05120c';g.lineWidth=2;g.beginPath();g.arc(sx,sy,7,0,7);g.fill();g.stroke()}
 // the car: fixed-size arrow with a soft ring
 {const sx=tx(c.x),sy=ty(c.y);g.fillStyle='rgba(255,74,58,.25)';g.beginPath();g.arc(sx,sy,14+3*Math.sin(now/260),0,7);g.fill();
  g.save();g.translate(sx,sy);g.rotate(c.th);g.fillStyle='#ff4a3a';g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(11,0);g.lineTo(-8,-7);g.lineTo(-4,0);g.lineTo(-8,7);g.closePath();g.stroke();g.fill();g.restore()}
 // header, scale bar, hint
 const m=nice(110/sc),bw=m*sc,pad=Math.max(12,0),bx=16,by=H-22;
 g.textBaseline='alphabetic';g.textAlign='left';g.fillStyle='rgba(8,10,16,.78)';g.beginPath();g.roundRect(12,12,Math.min(300,W-90),mouse&&Track.where?72:54,10);g.fill();
 g.fillStyle='#e6edf7';g.font='700 14px system-ui';g.fillText(Track.name.toUpperCase()+'  \u00b7  MAP  \u00b7  N \u2191',24,32);
 g.font='600 12px system-ui';g.fillStyle='#8fd';if(Track.where)g.fillText('You: '+Track.where(c.x,c.y,c.z),24,50);else g.fillText('You: red arrow',24,50);
 if(mouse&&Track.where){g.fillStyle='#ffd27a';g.fillText('Cursor: '+Track.where(cx+(mouse[0]-W/2)/sc,cy+(mouse[1]-H/2)/sc,0),24,68)}
 g.fillStyle='rgba(8,10,16,.78)';g.beginPath();g.roundRect(bx-6,by-22,bw+54,34,8);g.fill();g.strokeStyle='#e6edf7';g.lineWidth=2;g.beginPath();g.moveTo(bx,by-8);g.lineTo(bx,by);g.lineTo(bx+bw,by);g.lineTo(bx+bw,by-8);g.stroke();
 g.fillStyle='#e6edf7';g.font='600 12px system-ui';g.fillText(m>=1000?m/1000+' km':m+' m',bx+bw+8,by-1);
 const hint=(Input.T&&Input.T.active)?'Drag to move \u00b7 pinch to zoom':'Drag to move \u00b7 wheel / +\u2212 to zoom \u00b7 double-click zooms in \u00b7 Space = car \u00b7 Esc or M = close';
 g.textAlign='center';g.font='600 12px system-ui';const hw=g.measureText(hint).width+24;g.fillStyle='rgba(8,10,16,.7)';g.beginPath();const hy=H-(W<700?66:34);g.roundRect(W/2-hw/2,hy,hw,24,8);g.fill();g.fillStyle='#9ab';g.fillText(hint,W/2,hy+16)}

return{get open(){return open},toggle(){open?close():canOpen()&&show()},show(){canOpen()&&show()},close,input,draw}})();
