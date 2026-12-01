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
let shN=0,fogK=1,lm=1,k=-1,kApplied=-9,envTex=null,wx=0,wxA=0;   // wx: weather 0 clear .. 1 rain (eased toward Cfg.rain)
const envMats=[],T1=new V(),T2=new V(),T3=new V();
// reflections: bake the day sky once into an environment map used only by the car's glossy materials
try{const es=new THREE.Scene(),m=new THREE.Mesh(new THREE.SphereGeometry(50,32,20),skyM.clone());es.add(m);const u=m.material.uniforms;
 u.top.value.setHex(PAL.top[1]);u.hor.value.setHex(PAL.hor[1]);u.gnd.value.setHex(PAL.gnd[1]);u.sunD={value:new V(SB.x,.58,SB.z).normalize()};u.sunA.value=.25;u.moonA.value=0;
 const pm=new THREE.PMREMGenerator(R);envTex=pm.fromScene(es,.02).texture;pm.dispose()}catch(e){envTex=null}
const CH=new THREE.Color();
function applyTime(){const ev=(a)=>lc(a[0],a[1],k),sy=-.25+.83*k,hz=1-Math.abs(2*k-1); // hz: peaks mid-transition -> orange horizon glow
 sunDir.set(SB.x,sy,SB.z).normalize();moonDir.set(-.5,.55-.8*k,.45).normalize();
 const hor=ev(PAL.hor).lerp(new THREE.Color(0xf29a5c),hz*.5),sc=lc(0xff9d5a,0xfff1d6,sst(.2,.9,k));
 if(wx>.002)hor.lerp(CH.set(k>.5?0x8f969d:0x1b2026),.6*wx);   // rain: grey overcast horizon
 skyU.top.value.copy(ev(PAL.top));if(wx>.002)skyU.top.value.lerp(CH.set(k>.5?0x6d757d:0x0d1115),.65*wx);skyU.hor.value.copy(hor);skyU.gnd.value.copy(ev(PAL.gnd));skyU.sunA.value=sst(0,.35,k);skyU.sunC.value.copy(sc);skyU.moonA.value=1-sst(0,.5,k);
 scene.background.copy(hor);scene.fog.color.copy(hor);scene.fog.near=35+35*k;scene.fog.far=(320+200*k)*fogK;
 if(curMap&&curMap.id==='city'){scene.fog.color.lerp(CH.set(k>.5?0xcfc8bb:0x3a2c1e),.12+.12*(1-k));scene.fog.near=20+25*k;scene.fog.far=(290+170*k)*fogK}
 if(wx>.002){scene.fog.color.lerp(CH.set(k>.5?0x8f969d:0x1b2026),.5*wx);scene.fog.near*=1-.4*wx;scene.fog.far*=1-.35*wx}   // rain: closer, greyer fog   // C7.4 city haze: dusty grey by day, warm light-pollution glow at night, closer than the open circuit
 hemi.color.copy(ev(PAL.hemiS));hemi.groundColor.copy(ev(PAL.hemiG));hemi.intensity=.5+.2*k;
 moon.intensity=.3*(1-sst(0,.6,k));moon.position.copy(moonDir).multiplyScalar(100);sun.intensity=1.75*sst(.2,.85,k)*(1-.65*wx);sun.color.copy(sc);R.shadowMap.autoUpdate=sun.intensity>.02;
 under.intensity=.7*(1-k);hillFM.color.copy(ev(PAL.hillF)).lerp(hor,.25);hillNM.color.copy(ev(PAL.hillN)).lerp(hor,.12);
 stars.material.opacity=1-sst(0,.4,k);stars.visible=k<.45;cloudM.opacity=Math.min(1,sst(.15,.8,k)*.9+.5*wx);clouds.visible=k>.15;cloudM.color.set(0xffffff).lerp(new THREE.Color(0xffa27a),hz*.75);
 gnd.material.color.setScalar((.6+.4*k)*(1-.2*wx));postW.emissiveIntensity=postR.emissiveIntensity=1-.85*k;envMats.forEach(m=>m[0].envMapIntensity=k*k*m[1]);if(curMap&&curMap.gfx&&curMap.gfx.time)curMap.gfx.time(k);kApplied=k}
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
const ribM=[];   // circuit road materials (wet in rain)
function ribbon(o1,o2,layer,col,every){const pos=[],cl=[],idx=[];let k=0;
 for(let i=0;i<N;i++){if(every&&Math.floor(i/every)%2)continue;const j=(i+1)%N,a=nrm(i),b=nrm(j),c=new THREE.Color(col(i));
  [[P[i],a,o1],[P[i],a,o2],[P[j],b,o2],[P[j],b,o1]].forEach(q=>{pos.push(q[0][0]+q[1][0]*q[2],.01*layer,q[0][1]+q[1][1]*q[2]);cl.push(c.r,c.g,c.b)});idx.push(k,k+1,k+2,k,k+2,k+3);k+=4}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cl,3));
 g.setAttribute('normal',new THREE.Float32BufferAttribute(pos.map((v,i)=>i%3==1?1:0),3));g.setIndex(idx);
 const m=M(0xffffff,{vertexColors:true,roughness:.85,metalness:0,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-layer,polygonOffsetUnits:-layer*4});const rm=new THREE.Mesh(g,m);rm.receiveShadow=true;circ.add(rm);ribM.push(m)}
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
// s20 P6: shared wheel geometry (built once for all cars): tyre with tread ring, 5-spoke rim + barrel + lip, brake disc + caliper. 3 meshes per wheel, same as before.
const mergeG=(list)=>{const P=[],Nn=[];for(const[g,m]of list){const q=g.index?g.toNonIndexed():g;q.applyMatrix4(m);q.computeVertexNormals();P.push(q.attributes.position.array);Nn.push(q.attributes.normal.array)}
 const n=P.reduce((a,b)=>a+b.length,0),pp=new Float32Array(n),nn=new Float32Array(n);let o=0;for(let i=0;i<P.length;i++){pp.set(P[i],o);nn.set(Nn[i],o);o+=P[i].length}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pp,3));g.setAttribute('normal',new THREE.BufferAttribute(nn,3));return g};
