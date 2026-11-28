// Maps: `Maps.circuit` (this file, closed Catmull-Rom loop) and `Maps.city` (city.js). `Track` is always the ACTIVE map (see progress.md C1.2 for the interface).
// Circuit: closed loop, surface grip lookup. Units: metres.
const Circuit=(()=>{
const CP=[[0,0],[120,-10],[240,20],[320,100],[300,200],[200,250],[100,230],[40,300],[-60,280],[-120,190],[-100,80],[-40,30]],W=14,pts=[],n=CP.length;
for(let i=0;i<n;i++){const p0=CP[(i+n-1)%n],p1=CP[i],p2=CP[(i+1)%n],p3=CP[(i+2)%n];
 for(let k=0;k<16;k++){const t=k/16,t2=t*t,t3=t2*t;
  pts.push([0,1].map(j=>.5*(2*p1[j]+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t2+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t3)))}}
function dist(x,y){let best=1e9;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],dx=b[0]-a[0],dy=b[1]-a[1];
 let t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy);t=t<0?0:t>1?1:t;const d=Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);if(d<best)best=d}return best}
const mu=(x,y)=>{const d=dist(x,y);return d<W/2+.3?1.15:d<W/2+2?.95:.55}; // asphalt / kerb / grass
// trees: [x, y, scale]. Same seeded layout the renderer always used; physics collides with their trunks (radius .4*scale).
let sd=7;const rnd=()=>(sd=sd*16807%2147483647)/2147483647,trees=[];
for(let i=0;i<500;i++){const x=-330+rnd()*780,y=-180+rnd()*640,s=.7+rnd()*.9;if(dist(x,y)>14+2*s)trees.push([x,y,s])}
// edge posts: same layout the renderer draws (every 3rd point, W/2+2 m from the centre line, both sides); physics collides with them (post radius ~.12 m)
const posts=[];for(let i=0;i<pts.length;i+=3){const a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),nx=-dy/l,ny=dx/l,o=W/2+2;
 posts.push([pts[i][0]+nx*o,pts[i][1]+ny*o,.3],[pts[i][0]-nx*o,pts[i][1]-ny*o,.3])}
// nearest centre-line point + heading, used by 'back to track'
function nearest(x,y){let best=1e9,bi=0;for(let i=0;i<pts.length;i++){const d=Math.hypot(x-pts[i][0],y-pts[i][1]);if(d<best){best=d;bi=i}}
 const a=pts[bi],b=pts[(bi+1)%pts.length];return{x:a[0],y:a[1],th:Math.atan2(b[1]-a[1],b[0]-a[0])}}
// progress round the loop, 0..1 (0 = start line, increasing in driving direction): nearest centre-line segment + fraction along it
function prog(x,y){let best=1e9,bp=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],dx=b[0]-a[0],dy=b[1]-a[1];
 let t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy);t=t<0?0:t>1?1:t;const d=Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);if(d<best){best=d;bp=(i+t)/pts.length}}return bp}
return{id:'circuit',name:'Country Circuit',desc:'The original closed loop: ribbon road, kerbs, edge posts and pine trees. Laps, best times and 1-vs-1 races.',lap:true,boxes:[],mini:{},info:[['Type','Closed circuit'],['Length',(pts.reduce((a,p,i)=>a+Math.hypot(pts[(i+1)%pts.length][0]-p[0],pts[(i+1)%pts.length][1]-p[1]),0)/1000).toFixed(1)+' km'],['Play','Laps, best times, 1-v-1 races']],
 where:(x,y)=>{const d=dist(x,y);return d<W/2+.3?'Track':d<W/2+2?'Kerb':'Grass'},pts,W,dist,mu,trees,posts,nearest,prog,start:{x:pts[0][0],y:pts[0][1],th:Math.atan2(pts[1][1]-pts[0][1],pts[1][0]-pts[0][0])}}})();
const Maps={circuit:Circuit};let Track=Circuit;Maps.use=id=>{Track=Maps[id]||Maps.circuit;if(Track.init&&!Track.built){Track.built=1;Track.init()}return Track}; // heavy map data (city buildings) is generated lazily on first use, BEFORE Car.setMap builds the collision grid
