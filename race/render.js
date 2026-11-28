// 3D renderer (three.js r149, global THREE). World x -> x, world y -> z (up = +y). Car: local +x fwd, +z right.
const Render=(()=>{
const cv=document.getElementById('c'),R=new THREE.WebGLRenderer({canvas:cv,antialias:Cfg.gfx==='high',powerPreference:'high-performance'}),scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(62,1,.2,600);
R.setPixelRatio(Math.min(2,devicePixelRatio||1));scene.background=new THREE.Color(0x05070f);scene.fog=new THREE.Fog(0x05070f,35,320);
const rs=()=>{R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};addEventListener('resize',rs);rs();
const hemi=new THREE.HemisphereLight(0x2a3560,0x0b120c,.5);scene.add(hemi);const moon=new THREE.DirectionalLight(0x6f86c8,.3);moon.position.set(-50,100,40);scene.add(moon);
const V=THREE.Vector3,P=Track.pts,N=P.length,A=Car.A,B=Car.B,M=(c,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.4,metalness:.5},o));
// ---- time of day. k = 0 night .. 1 day, eased towards S.day (~2 s, the sun rises / sets while it blends).
// Sky dome (gradient + sun + moon), stars, clouds, two hill rings, sun light with shadows that follow the car, sky reflections on the car.
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
const lc=(a,b,t)=>new THREE.Color(a).lerp(new THREE.Color(b),t),sst=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
const PAL={top:[0x02040b,0x2e7bd6],hor:[0x070b16,0xc2dff2],gnd:[0x04060b,0x6d8a5a],hemiS:[0x2a3560,0xd4e6ff],hemiG:[0x0b120c,0x5c7f48],hillF:[0x070b14,0x9bbbd0],hillN:[0x05080f,0x6f9c88]};
const SB=new V(.62,0,-.52),sunDir=new V(),moonDir=new V();
const sun=new THREE.DirectionalLight(0xfff1d6,0);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
{const c=sun.shadow.camera;c.left=c.bottom=-42;c.right=c.top=42;c.near=10;c.far=280;sun.shadow.bias=-.0004;sun.shadow.normalBias=.07}scene.add(sun,sun.target);
const skyU={top:{value:new THREE.Color()},hor:{value:new THREE.Color()},gnd:{value:new THREE.Color()},sunD:{value:sunDir},sunA:{value:0},sunC:{value:new THREE.Color(0xfff2cc)},moonD:{value:moonDir},moonA:{value:1}};
const skyM=new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,
 vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform vec3 top,hor,gnd,sunD,sunC,moonD;uniform float sunA,moonA;varying vec3 vP;'+
 'void main(){vec3 d=normalize(vP);float h=d.y;vec3 c=mix(hor,top,pow(clamp(h,0.,1.),.5));c=mix(c,gnd,smoothstep(0.,-.35,h));'+
 'float s=max(dot(d,sunD),0.);c+=sunC*sunA*(pow(s,6.)*.28+pow(s,48.)*.35+smoothstep(.99955,.9998,s)*3.);'+
 'float m=max(dot(d,moonD),0.);c+=vec3(.75,.82,1.)*moonA*(pow(m,40.)*.12+smoothstep(.9993,.9996,m)*1.1);gl_FragColor=vec4(c,1.);}'});
const dome=new THREE.Mesh(new THREE.SphereGeometry(500,32,20),skyM);dome.renderOrder=-10;dome.frustumCulled=false;scene.add(dome);
const stars=(()=>{const p=[];for(let i=0;i<380;i++){const a=Math.random()*6.2832,y=.05+Math.random()*.95,r=Math.sqrt(1-y*y);p.push(Math.cos(a)*r*480,y*480,Math.sin(a)*r*480)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
 const s=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:1.8,sizeAttenuation:false,transparent:true,depthWrite:false,fog:false}));s.renderOrder=-9;s.frustumCulled=false;scene.add(s);return s})();
function hills(r,amp,ph,mat){const p=[],ix=[],n=140;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,hh=Math.max(6,amp*(.55+.3*Math.sin(a*3+ph)+.2*Math.sin(a*7+ph*2)+.1*Math.sin(a*13+ph*3)));
  p.push(Math.cos(a)*r,-30,Math.sin(a)*r,Math.cos(a)*r,hh,Math.sin(a)*r);if(i<n){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);
 const m=new THREE.Mesh(g,mat);m.frustumCulled=false;scene.add(m);return m}
