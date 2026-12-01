// damage.js (session 20) - CarBody: smooth lofted car body that can DENT, get SCRATCHED, crack its glass and lose loose parts.
// FPS rules: no per-frame work unless something is falling; every edit happens on a hit event and is flushed at most every ~120 ms.
//  - body = ONE indexed mesh (NU x NV grid, ~3k tris, 1 draw call, vertex colours + 2 small canvas textures)
//  - dent   = vertices pushed inward along the original normal (cap .4 m) + darkened vertex colour, normals recomputed once per flush
//  - scratch= 'map' canvas (dark chipped paint, multiplies) + 'emissiveMap' canvas (bright bare-metal lines, visible even on black paint)
//  - cracks = emissiveMap of the glass material (256 px canvas), intensity 0 until the first crack (no shader recompile later)
//  - parts  = existing meshes (bumper lips, mirrors, lights) that hang loose, then detach into a tiny pooled debris sim (<= 8 bodies)
// Local frame of the body: +x forward, +y up, +z right (same as render.js). `hit(lx,lz,power,type,c)`: lx forward / lz right in metres (physics frame), power 0..1, type 1 = impact, 2 = scrape.
const CarBody=(()=>{
const NU=80,NV=40,X0=-2.1,LEN=4.4,HW=.93,TW=512,TH=256,PI=Math.PI;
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
 // end caps: the lofted shell is a hollow tube, so the nose and tail rings were see-through holes (road visible through the car). Fan-close both ends.
 for(const[ci,nose]of[[0,0],[NU,1]]){const a=ci*nV;for(let j=1;j<NV-1;j++)nose?idx.push(a,a+j+1,a+j):idx.push(a,a+j,a+j+1)}
 const g=new THREE.BufferGeometry(),pa=new THREE.BufferAttribute(pos,3),ca_=new THREE.BufferAttribute(col,3);pa.setUsage(THREE.DynamicDrawUsage);ca_.setUsage(THREE.DynamicDrawUsage);
 g.setAttribute('position',pa);g.setAttribute('color',ca_);g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);
 const smooth=()=>{g.computeVertexNormals();const nn=g.attributes.normal.array;for(let i=0;i<nU;i++){const a=(i*nV)*3,b=(i*nV+NV)*3;for(let k=0;k<3;k++)nn[a+k]=nn[b+k]=nn[a+k]+nn[b+k]}  // weld the texture seam so the shading has no crease
  for(let i=0;i<nU;i++){for(const j of[0,NV]){const a=(i*nV+j)*3,l=Math.hypot(nn[a],nn[a+1],nn[a+2])||1;nn[a]/=l;nn[a+1]/=l;nn[a+2]/=l}}};
 smooth();const orig=pos.slice(),n0=g.attributes.normal.array.slice();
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
 // ---- s24 CRUSH FIELD: one displacement field, evaluated on the REST position of every vertex of the body AND of every part (glass, roof, pillars, bumper lips, lamps, mirrors, skirts, chrome, exhausts), so nothing stays floating
 //  Impact = {c: contact point, n: crush direction (obstacle -> car, car frame), d: depth (m), w0: flat width, Lc: crush length}. Along n the front is COMPRESSED (shift d at the face, fading to 0 at Lc, like crumple-zone strain),
 //  the sides of the crushed strip are dragged inwards (necking) and the sheet buckles OUT of its surface (hood tent / fender flare + sharp accordion folds from continuous noise, not per-vertex noise).
 const CAP=1.15,sets=[],nz2=(a,b,s)=>{const ix=Math.floor(a),iy=Math.floor(b),fx=a-ix,fy=b-iy,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy),h=(i,j)=>hash(i*57.13+j*113.71+s);return h(ix,iy)*(1-ux)*(1-uy)+h(ix+1,iy)*ux*(1-uy)+h(ix,iy+1)*(1-ux)*uy+h(ix+1,iy+1)*ux*uy};
 const S0={n:cnt,P0:orig,N0:n0,acc:new Float32Array(cnt*3),fd:new Float32Array(cnt)};sets.push(S0);
 function fld(S,I){const kk=I.roof?1:S.k||1,P=S.P0,Nn=S.N0,acc=S.acc,cx=I.cx,cy=I.cy,cz=I.cz,nx=I.nx,ny=I.ny,nz=I.nz,d=I.d,w0=I.w0,w1=w0+I.fall,Lc=I.Lc,ky=I.ky,sd=I.seed,lam=I.lam;
  for(let k=0;k<S.n;k++){const k3=k*3,x=P[k3],y=P[k3+1],z=P[k3+2],qx=x-cx,qy=y-cy,qz=z-cz,s=qx*nx+qy*ny+qz*nz,lx=qx-s*nx,ly=qy-s*ny,lz=qz-s*nz,lat=Math.sqrt(lx*lx+lz*lz+ky*ky*ly*ly);
   if(lat>=w1)continue;const sig=(s>0?s:0)/Lc;if(sig>=1)continue;
   const A=(1-sstep(w0,w1,lat))*kk,g=Math.pow(1-sig,1.5),q1=nz2((lx+lz)*3.1+ly*2.3,s*2.4,sd),sh=d*A*g*(.8+.4*q1);
   let ux=nx*sh,uy=ny*sh,uz=nz*sh;
   if(lat>1e-3){const e=.8*d*A*(1-A)*g/lat;ux-=lx*e;uy-=ly*e;uz-=lz*e}   // necking: the edge of the crushed strip is dragged towards the crush axis
   const vx=Nn[k3],vy=Nn[k3+1],vz=Nn[k3+2],dn=vx*nx+vy*ny+vz*nz,pf=Math.sqrt(Math.max(0,1-dn*dn));
   if(pf>.12&&vy>-.35){const env=A*sstep(-.05,.2,s)*(1-sstep(.45,1,sig))*sstep(.05,.2,d),bulge=.2*d*pf*A*Math.sin(Math.PI*Math.min(1,sig*1.3))*(Math.abs(vz)>.6?.5:1),   // hood tent / fender flare
     ph=s/lam+1.2*nz2((lx+lz)*1.7+ly*1.1,s*.6,sd+9.3),q2=nz2(lx*3.3+lz*3.3,ly*3.1+s*2.4,sd+3.1),
     t1=ph-Math.floor(ph),w1=1-4*Math.abs(t1-.5),t2=ph*2.7+q2*2-Math.floor(ph*2.7+q2*2),w2=1-4*Math.abs(t2-.5);   // sharp triangular creases + a finer second set (crumpled metal, not rubber folds)
    const fa=.12*d*(.45+q2)*env*pf*(w1+.3*w2)*(Math.abs(vz)>.6?.5:1),o=bulge+fa;ux+=vx*o;uy+=vy*o;uz+=vz*o;S.fd[k]+=fa}
   let ax=acc[k3]+ux,ay=acc[k3+1]+uy,az=acc[k3+2]+uz;const L=Math.sqrt(ax*ax+ay*ay+az*az);if(L>CAP){const f=CAP/L;ax*=f;ay*=f;az*=f}
   if(y+ay<.2)ay=.2-y;acc[k3]=ax;acc[k3+1]=ay;acc[k3+2]=az}}
 // s25: crush() asks the IMPACT MODEL (impact.js) how deep, then places the field. pw = closing speed / 16 (m/s), wd = obstacle face width.
 function prevCrush(x,y,z){let m=0;const a=S0.acc;for(let k=0;k<cnt;k++){const k3=k*3,dx=orig[k3]-x,dz=orig[k3+2]-z;if(dx*dx+dz*dz<.36){const l=Math.abs(a[k3])+Math.abs(a[k3+1])+Math.abs(a[k3+2]);if(l>m)m=l}}return m}   // how much this spot is already pushed in (m)
 function crush(lx,lz,pw,hy,ex,ey,ez,wd){let nx=ex||0,ny=ey||0,nz=ez||0,l=Math.hypot(nx,ny,nz);
  if(l<.2){if(Math.abs(lz)>.7&&Math.abs(lx)<1.9){nx=0;nz=-Math.sign(lz)}else{nx=lx>0?-1:1;nz=-lz*.25}ny=0;l=Math.hypot(nx,ny,nz)}
  nx/=l;ny/=l;nz/=l;const side=Math.abs(nz)>.6,roof=ny<-.6,V=Impact.describe(pw*16,wd,side,roof);let dd=V.d;if(dd<.004)return 0;
  const cy=hy==null?.42+Math.random()*.28:hy;
  dd/=1+1.5*Math.min(1,prevCrush(lx,cy,lz));   // work hardening: crumpled steel is stiffer, a second hit on an already crushed spot goes in less
  const I={cx:lx,cy,cz:lz,nx,ny,nz,d:dd,w0:V.w0,fall:V.fall,Lc:V.Lc,roof,ky:.42,seed:Math.random()*50,lam:.26+.16*Math.random()};
  for(const S of sets)fld(S,I);dG=true;return dd}
 // register a part mesh (child of the body): its vertices follow the crush field. Geometry must have enough segments to bend; shared geometry is cloned first.
 D.def=(m,own,k)=>{if(own)m.geometry=m.geometry.clone();const g=m.geometry;if(!g.attributes.normal)g.computeVertexNormals();m.frustumCulled=false;const pa=g.attributes.position,na=g.attributes.normal,n=pa.count,
   S={m,g,pa,na,n,V0:pa.array.slice(),NL:na.array.slice(),P0:new Float32Array(n*3),N0:new Float32Array(n*3),acc:new Float32Array(n*3),fd:new Float32Array(n),Mi:null,k:k||1};pa.setUsage(THREE.DynamicDrawUsage);sets.push(S);rebase(S);return S};
 function rebase(S){if(!S.m)return;S.m.updateMatrix();const M=S.m.matrix.clone();for(let p=S.m.parent;p&&p!==body;p=p.parent){p.updateMatrix();M.premultiply(p.matrix)}   // s25: meshes parented to another part (chrome on the lip) use the composite rest matrix
  const e=M.elements,nm=new THREE.Matrix3().getNormalMatrix(M).elements,V=S.V0,NL=S.NL;S.Mi=M.clone().invert().elements;
  for(let k=0;k<S.n;k++){const x=V[k*3],y=V[k*3+1],z=V[k*3+2];S.P0[k*3]=e[0]*x+e[4]*y+e[8]*z+e[12];S.P0[k*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];S.P0[k*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
   const a=NL[k*3],b=NL[k*3+1],c=NL[k*3+2];let nx=nm[0]*a+nm[3]*b+nm[6]*c,ny=nm[1]*a+nm[4]*b+nm[7]*c,nz=nm[2]*a+nm[5]*b+nm[8]*c;const l=Math.hypot(nx,ny,nz)||1;S.N0[k*3]=nx/l;S.N0[k*3+1]=ny/l;S.N0[k*3+2]=nz/l}}
 D.rebase=()=>{for(const S of sets)rebase(S)};   // call after a mesh's own transform was changed (setCarOn scales the cab)
 // rigid followers (wheels, spoiler): a 1-vertex set; cb(ax,ay,az) gets the accumulated displacement
 D.follow=(x,y,z,cb)=>{const S={n:1,P0:new Float32Array([x,y,z]),N0:new Float32Array(3),acc:new Float32Array(3),fd:new Float32Array(1),cb};sets.push(S);return S};
 function applyAll(){const sx=D.sc[0],sy=D.sc[1],sz=D.sc[2];
  for(let n=0;n<cnt;n++){const a=S0.acc,n3=n*3;pos[n3]=orig[n3]+a[n3];pos[n3+1]=orig[n3+1]+a[n3+1];pos[n3+2]=orig[n3+2]+a[n3+2];
   const u=Math.min(1,Math.hypot(a[n3],a[n3+1],a[n3+2])*2.2),f=Math.max(-1,Math.min(1,S0.fd[n]/.06)),s=base[n]*(1-.5*u)*(1+.24*f);col[n3]=s;col[n3+1]=s*(u>.3?.96:1);col[n3+2]=s*(u>.3?1.04:1)}
  pa.needsUpdate=true;ca_.needsUpdate=true;smooth();g.attributes.normal.needsUpdate=true;
  for(let i=1;i<sets.length;i++){const S=sets[i];if(S.cb){S.cb(S.acc[0]*sx,S.acc[1]*sy,S.acc[2]*sz);continue}
   const e=S.Mi,P=S.P0,a=S.acc,out=S.pa.array;for(let k=0;k<S.n;k++){const x=P[k*3]+a[k*3],y=P[k*3+1]+a[k*3+1],z=P[k*3+2]+a[k*3+2];out[k*3]=e[0]*x+e[4]*y+e[8]*z+e[12];out[k*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];out[k*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}
   S.pa.needsUpdate=true;S.g.computeVertexNormals();S.na.needsUpdate=true}}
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
 // s25: impacts break parts according to how far THEIR OWN spot was pushed in (peak vertex displacement, m): a lamp breaks at 5 cm, a lip droops at 6 cm and tears off at 28 cm, a mirror hangs at 5 cm and flies at 13 cm
 function pdisp(p){const S=p.S||(p.S=sets.find(s=>s.m===p.m));if(!S)return 0;const a=S.acc;let m=0;for(let k=0;k<S.n;k++){const k3=k*3,l=a[k3]*a[k3]+a[k3+1]*a[k3+1]+a[k3+2]*a[k3+2];if(l>m)m=l}return Math.sqrt(m)}
 function stressD(c){for(const p of D.parts){if(p.st>=2)continue;const m=pdisp(p),k=p.kind,t1=k==='lip'?.06:k==='light'?.08:.05,t2=k==='lip'?.28:.13;
   if(p.st<1&&m>t1){p.st=1;if(k==='light'){p.st=2;p.onBreak&&p.onBreak(p)}else if(k==='lip')sag(p);else{p.m.rotation.z+=(Math.random()-.5)*.8;p.m.rotation.x+=(Math.random()-.5)*.6;p.m.position.y-=.05}}
   if(p.st===1&&m>t2)detach(p,c)}}
 // glass: how far the cabin (stiffness < 1) was pushed in
 function glassDisp(){let m=0;for(const S of sets){if(!(S.k<1))continue;const a=S.acc;for(let k=0;k<S.n;k++){const k3=k*3,l=a[k3]*a[k3]+a[k3+1]*a[k3+1]+a[k3+2]*a[k3+2];if(l>m)m=l}}return Math.sqrt(m)}
 function stress(lx,lz,pw,c){for(const p of D.parts){if(p.st>=2)continue;const d=Math.hypot(p.x-lx,p.z-lz);if(d>1.2)continue;p.hp+=pw*(1.3-d)*(p.kind==='mirror'?1.5:1);
   const t1=p.kind==='light'?.55:.5,t2=p.kind==='mirror'?.8:1.0;
   if(p.st<1&&p.hp>t1){p.st=1;if(p.kind==='light'){p.st=2;p.onBreak&&p.onBreak(p)}else if(p.kind==='lip'){sag(p)}else{p.m.rotation.z+=(Math.random()-.5)*.8;p.m.rotation.x+=(Math.random()-.5)*.6;p.m.position.y-=.05}}
   if(p.st===1&&p.hp>t2){p.st=2;detach(p,c)}}}
 // s25: a hanging bumper lip droops about a HINGE on its inner top edge (where it meets the body), so it stays connected instead of spinning about its own centre in the air
 function sag(p){const m=p.m,fr=p.p0.x>0?1:-1,S=sets.find(s=>s.m===m);let ax=0,ay=0,az=0;if(S){for(let k=0;k<S.n;k++){ax+=S.acc[k*3];ay+=S.acc[k*3+1];az+=S.acc[k*3+2]}ax/=S.n;ay/=S.n;az/=S.n}
  m.rotation.set((Math.random()-.5)*.16,0,-fr*(.3+Math.random()*.3));const hx=p.p0.x-fr*.12+ax,hy=p.p0.y+.1+ay,hz=p.p0.z+az,v=new THREE.Vector3(hx-p.p0.x,hy-p.p0.y,hz-p.p0.z).applyEuler(m.rotation);m.position.set(hx-v.x,hy-v.y,hz-v.z)}
 function detach(p,c){if(!scene||p.kind==='light')return;const m=p.m;m.updateWorldMatrix(true,false);scene.attach(m);const ca=Math.cos(c.th),sa=Math.sin(c.th),vx=c.vx*ca-c.vy*sa,vy=c.vx*sa+c.vy*ca;
  m.geometry.computeBoundingBox();const bb=m.geometry.boundingBox,hh=Math.max(.04,Math.abs(bb.max.y),Math.abs(bb.min.y))*(m.scale.y||1);
  D.deb.push({hh,m,vx:vx*.7+(Math.random()-.5)*3,vy:2+Math.random()*2.5,vz:vy*.7+(Math.random()-.5)*3,wx:(Math.random()-.5)*9,wy:(Math.random()-.5)*9,wz:(Math.random()-.5)*9,fy:c.z||0,rest:false,p})}
 D.update=dt=>{const PI2=Math.PI;for(const b of D.deb){if(b.rest)continue;const m=b.m;m.position.x+=b.vx*dt;m.position.y+=b.vy*dt;m.position.z+=b.vz*dt;b.vy-=9.8*dt;m.rotation.x+=b.wx*dt;m.rotation.y+=b.wy*dt;m.rotation.z+=b.wz*dt;
   // s25: on the ground the piece LIES FLAT (pitch / roll eased to the nearest multiple of 180 deg, height = its own half thickness): no more bars standing on end or leaning in the air
   if(m.position.y<b.fy+b.hh){m.position.y=b.fy+b.hh;b.vy=-b.vy*.3;b.vx*=.55;b.vz*=.55;b.wx*=.4;b.wy*=.6;b.wz*=.4;const k=1-Math.exp(-14*dt);for(const ax of['x','z']){const a=m.rotation[ax];m.rotation[ax]=a+(Math.round(a/PI2)*PI2-a)*k}
    const fl=Math.abs(m.rotation.x-Math.round(m.rotation.x/PI2)*PI2)+Math.abs(m.rotation.z-Math.round(m.rotation.z/PI2)*PI2);if(Math.abs(b.vy)<.6&&Math.hypot(b.vx,b.vz)<.5&&fl<.03){b.rest=true;for(const ax of['x','z'])m.rotation[ax]=Math.round(m.rotation[ax]/PI2)*PI2}}}}
 // ---- public
 D.hit=(lx,lz,pw,type,c,hy,ex,ey,ez,wd)=>{lx=clamp(lx/D.sc[0],-2.15,2.35);lz=clamp(lz/D.sc[2],-.95,.95);pw=clamp(pw,0,1);
  if(type===1){const ve=pw*16,sv=Impact.sev(ve,wd),cs=Impact.cosm(ve);crush(lx,lz,pw,hy,ex,ey,ez,wd);scratch(lx,lz,.15*cs+.8*sv);   // s25: speed -> impact model -> dent / scuff / cracks / parts
   const gd=glassDisp();if(ve>=8||gd>.03)crack(Math.min(1,.3+gd*3+.4*sv));stressD(c);const z=D.z;if(lx>1)z.f+=sv;else if(lx<-1)z.r+=sv;z.tot+=sv}
  else{if(pw>.35)crush(lx,lz,pw*.25,hy,ex,ey,ez,wd);scratch(lx,lz,pw);stress(lx,lz,pw*.4,c);D.z.tot+=pw*.15}}
 D.flush=(now,c,force)=>{if(!(dG||dM||dC)||(!force&&now<tNext))return;tNext=now+120;
  if(dG){applyAll();dG=false}if(dM){M1.t.needsUpdate=true;E1.t.needsUpdate=true;dM=false}if(dC){G1.t.needsUpdate=true;dC=false}}
 D.repair=()=>{for(const S of sets){S.acc.fill(0);S.fd.fill(0)}applyAll();dG=false;drawBase();G1.x.fillStyle='#000';G1.x.fillRect(0,0,256,256);G1.t.needsUpdate=true;D.cracked=0;D.hl[0]=D.hl[1]=1;D.z.f=D.z.r=D.z.l=D.z.t=D.z.tot=0;
  for(const p of D.parts){p.hp=0;p.st=0;if(p.par)p.par.add(p.m);p.m.position.copy(p.p0);p.m.rotation.copy(p.r0);p.m.visible=true;if(p.onFix)p.onFix(p)}D.deb.length=0}
 D.pct=()=>Math.min(100,Math.round(D.z.tot*55));
 D.dispose=()=>{g.dispose()};
 return D}
return{make,uvOf,prof}})();
