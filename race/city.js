// City map DATA side (progress.md phase C2): road network + queries + mini-map. No graphics here (citygfx.js draws it).
// Everything is seeded -> the same city every time. Units = metres, x/y like the circuit (physics y = three.js z).
// Road = {id,type:'hwy'|'ramp'|'art'|'dia'|'loc'|'rab',w,closed,pts:[[x,y]..] (~10 m apart),name,len,bb:[x0,y0,x1,y1]}

// ---- C2.1 shared helpers (data + graphics): seeded RNG, value noise, fbm
const CityU=(()=>{
 function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
 const hash=(i,j,s)=>{let h=Math.imul(i|0,374761393)^Math.imul(j|0,668265263)^Math.imul(s|0,1274126177);h=Math.imul(h^h>>>13,1103515245);return((h^h>>>16)>>>0)/4294967296};
 const sm=t=>t*t*(3-2*t);
 function noise(x,y,s=0){const i=Math.floor(x),j=Math.floor(y),fx=sm(x-i),fy=sm(y-j),a=hash(i,j,s),b=hash(i+1,j,s),c=hash(i,j+1,s),d=hash(i+1,j+1,s);return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy}
 function fbm(x,y,s=0,o=3){let v=0,a=.5,f=1,n=0;for(let k=0;k<o;k++){v+=a*noise(x*f,y*f,s+k*17);n+=a;a*=.5;f*=2}return v/n}
 return{rng,hash,noise,fbm}})();

const City=(()=>{
const {rng,fbm}=CityU,R=rng(20261),TAU=Math.PI*2;
const TY={hwy:{w:28,name:'Ring Highway',rank:6},ramp:{w:8,name:'Ramp',rank:5},art:{w:15,name:'Avenue',rank:2},dia:{w:17,name:'Boulevard',rank:3},loc:{w:8.5,name:'Street',rank:1},rab:{w:11,name:'Roundabout',rank:4}};
const roads=[];let rid=0;
const norm=(x,y)=>{const l=Math.hypot(x,y)||1;return[x/l,y/l]};
function resample(p,step,closed){const out=[p[0].slice()];let acc=0,need=step;const n=closed?p.length:p.length-1;
 for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);let d=0;
  while(acc+(l-d)>=need){d+=need-acc;acc=0;need=step;const t=d/l;out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}acc+=l-d}
 if(closed){const e=out[out.length-1],s=out[0];if(Math.hypot(e[0]-s[0],e[1]-s[1])<step*.5)out.pop()}else out.push(p[p.length-1].slice());return out}
const bez2=(a,c,b,n)=>{const o=[];for(let i=0;i<=n;i++){const t=i/n,u=1-t;o.push([u*u*a[0]+2*u*t*c[0]+t*t*b[0],u*u*a[1]+2*u*t*c[1]+t*t*b[1]])}return o};
const bez3=(a,b,c,d,n)=>{const o=[];for(let i=0;i<=n;i++){const t=i/n,u=1-t;o.push([0,1].map(j=>u*u*u*a[j]+3*u*u*t*b[j]+3*u*t*t*c[j]+t*t*t*d[j]))}return o};
function addRoad(type,pts,closed,w,name){const r={id:rid++,type,w:w||TY[type].w,closed:!!closed,pts,name:name||TY[type].name,len:0,bb:[1e9,1e9,-1e9,-1e9]};
 const n=pts.length;for(let i=0;i<(closed?n:n-1);i++){const a=pts[i],b=pts[(i+1)%n];r.len+=Math.hypot(b[0]-a[0],b[1]-a[1])}
 for(const p of pts){r.bb[0]=Math.min(r.bb[0],p[0]);r.bb[1]=Math.min(r.bb[1],p[1]);r.bb[2]=Math.max(r.bb[2],p[0]);r.bb[3]=Math.max(r.bb[3],p[1])}roads.push(r);return r}
// segment grid (cell 32 m): near(x,y) -> best {e: distance to the road EDGE (<0 = on the road), r: road, i: segment, t}
class SegGrid{constructor(){this.m=new Map()}
 add(r){const p=r.pts,n=p.length,end=r.closed?n:n-1;for(let i=0;i<end;i++){const a=p[i],b=p[(i+1)%n];
  for(let cx=Math.floor(Math.min(a[0],b[0])/32);cx<=Math.floor(Math.max(a[0],b[0])/32);cx++)for(let cy=Math.floor(Math.min(a[1],b[1])/32);cy<=Math.floor(Math.max(a[1],b[1])/32);cy++){
   const k=cx*100003+cy;let l=this.m.get(k);if(!l)this.m.set(k,l=[]);l.push(r,i)}}}
 // any(x,y,test): true if test(road,e) holds for some segment within reach (used to clip road markings at junctions)
 any(x,y,test){const cx=Math.floor(x/32),cy=Math.floor(y/32);
  for(let i=cx-1;i<=cx+1;i++)for(let j=cy-1;j<=cy+1;j++){const l=this.m.get(i*100003+j);if(!l)continue;
   for(let q=0;q<l.length;q+=2){const r=l[q],s=l[q+1],p=r.pts,a=p[s],b=p[(s+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1];
    let t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1);t=t<0?0:t>1?1:t;if(test(r,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)-r.w/2,s,t))return true}}return false}
 near(x,y){let best=null,be=1e9;const cx=Math.floor(x/32),cy=Math.floor(y/32);
  for(let i=cx-1;i<=cx+1;i++)for(let j=cy-1;j<=cy+1;j++){const l=this.m.get(i*100003+j);if(!l)continue;
   for(let q=0;q<l.length;q+=2){const r=l[q],s=l[q+1],p=r.pts,a=p[s],b=p[(s+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1];
    let t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1);t=t<0?0:t>1?1:t;const e=Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)-r.w/2;
    if(e<be){be=e;best={e,r,i:s,t}}}}return best}}

// ---- C2.2 organic closed ring highway (~1.3 km radius, wobbly), 2 x 3 lanes + median = 28 m wide
const ringR=a=>1300+85*Math.sin(2*a+.7)+55*Math.sin(3*a+2.1)+28*Math.sin(4*a+.3)+11*Math.sin(7*a+1.9);
const raw=[];for(let i=0;i<1440;i++){const a=i/1440*TAU,r=ringR(a);raw.push([r*Math.cos(a),r*Math.sin(a)])}
const ring=resample(raw,10,true),RN=ring.length;
const hwy=addRoad('hwy',ring,true);
const ringT=i=>norm(ring[(i+1)%RN][0]-ring[(i+RN-1)%RN][0],ring[(i+1)%RN][1]-ring[(i+RN-1)%RN][1]);
function ringIdx(x,y){let b=1e18,bi=0;for(let i=0;i<RN;i++){const d=(ring[i][0]-x)**2+(ring[i][1]-y)**2;if(d<b){b=d;bi=i}}return bi}

// ---- C2.3 jittered node grid inside the ring + curved arterial edges
const SP=250,nodes=[],nid=new Map();
for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){const x=i*SP+(R()-.5)*100,y=j*SP+(R()-.5)*100;
 if(Math.hypot(x,y)<ringR(Math.atan2(y,x))-240){nid.set(i+','+j,nodes.length);nodes.push({i,j,x,y,rad:0,deg:0,ix:false})}}
let edges=[];
function mkEdge(a,b,type){const A=nodes[a],B=nodes[b],dx=B.x-A.x,dy=B.y-A.y,l=Math.hypot(dx,dy),o=(R()-.5)*2*.13*l,nx=-dy/l,ny=dx/l;
 const pts=resample(bez2([A.x,A.y],[(A.x+B.x)/2+nx*o,(A.y+B.y)/2+ny*o],[B.x,B.y],Math.ceil(l/8)),10,false);return{a,b,type,pts,len:l,off:Math.abs(o),keep:true,fixed:false}}
for(const n of nodes){for(const [di,dj] of [[1,0],[0,1]]){const m=nid.get((n.i+di)+','+(n.j+dj));if(m!==undefined)edges.push(mkEdge(nodes.indexOf(n),m,'art'))}}
const deg=()=>{nodes.forEach(n=>n.deg=0);edges.forEach(e=>{if(e.keep){nodes[e.a].deg++;nodes[e.b].deg++}})};deg();

// ---- C2.5 centre roundabout + diagonal avenues (they are added to the graph as fixed edges)
const nearestNode=(x,y)=>{let b=1e18,bi=-1;nodes.forEach((n,i)=>{const d=(n.x-x)**2+(n.y-y)**2;if(d<b){b=d;bi=i}});return bi};
const cN=nearestNode(0,0);nodes[cN].rad=32;
function mkDiag(a,b){const A=nodes[a],B=nodes[b],dx=B.x-A.x,dy=B.y-A.y,l=Math.hypot(dx,dy),nx=-dy/l,ny=dx/l,n=Math.ceil(l/10),ph=R()*TAU,am=(R()-.5)*90,pts=[];
 for(let k=0;k<=n;k++){const t=k/n,o=am*Math.sin(Math.PI*t)+14*Math.sin(t*9+ph)*Math.sin(Math.PI*t);pts.push([A.x+dx*t+nx*o,A.y+dy*t+ny*o])}return{a,b,type:'dia',pts:resample(pts,10,false),len:l,off:0,keep:true,fixed:true}}
const diagEdges=[];{const dp=[[cN,nearestNode(900,850)],[cN,nearestNode(-900,-850)],[nearestNode(-800,520),nearestNode(300,-820)]];
 for(const [a,b] of dp)if(a>=0&&b>=0&&a!==b&&!diagEdges.some(d=>d.a===a&&d.b===b))diagEdges.push(mkDiag(a,b))}
// a second inner roundabout: a degree>=3 node 500-900 m from the centre
{deg();const c=nodes.map((n,i)=>[n,i]).filter(([n,i])=>i!==cN&&n.deg>=3&&Math.hypot(n.x,n.y)>500&&Math.hypot(n.x,n.y)<900&&!diagEdges.some(d=>d.a===i||d.b===i));if(c.length)nodes[c[Math.floor(R()*c.length)][1]].rad=24}
edges=edges.concat(diagEdges);deg();