const hillFM=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,fog:false}),hillNM=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,fog:false});
const hillF=hills(480,70,1.3,hillFM),hillN=hills(430,34,4.1,hillNM);
const cloudM=(()=>{const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d');
 for(let i=0;i<16;i++){const px=45+Math.random()*166,py=58+Math.random()*26-Math.abs(px-128)*.12,pr=20+Math.random()*26,g=x.createRadialGradient(px,py,0,px,py,pr);
  g.addColorStop(0,'rgba(255,255,255,.8)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.arc(px,py,pr,0,7);x.fill()}
 return new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,fog:false,opacity:0})})();
const clouds=new THREE.Group();for(let i=0;i<24;i++){const a=i/24*6.2832+Math.random()*.4,r=300+Math.random()*150,sp=new THREE.Sprite(cloudM),w=100+Math.random()*100;
 sp.position.set(Math.cos(a)*r,50+Math.random()*80,Math.sin(a)*r);sp.scale.set(w,w*.42,1);clouds.add(sp)}scene.add(clouds);
let fogK=1,lm=1,k=-1,kApplied=-9,envTex=null;const envMats=[],T1=new V(),T2=new V(),T3=new V();
// reflections: bake the day sky once into an environment map used only by the car's glossy materials
try{const es=new THREE.Scene(),m=new THREE.Mesh(new THREE.SphereGeometry(50,32,20),skyM.clone());es.add(m);const u=m.material.uniforms;
 u.top.value.setHex(PAL.top[1]);u.hor.value.setHex(PAL.hor[1]);u.gnd.value.setHex(PAL.gnd[1]);u.sunD={value:new V(SB.x,.58,SB.z).normalize()};u.sunA.value=.25;u.moonA.value=0;
 const pm=new THREE.PMREMGenerator(R);envTex=pm.fromScene(es,.02).texture;pm.dispose()}catch(e){envTex=null}
function applyTime(){const ev=(a)=>lc(a[0],a[1],k),sy=-.25+.83*k,hz=1-Math.abs(2*k-1); // hz: peaks mid-transition -> orange horizon glow
 sunDir.set(SB.x,sy,SB.z).normalize();moonDir.set(-.5,.55-.8*k,.45).normalize();
 const hor=ev(PAL.hor).lerp(new THREE.Color(0xf29a5c),hz*.5),sc=lc(0xff9d5a,0xfff1d6,sst(.2,.9,k));
 skyU.top.value.copy(ev(PAL.top));skyU.hor.value.copy(hor);skyU.gnd.value.copy(ev(PAL.gnd));skyU.sunA.value=sst(0,.35,k);skyU.sunC.value.copy(sc);skyU.moonA.value=1-sst(0,.5,k);
 scene.background.copy(hor);scene.fog.color.copy(hor);scene.fog.near=35+35*k;scene.fog.far=(320+200*k)*fogK;
 hemi.color.copy(ev(PAL.hemiS));hemi.groundColor.copy(ev(PAL.hemiG));hemi.intensity=.5+.2*k;
 moon.intensity=.3*(1-sst(0,.6,k));moon.position.copy(moonDir).multiplyScalar(100);sun.intensity=1.75*sst(.2,.85,k);sun.color.copy(sc);R.shadowMap.autoUpdate=sun.intensity>.02;
 under.intensity=.7*(1-k);hillFM.color.copy(ev(PAL.hillF)).lerp(hor,.25);hillNM.color.copy(ev(PAL.hillN)).lerp(hor,.12);
 stars.material.opacity=1-sst(0,.4,k);stars.visible=k<.45;cloudM.opacity=sst(.15,.8,k)*.9;clouds.visible=k>.15;cloudM.color.set(0xffffff).lerp(new THREE.Color(0xffa27a),hz*.75);
 gnd.material.color.setScalar(.6+.4*k);postW.emissiveIntensity=postR.emissiveIntensity=1-.85*k;envMats.forEach(m=>m[0].envMapIntensity=k*k*m[1]);if(curMap&&curMap.gfx&&curMap.gfx.time)curMap.gfx.time(k);kApplied=k}
