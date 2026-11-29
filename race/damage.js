// damage.js (session 20) - CarBody: smooth lofted car body that can DENT, get SCRATCHED, crack its glass and lose loose parts.
// FPS rules: no per-frame work unless something is falling; every edit happens on a hit event and is flushed at most every ~120 ms.
//  - body = ONE indexed mesh (NU x NV grid, ~3k tris, 1 draw call, vertex colours + 2 small canvas textures)
//  - dent   = vertices pushed inward along the original normal (cap .4 m) + darkened vertex colour, normals recomputed once per flush
//  - scratch= 'map' canvas (dark chipped paint, multiplies) + 'emissiveMap' canvas (bright bare-metal lines, visible even on black paint)
//  - cracks = emissiveMap of the glass material (256 px canvas), intensity 0 until the first crack (no shader recompile later)
//  - parts  = existing meshes (bumper lips, mirrors, lights) that hang loose, then detach into a tiny pooled debris sim (<= 8 bodies)
// Local frame of the body: +x forward, +y up, +z right (same as render.js). `hit(lx,lz,power,type,c)`: lx forward / lz right in metres (physics frame), power 0..1, type 1 = impact, 2 = scrape.
const CarBody=(()=>{
const NU=48,NV=32,X0=-2.1,LEN=4.4,HW=.93,TW=512,TH=256,PI=Math.PI;
const sstep=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
const hash=i=>{const s=Math.sin(i*12.9898+78.233)*43758.5453;return s-Math.floor(s)};
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
// body cross-section at s in -1 (tail) .. 1 (nose): half width, centre height, half height
function prof(s){const as=Math.abs(s),w=HW*Math.pow(Math.max(1e-6,1-Math.pow(as,8)),.125),yb=.31+.05*Math.pow(as,3);
 let yt=.93;if(s>.3)yt-=.15*sstep(.3,1,s);else if(s<-.4)yt-=.09*sstep(.4,1,-s);
 return{w,cy:(yt+yb)/2,hh:(yt-yb)/2*(1-.25*Math.pow(as,8))}}
// body-local point -> texture coords (u along the car, v around the section; seam is under the car)
function uvOf(x,y,z){const p=prof(clamp((x-X0)/LEN*2-1,-1,1)),yr=clamp((y-p.cy)/p.hh,-1,1),zr=clamp(z/p.w,-1,1),sa=Math.sign(yr)*yr*yr,ca=Math.sign(zr)*zr*zr,a=Math.atan2(sa,ca);
 return[(x-X0)/LEN,(((a+PI/2)/(2*PI))%1+1)%1]}
function make(THREE,o){
 const A=o.A,B=o.B,mat=o.mat,glass=o.glass,body=o.body,scene=o.scene,nU=NU+1,nV=NV+1,cnt=nU*nV;
 const pos=new Float32Array(cnt*3),uv=new Float32Array(cnt*2),col=new Float32Array(cnt*3),base=new Float32Array(cnt),idx=[];
 for(let i=0;i<nU;i++){const t=.5-.5*Math.cos(PI*i/NU),x=X0+LEN*t,p=prof(2*t-1);
  for(let j=0;j<nV;j++){const a=-PI/2+2*PI*j/NV,ca=Math.cos(a),sa=Math.sin(a);let z=p.w*Math.sign(ca)*Math.sqrt(Math.abs(ca)),y=p.cy+p.hh*Math.sign(sa)*Math.sqrt(Math.abs(sa)),sh=.8+.2*sstep(.31,.58,y);
   for(const xw of[A,-B]){const d=Math.hypot(x-xw,y-.32);if(d<.45&&Math.abs(z)>.4){const q=1-d/.45,k=sstep(.4,.72,Math.abs(z));z-=Math.sign(z)*.15*Math.sqrt(q)*k;sh*=1-.8*(1-sstep(.3,.45,d))*k}}   // wheel arch: recessed + dark lining
   const n=i*nV+j;pos[n*3]=x;pos[n*3+1]=y;pos[n*3+2]=z;uv[n*2]=t;uv[n*2+1]=j/NV;col[n*3]=col[n*3+1]=col[n*3+2]=base[n]=sh}}
 for(let i=0;i<NU;i++)for(let j=0;j<NV;j++){const a=i*nV+j,b=a+nV;idx.push(a,b,a+1,b,b+1,a+1)}
 const g=new THREE.BufferGeometry(),pa=new THREE.BufferAttribute(pos,3),ca_=new THREE.BufferAttribute(col,3);pa.setUsage(THREE.DynamicDrawUsage);ca_.setUsage(THREE.DynamicDrawUsage);
 g.setAttribute('position',pa);g.setAttribute('color',ca_);g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);
 const smooth=()=>{g.computeVertexNormals();const nn=g.attributes.normal.array;for(let i=0;i<nU;i++){const a=(i*nV)*3,b=(i*nV+NV)*3;for(let k=0;k<3;k++)nn[a+k]=nn[b+k]=nn[a+k]+nn[b+k]}  // weld the texture seam so the shading has no crease
  for(let i=0;i<nU;i++){for(const j of[0,NV]){const a=(i*nV+j)*3,l=Math.hypot(nn[a],nn[a+1],nn[a+2])||1;nn[a]/=l;nn[a+1]/=l;nn[a+2]/=l}}};
 smooth();const orig=pos.slice(),n0=g.attributes.normal.array.slice(),dd=new Float32Array(cnt);
 // textures: map (multiplies the paint: panel gaps + chipped paint), emissive (bright scratches)
 const mk=(fill)=>{const c=document.createElement('canvas');c.width=TW;c.height=TH;const x=c.getContext('2d');x.fillStyle=fill;x.fillRect(0,0,TW,TH);const t=new THREE.CanvasTexture(c);if(THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return{c,x,t}};
 const M1=mk('#fff'),E1=mk('#000'),G1=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,256,256);const t=new THREE.CanvasTexture(c);return{c,x,t}})();
 function line(ctx,pts){ctx.beginPath();pts.forEach((p,i)=>{const q=uvOf(p[0],p[1],p[2]);i?ctx.lineTo(q[0]*TW,(1-q[1])*TH):ctx.moveTo(q[0]*TW,(1-q[1])*TH)});ctx.stroke()}
 function drawBase(){const x=M1.x;x.fillStyle='#fff';x.fillRect(0,0,TW,TH);x.strokeStyle='rgba(30,30,36,.85)';x.lineWidth=1.5;x.lineCap='round';
  for(const sd of[1,-1]){const z=.93*sd;   // door cut (sides): front edge, rear edge, sill line, belt line, handle
   line(x,[[.62,.44,z],[.62,.86,z]]);line(x,[[-.95,.44,z],[-.95,.86,z]]);line(x,[[.62,.44,z],[-.95,.44,z]]);line(x,[[.62,.86,z],[-.95,.86,z]]);
   x.lineWidth=3;line(x,[[-.45,.8,z],[-.2,.8,z]]);x.lineWidth=1.5}
  for(const hx of[1.05,-1.55]){const u=(hx-X0)/LEN*TW;x.beginPath();x.moveTo(u,TH*(1-.37));x.lineTo(u,TH*(1-.63));x.stroke()}   // bonnet / boot seams
  M1.t.needsUpdate=true;E1.x.fillStyle='#000';E1.x.fillRect(0,0,TW,TH);E1.t.needsUpdate=true}
 drawBase();
 mat.vertexColors=true;mat.map=M1.t;mat.emissive=new THREE.Color(0xffffff);mat.emissiveMap=E1.t;mat.emissiveIntensity=.2;mat.needsUpdate=true;
 if(glass){glass.emissive=new THREE.Color(0xffffff);glass.emissiveMap=G1.t;glass.emissiveIntensity=0;glass.needsUpdate=true}
 const mesh=new THREE.Mesh(g,mat);mesh.frustumCulled=false;body.add(mesh);
 const D={mesh,z:{f:0,r:0,l:0,t:0,tot:0},hl:[1,1],cracked:0,sc:[1,1,1],parts:[],deb:[]};
 let dG=false,dM=false,dC=false,tNext=0;
 // ---- dent: radial falloff in plan, noisy so it crumples; depth is capped per vertex
 function dent(lx,lz,pw){const R=.42+.8*pw,dep=.05+.32*pw,hy=.5+Math.random()*.3,R2=R*R;
  for(let n=0;n<cnt;n++){const ox=orig[n*3],oy=orig[n*3+1],oz=orig[n*3+2],dx=ox-lx,dz=oz-lz,d2=dx*dx+dz*dz;if(d2>=R2)continue;
   const w=1-d2/R2,wy=1-Math.min(1,Math.abs(oy-hy)/.7),add=dep*w*w*(.25+.75*wy)*(.65+.7*hash(n+(lx*97|0)));dd[n]=Math.min(.42,dd[n]+add)}
  dG=true}
 function applyDents(){for(let n=0;n<cnt;n++){const d=dd[n];let nx=n0[n*3],ny=n0[n*3+1]*.4,nz=n0[n*3+2];const l=Math.hypot(nx,ny,nz)||1;
   pos[n*3]=orig[n*3]-nx/l*d;pos[n*3+1]=orig[n*3+1]-ny/l*d;pos[n*3+2]=orig[n*3+2]-nz/l*d;
   const s=1-Math.min(.6,d*2.1);col[n*3]=base[n]*s;col[n*3+1]=base[n]*s*(d>.16?.95:1);col[n*3+2]=base[n]*s*(d>.16?1.04:1)}
  pa.needsUpdate=true;ca_.needsUpdate=true;smooth();g.attributes.normal.needsUpdate=true}
 // ---- scratches / scuffs
 function scratch(lx,lz,pw){const side=Math.abs(lz)>.55&&Math.abs(lx)<2.05,nn=2+(pw*7|0),m=M1.x,e=E1.x;
  for(let k=0;k<nn;k++){const y=.4+Math.random()*.5,q=uvOf(clamp(lx,-2.1,2.3)+(Math.random()-.5)*.3,y,clamp(lz+(Math.random()-.5)*.3,-.93,.93)),px=q[0]*TW,py=(1-q[1])*TH,len=(14+pw*80)*(.4+Math.random()),
    ax=side?1:.15,ay=side?(Math.random()-.5)*.22:1,sg=Math.random()<.5?-1:1,x2=px+ax*len*sg,y2=py+ay*len*sg;
   m.strokeStyle='rgba(60,60,66,'+(.35+Math.random()*.3)+')';m.lineWidth=2+Math.random()*2;m.beginPath();m.moveTo(px,py);m.lineTo(x2,y2);m.stroke();
   e.strokeStyle='rgba(215,220,226,'+(.45+Math.random()*.45)+')';e.lineWidth=.8+Math.random()*.9;e.beginPath();e.moveTo(px,py);e.lineTo(x2,y2+(Math.random()-.5)*3);e.stroke()}
  if(pw>.3){const q=uvOf(clamp(lx,-2.1,2.3),.6,clamp(lz,-.93,.93)),r=10+pw*26,gr=m.createRadialGradient(q[0]*TW,(1-q[1])*TH,0,q[0]*TW,(1-q[1])*TH,r);gr.addColorStop(0,'rgba(40,40,44,'+(.25+pw*.4)+')');gr.addColorStop(1,'rgba(40,40,44,0)');m.fillStyle=gr;m.fillRect(q[0]*TW-r,(1-q[1])*TH-r,2*r,2*r)}
  dM=true}
 // ---- cracked glass: star of rays + a couple of rings, all faces of the glass box share this texture
 function crack(pw){const x=G1.x,cx=40+Math.random()*176,cy=40+Math.random()*176,n=6+(pw*6|0);x.strokeStyle='rgba(225,235,245,.9)';x.lineWidth=1.1;
  for(let k=0;k<n;k++){const a=Math.random()*2*PI,l=22+(.4+pw)*60*Math.random();let px=cx,py=cy;x.beginPath();x.moveTo(px,py);for(let s=0;s<4;s++){px+=Math.cos(a+(Math.random()-.5)*.4)*l/4;py+=Math.sin(a+(Math.random()-.5)*.4)*l/4;x.lineTo(px,py)}x.stroke()}
  for(const r of[10+pw*8,22+pw*14]){x.beginPath();for(let s=0;s<=7;s++){const a=s/7*2*PI,rr=r*(.8+Math.random()*.4);s?x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr):x.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.stroke()}
  D.cracked=Math.min(1,D.cracked+.4+pw*.4);dC=true}
 // ---- parts that can come loose: {m,kind:'lip'|'mirror'|'light',x,z,loose,gone}
 D.part=(m,kind,onBreak,onFix)=>{const p={m,kind,x:m.position.x,z:m.position.z,hp:0,st:0,p0:m.position.clone(),r0:m.rotation.clone(),par:m.parent,onBreak,onFix};D.parts.push(p);return p};
 function stress(lx,lz,pw,c){for(const p of D.parts){if(p.st>=2)continue;const d=Math.hypot(p.x-lx,p.z-lz);if(d>1.2)continue;p.hp+=pw*(1.3-d)*(p.kind==='mirror'?1.5:1);
   const t1=p.kind==='light'?.55:.5,t2=p.kind==='mirror'?.8:1.0;
   if(p.st<1&&p.hp>t1){p.st=1;if(p.kind==='light'){p.st=2;p.onBreak&&p.onBreak(p)}else{p.m.rotation.z+=(Math.random()-.5)*.8;p.m.rotation.x+=(Math.random()-.5)*.6;p.m.position.y-=.05}}
   if(p.st===1&&p.hp>t2){p.st=2;detach(p,c)}}}
 function detach(p,c){if(!scene||p.kind==='light')return;const m=p.m;m.updateWorldMatrix(true,false);scene.attach(m);const ca=Math.cos(c.th),sa=Math.sin(c.th),vx=c.vx*ca-c.vy*sa,vy=c.vx*sa+c.vy*ca;
  D.deb.push({m,vx:vx*.7+(Math.random()-.5)*3,vy:2+Math.random()*2.5,vz:vy*.7+(Math.random()-.5)*3,wx:(Math.random()-.5)*9,wy:(Math.random()-.5)*9,wz:(Math.random()-.5)*9,fy:c.z||0,rest:false,p})}
 D.update=dt=>{for(const b of D.deb){if(b.rest)continue;const m=b.m;m.position.x+=b.vx*dt;m.position.y+=b.vy*dt;m.position.z+=b.vz*dt;b.vy-=9.8*dt;m.rotation.x+=b.wx*dt;m.rotation.y+=b.wy*dt;m.rotation.z+=b.wz*dt;
   if(m.position.y<b.fy+.08){m.position.y=b.fy+.08;b.vy=-b.vy*.3;b.vx*=.55;b.vz*=.55;b.wx*=.5;b.wy*=.5;b.wz*=.5;if(Math.abs(b.vy)<.6&&Math.hypot(b.vx,b.vz)<.5)b.rest=true}}}
 // ---- public
 D.hit=(lx,lz,pw,type,c)=>{lx=clamp(lx/D.sc[0],-2.15,2.35);lz=clamp(lz/D.sc[2],-.95,.95);pw=clamp(pw,0,1);
  if(type===1){dent(lx,lz,pw);scratch(lx,lz,pw*.7);if(pw>.3)crack(pw);stress(lx,lz,pw,c);const z=D.z,a=pw;if(lx>1)z.f+=a;else if(lx<-1)z.r+=a;z.tot+=a}
  else{if(pw>.35)dent(lx,lz,pw*.25);scratch(lx,lz,pw);stress(lx,lz,pw*.4,c);D.z.tot+=pw*.15}}
 D.flush=(now,c)=>{if(!(dG||dM||dC)||now<tNext)return;tNext=now+120;
  if(dG){applyDents();dG=false}if(dM){M1.t.needsUpdate=true;E1.t.needsUpdate=true;dM=false}if(dC){G1.t.needsUpdate=true;dC=false}}
 D.repair=()=>{dd.fill(0);dG=true;applyDents();dG=false;drawBase();G1.x.fillStyle='#000';G1.x.fillRect(0,0,256,256);G1.t.needsUpdate=true;D.cracked=0;D.hl[0]=D.hl[1]=1;D.z.f=D.z.r=D.z.l=D.z.t=D.z.tot=0;
  for(const p of D.parts){p.hp=0;p.st=0;if(p.par)p.par.add(p.m);p.m.position.copy(p.p0);p.m.rotation.copy(p.r0);p.m.visible=true;if(p.onFix)p.onFix(p)}D.deb.length=0}
 D.pct=()=>Math.min(100,Math.round(D.z.tot*35));
 D.dispose=()=>{g.dispose()};
 return D}
return{make,uvOf,prof}})();