const WG=(()=>{const I=new THREE.Matrix4(),Rx=new THREE.Matrix4().makeRotationX(Math.PI/2),T=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z),Rz=a=>new THREE.Matrix4().makeRotationZ(a),mul=(...m)=>m.reduce((a,b)=>a.clone().multiply(b));
 const tyre=mergeG([[new THREE.CylinderGeometry(.32,.32,.26,28),Rx],[new THREE.CylinderGeometry(.285,.285,.285,28),Rx]]);   // sidewall step gives the tyre a visible shoulder
 const rl=[];for(const z of[-.15,.15])rl.push([new THREE.CylinderGeometry(.225,.225,.035,24,1,true),mul(T(0,0,z),Rx)]);   // rim lip rings (open, so the spokes show)
 rl.push([new THREE.CylinderGeometry(.2,.2,.3,20,1,true),Rx]);
 for(const z of[-.155,.155])for(let i=0;i<5;i++)rl.push([new THREE.BoxGeometry(.2,.055,.022),mul(Rz(i*Math.PI*2/5),T(.115,0,0),T(0,0,z))]);
 for(const z of[-.162,.162])rl.push([new THREE.CylinderGeometry(.05,.05,.03,10),mul(T(0,0,z),Rx)]);   // hub cap
 const rim=mergeG(rl);
 const disc=mergeG([[new THREE.CylinderGeometry(.205,.205,.012,20),mul(T(0,0,.146),Rx)],[new THREE.CylinderGeometry(.205,.205,.012,20),mul(T(0,0,-.146),Rx)],[new THREE.BoxGeometry(.1,.1,.03),T(.14,.07,.165)],[new THREE.BoxGeometry(.1,.1,.03),T(.14,.07,-.165)]]);   // dark filler between the spokes + brake caliper
 return{tyre,rim,disc}})();