function sunFollow(x,z){const lz=sunDir,lx=T1.set(0,1,0).cross(lz).normalize(),ly=T2.copy(lz).cross(lx),t=T3.set(x,0,z),q=84/2048;
 sun.target.position.set(0,0,0).addScaledVector(lx,Math.round(t.dot(lx)/q)*q).addScaledVector(ly,Math.round(t.dot(ly)/q)*q).addScaledVector(lz,t.dot(lz));
 sun.position.copy(sun.target.position).addScaledVector(lz,150);sun.target.updateMatrixWorld()}
// ---- map switching (progress.md C1): everything that belongs to the circuit lives in `circ`; other maps (city) bring their own group via CityGfx.build(api,map)
const circ=new THREE.Group();scene.add(circ);let curMap=null;
// ground (albedo is a daylight grass; night just dims it through the lights + gnd colour)
const gc=document.createElement('canvas');gc.width=gc.height=128;{const x=gc.getContext('2d');x.fillStyle='#2f5f27';x.fillRect(0,0,128,128);
 for(let i=0;i<260;i++){x.fillStyle=`hsla(${80+Math.random()*50},${35+Math.random()*25}%,${18+Math.random()*26}%,.35)`;const r=3+Math.random()*9;x.beginPath();x.arc(Math.random()*128,Math.random()*128,r,0,7);x.fill()}
 for(let i=0;i<1100;i++){x.fillStyle=`hsla(${85+Math.random()*45},50%,${14+Math.random()*34}%,.7)`;x.fillRect(Math.random()*128,Math.random()*128,1.5,2+Math.random()*3.5)}}
const gt=new THREE.CanvasTexture(gc);gt.wrapS=gt.wrapT=THREE.RepeatWrapping;gt.repeat.set(220,220);gt.anisotropy=8;
const gnd=new THREE.Mesh(new THREE.PlaneGeometry(1400,1400),new THREE.MeshStandardMaterial({map:gt,roughness:1}));gnd.rotation.x=-Math.PI/2;gnd.position.set(100,0,150);gnd.receiveShadow=true;circ.add(gnd);
// track ribbons (offset o1..o2 from the centre line)
const nrm=i=>{const a=P[(i+N-1)%N],b=P[(i+1)%N],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);return[-dz/l,dx/l]};
function ribbon(o1,o2,layer,col,every){const pos=[],cl=[],idx=[];let k=0;
 for(let i=0;i<N;i++){if(every&&Math.floor(i/every)%2)continue;const j=(i+1)%N,a=nrm(i),b=nrm(j),c=new THREE.Color(col(i));
  [[P[i],a,o1],[P[i],a,o2],[P[j],b,o2],[P[j],b,o1]].forEach(q=>{pos.push(q[0][0]+q[1][0]*q[2],.01*layer,q[0][1]+q[1][1]*q[2]);cl.push(c.r,c.g,c.b)});idx.push(k,k+1,k+2,k,k+2,k+3);k+=4}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cl,3));
 g.setAttribute('normal',new THREE.Float32BufferAttribute(pos.map((v,i)=>i%3==1?1:0),3));g.setIndex(idx);
 const m=M(0xffffff,{vertexColors:true,roughness:.85,metalness:0,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-layer,polygonOffsetUnits:-layer*4});const rm=new THREE.Mesh(g,m);rm.receiveShadow=true;circ.add(rm)}
const h=Track.W/2;ribbon(-h,h,1,()=>0x2c2f35);
[[h,h+1.2],[-h-1.2,-h]].forEach(o=>ribbon(o[0],o[1],2,i=>i%2?0xdddddd:0xcc2222));
[[h-.5,h-.3],[-h+.3,-h+.5]].forEach(o=>ribbon(o[0],o[1],3,()=>0xd0d0d0));ribbon(-.12,.12,3,()=>0xe8d96a,2);
{const c=document.createElement('canvas');c.width=32;c.height=224;const x=c.getContext('2d');for(let i=0;i<14;i++)for(let j=0;j<2;j++){x.fillStyle=(i+j)%2?'#fff':'#111';x.fillRect(j*16,i*16,16,16)}
 const t=new THREE.CanvasTexture(c);t.magFilter=THREE.NearestFilter;const s=new THREE.Mesh(new THREE.PlaneGeometry(2.4,14).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:t,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-20}));
 s.position.set(Track.start.x,.05,Track.start.y);s.rotation.y=-Track.start.th;circ.add(s)}