// ---- C2.6 highway interchanges: roundabout on an outer node + on-ramp + off-ramp (both on the inner side of the ring)
const inter=[];
{const cand=nodes.map((n,i)=>{const a=Math.atan2(n.y,n.x),rd=ringR(a)-Math.hypot(n.x,n.y);return{i,a:(a+TAU)%TAU,rd}}).filter(c=>c.rd>245&&c.rd<400&&nodes[c.i].deg>=2&&nodes[c.i].rad===0);
 const NI=7,used=new Set();
 for(let k=0;k<NI;k++){const ta=(k+R()*.4)*TAU/NI;let b=null,bd=1e9;for(const c of cand){if(used.has(c.i))continue;let d=Math.abs(c.a-ta);d=Math.min(d,TAU-d);if(d<bd){bd=d;b=c}}
  if(!b||bd>TAU/12)continue;used.add(b.i);nodes[b.i].rad=28;nodes[b.i].ix=true;
  const n=nodes[b.i],C=[n.x,n.y],idx=ringIdx(n.x*1.2,n.y*1.2),T=ringT(idx),N=[-T[1],T[0]],rho=28;
  const ia=(idx-24+RN)%RN,ib=(idx+24)%RN,P=ring[idx];
  // off-ramp (leaves the highway before the interchange, enters the roundabout)
  const Q=[P[0]-T[0]*150+N[0]*14,P[1]-T[1]*150+N[1]*14],u=norm(Q[0]-C[0],Q[1]-C[1]),P0=[ring[ia][0]+N[0]*11,ring[ia][1]+N[1]*11],P3=[C[0]+u[0]*rho,C[1]+u[1]*rho];
  const off=resample(bez3(P0,[P0[0]+T[0]*110,P0[1]+T[1]*110],[P3[0]+u[0]*90,P3[1]+u[1]*90],P3,40),10,false);
  // on-ramp (leaves the roundabout, merges into the highway after the interchange)
  const Q2=[P[0]+T[0]*150+N[0]*14,P[1]+T[1]*150+N[1]*14],u2=norm(Q2[0]-C[0],Q2[1]-C[1]),S0=[C[0]+u2[0]*rho,C[1]+u2[1]*rho],S3=[ring[ib][0]+N[0]*11,ring[ib][1]+N[1]*11];
  const on=resample(bez3(S0,[S0[0]+u2[0]*90,S0[1]+u2[1]*90],[S3[0]-T[0]*110,S3[1]-T[1]*110],S3,40),10,false);
  inter.push({n:b.i,C,rho,off,on,ok:true,angle:b.a})}}
inter.forEach((x,k)=>{x.no=k+1});
deg();

// ---- truncate edges at roundabout nodes (the arm ends on the roundabout ring)
function cutEdge(e){const A=nodes[e.a],B=nodes[e.b];let p=e.pts;
 if(A.rad){let s=0;while(s<p.length-2&&Math.hypot(p[s][0]-A.x,p[s][1]-A.y)<A.rad)s++;const q=p[s],u=norm(q[0]-A.x,q[1]-A.y);p=[[A.x+u[0]*A.rad,A.y+u[1]*A.rad]].concat(p.slice(s))}
 if(B.rad){let s=p.length-1;while(s>1&&Math.hypot(p[s][0]-B.x,p[s][1]-B.y)<B.rad)s--;const q=p[s],u=norm(q[0]-B.x,q[1]-B.y);p=p.slice(0,s+1).concat([[B.x+u[0]*B.rad,B.y+u[1]*B.rad]])}
 e.pts=p}
edges.forEach(cutEdge);

// ---- clearance: arterials / diagonals must not touch the highway or the ramps (except next to an interchange)
const guard=new SegGrid();guard.add(hwy);
for(const x of inter){x.offR=addRoad('ramp',x.off,false,TY.ramp.w,'Off-ramp '+x.no);x.onR=addRoad('ramp',x.on,false,TY.ramp.w,'On-ramp '+x.no);guard.add(x.offR);guard.add(x.onR)}
function clash(pts,w){for(const p of pts){const q=guard.near(p[0],p[1]);if(!q||q.e>w/2+5)continue;
  if(q.r.type==='ramp'&&inter.some(x=>Math.hypot(p[0]-x.C[0],p[1]-x.C[1])<75))continue;return true}return false}
edges.forEach(e=>{if(!e.fixed&&clash(e.pts,TY[e.type].w))e.keep=false;if(e.fixed&&clash(e.pts,TY.dia.w))e.keep=false});
// ---- ~12 % random removal (arterials only), never splitting the city or leaving an interchange with < 2 roads
function comps(){const par=nodes.map((_,i)=>i),f=x=>par[x]===x?x:(par[x]=f(par[x]));edges.forEach(e=>{if(e.keep)par[f(e.a)]=f(e.b)});return{f}}
function connectedCount(){const{f}=comps();const cnt=new Map();nodes.forEach((n,i)=>{if(n.deg>0){const r=f(i);cnt.set(r,(cnt.get(r)||0)+1)}});return[...cnt.values()].sort((a,b)=>b-a)}
deg();
for(const e of edges){if(!e.keep||e.fixed||R()>.12)continue;const A=nodes[e.a],B=nodes[e.b];if((A.ix&&A.deg<=2)||(B.ix&&B.deg<=2))continue;
 e.keep=false;deg();if(connectedCount().length>1){e.keep=true;deg()}}
// prune dead-end avenue stubs (leaf nodes that are not roundabouts)
for(let it=0;it<5;it++){deg();let ch=0;for(const e of edges){if(!e.keep||e.fixed)continue;const A=nodes[e.a],B=nodes[e.b];if((A.deg===1&&!A.rad)||(B.deg===1&&!B.rad)){e.keep=false;ch=1}}if(!ch)break}
// drop edges / nodes that ended up outside the main component
{deg();const{f}=comps(),cnt=new Map();nodes.forEach((n,i)=>{if(n.deg>0){const r=f(i);cnt.set(r,(cnt.get(r)||0)+1)}});let main=-1,mc=0;cnt.forEach((c,r)=>{if(c>mc){mc=c;main=r}});
 edges.forEach(e=>{if(e.keep&&f(e.a)!==main)e.keep=false});deg();
 for(const x of inter){if(f(x.n)!==main||nodes[x.n].deg<1){x.ok=false;x.offR.dead=x.onR.dead=true}}}
// ---- emit arterial / diagonal roads + roundabouts
let an=0;
for(const e of edges){if(!e.keep)continue;const r=addRoad(e.type,e.pts,false,0,e.type==='dia'?'Boulevard '+(++an):'Avenue '+(++an));r.edge=e;e.road=r}
for(const n of nodes){if(!n.rad||n.deg<1)continue;const c=[];for(let k=0;k<40;k++){const a=k/40*TAU,wob=1+.03*Math.sin(a*3+n.x);c.push([n.x+Math.cos(a)*n.rad*wob,n.y+Math.sin(a)*n.rad*wob])}
 const r=addRoad('rab',resample(c,8,true),true,0,n.ix?'Interchange '+(inter.find(x=>x.n===nodes.indexOf(n))||{no:'?'}).no+' roundabout':'Roundabout');r.node=n}
// remove dead ramps (interchange lost its connection)
for(let i=roads.length-1;i>=0;i--)if(roads[i].dead)roads.splice(i,1);

// ---- C2.4 local streets: through the middle of the big blocks, some dead ends
const alive=(a,b)=>edges.find(e=>e.keep&&((e.a===a&&e.b===b)||(e.a===b&&e.b===a)));
const cells=[];let ln=0;
for(let i=-6;i<6;i++)for(let j=-6;j<6;j++){const x_=0;const ids=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([a,b])=>nid.get(a+','+b));if(ids.some(v=>v===undefined))continue;
 const E=[alive(ids[0],ids[1]),alive(ids[1],ids[2]),alive(ids[3],ids[2]),alive(ids[0],ids[3])]; // top, right, bottom, left
 if(E.filter(Boolean).length<3)continue;cells.push({i,j});
 const mid=(e,t,n0,n1)=>{if(e){const p=e.pts,k=Math.max(1,Math.min(p.length-2,Math.floor(p.length*t)));return p[k]}const A=nodes[n0],B=nodes[n1];return[A.x+(B.x-A.x)*t,A.y+(B.y-A.y)*t]};
 const jobs=[];const rr=R();if(rr<.55)jobs.push('h');else if(rr<.85)jobs.push('v');if(R()<.22)jobs.push(jobs.includes('h')?'v':'h');
 for(const jb of jobs){let a,b,ea,eb;if(jb==='h'){ea=E[3];eb=E[1];a=mid(ea,.4+R()*.2,ids[0],ids[3]);b=mid(eb,.4+R()*.2,ids[1],ids[2])}else{ea=E[0];eb=E[2];a=mid(ea,.4+R()*.2,ids[0],ids[1]);b=mid(eb,.4+R()*.2,ids[3],ids[2])}
  if(!ea&&!eb)continue;const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),nx=-dy/l,ny=dx/l,o1=(R()-.5)*34,o2=(R()-.5)*34;
  let pts=resample(bez3(a,[a[0]+dx*.33+nx*o1,a[1]+dy*.33+ny*o1],[a[0]+dx*.66+nx*o2,a[1]+dy*.66+ny*o2],b,Math.ceil(l/8)),10,false);
  let dead=R()<.3;if(!ea){pts.reverse();dead=true}else if(!eb)dead=true;if(dead){const keep=Math.max(6,Math.floor(pts.length*(.55+R()*.3)));pts=pts.slice(0,keep)}
  const r=addRoad('loc',pts,false,0,'Street '+(++ln));r.dead=dead}}

// ---- C10.1 flyovers (session 14): a stretch of a diagonal boulevard is LIFTED over the road it crosses. The deck FOLLOWS the boulevard centre line: the road itself rises
// (smoothstep ramps `BR.ramp` m long, flat deck, deck top `BR.h` m, max grade ~6.8 %). The ground-level road is NOT drawn there (citygfx uses `liftAt`). Local streets that touch a lifted stretch are removed.
// bridge = {id,kind:'fly'|'over',name,road,d0,d1 (lifted range, arclength on road),ramp,h (deck top),w,dX (crossing point),hs (half span between the crossing piers),cross:{x,y,road,ang},samples}
const bridges=[],SM=t=>t<=0?0:t>=1?1:t*t*(3-2*t),BR={ramp:150,flat:40,h:6.8,fill:3.4};
const cumLen=r=>{const s=[0];for(let i=1;i<r.pts.length;i++)s.push(s[i-1]+Math.hypot(r.pts[i][0]-r.pts[i-1][0],r.pts[i][1]-r.pts[i-1][1]));return s};
const ptAt=(r,s,d)=>{d=Math.max(0,Math.min(s[s.length-1]-1e-6,d));let lo=0,hi=s.length-1;while(hi-lo>1){const m=lo+hi>>1;if(s[m]<=d)lo=m;else hi=m}
 const a=r.pts[lo],b=r.pts[lo+1],l=s[lo+1]-s[lo]||1,t=(d-s[lo])/l,tx=(b[0]-a[0])/l,ty=(b[1]-a[1])/l;return{x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,tx,ty,h:Math.atan2(ty,tx)}};
function roadsNear(x,y,self,m){const out=[];for(const r of roads){if(r===self)continue;if(x<r.bb[0]-m-20||x>r.bb[2]+m+20||y<r.bb[1]-m-20||y>r.bb[3]+m+20)continue;const p=r.pts,n=p.length,end=r.closed?n:n-1;
 for(let i=0;i<end;i++){const a=p[i],b=p[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1];let t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1);t=t<0?0:t>1?1:t;if(Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)-r.w/2<m){out.push(r);break}}}return out}