// car
const mk=()=>{
const carG=new THREE.Group(),body=new THREE.Group(),bodyM=M(0xc0392b,{roughness:.3,metalness:.6}),tailM=M(0x330000,{emissive:0x2a0404}),headM=M(0xfff6d8,{emissive:0xfff0c0});
const box=(w,hh,d,m,x,y,z,par,sg)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,hh,d,...(sg||[1,1,1])),m);o.position.set(x,y,z);(par||body).add(o);return o};
const glassM=M(0x10151c,{roughness:.1,metalness:.9,transparent:true,opacity:.62,depthWrite:false}),bodyD=M(0xc0392b,{roughness:.3,metalness:.6}),brokenM=M(0x2a2d33,{roughness:.5,metalness:.4}),bd=CarBody.make(THREE,{A,B,mat:bodyD,glass:glassM,body,scene});   // s20: lofted, dentable body (damage.js) replaces the old box; bodyD = its paint material
// greenhouse: a box whose top face is pulled in (raked windscreen / rear window / sloped sides), body-coloured pillars + roof slab, trim details
const trimM=M(0x15171b,{roughness:.6,metalness:.3}),cabG=new THREE.BoxGeometry(1,1,1,6,3,6);
{const p=cabG.attributes.position;for(let i=0;i<p.count;i++){const f=p.getY(i)+.5;p.setX(i,p.getX(i)*(1-.38*f)-.1*f);p.setZ(i,p.getZ(i)*(1-.12*f))}cabG.computeVertexNormals()}   // s24: segmented so the glass can crumple (same shape as before: linear taper)
const cab=new THREE.Mesh(cabG,glassM);cab.scale.set(2.1,.68,1.6);cab.position.set(-.25,1.19,0);body.add(cab);
const roof=box(1.32,.07,1.42,bodyM,-.46,1.515,0,null,[6,1,6]),pillars=[];
for(const sz of[-1,1])for(const f of[[.8,.191],[-.145,-.395],[-1.3,-1.111]]){const a=new V(f[0],.85,.8*sz),b=new V(f[1],1.52,.704*sz),d=new THREE.Vector3().subVectors(b,a),o=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,d.length(),8,6),bodyM);
 o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize());body.add(o);pillars.push(o)}
const lipF=box(.24,.2,1.6,trimM,2.27,.42,0,null,[1,2,16]),lipR=box(.22,.2,1.6,trimM,-2.09,.42,0,null,[1,2,16]),grT=box(.06,.14,.7,trimM,2.285,.64,0,null,[1,2,8]),exh=[];const mirR=box(.14,.1,.22,bodyM,.45,1.02,.87),mirL=box(.14,.1,.22,bodyM,.45,1.02,-.87);
for(const z of[-.55,.55]){const e=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.16,10).rotateZ(Math.PI/2),M(0x8a8f99,{roughness:.3,metalness:.9}));e.position.set(-2.2,.36,z);body.add(e);exh.push(e)}
const tlR=box(.08,.18,.5,tailM,-2.06,.74,.45),tlL=box(.08,.18,.5,tailM,-2.06,.74,-.45),hlR=box(.08,.2,.4,headM,2.27,.68,.5),hlL=box(.08,.2,.4,headM,2.27,.68,-.5);
// s22 P6: shaped lamps (same 4 meshes, so no extra draw calls): swept, bevelled headlight lenses + wrap-around tail-light strips (shared geometry, built once)
{const LG=mk.lg||(mk.lg=(()=>{const mkL=(pts,dep,bev,sg)=>{const sh=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0]*sg,p[1])));const g=new THREE.ExtrudeGeometry(sh,{depth:dep,bevelEnabled:true,bevelSize:bev,bevelThickness:bev,bevelSegments:2,curveSegments:1});g.translate(0,0,-dep/2);
  g.applyMatrix4(new THREE.Matrix4().set(0,1,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,1));g.computeVertexNormals();return g},   // shape x,y -> car z,x ; extrusion -> car y
 H=[[-.2,.04],[.1,.065],[.24,.0],[.25,-.07],[-.2,-.08]],Tl=[[-.27,-.06],[.18,-.07],[.28,.0],[.29,.09],[-.27,.09]];   // plan outlines (z offset, x offset): outer corner swept back (head) / wrapped round (tail)
 return{hR:mkL(H,.1,.025,1),hL:mkL(H,.1,.025,-1),tR:mkL(Tl,.1,.02,1),tL:mkL(Tl,.1,.02,-1)}})());
 for(const[m,g]of[[hlR,LG.hR],[hlL,LG.hL],[tlR,LG.tR],[tlL,LG.tL]]){m.geometry.dispose();m.geometry=g}}