// instanced scenery: edge posts + trees
const dm=new THREE.Object3D();
function inst(geo,mat,list,shadow,col){const m=new THREE.InstancedMesh(geo,mat,list.length);list.forEach((p,i)=>{dm.position.set(p[0],p[1],p[2]);dm.scale.setScalar(p[3]||1);dm.updateMatrix();m.setMatrixAt(i,dm.matrix);if(col)m.setColorAt(i,col(i))});
 m.castShadow=!!shadow;circ.add(m);return m}
const pl=[],pr=[];for(let i=0;i<N;i+=3){const n=nrm(i),o=h+2;pl.push([P[i][0]+n[0]*o,.45,P[i][1]+n[1]*o]);pr.push([P[i][0]-n[0]*o,.45,P[i][1]-n[1]*o])}
const postW=M(0xffffff,{emissive:0x999999}),postR=M(0xff4040,{emissive:0x992222});inst(new THREE.BoxGeometry(.15,.9,.15),postW,pl);inst(new THREE.BoxGeometry(.15,.9,.15),postR,pr);
const tl=Track.trees.map(t=>[t[0],1.5*t[2],t[1],t[2]]),tr=Track.trees.map(t=>[t[0],4.4*t[2],t[1],t[2]]),tr2=Track.trees.map(t=>[t[0],6.6*t[2],t[1],t[2]*.72]),
 gcol=i=>{const a=Math.abs(Math.sin(i*12.9898)*43758.5453)%1;return new THREE.Color().setHSL(.3+a*.07,.5,.2+((a*7)%1)*.12)};
inst(new THREE.CylinderGeometry(.3,.4,3),M(0x4a3524,{roughness:1,metalness:0}),tl,true);
inst(new THREE.ConeGeometry(2.2,5.4,8),M(0xffffff,{roughness:1,metalness:0}),tr,true,gcol);inst(new THREE.ConeGeometry(2.2,4.6,8),M(0xffffff,{roughness:1,metalness:0}),tr2,true,gcol);
// car
const mk=()=>{
const carG=new THREE.Group(),body=new THREE.Group(),bodyM=M(0xc0392b,{roughness:.3,metalness:.6}),tailM=M(0x330000,{emissive:0x2a0404}),headM=M(0xfff6d8,{emissive:0xfff0c0});
const box=(w,hh,d,m,x,y,z,par)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,hh,d),m);o.position.set(x,y,z);(par||body).add(o);return o};
box(4.4,.62,1.86,bodyM,.1,.62,0);
// greenhouse: a box whose top face is pulled in (raked windscreen / rear window / sloped sides), body-coloured pillars + roof slab, trim details
const glassM=M(0x10151c,{roughness:.1,metalness:.9}),trimM=M(0x15171b,{roughness:.6,metalness:.3}),cabG=new THREE.BoxGeometry(1,1,1);
{const p=cabG.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)>0){p.setX(i,p.getX(i)*.62-.1);p.setZ(i,p.getZ(i)*.88)}cabG.computeVertexNormals()}
const cab=new THREE.Mesh(cabG,glassM);cab.scale.set(2.1,.6,1.6);cab.position.set(-.25,1.2,0);body.add(cab);
const roof=box(1.32,.07,1.42,bodyM,-.46,1.515,0),pillars=[];
for(const sz of[-1,1])for(const f of[[.8,.191],[-1.3,-1.111]]){const a=new V(f[0],.9,.8*sz),b=new V(f[1],1.5,.704*sz),d=new THREE.Vector3().subVectors(b,a),o=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,d.length(),6),bodyM);
 o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize());body.add(o);pillars.push(o)}
