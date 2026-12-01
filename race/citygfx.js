// City map RENDERER (progress.md phases C3-C7). `CityGfx.build(api,map)` is called once by Render.setMap (render.js) and returns {group,time(k),update(dt,camPos,k)}.
// Static scenery is merged per 200 m chunk with vertex colours, so frustum culling stays cheap. Everything is seeded + noise based: nothing is perfectly uniform.
const CityGfx=(()=>{
function build(api,map){
 const {THREE,scene,M}=api,{rng,fbm,hash}=CityU,rnd=rng(4242),CH=200,TAU=Math.PI*2;
 const T0=performance.now(),group=new THREE.Group();scene.add(group);
 // ---- chunk buckets: one merged mesh per (chunk, material name). Every face carries its own normal; winding is fixed automatically.
 const buckets=new Map();
 function bucket(name,x,z){const k=name+':'+Math.floor(x/CH)+','+Math.floor(z/CH);let b=buckets.get(k);if(!b)buckets.set(k,b={name,pos:[],nor:[],col:[],uv:[],idx:[]});return b}
 const UP=[0,1,0];
 function quad(name,a,b,c,d,col,nrm,uvs){ // 4 corners [x,y,z]; col = [r,g,b] or 4 colours; nrm = face normal (default up); uvs = 4 [u,v] (default: world metres / 7 for the asphalt texture)
  const bk=bucket(name,(a[0]+c[0])/2,(a[2]+c[2])/2),o=bk.pos.length/3,n=nrm||UP,P=[a,b,c,d];
  P.forEach((p,i)=>{bk.pos.push(p[0],p[1],p[2]);bk.nor.push(n[0],n[1],n[2]);bk.uv.push(uvs?uvs[i][0]:p[0]/7,uvs?uvs[i][1]:p[2]/7)});
  const cs=col[0].length?col:[col,col,col,col];for(const q of cs)bk.col.push(q[0],q[1],q[2]);
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],gx=uy*vz-uz*vy,gy=uz*vx-ux*vz,gz=ux*vy-uy*vx;
  if(gx*n[0]+gy*n[1]+gz*n[2]>=0)bk.idx.push(o,o+1,o+2,o,o+2,o+3);else bk.idx.push(o,o+2,o+1,o,o+3,o+2)}
 const tri=(name,a,b,c,col,nrm)=>quad(name,a,b,c,c,col,nrm);
 // oriented box (yaw th, from +x towards +y like the physics): sides + top. col may be a function(faceIndex)->colour
 function addBox(name,cx,cy,y0,y1,hx,hy,th,col,sideCol){const c=Math.cos(th),s=Math.sin(th),W=(lx,ly,y)=>[cx+lx*c-ly*s,y,cy+lx*s+ly*c];
  const q=[[hx,hy],[-hx,hy],[-hx,-hy],[hx,-hy]];
  quad(name,W(q[0][0],q[0][1],y1),W(q[1][0],q[1][1],y1),W(q[2][0],q[2][1],y1),W(q[3][0],q[3][1],y1),col,UP);
  for(let i=0;i<4;i++){const p=q[i],r=q[(i+1)%4],mx=(p[0]+r[0])/2,my=(p[1]+r[1])/2,l=Math.hypot(mx,my)||1,nx=(mx*c-my*s)/l,nz=(mx*s+my*c)/l;
   quad(name,W(p[0],p[1],y0),W(r[0],r[1],y0),W(r[0],r[1],y1),W(p[0],p[1],y1),sideCol||col,[nx,0,nz])}}
 // flat disc (triangle fan) with optional wobble
 function disc(name,cx,cy,r,y,colf,n){n=n||12;for(let i=0;i<n;i++){const a0=i/n*TAU,a1=(i+1)/n*TAU,p0=[cx+Math.cos(a0)*r,y,cy+Math.sin(a0)*r],p1=[cx+Math.cos(a1)*r,y,cy+Math.sin(a1)*r],c=[cx,y,cy];tri(name,c,p0,p1,colf(cx,cy),UP)}}
 // low-poly blob (jittered icosahedron, flat shaded) used for tree crowns and bushes
 const PHI=(1+Math.sqrt(5))/2,IV=[[-1,PHI,0],[1,PHI,0],[-1,-PHI,0],[1,-PHI,0],[0,-1,PHI],[0,1,PHI],[0,-1,-PHI],[0,1,-PHI],[PHI,0,-1],[PHI,0,1],[-PHI,0,-1],[-PHI,0,1]].map(v=>{const l=Math.hypot(...v);return v.map(x=>x/l)}),
  IF=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
 function blob(name,cx,y,cz,rx,ry,rz,col,seed){const jit=IV.map((v,i)=>.82+.36*hash(seed,i,21)),P=IV.map((v,i)=>[cx+v[0]*rx*jit[i],y+v[1]*ry*jit[i],cz+v[2]*rz*jit[i]]);
  IF.forEach((f,k)=>{const a=P[f[0]],b=P[f[1]],c=P[f[2]],ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
   const sh=.82+.3*(ny*.5+.5)+.12*(hash(seed,k,22)-.5);tri(name,a,b,c,[col[0]*sh,col[1]*sh,col[2]*sh],[nx,ny,nz])})}
 // tree: 6-sided trunk + 2-3 blobs, colours vary per tree
 function tree(x,z,sc,seed,cheap){const h=hash(seed,1,30),th=1.6+1.3*sc,tc=[.26+.1*h,.2+.06*h,.13],g=.8+.4*hash(seed,2,31),gc=[(.13+.09*hash(seed,3,32))*g,(.27+.14*hash(seed,4,33))*g,(.08+.06*hash(seed,5,34))*g];
  addBox('solid',x,z,0,th,.17*sc,.17*sc,hash(seed,6,35)*3,tc);const n=cheap?1:2+(h>.5?1:0);
  for(let i=0;i<n;i++){const a=hash(seed,i,36)*TAU,o=i?.7*sc:0;blob('solid',x+Math.cos(a)*o,th+(1.1+.9*i)*sc,z+Math.sin(a)*o,(1.9-.35*i)*sc,(1.5-.2*i)*sc,(1.9-.35*i)*sc,gc,seed*7+i)}}
 // cylinder-ish prism (n sides) with flat top
 function prism(name,cx,cz,y0,y1,r,n,col,r1){r1=r1===undefined?r:r1;for(let i=0;i<n;i++){const a0=i/n*TAU,a1=(i+1)/n*TAU,am=(a0+a1)/2,P=(a,rr,y)=>[cx+Math.cos(a)*rr,y,cz+Math.sin(a)*rr],sh=.85+.25*Math.cos(am-1);
   quad(name,P(a0,r,y0),P(a1,r,y0),P(a1,r1,y1),P(a0,r1,y1),[col[0]*sh,col[1]*sh,col[2]*sh],[Math.cos(am),.1,Math.sin(am)]);tri(name,[cx,y1,cz],P(a0,r1,y1),P(a1,r1,y1),col,UP)}}
 // gable (pitched) roof over a box footprint; ridge along local x. Walls' gable triangles use wall colour.
 function gable(cx,cy,hx,hy,th,y,rh,col,wall){const c=Math.cos(th),s=Math.sin(th),o=.4,W=(lx,ly,yy)=>[cx+lx*c-ly*s,yy,cy+lx*s+ly*c],N=(lx,ly,lz)=>[lx*c-lz*s,ly,lx*s+lz*c],L=Math.hypot(hy+o,rh+.1);
  for(const sd of [1,-1]){quad('solid',W(-hx-o,sd*(hy+o),y-.1),W(hx+o,sd*(hy+o),y-.1),W(hx+o,0,y+rh),W(-hx-o,0,y+rh),col,N(0,(hy+o)/L,sd*(rh+.1)/L));
   quad('solid',W(sd*hx,-hy,y),W(sd*hx,hy,y),W(sd*hx,hy,y),W(sd*hx,-hy,y),wall,N(sd,0,0));tri('solid',W(sd*hx,-hy,y),W(sd*hx,hy,y),W(sd*hx,0,y+rh),wall,N(sd,0,0))}}
 // ---- textures: fine-grain asphalt (mostly light grey so the vertex colour decides the darkness) and ground
 function canvasTex(sz,draw,rep){const c=document.createElement('canvas');c.width=c.height=sz;draw(c.getContext('2d'),sz);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(rep)t.repeat.set(rep,rep);return t}
 const asphaltTex=canvasTex(256,(x,s)=>{x.fillStyle='#dcdcdc';x.fillRect(0,0,s,s);
  for(let i=0;i<5200;i++){const v=150+Math.random()*105|0;x.fillStyle=`rgb(${v},${v},${v})`;const r=.4+Math.random()*1.3;x.fillRect(Math.random()*s,Math.random()*s,r,r)}
  for(let i=0;i<40;i++){x.fillStyle=`rgba(${Math.random()<.5?'70,70,70':'255,255,255'},${.05+Math.random()*.08})`;x.beginPath();x.arc(Math.random()*s,Math.random()*s,6+Math.random()*22,0,7);x.fill()}
  x.strokeStyle='rgba(40,40,40,.35)';x.lineWidth=.8;for(let i=0;i<7;i++){let px=Math.random()*s,py=Math.random()*s;x.beginPath();x.moveTo(px,py);for(let k=0;k<9;k++){px+=(Math.random()-.4)*14;py+=(Math.random()-.5)*14;x.lineTo(px,py)}x.stroke()}});
 const groundTex=canvasTex(256,(x,s)=>{x.fillStyle='#b5b5b5';x.fillRect(0,0,s,s);
  for(let i=0;i<300;i++){const v=140+Math.random()*100|0;x.fillStyle=`rgba(${v},${v},${v},.35)`;x.beginPath();x.arc(Math.random()*s,Math.random()*s,2+Math.random()*9,0,7);x.fill()}
  for(let i=0;i<1600;i++){const v=110+Math.random()*145|0;x.fillStyle=`rgba(${v},${v},${v},.6)`;x.fillRect(Math.random()*s,Math.random()*s,1.4,2+Math.random()*3)}},1);
 groundTex.repeat.set(1,1);
 // ---- facade textures (one tile = one bay x one floor, repeated; the wall colour comes from the vertex colour)
 const facade={
  A:canvasTex(128,(x,s)=>{x.fillStyle='#e4e4e4';x.fillRect(0,0,s,s);const g=x.createLinearGradient(0,14,0,s-14);g.addColorStop(0,'#5d7690');g.addColorStop(1,'#2e4156');x.fillStyle=g;x.fillRect(6,14,s-12,s-30);
   x.fillStyle='rgba(255,255,255,.18)';x.beginPath();x.moveTo(20,14);x.lineTo(54,14);x.lineTo(24,s-16);x.lineTo(6,s-16);x.fill();x.fillStyle='#bdbdbd';x.fillRect(0,s-16,s,4);x.fillStyle='#9a9a9a';x.fillRect(s/2-1.5,14,3,s-30)}),
  B:canvasTex(128,(x,s)=>{x.fillStyle='#e8e8e8';x.fillRect(0,0,s,s);for(let i=0;i<260;i++){const v=205+Math.random()*40|0;x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(Math.random()*s,Math.random()*s,3,2)}
   x.fillStyle='#8c8c8c';x.fillRect(35,22,58,72);x.fillStyle='#34424f';x.fillRect(39,26,50,64);x.fillStyle='rgba(255,255,255,.14)';x.fillRect(39,26,50,18);x.fillStyle='#777';x.fillRect(63,26,2,64);x.fillRect(39,56,50,2);x.fillStyle='#c4c4c4';x.fillRect(31,94,66,5);x.fillStyle='#a9a9a9';x.fillRect(0,s-6,s,6)}),
  C:canvasTex(128,(x,s)=>{x.fillStyle='#d6d6d6';x.fillRect(0,0,s,s);for(let i=0;i<s;i+=6){x.fillStyle=i%12?'#c4c4c4':'#e2e2e2';x.fillRect(i,0,3,s)}x.fillStyle='#424b55';x.fillRect(10,16,s-20,14);x.fillStyle='rgba(255,255,255,.2)';x.fillRect(10,16,s-20,4);x.fillStyle='#9d9d9d';x.fillRect(0,s-10,s,10)}),
  D:canvasTex(128,(x,s)=>{x.fillStyle='#ececec';x.fillRect(0,0,s,s);for(let i=0;i<220;i++){const v=215+Math.random()*30|0;x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(Math.random()*s,Math.random()*s,4,1)}
   x.fillStyle='#fafafa';x.fillRect(38,28,52,58);x.fillStyle='#3f566a';x.fillRect(43,33,42,48);x.fillStyle='rgba(255,255,255,.2)';x.fillRect(43,33,42,12);x.fillStyle='#fafafa';x.fillRect(63,33,2,48);x.fillRect(43,56,42,2);x.fillStyle='#b9b9b9';x.fillRect(34,86,60,5)})};


 // ---- ground: a big plane with vertex colours (patchy dry grass / dirt / concrete), greener outside the ring
 const ZO=[[0,0],[24,0],[-24,0],[0,24],[0,-24]],GS=7200,GN=180,gg=new THREE.PlaneGeometry(GS,GS,GN,GN);gg.rotateX(-Math.PI/2);
 {const p=gg.attributes.position,c=new Float32Array(p.count*3),uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z),out=r>map.ringR(Math.atan2(z,x))-10;
   const n=fbm(x/180+11,z/180+4,31,3),m=fbm(x/60+3,z/60+8,32,2),g=out?.35+.65*fbm(x/400,z/400,33,2):.15+.5*n;
   // grass green .. dry yellow .. dirt .. concrete
   let cr=.20+.20*m,cg=.34+.14*n+.05*g,cb=.13+.07*m;
   const dry=1-g;cr+=dry*.2;cg-=dry*.06;cb+=dry*.02;
   if(!out&&n>.62){cr=cg=cb=.36+.1*m}
   if(!out&&m<.3){cr+=.06;cg-=.02}
   { // C6.1: zone tint, sampled at 5 points so the borders blend (concrete downtown, gravel industry, fresh lawn in parks)
    let wd=0,wi=0,wm=0,wp=0;for(let q=0;q<5;q++){const zn=map.zone(x+ZO[q][0],z+ZO[q][1]);if(zn==='down')wd++;else if(zn==='ind')wi++;else if(zn==='mid')wm++;else if(zn==='park')wp++}
    const mix=(t,w)=>{cr+=(t[0]-cr)*w;cg+=(t[1]-cg)*w;cb+=(t[2]-cb)*w};
    if(wm)mix([.3+.06*m,.3+.06*m,.27+.05*m],wm/5*.4);
    if(wd)mix([.33+.1*m,.33+.1*m,.32+.09*m],wd/5*.88);
    if(wi)mix([.36+.08*m,.32+.07*m,.25+.05*m],wi/5*.75);
    if(wp)mix([.13+.07*n,.33+.1*n,.08+.03*m],wp/5*.9)}
   c[i*3]=cr;c[i*3+1]=cg;c[i*3+2]=cb;uv[i*2]=x/9;uv[i*2+1]=z/9}
  gg.setAttribute('color',new THREE.BufferAttribute(c,3));gg.setAttribute('uv',new THREE.BufferAttribute(uv,2))}
 const groundMat=M(0xffffff,{map:groundTex,vertexColors:true,roughness:1,metalness:0});
 // perf (s18): the 7.2 km ground (65 k tris) was ONE mesh = never frustum-culled. Same vertex data, now drawn as 12x12-cell tiles that share the attribute buffers and get their own index + bounding sphere.
 const cullList=[];   // perf (s18e): meshes hidden while entirely beyond the fog (see fogCull)
 {const gx1=GN+1,TS=12,cell=GS/GN,R0=Math.hypot(TS*cell,TS*cell)/2+2;
  for(let ty=0;ty<GN;ty+=TS)for(let tx=0;tx<GN;tx+=TS){const idx=[];
   for(let iy=ty;iy<Math.min(GN,ty+TS);iy++)for(let ix=tx;ix<Math.min(GN,tx+TS);ix++){const a=ix+gx1*iy,b=ix+gx1*(iy+1),c=ix+1+gx1*(iy+1),d=ix+1+gx1*iy;idx.push(a,b,d,b,c,d)}
   const tg=new THREE.BufferGeometry();tg.setAttribute('position',gg.attributes.position);tg.setAttribute('normal',gg.attributes.normal);tg.setAttribute('uv',gg.attributes.uv);tg.setAttribute('color',gg.attributes.color);tg.setIndex(idx);
   const nx=Math.min(TS,GN-tx),ny=Math.min(TS,GN-ty),cx=-GS/2+(tx+nx/2)*cell,cz=-GS/2+(ty+ny/2)*cell;tg.boundingSphere=new THREE.Sphere(new THREE.Vector3(cx,0,cz),R0);
   const gm=new THREE.Mesh(tg,groundMat);gm.receiveShadow=true;group.add(gm);cullList.push(gm)}}
 const ground=null;

 // ---- road geometry --------------------------------------------------------------------------------------
 const Y={loc:.03,art:.04,dia:.045,rab:.05,ramp:.055,hwy:.06},MARK=.035;
 const LF=(r,d)=>map.liftAt&&r.lf?map.liftAt(r,d):0;   // C10: height of a lifted (flyover) road at arclength d
 const BASE={hwy:.17,ramp:.2,art:.22,dia:.21,loc:.27,rab:.21};
 function asphalt(x,z,type){let v=BASE[type]*(.8+.4*fbm(x/14,z/14,1,2))*(.88+.24*fbm(x/70,z/70,2,2));
  const pt=fbm(x/6,z/6,3,1);if(pt>.7)v*=.74;if(pt<.18)v*=1.14;                  // darker repair patches / bleached spots
  if(fbm(x/26,z/26,4,1)<.2)v*=1.2;const t=fbm(x/90,z/90,5,2)-.5;                 // faint colour drift (warm / cool)
  return[v*(1+t*.25),v,v*(1-t*.2+.04)]}
 // per-road arclength + vertex normals (mitred)
 function prep(r){const p=r.pts,n=p.length,s=[0],nr=[];for(let i=1;i<n;i++)s.push(s[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
  if(r.closed)s.push(s[n-1]+Math.hypot(p[0][0]-p[n-1][0],p[0][1]-p[n-1][1]));
  for(let i=0;i<n;i++){const a=p[r.closed?(i+n-1)%n:Math.max(0,i-1)],b=p[r.closed?(i+1)%n:Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;nr.push([-dy/l,dx/l])} // left-of-travel normal in (x,y)
  r.s=s;r.nr=nr}
 // point + normal at arclength d (wraps on closed roads)
 function at(r,d){const p=r.pts,n=p.length,tot=r.s[r.s.length-1];if(r.closed)d=((d%tot)+tot)%tot;else d=Math.max(0,Math.min(tot,d));
  let lo=0,hi=r.s.length-1;while(hi-lo>1){const m=lo+hi>>1;if(r.s[m]<=d)lo=m;else hi=m}
  const i=lo,j=(i+1)%n,t=(d-r.s[i])/((r.s[i+1]-r.s[i])||1),a=p[i],b=p[j],na=r.nr[i],nb=r.nr[j];let nx=na[0]+(nb[0]-na[0])*t,ny=na[1]+(nb[1]-na[1])*t;const l=Math.hypot(nx,ny)||1;
  return{x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,nx:nx/l,ny:ny/l}}
 // wobbling edge: offset noise along the road, smaller on the highway
 const wob=(r,d,side)=>(fbm(d/21+r.id*9.1,side*31.7+r.id*3.3,5,2)-.5)*(r.type==='hwy'?.3:r.type==='ramp'?.5:1.1);
 for(const r of map.roads){prep(r);
  const n=r.pts.length,seg=r.closed?n:n-1,y=Y[r.type];
  for(let i=0;i<seg;i++){const j=(i+1)%n,a=r.pts[i],b=r.pts[j],na=r.nr[i],nb=r.nr[j],d0=r.s[i],d1=r.s[i+1],h=r.w/2,
    la=r.lf?r.lf[i]:0,lb=r.lf?r.lf[j]:0,ka=Math.max(0,1-la/.6),kb=Math.max(0,1-lb/.6),
    wl0=h+wob(r,d0,-1)*ka,wr0=h+wob(r,d0,1)*ka,wl1=h+wob(r,d1,-1)*kb,wr1=h+wob(r,d1,1)*kb;
   const P=[[a[0]+na[0]*wl0,y+la,a[1]+na[1]*wl0],[a[0]-na[0]*wr0,y+la,a[1]-na[1]*wr0],[b[0]-nb[0]*wr1,y+lb,b[1]-nb[1]*wr1],[b[0]+nb[0]*wl1,y+lb,b[1]+nb[1]*wl1]];
   quad('road',P[0],P[1],P[2],P[3],P.map(q=>asphalt(q[0],q[2],r.type)))}}

 // ---- lane paint (C3.3): worn, gappy, clipped where another road of >= rank crosses --------------------------
 const WHITE=[.86,.86,.82],YEL=[.85,.68,.14];
 const shade=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
 function stripe(r,d0,d1,off,wd,col,y){ // paint strip from arclength d0 to d1 at lateral offset `off` (+ = left of travel), width wd
  const a=at(r,d0),b=at(r,d1),mx=(a.x+b.x)/2,my=(a.y+b.y)/2,la=LF(r,d0),lb=LF(r,d1),up=la>.05||lb>.05;if(!up&&(map.covers(mx,my,r)||map.covers(a.x+a.nx*off,a.y+a.ny*off,r)&&map.covers(b.x+b.nx*off,b.y+b.ny*off,r)))return;
  const hw=wd/2,k=.55+.45*fbm(mx/5+r.id,my/5,7,2),c=shade(col,k),ya=Y[r.type]+MARK+la,yb2=Y[r.type]+MARK+lb;
  quad('road',[a.x+a.nx*(off+hw),ya,a.y+a.ny*(off+hw)],[a.x+a.nx*(off-hw),ya,a.y+a.ny*(off-hw)],[b.x+b.nx*(off-hw),yb2,b.y+b.ny*(off-hw)],[b.x+b.nx*(off+hw),yb2,b.y+b.ny*(off+hw)],c)}
 function solid(r,off,wd,col,skip){const tot=r.s[r.s.length-1];let d=0;while(d<tot){const l=Math.min(10,tot-d);if(hash(r.id,Math.floor(d/10)+Math.round(off*10)*1000,3)>=skip)stripe(r,d,d+l,off+(fbm(d/30+r.id,off,8,1)-.5)*.14,wd*(.85+.3*hash(r.id,Math.floor(d/10),4)),col);d+=l}}
 function dashed(r,off,wd,col,dash,gap,skip,jit){const tot=r.s[r.s.length-1],per=dash+gap;let k=0;for(let d=hash(r.id,off*9,5)*per;d<tot-dash;d+=per+(hash(r.id,k,6)-.5)*jit,k++){
   if(hash(r.id,k+off*100,7)<skip)continue;const dd=dash*(.8+.4*hash(r.id,k,8));stripe(r,d,d+dd,off,wd*(.8+.3*hash(r.id,k,9)),col)}}
 for(const r of map.roads){const h=r.w/2;
  if(r.type==='hwy'){ // 2 x 3 lanes, 3 m median (barrier comes in C3.4)
   solid(r,2.1,.25,WHITE,.03);solid(r,-2.1,.25,WHITE,.03);solid(r,13.2,.3,WHITE,.03);solid(r,-13.2,.3,WHITE,.03);
   for(const o of [5.8,9.5,-5.8,-9.5])dashed(r,o,.2,WHITE,4,12,.06,2);
   // concrete median strip
   const tot=r.s[r.s.length-1];for(let d=0;d<tot;d+=10){const a=at(r,d),b=at(r,d+10),yy=Y.hwy+.07,c=[.5,.5,.48];quad('road',[a.x+a.nx*1.5,yy,a.y+a.ny*1.5],[a.x-a.nx*1.5,yy,a.y-a.ny*1.5],[b.x-b.nx*1.5,yy,b.y-b.ny*1.5],[b.x+b.nx*1.5,yy,b.y+b.ny*1.5],shade(c,.8+.4*hash(r.id,d,10)))}}
  else if(r.type==='ramp'){solid(r,h-.55,.2,WHITE,.05);solid(r,-(h-.55),.2,WHITE,.05)}
  else if(r.type==='art'||r.type==='dia'){solid(r,.18,.13,YEL,.08);solid(r,-.18,.13,YEL,.08);
   const lw=r.type==='dia'?3.7:3.4;dashed(r,lw,.14,WHITE,3,6,.2,1.5);dashed(r,-lw,.14,WHITE,3,6,.2,1.5);solid(r,h-.6,.14,WHITE,.2);solid(r,-(h-.6),.14,WHITE,.2)}
  else if(r.type==='rab'){dashed(r,0,.16,WHITE,3,5,.12,1)}
  else if(r.type==='loc'){dashed(r,0,.12,r.id%3?WHITE:YEL,2.2,5,.45,3)}}


 // ---- C3.4 highway barriers (median concrete barrier + guardrails; the same boxes collide in physics) ---------------------------
 for(const q of map.barriers){const [cx,cy,hx,hy,th]=q.b,h=hash(Math.round(cx),Math.round(cy),40);
  if(q.k==='med')addBox('solid',cx,cy,0,.85+(h-.5)*.05,hx,hy,th,shade([.62,.61,.58],.8+.35*h));
  else{addBox('solid',cx,cy,.5,.82,hx,.06,th,shade([.64,.66,.68],.85+.2*h));addBox('solid',cx,cy,0,.85,.06,.06,th,[.36,.36,.37])}}
 // ---- C3.5 junction details: zebra crossings, stop lines, lane arrows at every un-roundabouted junction --------------------------
 const rect=(cx,cy,ux,uy,len,wid,y,col)=>{const lx=-uy,ly=ux,a=len/2,b=wid/2,P=(du,dl)=>[cx+ux*du+lx*dl,y,cy+uy*du+ly*dl];quad('road',P(a,b),P(a,-b),P(-a,-b),P(-a,b),col)};
 const paintCol=(x,y,r,k)=>shade(WHITE,k*(.55+.45*fbm(x/4+r.id,y/4,11,2)));
 map.nodes.forEach((nd,ni)=>{if(nd.rad||nd.deg<3)return;
  const arms=map.roads.filter(r=>r.edge&&(r.edge.a===ni||r.edge.b===ni));
  for(const r of arms){const start=r.edge.a===ni,tot=r.s[r.s.length-1],oh=Math.max(7.5,...arms.filter(o=>o!==r).map(o=>o.w/2)),w=r.w,
    P=d=>at(r,start?d:tot-d),A=P(oh+3),B=P(oh+3.5);let ux=start?A.ny:-A.ny,uy=start?-A.nx:A.nx; // unit vector pointing AWAY from the node
   const lx=-uy,ly=ux; // incoming lane is on this side
   if(hash(ni,r.id,12)>.2){const Z=P(oh+2.6);for(let k=-w/2+.8;k<w/2-.5;k+=1.15)if(hash(ni*7+r.id,Math.round(k*4),13)>.04)rect(Z.x+lx*k,Z.y+ly*k,ux,uy,3.1,.55,Y[r.type]+MARK+.004,paintCol(Z.x,Z.y,r,1))}
   const S=P(oh+5.6);rect(S.x+lx*(w/4+.1),S.y+ly*(w/4+.1),lx,ly,w/2-.8,.42,Y[r.type]+MARK+.004,paintCol(S.x,S.y,r,1)); // stop line (long side across the lane)
   if(hash(ni,r.id,14)>.25){const Q=P(oh+13),qx=Q.x+lx*(w/4+1.2),qy=Q.y+ly*(w/4+1.2),tx=-ux,ty=-uy,y=Y[r.type]+MARK+.004,c=paintCol(Q.x,Q.y,r,.9); // arrow pointing towards the node
    rect(qx-tx*.3,qy-ty*.3,tx,ty,2.4,.3,y,c);quad('road',[qx+tx*2.2,y,qy+ty*2.2],[qx+tx*.9-lx*.55,y,qy+ty*.9-ly*.55],[qx+tx*.9+lx*.55,y,qy+ty*.9+ly*.55],[qx+tx*2.2,y,qy+ty*2.2],c)}}});

 // ---- C3.6 road decals: repair patches, cracks, oil stains, manholes, drain grates ---------------------------------------------------
 for(const r of map.roads){if(r.type==='rab')continue;const tot=r.s[r.s.length-1],h=r.w/2-1,y=Y[r.type];
  const place=(period,fn)=>{for(let d=rnd()*period;d<tot;d+=period*(.5+rnd())){const p=at(r,d),o=(rnd()*2-1)*h,x=p.x+p.nx*o,z=p.y+p.ny*o;if(LF(r,d)>.02||map.covers(x,z,r,true))continue;fn(p,o,x,z,d)}};
  const tx=p=>p.ny,ty=p=>-p.nx; // travel direction
  place(r.type==='hwy'?90:48,(p,o,x,z)=>{const l=1.5+rnd()*3.5,w=1+rnd()*1.4,a=(rnd()-.5)*.5,ca=Math.cos(a),sa=Math.sin(a),ux=tx(p)*ca-ty(p)*sa,uy=tx(p)*sa+ty(p)*ca,k=rnd()<.6?.66:1.3,c=asphalt(x,z,r.type).map(v=>v*k);rect(x,z,ux,uy,l,w,y+.02,c)});
  place(34,(p,o,x,z)=>{let cx=x,cz=z,a=Math.atan2(ty(p),tx(p))+(rnd()-.5)*1.2;const c=asphalt(x,z,r.type).map(v=>v*.42);for(let k=0;k<4;k++){const na=a+(rnd()-.5)*1.1,l=.5+rnd()*1.1,nx=cx+Math.cos(na)*l,nz=cz+Math.sin(na)*l;rect((cx+nx)/2,(cz+nz)/2,Math.cos(na),Math.sin(na),l,.06+.05*rnd(),y+.026,c);cx=nx;cz=nz;a=na}});
  if(r.type!=='hwy')place(62,(p,o,x,z)=>{const rr=.4+rnd()*.7;disc('road',x,z,rr,y+.024,(a,b)=>asphalt(a,b,r.type).map(v=>v*.6),9)});
  place(r.type==='hwy'?400:105,(p,o,x,z)=>{disc('road',x,z,.46,y+.03,()=>[.3,.3,.3],8);disc('road',x,z,.37,y+.034,()=>[.13,.13,.14],8)});
  if(r.type!=='hwy'&&r.type!=='ramp')for(let d=rnd()*60;d<tot;d+=45+rnd()*70){for(const sd of [1,-1]){if(rnd()<.35)continue;const p=at(r,d),o=sd*(r.w/2-.5),x=p.x+p.nx*o,z=p.y+p.ny*o;if(LF(r,d)>.02||map.covers(x,z,r,true))continue;
    rect(x,z,tx(p),ty(p),.45,.75,y+.03,[.07,.07,.08]);for(let k=-.25;k<=.25;k+=.16)rect(x+p.nx*k*.0+tx(p)*k,z+ty(p)*k,tx(p),ty(p),.04,.7,y+.034,[.26,.26,.27])}}}

 // ---- C3.7 roundabout islands: raised kerb ring, grass, bushes (the centre tree comes from map.trees) ---------------------------------
 for(const is of map.islands){const N=44,ri=is.r,rad=a=>ri*(1+.02*Math.sin(a*5+is.x)),grass=(x,z)=>{const g=.8+.4*fbm(x/3,z/3,15,2);return[.2*g,.33*g,.11*g]},kc=i=>shade([.58,.56,.52],.8+.3*hash(i,Math.round(is.x),16));
  for(let i=0;i<N;i++){const a0=i/N*TAU,a1=(i+1)/N*TAU,r0=rad(a0),r1=rad(a1),P=(a,r,y)=>[is.x+Math.cos(a)*r,y,is.y+Math.sin(a)*r];
   quad('road',P(a0,r0,.17),P(a1,r1,.17),P(a1,r1-.45,.17),P(a0,r0-.45,.17),kc(i));                                   // kerb top
   quad('road',P(a0,r0,.04),P(a1,r1,.04),P(a1,r1,.17),P(a0,r0,.17),shade(kc(i),.8),[Math.cos((a0+a1)/2),0,Math.sin((a0+a1)/2)]); // kerb wall facing the road
   tri('solid',[is.x,.15,is.y],P(a0,r0-.45,.15),P(a1,r1-.45,.15),grass(is.x+Math.cos(a0)*ri*.6,is.y+Math.sin(a0)*ri*.6),UP)}
  const nb=3+Math.floor(hash(Math.round(is.x),Math.round(is.y),17)*4);for(let k=0;k<nb;k++){const a=hash(k,Math.round(is.x),18)*TAU,rr=ri*(.35+.4*hash(k,Math.round(is.y),19));blob('solid',is.x+Math.cos(a)*rr,.15+.3,is.y+Math.sin(a)*rr,.9+.4*hash(k,1,20),.5,.9+.4*hash(k,2,20),[.14+.06*hash(k,3,20),.3+.1*hash(k,4,20),.1],k+Math.round(is.x))}}
 // trees recorded in the map data (roundabout islands now; street / park trees later)
 map.trees.forEach((t,i)=>tree(t[0],t[1],t[2],i+1,t[3]));
 // ---- C6 (session 13) ground & nature: park paths / ponds / benches / bushes, wasteland lots, countryside fields + farms ------------------------------------
 {const Y6=.04,gv=(x,z,a,b)=>fbm(x/a+b,z/a+b*.7,71,2),sh=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
  for(const P of map.paths||[]){for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],tx=b[0]-a[0],ty=b[1]-a[1],l=Math.hypot(tx,ty)||1,nx=-ty/l,ny=tx/l,wa=1.1+.35*gv(a[0],a[1],9,1),wb=1.1+.35*gv(b[0],b[1],9,1),
     c1=sh([.56,.5,.4],.85+.3*gv(a[0],a[1],4,2)),c2=sh([.56,.5,.4],.85+.3*gv(b[0],b[1],4,2));
    quad('land',[a[0]+nx*wa,Y6,a[1]+ny*wa],[b[0]+nx*wb,Y6,b[1]+ny*wb],[b[0]-nx*wb,Y6,b[1]-ny*wb],[a[0]-nx*wa,Y6,a[1]-ny*wa],[c1,c2,c2,c1])}}
  for(const p of map.ponds||[]){const n=22,cs=Math.cos(p.th),sn=Math.sin(p.th),E=(a,k)=>{const rw=1+.24*(fbm(Math.cos(a)*3+p.x,Math.sin(a)*3+p.y,72,2)-.5),lx=Math.cos(a)*p.rx*rw*k,ly=Math.sin(a)*p.ry*rw*k;return[p.x+lx*cs-ly*sn,p.y+lx*sn+ly*cs]};
   for(let i=0;i<n;i++){const a0=i/n*TAU,a1=(i+1)/n*TAU,o0=E(a0,1.28),o1=E(a1,1.28),i0=E(a0,1),i1=E(a1,1);
    quad('land',[o0[0],.045,o0[1]],[o1[0],.045,o1[1]],[i1[0],.045,i1[1]],[i0[0],.045,i0[1]],[[.2,.17,.1],[.2,.17,.1],[.15,.16,.1],[.15,.16,.1]]);
    tri('water',[p.x,.05,p.y],[i0[0],.05,i0[1]],[i1[0],.05,i1[1]],sh([.1,.24,.3],.85+.3*gv(i0[0],i0[1],6,3)))}
   for(let k=0;k<7;k++){const a=hash(k,Math.round(p.x),73)*TAU,e=E(a,1.15);blob('solid',e[0],.5,e[1],.35,.6,.35,[.28,.34,.12],k+Math.round(p.y))}}
  for(const b of map.benches||[]){const c=Math.cos(b.th),s=Math.sin(b.th);
   addBox('solid',b.x,b.y,.4,.46,.85,.24,b.th,[.45,.3,.16]);
   const bx=b.x+(-.22)*(-s),by=b.y+(-.22)*c;addBox('solid',bx,by,.5,.95,.85,.03,b.th,[.4,.27,.14]);
   for(const sx of [-.7,.7]){addBox('solid',b.x+sx*c,b.y+sx*s,0,.4,.05,.2,b.th,[.2,.2,.22])}}
  for(const b of map.bushes||[])blob('solid',b[0],.4*b[2],b[1],.9*b[2],.55*b[2],.9*b[2],[.13+.07*hash(b[3],1,74),.28+.1*hash(b[3],2,74),.09],b[3]);
  // wasteland lots: ragged dirt patch, green weed patches, a few tall weeds, junk
  const JC=[[.5,.2,.14],[.18,.3,.5],[.2,.42,.24],[.42,.34,.2],[.55,.55,.5]];
  for(const l of map.lots||[]){const n=16,Rr=a=>l.r*(.8+.5*(fbm(Math.cos(a)*2+l.x/9,Math.sin(a)*2+l.y/9,75,2)-.5)*1.6);
   for(let i=0;i<n;i++){const a0=i/n*TAU,a1=(i+1)/n*TAU,r0=Rr(a0),r1=Rr(a1),c0=sh([.34,.28,.19],.8+.4*gv(l.x+Math.cos(a0)*r0,l.y+Math.sin(a0)*r0,5,4)),c1=sh([.34,.28,.19],.8+.4*gv(l.x+Math.cos(a1)*r1,l.y+Math.sin(a1)*r1,5,4)),cm=sh([.4,.34,.23],.9+.2*gv(l.x,l.y,7,5));
    tri('land',[l.x,Y6,l.y],[l.x+Math.cos(a0)*r0,Y6,l.y+Math.sin(a0)*r0],[l.x+Math.cos(a1)*r1,Y6,l.y+Math.sin(a1)*r1],[cm,c0,c1,c1])}
   const nw=Math.floor(l.r*l.r/8);for(let k=0;k<nw;k++){const a=hash(l.seed,k,79)*TAU,d=Math.sqrt(hash(l.seed,k,80))*l.r*.85,x=l.x+Math.cos(a)*d,z=l.y+Math.sin(a)*d,rr=.5+1.2*hash(l.seed,k,81),g=.7+.5*hash(l.seed,k,82),gc=hash(l.seed,k,83)<.35?[.45*g,.4*g,.18*g]:[.2*g,.33*g,.1*g];disc('land',x,z,rr,Y6+.005,()=>gc,6)}
   const nt=Math.floor(l.r*l.r/22);for(let k=0;k<nt;k++){const a=hash(l.seed,k,84)*TAU,d=Math.sqrt(hash(l.seed,k,85))*l.r*.8,s=.4+.6*hash(l.seed,k,86);blob('solid',l.x+Math.cos(a)*d,s*.35,l.y+Math.sin(a)*d,.55*s,.5*s,.55*s,[.26+.16*hash(l.seed,k,87),.34+.1*hash(l.seed,k,88),.11],l.seed+k)}
   const nj=3+Math.floor(hash(l.seed,1,89)*6);for(let k=0;k<nj;k++){const a=hash(l.seed,k,90)*TAU,d=Math.sqrt(hash(l.seed,k,91))*l.r*.7,x=l.x+Math.cos(a)*d,z=l.y+Math.sin(a)*d,t=hash(l.seed,k,92),th=hash(l.seed,k,93)*3.14;
    if(t<.3)addBox('solid',x,z,0,.5+.5*hash(l.seed,k,94),.3+.3*hash(l.seed,k,95),.3+.3*hash(l.seed,k,96),th,[.5+.15*hash(l.seed,k,97),.38,.22]);
    else if(t<.55)prism('solid',x,z,0,.25,.36,8,[.07,.07,.08]);
    else if(t<.8)addBox('solid',x,z,0,.14,.55,.4,th,[.45,.33,.18]);
    else prism('solid',x,z,0,.9,.3,8,[.5,.22,.12])}
   if(l.sk){const c=JC[Math.floor(hash(l.seed,2,98)*JC.length)];addBox('solid',l.sk.x,l.sk.y,0,2.4,2.2,1.1,l.sk.th,c)}}
  // countryside: fields as stripes (plough / crop rows / pasture), farms
  const FC=[[[.16,.36,.09],[.2,.4,.1]],[[.62,.5,.2],[.7,.58,.26]],[[.36,.24,.14],[.42,.29,.17]],[[.3,.44,.15],[.34,.5,.18]],[[.45,.4,.22],[.5,.44,.26]]];
  for(const f of map.fields||[]){const cs=Math.cos(f.th),sn=Math.sin(f.th),W=(lx,ly)=>[f.x+lx*cs-ly*sn,Y6,f.y+lx*sn+ly*cs],st=f.k===3?9:f.k===4?7:3.2,ns=Math.max(2,Math.round(f.hy*2/st)),pal=FC[f.k];
   for(let i=0;i<ns;i++){const y0=-f.hy+i/ns*2*f.hy,y1=-f.hy+(i+1)/ns*2*f.hy,base=pal[i%2],cc=(lx,ly)=>sh(base,.88+.26*fbm((f.x+lx)/40,(f.y+ly)/40,77,2)+.08*(hash(f.seed,i,78)-.5));
    quad('land',W(-f.hx,y0),W(f.hx,y0),W(f.hx,y1),W(-f.hx,y1),[cc(-f.hx,y0),cc(f.hx,y0),cc(f.hx,y1),cc(-f.hx,y1)])}}
  for(const fm of map.farms||[]){const [hx0,hy0,hhx,hhy,hth]=fm.hs,[bx0,by0,bhx,bhy,bth]=fm.bn,sd=fm.seed;
   disc('land',fm.x,fm.y,30,Y6,()=>[.37,.31,.21],16);
   addBox('solid',hx0,hy0,0,3.2,hhx,hhy,hth,[.82,.78,.7]);gable(hx0,hy0,hhx,hhy,hth,3.2,2.4,[.45,.2,.16],[.82,.78,.7]);
   {const c=Math.cos(hth),s=Math.sin(hth);for(const lx of [-3.5,0,3.5]){addBox('solid',hx0+lx*c-(hhy+.03)*s,hy0+lx*s+(hhy+.03)*c,1.1,2.3,.55,.03,hth,[.16,.2,.26])}}
   addBox('solid',bx0,by0,0,5.2,bhx,bhy,bth,[.55,.16,.12]);gable(bx0,by0,bhx,bhy,bth,5.2,3.4,[.32,.3,.3],[.55,.16,.12]);
   prism('solid',fm.si[0],fm.si[1],0,11,2.6,10,[.7,.72,.72]);prism('solid',fm.si[0],fm.si[1],11,12.2,2.2,10,[.45,.47,.5],1.2);
   for(let k=0;k<5;k++){const a=hash(sd,k,99)*TAU,d=10+8*hash(sd,k,100);addBox('solid',fm.x+Math.cos(a)*d,fm.y+Math.sin(a)*d,0,1,.7,.6,hash(sd,k,101)*3,[.75,.62,.25])}}
 }

 // ---- C3.8 sidewalks along avenues / boulevards / streets: raised 15 cm, uneven width, cut where another road crosses -----------------------------
 for(const r of map.roads){if(r.type==='hwy'||r.type==='ramp'||r.type==='rab')continue;const tot=r.s[r.s.length-1],h=r.w/2;
  for(let d=0;d<tot-.5;d+=4){const d1=Math.min(tot,d+4);if(LF(r,d)>.1||LF(r,d1)>.1)continue;
   for(const side of [1,-1]){ // +1 = left of travel
    const a=at(r,d),b=at(r,d1),oa=h+wob(r,d,side>0?-1:1)+.02,ob=h+wob(r,d1,side>0?-1:1)+.02,sa=1.6+1.6*fbm(d/40+r.id,side*7,17,2),sb=1.6+1.6*fbm(d1/40+r.id,side*7,17,2);
    const P=(p,o)=>[p.x+p.nx*side*o,0,p.y+p.ny*side*o],ia=P(a,oa),ib=P(b,ob),oa2=P(a,oa+sa),ob2=P(b,ob+sb);
    const mx=(ia[0]+ob2[0])/2,mz=(ia[2]+ob2[2])/2;if(map.covers(mx,mz,r,true)||map.covers(ia[0],ia[2],r,true)||map.covers(ob[0],ob[2],r,true)||map.covers(oa2[0],oa2[2],r,true)||map.covers(ob2[0],ob2[2],r,true))continue;
    const c=shade([.52,.5,.46],.78+.35*fbm(mx/5,mz/5,18,2)),Z=.15,lift=p=>[p[0],Z,p[2]],low=p=>[p[0],.04,p[2]];
    quad('road',lift(ia),lift(oa2),lift(ob2),lift(ib),c);
    quad('road',low(ia),low(ib),lift(ib),lift(ia),shade(c,.78),[-a.nx*side,0,-a.ny*side])}}}


 // ---- C5 street furniture drawn from map.props (lamps, hydrants, bins, parked cars); street trees come through map.trees above --------------------
 {const off=(x,y,th,lx,ly)=>[x+lx*Math.cos(th)-ly*Math.sin(th),y+lx*Math.sin(th)+ly*Math.cos(th)];
  const lowQ=typeof Cfg!=='undefined'&&Cfg.gfx==='low';let pi=0;
  for(const p of map.props){const {x,y,th}=p;   // C8.4: Low never skips a prop any more (every car / bin / hydrant has a collision box) - it just draws fewer boxes per prop

   if(p.k==='lamp'){const dx=Math.cos(p.th),dy=Math.sin(p.th),pc=[.3,.32,.35],al=p.arm;
    prism('solid',x,y,0,p.h,.085,6,pc,.07);   // pole
    addBox('solid',x-dx*al/2,y-dy*al/2,p.h-.07,p.h+.05,al/2,.045,p.th,pc);                         // arm towards the road
    const hx=x-dx*al,hy=y-dy*al;addBox('solid',hx,hy,p.h-.22,p.h-.05,.5,.17,p.th,[.9,.88,.7],[.32,.33,.36])}
   else if(p.k==='hyd'){const c=p.col?[.9,.75,.15]:[.8,.12,.1];prism('solid',x,y,0,.62,.14,6,c);if(!lowQ){prism('solid',x,y,.62,.78,.1,6,c,.07);addBox('solid',x,y,.3,.4,.24,.07,p.th,c)}}
   else if(p.k==='bin'){addBox('solid',x,y,0,.95,.3,.3,p.th,[.16,.32,.22]);if(!lowQ)addBox('solid',x,y,.95,1.02,.33,.33,p.th,[.1,.2,.14])}
   else if(p.k==='car'){const c=p.col,van=p.kind===1,gl=[.09,.11,.14],cc=[(c[0]*.9),(c[1]*.9),(c[2]*.9)];
    if(!lowQ)addBox('solid',x,y,.06,.5,1.95,.78,th,[.05,.05,.06]);                                           // dark underbody / wheels (skipped on Low)
    addBox('solid',x,y,.3,.92,2.2,.9,th,c);                                                         // body
    const cb=off(x,y,th,van?-.35:-.25,0);addBox('solid',cb[0],cb[1],.92,van?1.75:1.46,van?1.75:1.1,van?.8:.78,th,c,gl)}}}   // cabin: body-coloured roof, dark glass sides
 // ---- C7.2 lamp glow (night): additive soft halo at every lamp head (Points, world-sized) + a flat light pool on the road under it (one InstancedMesh). Both fade with nightU (set in time(k)); hidden by day.
 const nightU={value:0},tlList=[],lampGlow=[],sigRec={tl:[],bb:[]},sigObjs=[];   // sigRec: glow points collected while the traffic lights / billboards are built (C7.3)
 {const lamps=map.props.filter(p=>p.k==='lamp'),N=lamps.length;
  if(N){const gt=canvasTex(64,(x,sz)=>{const g=x.createRadialGradient(sz/2,sz/2,0,sz/2,sz/2,sz/2);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.55)');g.addColorStop(.6,'rgba(255,255,255,.14)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,sz,sz)});gt.wrapS=gt.wrapT=THREE.ClampToEdgeWrapping;
   const pos=new Float32Array(N*3);lamps.forEach((p,i)=>{pos[i*3]=p.x-Math.cos(p.th)*p.arm;pos[i*3+1]=p.h-.18;pos[i*3+2]=p.y-Math.sin(p.th)*p.arm});
   const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pos,3));
   const pm=new THREE.PointsMaterial({map:gt,color:0xffd49a,size:5.5,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0});
   const pts=new THREE.Points(pg,pm);pts.frustumCulled=false;pts.renderOrder=5;pts.visible=false;group.add(pts);
   const pool=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:gt,color:0xffc57a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8}),N),m4=new THREE.Matrix4();
   lamps.forEach((p,i)=>{const r=(p.arm>2?15:12)*((map.hgt&&map.hgt(pos[i*3],pos[i*3+2],99)>.5)?0:1);m4.makeScale(r,1,r);m4.setPosition(pos[i*3],.1,pos[i*3+2]);pool.setMatrixAt(i,m4)});pool.frustumCulled=false;pool.renderOrder=4;pool.visible=false;group.add(pool);
   lampGlow.push(pts,pool)}}
 // ---- C5b (session 12): traffic lights, stop signs, road-works, billboards, power poles + wires, litter ---------------------------------------------
 {const lowQ=typeof Cfg!=='undefined'&&Cfg.gfx==='low',pc=[.3,.32,.35],ORG=[1,.42,.05],WHT=[.93,.93,.9];
  // flat polygon in a vertical plane: centre c=[x,y,z], u = horizontal unit [ux,uz], radius R, n sides, normal nrm (drawn on both faces)
  const vfan=(c,u,R,n,col,nrm,ph,bk='solid')=>{const P=i=>{const a=ph+i/n*TAU;return[c[0]+u[0]*Math.cos(a)*R,c[1]+Math.sin(a)*R,c[2]+u[1]*Math.cos(a)*R]};for(let i=0;i<n;i++){tri(bk,c,P(i),P(i+1),col,nrm);tri(bk,c,P(i),P(i+1),shade(col,.6),[-nrm[0],-nrm[1],-nrm[2]])}};
  // C8.7 junction phase link: tl props within 30 m share a junction; arms roughly parallel to the first arm (|cos| > .7) get phase 0, the cross arms phase 15 (= red while the others are green/amber), plus a per-junction shift so neighbouring junctions are not in sync
  const tlCl=[],tlOff=p=>{let c=tlCl.find(o=>Math.hypot(o.x-p.x,o.y-p.y)<48);if(!c){c={x:p.x,y:p.y,th:p.th,i:tlCl.length};tlCl.push(c)}return((Math.abs(Math.cos(p.th-c.th))>.7?0:15)+(c.i*11)%30)%30};
  const head=(x,y,y0,th,st)=>{const ux=Math.cos(th),uy=Math.sin(th);addBox('solid',x,y,y0,y0+.8,.13,.18,th,[.09,.09,.1]);
   const cols=[[1,.08,.06],[1,.72,.05],[.1,1,.35]],dim=[[.2,.03,.03],[.22,.15,.02],[.03,.16,.07]];
   for(let i=0;i<3;i++){sigRec.tl.push([x+ux*.22,y0+.67-i*.23,y+uy*.22,cols[i],i,st]);addBox('solid',x+ux*.14,y+uy*.14,y0+.6-i*.23,y0+.74-i*.23,.02,.1,th,dim[i]);   // C8.6 lamps cycle at runtime (see tlTick)
    
    addBox('solid',x+ux*.15,y+uy*.15,y0+.74-i*.23,y0+.77-i*.23,.07,.13,th,[.06,.06,.07])}};   // dark visor over each lamp
  for(const p of map.props){const {x,y}=p;
   if(p.k==='tl'){const ux=Math.cos(p.th),uy=Math.sin(p.th),lx=-uy,ly=ux;prism('solid',x,y,0,5.5,.09,6,pc,.075);
    const ax=x-lx*p.arm/2,ay=y-ly*p.arm/2;addBox('solid',ax,ay,5.25,5.4,p.arm/2,.06,Math.atan2(-ly,-lx),pc);
    const off=tlOff(p);tlList.push({x:p.x,y:p.y,th:p.th,ux:Math.cos(p.th),uy:Math.sin(p.th),off});head(x-lx*p.arm,y-ly*p.arm,4.4,p.th,off);head(x,y,2.5,p.th,off);
    addBox('solid',x,y,1.5,2.05,.02,.1,p.th,[.12,.12,.13]);addBox('solid',x+ux*.05,y+uy*.05,1.55,1.95,.01,.07,p.th,[.8,.8,.82])}   // pedestrian button box
   else if(p.k==='stop'){const ux=Math.cos(p.th),uy=Math.sin(p.th),lx=-uy,ly=ux;prism('solid',x,y,0,2.4,.04,5,[.5,.5,.52],.04);
    const c=[x+ux*.06,2.1,y+uy*.06];vfan(c,[lx,ly],.34,8,[.78,.07,.08],[ux,0,uy],Math.PI/8);vfan([c[0]+ux*.01,c[1],c[2]+uy*.01],[lx,ly],.28,8,[.95,.95,.95],[ux,0,uy],Math.PI/8);vfan([c[0]+ux*.02,c[1],c[2]+uy*.02],[lx,ly],.24,8,[.78,.07,.08],[ux,0,uy],Math.PI/8)}
   else if(p.k==='cone'){const j=hash(Math.round(x*10),Math.round(y*10),71);prism('solid',x,y,0,.52,.17,8,ORG,.035);prism('solid',x,y,.2,.3,.118,8,WHT,.105);addBox('solid',x,y,0,.04,.19,.19,j*3,[.1,.1,.1])}
   else if(p.k==='barrel'){prism('solid',x,y,0,.92,.29,10,ORG);prism('solid',x,y,.3,.46,.295,10,WHT);prism('solid',x,y,.58,.72,.295,10,WHT)}
   else if(p.k==='rwb'){const c=Math.cos(p.th),s=Math.sin(p.th);for(let i=0;i<3;i++){const o=(i-1)*.8;addBox('solid',x+c*o,y+s*o,.55,.85,.4,.035,p.th,i===1?WHT:ORG)}
    for(const o of [-1.1,1.1])addBox('solid',x+c*o,y+s*o,0,.55,.04,.14,p.th,[.35,.35,.37])}
   else if(p.k==='hole'){const ux=Math.cos(p.th),uy=Math.sin(p.th);rect(x,y,ux,uy,p.len,2.2,Y[p.yt]+.034,[.08,.06,.05]);rect(x,y,ux,uy,p.len+.6,2.7,Y[p.yt]+.03,[.2,.18,.16]);
    for(let i=0;i<3;i++){const o=(i-1)*p.len*.28;blob('solid',x+ux*o+.2,.1,y+uy*o,.9+.5*hash(i,Math.round(x),72),.35,.8,[.32,.24,.16],i+Math.round(y))}}
   else if(p.k==='rwsign'){const ux=Math.cos(p.th),uy=Math.sin(p.th),lx=-uy,ly=ux;prism('solid',x,y,0,2.1,.035,5,[.5,.5,.52],.035);
    const dia=(R,col,off)=>{const c=[x+ux*off,2.55,y+uy*off],P=(a,b)=>[c[0]+lx*a,c[1]+b,c[2]+ly*a];for(const sg of [1,-1])quad('solid',P(-R,0),P(0,-R),P(R,0),P(0,R),sg>0?col:shade(col,.5),[ux*sg,0,uy*sg])};dia(.62,[.1,.1,.1],.04);dia(.58,ORG,.05);dia(.2,[.1,.1,.1],.06)}
   else if(p.k==='bb'){const f=[Math.cos(p.th),Math.sin(p.th)],t=[-f[1],f[0]],th=Math.atan2(t[1],t[0]),{w,h,z0}=p,sd=hash(p.seed,1,73),pal=[[.8,.1,.1],[.1,.3,.7],[.95,.78,.1],[.1,.55,.3],[.9,.9,.88],[.12,.12,.15],[.9,.4,.1]],bg=pal[Math.floor(sd*7)],fg=pal[Math.floor(hash(p.seed,2,73)*7)],bgl=bg[0]+bg[1]+bg[2],ink=bgl>1.6?[.1,.1,.12]:[.95,.95,.95];
    for(const o of [-.3,.3]){const px=x+t[0]*w*o,py=y+t[1]*w*o;prism('solid',px,py,0,z0+.4,.22,8,[.5,.5,.52],.2)}
    addBox('solid',x,y,z0,z0+h,w/2+.15,.16,th,[.32,.33,.35]);addBox('solid',x-f[0]*.4,y-f[1]*.4,z0-.5,z0-.3,w/2-.5,.45,th,[.3,.3,.32]);
    const P=(u,v,off)=>[x+f[0]*(.17+off)+t[0]*u,z0+v,y+f[1]*(.17+off)+t[1]*u],face=[f[0],0,f[1]],ru=w/2,rv=h/2,V=h;sigRec.bb.push([x+f[0]*.9,z0+h/2,y+f[1]*.9,bg,w]);
    quad('bbp',P(-ru,.1,0),P(ru,.1,0),P(ru,V-.1,0),P(-ru,V-.1,0),bg,face);
    const lx0=-ru+.5+hash(p.seed,3,74)*w*.15;quad('bbp',P(lx0,.35,.02),P(lx0+h*.7,.35,.02),P(lx0+h*.7,V-.35,.02),P(lx0,V-.35,.02),fg,face);   // logo block
    vfan([x+f[0]*.2+t[0]*(lx0+h*.35),z0+V/2,y+f[1]*.2+t[1]*(lx0+h*.35)],t,h*.22,10,ink,face,0,'bbp');
    const bx0=lx0+h*.7+.6;for(let i=0;i<3;i++){const ln=(ru-bx0-.6)*(.45+.55*hash(p.seed,4+i,74)),yy=V-.7-i*(V-1.4)/3;quad('solid',P(bx0,yy-.32,.02),P(bx0+ln,yy-.32,.02),P(bx0+ln,yy+.2,.02),P(bx0,yy+.2,.02),i===0?ink:shade(ink,.85),face)}
    for(const sg of [-1,1])addBox('solid',x+t[0]*sg*(w/2-1)+f[0]*.45,y+t[1]*sg*(w/2-1)+f[1]*.45,z0+h,z0+h+.12,.5,.1,th+Math.PI/2,[.25,.25,.27])}   // floodlight bars
   else if(p.k==='pole'){const c=Math.cos(p.th),s=Math.sin(p.th),nx=-s,ny=c,wood=[.32,.24,.16],j=hash(p.seed,1,75);
    prism('solid',x,y,0,p.h,.14,7,wood,.1);addBox('solid',x,y,p.h-.55,p.h-.45,1.1,.05,p.th+Math.PI/2+(j-.5)*.08,wood.map(v=>v*.9));addBox('solid',x,y,p.h-1.35,p.h-1.3,.7,.04,p.th+Math.PI/2,wood.map(v=>v*.9));
    for(const lat of [-.9,0,.9])addBox('solid',x+nx*lat,y+ny*lat,p.h-.45,p.h-.3,.04,.04,0,[.45,.55,.5]);
    if(hash(p.seed,2,75)<.28){addBox('solid',x+c*.28,y+s*.28,p.h-2.6,p.h-1.8,.2,.3,p.th,[.4,.42,.4])}   // transformer can
    if(p.prev){const a=[p.prev[0],p.prev[1],p.prev[2]],pn=[-Math.sin(p.prev[3]),Math.cos(p.prev[3])];
     for(const lat of [-.9,0,.9]){const A=[a[0]+pn[0]*lat,a[2]-.4,a[1]+pn[1]*lat],B=[x+nx*lat,p.h-.4,y+ny*lat],sag=.55+.3*hash(p.seed,3,75),n=4;let q0=A;
      for(let i=1;i<=n;i++){const t=i/n,q1=[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t-sag*4*t*(1-t),A[2]+(B[2]-A[2])*t],dx=q1[0]-q0[0],dz=q1[2]-q0[2],l=Math.hypot(dx,dz)||1,px=-dz/l*.025,pz=dx/l*.025,wc=[.07,.07,.08];
       for(const sg of [1,-1]){quad('solid',[q0[0]+px,q0[1],q0[2]+pz],[q1[0]+px,q1[1],q1[2]+pz],[q1[0]-px,q1[1],q1[2]-pz],[q0[0]-px,q0[1],q0[2]-pz],wc,[0,sg,0]);
        quad('solid',[q0[0],q0[1]+.025,q0[2]],[q1[0],q1[1]+.025,q1[2]],[q1[0],q1[1]-.025,q1[2]],[q0[0],q0[1]-.025,q0[2]],wc,[-dz/l*sg,0,dx/l*sg])}q0=q1}}}}}
  // litter: papers, bags, cans, leaf drifts and puddles on the gutter / kerb (tiny flat decals, never in a regular pattern)
  const lq=lowQ?.5:1,CAN=[[.7,.7,.72],[.75,.15,.12],[.2,.4,.7],[.2,.5,.25]];
  for(const r of map.roads){if(r.type==='hwy'||r.type==='rab'||r.type==='ramp')continue;const tot=r.s[r.s.length-1],h=r.w/2;
   for(let d=rnd()*8;d<tot;d+=(5+rnd()*13)/lq){if(LF(r,d)>.02)continue;const p=at(r,d),side=rnd()<.5?1:-1,walk=rnd()<.55,o=side*(walk?h+.3+rnd()*1.2:h-.2-rnd()*1.3),x=p.x+p.nx*o,z=p.y+p.ny*o;if(map.covers(x,z,r,true))continue;
    const y=walk?.165:Y[r.type]+.036,a=rnd()*TAU,ux=Math.cos(a),uy=Math.sin(a),t=rnd(),lf=fbm(x/26,z/26,76,2);
    if(lf>.55&&t<.6){for(let i=0,n=3+Math.floor(rnd()*4);i<n;i++){const ox=(rnd()-.5)*1.6,oz=(rnd()-.5)*1.6,aa=rnd()*TAU,cl=rnd()<.5?[.4,.27,.1]:rnd()<.5?[.55,.3,.08]:[.3,.34,.1];rect(x+ox,z+oz,Math.cos(aa),Math.sin(aa),.1,.06,y+.002*i,cl.map(v=>v*(.8+.4*rnd())))}}
    else if(t<.4){const c=.78+.2*rnd();rect(x,z,ux,uy,.16+rnd()*.14,.1+rnd()*.1,y,[c,c,c*.95])}
    else if(t<.52){const c=[[.08,.08,.1],[.7,.72,.78],[.2,.3,.5]][Math.floor(rnd()*3)];disc('road',x,z,.12+rnd()*.1,y,()=>c,6);rect(x+ux*.05,z+uy*.05,uy,-ux,.14,.09,y+.003,c.map(v=>v*1.25))}
    else if(t<.64){const c=CAN[Math.floor(rnd()*4)];rect(x,z,ux,uy,.12,.06,y+.002,c)}
    else if(t<.74&&!walk&&fbm(x/18,z/18,77,2)>.5){disc('road',x,z,.5+rnd()*1.1,Y[r.type]+.038,()=>[.13,.16,.19],10)}}}   // puddle
 }
 // ---- C7.3 traffic light + billboard glow: additive soft Points with per-vertex colour (traffic lights: the lit lamp, 1.7 m halo; billboards: a big faint wash in the panel colour). Opacity set in time(k).
 {const mk=(arr,size,key)=>{if(!arr.length)return;const n=arr.length,pos=new Float32Array(n*3),col=new Float32Array(n*3);
   arr.forEach((a,i)=>{pos.set([a[0],a[1],a[2]],i*3);col.set(key==='tl'?a[3]:a[3].map(v=>v*.9+.1),i*3)});
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));
   const gt=canvasTex(64,(x,sz)=>{const r=x.createRadialGradient(sz/2,sz/2,0,sz/2,sz/2,sz/2);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.3,'rgba(255,255,255,.5)');r.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=r;x.fillRect(0,0,sz,sz)});gt.wrapS=gt.wrapT=THREE.ClampToEdgeWrapping;
   const m=new THREE.PointsMaterial({map:gt,vertexColors:true,size,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0}),p=new THREE.Points(g,m);p.frustumCulled=false;p.renderOrder=6;p.userData.key=key;group.add(p);sigObjs.push(p)};
  mk(sigRec.tl,1.7,'tl');mk(sigRec.bb,10,'bb')}
 // ---- C8.6 traffic lights cycle: 30 s cycle (green 12 s, amber 3 s, red 15 s), per-light offset from the static start state (red 15 / green 0 / amber 12).
 // The glow Points ('tl', additive) get colour = lit lamp colour or black; a small 'tlc' Points core shows every lamp (lit = full colour, unlit = dark). Colour buffers are rewritten only when a light changes state.
 const tlG=sigObjs.find(o=>o.userData.key==='tl'),tlMeta=sigRec.tl;let tlClock=0,tlAcc=9,tlState=null,tlCore=null;
 if(tlG){const n=tlMeta.length,pos=tlG.geometry.getAttribute('position'),col=new Float32Array(n*3);const g=new THREE.BufferGeometry();g.setAttribute('position',pos);g.setAttribute('color',new THREE.BufferAttribute(col,3));
  const m=new THREE.PointsMaterial({map:tlG.material.map,vertexColors:true,size:.42,sizeAttenuation:true,transparent:true,depthWrite:false});tlCore=new THREE.Points(g,m);tlCore.frustumCulled=false;tlCore.renderOrder=5;tlCore.userData.key='tlc';group.add(tlCore);sigObjs.push(tlCore);tlState=new Int8Array(n).fill(-1)}
 const tlTick=dt=>{if(!tlG)return;tlClock+=dt;tlAcc+=dt;if(tlAcc<.25)return;tlAcc=0;const gc=tlG.geometry.getAttribute('color'),cc=tlCore.geometry.getAttribute('color'),dimC=[[.2,.03,.03],[.22,.15,.02],[.03,.16,.07]];let ch=false;
  for(let j=0;j<tlMeta.length;j++){const a=tlMeta[j],t=(tlClock+a[5])%30,s=t<12?2:t<15?1:0;   // lit lamp index: 2 green, 1 amber, 0 red
   if(tlState[j]===s)continue;tlState[j]=s;ch=true;const on=a[4]===s,c0=a[3];gc.setXYZ(j,on?c0[0]:0,on?c0[1]:0,on?c0[2]:0);const d=dimC[a[4]];cc.setXYZ(j,on?c0[0]:d[0],on?c0[1]:d[1],on?c0[2]:d[2])}
  if(ch){gc.needsUpdate=true;cc.needsUpdate=true}};
 // ---- C4 buildings: facade-textured walls (kind A glass / B apartment / C warehouse / D house), roofs with clutter, stepped + antennae on towers, pitched house roofs, hedges ---
 function building(b){const {x,y,hx,hy,th,h,k,fl,bw,col,seed}=b,nm='b'+k,c=Math.cos(th),s=Math.sin(th),W=(lx,ly,yy)=>[x+lx*c-ly*s,yy,y+lx*s+ly*c],q=[[hx,hy],[-hx,hy],[-hx,-hy],[hx,-hy]];
  const wall=(w,hh,hx_,hy_,y0,fl_)=>{const qq=[[hx_,hy_],[-hx_,hy_],[-hx_,-hy_],[hx_,-hy_]];for(let i=0;i<4;i++){const p=qq[i],r=qq[(i+1)%4],len=Math.hypot(r[0]-p[0],r[1]-p[1]),nb=Math.max(1,Math.round(len/bw)),mx=(p[0]+r[0])/2,my=(p[1]+r[1])/2,l=Math.hypot(mx,my),nx=(mx*c-my*s)/l,nz=(mx*s+my*c)/l,sh=.92+.16*hash(seed,i,50);
    quad(nm,W(p[0],p[1],y0),W(r[0],r[1],y0),W(r[0],r[1],y0+hh),W(p[0],p[1],y0+hh),[w[0]*sh,w[1]*sh,w[2]*sh],[nx,0,nz],[[0,0],[nb,0],[nb,fl_],[0,fl_]])}};
  wall(col,h,hx,hy,0,fl);let top=h,thx=hx,thy=hy;
  const roofC=[.3+.1*hash(seed,1,51),.29+.1*hash(seed,1,51),.28+.08*hash(seed,1,51)];
  if(k==='D'){ // pitched roof, hedge / fence, driveway
   const rc=[[.5,.22,.16],[.3,.3,.32],[.42,.28,.2],[.22,.24,.28],[.5,.4,.3]][Math.floor(hash(seed,2,52)*5)].map(v=>v*(.85+.3*hash(seed,3,52)));
   if(hash(seed,4,53)<.82)gable(x,y,hx,hy,th+(hx<hy?Math.PI/2:0),h,Math.min(hx,hy)*.55,rc,col.map(v=>v*.95));else addBox('solid',x,y,h,h+.3,hx+.2,hy+.2,th,roofC);
   const fx=b.fx,fy=b.fy,tx=-fy,ty=fx,fd=b.hy+b.sb+1.6;
   if(hash(seed,5,54)<.55){const g=[.1+.05*hash(seed,6,54),.19+.08*hash(seed,7,54),.07],half=(hx+2.5);for(const sd of [-1,1]){const l=half*.5,mx=x+fx*fd+tx*sd*(half*.5+1.4),my=y+fy*fd+ty*sd*(half*.5+1.4);addBox('solid',mx,my,0,.8+.3*hash(seed,sd,55),l,.35,Math.atan2(ty,tx),g)}}
   else if(hash(seed,8,56)<.4){const l=hx+2,mx=x+fx*(b.hy+b.sb+2.2),my=y+fy*(b.hy+b.sb+2.2);addBox('solid',mx,my,0,.95,l,.04,Math.atan2(ty,tx),[.78,.76,.7])}
   if(hash(seed,9,57)<.6){const dx=(hash(seed,10,57)-.5)*hx,x0=x+fx*b.hy+tx*dx,y0=y+fy*b.hy+ty*dx,L=b.sb+3.2;rect(x0+fx*L/2,y0+fy*L/2,fx,fy,L,3,.05,[.5,.49,.46])}
   return}
  // flat roofs
  if((k==='A'||k==='B')&&h>45&&hash(seed,11,58)<.8){ // stepped tower top
   const f2=.55+.2*hash(seed,12,58),fl2=Math.max(2,Math.round((4+hash(seed,13,58)*9))),h2=fl2*(k==='A'?3.7:3.2);addBox('solid',x,y,h,h+.4,hx+.15,hy+.15,th,[.55,.55,.52]);
   const nb=building2(b,h+.4,hx*f2,hy*f2,h2,fl2);top=h+.4+h2;thx=hx*f2;thy=hy*f2;
   if(h>110&&hash(seed,14,58)<.7){const w3=.45;building2(b,top+.4,thx*w3/f2*.0+thx*.55,thy*.55,12,3);top+=12.4}
   if(hash(seed,15,59)<.75){const al=10+hash(seed,16,59)*30;addBox('solid',x,y,top,top+al,.14,.14,0,[.3,.3,.32]);addBox('solid',x,y,top+al,top+al+.5,.2,.2,0,[.9,.1,.1])}}
  else{addBox('solid',x,y,h,h+(k==='C'?.25:.4),hx+.12,hy+.12,th,k==='C'?roofC:[.54,.54,.5])}
  // roof clutter (air-con units, lift head, water tank)
  const nu=k==='C'?1+Math.floor(hash(seed,17,60)*3):Math.floor(hash(seed,17,60)*4);
  for(let i=0;i<nu;i++){const lx=(hash(seed,i,61)*2-1)*(thx-1.6),ly=(hash(seed,i,62)*2-1)*(thy-1.6),rw=.5+hash(seed,i,63)*.9,rh=.5+hash(seed,i,64)*.9,ty0=top+(top===h?.4:0)+((k==='A'&&top!==h)?0:0);if(thx<2.5||thy<2.5)break;
   addBox('solid',x+lx*c-ly*s,y+lx*s+ly*c,ty0,ty0+rh,rw,rw*(.6+.6*hash(seed,i,65)),th+hash(seed,i,66)*.5,[.55+.1*hash(seed,i,67),.56,.58])}
  if(h>10&&hash(seed,18,68)<.35&&thx>5&&thy>5)addBox('solid',x+c*thx*.3,y+s*thx*.3,top+.4,top+3,2,2,th,[.5,.5,.52]);
  if((k==='B'||k==='A')&&hash(seed,19,69)<.22&&thx>6&&thy>6){const lx=-thx*.5,ly=thy*.4;prism('solid',x+lx*c-ly*s,y+lx*s+ly*c,top+.4,top+3.4,1.3,8,[.42,.28,.2]);}}
 // an extra textured block (tower step): same facade kind, own wall colour
 function building2(b,y0,hx,hy,hh,fl){const {x,y,th,k,col,seed,bw}=b,nm='b'+k,c=Math.cos(th),s=Math.sin(th),W=(lx,ly,yy)=>[x+lx*c-ly*s,yy,y+lx*s+ly*c],qq=[[hx,hy],[-hx,hy],[-hx,-hy],[hx,-hy]];
  for(let i=0;i<4;i++){const p=qq[i],r=qq[(i+1)%4],len=Math.hypot(r[0]-p[0],r[1]-p[1]),nb=Math.max(1,Math.round(len/bw)),mx=(p[0]+r[0])/2,my=(p[1]+r[1])/2,l=Math.hypot(mx,my),nx=(mx*c-my*s)/l,nz=(mx*s+my*c)/l;
   quad(nm,W(p[0],p[1],y0),W(r[0],r[1],y0),W(r[0],r[1],y0+hh),W(p[0],p[1],y0+hh),col.map(v=>v*.92),[nx,0,nz],[[0,0],[nb,0],[nb,fl],[0,fl]])}
  addBox('solid',x,y,y0+hh,y0+hh+.35,hx+.1,hy+.1,th,[.5,.5,.48]);return hh}
 for(const b of map.buildings)building(b);
 // ---- C4.8 industrial props: tanks, chimneys, container stacks
 for(const p of map.bprops){if(p.k==='tank'){prism('solid',p.x,p.y,0,p.h,p.r,16,[.72,.72,.7]);prism('solid',p.x,p.y,p.h,p.h+1.4,p.r*.95,16,[.6,.6,.6],p.r*.4)}
  else if(p.k==='chim'){const n=Math.ceil(p.h/6);for(let i=0;i<n;i++){const t=i/n;prism('solid',p.x,p.y,i*6,Math.min(p.h,(i+1)*6),p.r*(1-.35*t),10,i%2?[.8,.8,.78]:[.7,.18,.12],p.r*(1-.35*(i+1)/n))}}
  else if(p.k==='cont'){for(let i=0;i<p.n;i++)addBox('solid',p.x,p.y,i*2.62,i*2.62+2.6,p.hx,p.hy,p.th,p.col.map(v=>v*(.85+.3*hash(p.seed,i,70))))}}

 // ---- C10.6 bridges (session 14): the road ribbon above already follows `map.liftAt`; here: parapets, solid fill / retaining walls on the ramps, slab underside, abutments, piers + cross beams on the high part.
 // Deck = ribbon top (asphalt) + 1.2 m slab below it. Where the deck is low (before b.fillA / after b.fillB) the sides are solid walls down to the ground; between them the slab stands on piers.
 for(const b of map.bridges||[]){const r=b.road,hw=b.w/2,TH=1.2,PH=.9,PT=.5,yb=Y[r.type];
  const cc=(x,z,k)=>shade([.6,.59,.56],k*(.82+.3*fbm(x/6,z/6,41,2)));
  const PP=(p,sd,o,y)=>[p.x+p.nx*sd*o,y,p.y+p.ny*sd*o];
  let prevFill=null;
  for(let d=b.d0;d<b.d1-.01;d+=5){const d2=Math.min(b.d1,d+5),pa=at(r,d),pb=at(r,d2),ta=yb+LF(r,d),tb=yb+LF(r,d2);if(ta<.12&&tb<.12){prevFill=null;continue}
   const mid=(d+d2)/2,fill=mid<b.fillA||mid>b.fillB,la=fill?-.05:ta-TH,lb=fill?-.05:tb-TH,k=.95+.1*hash(Math.round(d),b.id,42),tx=pa.ny,ty=-pa.nx,O=hw+PT;
   for(const sd of [1,-1]){const n=[pa.nx*sd,0,pa.ny*sd],ni=[-pa.nx*sd,0,-pa.ny*sd];
    quad('solid',PP(pa,sd,O,la),PP(pb,sd,O,lb),PP(pb,sd,O,tb+PH),PP(pa,sd,O,ta+PH),cc(pa.x,pa.y,.78*k),n);       // outer face (wall or slab edge + parapet)
    quad('solid',PP(pa,sd,hw,ta+PH),PP(pb,sd,hw,tb+PH),PP(pb,sd,O,tb+PH),PP(pa,sd,O,ta+PH),cc(pa.x,pa.y,1.05*k),UP);  // parapet top
    quad('solid',PP(pa,sd,hw,ta),PP(pb,sd,hw,tb),PP(pb,sd,hw,tb+PH),PP(pa,sd,hw,ta+PH),cc(pa.x,pa.y,.9*k),ni)}       // parapet inner face
   if(!fill)quad('solid',PP(pa,1,O,ta-TH),PP(pa,-1,O,ta-TH),PP(pb,-1,O,tb-TH),PP(pb,1,O,tb-TH),cc(pa.x,pa.y,.55*k),[0,-1,0]); // slab underside
   if(prevFill===true&&!fill)quad('solid',PP(pa,1,O,-.05),PP(pa,-1,O,-.05),PP(pa,-1,O,ta-TH),PP(pa,1,O,ta-TH),cc(pa.x,pa.y,.7),[tx,0,ty]);     // abutment face (fill ends, elevated part starts)
   if(prevFill===false&&fill)quad('solid',PP(pa,1,O,-.05),PP(pa,-1,O,-.05),PP(pa,-1,O,ta-TH),PP(pa,1,O,ta-TH),cc(pa.x,pa.y,.7),[-tx,0,-ty]);
   prevFill=fill}
  for(const pr of b.piers){const p=at(r,pr.d),ty=yb+pr.h-TH,c=Math.cos(pr.th),sn=Math.sin(pr.th);
   for(const sd of [1,-1])addBox('solid',p.x+p.nx*sd*(hw-1.8),p.y+p.ny*sd*(hw-1.8),0,ty,.75,.75,pr.th,cc(p.x,p.y,.8+.1*sd));
   addBox('solid',p.x,p.y,ty-.9,ty,1.05,hw+PT-.2,pr.th,cc(p.x,p.y,.72))}   // cross beam under the slab
 }

 // ---- C10.7b footbridges (visual): deck + parapets over the road, stair towers at both ends
 for(const f of map.foot||[]){const c=Math.cos(f.h),sn=Math.sin(f.h),k=.94+.12*hash(Math.round(f.x),Math.round(f.y),43),CC=[.58*k,.57*k,.54*k],DK=[.45*k,.44*k,.42*k];
  addBox('solid',f.x,f.y,5.0,5.45,f.hx,1.25,f.th,DK);
  for(const sd of [1,-1]){addBox('solid',f.x+c*sd*1.15,f.y+sn*sd*1.15,5.45,6.4,f.hx-.1,.05,f.th,CC);addBox('solid',f.x+c*sd*1.15,f.y+sn*sd*1.15,6.35,6.45,f.hx-.1,.1,f.th,DK)}
  for(const t of f.tw){addBox('solid',t[0],t[1],0,6.0,1.3,1.3,f.h,CC);addBox('solid',t[0],t[1],6.0,6.25,1.5,1.5,f.h,DK)}}

 // ---- build the merged meshes ---------------------------------------------------------------------------------
 const roadMat=M(0xffffff,{map:asphaltTex,vertexColors:true,roughness:.92,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
 const solidMat=M(0xffffff,{vertexColors:true,roughness:.85,metalness:.05,flatShading:false});
 const bm=t=>M(0xffffff,{map:t,vertexColors:true,roughness:.75,metalness:.08}),bMats=[];
 const landMat=M(0xffffff,{map:groundTex,vertexColors:true,roughness:1,metalness:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),waterMat=M(0xffffff,{vertexColors:true,roughness:.12,metalness:.35,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});
 const bbpMat=M(0xffffff,{vertexColors:true,roughness:.6,metalness:0}),mats={road:roadMat,bbp:bbpMat,solid:solidMat,land:landMat,water:waterMat,bA:bm(facade.A),bB:bm(facade.B),bC:bm(facade.C),bD:bm(facade.D)},meshes=[];for(const k of ['bA','bB','bC','bD']){mats[k].roughness=k==='bA'?.35:.8;bMats.push(mats[k])}
 // C7.1 lit windows: per-window random warm light from the facade cell (floor(vUv) = one bay x one floor), only the glass rect of each facade tile, faded in by night (shared uniform nightU)
 {const W={bA:[.06,.9,.125,.89,.5],bB:[.30,.70,.30,.80,.48],bC:[.08,.92,.77,.875,.25],bD:[.336,.664,.367,.742,.40]}; // [u0,u1,v0,v1, fraction lit]
  for(const k in W){const r=W[k],m=mats[k];m.onBeforeCompile=sh=>{sh.uniforms.uNight=nightU;
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uNight;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{vec2 cell=floor(vUv),f=fract(vUv);float h=hh(cell+'+(k.charCodeAt(1)%7)+'.0);float inWin=step('+r[0].toFixed(3)+',f.x)*step(f.x,'+r[1].toFixed(3)+')*step('+r[2].toFixed(3)+',f.y)*step(f.y,'+r[3].toFixed(3)+');float on=step(h,'+r[4].toFixed(2)+')*inWin;float t=hh(cell*1.7+3.1);vec3 c=mix(vec3(1.0,.78,.42),vec3(.85,.92,1.0),step(.8,t));totalEmissiveRadiance+=c*on*(.55+.45*hh(cell+9.0))*uNight*.9;}')};
   m.customProgramCacheKey=()=>'cityLit'+k}}
 for(const b of buckets.values()){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(b.col,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.nor,3));g.setIndex(b.idx);g.computeBoundingSphere();
  const m=new THREE.Mesh(g,mats[b.name]);m.receiveShadow=true;m.castShadow=b.name==='solid';m.name='city-'+b.name;group.add(m);meshes.push(m)}
 buckets.clear();
 for(const m of meshes)cullList.push(m);
 // perf (s18e): a chunk / ground tile that lies completely beyond the fog far distance is 100 % fog colour anyway -> do not draw it (it was 20-40 % of all triangles, most at night when the fog is short). Sky dome, hills and the skyline silhouette are NOT touched.
 let cullOn=true,cLx=1e9,cLz=1e9,cLf=0;const fogCull=cp=>{if(!cullOn){for(const m of cullList)m.visible=true;cLf=0;return}const f=api.scene.fog?api.scene.fog.far+14:1e9;if(Math.abs(cp.x-cLx)<1.5&&Math.abs(cp.z-cLz)<1.5&&f===cLf)return;cLx=cp.x;cLz=cp.z;cLf=f;   // perf (s19b): skip while the camera has moved < 1.5 m and the fog is unchanged
 for(const m of cullList){const b=m.geometry.boundingSphere,dx=b.center.x-cp.x,dz=b.center.z-cp.z,r=f+b.radius;m.visible=dx*dx+dz*dz<r*r}}
 const info={chunks:meshes.length,tris:meshes.reduce((a,m)=>a+m.geometry.index.count/3,0),ms:Math.round(performance.now()-T0)};
 // ---- C6.5 distant downtown skyline: the REAL downtown towers (map.buildings zone 'down', tallest ~170) merged into one unlit silhouette mesh. update() puts it on a ring at R m around the camera in the direction of the
 // city centre and scales it by R/D (D = distance to the centre) so it has the correct angular size; hidden when the real towers are close (D < 700). Night: a few warm window dots (Points, fade with nightU).
 const sky=(()=>{const T=map.buildings.filter(b=>b.z==='down'&&b.h>=38).sort((a,b)=>b.h-a.h).slice(0,170);if(T.length<5)return null;
  let cx=0,cy=0;for(const b of T){cx+=b.x;cy+=b.y}cx/=T.length;cy/=T.length;
  const P=[],I=[],W=[];let rs=7;const rnd=()=>{rs=(rs*16807)%2147483647;return rs/2147483647};
  for(const b of T){const c0=Math.cos(b.th),s0=Math.sin(b.th),n=P.length/3;
   for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const lx=sx*b.hx,ly=sy*b.hy,wx=b.x+lx*c0-ly*s0-cx,wy=b.y+lx*s0+ly*c0-cy;P.push(wx,0,wy);P.push(wx,b.h,wy)}
   for(let i=0;i<4;i++){const a=n+i*2,bb=n+((i+1)%4)*2;I.push(a,bb,a+1,bb,bb+1,a+1)}I.push(n+1,n+3,n+5,n+1,n+5,n+7);   // walls + roof
   const nw=Math.min(16,Math.round(b.h/9));for(let i=0;i<nw;i++){const sd=rnd()<.5?-1:1,t=(rnd()*2-1),lx=sd*b.hx*1.02,ly=t*b.hy,wx=b.x+lx*c0-ly*s0-cx,wy=b.y+lx*s0+ly*c0-cy;W.push(wx,6+rnd()*(b.h-10),wy)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeBoundingSphere();
  const m=new THREE.MeshBasicMaterial({color:0x6b7684,fog:false,side:THREE.DoubleSide}),mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=-1;
  const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(W,3));
  const wm=new THREE.PointsMaterial({color:0xffd890,size:1.6,sizeAttenuation:false,transparent:true,opacity:0,depthWrite:false,fog:false}),dots=new THREE.Points(wg,wm);dots.frustumCulled=false;
  const holder=new THREE.Group();holder.add(mesh,dots);holder.visible=false;group.add(holder);
  return{holder,m,wm,dots,cx,cy,col:new THREE.Color(),slate:new THREE.Color()}})();
 const skyUpdate=cp=>{if(!sky)return;const dx=sky.cx-cp.x,dz=sky.cy-cp.z,D=Math.hypot(dx,dz),R=Math.min(420,api.cam.far*.9);
  if(D<700){sky.holder.visible=false;return}const s=R/D;sky.holder.visible=true;sky.holder.position.set(cp.x+dx/D*R,0,cp.z+dz/D*R);sky.holder.scale.setScalar(s)};
 const skyTime=k=>{const sc=api.scene.fog.color;
  if(sky){sky.slate.setHex(k>.5?0x4c5664:0x05070c);sky.m.color.copy(sky.slate).lerp(sc,.5);sky.wm.opacity=nightU.value*.9;sky.dots.visible=nightU.value>.02}
  // hill rings tinted toward the city haze so they do not look like a clean countryside backdrop
  const H=api.hills;if(H){H.f.color.lerp(sc,.42);H.n.color.lerp(sc,.3)}};
 // ---- C9.2 ambient traffic (session 17f): a pool of AI cars that drive along the avenues / boulevards / ring highway ONLY near the player (cars further than 300 m are respawned 100-260 m from the camera, so the world always
 // feels busy without simulating the whole city). They keep to the right of their travel direction (same side as `Track.start`), follow the lane speed, brake for a car ahead (same road + direction) or for the player ahead in lane,
 // U-turn at a road end (or respawn if off screen), follow bridge lifts (`map.liftAt`). Each frame the cars within 60 m are published to `Car.dyn` = [cx,cy,hx,hy,th,z,vx,vy] and physics.js `collide()` treats them as moving boxes
 // (relative-velocity impulse on the player; the AI car itself is NOT pushed). Drawn as 2 InstancedMeshes (body per-instance colour + dark cabin) + one Points for head / tail lights. They do NOT obey traffic lights yet.
 const traf=(()=>{const RDS=map.roads.filter(r=>(r.type==='art'||r.type==='dia'||r.type==='hwy')&&!r.link&&r.cs&&r.cs.length>1);if(!RDS.length)return null;
  const tot=r=>r.cs[r.cs.length-1],SPD={art:[8,12],dia:[11,15],hwy:[24,30]},LANE=r=>r.type==='hwy'?7.5:Math.min(3.2,r.w/4);
  const at=(r,d)=>{const s=r.cs,p=r.pts,T=tot(r);if(r.closed)d=((d%T)+T)%T;else d=Math.max(0,Math.min(T-.01,d));let lo=0,hi=s.length-1;while(hi-lo>1){const m=lo+hi>>1;if(s[m]<=d)lo=m;else hi=m}
   const a=p[lo],b=p[lo+1]||p[0],L=Math.max(1e-6,s[lo+1]!==undefined?s[lo+1]-s[lo]:Math.hypot(b[0]-a[0],b[1]-a[1])),t=(d-s[lo])/L,dx=b[0]-a[0],dy=b[1]-a[1],dl=Math.hypot(dx,dy)||1;return{x:a[0]+dx*t,y:a[1]+dy*t,tx:dx/dl,ty:dy/dl}};
  const H=new Map();for(const r of RDS){const T=tot(r);for(let d=10;d<T-10;d+=30){const q=at(r,d),k=Math.floor(q.x/100)+','+Math.floor(q.y/100);if(!H.has(k))H.set(k,[]);H.get(k).push([r,d])}}
  const Qf=api.Q?api.Q():{far:1},N=(Qf.far<.9?14:34),COL=[[.75,.1,.1],[.1,.25,.6],[.85,.85,.85],[.08,.08,.1],[.55,.56,.6],[.8,.7,.2],[.15,.45,.25],[.5,.12,.2],[.9,.5,.1],[.6,.62,.66],[.3,.32,.38]];
  const bodyM=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.5,metalness:.25}),cabM=new THREE.MeshStandardMaterial({color:0x1b2128,roughness:.3,metalness:.3});
  const body=new THREE.InstancedMesh(new THREE.BoxGeometry(4.3,.75,1.85).translate(0,.55,0),bodyM,N),cab=new THREE.InstancedMesh(new THREE.BoxGeometry(2.1,.62,1.6).translate(-.25,1.2,0),cabM,N);
  for(const m of[body,cab]){m.frustumCulled=false;m.castShadow=true;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(m)}
  const lp=new Float32Array(N*12),lc=new Float32Array(N*12);for(let i=0;i<N;i++)for(let j=0;j<4;j++){const c=j<2?[1,.92,.7]:[1,.1,.08];lc.set(c,(i*4+j)*3)}
  const lg=new THREE.BufferGeometry(),pa=new THREE.BufferAttribute(lp,3);pa.setUsage(THREE.DynamicDrawUsage);lg.setAttribute('position',pa);lg.setAttribute('color',new THREE.BufferAttribute(lc,3));
  const lt=canvasTex(64,(x,sz)=>{const r=x.createRadialGradient(sz/2,sz/2,0,sz/2,sz/2,sz/2);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.35,'rgba(255,255,255,.5)');r.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=r;x.fillRect(0,0,sz,sz)});lt.wrapS=lt.wrapT=THREE.ClampToEdgeWrapping;
  const lm=new THREE.PointsMaterial({map:lt,vertexColors:true,size:.55,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.3}),lights=new THREE.Points(lg,lm);lights.frustumCulled=false;lights.renderOrder=6;group.add(lights);
  const TH=new Map();for(const L of tlList){const k=(Math.floor(L.x/40)+4096)*8192+Math.floor(L.y/40)+4096;if(!TH.has(k))TH.set(k,[]);TH.get(k).push(L)}
  const lightAhead=(x,y,fx,fy,rx,ry)=>{let best=1e9;const cx=Math.floor(x/40),cy=Math.floor(y/40);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=TH.get((cx+i+4096)*8192+cy+j+4096);if(!l)continue;for(const L of l){if(L.ux*fx+L.uy*fy>-.85)continue;const dx=L.x-x,dy=L.y-y,ah=dx*fx+dy*fy,lat=dx*rx+dy*ry;if(ah<2||ah>26||Math.abs(lat)>9)continue;
    const t=(tlClock+L.off)%30,red=t>=15||(t>=12&&ah>13);if(red&&ah<best)best=ah}}return best};   // distance to the nearest RED (or amber, if far) light facing this car, 1e9 = none
  const cars=[];for(let i=0;i<N;i++)cars.push({r:null,d:0,dir:1,v:0,vt:10,x:0,y:0,th:0,z:0,col:COL[i%COL.length],on:false,tn:null,nx:null,wt:0});
  // ---- M5 (session 22) junction turning. Roads end at every junction node, so when a car gets within 30 m of its road end it picks one of the roads that START/END at that node (nextAt, cached: straight 6, right 2.5, left 2 weights,
  // no turn sharper than ~120 deg). Within 11 m of the node it follows a quadratic Bezier (`tn`) from its lane pose to the lane pose 12 m inside the new road (control point = intersection of the two lane lines), at 5 (right) / 6.5 (left) m/s.
  // It waits (max 8 s) if a car is within the entry zone of the new road, and never starts a turn while a red / amber light is ahead. No candidate road (dead end, roundabout) = old U-turn.
  const NB=new Map(),nextAt=(r,dir)=>{const k=r.id+':'+dir;if(NB.has(k))return NB.get(k);const T=tot(r),e=at(r,dir>0?T-.01:.01),fx=e.tx*dir,fy=e.ty*dir,L=[];
   for(const r2 of RDS){if(r2===r||r2.closed)continue;const T2=tot(r2);for(const[d2,sg]of[[.01,1],[T2-.01,-1]]){const q=at(r2,d2);if(Math.hypot(q.x-e.x,q.y-e.y)>14)continue;const gx=q.tx*sg,gy=q.ty*sg,dot=fx*gx+fy*gy;if(dot<-.5)continue;const cr=fx*gy-fy*gx;L.push({r:r2,d:d2,sg,cr,dot,w:dot>.8?6:cr>0?2.5:2})}}
   NB.set(k,L);return L};
  const bz=t=>{const u=Math.min(1,t.t),a=(1-u)*(1-u),b=2*(1-u)*u,d=u*u;t.x=a*t.x0+b*t.cx+d*t.x2;t.y=a*t.y0+b*t.cy+d*t.y2;let tx=2*(1-u)*(t.cx-t.x0)+2*u*(t.x2-t.cx),ty=2*(1-u)*(t.cy-t.y0)+2*u*(t.y2-t.cy);const l=Math.hypot(tx,ty);if(l<1e-4){tx=t.fx;ty=t.fy}else{tx/=l;ty/=l}t.gx=tx;t.gy=ty;return t};
  const startTurn=(c,nx)=>{const r=c.r,q=at(r,c.d),fx=q.tx*c.dir,fy=q.ty*c.dir,L1=LANE(r),x0=q.x-fy*L1,y0=q.y+fx*L1,r2=nx.r,T2=tot(r2),d2e=Math.max(1,Math.min(T2-1,nx.d+nx.sg*12)),e=at(r2,d2e),gx=e.tx*nx.sg,gy=e.ty*nx.sg,L2=LANE(r2),x2=e.x-gy*L2,y2=e.y+gx*L2,dx=x2-x0,dy=y2-y0,det=fx*gy-gx*fy;let cx=(x0+x2)/2,cy=(y0+y2)/2;
   if(Math.abs(det)>.15){const s=(dx*gy-gx*dy)/det,u=(fx*dy-fy*dx)/det;if(s>.5&&u>.5&&s<40&&u<40){cx=x0+fx*s;cy=y0+fy*s}}
   const ch=Math.hypot(dx,dy),pl=Math.hypot(cx-x0,cy-y0)+Math.hypot(x2-cx,y2-cy),zA=(map.liftAt&&r.lf)?map.liftAt(r,c.d):0,zB=(map.liftAt&&r2.lf)?map.liftAt(r2,d2e):0;
   return{x0,y0,cx,cy,x2,y2,t:0,len:Math.max(4,(2*ch+pl)/3),nx,d2e,fx,fy,z0:zA,z1:zB,vt:nx.dot>.8?99:(nx.cr>0?5:6.5),x:x0,y:y0,gx:fx,gy:fy}};
  const ST={turn:0,right:0,left:0,straight:0,uturn:0,wait:0};
  const D=new THREE.Object3D(),CC=new THREE.Color();
  const spawn=(c,cp,first)=>{const cx=Math.floor(cp.x/100),cy=Math.floor(cp.z/100);let best=null;for(let t=0;t<14&&!best;t++){const ix=cx+Math.floor(Math.random()*7)-3,iy=cy+Math.floor(Math.random()*7)-3,L=H.get(ix+','+iy);if(!L)continue;const e=L[Math.floor(Math.random()*L.length)],q=at(e[0],e[1]),dd=Math.hypot(q.x-cp.x,q.y-cp.z);if(dd<(first?60:110)||dd>270)continue;
    const dir=Math.random()<.5?1:-1;if(cars.some(o=>o!==c&&o.on&&o.r===e[0]&&o.dir===dir&&Math.abs(o.d-e[1])<18))continue;best={r:e[0],d:e[1],dir}}
   if(!best){c.on=false;return}c.r=best.r;c.d=best.d;c.dir=best.dir;const sp=SPD[c.r.type];c.vt=sp[0]+Math.random()*(sp[1]-sp[0]);c.v=c.vt*.8;c.stun=0;c.sh=0;c.tn=null;c.nx=null;c.wt=0;c.on=true;c.col=COL[Math.floor(Math.random()*COL.length)]};
  const frame=(dt,cp)=>{dt=Math.min(dt,.05);const P=typeof Car!=='undefined'?Car:null,dyn=[],W=api.wx?api.wx():0;let n=0;
   if(P&&P.dynHits&&P.dynHits.length){for(const h of P.dynHits){const c=cars[h[0]];if(!c||!c.on)continue;const gx=Math.cos(c.th),gy=Math.sin(c.th),df=h[1]*gx+h[2]*gy,dl=h[1]*-gy+h[2]*gx;c.v=Math.max(0,Math.min(18,c.v+df));c.sh=Math.max(-2,Math.min(2,(c.sh||0)+dl*.35));c.stun=Math.min(6,Math.max(c.stun||0,2.2)+Math.hypot(h[1],h[2])*.05)}P.dynHits.length=0}   // s19b: cars you hit get shoved (forward / sideways), stop and wait ~2-6 s
   lm.opacity=Math.max(.3+.7*nightU.value,.3+.6*W);   // headlights on in rain

   for(let i=0;i<N;i++){const c=cars[i];if(!c.on){spawn(c,cp,!c.seen);c.seen=1;if(!c.on)continue}
    const r=c.r,T=tot(r),tn=c.tn;let q=at(r,c.d),fx=q.tx*c.dir,fy=q.ty*c.dir;if(tn){bz(tn);fx=tn.gx;fy=tn.gy;q=tn}const rx=-fy,ry=fx,LO=tn?0:LANE(r);
    let lim=c.vt*(1-.2*W);if(c.stun>0){c.stun-=dt;lim=0}if(c.sh){c.sh*=Math.max(0,1-.9*dt);if(Math.abs(c.sh)<.02)c.sh=0}   // slower in rain; stunned after a hit; lateral shove eases back to the lane
    if(tn)lim=Math.min(lim,tn.vt);
    else{
     for(const o of cars){if(o===c||!o.on||o.r!==r||o.dir!==c.dir)continue;const gap=(o.d-c.d)*c.dir-4.8;if(gap>-1&&gap<32)lim=Math.min(lim,Math.max(0,gap*.75))}
     const la=lightAhead(q.x,q.y,fx,fy,rx,ry);if(la<1e8)lim=Math.min(lim,Math.max(0,(la-6.5)*.7));
     if(!r.closed){const rem=c.dir>0?T-c.d:c.d;   // M5: plan a turn 30 m before the road end, start it at 11 m
      if(rem<30&&!c.nx){const Ls=nextAt(r,c.dir);if(!Ls.length)c.nx=-1;else{let s=0;for(const o of Ls)s+=o.w;let u=Math.random()*s,pk=Ls[0];for(const o of Ls){u-=o.w;if(u<=0){pk=o;break}}c.nx=pk}}
      const nx=c.nx;if(nx&&nx!==-1){lim=Math.min(lim,(nx.dot>.8?c.vt:nx.cr>0?5:6.5)+Math.max(0,rem-11)*.7);
       if(rem<=11&&la>1e8){let bl=false;for(const o of cars){if(o===c||!o.on)continue;if(o.r===nx.r&&o.dir===nx.sg){const g=(o.d-nx.d)*nx.sg;if(g>-8&&g<22){bl=true;break}}if(o.tn&&o.tn.nx.r===nx.r&&o.tn.nx.sg===nx.sg){bl=true;break}}
        if(bl&&c.wt<8){c.wt+=dt;lim=0;ST.wait++}else{c.tn=startTurn(c,nx);c.wt=0;ST.turn++;if(nx.dot>.8)ST.straight++;else if(nx.cr>0)ST.right++;else ST.left++}}}}
    }
    if(P&&!(tn||c.tn)){const px=P.x-q.x-rx*LO,py=P.y-q.y-ry*LO,ah=px*fx+py*fy,lat=px*rx+py*ry;if(ah>0&&ah<28&&Math.abs(lat)<2.5)lim=Math.min(lim,Math.max(0,(ah-6)*.8))}
    c.v+=Math.max(-9*dt,Math.min(2.6*dt,lim-c.v));if(c.v<0)c.v=0;
    if(c.tn){const t=c.tn;t.t+=c.v*dt/t.len;if(t.t>=1){const nx=t.nx,sp=SPD[nx.r.type];c.r=nx.r;c.dir=nx.sg;c.d=t.d2e;c.tn=null;c.nx=null;c.vt=sp[0]+Math.random()*(sp[1]-sp[0])}}
    else c.d+=c.dir*c.v*dt;
    if(!c.tn&&c.nx===-1&&!c.r.closed){const T1=tot(c.r);if(c.d<5||c.d>T1-5){const dd=Math.hypot(q.x-cp.x,q.y-cp.z);if(dd>140){c.on=false;continue}c.dir=-c.dir;c.d=Math.max(6,Math.min(T1-6,c.d));c.v=Math.min(c.v,3);c.nx=null;ST.uturn++}}
    let x,y,th,gx,gy,z;const sh=c.sh||0;
    if(c.tn){const t=bz(c.tn);gx=t.gx;gy=t.gy;x=t.x+(-gy)*sh;y=t.y+gx*sh;th=Math.atan2(gy,gx)+sh*.1;z=t.z0+(t.z1-t.z0)*Math.min(1,t.t)}
    else{const rr=c.r,q2=at(rr,c.d);gx=q2.tx*c.dir;gy=q2.ty*c.dir;x=q2.x+(-gy)*(LANE(rr)+sh);y=q2.y+gx*(LANE(rr)+sh);th=Math.atan2(gy,gx)+sh*.1;z=(map.liftAt&&rr.lf)?map.liftAt(rr,c.d):0}
    c.x=x;c.y=y;c.th=th;c.z=z;const dd=Math.hypot(x-cp.x,y-cp.z);if(dd>300){c.on=false;continue}
    D.position.set(x,z,y);D.rotation.set(0,-th,0);D.updateMatrix();body.setMatrixAt(n,D.matrix);cab.setMatrixAt(n,D.matrix);CC.setRGB(c.col[0],c.col[1],c.col[2]);body.setColorAt(n,CC);
    const ct=Math.cos(th),st=Math.sin(th);for(let j=0;j<4;j++){const f=j<2?2.12:-2.12,s=(j&1?.68:-.68),px=x+ct*f-st*s,py=y+st*f+ct*s;lp[(n*4+j)*3]=px;lp[(n*4+j)*3+1]=z+.7;lp[(n*4+j)*3+2]=py}
    if(dd<60)dyn.push([x,y,2.15,.95,th,z,gx*c.v,gy*c.v,i]);n++}
   body.count=cab.count=n;body.instanceMatrix.needsUpdate=cab.instanceMatrix.needsUpdate=true;if(body.instanceColor)body.instanceColor.needsUpdate=true;lg.setDrawRange(0,n*4);pa.needsUpdate=true;if(P)P.dyn=dyn};
  return{frame,bodyM,cabM,lm,cars,ST,nextAt,lightAhead,tl:tlList,clk:()=>tlClock,setClk:v=>{tlClock=v}}})();
 // ---- C9.3 pedestrians v1 (session 18): a pool of low-poly people (3 InstancedMeshes: shirt / trousers / head = 3 draw calls) that walk along the sidewalks of avenues / boulevards / streets ONLY near the player (respawned 60-170 m
 // from the camera when > 190 m away). They turn round at road ends, at junctions (where the sidewalk is cut, `map.covers`) and on bridge lifts, pause now and then, step away from an approaching car and vanish (dodge) if it still reaches them.
 // No collision with the player (they never get hit), static scenery needs no cost, nothing is simulated when the game is paused / big map is open.
 const peds=(()=>{const RD=map.roads.filter(r=>(r.type==='art'||r.type==='dia'||r.type==='loc')&&!r.link&&r.cs&&r.cs.length>1);if(!RD.length)return null;
  const T=THREE,tot=r=>r.cs[r.cs.length-1],K=(x,y)=>(Math.floor(x/100)+4096)*8192+Math.floor(y/100)+4096;
  const pat=(r,d)=>{const s=r.cs,p=r.pts;d=Math.max(0,Math.min(tot(r)-.01,d));let lo=0,hi=s.length-1;while(hi-lo>1){const m=lo+hi>>1;if(s[m]<=d)lo=m;else hi=m}
   const a=p[lo],b=p[lo+1]||p[0],L=Math.max(1e-6,s[lo+1]!==undefined?s[lo+1]-s[lo]:Math.hypot(b[0]-a[0],b[1]-a[1])),t=(d-s[lo])/L,dx=b[0]-a[0],dy=b[1]-a[1],dl=Math.hypot(dx,dy)||1;return{x:a[0]+dx*t,y:a[1]+dy*t,tx:dx/dl,ty:dy/dl}};
  const H=new Map();for(const r of RD){const L=tot(r);for(let d=12;d<L-12;d+=25){const q=pat(r,d),k=K(q.x,q.y);if(!H.has(k))H.set(k,[]);H.get(k).push([r,d])}}
  const N=!api.Q?48:api.Q().far<.6?20:api.Q().far<.9?32:48,mat=()=>new T.MeshStandardMaterial({color:0xffffff,roughness:.9,metalness:0});
  const mk=(g,y)=>{const m=new T.InstancedMesh(g.translate(0,y,0),mat(),N);m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(m);return m};
  const shirt=mk(new T.BoxGeometry(.3,.62,.5),1.12),head=mk(new T.BoxGeometry(.24,.25,.22),1.55);
  // s19b limbs: pivot at the hip / shoulder (geometry hangs below the origin), swung about the body's side axis per instance
  const legL=mk(new T.BoxGeometry(.15,.82,.16).translate(0,-.41,-.09),0),legR=mk(new T.BoxGeometry(.15,.82,.16).translate(0,-.41,.09),0),armL=mk(new T.BoxGeometry(.11,.6,.12).translate(0,-.3,-.31),0),armR=mk(new T.BoxGeometry(.11,.6,.12).translate(0,-.3,.31),0);
  // s21 umbrella: cone canopy + thin handle merged into ONE geometry, one InstancedMesh (hidden entirely while it is dry)
  const umG=(()=>{const a=new T.ConeGeometry(.62,.26,10).translate(0,2.03,0),b=new T.CylinderGeometry(.016,.016,.62,5).translate(0,1.66,0),g=new T.BufferGeometry();
   for(const n of ['position','normal','uv'])g.setAttribute(n,new T.BufferAttribute(Float32Array.from([...a.attributes[n].array,...b.attributes[n].array]),a.attributes[n].itemSize));
   g.setIndex([...a.index.array,...Array.from(b.index.array,v=>v+a.attributes.position.count)]);return g})(),umb=mk(umG,0),ALL=[shirt,legL,legR,armL,armR,head,umb],UM=[[.8,.1,.12],[.1,.25,.75],[.9,.75,.1],[.1,.1,.12],[.1,.55,.3],[.85,.3,.55],[.9,.9,.9]];umb.visible=false;
  const SH=[[.75,.15,.15],[.15,.3,.7],[.9,.9,.88],[.12,.12,.14],[.85,.7,.15],[.2,.55,.3],[.6,.25,.55],[.9,.45,.12],[.45,.5,.55],[.55,.35,.2]],TR=[[.1,.14,.3],[.12,.12,.14],[.35,.3,.22],[.5,.5,.52],[.2,.2,.3]],SK=[[.92,.74,.6],[.8,.6,.45],[.6,.42,.3],[.4,.27,.2],[.95,.8,.68]];
  const Z=new T.Matrix4().makeScale(0,0,0),D=new T.Object3D(),D2=new T.Object3D(),CC=new T.Color(),ps=[],hide=i=>{for(const m of ALL)m.setMatrixAt(i,Z)};D2.rotation.order='YZX';
  for(let i=0;i<N;i++){ps.push({on:false,r:null,d:0,dir:1,side:1,jit:0,v:1.3,pause:0,ph:Math.random()*6,off:0,x:0,y:0,xs:0,xe:0,wait:0,hop:null,um:false});hide(i)}
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const place=(p,d)=>{const r=p.r,q=pat(r,d),lat=p.side*(r.w/2+1.9+p.jit+p.off);return{x:q.x-q.ty*lat,y:q.y+q.tx*lat,tx:q.tx,ty:q.ty}};
  const ok=(p,x,y)=>!(map.covers(x,y,p.r,true))&&!(map.liftAt&&p.r.lf&&map.liftAt(p.r,p.d)>.1);
  const spawn=(p,i,cp,first)=>{const cx=Math.floor(cp.x/100),cy=Math.floor(cp.z/100);
   for(let t=0;t<14;t++){const L=H.get((cx+Math.floor(Math.random()*5)-2+4096)*8192+cy+Math.floor(Math.random()*5)-2+4096);if(!L)continue;const e=pick(L);p.r=e[0];p.d=e[1]+Math.random()*20-10;p.side=Math.random()<.5?1:-1;p.jit=Math.random()*.7;p.off=0;
    const q=place(p,p.d),dd=Math.hypot(q.x-cp.x,q.y-cp.z);if(dd<(first?18:60)||dd>170||!ok(p,q.x,q.y))continue;
    p.dir=Math.random()<.5?1:-1;p.v=1.0+Math.random()*.7;p.pause=Math.random()<.3?Math.random()*3:0;p.xs=0;p.wait=0;p.hop=null;p.um=Math.random()<.75;p.on=true;p.x=q.x;p.y=q.y;
    CC.setRGB(...pick(SH));shirt.setColorAt(i,CC);armL.setColorAt(i,CC);armR.setColorAt(i,CC);CC.setRGB(...pick(TR));legL.setColorAt(i,CC);legR.setColorAt(i,CC);CC.setRGB(...pick(SK));head.setColorAt(i,CC);CC.setRGB(...pick(UM));umb.setColorAt(i,CC);
    for(const m of ALL)m.instanceColor.needsUpdate=true;return}
   p.on=false};
  // s21 CROSSING: roads end at every junction node, so crossing = walk on, and hop to the road that CONTINUES on the far side (hopFor, cached).
  // A pedestrian that walks into a cross road asks cross(): 0 = no signal / no continuation (turn back, old behaviour), 1 = wait at the kerb,
  // 2 = go. Go only when EVERY light facing the cross road (within 24 m) has been red for >= 1 s and the red phase left is long enough to get over
  // (30 s cycle: red = t 15..30, same formula as tlTick / lightAhead, so the cars are stopped for the walker). Crossing pace x1.6.
  const hopC=new Map(),hopFor=(r,dir)=>{const k=r.id+':'+dir;if(hopC.has(k))return hopC.get(k);const a=pat(r,dir>0?tot(r)-.01:.01);let best=null,bd=.8;
   for(const r2 of RD){if(r2===r||r2.lf)continue;const L2=tot(r2);for(const [d2,sg] of [[.01,1],[L2-.01,-1]]){const q=pat(r2,d2);if(Math.hypot(q.x-a.x,q.y-a.y)>14)continue;
     const dot=a.tx*dir*q.tx*sg+a.ty*dir*q.ty*sg;if(dot>bd){bd=dot;best={r:r2,d:d2,dir:sg}}}}
   hopC.set(k,best);return best};
  const cross=(p,q)=>{const L=tot(p.r);let Lc=-1,hop=null;
   for(let s=1;s<=30;s++){const dd=p.d+p.dir*s;if(dd<1||dd>L-1)break;const e=place(p,dd);if(ok(p,e.x,e.y)){Lc=s;break}}
   if(Lc<0){hop=hopFor(p.r,p.dir);if(!hop)return 0;Lc=22}
   let n=0,left=99;for(const Lt of tlList){const dx=Lt.x-q.x,dy=Lt.y-q.y;if(dx*dx+dy*dy>576||Math.abs(Lt.ux*q.tx+Lt.uy*q.ty)>.5)continue;n++;const t=(tlClock+Lt.off)%30;if(t<16)return 1;left=Math.min(left,30-t)}
   if(!n)return 0;if(left<Lc/(p.v*1.6)+1)return 1;p.hop=hop;p.xe=p.d+p.dir*(Lc+1.5);return 2};
  let seen=false;
  const frame=(dt,cp)=>{const P=typeof Car!=='undefined'?Car:null,fast=P&&Math.abs(P.spd||0)>2,wxv=api.wx?api.wx():0,act=Math.round(N*(1-.4*wxv)),rs=1+.35*wxv;umb.visible=wxv>.05;   // act: 40 % fewer people on the street in full rain
   for(let i=0;i<N;i++){const p=ps[i];if(i>=act){if(p.on){p.on=false;hide(i)}continue}
    if(!p.on){spawn(p,i,cp,!seen);if(!p.on){hide(i);continue}}
    if(dt>0){
     if(p.pause>0)p.pause-=dt;else{const sp=p.v*rs*(p.xs===2?1.6:1);p.d+=p.dir*sp*dt;p.ph+=sp*dt*5.5;if(p.xs!==2&&Math.random()<dt*.025)p.pause=1+Math.random()*3}
     const L=tot(p.r);if(p.xs!==2&&(p.d<4||p.d>L-4)){p.dir=-p.dir;p.d=Math.max(5,Math.min(L-5,p.d));p.xs=0}
     if(P){const dx=p.x-P.x,dy=p.y-P.y,d2=dx*dx+dy*dy;
      if(fast&&d2<169){p.off=Math.min(4.5,p.off+dt*4.5);p.pause=0;if(d2<2.6){p.on=false;continue}}else p.off=Math.max(0,p.off-dt*1.2)}
    }
    let q=place(p,p.d);
    if(dt>0){if(p.xs===2){const Lr=tot(p.r);
      if(p.hop&&(p.dir>0?p.d>=Lr-.4:p.d<=.4)){const h=p.hop,w1=p.r.w;p.hop=null;p.side*=p.dir*h.dir;p.r=h.r;p.d=h.d;p.dir=h.dir;p.off=Math.max(0,(w1-h.r.w)/2);p.xe=p.d+p.dir*11;p.hopped=(p.hopped||0)+1}
      else if(!p.hop&&(p.d-p.xe)*p.dir>=0){p.xs=0;p.wait=0}}
     else if(!ok(p,q.x,q.y)){const c=p.wait<25?cross(p,q):0;
      if(c===2){p.xs=2;p.pause=0}else if(c===1){p.d-=p.dir*p.v*dt*3;p.pause=.35;p.wait+=.35;p.xs=1}else{p.dir=-p.dir;p.d+=p.dir*p.v*dt*3;p.pause=.4+Math.random()*1.5;p.wait=0;p.xs=0}
      q=place(p,p.d)}}
    p.x=q.x;p.y=q.y;const dd=Math.hypot(q.x-cp.x,q.y-cp.z);if(dd>190){p.on=false;continue}
    const th=Math.atan2(q.ty*p.dir,q.tx*p.dir),bob=p.pause>0?0:Math.abs(Math.sin(p.ph))*.045;
    D.position.set(q.x,.15+bob,q.y);D.rotation.set(0,-th,0);D.updateMatrix();shirt.setMatrixAt(i,D.matrix);head.setMatrixAt(i,D.matrix);umb.setMatrixAt(i,p.um&&wxv>.3?D.matrix:Z);
    const sw=p.pause>0?0:Math.sin(p.ph)*.6;D2.position.set(q.x,.15+bob+.82,q.y);D2.rotation.set(0,-th,sw);D2.updateMatrix();legL.setMatrixAt(i,D2.matrix);   // left leg + right arm swing together (arms: shoulder pivot, below)
    D2.rotation.set(0,-th,-sw);D2.updateMatrix();legR.setMatrixAt(i,D2.matrix);D2.position.y=.15+bob+1.38;D2.updateMatrix();armL.setMatrixAt(i,D2.matrix);D2.rotation.set(0,-th,sw*.9);D2.updateMatrix();armR.setMatrixAt(i,D2.matrix)}
   seen=true;for(const m of ALL)m.instanceMatrix.needsUpdate=true};
  return{frame,mats:ALL.map(m=>m.material),ps,N,pat,place,ok}})();
 const pedUpdate=(dt,cp)=>{if(!peds)return;const go=(typeof Game==='undefined'||Game.mode==='play')&&!(typeof BigMap!=='undefined'&&BigMap.open);peds.frame(go?dt:0,cp)};
 const pedTime=k=>{if(!peds)return;for(const m of peds.mats)m.color.setScalar(.45+.55*k)};
 const trafUpdate=(dt,cp)=>{if(!traf)return;const go=(typeof Game==='undefined'||Game.mode==='play')&&!(typeof BigMap!=='undefined'&&BigMap.open);traf.frame(go?dt:0,cp)};
 const trafTime=k=>{if(!traf)return;traf.bodyM.color.setScalar(.45+.55*k);traf.cabM.color.setScalar(.6+.4*k);traf.lm.opacity=.3+.7*nightU.value};
 // ---- C9.4 wet surfaces: `wet(w)` is called by render.js while the weather eases 0 (clear) .. 1 (rain). Asphalt gets glossy + darker, grass / dirt a little darker; clear weather = the exact old values.
 let kLast=1,wetV=0;
 const applyWet=()=>{const w=wetV;groundMat.color.setScalar((.6+.4*kLast)*(1-.2*w));roadMat.color.setScalar((.75+.25*kLast)*(1-.32*w));landMat.color.setScalar((.6+.4*kLast)*(1-.2*w));
  roadMat.roughness=.92-.6*w;groundMat.roughness=1-.25*w;landMat.roughness=1-.25*w;roadMat.envMapIntensity=w*.6*kLast}
 return{group,info,traf,peds,wet(w){wetV=w;applyWet()},setCull(v){cullOn=!!v},time(k){nightU.value=Math.max(0,Math.min(1,(.72-k)/.55));for(const o of sigObjs)o.material.opacity=o.userData.key==='tl'?.3+.7*nightU.value:o.userData.key==='tlc'?1:nightU.value*.32;for(const o of lampGlow){o.visible=nightU.value>.02;o.material.opacity=nightU.value*(o.isPoints?.95:.5)}kLast=k;applyWet();waterMat.color.setScalar(.5+.5*k);solidMat.color.setScalar(.85+.15*k);bMats.forEach(m=>m.color.setScalar(.8+.2*k));bbpMat.color.setScalar(.2+.8*k);skyTime(k);trafTime(k);pedTime(k)},update(dt,cp,k){fogCull(cp);skyUpdate(cp);tlTick(dt);trafUpdate(dt,cp);pedUpdate(dt,cp)}}}
return{build}})();
