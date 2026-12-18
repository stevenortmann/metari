(() => {
'use strict';
const byId=id=>document.getElementById(id);
const tabs=[...byId('player').querySelectorAll('[role=tab]')], clips=[byId('physical-video')],inspection=byId('inspect-motion');
const movie=byId('preview'), all=[...clips,movie], note=byId('partner-note'), sample=byId('sample-data'), launch=byId('inspect-data'), toggle=byId('play-toggle'), seek=byId('seek'), controls=byId('controls'), problem=byId('problem');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let physical=false, requested=!motion.matches, visible=!('IntersectionObserver' in window), pending=0, ticket=0;
const current=()=>physical?clips:[movie];
const master=()=>current()[0];
const headline=byId('lede').textContent, fine=byId('fine-print').textContent;
const taskCopy=byId('lede').dataset.physical,taskFine=byId('fine-print').dataset.physical;
const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const promptButton=byId('hear-instruction');
function sound(on){
 clips[0].muted=!on;
 promptButton.dataset.on=String(on);
 byId('prompt-name').textContent=on?'Mute':'Hear instruction';
 promptButton.title=on?'Mute the instruction':'Replay the instruction with sound';
}
promptButton.addEventListener('click',()=>{
 if(!physical)return;
 if(!clips[0].muted){sound(false);return;}
 clips[0].currentTime=0;
 sound(true);
 requested=true;
 sync();
});
function paint(){
  const m=master(), t=m.currentTime||0,dur=m.duration||(physical?302/24:20);
  if(physical&&t>=2&&!m.muted)sound(false);
  const active=!m.paused&&!m.ended;
  seek.max=dur;seek.value=t;byId('position').value=100*t/dur;
  byId('current').textContent=clock(t);byId('total').textContent=clock(dur);
  seek.setAttribute('aria-valuetext', clock(t)+' of '+clock(dur));
  byId('toggle-text').textContent=active?'Pause':'Play';
  toggle.setAttribute('aria-label',active?'Pause replay':'Play replay');
  toggle.dataset.playing=String(active);
}
function tick(){
  cancelAnimationFrame(pending);
  paint();
  if(master().paused || document.hidden)return;
  pending=requestAnimationFrame(tick);
}
function sync(){
 const active=requested&&visible&&!document.hidden&&!sample.open&&!note.open&&!inspection.open;
 if(!active&&!clips[0].muted)sound(false);
 const group=current(),num=++ticket;
 for(const v of all) if(!active||!group.includes(v))v.pause();
 problem.hidden=true;
 if(active)Promise.all(group.map(v=>v.play())).catch(err=>{
  if(num!==ticket)return;
  sound(false);requested=false;group.forEach(v=>v.pause());paint();
  if(err.name!=='NotAllowedError'){problem.textContent='Playback stopped. Tap Play to try again.';problem.hidden=false;}
 });
 tick();
}
function selectTab(index,focus=false){
 if(index===1&&!physical)clips[0].currentTime=0;
 physical=index===1;
 promptButton.hidden=!physical;
 sound(false);
 tabs.forEach((a,i)=>{a.tabIndex=i===index?0:-1;a.setAttribute('aria-selected',String(index===i));byId(a.getAttribute('aria-controls')).hidden=index!==i;});
 if(focus)tabs[index].focus();
 byId('lede').textContent=physical?taskCopy:headline;
 byId('fine-print').textContent=physical?taskFine:fine;
 launch.hidden=physical;
 byId('player').classList.toggle('is-physical',physical);
 byId('cycle').hidden=!physical;
 byId('description').hidden=physical;
 byId('seek').setAttribute('aria-controls',physical?'kitchen':'bank');
 byId('play-toggle').setAttribute('aria-controls',physical?'kitchen':'bank');
 sync();
}
const mi=id=>byId('mi-'+id),rgb=mi('rgb'),dep=mi('depth'),rig=mi('hands'),inspectBtn=byId('cycle'),cam=clips[0];
let frames, centered, scale;
const inspectorBody=inspection.querySelector('.mi-body');
const inspectorStatus=mi('status');
const palette=['#2efea9','#52cdff','#ffbe54'];
const edges=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
let frame=0,seq=0,use3d=false,rx=-.45,ry=.08,drag=null;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// Only load detailed landmark coordinates when a visitor opens the inspector.
async function loadHands(){
 const module=await import('/assets/metari-replay/frames.js');
 frames=module.default;
 centered=frames.map(f=>['left_hand','right_hand'].map(k=>{
 const a=f[k].xyz,mid=[0,1,2].map(j=>a.reduce((sum,t)=>sum+t[j],0)/a.length);
 return a.map(t=>t.map((v,j)=>v-mid[j]));
}));
const radius=Math.max(1e-5,...centered.flat(2).map(t=>Math.hypot(...t)));
 scale=208/radius;
}
function paint3D(){
 const ctx=rig.getContext('2d');
 ctx.fillStyle='#061315';ctx.fillRect(0,0,960,540);
 ctx.strokeStyle='#122829';ctx.lineWidth=1;
 for(let v=0;v<=960;v+=40){ctx.beginPath();ctx.moveTo(v,0);ctx.lineTo(v,540);ctx.moveTo(0,v);ctx.lineTo(960,v);ctx.stroke();}
 ctx.strokeStyle='#25504f';ctx.beginPath();ctx.moveTo(480,0);ctx.lineTo(480,476);ctx.stroke();
 const ca=Math.cos(rx),sa=Math.sin(rx),cb=Math.cos(ry),sb=Math.sin(ry);
 centered[frame].forEach((model,i)=>{
   const color=palette[i],cx=240+480*i,cy=228;
   const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,223);
   bg.addColorStop(0,color+'21');bg.addColorStop(1,color+'00');ctx.fillStyle=bg;ctx.fillRect(cx-235,0,470,490);
   const v=model.map(([x,y,z])=>{
     const u=x*cb-z*sb,t=x*sb+z*cb;
     return [cx+u*scale,cy+(ca*y-sa*t)*scale,(sa*y+ca*t)*scale];
   });
   const parts=[];
   edges.forEach(([a,b])=>parts.push({z:(v[a][2]+v[b][2])/2+8,a,b}));
   v.forEach((p,a)=>parts.push({z:p[2],a}));
   parts.sort((a,b)=>b.z-a.z);
   for(const {z,a,b} of parts){
    const p=v[a];
    if(b!=null){
     const q=v[b];ctx.lineCap='round';ctx.lineWidth=7;ctx.strokeStyle='#071316';
     ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.stroke();
     ctx.globalAlpha=clamp(.82-z*.003,.45,1);ctx.strokeStyle=color;ctx.lineWidth=5;ctx.stroke();ctx.globalAlpha=1;
    }else{
     ctx.beginPath();ctx.arc(p[0],p[1],a===0?11:7.4,0,Math.PI*2);ctx.lineWidth=3;ctx.strokeStyle='#071316';ctx.fillStyle=(a%4===0)?'#dffff4':color;ctx.fill();ctx.stroke();
    }
   }
   ctx.textAlign='center';ctx.fillStyle=color;ctx.font='500 28px "DM Mono",monospace';ctx.fillText(i?'RIGHT':'LEFT',cx,464);
 });
 ctx.fillStyle='#a6c3bd';ctx.font='500 26px "DM Sans",sans-serif';ctx.fillText('Drag to rotate both hands',480,514);
}
function reset3D(){rx=-.45;ry=.08;paint3D()}
rig.addEventListener('pointerdown',e=>{rig.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId,rx,ry};});
rig.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const unit=6/rig.clientWidth;ry=drag.ry+(e.clientX-drag.x)*unit;rx=drag.rx-(e.clientY-drag.y)*unit;paint3D()});
rig.addEventListener('lostpointercapture',()=>drag=null);
rig.addEventListener('keydown',e=>{
 if(e.key==='Home'){reset3D();e.preventDefault();return;}
 const shifts={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowDown:[0,-.15],ArrowUp:[0,.15]}[e.key];
 if(shifts){ry+=shifts[0];rx+=shifts[1];e.preventDefault();paint3D()}
});
mi('reset').onclick=reset3D;
const methods={
 'visual keyframe':['Annotated','The knife tip was marked directly on this frame.'],
 'interpolated':['Interpolated','The knife tip position comes from nearby frames where the tip was marked.'],
 'withheld':['Withheld','The knife tip is obscured or unclear. Its coordinates are null in the JSON.']
};
let view='depth';
function updateNote(){
 const f=frames[frame];
 let note=view==='hands'?'Each hand has 21 estimated landmarks. Rotate the models to inspect the poses. Each hand uses its own origin.':'X and Y start at the top left of the 960 × 540 image.';
 if(view==='depth')note+=' Brighter areas are closer to the camera.';
 if(view!=='data' && !f.blade_visible)note='The knife tip is unclear, so its position is withheld. '+note;
 mi('extra').textContent=note;
}
function mode(next){
 resetCopy();
 view=next;
 use3d=view==='hands';
 for(const n of ['depth','hands','data']) mi(n+'-switch').setAttribute('aria-pressed',String(view===n));
 dep.hidden=view!=='depth';rig.hidden=!use3d;mi('data-panel').hidden=view!=='data';
 mi('reset').hidden=!use3d;mi('depth-legend').hidden=view!=='depth';
 mi('track').hidden=view==='data';mi('file').hidden=view!=='data';
 if(use3d)paint3D();
 updateNote();
}
for(const n of ['depth','hands','data'])mi(n+'-switch').onclick=()=>mode(n);
function displayData(f,tip){
 const label=String(f.frame+1).padStart(3,'0');
 const summary='Frame '+label+' summary';
 mi('phase').textContent=f.action;
 mi('phase').dataset.missing=String(!tip);
 for(const [side,point] of [['l',f.left],['r',f.right],['k',tip]]){
   mi(side+'x').textContent=point?point[0].toFixed(2):'—';
   mi(side+'y').textContent=point?point[1].toFixed(2):'—';
 }
 const [method,description]=methods[f.blade_method];
 mi('tip-method').textContent=method;mi('tip-explain').textContent=description;
 mi('summary').textContent=summary;
 const last=frame===frames.length-1;
 mi('outcome').hidden=last;
 mi('result').hidden=!last;
 mi('base').textContent=last?'Simulated task. Scripted evaluation. Estimated motion and depth.':'Simulated video. Estimated motion and depth. No glove or robot sensor data.';
 resetCopy();
 mi('seek').style.setProperty('--progress',(100*f.frame/(frames.length-1))+'%');
}
// Each pack holds eleven matched camera and depth frames. Reuse inflight requests.
const packs=new Map(),imgCache=new Map();
async function stills(index){
 const pack=Math.floor(index/11);
 if(!packs.has(pack)){
  const job=fetch('/assets/metari-replay/stills/'+pack+'.json')
   .then(response=>{if(!response.ok)throw Error('Missing frame pack');return response.json()})
   .then(rows=>{
    if(!Array.isArray(rows)||rows.length!==11||!rows.every(row=>['rgb','depth'].every(key=>row[key]?.startsWith('data:image/webp;base64,'))))throw Error('Invalid frame pack');
    return rows;
   })
   .catch(err=>{packs.delete(pack);throw err});
  packs.set(pack,job);
 }
 return (await packs.get(pack))[index%11];
}
async function decodePair(index){
 const pair=await stills(index);
 return Promise.all([decode(pair.rgb),decode(pair.depth)]);
}
function frameJSON(f){
 const marker=(p,method)=>({x_px:p?p[0]:null,y_px:p?p[1]:null,method});
 const tip=marker(f.blade_visible?f.blade:null,methods[f.blade_method][0].toLowerCase());
 if(!f.blade_visible)tip.reason='Tip obscured or unclear';
 const record={
  task:'Slice the tomato into rounds.',source:'Simulated first-person video',
  frame:f.frame+1,total_frames:frames.length,
  source_time:'00:'+(f.source_ms/1000).toFixed(3).padStart(6,'0'),source_fps:24,action:f.action,
  image:{width_px:960,height_px:540,origin:'top left',x_direction:'right',y_direction:'down'},
  markers:{left_wrist:marker(f.left,'estimated'),right_wrist:marker(f.right,'estimated'),knife_tip:tip}
 };
 if(record.frame===frames.length)record.evaluation={type:'scripted example',expected:'Tomato rounds',outcome:'Round slices visible',result:'PASS'};
 return JSON.stringify(record,null,2);
}
let copyTimer,copyToken=0;
function resetCopy(){
 ++copyToken;
 clearTimeout(copyTimer);
 mi('manual').hidden=true;
 mi('code').value='';
 mi('label').textContent='Copy frame JSON';
}
mi('copy').addEventListener('click',async()=>{
 resetCopy();
 const token=copyToken, json=frameJSON(frames[frame]);
 try{
  await navigator.clipboard.writeText(json);
  if(token!==copyToken)return;
  mi('label').textContent='Frame '+String(frame+1).padStart(3,'0')+' copied';
  copyTimer=setTimeout(resetCopy,2300);
 }catch{
  if(token!==copyToken)return;
  mi('manual').hidden=false;
  mi('code').value=json;
  mi('code').focus();
  mi('code').select();
 }
});
function decode(url){
 if(imgCache.has(url))return imgCache.get(url);
 const img=new Image();
 const job=new Promise((resolve,reject)=>{img.onload=()=>resolve(img);img.onerror=()=>{imgCache.delete(url);reject()};img.src=url});
 imgCache.set(url,job);
 while(imgCache.size>18)imgCache.delete(imgCache.keys().next().value);
 return job;
}
function mark(ctx,p,i){
 const [x,y]=p;
 const dot=(r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()};
 dot(18,'#010a10b8');dot(15,palette[i]);dot(11,'#061416d9');dot(6,palette[i]);
}
function coords(p){return p.map(v=>Math.round(v)).join(', ')+' px'}
function showFrame(n,update=true){
 frame=clamp(Math.round(n),0,120);
 const f=frames[frame],id=++seq;
 const tip=f.blade_visible===false?null:f.blade;
 if(update&&!fromPrep){cam.currentTime=(frame+.2)/12;paint()}
 const seek=mi('seek');
 seek.value=frame+1;seek.setAttribute('aria-valuetext','Frame '+(frame+1)+' of 121');
 mi('index').textContent=String(frame+1).padStart(3,'0');
 mi('index').setAttribute('aria-label','Frame '+(frame+1));
 mi('clock').textContent='00:'+String((f.source_ms/1000).toFixed(3)).padStart(6,'0');
 displayData(f,tip);
 mi('L').textContent=coords(f.left);mi('R').textContent=coords(f.right);
 mi('K').textContent=tip?coords(tip):'Withheld';
 mi('K').style.color=tip?'':palette[2];
 mi('prev').disabled=frame===0;mi('next').disabled=frame===120;
 updateNote();
 if(use3d)paint3D();
 rgb.style.opacity=dep.style.opacity='0';
 decodePair(frame).then(([image,depth])=>{
  if(id!==seq)return;
  rgb.style.opacity=dep.style.opacity='1';const a=rgb.getContext('2d'),b=dep.getContext('2d');
  a.drawImage(image,0,0,960,540);b.drawImage(depth,0,0,960,540);
  [f.left,f.right,tip].forEach((p,i)=>{if(p){mark(a,p,i);mark(b,p,i)}});
  rgb.dataset.frame=dep.dataset.frame=String(frame);
  for(const n of [frame-1,frame+1]){
   if(n>=0 && n<frames.length && Math.floor(n/11)===Math.floor(frame/11))decodePair(n).catch(()=>{});
  }
  }).catch(()=>{
  if(id!==seq)return;
  packs.delete(Math.floor(frame/11));
  mi('extra').textContent='Frame image unavailable. Try the previous or next frame.';
 });
}
mi('outcome').onclick=()=>{
 showFrame(frames.length-1);
 mi('seek').focus({preventScroll:true});
};
mi('prev').onclick=()=>showFrame(frame-1);
mi('next').onclick=()=>showFrame(frame+1);
mi('seek').oninput=e=>showFrame(Number(e.target.value)-1);
mi('close').onclick=()=>inspection.close();
let pendingHands;
let fromPrep=false;
const prepOpen=byId('prep-inspect');
async function openInspector(sourceFrame){
 if(inspection.open)return;
 fromPrep=Number.isInteger(sourceFrame);
 inspection.showModal();
 sync();
 inspection.scrollTop=0;
 if(!frames){
  inspectorStatus.hidden=false;
  inspectorStatus.textContent='Loading frames…';
  try{
   if(!pendingHands)pendingHands=loadHands();
   await pendingHands;
  }catch{
   pendingHands=null;
   inspectorStatus.textContent='Frame data unavailable. Close and reopen the inspector to retry.';
   return;
  }
  if(!inspection.open)return;
 }
 inspectorStatus.hidden=true;
 inspectorBody.hidden=false;
 showFrame(fromPrep?sourceFrame:Math.floor(cam.currentTime*12+1e-5),false);
}
inspectBtn.addEventListener('click',()=>openInspector());
prepOpen.addEventListener('prepframe',e=>openInspector(e.detail));
inspection.addEventListener('keydown',e=>{
 if(!frames||e.target===rig||e.target===mi('seek')||e.target===mi('code'))return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();showFrame(frame+(e.key==='ArrowLeft'?-1:1));
 }
});
inspection.addEventListener('close',()=>{
 const back=fromPrep?prepOpen:inspectBtn;
 if(fromPrep&&frames)prepOpen.dispatchEvent(new CustomEvent('prepreturn',{detail:frame}));
 fromPrep=false;
 back.focus({preventScroll:true});sync();
});
inspection.addEventListener('click',e=>{if(e.target!==inspection)return;const r=inspection.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)inspection.close()});