box(.14,.2,1.8,trimM,2.28,.42,0);box(.14,.2,1.8,trimM,-2.12,.42,0);box(.06,.14,.9,trimM,2.31,.64,0);box(.14,.1,.22,bodyM,.45,1.02,.98);box(.14,.1,.22,bodyM,.45,1.02,-.98);
for(const z of[-.55,.55]){const e=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.16,10).rotateZ(Math.PI/2),M(0x8a8f99,{roughness:.3,metalness:.9}));e.position.set(-2.2,.36,z);body.add(e)}
box(.08,.18,.5,tailM,-2.1,.8,.6);box(.08,.18,.5,tailM,-2.1,.8,-.6);box(.08,.2,.4,headM,2.3,.75,.62);box(.08,.2,.4,headM,2.3,.75,-.62);
const sw=new THREE.Group();sw.position.set(.7,1.0,.42);sw.add(new THREE.Mesh(new THREE.TorusGeometry(.17,.022,8,20).rotateY(Math.PI/2),M(0x111111)),new THREE.Mesh(new THREE.BoxGeometry(.02,.03,.32),M(0x111111)));body.add(sw);
carG.add(body);scene.add(carG);
const tyreM=M(0x0a0a0b,{roughness:.9,metalness:0}),rimM=M(0xb8bcc4,{roughness:.3,metalness:.9}),wheels=[];
[[A,-.88,1],[A,.88,1],[-B,-.88,0],[-B,.88,0]].forEach(w=>{const piv=new THREE.Group(),spin=new THREE.Group();piv.position.set(w[0],.32,w[1]);
 spin.add(new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.26,24).rotateX(Math.PI/2),tyreM),new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.28,12).rotateX(Math.PI/2),rimM),new THREE.Mesh(new THREE.BoxGeometry(.4,.05,.3),tyreM));
 piv.add(spin);carG.add(piv);wheels.push({piv,spin,f:w[2]})});
carG.traverse(o=>{if(o.isMesh)o.castShadow=true});envMats.push([bodyM,.4],[glassM,1],[rimM,.8]);if(envTex)envMats.forEach(m=>{m[0].envMap=envTex});
return{carG,body,bodyM,tailM,glassM,cab,roof,pillars,sw,wheels,rimM}};
const PL=mk(),{carG,body,bodyM,tailM,glassM,cab,roof,pillars,sw,wheels,rimM}=PL;
// opponent (multiplayer ghost): second car + its own headlights, hidden until a peer is connected
const GH=mk();GH.carG.visible=false;GH.sw.visible=false;const gLights=[-.6,.6].map(z=>{const l=new THREE.SpotLight(0xfff2d0,0,55,.55,.5,1);l.position.set(2.2,.8,z);l.target.position.set(60,0,z);GH.carG.add(l,l.target);return l});
const lights=[-.6,.6].map(z=>{const l=new THREE.SpotLight(0xfff2d0,2.4,55,.55,.5,1);l.position.set(2.2,.8,z);l.target.position.set(60,0,z);carG.add(l,l.target);return l});
const under=new THREE.PointLight(0x8899cc,.7,14);under.position.set(0,3,0);carG.add(under);
// skid marks: ring buffer of ground quads
const SN=3000,sp=new Float32Array(SN*12),sg=new THREE.BufferGeometry(),si=[];for(let i=0;i<SN;i++){const k=i*4;si.push(k,k+1,k+2,k,k+2,k+3)}
sg.setAttribute('position',new THREE.BufferAttribute(sp,3));sg.setIndex(si);
const sm=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-24}));sm.frustumCulled=false;scene.add(sm);let sk=0;
function skid(x1,y1,x2,y2){const dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy)||1,nx=-dy/l*.14,nz=dx/l*.14;
 sp.set([x1+nx,.07,y1+nz,x1-nx,.07,y1-nz,x2-nx,.07,y2-nz,x2+nx,.07,y2+nz],(sk++%SN)*12);sg.attributes.position.needsUpdate=true}