const segX=(a,b,c,d)=>{const r=b[0]-a[0],s=b[1]-a[1],u=d[0]-c[0],v=d[1]-c[1],den=r*v-s*u;if(Math.abs(den)<1e-9)return null;const t=((c[0]-a[0])*v-(c[1]-a[1])*u)/den,w=((c[0]-a[0])*s-(c[1]-a[1])*r)/den;return t<0||t>1||w<0||w>1?null:{t,w}};
const liftAt=(r,d)=>{let h=0;if(r.br)for(const b of r.br){const v=b.h*SM((d-b.d0)/b.ramp)*SM((b.d1-d)/b.ramp);if(v>h)h=v}return h};
// validate a lifted stretch centred on the crossing at arclength dX (kill = loc streets to delete). returns null when the site is not clean
function planStretch(R,s,dX,X,ang,ramp,flat,h){const half=ramp+flat,samples=[],kill=new Set();let h0=ptAt(R,s,dX).h,dev=0;
 if(dX-half-12<0||dX+half+12>s[s.length-1])return null;
 for(let q=-half-12;q<=half+12;q+=6){const p=ptAt(R,s,dX+q);let dv=Math.abs(p.h-h0);dv=Math.min(dv,2*Math.PI-dv);if(dv>dev)dev=dv;if(dev>.26)return null;if(Math.abs(q)<=half)samples.push([p.x,p.y]);
  for(const o of roadsNear(p.x,p.y,R,R.w/2+5)){if(o===X){if(Math.abs(q)>flat+6)return null}else if(o.type==='loc')kill.add(o);else return null}}
 return{samples,kill,dev}}
{const nodePts=nodes.filter(n=>n.deg>0),cands=[],rd=roads.filter(r=>r.type==='art'||r.type==='dia');
 for(const R of rd){const s=cumLen(R);
  for(const o of rd){if(o===R)continue;if(o.bb[0]>R.bb[2]||o.bb[2]<R.bb[0]||o.bb[1]>R.bb[3]||o.bb[3]<R.bb[1])continue;
   for(let i=0;i<R.pts.length-1;i++)for(let j=0;j<o.pts.length-1;j++){const q=segX(R.pts[i],R.pts[i+1],o.pts[j],o.pts[j+1]);if(!q)continue;
    const x=R.pts[i][0]+(R.pts[i+1][0]-R.pts[i][0])*q.t,y=R.pts[i][1]+(R.pts[i+1][1]-R.pts[i][1])*q.t;if(nodePts.some(n=>Math.hypot(n.x-x,n.y-y)<45))continue;
    const h1=Math.atan2(R.pts[i+1][1]-R.pts[i][1],R.pts[i+1][0]-R.pts[i][0]),h2=Math.atan2(o.pts[j+1][1]-o.pts[j][1],o.pts[j+1][0]-o.pts[j][0]);let da=Math.abs(h1-h2)%Math.PI;da=Math.min(da,Math.PI-da);if(da<.6)continue;
    cands.push({R,s,o,x,y,dX:s[i]+(s[i+1]-s[i])*q.t,ang:da})}}}
 cands.sort((a,b)=>b.ang-a.ang);
 for(const c of cands){if(bridges.length>=5)break;if(c.R.type!=='dia'&&c.R.type!=='art')continue;
  // profiles tried in order: long gentle ramps first, then shorter / lower decks (clearance stays >= 4.8 m under the slab, grade <= ~8.6 %)
  let pl=null,pf=null;for(const q of [[BR.ramp,BR.h],[125,6.4],[105,6.0]]){pl=planStretch(c.R,c.s,c.dX,c.o,c.ang,q[0],BR.flat,q[1]);if(pl){pf=q;break}}if(!pl)continue;
  let clash=false;for(const b of bridges){for(const p of b.samples){for(const q of pl.samples)if(Math.hypot(p[0]-q[0],p[1]-q[1])<60){clash=true;break}if(clash)break}if(clash)break}if(clash)continue;
  const hs=Math.min(40,(c.o.w/2+5.5)/Math.max(.55,Math.sin(c.ang))+1),b={id:bridges.length+1,kind:'fly',name:'Flyover '+(bridges.length+1),road:c.R,d0:c.dX-pf[0]-BR.flat,d1:c.dX+pf[0]+BR.flat,ramp:pf[0],h:pf[1],w:c.R.w,dX:c.dX,hs,cross:{x:c.x,y:c.y,road:c.o,ang:c.ang},samples:pl.samples};
  bridges.push(b);(c.R.br=c.R.br||[]).push(b);for(const k of pl.kill){const ix=roads.indexOf(k);if(ix>=0)roads.splice(ix,1)}}
 // per-vertex lift (read by citygfx / physics): r.cs = arclength, r.lf[i] = deck height at vertex i
 for(const r of roads)if(r.br){r.cs=cumLen(r);r.lf=r.pts.map((p,i)=>liftAt(r,r.cs[i]))}}
// ---- C10.7 overbridges (session 15): a NEW straight link road leaves an existing road, climbs (smoothstep ramps) and crosses OVER the ring highway on a short deck, then comes down and
// ends in a dead-end farm track outside the ring. Same bridge record as the flyovers (kind 'over'): the whole ramp / deck / pier / rail machinery below is shared. Deterministic (no R() draws -> the rest of the world is unchanged).
{const OB={ramp:125,flat:28,h:6.4,w:11,tail:60},LOUT=OB.ramp+OB.flat+OB.tail,LIN=430,MAXN=5;let nOver=0;
 const tryAt=k=>{const C=ring[k],a=ring[(k+4)%RN],c=ring[(k+RN-4)%RN],t=norm(a[0]-c[0],a[1]-c[1]),n=[t[1],-t[0]];
  // inner end: first road met going inward from the ring (must be an avenue / boulevard / street, 175..400 m in, not too oblique)
  const A=[C[0],C[1]],B=[C[0]-n[0]*LIN,C[1]-n[1]*LIN];let best=null;
  for(const o of roads){if(o===hwy)continue;if(Math.max(A[0],B[0])<o.bb[0]-20||Math.min(A[0],B[0])>o.bb[2]+20||Math.max(A[1],B[1])<o.bb[1]-20||Math.min(A[1],B[1])>o.bb[3]+20)continue;
   for(let j=0;j<o.pts.length-1;j++){const q=segX(A,B,o.pts[j],o.pts[j+1]);if(!q)continue;const dd=q.t*LIN;if(dd<30)continue;if(!best||dd<best.dd){const hh=Math.atan2(o.pts[j+1][1]-o.pts[j][1],o.pts[j+1][0]-o.pts[j][0]);best={dd,o,sn:Math.abs(Math.sin(hh-Math.atan2(-n[1],-n[0])))}}}}
  if(!best||!(best.o.type==='art'||best.o.type==='dia'||best.o.type==='loc')||best.dd<OB.ramp+OB.flat+22||best.dd>400||best.sn<.5)return null;
  const dX=best.dd,X=[C[0]-n[0]*dX,C[1]-n[1]*dX],E=[C[0]+n[0]*(LOUT-30),C[1]+n[1]*(LOUT-30)];
  const raw=resample([X,E],10,false),samples=[],len=dX+LOUT-30;
  // clear corridor: nothing but the ring itself (|q|<24) and the road we start from (first 25 m) within the footprint
  for(let q=-dX;q<=LOUT-30;q+=6){const x=C[0]+n[0]*q,y=C[1]+n[1]*q;
   for(const o of roadsNear(x,y,null,OB.w/2+5)){if(o===hwy){if(Math.abs(q)>24)return null}else if(o===best.o){if(q>-dX+30)return null}else return null}
   if(Math.abs(q)<=OB.ramp+OB.flat)samples.push([x,y])}
  for(const b of bridges)for(const p of b.samples){for(const q of samples)if(Math.hypot(p[0]-q[0],p[1]-q[1])<70)return null}
  return{C,n,dX,X,E,samples,best}};
 const tgt=[.05,.25,.45,.65,.85];
 for(const f of tgt){if(nOver>=MAXN)break;const k0=Math.floor(f*RN),span=Math.floor(RN*.1);let pl=null;
  for(let o=0;o<span&&!pl;o+=3){pl=tryAt((k0+o)%RN)}
  if(!pl)continue;nOver++;
  const r=addRoad('art',resample([pl.X,pl.E],10,false),false,OB.w,'Link Road '+nOver);r.dead=true;r.link=true;
  const s=cumLen(r),dX=pl.dX,hs=(hwy.w/2+5.5)+1,
   b={id:bridges.length+1,kind:'over',name:'Overbridge '+nOver,road:r,d0:dX-OB.ramp-OB.flat,d1:dX+OB.ramp+OB.flat,ramp:OB.ramp,h:OB.h,w:OB.w,dX,hs,cross:{x:pl.C[0],y:pl.C[1],road:hwy,ang:Math.PI/2},samples:pl.samples};
  bridges.push(b);r.br=[b];r.cs=s;r.lf=r.pts.map((q,i)=>liftAt(r,s[i]))}}
// per-vertex lift for ANY road carrying a bridge (flyover roads were done above; this is idempotent)
for(const r of roads)if(r.br&&!r.lf){r.cs=cumLen(r);r.lf=r.pts.map((p,i)=>liftAt(r,r.cs[i]))}

// height query for physics: deck height at (x,y) for a car at height z. A car UNDER a deck (deck more than 1.6 m above it) is not lifted; ramps are entered from the ground.
const hgrid=new Map();
function buildHgrid(){hgrid.clear();for(const b of bridges){const r=b.road,s=r.cs,m=b.w/2+4;
 for(let i=0;i<r.pts.length-1;i++){if(s[i+1]<b.d0-14||s[i]>b.d1+14)continue;const a=r.pts[i],c=r.pts[i+1],e={b,r,i,ax:a[0],ay:a[1],dx:c[0]-a[0],dy:c[1]-a[1],l2:(c[0]-a[0])**2+(c[1]-a[1])**2||1,len:Math.hypot(c[0]-a[0],c[1]-a[1])};
  for(let cx=Math.floor((Math.min(a[0],c[0])-m)/12);cx<=Math.floor((Math.max(a[0],c[0])+m)/12);cx++)for(let cy=Math.floor((Math.min(a[1],c[1])-m)/12);cy<=Math.floor((Math.max(a[1],c[1])+m)/12);cy++){const k=cx*100003+cy;let l=hgrid.get(k);if(!l)hgrid.set(k,l=[]);l.push(e)}}}}
buildHgrid();
// nearest deck entry within `m` metres of the deck edge: returns {b,h} (h = deck height there) or null
function deckAt(x,y,m,z){const l=hgrid.get(Math.floor(x/12)*100003+Math.floor(y/12));if(!l)return null;let best=null;
 for(const e of l){let t=((x-e.ax)*e.dx+(y-e.ay)*e.dy)/e.l2;t=t<0?0:t>1?1:t;const ex=x-e.ax-t*e.dx,ey=y-e.ay-t*e.dy,lim=e.b.w/2+m;if(ex*ex+ey*ey>lim*lim)continue;
  const h=liftAt(e.r,e.r.cs[e.i]+t*e.len); /* exact smoothstep height, NOT the 10 m linear vertex interpolation (that gave a slope step every 10 m = humpy ride) */if(z!==undefined&&h>z+1.6)continue;const d2=ex*ex+ey*ey;if(!best||d2<best.d2-1e-6||(d2<best.d2+1e-6&&h>best.h))best={b:e.b,h,d2}}return best}  /* NEAREST segment wins (the old 'highest h' picked the NEXT vertex up to ~6 m early = a height step every 10 m) */
