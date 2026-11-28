const Hud=(()=>{const cv=document.getElementById('h'),ctx=cv.getContext('2d');let dpr=1;
function rs(){dpr=Math.min(2,devicePixelRatio||1);cv.width=innerWidth*dpr;cv.height=innerHeight*dpr}addEventListener('resize',rs);rs();
function dial(x,y,r,val,max,step,lab,red,txt){
 const g=ctx,a0=Math.PI*.75,sw=Math.PI*1.5;g.save();g.translate(x,y);
 g.fillStyle='rgba(8,10,16,.72)';g.beginPath();g.arc(0,0,r+8,0,7);g.fill();g.lineWidth=3;g.strokeStyle='#445';g.beginPath();g.arc(0,0,r,a0,a0+sw);g.stroke();
 if(red){g.strokeStyle='#d33';g.beginPath();g.arc(0,0,r,a0+sw*red/max,a0+sw);g.stroke()}
 g.fillStyle='#9ab';g.font='600 11px system-ui';g.textAlign='center';g.strokeStyle='#9ab';g.lineWidth=2;
 for(let v=0;v<=max;v+=step){const a=a0+sw*v/max,ca=Math.cos(a),sa=Math.sin(a);g.beginPath();g.moveTo(ca*(r-7),sa*(r-7));g.lineTo(ca*r,sa*r);g.stroke();g.fillText(lab(v),ca*(r-20),sa*(r-20)+4)}
 const a=a0+sw*Math.min(val/max,1.04);g.strokeStyle='#ff5b3a';g.lineWidth=3;g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(a)*(r-10),Math.sin(a)*(r-10));g.stroke();
 g.fillStyle='#ff5b3a';g.beginPath();g.arc(0,0,5,0,7);g.fill();g.fillStyle='#dfe7f3';g.font='700 15px system-ui';g.fillText(txt,0,r*.62);g.restore()}
const Pt=Track.pts;let bx0=1e9,by0=1e9,bx1=-1e9,by1=-1e9;for(const p of Pt){bx0=Math.min(bx0,p[0]);bx1=Math.max(bx1,p[0]);by0=Math.min(by0,p[1]);by1=Math.max(by1,p[1])}
const ft=ms=>{const s=ms/1000;return Math.floor(s/60)+':'+(s%60).toFixed(2).padStart(5,'0')};
function mini(c,S,cw){const g=ctx,w=190,hh=150,x0=cw-w-16,y0=16,sc=Math.min((w-24)/(bx1-bx0),(hh-24)/(by1-by0)),ox=x0+(w-(bx1-bx0)*sc)/2,oy=y0+(hh-(by1-by0)*sc)/2,tx=x=>ox+(x-bx0)*sc,ty=y=>oy+(y-by0)*sc,L=S.lap;
 g.save();g.fillStyle='rgba(8,10,16,.62)';g.beginPath();g.roundRect(8,6,372,94,8);g.fill();
 g.fillStyle=S.day?'rgba(236,241,248,.8)':'rgba(8,10,16,.72)';g.beginPath();g.roundRect(x0,y0,w,hh,10);g.fill();
 g.lineJoin='round';g.beginPath();Pt.forEach((p,i)=>i?g.lineTo(tx(p[0]),ty(p[1])):g.moveTo(tx(p[0]),ty(p[1])));g.closePath();
 g.lineWidth=7;g.strokeStyle=S.day?'#555':'#2a2f3a';g.stroke();g.lineWidth=4;g.strokeStyle=S.day?'#b8b8b8':'#5b6478';g.stroke();
 g.fillStyle='#fff';g.fillRect(tx(Pt[0][0])-3,ty(Pt[0][1])-3,6,6);
 g.save();g.translate(tx(c.x),ty(c.y));g.rotate(c.th);g.fillStyle='#ff4a3a';g.beginPath();g.moveTo(7,0);g.lineTo(-5,-4.5);g.lineTo(-5,4.5);g.fill();g.restore();
 g.fillStyle='rgba(8,10,16,.7)';g.beginPath();g.roundRect(x0,y0+hh+8,w,46,8);g.fill();g.fillStyle='#e6edf7';g.font='600 13px system-ui';g.textAlign='left';
 g.fillText(L.on?'LAP '+(L.n+1)+'   '+ft(L.cur):'Roll over the line to start',x0+10,y0+hh+27);g.fillStyle='#8fd';g.fillText('BEST '+(L.best?ft(L.best):'--')+'   LAST '+(L.last?ft(L.last):'--'),x0+10,y0+hh+44);g.restore()}
function hud(c,S,cw,ch){mini(c,S,cw);
 const g=ctx;g.save();g.font='600 13px system-ui,sans-serif';g.textAlign='left';
 g.fillStyle='#cfd8e6';g.fillText(S.pad?'GAMEPAD: '+S.pad.slice(0,44):'KEYBOARD (plug in a gamepad + press a button)',16,24);
 g.fillStyle='#8fa';g.fillText(S.dip?'HIGH BEAM (dipper held)':S.day?'LIGHTS OFF (day)':'LOW BEAM',16,44);g.fillStyle='#789';g.fillText('C camera · V day/night · T clutch · P reset · E engine · Esc menu',16,64);g.fillStyle=S.analogClutch?'#7cf':'#fb7';g.fillText(S.analogClutch?'CLUTCH: PRESSURE-SENSITIVE (L2 depth)':'CLUTCH: SIMULATED PEDAL (release = foot lifts)',16,84);
 const msg=[],gnm=c.gear<0?'reverse':c.gear===0?'neutral':'gear '+c.gear;
 if(c.crank>0)msg.push('STARTING…');else if(!c.run)msg.push(c.stalled?'STALLED — still in '+gnm+'. Press E / A to restart':'ENGINE OFF — press E / A');
 if(c.hitT>.05&&c.hitV>6)msg.push('IMPACT');if(c.grind>0)msg.push('GEARBOX GRIND — clutch in fully first');if(c.rpm>c.lim)msg.push('REV LIMIT');
 g.textAlign='center';g.font='700 20px system-ui';g.fillStyle='#ffb347';msg.forEach((m,i)=>g.fillText(m,cw/2,60+i*26));
 // gauges
 dial(cw-110,ch-118,78,c.rpm/1000,8,1,v=>v,(c.lim-500)/1000,'RPM x1000');
 g.fillStyle='#fff';g.font='700 40px system-ui';g.textAlign='center';g.fillText(c.gear<0?'R':c.gear===0?'N':c.gear,cw-110,ch-108);
 const mph=Cfg.units==='mph',sp=Math.abs(c.spd)*(mph?.621371:1);dial(cw-290,ch-100,62,sp,mph?175:280,mph?25:40,v=>v,mph?150:240,Math.round(sp)+(mph?' mph':' km/h'));
 // H-gate
 const gx=120,gy=ch-110,pos={1:[-46,-34],2:[-46,34],3:[0,-34],4:[0,34],5:[46,-34],'-1':[46,34]};
 g.fillStyle='rgba(8,10,16,.72)';g.beginPath();g.roundRect(gx-78,gy-62,156,124,12);g.fill();
 g.strokeStyle='#556';g.lineWidth=3;g.beginPath();[-46,0,46].forEach(x=>{g.moveTo(gx+x,gy-34);g.lineTo(gx+x,gy+34)});g.moveTo(gx-46,gy);g.lineTo(gx+46,gy);g.stroke();
 g.font='700 13px system-ui';for(const k in pos){const on=c.gear==k,rq=S.gear==k;g.fillStyle=on?'#3ddc84':rq?'#f5a623':'#222c3c';g.beginPath();g.arc(gx+pos[k][0],gy+pos[k][1],12,0,7);g.fill();g.fillStyle='#fff';g.fillText(k==-1?'R':k,gx+pos[k][0],gy+pos[k][1]+4)}
 g.fillStyle='#fff';g.beginPath();g.arc(gx+S.stick[0]*52,gy+S.stick[1]*40,5,0,7);g.fill();
 // pedals
 [['C',S.clu,'#4aa3ff'],['B',S.brk,'#ff5050'],['A',c.thrF,'#3ddc84']].forEach((p,i)=>{const x=gx+98+i*24;g.fillStyle='rgba(8,10,16,.72)';g.fillRect(x,gy-50,16,100);g.fillStyle=p[2];g.fillRect(x,gy+50-100*p[1],16,100*p[1]);g.fillStyle='#9ab';g.fillText(p[0],x+8,gy+66)});
 // steering wheel
 g.save();g.translate(cw/2,ch-56);g.rotate(c.del*3.5);g.strokeStyle='#cfd8e6';g.lineWidth=5;g.beginPath();g.arc(0,0,24,0,7);g.stroke();g.lineWidth=4;g.beginPath();g.moveTo(-24,0);g.lineTo(24,0);g.moveTo(0,0);g.lineTo(0,24);g.stroke();g.restore();
 g.restore()}

return{draw(c,S){const cw=innerWidth,ch=innerHeight;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);hud(c,S,cw,ch)},clear(){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,innerWidth,innerHeight)}}})();