const clear=()=>{sp.fill(0);sk=0;sg.attributes.position.needsUpdate=true;if(typeof smk!=='undefined')smk.clear()};
// per-car look: paint colour, slight body proportions, open-top roadster
function setCarOn(o,s,ci){const pc=Cars.paints[ci%Cars.paints.length],b=s.body||[1,1,1];o.open=s.roof===false;o.bodyM.color.setHex(pc[1]);o.body.scale.set(b[0],b[1],b[2]);o.roof.visible=!o.open;o.pillars.forEach(p=>p.visible=!o.open);o.cab.scale.y=o.open?.27:.6;o.cab.position.y=o.open?1.035:1.2}
const setCar=(s,ci)=>setCarOn(PL,s,ci),setGhost=(s,ci)=>setCarOn(GH,s,ci);
// opponent car: eased towards the last network packet (extrapolated by its velocity), wheels / brake lights from the packet
const gs={x:0,y:0,th:0,fr:0,init:false};
function ghost(p,dt){const g=GH.carG;if(!p){g.visible=false;gs.init=false;gLights.forEach(l=>l.intensity=0);return}
 const age=Math.min(.25,(performance.now()-p.at)/1e3),ca=Math.cos(p.th),sa=Math.sin(p.th),tx=p.x+(p.vx*ca-p.vy*sa)*age,ty=p.y+(p.vx*sa+p.vy*ca)*age;
 if(!gs.init||Math.hypot(tx-gs.x,ty-gs.y)>30){gs.x=tx;gs.y=ty;gs.th=p.th;gs.init=true}
 const f=Math.min(1,dt*14);gs.x+=(tx-gs.x)*f;gs.y+=(ty-gs.y)*f;gs.th+=Math.atan2(Math.sin(p.th-gs.th),Math.cos(p.th-gs.th))*f;
 g.visible=true;g.position.set(gs.x,0,gs.y);g.rotation.y=-gs.th;gs.fr-=p.vx/.32*dt;
 GH.wheels.forEach(w=>{w.piv.rotation.y=w.f?-p.del:0;w.spin.rotation.z=gs.fr});GH.tailM.emissive.setHex(p.brk?0xff2a2a:0x2a0404);
 gLights.forEach(l=>l.intensity=2.4*(1-sst(.35,.95,k)));GH.roof.visible=!GH.open;GH.pillars.forEach(q=>q.visible=!GH.open)}
const _sv=new V();function toScreen(x,y,h){_sv.set(x,h,y).project(cam);return _sv.z>1?null:[(_sv.x+1)/2*innerWidth,(1-_sv.y)/2*innerHeight]}
// tyre smoke / dust: pool of camera-facing soft sprites (grey on tarmac, tan on grass), tinted by the light level
const smk=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,.7)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);
 const tex=new THREE.CanvasTexture(c),n=220,ps=[];let i=0;
 for(let j=0;j<n;j++){const m=new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,opacity:0}),sp=new THREE.Sprite(m);sp.visible=false;scene.add(sp);ps.push({sp,m,life:0,max:1,vx:0,vy:0,vz:0,s0:1,a:0,col:0xffffff})}
 return{emit(x,y,vx,vy,col,size,alpha){const p=ps[i++%n];p.life=p.max=.9+Math.random()*.6;p.sp.position.set(x,.25,y);p.vx=vx+(Math.random()-.5)*.8;p.vz=vy+(Math.random()-.5)*.8;p.vy=.6+Math.random()*.6;p.s0=size;p.a=alpha;p.col=col;p.sp.visible=true},
 clear(){ps.forEach(p=>{p.life=0;p.sp.visible=false})},
 update(dt,bright){for(const p of ps){if(p.life<=0)continue;p.life-=dt;if(p.life<=0){p.sp.visible=false;continue}const t=1-p.life/p.max;
  p.sp.position.x+=p.vx*dt;p.sp.position.z+=p.vz*dt;p.sp.position.y+=p.vy*dt*(1-t);p.vx*=1-dt*1.5;p.vz*=1-dt*1.5;
  const s=p.s0*(1+2.2*t);p.sp.scale.set(s,s,1);p.m.opacity=p.a*(1-t)*(1-t);p.m.color.setHex(p.col).multiplyScalar(.2+.8*bright)}}}})();
