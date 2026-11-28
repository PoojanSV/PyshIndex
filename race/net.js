// Peer-to-peer multiplayer DEMO: WebRTC data channels, no game server. Signalling is manual: the host makes a code, the guest pastes it
// and makes a reply code, the host pastes that back. Two negotiated channels: 'ctl' (reliable: hello/start/finish) and 'st' (unordered,
// no retransmits: car state ~30 Hz). Each player simulates only their own car; the other one is a smoothed "ghost" (Render.ghost).
// Needs a STUN server to cross home routers (Google's public ones below, used for the handshake only); on one LAN it works without.
const Net=(()=>{
const ICE={iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]};
const api={on:false,racing:false,role:null,peer:null,peerCar:null,peerName:'PLAYER 2',peerFin:0,laps:3,slot:0,status:'Not connected',last:0};
let pc=null,ctl=null,st=null;const $=id=>document.getElementById(id),r2=v=>Math.round(v*100)/100,r3=v=>Math.round(v*1000)/1000;
// ---- codes: JSON [type, sdp] -> deflate-raw (when the browser has CompressionStream) -> base64url, prefixed S1z. / S1r.
const b64=u=>{let s='';u.forEach(c=>s+=String.fromCharCode(c));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
const pipe=async(fmt,Cls,u8)=>{const t=new Cls(fmt),w=t.writable.getWriter();w.write(u8);w.close();return new Uint8Array(await new Response(t.readable).arrayBuffer())};
async function pack(d){const raw=new TextEncoder().encode(JSON.stringify([d.type,d.sdp]));
 return window.CompressionStream?'S1z.'+b64(await pipe('deflate-raw',CompressionStream,raw)):'S1r.'+b64(raw)}
async function unpack(code){const m=String(code).replace(/\s+/g,'').match(/(S1[zr])\.([\w-]+)$/);if(!m)throw new Error('That is not a Stickshift code');
 let u=unb64(m[2]);if(m[1]==='S1z')u=await pipe('deflate-raw',DecompressionStream,u);const a=JSON.parse(new TextDecoder().decode(u));return{type:a[0],sdp:a[1]}}
const gathered=()=>new Promise(res=>{if(pc.iceGatheringState==='complete')return res();
 const f=()=>{if(pc.iceGatheringState==='complete'){pc.removeEventListener('icegatheringstatechange',f);res()}};pc.addEventListener('icegatheringstatechange',f);setTimeout(res,4000)});
// ---- connection
const setStatus=t=>{api.status=t;const e=$('mp-status');if(e)e.textContent=t};
const send=m=>{if(ctl&&ctl.readyState==='open')ctl.send(JSON.stringify(m))};
const mySpec=()=>Cars.find(c=>c.id===Cfg.car)||Cars[1];
const hello=()=>send({t:'hello',car:Cfg.car,col:Cfg.colOf(mySpec())});
function close(){try{pc&&pc.close()}catch(e){}pc=ctl=st=null;api.on=false;api.racing=false;api.role=null;api.peer=null;api.peerCar=null;api.peerFin=0}
function make(){close();pc=new RTCPeerConnection(ICE);
 ctl=pc.createDataChannel('ctl',{negotiated:true,id:0});st=pc.createDataChannel('st',{negotiated:true,id:1,ordered:false,maxRetransmits:0});
 ctl.onopen=()=>{api.on=true;setStatus('Connected ✓');hello();ui()};
 ctl.onclose=()=>{api.on=false;setStatus('Connection lost');ui()};
 ctl.onmessage=e=>msg(JSON.parse(e.data));
 st.onmessage=e=>{const m=JSON.parse(e.data);if(m.t==='s'){m.at=performance.now();api.peer=m}};
 pc.onconnectionstatechange=()=>{const s=pc.connectionState;if(s==='failed'){api.on=false;setStatus('Connection failed: your networks may block direct links (try the same Wi-Fi)');ui()}else if(s==='closed'||s==='disconnected'){api.on=false;setStatus('Connection lost');ui()}}}
function msg(m){
 if(m.t==='hello'){api.peerCar=m;Render.setGhost(Cars.find(c=>c.id===m.car)||Cars[1],m.col|0);ui()}
 else if(m.t==='start'){api.laps=m.laps||3;hello();Game.startRace(1)}
 else if(m.t==='fin'){api.peerFin=m.time}}
api.host=async()=>{make();api.role='host';api.peerName='GUEST';await pc.setLocalDescription(await pc.createOffer());await gathered();return pack(pc.localDescription)};
api.accept=async code=>{await pc.setRemoteDescription(await unpack(code))};
api.join=async code=>{const d=await unpack(code);make();api.role='guest';api.peerName='HOST';await pc.setRemoteDescription(d);await pc.setLocalDescription(await pc.createAnswer());await gathered();return pack(pc.localDescription)};
api.startRace=()=>{if(!api.on||api.role!=='host')return;api.laps=3;hello();send({t:'start',laps:3});Game.startRace(0)};
api.send=send;
api.tick=t=>{if(!api.racing||!api.on||!st||st.readyState!=='open'||t-api.last<33)return;api.last=t;const c=Car,L=Lap;
 st.send(JSON.stringify({t:'s',x:r2(c.x),y:r2(c.y),th:r3(c.th),vx:r2(c.vx),vy:r2(c.vy),del:r3(c.del),brk:S.brk>.1?1:0,n:L.n,on:L.on?1:0,best:Math.round(L.best||0),p:r3(Game.total||0)}))};
// ---- lobby UI (panel #p-multi in index.html)
const show=(id,on)=>{const e=$(id);if(e)e.hidden=!on};
function ui(){const conn=api.on,r=api.role;
 show('mp-start',!r&&!conn);show('mp-host-ui',r==='host'&&!conn);show('mp-join-ui',r==='guest'&&!conn);show('mp-lobby',conn);
 if(conn){const pc0=api.peerCar,sp=pc0&&Cars.find(c=>c.id===pc0.car);$('mp-peer').textContent=(api.peerName)+(sp?' · '+sp.name+' · '+Cars.paints[(pc0.col|0)%Cars.paints.length][0]:'')+(api.racing?' · race in progress':'');
  $('mp-race').style.display=r==='host'?'':'none';$('mp-wait').style.display=r==='host'?'none':''}
 $('mp-link').style.display=/^https?:/.test(location.protocol)&&$('mp-offer').value?'':'none'}
api.onShow=()=>{ui()};
const copy=async id=>{const e=$(id);try{await navigator.clipboard.writeText(e.value)}catch(x){e.select();document.execCommand('copy')}setStatus('Copied to the clipboard')};
const guard=fn=>async()=>{try{await fn()}catch(e){setStatus('Error: '+(e.message||e))}};
$('mp-host').onclick=guard(async()=>{show('mp-start',false);show('mp-host-ui',true);setStatus('Creating your code…');$('mp-offer').value='';const code=await api.host();$('mp-offer').value=code;setStatus('Send the code to your friend, then paste their reply');ui()});
$('mp-join').onclick=()=>{make();api.role='guest';api.peerName='HOST';setStatus('Paste the host\'s code');ui()};
$('mp-make').onclick=guard(async()=>{setStatus('Creating reply…');$('mp-answer').value='';const a=await api.join($('mp-hcode').value);$('mp-answer').value=a;setStatus('Send this reply back to the host, then wait here');ui()});
$('mp-connect').onclick=guard(async()=>{setStatus('Connecting…');await api.accept($('mp-reply').value)});
$('mp-copy1').onclick=()=>copy('mp-offer');$('mp-copy2').onclick=()=>copy('mp-answer');
$('mp-link').onclick=async()=>{const e=$('mp-offer'),old=e.value;e.value=location.origin+location.pathname+'#join='+old;await copy('mp-offer');e.value=old};
$('mp-race').onclick=()=>api.startRace();
$('mp-disc').onclick=()=>{close();['mp-offer','mp-reply','mp-hcode','mp-answer'].forEach(i=>$(i).value='');setStatus('Not connected');ui()};
// invite link: index.html#join=<code> opens the join screen and makes the reply code straight away
setTimeout(()=>{const m=location.hash.match(/join=(S1[zr]\.[\w-]+)/);if(m){Menu.show('multi',true);$('mp-hcode').value=m[1];$('mp-make').click()}},0);
return api})();