const hgt=(x,y,z)=>{const d=deckAt(x,y,.8,z);return d?d.h:0};

// ---- C2.7 query grid
const grid=new SegGrid();roads.forEach(r=>grid.add(r));
const rEdge=(x,y)=>grid.near(x,y);
// covers(x,y,self): is this point inside the asphalt of ANOTHER road of equal or higher rank? (junction clipping for lane paint)
const lifted=(r,s,t)=>r.lf&&r.lf[s]+(r.lf[s+1]-r.lf[s])*t>.5;
const covers=(x,y,self,all)=>grid.any(x,y,(r,e,s,t)=>r!==self&&e<(all?.4:-.25)&&(all||TY[r.type].rank>=TY[self.type].rank)&&!lifted(r,s,t));
const dist=(x,y)=>{const q=grid.near(x,y);return q?q.e:99};
const ponds=[]; // C6: park ponds {x,y,rx,ry,th,R2}, filled in init()
const pondAt=(x,y)=>{for(const p of ponds){const dx=x-p.x,dy=y-p.y;if(dx*dx+dy*dy>p.R2)continue;const c=Math.cos(p.th),sn=Math.sin(p.th),u=(dx*c+dy*sn)/p.rx,v=(-dx*sn+dy*c)/p.ry;if(u*u+v*v<1)return p}return null};
const mu=(x,y)=>{const q=grid.near(x,y);if(!q||q.e>3.2)return ponds.length&&pondAt(x,y)?.42:.58;const e=q.e;if(e<0)return 1.15;return q.r.type==='hwy'?1.0:.95}; // asphalt / shoulder or sidewalk / ground
const zone=(x,y)=>{const r=Math.hypot(x,y);if(r>ringR(Math.atan2(y,x))-18)return'out';const n=fbm(x/260+3,y/260+9,5);
 if(r<330+160*(n-.5))return'down';if(r<760+220*(n-.5))return'mid';const m=fbm(x/380+40,y/380+2,9);return m>.64?'ind':m<.27?'park':'house'};
const ZN={out:'Countryside',down:'Downtown',mid:'Mid-rise district',ind:'Industrial area',park:'Park land',house:'Suburbs'};
function where(x,y,z){if(z>1.2){const d=deckAt(x,y,.8,z);if(d)return d.b.name+' ('+d.b.road.name+')'}const q=grid.near(x,y);if(q&&q.e<0)return q.r.name;if(q&&q.e<3.2)return q.r.type==='hwy'?'Highway shoulder':'Sidewalk';if(ponds.length&&(!q||q.e>=3.2)&&pondAt(x,y))return'Pond';return ZN[zone(x,y)]}
// back-on-track: nearest road centre line, in the lane of the travel direction closest to the car's heading `th`
function nearest(x,y,th){let q=grid.near(x,y);
 if(!q){let b=1e18;for(const r of roads)for(let i=0;i<r.pts.length;i++){const p=r.pts[i],d=(p[0]-x)**2+(p[1]-y)**2;if(d<b){b=d;q={r,i,t:0}}}}
 const r=q.r,p=r.pts,n=p.length,a=p[q.i],b=p[(q.i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1];let h=Math.atan2(dy,dx);
 if(th!==undefined&&Math.cos(th-h)<0)h+=Math.PI;
 const off=r.type==='hwy'?7.2:r.type==='rab'?0:r.w/4,px=a[0]+dx*q.t,py=a[1]+dy*q.t;
 return{x:px+(-Math.sin(h))*off,y:py+Math.cos(h)*off,th:h}}

// ---- C2.8 spawn: the straightest long arterial, a quarter of the way along, facing along it
let start={x:0,y:0,th:0};
{let best=null;for(const e of edges){if(!e.keep||e.type!=='art'||!e.road||e.road.len<220)continue;const s=e.off/e.len;if(!best||s<best.s)best={s,e}}
 if(best){const p=best.e.road.pts,i=Math.floor(p.length*.3),a=p[i],b=p[i+1],h=Math.atan2(b[1]-a[1],b[0]-a[0]);start={x:a[0]-Math.sin(h)*3.7,y:a[1]+Math.cos(h)*3.7,th:h,road:best.e.road.name}}}


// ---- C3.4 highway barriers: concrete median barrier + guardrails on both outer edges (open at the ramp mouths). Oriented boxes -> physics; citygfx draws them from `barriers`.
const barriers=[],boxes=[],trees=[];
for(let i=0;i<RN;i++){const a=ring[i],b=ring[(i+1)%RN],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),th=Math.atan2(dy,dx),nx=-dy/l,ny=dx/l,mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
 barriers.push({k:'med',b:[mx,my,l/2+.06,.33,th]});
 for(const sd of [1,-1]){const px=mx+nx*sd*14.9,py=my+ny*sd*14.9;if(grid.any(px,py,(r,e)=>r.type==='ramp'&&e<4))continue;barriers.push({k:'rail',b:[px,py,l/2+.06,.14,th]})}}
barriers.forEach(q=>boxes.push(q.b));
// roundabout islands get a tree in the middle (physics trunk + drawn by citygfx from `trees`)
const islands=[];for(const r of roads)if(r.type==='rab'&&r.node){const n=r.node;islands.push({x:n.x,y:n.y,r:n.rad-r.w/2-.25});trees.push([n.x,n.y,1.25+R()*.4])}