tabs.forEach((t,i)=>{
 t.addEventListener('click',()=>selectTab(i));
 t.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;e.preventDefault();selectTab(e.key==='Home'?0:e.key==='End'?1:1-i,true);});
});
launch.addEventListener('click',()=>{sample.showModal();sync();});
sample.addEventListener('close',()=>{launch.focus({preventScroll:true});sync();});
sample.addEventListener('click',e=>{if(e.target!==sample)return;const r=sample.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sample.close()});
toggle.addEventListener('click',()=>{requested=master().paused;sync();});
seek.addEventListener('input',()=>{const t=Number(seek.value);for(const v of current())v.currentTime=Math.min(t,(v.duration||t+.002)-.001);paint();});
for(const v of all){
 v.muted=true;v.defaultMuted=true;v.playsInline=true;
 v.addEventListener('error',async()=>{
  if(v.dataset.retry || !v.canPlayType('video/mp4'))return;
  v.dataset.retry='1';
  const resume=requested;
  try{
   const response=await fetch(v.querySelector('source').src);
   if(!response.ok)throw Error();
   const video=await response.blob();
   if(!video.type.startsWith('video/'))throw Error();
   v.src=URL.createObjectURL(video);
   if(master()===v){requested=resume;sync()}
  }catch(e){if(master()===v){problem.textContent='The clip could not load. Refresh to retry.';problem.hidden=false}}
 });
 for(const e of ['play','pause','loadedmetadata','seeked','playing'])v.addEventListener(e,()=>{if(v===master())tick()});
}
document.addEventListener('visibilitychange',sync);
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()}).observe(byId('player'));
const watch=(m,fn)=>m.addEventListener?m.addEventListener('change',fn):m.addListener(fn);
watch(motion,()=>{requested=!motion.matches;sync();});
controls.hidden=false;

