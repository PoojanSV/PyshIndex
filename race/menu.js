// Menus: main / pause / garage / settings / controls / records. Mouse, keyboard (arrows, Enter, Esc) and gamepad (D-pad, A, B).
// Game flow (start/resume/restart/toMenu) lives in main.js as `Game`.
const Menu=(()=>{
const root=document.getElementById('menu'),$=id=>document.getElementById(id),P={};
document.querySelectorAll('#menu .panel').forEach(p=>P[p.id.slice(2)]=p);
let cur=null,stack=[],gi=0;const api={cam:'main'};
const OPTS={shiftSnd:{v:[1,0],l:['On','Off']},clutch:{v:[1,0],l:['Pressure-sensitive','Simulated pedal']},engStart:{v:[1,0],l:['On','Off']},
 units:{v:['kmh','mph'],l:['km/h','mph']},cam:{v:['chase','cockpit'],l:['Chase','Cockpit']},day:{v:[0,.5,1],l:['Night','Dusk','Day']},fs:{v:[1,0],l:['On','Off']},trans:{v:[0,1],l:['Manual (H-pattern)','Automatic']},smap:{v:[1,0,2],l:['Normal','Eco (early shifts)','Sport (late shifts)']},gfx:{v:['low','med','high'],l:['Low (fastest)','Medium','High']},fps:{v:[0,1],l:['Off','On']},cap:{v:[60,30,0],l:['60 FPS (steady)','30 FPS (battery saver)','Display rate (uncapped)']},dyn:{v:[1,0],l:['On (keeps FPS steady)','Off (fixed resolution)']},rain:{v:[0,1],l:['Clear','Rain (key U)']},dmgfx:{v:[1,0],l:['On (pull, power loss, rollovers)','Off (looks only)']},tclutch:{v:[1,0],l:['Auto (assisted)','Manual']},assist:{v:[1,2,0],l:['Balanced (recommended)','Arcade (very grippy)','Realistic (slidey)']},tsteer:{v:[1,0],l:['Steering wheel','Slide strip']}};
const carIdx=()=>Math.max(0,Cars.findIndex(c=>c.id===Cfg.car)),hex=n=>'#'+n.toString(16).padStart(6,'0');
const ft=ms=>{const s=ms/1000;return Math.floor(s/60)+':'+(s%60).toFixed(2).padStart(5,'0')};
const preview=()=>Render.setCar(Cars[gi],Cfg.colOf(Cars[gi]));
const maps=()=>Object.values(Maps).filter(m=>m&&m.id);let mi=0;
function mapView(){const m=maps()[mi];$('mp-desc').textContent=m.desc;$('mp-stats').innerHTML=(m.info||[]).map(r=>'<div class="rr"><span>'+r[0]+'</span><b>'+r[1]+'</b></div>').join('');
 $('b-selmap').textContent=m===Track?'✓ Current map (back)':'Drive this map'}

function label(b){const k=b.dataset.opt,pb=b.querySelector('b');
 if(k==='map')pb.textContent=maps()[mi].name;
 else if(k==='car')pb.textContent=Cars[gi].name;
 else if(k==='color'){const pc=Cars.paints[Cfg.colOf(Cars[gi])];pb.innerHTML='<i class="dot" style="background:'+hex(pc[1])+'"></i>'+pc[0]}
 else{const o=OPTS[k];pb.textContent=o.l[o.v.indexOf(Cfg[k])]}}
function cyc(b,d){const k=b.dataset.opt;
 if(k==='map'){mi=(mi+d+maps().length)%maps().length;mapView()}
 else if(k==='car'){gi=(gi+d+Cars.length)%Cars.length;preview()}
 else if(k==='color'){const s=Cars[gi];Cfg.cols[s.id]=(Cfg.colOf(s)+d+Cars.paints.length)%Cars.paints.length;Cfg.save();preview()}
 else{const o=OPTS[k];Cfg[k]=o.v[(o.v.indexOf(Cfg[k])+d+o.v.length)%o.v.length];Cfg.save();if(k==='day')Input.S.day=+Cfg.day||0;if(k==='gfx'){Render.applyQuality();Hud.rs()}if(k==='dyn'&&!Cfg.dyn)Render.setDyn(1)} // time of day previews live behind the menu
 label(b);if(k==='car'||k==='color')garage()}

function garage(){const s=Cars[gi],st=Car.stats(s),mph=Cfg.units==='mph',cl=v=>Math.round(Math.max(.04,Math.min(1,v))*100),
 bar=(n,v,t)=>'<div class="st"><span>'+n+'</span><i><u style="width:'+cl(v)+'%"></u></i><em>'+t+'</em></div>';
 $('g-desc').textContent=s.desc;
 $('g-stats').innerHTML=bar('Power',st.hp/320,st.hp+' hp')+bar('Lightness',(1700-s.m)/850,s.m+' kg')+bar('Grip',s.grip/1.3,(s.grip*100).toFixed(0))+
  bar('Top speed',st.top/300,mph?Math.round(st.top*.621)+' mph':st.top+' km/h')+bar('Redline',s.lim/7500,s.lim+' rpm');
 $('b-select').textContent=s.id===Cfg.car?'✓ Selected (back)':'Select this car'}
function records(){$('r-list').innerHTML=Cars.map(c=>{const t=Rec.get(c.id);return'<div class="rr"><span>'+c.name+'</span><b>'+(t?ft(t):'—')+'</b></div>'}).join('')}
function settings(){P.settings.querySelectorAll('input[type=range]').forEach(r=>{r.value=Cfg[r.dataset.k];fmt(r)});P.settings.querySelectorAll('[data-opt]').forEach(label)}
function fmt(r){const v=+r.value;r.parentElement.querySelector('output').textContent=r.dataset.f==='x'?v.toFixed(2)+'×':Math.round(v*100)+'%'}

function show(id,push){if(push&&cur)stack.push(cur);cur=id;root.classList.add('on');for(const k in P)P[k].hidden=k!==id;
 const sc=Cars[carIdx()];
 if(id==='main'){$('m-car').textContent=sc.name+' · '+Cars.paints[Cfg.colOf(sc)][0];$('m-map').textContent=Track.name}
 if(id==='maps'){mi=Math.max(0,maps().indexOf(Track));mapView();P.maps.querySelectorAll('[data-opt]').forEach(label)}
 if(id==='pause')$('pz-car').textContent=sc.name;
 if(id==='garage'){gi=carIdx();preview();garage();P.garage.querySelectorAll('[data-opt]').forEach(label)}
 if(id==='settings')settings();if(id==='records')records();if(id==='multi')Net.onShow();
 api.cam=id==='garage'?'garage':'main';
 const f=P[id].querySelector('.mi');if(f)f.focus()}
function back(){if(cur==='pause'){Game.resume();return}if(cur==='main'||!cur)return;
 if(cur==='garage'){gi=carIdx();preview()}   // leaving without selecting: show the selected car again
 show(stack.pop()||'main')}
function hide(){root.classList.remove('on');stack=[];cur=null;if(document.activeElement)document.activeElement.blur()}

const act={play:()=>Game.start(),resume:()=>Game.resume(),restart:()=>{Game.restart();Game.resume()},menu:()=>Game.toMenu(),
 select:()=>{Cfg.car=Cars[gi].id;Cfg.save();back()},selectMap:()=>{Game.setMap(maps()[mi].id);back()},fsnow:()=>Touch.toggle(),
 clearRec:()=>{if(confirm('Erase all saved best laps?')){Rec.clear();records()}}};
root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.go)b.dataset.go==='back'?back():show(b.dataset.go,true);else if(b.dataset.opt)cyc(b,1);else if(b.dataset.act)act[b.dataset.act]()});
root.addEventListener('input',e=>{const r=e.target;if(r.type==='range'){Cfg[r.dataset.k]=+r.value;Cfg.save();fmt(r)}});