// s22 P6/P7: side skirts (body colour) + chrome trim (grille bars, boot bar, door handles), each ONE merged mesh (+2 draw calls per car)
{const T=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z),sx=(A-B)/2,sl=A+B-1.0,chromeM=M(0xd7dbe2,{roughness:.15,metalness:.95});
 const sk=new THREE.Mesh(mergeG([[new THREE.BoxGeometry(sl,.17,.33,24,2,1),T(sx,.415,.765)],[new THREE.BoxGeometry(sl,.17,.33,24,2,1),T(sx,.415,-.765)]]),bodyM);sk.userData.ns=1;body.add(sk);bd.def(sk);   // ns = no shadow (saves a call in the shadow pass)
 const ch=new THREE.Mesh(mergeG([[new THREE.BoxGeometry(.05,.03,.8,1,1,8),T(2.30,.585,0)],[new THREE.BoxGeometry(.05,.03,.8,1,1,8),T(2.30,.69,0)],[new THREE.BoxGeometry(.05,.03,.5,1,1,6),T(-2.11,.7,0)],  [new THREE.BoxGeometry(.24,.035,.05,4,1,1),T(-.3,.8,.915)],[new THREE.BoxGeometry(.24,.035,.05,4,1,1),T(-.3,.8,-.915)]]),chromeM);ch.userData.ns=1;body.add(ch);bd.def(ch);envMats.push([chromeM,.9]);
 {const lc=new THREE.Mesh(new THREE.BoxGeometry(.05,.03,1.5,1,1,12),chromeM);lc.position.set(.115,.01,0);lc.userData.ns=1;lipF.add(lc);bd.def(lc)}}   // s25: the chrome strip on the front lip is a CHILD of the lip, so it tilts / breaks off / flies with it
bd.part(lipF,'lip');bd.part(lipR,'lip');bd.part(mirR,'mirror');bd.part(mirL,'mirror');
// s24: every part follows the crush field (body.js CarBody.def) so nothing stays floating when the body crumples
for(const m of[lipF,lipR,grT,mirR,mirL,...exh])bd.def(m);for(const m of[cab,roof,...pillars])bd.def(m,false,.35);   // safety cell: the cabin only gives a little unless the roof itself is hit
for(const m of[hlR,hlL,tlR,tlL])bd.def(m,true);   // s25: this line used to sit inside the comment above, so the lamps never followed the crush
for(const[m,mt,i]of[[hlR,headM,1],[hlL,headM,0],[tlR,tailM,1],[tlL,tailM,0]])bd.part(m,'light',p=>{p.m.material=brokenM;if(mt===headM)bd.hl[i]=0},p=>{p.m.material=mt});   // broken light: dark shards + that headlight's spot goes out
// s20 P7/P6: interior (dash, two seats + rear bench, merged into ONE mesh) seen through tinted, slightly see-through glass; hidden in cockpit view
const inM=M(0x23252b,{roughness:.9,metalness:0}),inter=(()=>{const T=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z),Rz=a=>new THREE.Matrix4().makeRotationZ(a),L=[];
 L.push([new THREE.BoxGeometry(.32,.16,1.5),T(.62,.95,0)]);L.push([new THREE.BoxGeometry(.12,.1,1.4),T(.52,1.05,0)]);   // dashboard + hood of the dials
 for(const z of[-.42,.42]){L.push([new THREE.BoxGeometry(.5,.12,.46),T(-.05,.74,z)]);L.push([new THREE.BoxGeometry(.1,.5,.44),Rz(.12).setPosition(-.33,1.02,z)]);L.push([new THREE.BoxGeometry(.1,.14,.3),T(-.36,1.34,z)])}   // seats: base, back, headrest
 L.push([new THREE.BoxGeometry(.5,.12,1.4),T(-.85,.74,0)]);L.push([new THREE.BoxGeometry(.1,.46,1.4),Rz(.1).setPosition(-1.1,1.0,0)]);   // rear bench
 const m=new THREE.Mesh(mergeG(L),inM);body.add(m);return m})();