clips[0].controls=false;
selectTab(0);

// Keep the existing data partner inquiry and data_types fields on the contact form.
const inquiry=byId('inquirySelect'), form=byId('contactForm'), messageLabel=byId('message-label');
const buyerLabel=messageLabel.textContent;
function syncContact(){
 const partner=inquiry.value==='Data partner';
 document.querySelectorAll('[data-buyer-copy]').forEach(el=>el.hidden=partner);
 document.querySelectorAll('[data-partner-copy]').forEach(el=>el.hidden=!partner);
 messageLabel.textContent=partner?'What data would you like to license?':buyerLabel;
}
inquiry.addEventListener('change',syncContact);
form.addEventListener('reset',()=>setTimeout(syncContact,0));
window.addEventListener('pageshow',syncContact);
document.querySelectorAll('[data-inquiry]').forEach(link=>{
 link.addEventListener('click',()=>{
  // The homepage handler has already set the inquiry for standard calls to action.
  if(note.contains(link)){
   const selected=link.dataset.category || note.querySelector('details[open] [data-category]')?.dataset.category;
   for(const field of form.querySelectorAll('[name=data_types]')){
    if(field.value===selected)field.checked=true;
   }
   note.close();
  }
  syncContact();
 });
});
document.querySelector('[data-partner]').addEventListener('click',event=>{
 if(!note.showModal){
  inquiry.value='Data partner';
  syncContact();
  return;
 }
 event.preventDefault();
 note.showModal();
 note.scrollTop=0;
 sync();
});
byId('close-note').addEventListener('click',()=>note.close());
note.addEventListener('close',sync);
note.addEventListener('click',event=>{
 if(event.target!==note)return;
 const r=note.getBoundingClientRect();
 if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)note.close();
});
syncContact();
})();
