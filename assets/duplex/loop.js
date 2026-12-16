
'use strict';
const canvas=document.getElementById('loopCanvas');if(canvas){
const ctx=canvas.getContext('2d',{alpha:false});const OY=196,LH=640;
const mint='#2efea9', cyan='#3cc8f0', amber='#f2c94c', ice='#e5fff5', text='#b5c9ca', white='#f8fffd';
const X=[210,555,900,1245,1590], Y=355, pi=Math.PI, tau=2*pi, D=12;
const clamp=x=>Math.min(1,Math.max(0,x));
function step(a,b,t){let f=clamp((t-a)/(b-a));return f*f*(3-2*f)}
function curve(t){return .64*t+.36*(t*t*(3-2*t))}
function span(t,a,b,c,d){return step(a,b,t)*(1-step(c,d,t))}
function alpha(h,a){return h+Math.round(255*clamp(a)).toString(16).padStart(2,'0')}
function stroke(p,c,w=2){ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke(p)}
function fill(p,c){ctx.fillStyle=c;ctx.fill(p)}
function draw(p,c,w=2,b=null){if(b)fill(p,b);if(c)stroke(p,c,w)}
function path(points){let p=new Path2D;p.moveTo(...points[0]);for(let a of points.slice(1))p.lineTo(...a);return p}
function line(x,y,a,b,c,w){stroke(path([[x,y],[a,b]]),c,w)}
function box(x,y,w,h,r,c,s=1.5,b){let p=new Path2D;p.roundRect(x,y,w,h,r);draw(p,c,s,b);return p}
function dot(x,y,r,b,c=null,w=2){let p=new Path2D;p.arc(x,y,r,0,tau);draw(p,c,w,b)}
function glow(x,y,r,c,a){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,alpha(c,a));g.addColorStop(.35,alpha(c,.38*a));g.addColorStop(1,alpha(c,0));ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
function label(s,x,y,size,w,c,spacing=0){
 ctx.font=w+' '+size+'px Inter,sans-serif';ctx.letterSpacing=spacing+'px';ctx.fillStyle=c;ctx.fillText(s,x,y);return ctx.measureText(s).width
}
function check(x,y,k,z,c,w){
 if(k<=0)return;
 const p=path([[x-z*.48,y-z*.015],[x-z*.14,y+z*.31],[x+z*.51,y-z*.36]]);
 ctx.save();ctx.setLineDash([z*1.43*k,300]);stroke(p,c,w);ctx.restore()
}
function triangle(x,y,a,r,c){
 ctx.save();ctx.translate(x,y);ctx.rotate(a);
 fill(path([[1,0],[-r,r*.76],[-r,-r*.76]]),c);ctx.restore();
}
function light(x,y,intensity,c=mint,r=4){
 if(intensity<.001)return;
 glow(x,y,34,c,.27*intensity);glow(x,y,13,c,.55*intensity);dot(x,y,r,alpha(white,intensity));
}
function near(x,y,f){ctx.save();ctx.translate(x,y);f();ctx.restore()}
const headings=['Brief','Capture','Review','Score','Deliver'];
const descriptions=[['Define the skill and','what counts as a pass.'],['Record both sides','on one clock.'],['Reviewers tag overlaps,','gaze and tool calls.'],['Check the outcome','against the brief.'],['Export recordings,','labels, scores and','a manifest.']];
function station(i,a){
 const x=X[i],left=x-137;
 const g=ctx.createLinearGradient(x,231,x,479);
 g.addColorStop(0,'#0C1A1E');g.addColorStop(1,'#081519');
 if(a>.001){ctx.save();ctx.shadowBlur=21*canvas.width/1800;ctx.shadowColor=alpha(mint,.18*a);box(left,231,274,248,22,alpha(mint,a),2,g);ctx.restore()}
 box(left,231,274,248,22,'#31535c',1.8,g);
 box(left,231,274,248,22,alpha(mint,a*.84),2);
 glow(x,351,122,mint,.024+a*.045);
 line(x-91,232,x+91,232,alpha(mint,a*.13),1.7);
 label('0'+(i+1),left+7,541,38,710,mint,-1);
 label(headings[i],left+76,541,38,690,white,-1);
 descriptions[i].forEach((s,j)=>label(s,left+8,588+j*34,25.3,435,text,-.55));
}
function transfer(i,t,at,still){
 const l=X[i]+148,r=X[i+1]-148, p=clamp((t-at)/.55), k=span(p,0,.21,.79,1);
 line(l,Y,r-10,Y,alpha(mint,.61+.39*k),2.7);triangle(r,Y,0,11,alpha(mint,.86+.14*k));
 if(i===3)label('PASS',l-3,Y-25,19.5,670,alpha(mint,still?1:.58+.42*span(t,6.62,7.04,9.18,9.7)),1.3);
 if(still||!k)return;
 const x=l+(r-l)*curve(p);
 line(Math.max(l,x-17),Y,x,Y,alpha(mint,k),3.4);light(x,Y,k);
}
function brief(t,a,still){
 const page=new Path2D('M-80 -91 H47 L79 -59 V87 Q79 94 72 94 H-73 Q-80 94 -80 87 Z');
 draw(page,alpha(mint,.93),2.2,'#0A2121');
 stroke(path([[47,-90],[47,-58],[78,-58]]),mint,2);
 line(-55,-59,19,-59,mint,2);line(-55,-43,7,-43,mint,2);
 glow(42,-36,33,cyan,.09+.12*a);dot(42,-36,14,null,cyan,1.9);dot(42,-36,3,cyan);
 near(42,-36,()=>{ctx.rotate(a*.2);for(let k=0;k<4;k++){ctx.rotate(pi/2);line(9,0,21,0,cyan,2)}});
 for(let j=0;j<3;j++){
   const y=1+j*34, h=still?(j<2?1:0):step(.07+j*.39,.39+j*.39,t)*(1-step(9.8+j*.2,10.4+j*.2,t));
   const w=[82,66,74][j];box(-56,y-9,18,18,2.5,alpha(mint,.68+h*.32),1.8,alpha(mint,.075*h));
   line(-24,y-2,-24+w,y-2,alpha(mint,.37+.63*h),2.3);line(-24,y+6,-24+w*.65,y+6,alpha(mint,.28+.42*h),1.7);
   glow(-46,y,21,mint,h*.095);check(-46,y-1,h,17,alpha(mint,clamp(h*2.8)),3.2)
 }
}
function ruler(){
 for(let i=0;i<21;i++){
  const x=(i-10)*11;
  if(i%5===0)line(x,-97,x,97,'#1a3137',1);
  for(let sign of [-1,1])line(x,sign*97,x,sign*(i%5===0?87:92),'#3c626b',1.35)
 }
 for(let sign of [-1,1])line(-110,sign*97,110,sign*97,'#2e4d54',1.25)
}
function needle(x,a){
 glow(x,-98,15,white,.12+.2*a);line(x,-96,x,97,alpha(white,.58+.35*a),2.2);
 dot(x,-97,4.35,white)
}
function scan(pos,atRest,a,still){
 if(still){needle(atRest,0);return}
 ctx.save();
 if(a<1){ctx.globalAlpha=1-a;needle(atRest,0)}
 if(a>0){ctx.globalAlpha=a;needle(pos,a)}
 ctx.restore()
}
function capture(t,a,still){
 ruler();
 for(let channel=0;channel<2;channel++){
  const y=channel?41:-40, c=channel?mint:cyan;
  line(-110,y,110,y,alpha(c,.36),1.3);
  for(let j=0;j<57;j++){
    let u=j/56, x=218*(u-.5), q=u-a*.037*Math.sin((t-1.5)*4.3+channel*.8);
    const bump=(v,d)=>Math.exp(-Math.pow((q-v)/d,2));
    let env=channel?.9*bump(.29,.124)+.33*bump(.53,.05)+.88*bump(.75,.13):
      .36*bump(.09,.052)+.99*bump(.215,.09)+.74*bump(.435,.105)+.94*bump(.735,.14)+.36*bump(.935,.04);
    const texture=.55+.23*Math.sin(j*1.93+channel)+.19*Math.sin(j*.75+2.7)+.1*Math.sin(j*.36);
    const mod=1+a*.25*Math.sin((t-1.5)*9+j*.4+channel*2);
    const h=2+Math.max(0,env*32*texture*mod);
    line(x,y-h,x,y+h,alpha(c,.87+.13*a),2.85)
  }
 }
 const p=curve(clamp((t-1.44)/1.93));
 scan(205*p-103,8,a,still);
}
function review(t,a,still){
 ruler();
 const p=step(3.48,4.38,t)*.49+.51*step(4.76,5.46,t),x=(p-.5)*200;
 const hit=still?1:span(t,4.01,4.34,5.24,5.94);
 for(let j=0;j<3;j++){
  const c=j===1?mint:cyan,y=(j-1)*48;
  line(-110,y,110,y,alpha(c,.53),1.65);
  const marks=[[[-94,48],[-8,52],[66,34]],[[-106,72],[-22,46],[40,65]],[[-78,37],[4,64]]][j];
  for(let [s,w] of marks)box(s,y-8,w,16,5,null,0,alpha(c,.77+.23*step(s,s+22,x)*a))
 }
 glow(0,0,66,amber,.1*hit);
 const rect=box(-38,-19,76,38,6,alpha(amber,.69+.31*hit),2.15,'#2b2b1fdc');
 ctx.save();ctx.clip(rect);for(let n=-55;n<61;n+=8)line(n-14,19,n+14,-19,alpha(amber,.32+.22*hit),1.4);ctx.restore();
 scan(x,0,a,still)
}
function score(t,a,still){
 const k=still?1:step(5.46,6.9,t)*(1-step(9.35,10.62,t));
 const v=still?1:step(6.52,7.05,t)*(1-step(9.48,10.24,t));
 glow(0,0,111,mint,.04+.125*k);glow(0,0,76,mint,.18*k);
 for(let i=0;i<100;i++){
  const b=tau*i/100-pi*.5, major=i%25===0, r=major?74:i%5===0?81:85;
  const hot=clamp(100*k-i);
  const bar=(c,w)=>line(Math.cos(b)*r,Math.sin(b)*r,Math.cos(b)*96,Math.sin(b)*96,c,w);
  bar(major?'#9bb4b9':'#24514e',major?3.4:2.3);bar(alpha(major?white:mint,hot),major?3.4:2.3)
 }
 const rad=tau*k-pi*.5;
 if(k>0&&k<1)light(Math.cos(rad)*91,Math.sin(rad)*91,Math.sin(k*pi)*.9,mint,3);
 dot(0,0,46,alpha('#0D3029',.45+.38*k),alpha(mint,.42+.58*k),2.3);
 if(v<1)for(let j=-1;j<=1;j++)dot(j*14,0,3.8,alpha(mint,(1-v)*(.55+.3*a)));
 check(0,1,v,41,alpha(mint,clamp(v*2)),8.4)
}
function deliver(t,a){
 for(let i=2;i>=0;i--){
  const start=7.52+(2-i)*.24,y=-33+i*33-14*span(t,start,start+.44,start+.48,start+1.03);
  near(0,y,()=>{
   const g=ctx.createLinearGradient(-93,-20,96,32);g.addColorStop(0,i===0?'#0b5b50':'#0D3E37');g.addColorStop(1,i===0?'#0D3532':'#0A2424');
   const p=path([[-101,0],[0,-49],[101,0],[0,49]]);p.closePath();
   draw(p,alpha(mint,.95-.13*i),2,g);
   if(i===0){
    for(let j=0;j<3;j++){let x=-48+j*16,u=-5-j*8;
     ctx.save();ctx.translate(x,u);ctx.scale(1,.58);dot(0,0,5,mint);ctx.restore();
     line(x+14,u+7,x+54,u+26.1,mint,2.6)}
   }
  });
 }
 const k=span(t,8.15,8.73,8.88,9.4);
 near(74,-83,()=>{
  stroke(path([[1,-14],[-15,-14],[-15,16],[14,16],[14,7]]),mint,2.1);
  glow(8+8*k,-5,26,mint,.16*k);line(-3,-4,17+9*k,-4,mint,3.1);
  stroke(path([[10+9*k,-11],[18+9*k,-4],[10+9*k,3]]),mint,3.1)
 })
}
function feedback(t,still){
 const a=still?1:span(t,9.04,9.62,11.67,12.02),c=alpha(amber,.58+.38*a);
 let p=new Path2D('M1245 659 V723 Q1245 769 1199 769 H979 M481 769 H256 Q210 769 210 723 V667');
 stroke(p,c,2.9);
 dot(1245,659,8,'#0B1012',amber,3.3);triangle(210,653,-pi/2,16,amber);triangle(452,769,pi,14,amber);
 near(506,769,()=>{
   line(0,13,0,-12,amber,2.5);
   stroke(new Path2D('M0 -11 C7 -17 14 -5 23 -11 L23 3 C14 10 7 -2 0 4'),amber,2.5)
 });
 label('Flagged takes shape the next brief.',546,777,25.3,470,ice,-.52);
 if(still)return;
 const u=curve(clamp((t-9.27)/2.61)),q=span(t,9.22,9.43,11.79,11.94);
 glow(1245,659,38,amber,.24*span(t,9.05,9.25,9.34,9.66));
 // The light travels along both rounded corners, crossing the caption as a soft underline.
 const corner=46*pi/2, len=64+corner+943+corner+62;
 function coord(d){
  if(d<64)return [1245,659+d];
  d-=64;
  if(d<corner)return [1199+46*Math.cos(d/46),723+46*Math.sin(d/46)];
  d-=corner;
  if(d<943)return [1199-d,769];
  d-=943;
  if(d<corner)return [256-46*Math.sin(d/46),723+46*Math.cos(d/46)];
  return [210,723-(d-corner)];
 }
 if(q>0){
  for(let j=41;j>=0;j--){
   const h=u*len-3*j;
   if(h<0)continue;
   let [x,y]=coord(h);
   const mid=step(465,518,x)*(1-step(947,995,x)),v=1-j/42;
   y+=mid*30;
   if(j)dot(x,y,1.72,alpha(amber,q*v*v*(1-mid*.49)));
   else light(x,y,q*(1-mid*.36),amber,4.45);
  }
 }
}
function render(time,still=false){
 const t=((time%D)+D)%D,s=canvas.width/1800;
 ctx.setTransform(s,0,0,s,0,-OY*s);ctx.lineJoin='round';ctx.lineCap='round';ctx.textBaseline='alphabetic';
 ctx.fillStyle='#0B1012';ctx.fillRect(0,OY,1800,LH);
 const active=still?[0,0,0,.6,0]:[
  Math.max(1-step(1.16,1.72,t),step(11.51,12,t)),span(t,1.22,1.73,3,3.64),
  span(t,3.12,3.62,5.18,5.79),span(t,5.15,5.69,7.22,7.84),span(t,7.17,7.76,8.87,9.54)];
 for(let i=0;i<5;i++){
  station(i,active[i]);near(X[i],Y,()=>[brief,capture,review,score,deliver][i](t,active[i],still))
 }
 for(let j=0;j<4;j++)transfer(j,t,[1.18,3.13,5.16,7.13][j],still);
 feedback(t,still);
}
const prefs=window.matchMedia('(prefers-reduced-motion: reduce)');
let button=document.getElementById('loopToggle'),start,paused=0,playing=false,id;
function frame(now){
 if(!playing)return;
 render((now-start)/1000);id=requestAnimationFrame(frame);
}
function toggle(on){
 if(on===playing)return;
 if(!on){paused=(performance.now()-start)/1000;cancelAnimationFrame(id)}
 playing=on;
 if(on){start=performance.now()-paused*1000;id=requestAnimationFrame(frame)}
 button.textContent=on?'Pause':'Play';button.setAttribute('aria-label',button.textContent+' animation');
}
function resize(){
 let w=Math.max(1000,Math.min(3840,Math.round(canvas.clientWidth*devicePixelRatio/2)*2));
 canvas.width=w;canvas.height=Math.round(w*LH/1800);render(playing?(performance.now()-start)/1000:paused,prefs.matches&&!playing)
}
let inView=false,userPaused=false;
button.onclick=canvas.onclick=()=>{userPaused=playing;toggle(!playing)};
const go=()=>{resize();window.addEventListener('resize',resize);
 if(prefs.matches){button.textContent='Play';button.setAttribute('aria-label','Play animation')}
 new IntersectionObserver(es=>{inView=es[0].isIntersecting;if(prefs.matches)return;if(inView&&!userPaused)toggle(true);else if(!inView)toggle(false)},{threshold:.2}).observe(canvas);
};
(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(go);
}
