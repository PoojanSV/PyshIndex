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
 const ground=new THREE.Mesh(gg,groundMat);ground.receiveShadow=true;ground.position.set(0,0,0);group.add(ground);

 // ---- road geometry --------------------------------------------------------------------------------------
 const Y={loc:.03,art:.04,dia:.045,rab:.05,ramp:.055,hwy:.06},MARK=.035;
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
    wl0=h+wob(r,d0,-1),wr0=h+wob(r,d0,1),wl1=h+wob(r,d1,-1),wr1=h+wob(r,d1,1);
   const P=[[a[0]+na[0]*wl0,y,a[1]+na[1]*wl0],[a[0]-na[0]*wr0,y,a[1]-na[1]*wr0],[b[0]-nb[0]*wr1,y,b[1]-nb[1]*wr1],[b[0]+nb[0]*wl1,y,b[1]+nb[1]*wl1]];
   quad('road',P[0],P[1],P[2],P[3],P.map(q=>asphalt(q[0],q[2],r.type)))}}

 // ---- lane paint (C3.3): worn, gappy, clipped where another road of >= rank crosses --------------------------
 const WHITE=[.86,.86,.82],YEL=[.85,.68,.14];
 const shade=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
 function stripe(r,d0,d1,off,wd,col,y){ // paint strip from arclength d0 to d1 at lateral offset `off` (+ = left of travel), width wd
  const a=at(r,d0),b=at(r,d1),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;if(map.covers(mx,my,r)||map.covers(a.x+a.nx*off,a.y+a.ny*off,r)&&map.covers(b.x+b.nx*off,b.y+b.ny*off,r))return;
  const hw=wd/2,k=.55+.45*fbm(mx/5+r.id,my/5,7,2),c=shade(col,k),yy=Y[r.type]+MARK;
  quad('road',[a.x+a.nx*(off+hw),yy,a.y+a.ny*(off+hw)],[a.x+a.nx*(off-hw),yy,a.y+a.ny*(off-hw)],[b.x+b.nx*(off-hw),yy,b.y+b.ny*(off-hw)],[b.x+b.nx*(off+hw),yy,b.y+b.ny*(off+hw)],c)}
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
  const place=(period,fn)=>{for(let d=rnd()*period;d<tot;d+=period*(.5+rnd())){const p=at(r,d),o=(rnd()*2-1)*h,x=p.x+p.nx*o,z=p.y+p.ny*o;if(map.covers(x,z,r,true))continue;fn(p,o,x,z,d)}};
  const tx=p=>p.ny,ty=p=>-p.nx; // travel direction
  place(r.type==='hwy'?90:48,(p,o,x,z)=>{const l=1.5+rnd()*3.5,w=1+rnd()*1.4,a=(rnd()-.5)*.5,ca=Math.cos(a),sa=Math.sin(a),ux=tx(p)*ca-ty(p)*sa,uy=tx(p)*sa+ty(p)*ca,k=rnd()<.6?.66:1.3,c=asphalt(x,z,r.type).map(v=>v*k);rect(x,z,ux,uy,l,w,y+.02,c)});
  place(34,(p,o,x,z)=>{let cx=x,cz=z,a=Math.atan2(ty(p),tx(p))+(rnd()-.5)*1.2;const c=asphalt(x,z,r.type).map(v=>v*.42);for(let k=0;k<4;k++){const na=a+(rnd()-.5)*1.1,l=.5+rnd()*1.1,nx=cx+Math.cos(na)*l,nz=cz+Math.sin(na)*l;rect((cx+nx)/2,(cz+nz)/2,Math.cos(na),Math.sin(na),l,.06+.05*rnd(),y+.026,c);cx=nx;cz=nz;a=na}});
  if(r.type!=='hwy')place(62,(p,o,x,z)=>{const rr=.4+rnd()*.7;disc('road',x,z,rr,y+.024,(a,b)=>asphalt(a,b,r.type).map(v=>v*.6),9)});
  place(r.type==='hwy'?400:105,(p,o,x,z)=>{disc('road',x,z,.46,y+.03,()=>[.3,.3,.3],8);disc('road',x,z,.37,y+.034,()=>[.13,.13,.14],8)});
  if(r.type!=='hwy'&&r.type!=='ramp')for(let d=rnd()*60;d<tot;d+=45+rnd()*70){for(const sd of [1,-1]){if(rnd()<.35)continue;const p=at(r,d),o=sd*(r.w/2-.5),x=p.x+p.nx*o,z=p.y+p.ny*o;if(map.covers(x,z,r,true))continue;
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
  for(let d=0;d<tot-.5;d+=4){const d1=Math.min(tot,d+4);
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
  for(const p of map.props){const {x,y,th}=p;if(lowQ&&p.k!=='lamp'&&(pi++&1))continue;
   if(p.k==='lamp'){const dx=Math.cos(p.th),dy=Math.sin(p.th),pc=[.3,.32,.35],al=p.arm;
    prism('solid',x,y,0,p.h,.085,6,pc,.07);   // pole
    addBox('solid',x-dx*al/2,y-dy*al/2,p.h-.07,p.h+.05,al/2,.045,p.th,pc);                         // arm towards the road
    const hx=x-dx*al,hy=y-dy*al;addBox('solid',hx,hy,p.h-.22,p.h-.05,.5,.17,p.th,[.9,.88,.7],[.32,.33,.36])}
   else if(p.k==='hyd'){const c=p.col?[.9,.75,.15]:[.8,.12,.1];prism('solid',x,y,0,.62,.14,6,c);prism('solid',x,y,.62,.78,.1,6,c,.07);addBox('solid',x,y,.3,.4,.24,.07,p.th,c)}
   else if(p.k==='bin'){addBox('solid',x,y,0,.95,.3,.3,p.th,[.16,.32,.22]);addBox('solid',x,y,.95,1.02,.33,.33,p.th,[.1,.2,.14])}
   else if(p.k==='car'){const c=p.col,van=p.kind===1,gl=[.09,.11,.14],cc=[(c[0]*.9),(c[1]*.9),(c[2]*.9)];
    addBox('solid',x,y,.06,.5,1.95,.78,th,[.05,.05,.06]);                                           // dark underbody / wheels
    addBox('solid',x,y,.3,.92,2.2,.9,th,c);                                                         // body
    const cb=off(x,y,th,van?-.35:-.25,0);addBox('solid',cb[0],cb[1],.92,van?1.75:1.46,van?1.75:1.1,van?.8:.78,th,c,gl)}}}   // cabin: body-coloured roof, dark glass sides
 // ---- C5b (session 12): traffic lights, stop signs, road-works, billboards, power poles + wires, litter ---------------------------------------------
 {const lowQ=typeof Cfg!=='undefined'&&Cfg.gfx==='low',pc=[.3,.32,.35],ORG=[1,.42,.05],WHT=[.93,.93,.9];
  // flat polygon in a vertical plane: centre c=[x,y,z], u = horizontal unit [ux,uz], radius R, n sides, normal nrm (drawn on both faces)
  const vfan=(c,u,R,n,col,nrm,ph)=>{const P=i=>{const a=ph+i/n*TAU;return[c[0]+u[0]*Math.cos(a)*R,c[1]+Math.sin(a)*R,c[2]+u[1]*Math.cos(a)*R]};for(let i=0;i<n;i++){tri('solid',c,P(i),P(i+1),col,nrm);tri('solid',c,P(i),P(i+1),shade(col,.6),[-nrm[0],-nrm[1],-nrm[2]])}};
  const head=(x,y,y0,th,st)=>{const ux=Math.cos(th),uy=Math.sin(th);addBox('solid',x,y,y0,y0+.8,.13,.18,th,[.09,.09,.1]);
   const cols=[[1,.08,.06],[1,.72,.05],[.1,1,.35]],dim=[[.2,.03,.03],[.22,.15,.02],[.03,.16,.07]];
   for(let i=0;i<3;i++){const on=(st===0&&i===0)||(st===2&&i===1)||(st===1&&i===2);addBox('solid',x+ux*.14,y+uy*.14,y0+.6-i*.23,y0+.74-i*.23,.02,.1,th,on?cols[i]:dim[i]);
    addBox('solid',x+ux*.15,y+uy*.15,y0+.74-i*.23,y0+.77-i*.23,.07,.13,th,[.06,.06,.07])}};   // dark visor over each lamp
  for(const p of map.props){const {x,y}=p;
   if(p.k==='tl'){const ux=Math.cos(p.th),uy=Math.sin(p.th),lx=-uy,ly=ux;prism('solid',x,y,0,5.5,.09,6,pc,.075);
    const ax=x-lx*p.arm/2,ay=y-ly*p.arm/2;addBox('solid',ax,ay,5.25,5.4,p.arm/2,.06,Math.atan2(-ly,-lx),pc);
    head(x-lx*p.arm,y-ly*p.arm,4.4,p.th,p.st);head(x,y,2.5,p.th,p.st);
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
    const P=(u,v,off)=>[x+f[0]*(.17+off)+t[0]*u,z0+v,y+f[1]*(.17+off)+t[1]*u],face=[f[0],0,f[1]],ru=w/2,rv=h/2,V=h;
    quad('solid',P(-ru,.1,0),P(ru,.1,0),P(ru,V-.1,0),P(-ru,V-.1,0),bg,face);
    const lx0=-ru+.5+hash(p.seed,3,74)*w*.15;quad('solid',P(lx0,.35,.02),P(lx0+h*.7,.35,.02),P(lx0+h*.7,V-.35,.02),P(lx0,V-.35,.02),fg,face);   // logo block
    vfan([x+f[0]*.2+t[0]*(lx0+h*.35),z0+V/2,y+f[1]*.2+t[1]*(lx0+h*.35)],t,h*.22,10,ink,face,0);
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
   for(let d=rnd()*8;d<tot;d+=(5+rnd()*13)/lq){const p=at(r,d),side=rnd()<.5?1:-1,walk=rnd()<.55,o=side*(walk?h+.3+rnd()*1.2:h-.2-rnd()*1.3),x=p.x+p.nx*o,z=p.y+p.ny*o;if(map.covers(x,z,r,true))continue;
    const y=walk?.165:Y[r.type]+.036,a=rnd()*TAU,ux=Math.cos(a),uy=Math.sin(a),t=rnd(),lf=fbm(x/26,z/26,76,2);
    if(lf>.55&&t<.6){for(let i=0,n=3+Math.floor(rnd()*4);i<n;i++){const ox=(rnd()-.5)*1.6,oz=(rnd()-.5)*1.6,aa=rnd()*TAU,cl=rnd()<.5?[.4,.27,.1]:rnd()<.5?[.55,.3,.08]:[.3,.34,.1];rect(x+ox,z+oz,Math.cos(aa),Math.sin(aa),.1,.06,y+.002*i,cl.map(v=>v*(.8+.4*rnd())))}}
    else if(t<.4){const c=.78+.2*rnd();rect(x,z,ux,uy,.16+rnd()*.14,.1+rnd()*.1,y,[c,c,c*.95])}
    else if(t<.52){const c=[[.08,.08,.1],[.7,.72,.78],[.2,.3,.5]][Math.floor(rnd()*3)];disc('road',x,z,.12+rnd()*.1,y,()=>c,6);rect(x+ux*.05,z+uy*.05,uy,-ux,.14,.09,y+.003,c.map(v=>v*1.25))}
    else if(t<.64){const c=CAN[Math.floor(rnd()*4)];rect(x,z,ux,uy,.12,.06,y+.002,c)}
    else if(t<.74&&!walk&&fbm(x/18,z/18,77,2)>.5){disc('road',x,z,.5+rnd()*1.1,Y[r.type]+.038,()=>[.13,.16,.19],10)}}}   // puddle
 }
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

 // ---- build the merged meshes ---------------------------------------------------------------------------------
 const roadMat=M(0xffffff,{map:asphaltTex,vertexColors:true,roughness:.92,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
 const solidMat=M(0xffffff,{vertexColors:true,roughness:.85,metalness:.05,flatShading:false});
 const bm=t=>M(0xffffff,{map:t,vertexColors:true,roughness:.75,metalness:.08}),bMats=[];
 const landMat=M(0xffffff,{map:groundTex,vertexColors:true,roughness:1,metalness:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),waterMat=M(0xffffff,{vertexColors:true,roughness:.12,metalness:.35,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});
 const mats={road:roadMat,solid:solidMat,land:landMat,water:waterMat,bA:bm(facade.A),bB:bm(facade.B),bC:bm(facade.C),bD:bm(facade.D)},meshes=[];for(const k of ['bA','bB','bC','bD']){mats[k].roughness=k==='bA'?.35:.8;bMats.push(mats[k])}
 for(const b of buckets.values()){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(b.col,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.nor,3));g.setIndex(b.idx);g.computeBoundingSphere();
  const m=new THREE.Mesh(g,mats[b.name]);m.receiveShadow=true;m.castShadow=b.name==='solid';m.name='city-'+b.name;group.add(m);meshes.push(m)}
 buckets.clear();
 const info={chunks:meshes.length,tris:meshes.reduce((a,m)=>a+m.geometry.index.count/3,0),ms:Math.round(performance.now()-T0)};
 return{group,info,time(k){groundMat.color.setScalar(.6+.4*k);roadMat.color.setScalar(.75+.25*k);landMat.color.setScalar(.6+.4*k);waterMat.color.setScalar(.5+.5*k);solidMat.color.setScalar(.85+.15*k);bMats.forEach(m=>m.color.setScalar(.8+.2*k))},update(dt,cp,k){}}}
return{build}})();