// ---- C4 buildings (generated lazily by `init()` on first use of the map; they are pushed into `boxes` BEFORE the physics grid is built)
// building = {x,y,hx,hy,th,h,z:zone,k:'A'..'D' facade kind,fl:floors,fh:floor height,bw:bay width,col:[r,g,b],seed,fx,fy (unit vector to the road),sb,shape}
const buildings=[],bprops=[],posts=[],props=[];
function init(){
 const Rb=rng(918273),hb=new Map(),roadsB=roads.filter(r=>r.type==='art'||r.type==='dia'||r.type==='loc');
 for(const r of roads){const p=r.pts,n=p.length,s=[0];for(let i=1;i<n;i++)s.push(s[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));r.cs=s}
 const pointAt=(r,d)=>{const p=r.pts,s=r.cs;d=Math.max(0,Math.min(s[s.length-1]-.01,d));let lo=0,hi=s.length-1;while(hi-lo>1){const m=lo+hi>>1;if(s[m]<=d)lo=m;else hi=m}
  const a=p[lo],b=p[lo+1],l=s[lo+1]-s[lo]||1,t=(d-s[lo])/l,tx=(b[0]-a[0])/l,ty=(b[1]-a[1])/l;return{x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,tx,ty}};
 function obbHit(a,b,m){const ca=Math.cos(a[4]),sa=Math.sin(a[4]),cb=Math.cos(b[4]),sb=Math.sin(b[4]),dx=b[0]-a[0],dy=b[1]-a[1];
  for(const [ax,ay] of [[ca,sa],[-sa,ca],[cb,sb],[-sb,cb]]){const ra=a[2]*Math.abs(ax*ca+ay*sa)+a[3]*Math.abs(-ax*sa+ay*ca),rb=b[2]*Math.abs(ax*cb+ay*sb)+b[3]*Math.abs(-ax*sb+ay*cb);if(Math.abs(dx*ax+dy*ay)>ra+rb+m)return false}return true}
 const lim=r=>r.type==='hwy'?20:r.type==='ramp'?10:5;
 function free(b,m){const c=Math.cos(b[4]),s=Math.sin(b[4]);
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const lx=i/2*b[2],ly=j/2*b[3],x=b[0]+lx*c-ly*s,y=b[1]+lx*s+ly*c;
   if(Math.hypot(x,y)>ringR(Math.atan2(y,x))-70)return false;if(grid.any(x,y,(r,e)=>e<lim(r)))return false}
  const rr=Math.hypot(b[2],b[3]);for(let i=Math.floor((b[0]-rr)/48);i<=Math.floor((b[0]+rr)/48);i++)for(let j=Math.floor((b[1]-rr)/48);j<=Math.floor((b[1]+rr)/48);j++){const l=hb.get(i+','+j);if(l)for(const o of l)if(obbHit(b,o.box,m))return false}return true}
 function put(bd){const rr=Math.hypot(bd.hx,bd.hy);bd.box=[bd.x,bd.y,bd.hx,bd.hy,bd.th];
  for(let i=Math.floor((bd.x-rr)/48);i<=Math.floor((bd.x+rr)/48);i++)for(let j=Math.floor((bd.y-rr)/48);j<=Math.floor((bd.y+rr)/48);j++){const k=i+','+j;if(!hb.has(k))hb.set(k,[]);hb.get(k).push(bd)}buildings.push(bd)}
 const ZP={down:{p:.97,w:[18,42],d:[18,36],sb:[.5,3]},mid:{p:.9,w:[12,30],d:[14,26],sb:[1,5]},house:{p:.8,w:[8,14],d:[8,12],sb:[3,9]},ind:{p:.75,w:[24,60],d:[20,40],sb:[4,12]}};
 const WALL={A:[[.58,.68,.76],[.66,.7,.72],[.5,.6,.68],[.72,.72,.7],[.4,.5,.55]],B:[[.62,.38,.3],[.74,.67,.54],[.78,.72,.6],[.55,.36,.3],[.7,.62,.52],[.6,.6,.58]],C:[[.55,.58,.56],[.46,.52,.58],[.62,.6,.52],[.5,.55,.48],[.66,.66,.66]],D:[[.86,.84,.78],[.8,.72,.58],[.74,.82,.86],[.86,.74,.7],[.74,.84,.72],[.9,.9,.88]]};
 const rr=(a,b)=>a+Rb()*(b-a);
 function make(zn,x,y,th,fs,hxo,hyo,sbv){const P=ZP[zn],hx=hxo||rr(P.w[0],P.w[1])/2,hy=hyo||rr(P.d[0],P.d[1])/2,seed=Math.floor(Rb()*1e6);let k,fl,fh,bw,h;const r0=Math.hypot(x,y);
  if(zn==='down'){k=Rb()<.6?'A':'B';fh=k==='A'?3.7:3.2;h=18+Math.max(0,1-r0/560)*Math.pow(Rb(),.7)*160+Rb()*30;bw=k==='A'?3:3.4}
  else if(zn==='mid'){k=Rb()<.3?'A':'B';fh=k==='A'?3.7:3.1;h=11+Rb()*30;bw=k==='A'?3:3.4}
  else if(zn==='house'){k='D';fh=2.9;h=Rb()<.65?2.9:5.8;bw=3.2}
  else{k='C';fh=6;h=6+Rb()*7;bw=6}
  fl=Math.max(1,Math.round(h/fh));h=fl*fh;const col=WALL[k][Math.floor(Rb()*WALL[k].length)].map(v=>v*(.9+.2*Rb()));
  return{x,y,hx,hy,th,h,z:zn,k,fl,fh,bw,col,seed,fx:fs[0],fy:fs[1],sb:sbv||0}}
 // pass 1: frontage rows along avenues / boulevards / streets, both sides, random widths + setbacks + a few degrees of rotation
 const order=roadsB.slice().sort(()=>Rb()-.5);
 for(const r of order){const tot=r.cs[r.cs.length-1];
  for(const side of [1,-1]){for(let d=Rb()*12;d<tot-6;){const q=pointAt(r,d),zn=zone(q.x,q.y);const P=ZP[zn];if(!P){d+=20;continue}
    if(Rb()>P.p){d+=rr(10,26);continue}
    const hx=rr(P.w[0],P.w[1])/2,hy=rr(P.d[0],P.d[1])/2,sbv=rr(P.sb[0],P.sb[1]),off=r.w/2+3.6+sbv+hy,nx=-q.ty*side,ny=q.tx*side;
    const m=pointAt(r,d+hx),th=Math.atan2(q.ty,q.tx)+(Rb()-.5)*.1+(side<0?0:0),cx=m.x+nx*off,cy=m.y+ny*off;
    const fs=[-nx,-ny],b=[cx,cy,hy,hx,Math.atan2(ny,nx)]; // box long side along the road: local x = across the road
    // building local x axis = along the road: use th, hx along road
    const bb=[cx,cy,hx,hy,Math.atan2(q.ty,q.tx)+(Rb()-.5)*.08];
    if(free(bb,1.5)){const bd=make(zn,cx,cy,bb[4],fs,hx,hy,sbv);put(bd);d+=2*hx+rr(1,7)}else d+=9}}}
 // pass 2: back rows behind the frontage buildings
 const first=buildings.slice();
 for(const f of first){if(f.z==='down'&&Rb()<.5)continue;for(let k=0;k<2;k++){const P=ZP[f.z];const hx=rr(P.w[0],P.w[1])/2,hy=rr(P.d[0],P.d[1])/2,c=Math.cos(f.th),s=Math.sin(f.th),
   // behind = away from the road (-fs); front-back axis is the local y of the building
   dist=f.hy+hy+rr(2,9)+(k?2*hy:0),cx=f.x-f.fx*dist+(Rb()-.5)*8,cy=f.y-f.fy*dist+(Rb()-.5)*8,th=f.th+(Rb()-.5)*.12,fs=[f.fx,f.fy];
   if(Rb()>P.p*.9)continue;const b=[cx,cy,hx,hy,th];if(free(b,2.5)){put(make(f.z,cx,cy,th,fs,hx,hy,rr(P.sb[0],P.sb[1])))}}}
 // industrial yards: containers, tanks, chimneys next to warehouses
 for(const b of buildings.slice()){if(b.z!=='ind')continue;const c=Math.cos(b.th),s=Math.sin(b.th),h=Rb();
  if(h<.25){const rad=rr(4,8),dx=b.fx*(b.hy+rad+4),dy=b.fy*(b.hy+rad+4),o=[b.x+dx*-1+c*rr(-b.hx,b.hx)*.5,b.y-dy+s*rr(-b.hx,b.hx)*.5];const bx=[o[0],o[1],rad,rad,0];if(free(bx,1)){const t={k:'tank',x:o[0],y:o[1],r:rad,h:rr(8,15),seed:Math.floor(Rb()*1e6)};bprops.push(t);hbAdd(bx)}}
  else if(h<.32){const o=[b.x-b.fx*(b.hy+5)+c*b.hx*.6,b.y-b.fy*(b.hy+5)+s*b.hx*.6],bx=[o[0],o[1],1.6,1.6,0];if(free(bx,1)){bprops.push({k:'chim',x:o[0],y:o[1],r:1.6,h:rr(30,55),seed:Math.floor(Rb()*1e6)});hbAdd(bx)}}
  else if(h<.62){const rows=2+Math.floor(Rb()*3),cols=1+Math.floor(Rb()*3),base=[b.x+b.fx*(b.hy+3.5+3),b.y+b.fy*(b.hy+3.5+3)]; // containers in the front yard, slightly crooked
   const yb=[base[0],base[1],6.2*cols/1+1,2.6*rows+.5,b.th];if(!free(yb,1))continue;
   for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const lx=(j-(cols-1)/2)*13,ly=(i-(rows-1)/2)*2.8,th=b.th+(Rb()-.5)*.06,x=base[0]+lx*c-ly*s,y=base[1]+lx*s+ly*c,stack=1+(Rb()<.4?1:0)+(Rb()<.15?1:0);bprops.push({k:'cont',x,y,hx:6.1,hy:1.22,th,n:stack,col:[[.7,.2,.15],[.15,.3,.55],[.2,.5,.3],[.8,.6,.15],[.5,.5,.52],[.55,.25,.1]][Math.floor(Rb()*6)],seed:Math.floor(Rb()*1e6)})}}}
 function hbAdd(bx){put({box:bx,x:bx[0],y:bx[1],hx:bx[2],hy:bx[3],th:0,dummy:1});buildings.pop()}
 // collision: every building + prop is an oriented box
 for(const b of buildings)boxes.push(b.box);
 for(const p of bprops){if(p.k==='tank'||p.k==='chim')boxes.push([p.x,p.y,p.r*.85,p.r*.85,.4]);else if(p.k==='cont')boxes.push([p.x,p.y,p.hx,p.hy,p.th])}

 // ---- C5 street furniture (session 11): lamps, hydrants, bins, street trees on the sidewalk, parked cars on the kerb lane.
 // Collision: lamps / hydrants / bins are small circles pushed into `posts` ([x,y,scale], radius .4*scale), street trees go to `trees`,
 // parked cars are oriented boxes in `boxes`. Drawn by citygfx.js from `props` ({k,x,y,th,...}).
 {const Rp=rng(55501),rp=(a,b)=>a+Rp()*(b-a),PC=[[.75,.1,.1],[.1,.25,.6],[.85,.85,.85],[.08,.08,.1],[.55,.56,.6],[.8,.7,.2],[.15,.45,.25],[.5,.12,.2],[.9,.5,.1]];
  const nearOther=(x,y,r,m)=>grid.any(x,y,(q,e)=>q!==r&&e<m);
  // C8.7 ring highway lamps: outside the guardrail (16.3 m from the centre line), both sides, ~66 m apart per side, arm over the carriageway. Skipped at ramp mouths and under bridge decks.
  {let acc=0,side0=1;for(let i=0;i<RN;i++){const a=ring[i],b=ring[(i+1)%RN],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);acc+=l;if(acc<66)continue;acc=0;side0=-side0;
    for(const sd of[side0,-side0]){const nx=-dy/l*sd,ny=dx/l*sd,x=(a[0]+b[0])/2+nx*16.3,y=(a[1]+b[1])/2+ny*16.3;
     if(grid.any(x,y,(q,e)=>q.type==='ramp'&&e<10)||(hgt(x,y,99)>.5))continue;props.push({k:'lamp',x,y,th:Math.atan2(ny,nx),h:10.2,arm:3.4});posts.push([x,y,.3])}}}
  for(const r of roads){if(r.type!=='art'&&r.type!=='dia'&&r.type!=='loc')continue;const tot=r.cs[r.cs.length-1],h=r.w/2;
   // lamps: alternate sides, ~46 m apart (boulevards both sides), street trees in suburbs / mid-rise, bins + hydrants now and then
   let k=0;for(let d=rp(8,30);d<tot-10;d+=rp(40,52),k++){const q=pointAt(r,d),zn=zone(q.x,q.y);if(zn==='out'||zn==='park')continue;
    for(const side of(r.type==='dia'?[1,-1]:[k%2?1:-1])){const nx=-q.ty*side,ny=q.tx*side,o=h+1.15,x=q.x+nx*o,y=q.y+ny*o;if(nearOther(x,y,r,5))continue;
     props.push({k:'lamp',x,y,th:Math.atan2(ny,nx),h:r.type==='loc'?6.2:8.2,arm:r.type==='loc'?1.5:2.4});posts.push([x,y,.3])}}
   for(let d=rp(6,20);d<tot-10;d+=rp(16,30)){const q=pointAt(r,d),zn=zone(q.x,q.y),side=Rp()<.5?1:-1;if(zn==='out'||zn==='ind')continue;const nx=-q.ty*side,ny=q.tx*side,pick=Rp();
    if(pick<.34&&(zn==='house'||zn==='mid'||zn==='park')){const x=q.x+nx*(h+1.5),y=q.y+ny*(h+1.5),sc=rp(.55,.85);if(nearOther(x,y,r,6))continue;trees.push([x,y,sc]);}
    else if(pick<.62&&(zn==='down'||zn==='mid')){const x=q.x+nx*(h+.9),y=q.y+ny*(h+.9);if(nearOther(x,y,r,5))continue;props.push({k:'bin',x,y,th:Math.atan2(q.ty,q.tx)});posts.push([x,y,.8])}
    else if(pick<.72){const x=q.x+nx*(h+.7),y=q.y+ny*(h+.7);if(nearOther(x,y,r,5))continue;props.push({k:'hyd',x,y,th:0,col:Rp()<.6?0:1});posts.push([x,y,.6])}}
   // parked cars: parallel to the kerb, inside the kerb lane (avenues / boulevards / streets), skipped near junctions
   if(r.type!=='dia'){for(const side of [1,-1])for(let d=rp(14,26);d<tot-14;d+=rp(5.6,9)){if(Rp()>(r.type==='loc'?.34:.26))continue;const q=pointAt(r,d),zn=zone(q.x,q.y);if(zn==='out'||zn==='park')continue;
    const nx=-q.ty*side,ny=q.tx*side,o=h-1.15,x=q.x+nx*o,y=q.y+ny*o,th=Math.atan2(q.ty,q.tx)+(Rp()-.5)*.07;
    if(nearOther(x,y,r,11))continue;const hb=[x,y,2.25,.95,th];let bad=false;for(const c of props)if(c.k==='car'&&Math.abs(c.x-x)<5&&Math.abs(c.y-y)<5){bad=true;break}if(bad)continue;
    props.push({k:'car',x,y,th,col:PC[Math.floor(Rp()*PC.length)].map(v=>v*rp(.85,1.1)),kind:Rp()<.25?1:0,seed:Math.floor(Rp()*1e6)});boxes.push(hb)}}}
 }
 // ---- C5b (session 12): traffic lights + stop signs, road-works (cones / barrels / fences / hole), loose cones + barrels, highway billboards, power poles.
 // props: tl {x,y,th (= facing, towards approaching cars),arm,st 0 red/1 green/2 amber}, stop {x,y,th}, cone {x,y}, barrel {x,y}, rwb {x,y,th,len} fence piece,
 // rwsign {x,y,th}, hole {x,y,th,len,yt}, bb {x,y,th (= facing),w,h,z0,seed}, pole {x,y,th,h,seed,prev:[x,y,h,th]|null}. Circles -> `posts`, fences -> `boxes`.
 {const Rq=rng(77031),rq=(a,b)=>a+Rq()*(b-a),isStreet=r=>r.type==='art'||r.type==='dia'||r.type==='loc';
  const nearOther=(x,y,r,m)=>grid.any(x,y,(q,e)=>q!==r&&e<m);
  const bhit=(x,y,m)=>{const bx=[x,y,.3,.3,0];for(let i=Math.floor((x-1)/48);i<=Math.floor((x+1)/48);i++)for(let j=Math.floor((y-1)/48);j<=Math.floor((y+1)/48);j++){const l=hb.get(i+','+j);if(l)for(const o of l)if(obbHit(bx,o.box,m))return true}return false};
  // traffic lights at avenue / boulevard junctions (one mast per arm, on the stop-line side; arms alternate red / green)
  nodes.forEach((nd,ni)=>{if(nd.rad||nd.deg<3)return;const arms=roads.filter(r=>r.edge&&(r.edge.a===ni||r.edge.b===ni)&&isStreet(r));if(arms.length<3)return;
   arms.forEach((r,ai)=>{const start=r.edge.a===ni,tot=r.cs[r.cs.length-1],oh=Math.max(7.5,...arms.filter(o=>o!==r).map(o=>o.w/2)),q=pointAt(r,start?oh+5.6:tot-oh-5.6);
    let ux=q.tx,uy=q.ty;if(!start){ux=-ux;uy=-uy}const lx=-uy,ly=ux,x=q.x+lx*(r.w/2+.9),y=q.y+ly*(r.w/2+.9);
    if(grid.any(x,y,(o,e)=>o!==r&&e<1.5)||bhit(x,y,.3))return;
    props.push({k:'tl',x,y,th:Math.atan2(uy,ux),arm:Math.min(6.2,r.w/2+.6),st:Rq()<.12?2:(ai+nd.i+nd.j)&1});posts.push([x,y,.35])})});
  // stop signs where a side street ends on another road
  for(const r of roads){if(r.type!=='loc'||r.dead)continue;const tot=r.cs[r.cs.length-1];if(tot<30)continue;
   for(const start of [true,false]){const q=pointAt(r,start?10:tot-10);let ux=q.tx,uy=q.ty;if(!start){ux=-ux;uy=-uy}const lx=-uy,ly=ux,x=q.x+lx*(r.w/2+.8),y=q.y+ly*(r.w/2+.8);
    if(grid.any(x,y,(o,e)=>o!==r&&e<2)||bhit(x,y,.3))continue;props.push({k:'stop',x,y,th:Math.atan2(uy,ux)});posts.push([x,y,.25])}}
  // road-works: a closed kerb lane with striped fence, a hole + dirt, tapering cones, barrels, a warning sign upstream
  const rw=roads.filter(r=>(r.type==='art'||r.type==='loc')&&r.cs[r.cs.length-1]>150);let nrw=0;
  for(let tr=0;tr<900&&nrw<14&&rw.length;tr++){const r=rw[Math.floor(Rq()*rw.length)],tot=r.cs[r.cs.length-1],len=rq(10,20),d=rq(40,tot-40-len),q0=pointAt(r,d),zn=zone(q0.x,q0.y);if(zn==='out'||zn==='park')continue;
   const m=pointAt(r,d+len/2);if(nearOther(m.x,m.y,r,len/2+34)||props.some(p=>(p.k==='rwb'||p.k==='car')&&Math.hypot(p.x-m.x,p.y-m.y)<len/2+10&&p.k==='rwb'))continue;
   const side=Rq()<.5?1:-1,h=r.w/2,L=(dd,o)=>{const q=pointAt(r,dd);return[q.x-q.ty*side*o,q.y+q.tx*side*o,Math.atan2(q.ty,q.tx)]};
   // remove parked cars that would be inside the work zone
   for(let i=props.length-1;i>=0;i--){const p=props[i];if(p.k==='car'&&Math.hypot(p.x-m.x,p.y-m.y)<len/2+9){props.splice(i,1);const bi=boxes.findIndex(b=>Math.abs(b[0]-p.x)<.01&&Math.abs(b[1]-p.y)<.01);if(bi>=0)boxes.splice(bi,1)}}
   const hole=L(d+len/2,h-1.9);props.push({k:'hole',x:hole[0],y:hole[1],th:hole[2],len:len-1,yt:r.type});
   for(let s=0;s<len;s+=2.4){const f=L(d+s+1.2,h-3.5);props.push({k:'rwb',x:f[0],y:f[1],th:f[2],len:2.4});boxes.push([f[0],f[1],1.2,.1,f[2]])}
   for(const dd of [d,d+len]){const f=L(dd,h-3.5);props.push({k:'barrel',x:f[0],y:f[1]});posts.push([f[0],f[1],.7])}
   for(let i=0;i<6;i++){const t=i/5;for(const [dd,sgn] of [[d-1.2-(1-t)*12,1],[d+len+1.2+(1-t)*7,1]]){const c=L(dd,h-3.5+(1-t)*2.7);props.push({k:'cone',x:c[0],y:c[1]});posts.push([c[0],c[1],.5])}}
   const sg=pointAt(r,d-18);props.push({k:'rwsign',x:sg.x-sg.ty*side*(h+1.3),y:sg.y+sg.tx*side*(h+1.3),th:Math.atan2(sg.ty,sg.tx)});posts.push([sg.x-sg.ty*side*(h+1.3),sg.y+sg.tx*side*(h+1.3),.3]);nrw++}
  // loose cones / barrels in the gutter, a few knocked about
  for(const r of roads){if(!isStreet(r))continue;const tot=r.cs[r.cs.length-1];
   for(let d=rq(20,80);d<tot-20;d+=rq(110,260)){const q=pointAt(r,d),zn=zone(q.x,q.y);if(zn==='out'||nearOther(q.x,q.y,r,14))continue;const side=Rq()<.5?1:-1,o=r.w/2-rq(.4,1.3),x=q.x-q.ty*side*o,y=q.y+q.tx*side*o;
    if(Rq()<.65){props.push({k:'cone',x,y});posts.push([x,y,.5])}else{props.push({k:'barrel',x,y});posts.push([x,y,.7])}}}
  // billboards beside the ring highway (outside, facing the road), skipping the interchanges
  {let acc=rq(80,200);for(let i=0;i<RN;i++){const a=ring[i],b=ring[(i+1)%RN],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);acc-=l;if(acc>0)continue;acc=rq(260,520);
    const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,tx=dx/l,ty=dy/l;let nx=-ty,ny=tx;if(Math.hypot(mx+nx,my+ny)<Math.hypot(mx,my)){nx=-nx;ny=-ny}const o=14.9+rq(5,9),x=mx+nx*o,y=my+ny*o;
    if(grid.any(x,y,(r,e)=>r.type!=='hwy'&&e<22))continue;const w=rq(9,14);
    props.push({k:'bb',x,y,th:Math.atan2(-ny,-nx),w,h:rq(3.4,4.8),z0:rq(5,8),seed:Math.floor(Rq()*1e6),tx,ty});for(const sd of [-1,1])posts.push([x+tx*sd*w*.3,y+ty*sd*w*.3,.9])}}
  // wooden power poles with wires along side streets in houses / mid-rise / industry
  for(const r of roads){if(r.type!=='loc'||Rq()<.35)continue;const tot=r.cs[r.cs.length-1],side=Rq()<.5?1:-1;let prev=null;
   for(let d=rq(10,25);d<tot-12;d+=rq(34,42)){const q=pointAt(r,d),zn=zone(q.x,q.y);if(zn!=='house'&&zn!=='ind'&&zn!=='mid'){prev=null;continue}
    const nx=-q.ty*side,ny=q.tx*side,o=r.w/2+2.9,x=q.x+nx*o,y=q.y+ny*o;if(nearOther(x,y,r,8)||bhit(x,y,.5)){prev=null;continue}
    const P={k:'pole',x,y,th:Math.atan2(q.ty,q.tx),h:rq(8.5,10.5),seed:Math.floor(Rq()*1e6),prev:prev?[prev.x,prev.y,prev.h,prev.th]:null};props.push(P);posts.push([x,y,.55]);prev=P}}
 }

 // ---- C6 (session 13): parks (paths, ponds, benches, trees, bushes), wasteland lots, countryside (fields, hedgerows, woods, farms).
 // data: Track.paths [[x,y]..] polylines, Track.ponds {x,y,rx,ry,th,R2}, Track.benches {x,y,th}, Track.bushes [x,y,s,seed] (gfx only), Track.lots {x,y,r,seed},
 // Track.fields {x,y,hx,hy,th,k 0..4,seed}, Track.farms {x,y,th,seed,hs:[cx,cy,hx,hy,th],bn:[..],si:[x,y]}. Trees: 4th element 1 = cheap tree (1 blob). Circles -> trees / posts, solid things -> boxes.
 {const R6=rng(90017),r6=(a,b)=>a+R6()*(b-a);
  const bh=(x,y,m)=>{const bx=[x,y,.3,.3,0];for(let i=Math.floor((x-m)/48);i<=Math.floor((x+m)/48);i++)for(let j=Math.floor((y-m)/48);j<=Math.floor((y+m)/48);j++){const l=hb.get(i+','+j);if(l)for(const o of l)if(obbHit(bx,o.box,m))return true}return false};
  const rc=(x,y,m)=>!grid.any(x,y,(q,e)=>e<m);
  const paths=[],benches=[],bushes=[],lots=[],fields=[],farms=[];
  // ---- parks: 44 m lattice cells inside 'park' zones, clear of roads, flood-filled into clusters
  {const PS=44,cells=new Map();
   for(let i=-33;i<=33;i++)for(let j=-33;j<=33;j++){const x=i*PS+r6(-6,6),y=j*PS+r6(-6,6);if(zone(x,y)!=='park'||!rc(x,y,12)||bh(x,y,8))continue;cells.set(i+','+j,{x,y,i,j})}
   const seen=new Set(),cl=[];
   for(const [k,c] of cells){if(seen.has(k))continue;seen.add(k);const st=[c],cc=[];while(st.length){const a=st.pop();cc.push(a);for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){const kk=(a.i+di)+','+(a.j+dj),b=cells.get(kk);if(b&&!seen.has(kk)){seen.add(kk);st.push(b)}}}if(cc.length>=5)cl.push(cc)}
   const pp=[]; // all path points, for tree clearance
   for(const cc of cl){let cx=0,cy=0;for(const c of cc){cx+=c.x;cy+=c.y}cx/=cc.length;cy/=cc.length;
    // pond near the centre of big parks
    let pond=null;if(cc.length>=9){const c0=cc.reduce((a,b)=>Math.hypot(a.x-cx,a.y-cy)<Math.hypot(b.x-cx,b.y-cy)?a:b),rx=r6(9,17),ry=rx*r6(.55,.9);
     if(rc(c0.x,c0.y,rx+14)&&!bh(c0.x,c0.y,rx+8)){const th=r6(0,Math.PI);pond={x:c0.x,y:c0.y,rx,ry,th,R2:rx*rx*1.01};ponds.push(pond)}}
    // 1-2 winding paths between far cells, cut where they would touch a road / the pond
    const np=cc.length>=10?2:1;
    for(let q=0;q<np;q++){const A=cc[Math.floor(R6()*cc.length)];let B=A;for(let t=0;t<8;t++){const c=cc[Math.floor(R6()*cc.length)];if(Math.hypot(c.x-A.x,c.y-A.y)>Math.hypot(B.x-A.x,B.y-A.y))B=c}
     if(B===A)continue;const mx=(A.x+B.x)/2+r6(-25,25),my=(A.y+B.y)/2+r6(-25,25),W=[[A.x,A.y],[mx,my],[B.x,B.y]];
     let cur=[];const flush=()=>{if(cur.length>3)paths.push(cur);cur=[]};
     for(let sg=0;sg<2;sg++){const a=W[sg],b=W[sg+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(2,Math.ceil(L/6));
      for(let i=sg?1:0;i<=n;i++){const t=i/n,w=Math.sin(t*Math.PI)*10*(fbm(i/4+q*9+A.i,sg*5+A.j,63,2)-.5)*2,nx=-(b[1]-a[1])/L,ny=(b[0]-a[0])/L;let x=a[0]+(b[0]-a[0])*t+nx*w,y=a[1]+(b[1]-a[1])*t+ny*w;
       if(pond){const dx=x-pond.x,dy=y-pond.y,d=Math.hypot(dx,dy),R=Math.max(pond.rx,pond.ry)+4;if(d<R){x=pond.x+dx/(d||1)*R;y=pond.y+dy/(d||1)*R}}
       if(!rc(x,y,5)||zone(x,y)!=='park'){flush();continue}cur.push([x,y]);pp.push([x,y])}}
     flush()}
    // benches beside paths
    for(const P of paths.slice(-np)){for(let i=5;i<P.length-2;i+=r6(7,13)|0){const a=P[i],b=P[i+1],tx=b[0]-a[0],ty=b[1]-a[1],l=Math.hypot(tx,ty)||1,sd=R6()<.5?1:-1,x=a[0]-ty/l*sd*2.3,y=a[1]+tx/l*sd*2.3,th=Math.atan2(ty,tx)+(sd>0?Math.PI:0);
      if(!rc(x,y,6))continue;benches.push({x,y,th});boxes.push([x,y,.9,.27,th])}}
    // trees (clustered, meadows left open) + bushes
    for(const c of cc){const n=Math.floor(r6(1.2,4.6));for(let t=0;t<n;t++){const x=c.x+r6(-PS/2,PS/2),y=c.y+r6(-PS/2,PS/2);
      if(fbm(x/55,y/55,64,2)<.36||!rc(x,y,9)||zone(x,y)!=='park'||bh(x,y,3))continue;
      let bad=false;for(const p of ponds){if(Math.hypot(x-p.x,y-p.y)<Math.max(p.rx,p.ry)+3){bad=true;break}}if(bad)continue;
      for(const p of pp){if(Math.abs(p[0]-x)<3.5&&Math.abs(p[1]-y)<3.5){bad=true;break}}if(bad)continue;
      trees.push([x,y,r6(.85,1.5)])}
     const nb=Math.floor(r6(0,3));for(let t=0;t<nb;t++){const x=c.x+r6(-PS/2,PS/2),y=c.y+r6(-PS/2,PS/2);if(!rc(x,y,8)||zone(x,y)!=='park')continue;let bad=false;for(const p of pp){if(Math.abs(p[0]-x)<2.5&&Math.abs(p[1]-y)<2.5){bad=true;break}}for(const p of ponds){if(Math.hypot(x-p.x,y-p.y)<Math.max(p.rx,p.ry)+2){bad=true;break}}if(!bad)bushes.push([x,y,r6(.7,1.5),Math.floor(R6()*1e6)])}}}}
  // ---- wasteland lots: empty ground between buildings (dirt, weeds, junk)
  for(let t=0;t<3400&&lots.length<120;t++){const a=r6(0,TAU),rr=Math.sqrt(R6())*1240,x=Math.cos(a)*rr,y=Math.sin(a)*rr,zn=zone(x,y);if(zn==='out'||zn==='park'||zn==='down')continue;
   const rad=r6(9,21);if(!rc(x,y,rad+5)||bh(x,y,rad+2))continue;let bad=false;for(const l of lots){if(Math.hypot(l.x-x,l.y-y)<l.r+rad+10){bad=true;break}}if(bad)continue;
   for(const p of ponds){if(Math.hypot(x-p.x,y-p.y)<rad+20){bad=true;break}}if(bad)continue;lots.push({x,y,r:rad,seed:Math.floor(R6()*1e6)})}
  // junk on the lots = small solid things (crates / barrels / tyres as gfx only) - the lot centre gets one big skip / container box
  for(const l of lots){if(R6()<.4){const th=r6(0,Math.PI),x=l.x+r6(-l.r*.3,l.r*.3),y=l.y+r6(-l.r*.3,l.r*.3);l.sk={x,y,th};boxes.push([x,y,2.2,1.1,th])}}
  // ---- countryside outside the ring: fields (+ hedgerow trees), woods, farms
  {const CS=140,cells=[];
   for(let i=-24;i<=24;i++)for(let j=-24;j<=24;j++){const x=i*CS+r6(-8,8),y=j*CS+r6(-8,8),r=Math.hypot(x,y),R=ringR(Math.atan2(y,x));if(r<R+80||r>R+620)continue;cells.push({x,y,i,j})}
   let nFarm=0;
   for(const c of cells){const n=fbm(c.x/500+7,c.y/500+3,65,2),u=R6();
    if(nFarm<7&&u<.035&&Math.hypot(c.x,c.y)>ringR(Math.atan2(c.y,c.x))+170){ // farm yard
     const th=r6(0,Math.PI),cs=Math.cos(th),sn=Math.sin(th),W=(lx,ly)=>[c.x+lx*cs-ly*sn,c.y+lx*sn+ly*cs],h=W(-16,-8),b=W(14,6),si=W(30,-6),hs=[h[0],h[1],6.4,4.4,th+r6(-.1,.1)],bn=[b[0],b[1],10,6,th+r6(-.06,.06)];
     boxes.push(hs,bn);posts.push([si[0],si[1],6.5]); // silo = collision circle r 2.6 (drawn in citygfx)
     farms.push({x:c.x,y:c.y,th,seed:Math.floor(R6()*1e6),hs,bn,si});nFarm++;
     // windbreak trees round the yard
     for(let k=0;k<9;k++){const a=r6(0,TAU),d=r6(34,48);trees.push([c.x+Math.cos(a)*d,c.y+Math.sin(a)*d,r6(1,1.6),1])}continue}
    if(n>.34&&u<.74){ // field
     const hx=r6(28,50),hy=r6(24,44),th=Math.round(fbm(c.x/700,c.y/700,61)*8)*.4+r6(-.05,.05),kk=Math.floor(R6()*5);
     fields.push({x:c.x,y:c.y,hx,hy,th,k:kk,seed:Math.floor(R6()*1e6)});
     if(R6()<.42){const cs=Math.cos(th),sn=Math.sin(th),sd=R6()<.5?1:-1;for(let d=-hx;d<hx;d+=r6(8,14)){const x=c.x+d*cs-sd*(hy+3)*sn,y=c.y+d*sn+sd*(hy+3)*cs;trees.push([x,y,r6(.9,1.5),1])}}}
    else if(u<.88){ // wood
     const nt=Math.floor(r6(8,16)),rw=r6(18,38);for(let k=0;k<nt;k++){const a=r6(0,TAU),d=Math.sqrt(R6())*rw;trees.push([c.x+Math.cos(a)*d,c.y+Math.sin(a)*d,r6(.8,1.7),1])}}}}
  Track.paths=paths;Track.benches=benches;Track.bushes=bushes;Track.lots=lots;Track.fields=fields;Track.farms=farms;Track.ponds=ponds;
  info_.parks=paths.length;info_.ponds=ponds.length;info_.lots=lots.length;info_.fields=fields.length;info_.farms=farms.length}
 bridgeStructure();
 info_.buildings=buildings.length;info_.props=props.length}
