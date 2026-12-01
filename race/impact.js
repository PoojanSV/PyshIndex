// impact.js (session 25) - THE IMPACT MODEL. One place that turns "the car hit something" into damage numbers.
// physics.js uses it for engine / steering penalties + effects, damage.js (CarBody) for the SHAPE of the crush, so both always agree.
//
// Input of every function: v = effective closing speed in m/s along the contact normal, w = width of the obstacle face in m.
//  - v is already shared by mass: hitting a static obstacle = full speed, hitting another car = about half (both cars crumple).
//  - w: pole .24, tree trunk .5-1.3, wall / building = its face width (clamped).
//
// Stages (what a real car does):
//   v <  2.2 m/s (8 km/h)   bumper cover + foam absorb it: NOTHING permanent
//   2.2 .. 5 m/s            cosmetic: shallow dent in the bumper cover (max 3.5 cm), paint scuffs, no cracks, no broken parts
//   5 .. 8 m/s              real dent (3-20 cm), a lamp can crack, the front lip can droop
//   8 .. 14 m/s             crumple zone works (20-55 cm), glass can crack, lip tears off
//   > 14 m/s (50 km/h)      severe: 55 cm - 1 m, engine / steering damaged
// Crush depth is linear in speed (constant crumple-zone stiffness, E = k d^2 / 2): about 5.5 cm per extra m/s, so 15.5 m/s (56 km/h) into a wall is ~0.6 m, like a NCAP test.
const Impact=(()=>{
const cl=(x,a,b)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const MU_CAR=1300/(1300+1200);   // share of the closing speed that ends up in this car when it hits another car of similar weight
// permanent crush depth (m) for a rigid obstacle
function depth(v,w){if(!(v>2.2))return 0;let d=.035*ss(2.2,5,v);if(v>5)d+=.055*(v-5);
 const kw=1+.45*(1-ss(.25,1.4,w==null?1.2:w));   // a narrow object (pole, tree) punches in deeper than a wall spreading the same energy
 return Math.min(1,d*kw)}
// 0..1 severity used for engine / steering damage and the HUD damage number (1 = about 55 cm of crush)
function sev(v,w){return cl(depth(v,w)/.55,0,1)}
// 0..1 cosmetic scuffing (paint) - starts at 5 km/h, full at 16 km/h
function cosm(v){return ss(1.5,4.5,v)}
// full description for the crush field. side = flank hit (door area, little room to crush), roof = rolled onto the roof
function describe(v,w,side,roof){let d=depth(v,w);d=roof?Math.min(.2,d*.5):side?Math.min(.24,d*.7):d;
 return{d,w0:cl(.4*(w==null?1.2:w)+.1,.12,.95),fall:.25+.7*d,Lc:roof?.4:side?.7:.5+2*d}}
return{depth,sev,cosm,describe,MU_CAR}})();