const spoil=new THREE.Group();{const pl=new THREE.Mesh(new THREE.BoxGeometry(.42,.035,1.5),bodyM),ep=[-.75,.75].map(z=>{const e=new THREE.Mesh(new THREE.BoxGeometry(.46,.12,.025),trimM);e.position.set(0,.03,z);return e}),po=[-.5,.5].map(z=>{const e=new THREE.Mesh(new THREE.BoxGeometry(.06,.24,.06),trimM);e.position.set(.05,-.12,z);return e});pl.rotation.z=.12;spoil.add(pl,...ep,...po);spoil.position.set(-1.9,1.0,0);spoil.visible=false;body.add(spoil);bd.follow(-1.9,1.0,0,(x,y,z)=>{spoil.position.x=-1.9+x;spoil.position.z=z})}
const sw=new THREE.Group();sw.position.set(.7,1.0,.42);sw.add(new THREE.Mesh(new THREE.TorusGeometry(.17,.022,8,20).rotateY(Math.PI/2),M(0x111111)),new THREE.Mesh(new THREE.BoxGeometry(.02,.03,.32),M(0x111111)));body.add(sw);
carG.add(body);scene.add(carG);
const tyreM=M(0x0a0a0b,{roughness:.9,metalness:0}),rimM=M(0xb8bcc4,{roughness:.3,metalness:.9}),discM=M(0x3a3d44,{roughness:.5,metalness:.8}),wheels=[];
[[A,-.88,1],[A,.88,1],[-B,-.88,0],[-B,.88,0]].forEach(w=>{const piv=new THREE.Group(),spin=new THREE.Group();piv.position.set(w[0],.32,w[1]);
 spin.add(new THREE.Mesh(WG.tyre,tyreM),new THREE.Mesh(WG.rim,rimM),new THREE.Mesh(WG.disc,discM));
 piv.add(spin);carG.add(piv);const wo={piv,spin,f:w[2],dy:0};wheels.push(wo);const sd=w[1]>0?1:-1;
 bd.follow(w[0],.32,w[1],(x,y,z)=>{piv.position.x=w[0]+Math.max(-.6,Math.min(.6,x*.9));piv.position.z=w[1]+Math.max(-.35,Math.min(.35,z*.9));wo.dy=Math.max(-.45,Math.min(.45,x*.4*sd-z*.5*sd))})});   // s24: crushed corners push the wheel back / knock it out of line
carG.traverse(o=>{if(o.isMesh)o.castShadow=!o.userData.ns});envMats.push([bodyM,.4],[bodyD,.4],[glassM,1],[rimM,.8]);if(envTex)envMats.forEach(m=>{m[0].envMap=envTex});
return{carG,body,bodyM,bodyD,bd,spoil,inter,tailM,glassM,cab,roof,pillars,sw,wheels,rimM}};
const PL=mk(),{carG,body,bodyM,bodyD,bd,spoil,inter,tailM,glassM,cab,roof,pillars,sw,wheels,rimM}=PL;
// opponent (multiplayer ghost): second car + its own headlights, hidden until a peer is connected
const GH=mk();GH.carG.visible=false;GH.sw.visible=false;const gLights=[-.6,.6].map(z=>{const l=new THREE.SpotLight(0xfff2d0,0,55,.55,.5,1);l.position.set(2.2,.8,z);l.target.position.set(60,0,z);GH.carG.add(l,l.target);return l});
const lights=[-.6,.6].map(z=>{const l=new THREE.SpotLight(0xfff2d0,2.4,55,.55,.5,1);l.position.set(2.2,.8,z);l.target.position.set(60,0,z);carG.add(l,l.target);return l});
const under=new THREE.PointLight(0x8899cc,.7,14);under.position.set(0,3,0);carG.add(under);
// skid marks: ring buffer of ground quads
const SN=3000,sp=new Float32Array(SN*12),sg=new THREE.BufferGeometry(),si=[];for(let i=0;i<SN;i++){const k=i*4;si.push(k,k+1,k+2,k,k+2,k+3)}
sg.setAttribute('position',new THREE.BufferAttribute(sp,3));sg.setIndex(si);
const sm=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-24}));sm.frustumCulled=false;scene.add(sm);let sk=0;
function skid(x1,y1,x2,y2,z){const dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy)||1,nx=-dy/l*.14,nz=dx/l*.14,yy=.07+(z||0);
 sp.set([x1+nx,yy,y1+nz,x1-nx,yy,y1-nz,x2-nx,yy,y2-nz,x2+nx,yy,y2+nz],(sk++%SN)*12);sg.attributes.position.needsUpdate=true}