const info_={};
// ---- C10.4 bridge structure data (called from init() after everything else exists): clear the footprint, then add rails (deck layer), retaining walls, abutments and piers (ground layer)
// deckBoxes = rails, only active while the car is on a deck (Car.z > .8); ground boxes (walls, piers) are ignored while the car is high (Car.z > 1.3). b.piers = [{d,x,y,th,h}], b.fillA / b.fillB = where the solid fill ends.
const deckBoxes=[],foot=[];
function bridgeStructure(){
 const inFoot=(x,y)=>{const d=deckAt(x,y,3);return d&&d.h>.3};
 for(let i=props.length-1;i>=0;i--)if(inFoot(props[i].x,props[i].y))props.splice(i,1);
 for(let i=posts.length-1;i>=0;i--)if(inFoot(posts[i][0],posts[i][1]))posts.splice(i,1);
 for(let i=trees.length-1;i>=0;i--)if(inFoot(trees[i][0],trees[i][1]))trees.splice(i,1);
 const bset=new Set(barriers.map(q=>q.b));
 for(let i=boxes.length-1;i>=0;i--)if(!bset.has(boxes[i])&&inFoot(boxes[i][0],boxes[i][1]))boxes.splice(i,1);
 for(const b of bridges){const r=b.road,s=r.cs,hw=b.w/2;b.piers=[];
  let dFA=b.d0,dFB=b.d1;for(let d=b.d0;d<=b.dX;d+=1)if(liftAt(r,d)>=BR.fill){dFA=d;break}for(let d=b.d1;d>=b.dX;d-=1)if(liftAt(r,d)>=BR.fill){dFB=d;break}b.fillA=dFA;b.fillB=dFB;
  for(let d=b.d0;d<b.d1-1;d+=6){const d2=Math.min(b.d1,d+6),pa=ptAt(r,s,d),pb=ptAt(r,s,d2),hm=liftAt(r,(d+d2)/2);if(hm<.45)continue;
   const th=Math.atan2(pb.y-pa.y,pb.x-pa.x),l=Math.hypot(pb.x-pa.x,pb.y-pa.y),nx=-Math.sin(th),ny=Math.cos(th),mx=(pa.x+pb.x)/2,my=(pa.y+pb.y)/2;
   for(const sd of [1,-1]){const o=hw+.3,bx=[mx+nx*sd*o,my+ny*sd*o,l/2+.1,.25,th];deckBoxes.push(bx);if(hm>.6&&hm<BR.fill+.4)boxes.push(bx.slice())}}
  for(const d of [dFA,dFB]){const p=ptAt(r,s,d);boxes.push([p.x,p.y,.4,hw+.55,p.h])}
  const st=[b.dX-b.hs,b.dX+b.hs];for(let k=1;k<9;k++){const a=b.dX-b.hs-24*k,c=b.dX+b.hs+24*k;if(a>dFA+10)st.push(a);if(c<dFB-10)st.push(c)}
  for(const d of st){const p=ptAt(r,s,d),th=p.h,nx=-Math.sin(th),ny=Math.cos(th),h=liftAt(r,d);b.piers.push({d,x:p.x,y:p.y,th,h});
   for(const sd of [1,-1])boxes.push([p.x+nx*sd*(hw-1.8),p.y+ny*sd*(hw-1.8),.75,.75,th])}}
 // C10.9 dead-end barrier across each Link Road tail (striped fence + barrels + cones, fence collides)
 for(const r of roads){if(!r.link)continue;const P=r.pts,n=P.length,e=P[n-1],q=P[n-4],h=Math.atan2(e[1]-q[1],e[1]===q[1]&&e[0]===q[0]?1:e[0]-q[0]),c=Math.cos(h),sn=Math.sin(h),ex=e[0]-c*8,ey=e[1]-sn*8,ph=h+Math.PI/2;
  for(let i=-2;i<=2;i++){const o=i*2.4,x=ex-sn*o,y=ey+c*o;props.push({k:'rwb',x,y,th:ph,len:2.4});boxes.push([x,y,1.2,.12,ph])}
  for(const o of [-6.4,6.4]){const x=ex-sn*o,y=ey+c*o;props.push({k:'barrel',x,y});posts.push([x,y,.7])}
  for(let i=0;i<5;i++){const o=(i-2)*2.6,d=7+(i%2)*3.5,x=ex-c*d-sn*o,y=ey-sn*d+c*o;props.push({k:'cone',x,y});posts.push([x,y,.5])}}
 // C10.7b footbridges: visual-only concrete spans over avenues / boulevards (deck 5.2 m up, stair towers collide on the ground, nothing collides up on the deck)
 {const hs01=(a,b)=>{const v=Math.sin(a*91.7+b*47.3+5.1)*43758.5453;return v-Math.floor(v)};let nf=0;const placed=[];
  for(const r of roads){if(nf>=7)break;if(r.type!=='art'&&r.type!=='dia'||r.link)continue;const cs=cumLen(r);
   for(let d=70;d<cs[cs.length-1]-70&&nf<7;d+=30){if(hs01(r.id,Math.floor(d/30))>.22)continue;
    const p=ptAt(r,cs,d),pa=ptAt(r,cs,d-28),pb=ptAt(r,cs,d+28);let dv=Math.abs(pa.h-pb.h);dv=Math.min(dv,2*Math.PI-dv);if(dv>.1)continue;
    const z=zone(p.x,p.y);if(z==='out'||z==='park')continue;if(roadsNear(p.x,p.y,r,38).length)continue;
    if(placed.some(q=>Math.hypot(q[0]-p.x,q[1]-p.y)<200))continue;
    if(bridges.some(b=>b.samples.some(q=>Math.hypot(q[0]-p.x,q[1]-p.y)<80)))continue;
    const nx=-Math.sin(p.h),ny=Math.cos(p.h),off=r.w/2+3.4,T=[[p.x+nx*off,p.y+ny*off],[p.x-nx*off,p.y-ny*off]];
    const bad=T.some(t=>boxes.some(b=>Math.hypot(b[0]-t[0],b[1]-t[1])<3.6+Math.max(b[2],b[3]))||posts.some(b=>Math.hypot(b[0]-t[0],b[1]-t[1])<3.6)||trees.some(b=>Math.hypot(b[0]-t[0],b[1]-t[1])<4.2)||props.some(b=>b.k==='car'&&Math.hypot(b.x-t[0],b.y-t[1])<5));
    if(bad)continue;
    foot.push({x:p.x,y:p.y,th:p.h+Math.PI/2,h:p.h,hx:off+1.3,road:r.id,name:'Footbridge '+(foot.length+1),tw:T});placed.push([p.x,p.y]);nf++;
    for(const t of T)boxes.push([t[0],t[1],1.3,1.3,p.h])}}}}