function nav(dx,dy){const it=[...P[cur].querySelectorAll('.mi')].filter(e=>e.offsetParent),i=it.indexOf(document.activeElement),a=document.activeElement;
 if(dy){it[(i<0?(dy>0?0:it.length-1):(i+dy+it.length)%it.length)].focus()}
 else if(dx){if(a&&a.type==='range'){const st=+a.step||1;a.value=Math.max(+a.min,Math.min(+a.max,+a.value+dx*st));a.dispatchEvent(new Event('input',{bubbles:true}))}
  else if(a&&a.dataset.opt)cyc(a,dx);else if(cur==='garage')cyc($('o-car'),dx);else if(cur==='maps')cyc($('o-map'),dx)}}
addEventListener('keydown',e=>{
 if(Game.mode==='play'){if(e.code==='Escape'){e.preventDefault();Game.pause()}return}
 if(e.target&&/TEXTAREA|INPUT/.test(e.target.tagName)&&e.target.type!=='range'&&e.code!=='Escape')return; // typing / pasting a connect code
 const k=e.code;if(k==='ArrowUp')nav(0,-1);else if(k==='ArrowDown')nav(0,1);else if(k==='ArrowLeft')nav(-1,0);else if(k==='ArrowRight')nav(1,0);else if(k==='Escape')back();else return;e.preventDefault()});
api.pad=list=>{if(!cur)return;list.forEach(n=>{if(!cur)return;
 if(n==='u')nav(0,-1);else if(n==='d')nav(0,1);else if(n==='l')nav(-1,0);else if(n==='r')nav(1,0);else if(n==='back')back();else if(n==='ok'&&document.activeElement)document.activeElement.click()})};
api.show=show;api.hide=hide;return api})();
