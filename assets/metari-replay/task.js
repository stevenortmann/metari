(() => {
 'use strict';
 const el=id=>document.getElementById('prep-'+id), box=el('demo'),pov=el('pov'),top=el('overhead'),views=[pov,top];
 const seek=el('seek'),switches=[...box.querySelectorAll('[data-goal]')], stamps=[...box.querySelectorAll('.tc')];
 const pencil=el('pins').getContext('2d'),inspect=el('inspect'),modal=document.getElementById('inspect-motion');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const last=120,rate=24;
 let goal='rounds',data=null,points=null,index=0,active=false,inView=false,wanted=!reduced.matches,hold=0,raf=0;
 let request=0,playToken=0,asked=false,loaded=false,atEnd=false;
 const pad=n=>String(n).padStart(3,'0');
 function banner(message=''){el('alert').textContent=message;el('alert').hidden=!message}
 const edges=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]];
 function overlay(row){
  const g=pencil;
  if(!g)return;
  g.clearRect(0,0,960,540);
  if(!row||!points)return;
  const pair=points[index];
  if(!pair)return;
  g.lineJoin='round';g.lineCap='round';
  function dot(xy,r,fill,stroke='#052427'){
   g.fillStyle=fill;g.strokeStyle=stroke;g.lineWidth=1.6;g.beginPath();g.arc(...xy,r,0,Math.PI*2);g.fill();g.stroke();
  }
  pair.forEach((hand,j)=>{
   const accent=j?'#67d5ff':'#3affe0';
   g.beginPath();
   for(const path of edges){g.moveTo(...hand[path[0]]);for(const k of path.slice(1))g.lineTo(...hand[k])}
   g.strokeStyle='#0628268c';g.lineWidth=5;g.stroke();g.strokeStyle=accent;g.lineWidth=2.2;g.stroke();
   hand.forEach((p,i)=>dot(p,i===0?8:4.4,accent));
  });
  if(row.knife){
   dot(row.knife,12,'#182320aa','#ffc257');dot(row.knife,5,'#ffcb68');
  }
 }
 function paint(n,force=false){
  n=Math.min(last,Math.max(0,Math.floor(n)));
  if(index===n&&!force)return;
  index=n;
  const row=data?.frames[n],done=n===last;
  const t='00:'+String((n/rate).toFixed(3)).padStart(6,'0');
  stamps.forEach(s=>s.textContent=t);
  seek.value=String(n+1);seek.setAttribute('aria-valuetext','Frame '+(n+1)+' of 121, '+t);
  el('fill').style.width=(n/last*100)+'%';
  el('counter').textContent=pad(n+1)+' / 121';
  overlay(row);
  if(!row)return;
  el('action').textContent=row.action;
  const strokes=data.strokes.filter(f=>f<=n+1).length;
  el('marks').textContent=row.points+' points · '+strokes+' downstroke'+(strokes===1?'':'s');
  const label=data.result==='PASS'?'PASS · Rounds':'FAIL · Rounds';
  el('result').dataset.state=done?data.result:'';
  el('result').textContent=done?label:'Awaiting final frame';
  el('check').textContent=done?(data.result==='PASS'?'Round slices match the task':'Task called for cubes'):'Target · '+(goal==='rounds'?'Round slices':'Diced cubes');
  if(done)el('announcement').textContent=label+'. '+el('check').textContent;
 }
 function button(){
  const running=active||!!hold;
  el('toggle').setAttribute('aria-label',running?'Pause kitchen replay':'Play kitchen replay');
  el('icon').setAttribute('d',running?'M5 4h4v14H5z M13 4h4v14h-4z':'M5 3L19 11L5 19Z');
 }
 function freeze(){
  ++playToken;clearTimeout(hold);hold=0;cancelAnimationFrame(raf);active=false;
  for(const v of views)v.pause();
  button();
 }
 function position(n){
  const i=Math.min(last,Math.max(0,n));
  for(const v of views){v.currentTime=(i+.05)/rate}
  atEnd=i===last;
  paint(i,true);
 }
 function tick(){
  if(!active)return;
  const t=pov.currentTime;
  if(!pov.seeking&&!top.seeking&&Math.abs(t-top.currentTime)>0.052)top.currentTime=t;
  paint(t*rate+.00001);
  if(pov.ended||t>=last/rate){
   freeze();position(last);
   if(wanted&&inView){hold=setTimeout(()=>{hold=0;sync()},2700);button()}
   return;
  }
  raf=requestAnimationFrame(tick);
 }
 function sync(){
  if(!inView||document.hidden||!wanted||modal.open||!loaded){freeze();return}
  if(active||hold)return;
  if(atEnd)position(0);
  const token=++playToken;
  active=true;button();
  for(const v of views){v.muted=true;v.playbackRate=.5}
  Promise.all(views.map(v=>v.play())).then(()=>{
   if(token!==playToken)return;tick();
  }).catch(err=>{
   if(token!==playToken)return;
   freeze();wanted=false;
   if(err.name!=='NotAllowedError')banner('The two videos could not play together. Run the check again.');
  });
 }
 function jump(n){
  wanted=false;freeze();position(n);
 }
 async function check(target){
  const serial=++request;
  freeze();asked=true;goal=target;data=null;loaded=false;
  switches.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.goal===target)));
  el('tool').textContent='evaluate_cut("'+goal+'")';
  el('request').textContent='Running check…';el('result').textContent='Waiting for response';
  el('result').dataset.state='';el('check').textContent=goal==='rounds'?'Target · Round slices':'Target · Diced cubes';
  el('action').textContent='Reading motion';el('marks').textContent='POV landmarks';
  el('announcement').textContent='';banner();
  box.querySelectorAll('.prep-track i').forEach(e=>e.remove());
  position(0);
  const controller=new AbortController(),alarm=setTimeout(()=>controller.abort(),9000);
  try{
   const [reply,poses,source]=await Promise.all([
    fetch('/api/kitchen-task?target='+target,{cache:'no-store',credentials:'omit',signal:controller.signal}),
    import('./poses.js'), import('./read-motion.js')
   ]);
   if(!reply.ok)throw Error('Endpoint unavailable');
   const outcome=await reply.json();
   const trace=source.readAnnotations();
   if(!trace||outcome.episode!=='kitchen_prep_0418'||outcome.frame!==trace.frameCount)throw Error('Mismatched episode');
   const d={...outcome,...trace};
   if(serial!==request)return;
   if(d.tool!=='evaluate_cut'||d.basis!=='scripted'||d.target!==goal||d.observed!=='rounds'||d.fps!==rate||
      d.frameCount!==121||d.frames.length!==121||!Array.isArray(d.strokes)||poses.default.length!==121||
      !['PASS','FAIL'].includes(d.result)||d.frames.some((r,i)=>r.frame!==i+1||r.points!==42))throw Error('Invalid response');
   data=d;points=poses.default;
   el('request').textContent='121 frames checked · 24 fps';
   for(const stroke of data.strokes){
    const tab=document.createElement('i');tab.style.left=((stroke-1)/last*100)+'%';
    el('fill').parentElement.append(tab);
   }
  }catch{
   if(serial!==request)return;
   data=null;el('request').textContent='Check unavailable';
   el('result').textContent='Unverified';el('action').textContent='No frame data';el('marks').textContent='Replay only';
   banner('The evaluation could not load. Use Run check again to retry.');
  }finally{
   clearTimeout(alarm);
   if(serial===request){loaded=true;paint(index,true);sync()}
  }
 }
 for(const b of switches)b.onclick=()=>{wanted=!reduced.matches;check(b.dataset.goal)};
 el('rerun').onclick=()=>{wanted=true;check(goal)};
 el('toggle').onclick=()=>{
  if(active||hold){wanted=false;freeze()}
  else{wanted=true;inView=true;if(!asked)check(goal);else sync()}
 };
 seek.oninput=()=>jump(Number(seek.value)-1);
 inspect.onclick=()=>{
  jump(index);inspect.dispatchEvent(new CustomEvent('prepframe',{detail:index}));
 };
 inspect.addEventListener('prepreturn',e=>jump(e.detail));
 document.addEventListener('visibilitychange',sync);
 reduced.addEventListener('change',()=>{if(reduced.matches){wanted=false;freeze()}});
 function show(v){
  inView=v;
  if(v&&!asked)check(goal);else sync();
 }
 if('IntersectionObserver' in window)new IntersectionObserver(entries=>show(entries.at(-1).isIntersecting),{threshold:0}).observe(box);
 else show(true);
})();