// ---- mini-map (car-centred window, north-up): roads drawn by type
const mini={local:true,range:760,draw(g,tx,ty,sc,day,car,x0,y0,w,hh){
 const hx=w/2/sc+30,hy=hh/2/sc+30,cx=car.x,cy=car.y;g.fillStyle=day?'rgba(205,218,196,.55)':'rgba(24,32,28,.7)';g.fillRect(x0,y0,w,hh);
 const vis=roads.filter(r=>r.bb[2]>cx-hx&&r.bb[0]<cx+hx&&r.bb[3]>cy-hy&&r.bb[1]<cy+hy);g.lineJoin=g.lineCap='round';
 const pass=(cas)=>{for(const r of vis){const col=r.type==='hwy'?(cas?(day?'#8a5a10':'#5a4012'):(day?'#f2b43c':'#b8862a')):cas?(day?'#8a93a3':'#161b24'):(day?'#fff':'#4a5468');
  g.strokeStyle=col;g.lineWidth=Math.max(r.type==='loc'?1.2:1.6,r.w*sc)+(cas?1.6:0);g.beginPath();r.pts.forEach((p,i)=>i?g.lineTo(tx(p[0]),ty(p[1])):g.moveTo(tx(p[0]),ty(p[1])));if(r.closed)g.closePath();g.stroke()}};
 pass(true);pass(false);
 // C10.8 bridges: orange casing + light deck line so flyovers / overbridges stand out on the map
 for(const b of bridges){const sm=b.samples;if(!sm||sm.length<2)continue;let seen=false;for(const q of sm)if(Math.abs(q[0]-cx)<hx&&Math.abs(q[1]-cy)<hy){seen=true;break}if(!seen)continue;
  const path=()=>{g.beginPath();sm.forEach((q,i)=>i?g.lineTo(tx(q[0]),ty(q[1])):g.moveTo(tx(q[0]),ty(q[1])));g.stroke()};
  g.strokeStyle='#ff7a1a';g.lineWidth=Math.max(3.4,b.w*sc+2.6);path();g.strokeStyle=day?'#fffbe8':'#d6d2b8';g.lineWidth=Math.max(1.8,b.w*sc*.8);path()}
 // M2 (s20): checkpoint-run beacon on the mini-map; off-window targets are pinned to the edge so the dot also points the way
 if(typeof Trial!=='undefined'&&Trial.on){const mx=x0+w/2,my=y0+hh/2;let vx=tx(Trial.tx)-mx,vy=ty(Trial.ty)-my;const k=Math.min(1,(w/2-8)/(Math.abs(vx)||1e-6),(hh/2-8)/(Math.abs(vy)||1e-6));vx*=k;vy*=k;const pu=1+.2*Math.sin(performance.now()/200);
  g.fillStyle='rgba(53,230,160,.3)';g.beginPath();g.arc(mx+vx,my+vy,8*pu,0,7);g.fill();g.fillStyle='#35e6a0';g.strokeStyle='#05120c';g.lineWidth=1.5;g.beginPath();g.arc(mx+vx,my+vy,4.2,0,7);g.fill();g.stroke()}}};

