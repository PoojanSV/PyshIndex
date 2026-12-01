// Car roster (Cars), saved settings (Cfg) and saved best laps (Rec). Stored in localStorage; silently skipped if the browser blocks it.
// Car spec: m kg, pw engine torque multiplier, gr 5 forward ratios, rev reverse ratio, fd final drive, grip tarmac grip multiplier,
// off = grip on kerb/grass (defaults to grip), lim rev limiter, body [x,y,z] scale, roof:false = open top, col = default paint index.
const Cars=[
{id:'hatch',name:'Street Hatch',desc:'Light, quick to rev and forgiving. A good first car for learning the clutch.',m:1050,pw:.78,gr:[3.7,2.25,1.55,1.15,.9],rev:3.5,fd:3.9,grip:1,lim:6800,body:[.93,1.06,1],col:1},
{id:'coupe',name:'Sport Coupe',desc:'The original Stickshift car: balanced, sharp and honest.',m:1200,pw:1,gr:[3.6,2.2,1.5,1.1,.85],rev:3.4,fd:3.7,grip:1,lim:7300,spoiler:1,body:[1,1,1],col:0},
{id:'muscle',name:'Muscle V8',desc:'Huge torque and tall gearing. Heavy, and happy to light up its rear tyres.',m:1550,pw:1.75,gr:[3.2,2.1,1.45,1.08,.8],rev:3.2,fd:3.3,grip:.92,lim:6300,spoiler:1,body:[1.05,.97,1.08],col:6},
{id:'rally',name:'Rally Turbo',desc:'Grippy on every surface, even kerbs and grass. Short gears and a strong mid-range.',m:1250,pw:1.3,gr:[3.5,2.2,1.55,1.18,.92],rev:3.4,fd:3.8,grip:1.12,off:1.45,lim:7000,spoiler:2,body:[.98,1.08,1],col:2},
{id:'roadster',name:'Classic Roadster',desc:'Open-top, featherweight and short on power. Pure feel: keep the revs up.',m:900,pw:.58,gr:[3.4,2.05,1.38,1.02,.82],rev:3.3,fd:3.7,grip:.97,lim:6500,roof:false,body:[.97,.94,.96],col:4}];
Cars.paints=[['Red',0xc0392b],['Blue',0x2f6fdd],['Yellow',0xe8b923],['White',0xe9edf2],['Green',0x1e9e5a],['Orange',0xe8731a],['Black',0x16181d]];

const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const Cfg=Object.assign({car:'coupe',cols:{},master:.8,engine:.8,sfx:.8,shiftSnd:1,steerSens:1,dead:.1,clutch:1,engStart:1,units:'kmh',cam:'chase',day:0,fs:1,tclutch:1,tsteer:1,assist:1,trans:0,gfx:'high',fps:0,cap:60,dyn:1,rain:0,dmgfx:1,smap:1,map:'circuit'},store.get('stickshift.cfg')||{gfx:(typeof matchMedia!=='undefined'&&matchMedia('(pointer:coarse)').matches)||(typeof navigator!=='undefined'&&(navigator.hardwareConcurrency||8)<=4)?'med':'high'});
if(!Cars.some(c=>c.id===Cfg.car))Cfg.car='coupe';if(!Cfg.cols||typeof Cfg.cols!=='object')Cfg.cols={};if(!Maps[Cfg.map])Cfg.map='circuit';
// Graphics presets. pr = max pixel ratio, scale = render-resolution factor, map = shadow-map size (0 = no shadows), spots = headlights, far = view distance factor, smoke = emit 1 in N tyre-smoke puffs
Cfg.Q={low:{pr:1,scale:.7,map:0,spots:1,far:.55,smoke:4},med:{pr:1.25,scale:1,map:1024,spots:2,far:.85,smoke:3},high:{pr:2,scale:1,map:2048,spots:2,far:1,smoke:2}};
Cfg.q=()=>Cfg.Q[Cfg.gfx]||Cfg.Q.high;
Cfg.save=()=>store.set('stickshift.cfg',Cfg);
Cfg.colOf=s=>Cfg.cols[s.id]!==undefined?Cfg.cols[s.id]:(s.col||0);

const Rec=(()=>{let b=store.get('stickshift.best')||{};return{get:id=>b[id]||0,set(id,t){b[id]=t;store.set('stickshift.best',b)},clear(){b={};store.set('stickshift.best',b)}}})();