const clear=()=>{sp.fill(0);sk=0;sg.attributes.position.needsUpdate=true;if(typeof smk!=='undefined')smk.clear()};
// per-car look: paint colour, slight body proportions, open-top roadster
function setCarOn(o,s,ci){const pc=Cars.paints[ci%Cars.paints.length],b=s.body||[1,1,1];o.open=s.roof===false;o.bodyM.color.setHex(pc[1]);o.bodyD.color.setHex(pc[1]);o.body.scale.set(b[0],b[1],b[2]);o.bd.sc=[b[0],b[1],b[2]];o.bd.repair();o.spoil.visible=!!s.spoiler;if(s.spoiler){o.spoil.scale.set(1,s.spoiler>1?1:.55,1);o.spoil.position.y=s.spoiler>1?1.0:.9}o.roof.visible=!o.open;o.pillars.forEach(p=>p.visible=!o.open);o.cab.scale.y=o.open?.32:.68;o.cab.position.y=o.open?1.01:1.19;o.bd.rebase()}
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
 return{emit(x,y,vx,vy,col,size,alpha,z){const p=ps[i++%n];p.life=p.max=.9+Math.random()*.6;p.sp.position.set(x,.25+(z||0),y);p.vx=vx+(Math.random()-.5)*.8;p.vz=vy+(Math.random()-.5)*.8;p.vy=.6+Math.random()*.6;p.s0=size;p.a=alpha;p.col=col;p.sp.visible=true},
 clear(){ps.forEach(p=>{p.life=0;p.sp.visible=false})},
 update(dt,bright){for(const p of ps){if(p.life<=0)continue;p.life-=dt;if(p.life<=0){p.sp.visible=false;continue}const t=1-p.life/p.max;
  p.sp.position.x+=p.vx*dt;p.sp.position.z+=p.vz*dt;p.sp.position.y+=p.vy*dt*(1-t);p.vx*=1-dt*1.5;p.vz*=1-dt*1.5;
  const s=p.s0*(1+2.2*t);p.sp.scale.set(s,s,1);p.m.opacity=p.a*(1-t)*(1-t);p.m.color.setHex(p.col).multiplyScalar(.2+.8*bright)}}}})();