// ---- C2.9 audit (node test + shown in the log): lengths, longest straight, connectivity, loose road ends
function audit(){const out={roads:roads.length,km:{}};for(const t in TY)out.km[t]=+(roads.filter(r=>r.type===t).reduce((a,r)=>a+r.len,0)/1000).toFixed(2);
 out.totalKm=+(roads.reduce((a,r)=>a+r.len,0)/1000).toFixed(2);
 let ls=0,lr='';for(const r of roads){if(r.type==='rab')continue;const p=r.pts;let st=0,h0=0;for(let i=1;i<p.length;i++){const h=Math.atan2(p[i][1]-p[i-1][1],p[i][0]-p[i-1][0]);if(i===st+1)h0=h;let d=Math.abs(h-h0);d=Math.min(d,TAU-d);if(d>.09){st=i-1;h0=h}else if((i-st)*10>ls){ls=(i-st)*10;lr=r.name}}}
 out.longestStraightM=ls;out.longestStraightOn=lr;
 out.interchanges=inter.map(x=>({no:x.no,ok:x.ok,roads:nodes[x.n].deg}));
 // loose ends: a road end must lie on / next to another road (or be a designed dead end)
 const loose=[];for(const r of roads){if(r.closed||r.dead)continue;for(const p of [r.pts[0],r.pts[r.pts.length-1]]){let ok=false;
   const q=grid.near(p[0],p[1]);if(q){ // any OTHER road within its half width + 4 m
    let l=[];for(let ci=-1;ci<=1;ci++)for(let cj=-1;cj<=1;cj++)l=l.concat(grid.m.get((Math.floor(p[0]/32)+ci)*100003+Math.floor(p[1]/32)+cj)||[]);for(let k=0;k<l.length;k+=2){if(l[k]===r)continue;const s=l[k+1],pp=l[k].pts,a=pp[s],b=pp[(s+1)%pp.length],dx=b[0]-a[0],dy=b[1]-a[1];let t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1);t=t<0?0:t>1?1:t;if(Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)<l[k].w/2+4){ok=true;break}}}
   if(!ok)loose.push(r.name+' @'+Math.round(p[0])+','+Math.round(p[1]))}}
 out.looseEnds=loose;out.deadEndStreets=roads.filter(r=>r.dead&&r.type==='loc').length;out.nodes=nodes.filter(n=>n.deg>0).length;out.start=start;return out}

const kmTot=roads.reduce((a,r)=>a+r.len,0)/1000;
return{id:'city',name:'Big City',desc:'A big free-roam city, about 2.7 km across: a six-lane ring highway with interchanges, avenues, side streets and roundabouts. Uneven, patchy and lived-in rather than perfect. Buildings, parked cars, street furniture, traffic lights, road-works and billboards included (more props, parks and night lighting are still coming).',lap:false,
 info:[['Type','Free roam city'],['Size','~2.7 km across'],['Roads',kmTot.toFixed(0)+' km'],['Highway','6 lanes, '+(hwy.len/1000).toFixed(1)+' km ring'],['Flyovers',bridges.filter(b=>b.kind==='fly').length+' (deck 6.8 m, ~7 % ramps)'],['Overbridges',bridges.filter(b=>b.kind==='over').length+' over the ring highway'],['Footbridges',foot.length+' over avenues']],
 boxes,trees,posts,props,barriers,islands,buildings,bprops,ponds,init,TY,start,roads,ring,nodes,inter,TY,ringR,zone,rEdge,covers,where,dist,mu,nearest,mini,audit,ready:true,bridges,foot,deckBoxes,hgt,liftAt,deckAt,BR}})();
Maps.city=City;