let camA=0,fr=0,rr=0,mA=2.4;
function draw(c,S,dt){
 const tg=+S.day||0;if(k<0)k=tg;else k+=Math.max(-dt/2,Math.min(dt/2,tg-k));if(k!==kApplied)applyTime();
 carG.position.set(c.x,0,c.y);carG.rotation.y=-c.th;
 body.rotation.z+=(.005*c.axf-body.rotation.z)*.15;body.rotation.x+=(-.006*c.vx*c.r-body.rotation.x)*.15;  // squat/dive + body roll
 fr-=c.vx/.32*dt;rr-=c.wr*dt;wheels.forEach(w=>{w.piv.rotation.y=w.f?-c.del:0;w.spin.rotation.z=w.f?fr:rr});
 tailM.emissive.setHex(S.brk>.1?0xff2a2a:0x2a0404);
 lights.forEach(l=>{l.intensity=lm*(S.dip?4*(1-.7*k):2.4*(1-sst(.35,.95,k)));l.distance=S.dip?150:55;l.angle=S.dip?.26:.55});
 sw.rotation.x=c.del*3;sw.visible=!!S.cockpit&&!S.menu;const cp0=!!S.cockpit&&!S.menu;bodyM.roughness=cp0?.8:.3;roof.visible=!PL.open&&!cp0;pillars.forEach(p=>p.visible=!PL.open&&!cp0); // rougher paint in cockpit view: no sun glare on the bonnet
 carG.updateMatrixWorld(true);
 if(S.menu){const gg=S.menuCam==='garage';mA+=dt*(gg?.5:.22);const r=gg?6.6:7.8,sh=2.4,cx=Math.cos(mA),cz=Math.sin(mA); // showroom orbit, car sits right of the menu panel
  cam.position.set(c.x+cx*r,gg?1.7:2.1,c.y+cz*r);cam.lookAt(c.x-cz*sh,.75,c.y+cx*sh);cam.fov=gg?38:42}
 else if(S.cockpit){cam.position.copy(body.localToWorld(new V(-.1,1.2,.42)));cam.lookAt(body.localToWorld(new V(30,1.15,.42)));cam.fov=75}
 else{camA+=(((c.th-camA+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI)*Math.min(1,dt*4);const fx=Math.cos(camA),fz=Math.sin(camA);
  cam.position.set(c.x-fx*7.5,2.9,c.y-fz*7.5);cam.lookAt(c.x+fx*6,1,c.y+fz*6);cam.fov=62+Math.min(Math.abs(c.vx)/60,1)*12}
 if(c.shake>0&&!S.menu){const q=c.shake*c.shake*.5;cam.position.x+=(Math.random()-.5)*q;cam.position.y+=(Math.random()-.5)*q;cam.position.z+=(Math.random()-.5)*q} // crash shake
 cam.updateProjectionMatrix();
 // sky follows the camera; sun shadow follows the car
 const cp=cam.position;dome.position.copy(cp);stars.position.copy(cp);hillF.position.set(cp.x,0,cp.z);hillN.position.set(cp.x,0,cp.z);clouds.position.set(cp.x,0,cp.z);clouds.rotation.y+=dt*.004;
 if(sun.intensity>.02)sunFollow(c.x,c.y);
 smk.update(dt,k);if(curMap&&curMap.gfx&&curMap.gfx.update)curMap.gfx.update(dt,cp,k);R.render(scene,cam)}
// graphics quality (Settings > Graphics): resolution, shadows, headlight count, view distance. Antialiasing is fixed at start (needs a page reload).
let dynK=1;   // dynamic-resolution factor (main.js lowers it when frames get slow, raises it again when there is headroom)
function setDyn(f){if(f===dynK)return;dynK=f;const q=Cfg.q();R.setPixelRatio(Math.min(q.pr,devicePixelRatio||1)*q.scale*dynK);rs()}   // cheap: only resizes the canvas, no shader recompiles
function applyQuality(){const q=Cfg.q();R.setPixelRatio(Math.min(q.pr,devicePixelRatio||1)*q.scale*dynK);rs();
 R.shadowMap.enabled=!!q.map;R.shadowMap.type=q.map>=2048?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;sun.castShadow=!!q.map;
 if(q.map&&sun.shadow.mapSize.x!==q.map){sun.shadow.mapSize.set(q.map,q.map);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
 fogK=q.far;cam.far=600*q.far;cam.updateProjectionMatrix();lm=q.spots<2?1.7:1;lights[1].visible=gLights[1].visible=q.spots>1;
 kApplied=-9;scene.traverse(o=>{if(o.material)[].concat(o.material).forEach(m=>m.needsUpdate=true)})}
applyQuality();
// api handed to map renderers (citygfx.js): they add their meshes to their own group and get time(k) / update(dt,camPos,k) callbacks
const api={THREE,scene,R,cam,M,lc,sst,Q:()=>Cfg.q(),env:()=>envTex};
function setMap(m){curMap=m;const other=m.id!=='circuit';circ.visible=!other;
 if(other&&!m.gfx&&typeof CityGfx!=='undefined')m.gfx=CityGfx.build(api,m);
 for(const id in Maps){const o=Maps[id];if(o.gfx)o.gfx.group.visible=o===m}
 hillF.visible=hillN.visible=true;kApplied=-9;clear()}
return{applyQuality,setDyn,dyn:()=>dynK,setMap,api,draw,skid,clear,setCar,setGhost,ghost,toScreen,smoke:smk.emit,snapTime(v){k=v;applyTime()}}})();
