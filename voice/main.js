import {createTimeline,simulate,quality,reference,formatResult,money,target} from './booking.js'
import {icon} from './icons.js'
import {download} from './export.js'
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const html=(s,h)=>$(s).innerHTML=h, set=(s,v)=>$(s).textContent=v
const on=(s,event,fn)=>$(s).addEventListener(event,fn)
const click=(s,fn)=>on(s,'click',fn)
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
const pad=n=>String(n).padStart(2,'0')
const clock=(n,decimal=false)=>'00:'+pad(Math.floor(n/1000))+(decimal?'.'+String(Math.floor(n%1000)).padStart(3,'0'):'')
const mark=ok=>icon(ok?'check':'cross',ok?'ok':'fail')
const player=new Audio()
player.preload='auto'
const FULL=53000
const muted=[false,false]
let lines,pcm,wav,run,checks,events,ctx,vols,source,objectUrl,ready=false
let selected=2,range=[0,0],active=-1,tokenIndex=-1,current=0,mode='review',playing=false,until=FULL,raf=0,trackTimer=0
let timeline,frame,traceKey="",following=true
let settings={...reference},changed=false
const STORE='metari.booking.84739.v1'
const presets=[['Reference',reference],['Wrong room',{...reference,queen:false,king:true}],['Both rooms',{...reference,king:true}],['Skip waiver',{...reference,waive:false}]]
const same=(a,b)=>Object.keys(reference).every(k=>a[k]===b[k])
const dests=[['all','box','Complete review','ZIP'],['audio','wave','Two-channel audio','WAV'],['text','text','Transcript','JSON'],['tools','code','Tool log','JSONL'],['steps','wave','Decision trace','JSON'],['scores','list','Evaluation','JSON']]
all('i[data-icon]').forEach(e=>e.outerHTML=icon(e.dataset.icon))
function notify(message){
  set('#toast',message);$('#toast').hidden=false;clearTimeout(trackTimer)
  trackTimer=setTimeout(()=>$('#toast').hidden=true,2900)
}
function closeMenu(){ $('#exports').hidden=true;$('#export').setAttribute('aria-expanded','false') }
function drawer(title,body){
 pause();closeMenu()
 html('#content','<div class="bar"><h2 id="modal-title">'+title+'</h2><button id="close" class="icon" aria-label="Close">'+icon('close')+'</button></div>'+body)
 click('#close',()=>$('#modal').close())
 $('#modal').showModal()
}
on('#modal','click',e=>{if(e.target===$('#modal'))$('#modal').close()})
function setView(view,write=true){
 if(!ready)return
 if(mode!==view)pause()
 mode=view;traceKey=''
 $('#review').hidden=view!=='review';$('#evaluation').hidden=view!=='evaluation'
 set('#scene',mode==='review'?'Hotel reservation change':'Reservation evaluation')
 all('[data-view]').forEach(b=>{const active=b.dataset.view===view;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')})
 if(write&&location.hash!=='#'+mode)history.pushState(null,'','#'+mode)
 window.scrollTo(0,0)
 if(view==='evaluation')score()
 draw();update(true)
}
window.addEventListener('popstate',()=>setView(location.hash==='#evaluation'?'evaluation':'review',false))
all('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view))
click('#score',()=>mode==='review'&&following&&!frame?.done?toggle():setView('evaluation'))
click('#summary',()=>setView('evaluation'))
function drawWave(canvas,from,to,dim=false){
 const rect=canvas.getBoundingClientRect()
 if(!pcm||!rect.width)return
 const dpr=Math.min(window.devicePixelRatio||1,2)
 canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr)
 const g=canvas.getContext('2d');g.scale(dpr,dpr)
 const width=rect.width,hh=rect.height/2
 const count=Math.ceil(width/(width>550?3.05:2.75))
 for(let ch=0;ch<2;ch++){
   const samples=pcm.getChannelData(ch),factor=samples.length/FULL
   const y=hh*(ch+.5)
   g.strokeStyle=ch?'#3af5ad':'#45d3fd'
   g.globalAlpha=(muted[ch]&&dim)?.23:1
   g.lineWidth=Math.max(1.2,width/count*.65);g.lineCap='round'
   g.beginPath()
   for(let b=0;b<count;b++){
    const start=Math.floor((from+b/count*(to-from))*factor),end=Math.floor((from+(b+1)/count*(to-from))*factor)
    let v=0
    for(let k=start;k<end;k++)v=Math.max(v,Math.abs(samples[k]))
    const h=Math.max(.16,Math.pow(v,.69)*hh*.465),x=(b+.5)*width/count
    g.moveTo(x,y-h);g.lineTo(x,y+h)
   }
   g.stroke()
 }
}
function draw(){
 if(!ready)return
 if(mode==='review')drawWave($('#wave'),0,FULL,true)
 else drawWave($('#detailWave'),...range)
}
function makeTranscript(){
 const byWord=$('#timing').value==='words'
 html('#transcript',lines.map((l,i)=>'<div class="turn '+(i===7?'interrupt':'')+'" data-row="'+i+'"><button aria-label="Seek to '+clock(l.start,true)+'">'+clock(l.start)+'</button><strong class="'+l.speaker.toLowerCase()+'">'+l.speaker+'</strong><div>'+(byWord?l.words.map((w,j)=>'<span class="token" data-index="'+j+'" title="'+clock(w.start,true)+' – '+clock(w.end,true)+'">'+w.text+'</span>').join(' '):l.text)+'</div></div>').join(''))
 active=tokenIndex=-1
 update(true)
}
function highlight(force=false){
 let i=lines.findLastIndex(l=>l.start<=current)
 if(i<0)i=0
 const l=lines[i]
 let j=$('#timing').value==='words'?Math.max(0,l.words.findLastIndex(w=>w.start<=current)):-1
 if(i===active&&j===tokenIndex&&!force)return
 const item=$('[data-row="'+i+'"]'),box=$('#transcript')
 if(active!==i||force){
   all('[data-row]').forEach((r,k)=>r.classList.toggle('future',following&&k>i))
   $('#transcript .active')?.classList.remove('active');item.classList.add('active')
   if(force||item.offsetTop-box.offsetTop-box.scrollTop<6||item.offsetTop-box.offsetTop-box.scrollTop+item.offsetHeight>box.clientHeight-8){
     const offset=i===7?$('.turn[data-row="6"]').offsetHeight:Math.min(box.clientHeight*.33,item.offsetHeight*2)
     box.scrollTop=item.offsetTop-box.offsetTop-offset-7
   }
 }
 $('.chosen')?.classList.remove('chosen')
 if(j>=0)item.querySelector('[data-index="'+j+'"]').classList.add('chosen')
 const w=j>=0?l.words[j]:l
 const tag=events.find(e=>e.row===i)
 html('#word','<span>'+icon('clock')+'<b>'+(j<0?l.speaker:w.text.replace(/[,!?…—.]+$/,''))+'</b></span><span class="stamp">'+clock(w.start,true)+' – '+clock(w.end,true)+'</span>'+(tag?'<em>'+tag.label+'</em>':''))
 active=i;tokenIndex=j
}
function update(force=false){
 if(!ready)return
 if(mode==='review'){
  set('#elapsed',clock(current));$('#cursor').style.left=(current/FULL*100)+'%'
  $('#cursor').classList.toggle('gold',current>=19000&&current<=19360)
  $('#scrub').setAttribute('aria-valuenow',(current/1000).toFixed(2))
  $('#scrub').setAttribute('aria-valuetext',clock(current,true))
  live();highlight(force)
  all('#tools .tool').forEach((t,i)=>t.classList.toggle('live',current>=run.log[i].time&&current<run.log[i].time+1100))
 }else{
  $('#needle').hidden=!playing||current<range[0]||current>range[1]
  $('#needle').style.left=clamp((current-range[0])/(range[1]-range[0])*100,0,100)+'%'
 }
}
function updatePlayer(){
 const label=playing?'Pause':'Play'
 html('#play',icon(playing?'pause':'play'));$('#play').setAttribute('aria-label',label)
 html('#listen',icon(playing?'pause':'play'));$('#listen').setAttribute('aria-label',label+' selection')
}
function connect(){
 if(ctx){if(ctx.state==='suspended')ctx.resume();return}
 const AudioCtx=window.AudioContext||window.webkitAudioContext
 ctx=new AudioCtx()
 source=ctx.createMediaElementSource(player)
 const split=ctx.createChannelSplitter(2)
 source.connect(split)
 vols=muted.map((mute,i)=>{let v=ctx.createGain();v.gain.value=mute?0:.81;split.connect(v,i);v.connect(ctx.destination);return v})
 ctx.resume()
}
function pause(){
 playing=false;player.pause();cancelAnimationFrame(raf);updatePlayer()
 if(ready)update()
}
function seek(ms,focus=true){
 current=clamp(Math.round(ms),0,FULL)
 if(ready)player.currentTime=current/1000
 update(focus)
}
function tick(){
 if(!playing)return
 current=clamp(Math.round(player.currentTime*1000),0,FULL)
 if(current>=until||player.ended){pause();seek(until);return}
 update()
 raf=requestAnimationFrame(tick)
}
function play(stop=FULL){
 try{
  connect()
  if(current>=FULL-10)seek(0)
  until=stop;playing=true;updatePlayer()
  update(true)
  player.play().catch(err=>{if(err.name!=='AbortError'){pause();notify('Audio could not start. Press play to retry.')}})
  cancelAnimationFrame(raf);raf=requestAnimationFrame(tick)
 }catch(e){pause();notify('This browser could not start the audio player.')}
}
function toggle(){
 if(!ready)return
 if(playing)pause()
 else if(mode==='evaluation'){seek(range[0]);play(range[1])}
 else play()
}
click('#play',toggle);click('#listen',toggle)
click('#restart',()=>{setTrace(true);seek(0);play()})
click('#rate',()=>{
 const rates=[1,1.25,1.5,2,.5,.75]
 const v=rates[(rates.indexOf(player.playbackRate)+1)%rates.length]
 player.playbackRate=v;set('#rate',v+'×')
})
;['guest','agent'].forEach((id,i)=>click('#'+id,()=>{
 muted[i]=!muted[i]
 if(ctx)vols[i].gain.setTargetAtTime(muted[i]?0:.81,ctx.currentTime,.007)
 const btn=$('#'+id)
 btn.title=(muted[i]?'Unmute ':'Mute ')+id;btn.setAttribute('aria-label',btn.title)
 btn.classList.toggle('off',muted[i]);btn.querySelector(':scope>svg').outerHTML=icon(muted[i]?'mute':'volume');draw()
}))
on('#timing','change',makeTranscript)
click('#transcript',e=>{
 const row=e.target.closest('[data-row]')
 if(!row)return
 const l=lines[+row.dataset.row]
 seek(e.target.dataset.index!==undefined?l.words[+e.target.dataset.index].start:l.start)
})
const scrub=$('#scrub')
function fraction(event,box){const r=box.getBoundingClientRect();return clamp((event.clientX-r.left)/r.width,0,1)}
scrub.onpointerdown=e=>{scrub.setPointerCapture(e.pointerId);seek(fraction(e,scrub)*FULL)}
scrub.onpointermove=e=>{
 const f=fraction(e,scrub)
 if(scrub.hasPointerCapture(e.pointerId))seek(f*FULL)
 $('#hover').hidden=false;set('#hover',clock(f*FULL,true));$('#hover').style.left=clamp(f*100,10,90)+'%'
}
scrub.onpointerleave=()=>$('#hover').hidden=true
scrub.onkeydown=e=>{if(e.key==='Home'||e.key==='End'){seek(e.key==='Home'?0:FULL);e.preventDefault()}}
function annotations(){
 const ann=(i,label,quote,end=lines[i].end)=>({row:i,label,quote,start:lines[i].start,end})
 events=[ann(1,'Hesitation','Uh…'),ann(2,'Restart','I need to…',lines[2].words[2].end),ann(7,'Interruption','Wait',lines[6].end),ann(11,'Backchannel','Mm-hmm')]
 html('#markers',[1,2,3].map(i=>'<button class="tag '+(i===2?'gold':'')+'" data-mark="'+i+'" style="left:'+events[i].start/FULL*100+'%">'+['','Restart','<span class="aux">Overlap ·</span> 360 ms','Mm-hmm'][i]+'</button>').join(''))
 html('#ruler',[0,5,10,15,20,25,30,35,40,45,50,53].map(s=>'<span style="left:'+s/53*100+'%">'+clock(s*1000)+'</span>').join(''))
 $('#interval').style.cssText='left:'+19000/FULL*100+'%;width:'+360/FULL*100+'%'
 html('#events',events.map((e,i)=>'<button class="event" data-annotation="'+i+'"><time>'+clock(e.start,true)+'</time><b>'+e.label+'</b><span>“'+e.quote+'”</span></button>').join(''))
 all('[data-mark]').forEach(b=>b.onclick=()=>{selected=+b.dataset.mark;renderZoom();seek(events[selected].start)})
 all('[data-annotation]').forEach(b=>b.onclick=()=>{pause();selected=+b.dataset.annotation;renderZoom();draw()})
 renderZoom()
}
function renderZoom(){
 const e=events[selected],duration=e.end-e.start,extra=Math.round(duration*1.13)
 range=[e.start-extra,e.end+extra]
 all('.event').forEach((b,i)=>b.classList.toggle('active',selected===i))
 set('#window-label',duration+' ms '+(selected===2?'overlap':e.label.toLowerCase()))
 $('#band').style.cssText='left:'+extra/(duration+2*extra)*100+'%;width:'+duration/(duration+2*extra)*100+'%'
 html('#band','<span>'+clock(e.start,true)+'</span><span>'+clock(e.end,true)+'</span>')
}
click('#magnify',e=>{pause();seek(range[0]+fraction(e,$('#magnify'))*(range[1]-range[0]));play(range[1])})
click('#locate',()=>{setView('review');seek(events[selected].start)})
function paint(){
 timeline=createTimeline(settings,lines);traceKey=''
 run=simulate(settings,lines);changed=!same(settings,reference)
 checks=quality(run,lines,pcm)
 const qa=checks.filter(c=>c.pass).length, pass=run.passed===6
 $('#alternate').hidden=!changed
 score()
 html('#summary','<div><small>Evaluation</small><strong class="result">'+mark(pass)+(pass?'PASS':'FAIL')+'</strong></div><div><small>Expected</small><strong>'+formatResult(target)+'</strong></div><div><small>Actual</small><strong>'+formatResult(run.booking)+'</strong></div><div><small>Data quality</small><strong>'+qa+'/3 checks passed</strong>'+icon('right')+'</div>')
 $('#summary').classList.toggle('failed',!pass)
 html('#tools',run.log.map((t,i)=>'<button class="tool" data-tool="'+i+'">'+mark(t.ok)+'<time>'+clock(t.time)+'</time><div><code>'+t.name+'()</code><small>'+t.info+'</small></div>'+icon('right')+'</button>').join(''))
 all('[data-tool]').forEach((b,i)=>b.onclick=()=>toolDetail(i))
 html('#matrix','<div class="checkrow headrow"><span>Check</span><span>Expected</span><span>Actual</span><span>Result</span></div>'+run.checks.map((v,i)=>'<button class="checkrow" data-check="'+i+'"><b>'+v.check+'</b><span>'+v.expected+'</span><span class="'+(v.pass?'':'fail')+'">'+v.actual+'</span><span class="status '+(v.pass?'ok':'fail')+'">'+mark(v.pass)+(v.pass?'PASS':'FAIL')+'</span></button>').join(''))
 all('[data-check]').forEach((b,i)=>b.onclick=()=>{
  const c=run.checks[i]
  drawer(c.check,'<p>'+c.detail+'</p><div class="row">Expected <b>'+c.expected+'</b></div><div class="row">Actual <b>'+c.actual+'</b></div><div class="row">Result <b class="'+(c.pass?'ok':'fail')+'">'+(c.pass?'PASS':'FAIL')+'</b></div>'+jumpButton(c.time))
  jump(c.time)
 })
 set('#qualityscore',qa+'/3 passed')
 html('#quality',checks.map((v,i)=>'<button data-qa="'+i+'">'+mark(v.pass)+v.name+'</button>').join(''))
 all('[data-qa]').forEach((b,i)=>b.onclick=()=>drawer(checks[i].name,'<p>'+checks[i].detail+'</p><div class="row">Validation '+(checks[i].pass?'Passed':'Failed')+mark(checks[i].pass)+'</div>'))
}
function jumpButton(t){return '<div class="footbuttons"><button class="primary" id="jump">'+icon('play')+'Listen at '+clock(t)+'</button></div>'}
function jump(t){click('#jump',()=>{$('#modal').close();setView('review');seek(Math.max(0,t-900));play()})}
function toolDetail(i,sourceLog=run.log){
 const t=sourceLog[i]
 drawer(t.name+'()', '<p class="eyebrow">'+clock(t.time,true)+' &nbsp; · &nbsp; '+(t.completed-t.time)+' ms simulated &nbsp; · &nbsp; '+(t.ok?'Succeeded':'Rejected')+'</p><p>'+t.info+'</p><h3>Request</h3><pre>'+JSON.stringify(t.args,null,2)+'</pre><h3>Response</h3><pre>'+JSON.stringify(t.output,null,2)+'</pre><h3>Booking #84739</h3><div class="row"><span>Before</span>'+formatResult(t.before)+'</div><div class="row"><span>After</span>'+formatResult(t.after)+'</div>'+jumpButton(t.time))
 jump(t.time)
}
function saveRun(draft){
 settings={...draft}
 try{localStorage.setItem(STORE,JSON.stringify(settings))}catch{}
 paint();update(true)
}
function simulation(){
 if(!ready)return
 let draft={...settings}
 const toggleRow=(k,txt)=>'<label class="row">'+txt+'<input type="checkbox" data-field="'+k+'"></label>'
 drawer('Booking simulation','<p class="eyebrow">Booking #84739 &nbsp; · &nbsp; Gold member</p><p>The guest wants to keep the king room and cancel the double queen. Test different actions against the <strong>same call</strong>. Each run starts with both rooms confirmed.</p><div class="tags">'+presets.map(([label],i)=>'<button data-preset="'+i+'">'+label+'</button>').join('')+'</div><h3>Rooms to cancel</h3>'+toggleRow('king','King')+toggleRow('queen','Double queen')+'<h3>Cancellation fee</h3><p>Each canceled room costs $249. Gold status allows one waiver after verification.</p>'+toggleRow('verify','Check waiver eligibility')+toggleRow('waive','Apply one $249 waiver')+'<div class="preview"><span>Booking preview</span><b id="estimate"></b></div><div class="footbuttons"><button id="replay-case" class="outline">Play scenario</button><button id="run" class="primary">'+icon('flask')+'Run evaluation</button></div>')
 const refresh=()=>{
  all('[data-preset]').forEach((b,i)=>b.classList.toggle('on',same(draft,presets[i][1])))
  all('[data-field]').forEach(b=>b.checked=draft[b.dataset.field])
  set('#estimate',formatResult(simulate(draft,lines).booking))
 }
 all('[data-field]').forEach(b=>b.onchange=()=>{draft[b.dataset.field]=b.checked;refresh()})
 all('[data-preset]').forEach((b,i)=>b.onclick=()=>{draft={...presets[i][1]};refresh()})
 click('#run',()=>{$('#modal').close();saveRun(draft);setView('evaluation')})
 click('#replay-case',()=>{$('#modal').close();saveRun(draft);setView('review');setTrace(true);seek(0);play()})
 refresh()
}
click('#simulation',simulation);click('#mock',simulation)
click('#reset',()=>{saveRun(reference);notify('Original reservation actions restored')})
click('#keys',()=>drawer('Playback shortcuts','<div class="row">Play or pause <b>Space</b></div><div class="row">Seek five seconds <b>Left / Right</b></div><div class="row">Seek one second <b>Shift + Left / Right</b></div><div class="row">Mute guest or agent <b>G / A</b></div><div class="row">Close a panel <b>Esc</b></div>'))
html('#exports',dests.map(([id,sym,label,type])=>'<button data-export="'+id+'">'+icon(sym)+label+'<span>.'+type.toLowerCase()+'</span></button>').join(''))
html('#formats',[['audio','Audio .wav'],['text','Transcript .json'],['tools','Tools .jsonl']].map(([id,label])=>'<button data-export="'+id+'">'+icon('download')+label+'</button>').join(''))
click('#export',()=>{
 if(!ready)return
 const menu=$('#exports')
 menu.hidden=!menu.hidden
 $('#export').setAttribute('aria-expanded',String(!menu.hidden))
})
all('[data-export]').forEach(b=>b.onclick=()=>{
 download(b.dataset.export,{wav,lines,annotations:events,quality:checks,run,target,changed})
 closeMenu();notify('Download prepared')
})
document.addEventListener('click',e=>{if(!e.target.closest('.controls'))closeMenu()})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')closeMenu()
 if(!ready||$('#modal').open||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,select,textarea'))return
 if(e.code==='Space'&&!e.target.closest('button:not(#play):not(#listen)')){e.preventDefault();toggle()}
 if(mode!=='review')return
 if(e.key.startsWith('Arrow')&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();seek(current+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?1000:5000))}
 if(e.key.toLowerCase()==='g')$('#guest').click()
 if(e.key.toLowerCase()==='a')$('#agent').click()
})
window.addEventListener('resize',()=>{if(ready){draw();update(true)}})
async function load(){
 const request=async(path)=>{const response=await fetch('/voice/assets/'+path);if(!response.ok)throw Error(path);return response}
 ;[lines,wav]=await Promise.all([request('call.json').then(r=>r.json()),request('reservation.wav').then(r=>r.arrayBuffer())])
 const decoded=await new OfflineAudioContext(2,1,24000).decodeAudioData(wav.slice(0))
 pcm=decoded
 objectUrl=URL.createObjectURL(new Blob([wav],{type:'audio/wav'}));player.src=objectUrl
 await new Promise((res,rej)=>{player.onloadedmetadata=res;player.onerror=rej;player.load()})
 player.currentTime=current/1000
 try{
  const state=JSON.parse(localStorage.getItem(STORE))
  if(state&&Object.keys(reference).every(k=>typeof state[k]==='boolean'))settings=Object.fromEntries(Object.keys(reference).map(k=>[k,state[k]]))
 }catch{}
 $('#loading').hidden=true
 annotations();paint();makeTranscript();updatePlayer();ready=true
 setView(location.hash==='#evaluation'?'evaluation':'review',false)
 document.fonts.ready.then(()=>{update(true);draw()})
}
load().catch(e=>{console.error(e);html('#loading','Could not load the call. <button class="outline" id="retry">Retry</button>');click('#retry',()=>location.reload())})