let camA=0,fr=0,rr=0,mA=2.4,dmgT=0;
// ---- weather (C9.4): rain streaks. One LineSegments (2 verts per drop); the fall + wrap-around-camera happen in the vertex shader, so the CPU only sets 3 uniforms per frame.
const rainU={uA:{value:0},uT:{value:0},uC:{value:new V()},uCol:{value:new THREE.Color(0xaab4c0)}};
const rain=(()=>{const q=Cfg.q(),N=q.far<.9?380:q.far<1?650:950,pos=new Float32Array(N*6),ee=new Float32Array(N*2);
 for(let i=0;i<N;i++){const x=Math.random(),y=Math.random(),z=Math.random();for(let j=0;j<2;j++){pos.set([x,y,z],i*6+j*3);ee[i*2+j]=j}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('e',new THREE.BufferAttribute(ee,1));
 const m=new THREE.ShaderMaterial({uniforms:rainU,transparent:true,depthWrite:false,fog:false,
  vertexShader:'uniform float uA,uT;uniform vec3 uC;attribute float e;varying float vA;void main(){const vec3 B=vec3(34.,22.,34.);vec3 a=position;'+
   'float x=(fract(a.x-uC.x/B.x)-.5)*B.x,z=(fract(a.z-uC.z/B.z)-.5)*B.z,y=fract(a.y-uT*13./B.y)*B.y;'+
   'vec3 w=vec3(uC.x+x,uC.y-3.+y,uC.z+z);w+=e*vec3(.3,1.45,.13);'+
   'float d=length(vec2(x,z))/(B.x*.5);vA=uA*(1.-smoothstep(.55,1.,d))*(e>.5?.25:1.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader:'uniform vec3 uCol;varying float vA;void main(){gl_FragColor=vec4(uCol,vA*.8);}'});
 const l=new THREE.LineSegments(g,m);l.frustumCulled=false;l.visible=false;l.renderOrder=5;scene.add(l);return l})();
const RGD=[.93,1.5,.7];   // s23: default roll-plane box (half-width, height, CG height); physics.js overrides per car in c.rg
function draw(c,S,dt){
 const tg=+S.day||0;if(k<0)k=tg;else k+=Math.max(-dt/2,Math.min(dt/2,tg-k));wx+=((Cfg.rain?1:0)-wx)*Math.min(1,dt*.45);if(Math.abs(wx-(Cfg.rain?1:0))<.004)wx=Cfg.rain?1:0;
 if(wx!==wxA){wxA=wx;kApplied=-9;rainU.uA.value=wx;for(const m of ribM)m.roughness=.85-.45*wx;if(ribM[0])ribM[0].color.setScalar(1-.3*wx);if(curMap&&curMap.gfx&&curMap.gfx.wet)curMap.gfx.wet(wx)}
 if(k!==kApplied)applyTime();
 const zc=c.z||0;carG.position.set(c.x,zc,c.y);carG.rotation.y=-c.th;carG.rotation.z=c.pz||0;
 {const ph=c.roll||0;carG.rotation.order='YZX';carG.rotation.x=ph;   // s22 rollover: rotate about the car's centre (0,.7,0), then lift so the lowest corner touches the ground
  if(ph){const rg=c.rg||RGD,s=Math.sin(ph),co=Math.cos(ph),a=-c.th,dy=rg[2]-rg[2]*co,dl=-rg[2]*s;let mn=1e9;for(const yy of[0,rg[1]])for(const zz of[-rg[0],rg[0]])mn=Math.min(mn,dy+yy*co-zz*s);carG.position.x+=dl*Math.sin(a);carG.position.z+=dl*Math.cos(a);carG.position.y=zc+dy-mn}}   // flyovers: car sits on the deck (c.z) and pitches with the ramp (c.pz)
 body.rotation.z+=(.005*c.axf-body.rotation.z)*.15;body.rotation.x+=(-.006*c.vx*c.r-body.rotation.x)*.15;  // squat/dive + body roll
 fr-=c.vx/.32*dt;rr-=c.wr*dt;wheels.forEach(w=>{w.piv.rotation.y=(w.f?-c.del:0)+(w.dy||0);w.spin.rotation.z=w.f?fr:rr});
 tailM.emissive.setHex(S.brk>.1?0xff2a2a:0x2a0404);
 lights.forEach((l,i)=>{l.intensity=bd.hl[i]*lm*(S.dip?4*(1-.7*k):2.4*(1-sst(.35,.95,k)));l.distance=S.dip?150:55;l.angle=S.dip?.26:.55});
 sw.rotation.x=c.del*3;sw.visible=!!S.cockpit&&!S.menu;const cp0=!!S.cockpit&&!S.menu;bodyM.roughness=bodyD.roughness=cp0?.8:.3;bodyD.emissiveIntensity=.05+.2*k;glassM.emissiveIntensity=bd.cracked*(.15+.45*k);inter.visible=!cp0;roof.visible=!PL.open&&!cp0;pillars.forEach(p=>p.visible=!PL.open&&!cp0); // rougher paint in cockpit view: no sun glare on the bonnet
 if(c.dq&&c.dq.length){if(!S.menu)for(const q of c.dq)bd.hit(q[0],q[1],q[2],q[3],c,q[4],q[5],q[7]||0,q[6],q[8]);c.dq.length=0}   // s20 damage events from physics.js (dent / scratch / cracks / loose parts)
 bd.flush(performance.now(),c);if(bd.deb.length)bd.update(dt);
 if(bd.z.f>.6&&c.run&&!S.menu&&Cfg.q().spots>1&&(dmgT-=dt)<=0){dmgT=.09-.05*Math.min(1,bd.z.f-.6);const ca=Math.cos(c.th),sa=Math.sin(c.th);smk.emit(c.x+ca*1.5,c.y+sa*1.5,c.vx*ca*.6+(Math.random()-.5),c.vx*sa*.6+(Math.random()-.5),0x555555,.7,.35+.25*Math.min(1,bd.z.f-.6),c.z)}   // wrecked front end: engine smoke
 carG.updateMatrixWorld(true);
 cam.up.set(0,1,0);
 // free look (input.js sets S.lookYaw / S.lookPitch by dragging): camera only. Eases back to the default view 1.2 s after release; menus reset it at once.
 if(S.menu){S.lookYaw=S.lookPitch=S.lookIdle=0}
 else if(S.lookHeld)S.lookIdle=0;
 else if(S.lookYaw||S.lookPitch){S.lookIdle+=dt;if(S.lookIdle>1.2){const q=1-Math.exp(-dt*4.5);S.lookYaw-=S.lookYaw*q;S.lookPitch-=S.lookPitch*q;if(Math.abs(S.lookYaw)<.003&&Math.abs(S.lookPitch)<.003)S.lookYaw=S.lookPitch=0}}
 const lkY=S.lookYaw||0,lkP=S.lookPitch||0;
 if(S.menu){const gg=S.menuCam==='garage';mA+=dt*(gg?.5:.22);const r=gg?6.6:7.8,sh=2.4,cx=Math.cos(mA),cz=Math.sin(mA); // showroom orbit, car sits right of the menu panel
  cam.position.set(c.x+cx*r,(gg?1.7:2.1)+zc,c.y+cz*r);cam.lookAt(c.x-cz*sh,.75+zc,c.y+cx*sh);cam.fov=gg?38:42}
 else if(S.cockpit){cam.position.copy(body.localToWorld(new V(-.1,1.2,.42)));if(c.roll)cam.up.copy(body.localToWorld(new V(-.1,2.2,.42))).sub(cam.position).normalize();{const y=Math.max(-2.6,Math.min(2.6,lkY)),p=Math.max(-.8,Math.min(.7,lkP)),cp=Math.cos(p);cam.lookAt(body.localToWorld(new V(-.1+30.1*cp*Math.cos(y),1.15+30*Math.sin(p),.42+30*cp*Math.sin(y))))}   // head turns (zeros = straight ahead)
  cam.fov=75}
 else{camA+=(((c.th-camA+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI)*Math.min(1,dt*4);const fx=Math.cos(camA),fz=Math.sin(camA);
  // orbit about the car: radius / elevation of the default view (7.5 m back, 1.9 m up) + the look offsets; the aim point slides from "6 m ahead" to "the car" as you orbit
  const R=7.737,e=Math.max(.03,Math.min(1.35,.2478-lkP)),h=camA+lkY,ce=Math.cos(e),m=Math.min(1,Math.hypot(lkY,lkP*1.5)/.4);
  cam.position.set(c.x-Math.cos(h)*R*ce,Math.max(.6+zc,1+zc+R*Math.sin(e)),c.y-Math.sin(h)*R*ce);cam.lookAt(c.x+fx*6*(1-m),1+zc,c.y+fz*6*(1-m));cam.fov=62+Math.min(Math.abs(c.vx)/60,1)*12}
 if(c.shake>0&&!S.menu){const q=c.shake*c.shake*.5;cam.position.x+=(Math.random()-.5)*q;cam.position.y+=(Math.random()-.5)*q;cam.position.z+=(Math.random()-.5)*q} // crash shake
 cam.updateProjectionMatrix();
 // sky follows the camera; sun shadow follows the car
 const cp=cam.position;dome.position.copy(cp);stars.position.copy(cp);hillF.position.set(cp.x,0,cp.z);hillN.position.set(cp.x,0,cp.z);clouds.position.set(cp.x,0,cp.z);clouds.rotation.y+=dt*.004;
 if(sun.intensity>.02){sunFollow(c.x,c.y);R.shadowMap.autoUpdate=!(Math.abs(c.vx)<5&&k===tg&&(shN++&1))}   // perf (s19b): crawling / parked + time of day settled -> re-render the shadow map every 2nd frame only (the map is texel-snapped, so nothing shifts)
 smk.update(dt,k);rain.visible=wx>.01;if(rain.visible){rainU.uT.value+=dt;rainU.uC.value.copy(cp);rainU.uCol.value.setHex(0xaab4c0).multiplyScalar(.3+.7*k)}
 if(curMap&&curMap.gfx&&curMap.gfx.update)curMap.gfx.update(dt,cp,k);R.render(scene,cam)}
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
const api={THREE,scene,R,cam,M,lc,sst,wx:()=>wx,Q:()=>Cfg.q(),env:()=>envTex,hills:{f:hillFM,n:hillNM}};
function setMap(m){curMap=m;kApplied=-9;const other=m.id!=='circuit';circ.visible=!other;
 if(other&&!m.gfx&&typeof CityGfx!=='undefined')m.gfx=CityGfx.build(api,m);
 for(const id in Maps){const o=Maps[id];if(o.gfx)o.gfx.group.visible=o===m}
 hillF.visible=hillN.visible=true;kApplied=-9;clear()}
return{applyQuality,setDyn,dyn:()=>dynK,setMap,api,draw,skid,clear,setCar,setGhost,ghost,toScreen,repair:()=>bd.repair(),dmg:()=>bd.pct(),hit:(lx,lz,p,t,hy,nx,ny,nz,wd)=>bd.hit(lx,lz,p,t,Car,hy,nx,ny,nz,wd),flushNow:()=>bd.flush(performance.now(),Car,true),flying:()=>bd.deb.filter(b=>!b.rest).length,debris:()=>bd.deb.map(b=>({k:b.p.kind,y:+b.m.position.y.toFixed(2),fy:b.fy,rest:b.rest,par:b.m.parent&&b.m.parent.type})),stepDeb:dt=>bd.update(dt),smoke:smk.emit,snapTime(v){k=v;applyTime()},snapWx(v){wx=v;wxA=-1},wx:()=>wx}})();
