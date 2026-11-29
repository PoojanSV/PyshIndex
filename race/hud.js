const Hud=(()=>{const cv=document.getElementById('h'),ctx=cv.getContext('2d');let dpr=1;
function rs(){dpr=Math.min(Cfg.q().pr,devicePixelRatio||1);cv.width=innerWidth*dpr;cv.height=innerHeight*dpr}addEventListener('resize',rs);rs();
function dial(x,y,r,val,max,step,lab,red,txt){
 const g=ctx,a0=Math.PI*.75,sw=Math.PI*1.5;g.save();g.translate(x,y);
 g.fillStyle='rgba(8,10,16,.72)';g.beginPath();g.arc(0,0,r+8,0,7);g.fill();g.lineWidth=3;g.strokeStyle='#445';g.beginPath();g.arc(0,0,r,a0,a0+sw);g.stroke();
 if(red){g.strokeStyle='#d33';g.beginPath();g.arc(0,0,r,a0+sw*red/max,a0+sw);g.stroke()}
 g.fillStyle='#9ab';g.font='600 11px system-ui';g.textAlign='center';g.strokeStyle='#9ab';g.lineWidth=2;
 for(let v=0;v<=max;v+=step){const a=a0+sw*v/max,ca=Math.cos(a),sa=Math.sin(a);g.beginPath();g.moveTo(ca*(r-7),sa*(r-7));g.lineTo(ca*r,sa*r);g.stroke();g.fillText(lab(v),ca*(r-20),sa*(r-20)+4)}
 const a=a0+sw*Math.min(val/max,1.04);g.strokeStyle='#ff5b3a';g.lineWidth=3;g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(a)*(r-10),Math.sin(a)*(r-10));g.stroke();
 g.fillStyle='#ff5b3a';g.beginPath();g.arc(0,0,5,0,7);g.fill();g.fillStyle='#dfe7f3';g.font='700 15px system-ui';g.fillText(txt,0,r*.62);g.restore()}
let mr=null,mrRaw=null;
let Pt=null,bx0=0,by0=0,bx1=1,by1=1,bmap=null;
function setMap(){bmap=Track;Pt=Track.pts||null;if(Pt){bx0=by0=1e9;bx1=by1=-1e9;for(const p of Pt){bx0=Math.min(bx0,p[0]);bx1=Math.max(bx1,p[0]);by0=Math.min(by0,p[1]);by1=Math.max(by1,p[1])}}}setMap();
const ft=ms=>{const s=ms/1000;return Math.floor(s/60)+':'+(s%60).toFixed(2).padStart(5,'0')};
const gtxt=c=>Cfg.trans?(c.sel==='D'?'D'+(c.gear>0?c.gear:''):c.sel):(c.gear<0?'R':c.gear===0?'N':c.gear);
function autoPanel(gx,gy){const g=ctx,c=Car,L=['P','R','N','D'],col={P:'#4aa3ff',R:'#ff5a4a',N:'#f5a623',D:'#3ddc84'};
 g.fillStyle='rgba(8,10,16,.72)';g.beginPath();g.roundRect(gx-78,gy-62,156,124,12);g.fill();g.textAlign='center';
 L.forEach((k,i)=>{const x=gx-54+i*36,on=c.sel===k;g.fillStyle=on?col[k]:'#222c3c';g.beginPath();g.roundRect(x-15,gy-40,30,44,8);g.fill();g.fillStyle=on?'#06110a':'#9ab';g.font='800 22px system-ui';g.fillText(k,x,gy-12)});
 g.font='700 13px system-ui';g.fillStyle='#e6edf7';g.fillText(c.sel==='D'?'DRIVE  ·  gear '+(c.gear>0?c.gear:'-'):c.sel==='R'?'REVERSE':c.sel==='P'?'PARK':'NEUTRAL',gx,gy+24);
 g.font='11px system-ui';g.fillStyle='#789';g.fillText(Input.S.pad?'left stick up / down':'Z / X · R N H · 1-5',gx,gy+44)}
// perf (s18): the city mini-map used to stroke every visible road polyline twice EVERY frame. Now the road layer is drawn into an offscreen canvas (window + margin)
// only when the car left the margin, the day/night flag flipped, the map / scale changed or ~0.7 s passed; every frame is just one drawImage with a sub-pixel shift (identical look, north-up).
const mmC=document.createElement('canvas'),mmG=mmC.getContext('2d'),MM=44;let mmX=0,mmY=0,mmT=0,mmD=-1,mmMap=null,mmPx=0;
function miniCached(g,c,S,x0,y0,w,hh){const mi=Track.mini,lsc=w/mi.range,px=Math.max(1,(g.getTransform?g.getTransform().a:dpr)),day=S.day>.7?1:0,now=performance.now();
 const sx=(mmX-c.x)*lsc,sy=(mmY-c.y)*lsc;
 if(mmMap!==Track||mmD!==day||Math.abs(px-mmPx)>.01||Math.abs(sx)>MM*.8||Math.abs(sy)>MM*.8||now-mmT>700){
  const W=w+2*MM,H=hh+2*MM;if(mmC.width!==Math.ceil(W*px)||mmC.height!==Math.ceil(H*px)){mmC.width=Math.ceil(W*px);mmC.height=Math.ceil(H*px)}
  mmG.setTransform(px,0,0,px,0,0);mmG.clearRect(0,0,W,H);mmX=c.x;mmY=c.y;mmT=now;mmD=day;mmMap=Track;mmPx=px;
  mi.draw(mmG,x=>MM+w/2+(x-mmX)*lsc,y=>MM+hh/2+(y-mmY)*lsc,lsc,!!day,{x:mmX,y:mmY},0,0,W,H)}
 g.drawImage(mmC,0,0,mmC.width,mmC.height,x0-MM+(mmX-c.x)*lsc,y0-MM+(mmY-c.y)*lsc,w+2*MM,hh+2*MM)
 {const tf=Track===Maps.city&&Maps.city.gfx&&Maps.city.gfx.traf;if(tf){g.fillStyle=day?'#c8651a':'#ffd27a';for(const o of tf.cars){if(!o.on)continue;const mx=x0+w/2+(o.x-c.x)*lsc,my=y0+hh/2+(o.y-c.y)*lsc;if(mx<x0+3||mx>x0+w-3||my<y0+3||my>y0+hh-3)continue;g.fillRect(mx-1.5,my-1.5,3,3)}}}   // s19b: AI traffic as small dots
 if(typeof Trial!=='undefined'&&Trial.on){let mx=x0+w/2+(Trial.tx-c.x)*lsc,my=y0+hh/2+(Trial.ty-c.y)*lsc;const edge=mx<x0+8||mx>x0+w-8||my<y0+8||my>y0+hh-8;mx=Math.max(x0+8,Math.min(x0+w-8,mx));my=Math.max(y0+8,Math.min(y0+hh-8,my));
  g.fillStyle='rgba(53,230,160,'+(edge?.9:.35)+')';g.beginPath();g.arc(mx,my,edge?5:9,0,7);g.fill();g.fillStyle='#35e6a0';g.strokeStyle='#05120c';g.lineWidth=1.5;g.beginPath();g.arc(mx,my,4,0,7);g.fill();g.stroke()}}
function mini(c,S,cw){if(bmap!==Track)setMap();const g=ctx,w=190,hh=150,x0=cw-w-16,y0=16,sc=Math.min((w-24)/(bx1-bx0),(hh-24)/(by1-by0)),ox=x0+(w-(bx1-bx0)*sc)/2,oy=y0+(hh-(by1-by0)*sc)/2,tx=x=>ox+(x-bx0)*sc,ty=y=>oy+(y-by0)*sc,L=S.lap;mrRaw={x:x0,y:y0,w,h:hh};
 g.save();if(!S.touchUI){g.fillStyle='rgba(8,10,16,.62)';g.beginPath();g.roundRect(8,6,372,94,8);g.fill()}
 g.fillStyle=S.day>.7?'rgba(236,241,248,.8)':'rgba(8,10,16,.72)';g.beginPath();g.roundRect(x0,y0,w,hh,10);g.fill();
 if(Track.mini&&Track.mini.local){ // city: car-centred window (north-up), the map draws its own roads
  g.save();g.beginPath();g.roundRect(x0,y0,w,hh,10);g.clip();miniCached(g,c,S,x0,y0,w,hh);g.restore()}
 else{g.lineJoin='round';g.beginPath();Pt.forEach((p,i)=>i?g.lineTo(tx(p[0]),ty(p[1])):g.moveTo(tx(p[0]),ty(p[1])));g.closePath();
 g.lineWidth=7;g.strokeStyle=S.day>.7?'#555':'#2a2f3a';g.stroke();g.lineWidth=4;g.strokeStyle=S.day>.7?'#b8b8b8':'#5b6478';g.stroke();
 g.fillStyle='#fff';g.fillRect(tx(Pt[0][0])-3,ty(Pt[0][1])-3,6,6)}
 if(Net.racing&&Net.on&&Net.peer){g.fillStyle='#4aa3ff';g.beginPath();g.arc(tx(Net.peer.x),ty(Net.peer.y),4.5,0,7);g.fill()}
 g.save();if(Track.mini&&Track.mini.local)g.translate(x0+w/2,y0+hh/2);else g.translate(tx(c.x),ty(c.y));g.rotate(c.th);g.fillStyle='#ff4a3a';g.beginPath();g.moveTo(7,0);g.lineTo(-5,-4.5);g.lineTo(-5,4.5);g.fill();g.restore();
 g.save();g.strokeStyle=S.day>.7?'#334':'#cfd8e6';g.lineWidth=1.8;g.lineCap='round';{const ix=x0+w-19,iy=y0+8;g.beginPath();g.moveTo(ix,iy+5);g.lineTo(ix,iy);g.lineTo(ix+5,iy);g.moveTo(ix+11,iy+6);g.lineTo(ix+11,iy+11);g.lineTo(ix+6,iy+11);g.stroke()}g.restore() // click = big map
 {const dm=typeof Render!=='undefined'&&Render.dmg?Render.dmg():0;if(dm>0){g.fillStyle='rgba(8,10,16,.75)';g.beginPath();g.roundRect(x0+6,y0+hh-24,78,18,6);g.fill();g.font='700 11px system-ui';g.textAlign='left';g.fillStyle=dm>66?'#ff4a3a':dm>33?'#ffb03a':'#ffd27a';g.fillText('DAMAGE '+dm+'%',x0+12,y0+hh-11)}}   // s20 P8: damage badge, bottom-left of the mini-map
 g.fillStyle='rgba(8,10,16,.7)';g.beginPath();g.roundRect(x0,y0+hh+8,w,46,8);g.fill();g.fillStyle='#e6edf7';g.font='600 13px system-ui';g.textAlign='left';
 if(Track.lap===false){g.fillText(Track.name.toUpperCase()+' · FREE ROAM',x0+10,y0+hh+27);g.fillStyle='#8fd';g.fillText(Track.where?Track.where(c.x,c.y,c.z):'',x0+10,y0+hh+44)}
 else{g.fillText(L.on?'LAP '+(L.n+1)+'   '+ft(L.cur):'Roll over the line to start',x0+10,y0+hh+27);g.fillStyle='#8fd';g.fillText('BEST '+(L.best?ft(L.best):'--')+'   LAST '+(L.last?ft(L.last):'--'),x0+10,y0+hh+44)}g.restore()}
// multiplayer overlay: race panel (lap, position, opponent), countdown / GO / finish banner, name tag above the opponent's car
function mp(c,S,cw,ch){const g=ctx,pe=Net.peer,L=S.lap,me=Game.total||0,pos=Game.fin?Game.place:(pe&&pe.p>me?2:1);
 g.save();g.textAlign='center';g.fillStyle='rgba(8,10,16,.72)';g.beginPath();g.roundRect(cw/2-170,8,340,46,8);g.fill();
 g.fillStyle='#fff';g.font='700 15px system-ui';g.fillText('RACE · LAP '+Math.min(Net.laps,L.on?L.n+1:1)+'/'+Net.laps+' · P'+pos+'/2',cw/2,28);
 g.font='600 12px system-ui';g.fillStyle=Net.on?'#8fd':'#ff7b6b';
 g.fillText(Net.on?Net.peerName+(pe?' · LAP '+Math.min(Net.laps,pe.n+1)+(pe.best?' · BEST '+ft(pe.best):''):' · waiting for data…'):'OPPONENT DISCONNECTED',cw/2,45);
 g.lineWidth=8;g.strokeStyle='rgba(0,0,0,.6)';g.fillStyle='#fff';g.font='800 130px system-ui';
 if(Game.cd>0){const t=String(Math.ceil(Game.cd));g.strokeText(t,cw/2,ch*.4);g.fillText(t,cw/2,ch*.4)}else if(Game.goT>0){g.fillStyle='#3ddc84';g.strokeText('GO!',cw/2,ch*.4);g.fillText('GO!',cw/2,ch*.4)}
 if(Game.fin){g.font='800 44px system-ui';g.fillStyle=Game.place===1?'#ffd24a':'#dfe7f3';const t=(Game.place===1?'1st':'2nd')+' · '+ft(Game.fin);g.strokeText(t,cw/2,ch*.3);g.fillText(t,cw/2,ch*.3)}
 if(pe&&Net.on){const s=Render.toScreen(pe.x,pe.y,2.3);if(s){const d=Math.hypot(pe.x-c.x,pe.y-c.y);g.font='700 13px system-ui';g.fillStyle='rgba(8,10,16,.75)';const w=g.measureText(Net.peerName).width+54;
  g.beginPath();g.roundRect(s[0]-w/2,s[1]-22,w,22,6);g.fill();g.fillStyle='#4aa3ff';g.fillText(Net.peerName,s[0]-14,s[1]-6);g.fillStyle='#b9c4d6';g.fillText(Math.round(d)+' m',s[0]+w/2-26,s[1]-6)}}
 g.restore()}
function hud(c,S,cw,ch){const tu=!!S.touchUI,u=Math.min(ch,cw/1.55)/100,ms=Math.min(1.1,u*.18);
 if(tu){ctx.save();ctx.scale(ms,ms);mini(c,S,cw/ms);ctx.restore();mr={x:mrRaw.x*ms,y:mrRaw.y*ms,w:mrRaw.w*ms,h:mrRaw.h*ms}}else{mini(c,S,cw);mr=mrRaw}
 const g=ctx;g.save();g.font='600 13px system-ui,sans-serif';g.textAlign='left';
 if(!tu){g.fillStyle='#cfd8e6';g.fillText(S.pad?'GAMEPAD: '+S.pad.slice(0,44):'KEYBOARD (plug in a gamepad + press a button)',16,24);
 g.fillStyle='#8fa';g.fillText(S.dip?'HIGH BEAM (dipper held)':S.day>.7?'LIGHTS OFF (day)':'LOW BEAM',16,44);g.fillStyle='#789';g.fillText('C cam · V time · U rain · T clutch · P reset · B track · E engine · G run',16,64);g.fillStyle=S.analogClutch||Cfg.trans?'#7cf':'#fb7';g.fillText(Cfg.trans?'AUTOMATIC  P-R-N-D: Z/X step · R · N · H park · 1-5 drive (hold brake to leave P)':S.analogClutch?'CLUTCH: PRESSURE-SENSITIVE (L2 depth)':'CLUTCH: SIMULATED PEDAL (release = foot lifts)',16,84);}
 const msg=[],mpo=Net.racing?40:0,gnm=Cfg.trans?c.sel:c.gear<0?'reverse':c.gear===0?'neutral':'gear '+c.gear;
 if(c.crank>0)msg.push('STARTING…');else if(!c.run)msg.push(c.stalled?'STALLED — still in '+gnm+'. Press E / A to restart':'ENGINE OFF — press E / A');
 if(c.msgT>0)msg.push(c.msg);if(c.hitT>.05&&c.hitV>6)msg.push('IMPACT');if(c.grind>0)msg.push('GEARBOX GRIND — clutch in fully first');if(c.rpm>c.lim)msg.push('REV LIMIT');
 g.textAlign='center';g.font='700 20px system-ui';g.fillStyle='#ffb347';msg.forEach((m,i)=>g.fillText(m,cw/2,60+mpo+i*26));
 // touch layout: two small dials centred between the shifter/steering strip (left) and the pedals (right); pedals/gate/wheel are the touch controls themselves
 if(tu){const avail=cw-129*u,k=Math.max(.3,Math.min(u*.13,.95*avail/326)),gx=63*u+avail/2,by=ch-4*u,mph=Cfg.units==='mph',sp=Math.abs(c.spd)*(mph?.621371:1);
  g.save();g.translate(gx-163*k+70*k,by-70*k);g.scale(k,k);dial(0,0,62,sp,mph?175:280,mph?25:40,v=>v,mph?150:240,Math.round(sp)+(mph?' mph':' km/h'));g.restore();
  g.save();g.translate(gx+163*k-86*k,by-86*k);g.scale(k,k);dial(0,0,78,c.rpm/1000,8,1,v=>v,(c.lim-500)/1000,'RPM x1000');
  g.fillStyle='#fff';g.font='700 40px system-ui';g.textAlign='center';g.fillText(gtxt(c),0,10);g.restore()}
 else{
 // gauges
 dial(cw-110,ch-118,78,c.rpm/1000,8,1,v=>v,(c.lim-500)/1000,'RPM x1000');
 g.fillStyle='#fff';g.font='700 40px system-ui';g.textAlign='center';g.fillText(gtxt(c),cw-110,ch-108);
 const mph=Cfg.units==='mph',sp=Math.abs(c.spd)*(mph?.621371:1);dial(cw-290,ch-100,62,sp,mph?175:280,mph?25:40,v=>v,mph?150:240,Math.round(sp)+(mph?' mph':' km/h'));
 // H-gate / auto selector
 const gx=120,gy=ch-110;if(Cfg.trans)autoPanel(gx,gy);else{const pos={1:[-46,-34],2:[-46,34],3:[0,-34],4:[0,34],5:[46,-34],'-1':[46,34]};
 g.fillStyle='rgba(8,10,16,.72)';g.beginPath();g.roundRect(gx-78,gy-62,156,124,12);g.fill();
 g.strokeStyle='#556';g.lineWidth=3;g.beginPath();[-46,0,46].forEach(x=>{g.moveTo(gx+x,gy-34);g.lineTo(gx+x,gy+34)});g.moveTo(gx-46,gy);g.lineTo(gx+46,gy);g.stroke();
 g.font='700 13px system-ui';for(const k in pos){const on=c.gear==k,rq=S.gear==k;g.fillStyle=on?'#3ddc84':rq?'#f5a623':'#222c3c';g.beginPath();g.arc(gx+pos[k][0],gy+pos[k][1],12,0,7);g.fill();g.fillStyle='#fff';g.fillText(k==-1?'R':k,gx+pos[k][0],gy+pos[k][1]+4)}
 g.fillStyle='#fff';g.beginPath();g.arc(gx+S.stick[0]*52,gy+S.stick[1]*40,5,0,7);g.fill()}
 // pedals
 [['C',S.clu,'#4aa3ff'],['B',S.brk,'#ff5050'],['A',c.thrF,'#3ddc84']].filter(q=>!(Cfg.trans&&q[0]==='C')).forEach((p,i)=>{const x=gx+98+i*24;g.fillStyle='rgba(8,10,16,.72)';g.fillRect(x,gy-50,16,100);g.fillStyle=p[2];g.fillRect(x,gy+50-100*p[1],16,100*p[1]);g.fillStyle='#9ab';g.fillText(p[0],x+8,gy+66)});
 // steering wheel
 g.save();g.translate(cw/2,ch-56);g.rotate(c.del*3.5);g.strokeStyle='#cfd8e6';g.lineWidth=5;g.beginPath();g.arc(0,0,24,0,7);g.stroke();g.lineWidth=4;g.beginPath();g.moveTo(-24,0);g.lineTo(24,0);g.moveTo(0,0);g.lineTo(0,24);g.stroke();g.restore();
  }
 if(Net.racing){const cx=tu?Math.max(cw/2,375*Math.min(1,u/3.9)+175):cw/2;mp(c,S,cx*2,ch)}
 g.restore()}

return{rs,get mr(){return mr},draw(c,S){const cw=innerWidth,ch=innerHeight;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);hud(c,S,cw,ch)},clear(){mr=null;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,innerWidth,innerHeight)}}})();