function score(){
 $('#score').setAttribute('aria-label','Show evaluation results')
 html('#score',mark(run.passed===6)+run.passed+'/6 checks passed')
}
function setTrace(next){
 following=next;traceKey=''
 $('#trace').hidden=!next
 $('#tools').hidden=next
 $('#stream').setAttribute('aria-pressed',String(next))
 $('#history').setAttribute('aria-pressed',String(!next))
 update(true)
}
click('#stream',()=>setTrace(true))
click('#history',()=>setTrace(false))
function live(){
 frame=timeline.advance(current)
 const key=[following,frame.at,playing].join('/')
 if(key===traceKey)return
 traceKey=key
 const final=!following||frame.done
 $('#summary').hidden=!final
 $('#progress').hidden=final
 if(final)score()
 else{
  $('#score').setAttribute('aria-label',playing?'Pause simulation':current?'Resume simulation':'Play simulation')
  html('#score','<span class="pulse '+(playing?'pulsing':'')+'"></span>'+(playing?'Playing simulation':current>0?'Replay paused':'Ready to play'))
  const b=frame.booking
  const metric=(label,value,style='')=>'<div><small>'+label+'</small><strong class="'+style+'">'+value+'</strong></div>'
  html('#progress',metric('King room',frame.ready?b.king:'Awaiting lookup',frame.ready&&b.king==='Confirmed'?'ok':'')+metric('Double queen',frame.ready?b.queen:'Awaiting lookup',frame.ready&&b.queen==='Confirmed'?'ok':'')+metric('Cancellation fee',frame.ready?money(b.fee):'Pending',b.fee?'amber':'')+metric('Tool calls',frame.log.length+' completed'+(frame.pending?' · 1 active':'')))
 }
 if(!following)return
 const step=frame.steps.at(-1)
 const pane=$('#moment')
 pane.className=step.alert?'warning':step.type==='Guest instruction'||step.type==='Guest request'||step.type==='Guest response'||step.type==='Revised request'?'blue':''
 html('#moment','<div class="when"><span>'+step.type+'</span><time>'+clock(step.time,true)+'</time></div><div class="change"><h3>'+step.title+'</h3><p>'+step.detail+'</p></div>')
 const action=frame.pending||frame.log.at(-1)
 if(action){
  const pending=!!frame.pending
  const badge=pending?'<span class="pending '+(playing?'moving':'')+'"></span>':mark(action.ok)
  const status=pending?(playing?'Running':'Paused'):action.ok?'Completed':'Rejected'
  const args=Object.entries(action.args).map(([key,value])=>key+'='+value).join(' · ')
  const label=pending?args:action.info
  html('#active-tool','<button class="action '+(pending?'running':'')+'" '+(pending?'disabled':'title="Inspect request and response"')+'><span class="atool">'+badge+'<code>'+action.name+'()</code>'+(pending?'':icon('right'))+'</span><span class="aresult">'+label+'</span><span class="astatus"><time>'+clock(action.time,true)+'</time> · '+status+(pending?'':' in '+(action.completed-action.time)+' ms')+'</span></button>')
  if(!pending)click('#active-tool button',()=>toolDetail(frame.log.length-1,frame.log))
 }else{
  html('#active-tool','<div class="action quiet"><span class="atool">'+icon('code')+'Booking tools</span><span class="aresult">'+(current<5050?'No actions yet':'Waiting for a booking reference')+'</span><span class="astatus">The reservation is unchanged.</span></div>')
 }
}
click('#open-steps',()=>{
 const steps=frame.steps
 drawer('Decision timeline','<p>Events through '+clock(current,true)+'. Select a moment to replay the call from there.</p><div id="steps">'+steps.map((s,i)=>'<button data-step="'+i+'"><time>'+clock(s.time,true)+'</time><span>'+s.title+'</span></button>').join('')+'</div>')
 all('[data-step]').forEach((b,i)=>b.onclick=()=>{$('#modal').close();seek(steps[i].time)})
 $('#steps').scrollTop=$('#steps').scrollHeight
})
