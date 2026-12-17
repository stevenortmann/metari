/* Metari full-duplex homepage. Vanilla JS, no dependencies. */
(function(){
'use strict';
var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
var clamp = function(x,a,b){ return Math.max(a, Math.min(b, x)); };
var $ = function(s, r){ return (r||document).querySelector(s); };
var $$ = function(s, r){ return [].slice.call((r||document).querySelectorAll(s)); };
var C = { cust:'#3CC8F0', agent:'#2EFEA9', over:'#F2C94C', ink:'#E5FFF5', muted:'#A1B6B7', dim:'#8AA39B', mint:'#2EFEA9', tool:'#FFB17B' };
var MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
var SANS = 'Inter, system-ui, sans-serif';

function rgba(hex, a){ var n=parseInt(hex.slice(1),16); return 'rgba('+(n>>16)+','+((n>>8)&255)+','+(n&255)+','+a+')'; }
function onView(el, cb, thr){
  if(!el) return;
  if(!('IntersectionObserver' in window)){ cb(true); return; }
  new IntersectionObserver(function(es){ es.forEach(function(e){ cb(e.isIntersecting); }); }, {threshold: thr==null?0.25:thr}).observe(el);
}
function fitCanvas(cv){
  var r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio||1, 2);
  var w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  if(cv.width !== Math.round(w*d) || cv.height !== Math.round(h*d)){ cv.width = Math.round(w*d); cv.height = Math.round(h*d); }
  var ctx = cv.getContext('2d'); ctx.setTransform(d,0,0,d,0,0);
  return {ctx:ctx, w:w, h:h};
}
function fmtCall(ms){ var s=ms/1000, m=Math.floor(s/60); return m+':'+(s-m*60).toFixed(1).padStart(4,'0'); }
function fmtRec(s){ var m=Math.floor(s/60); return String(m).padStart(2,'0')+':'+(s-m*60).toFixed(1).padStart(4,'0'); }
function esc(t){ return String(t).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

/* ---------- nav ---------- */
var nav = $('#nav');
function onScrollNav(){ nav && nav.classList.toggle('scrolled', window.scrollY > 8); }
window.addEventListener('scroll', onScrollNav, {passive:true}); onScrollNav();
var tg = $('#navToggle'), links = $('#navLinks');
if(tg && links){
  tg.addEventListener('click', function(){ var o = links.classList.toggle('open'); tg.setAttribute('aria-expanded', o ? 'true' : 'false'); });
  $$('a', links).forEach(function(a){ a.addEventListener('click', function(){ links.classList.remove('open'); tg.setAttribute('aria-expanded','false'); }); });
}

/* ---------- inquiry preset + contact form (Web3Forms, as on the previous homepage) ---------- */
var sel = $('#inquirySelect');
$$('[data-inquiry]').forEach(function(el){ el.addEventListener('click', function(){ var v = el.getAttribute('data-inquiry'); if(v && sel){ sel.value = v; } }); });
(function(){
  var f = $('#contactForm'); if(!f) return; var st = $('#cfStatus');
  f.addEventListener('submit', function(e){
    e.preventDefault();
    st.className = 'cf-status'; st.textContent = 'Sending…';
    var data = {}; new FormData(f).forEach(function(v,k){ data[k] = (k in data) ? data[k] + ', ' + v : v; });
    fetch('https://api.web3forms.com/submit', {method:'POST', headers:{'Content-Type':'application/json','Accept':'application/json'}, body:JSON.stringify(data)})
      .then(function(r){ return r.json(); })
      .then(function(j){ if(j && j.success){ f.reset(); st.className = 'cf-status ok'; st.textContent = 'Thank you. We will be in touch shortly.'; } else { st.className = 'cf-status'; st.textContent = 'Something went wrong. Please try again.'; } })
      .catch(function(){ st.className = 'cf-status'; st.textContent = 'Network error. Please try again.'; });
  });
})();

/* ---------- physical: timecode + reasoning trace ---------- */
(function(){
  var grid = $('#physGrid'); if(!grid) return;
  var cams = $$('figure.cam', grid).map(function(f){ return {v: $('video', f), c: $('.chip.tc', f)}; }), raf = null;
  function fmt(t){ var s = Math.floor(t), ms = Math.floor((t - s)*1000); return '00:' + String(s).padStart(2,'0') + '.' + String(ms).padStart(3,'0'); }
  function tick(){
    var lead = cams[0] && cams[0].v, t = lead ? (lead.currentTime || 0) : 0;
    cams.forEach(function(k, n){ if(!k.v) return; if(n && !k.v.paused && Math.abs(k.v.currentTime - t) > 0.12) k.v.currentTime = t; if(k.c) k.c.textContent = fmt(t); });
    raf = requestAnimationFrame(tick);
  }
  if(!RM){
    onView(grid, function(v){
      cams.forEach(function(k){ if(!k.v) return; if(v){ var p = k.v.play(); if(p && p.catch) p.catch(function(){}); } else k.v.pause(); });
      if(v && !raf) raf = requestAnimationFrame(tick); else if(!v && raf){ cancelAnimationFrame(raf); raf = null; }
    }, 0.15);
  }

  var tr = $('#trace'); if(!tr || RM) return;
  var items = $$('.tr-list li', tr), started = false;
  tr.classList.add('anim');
  items.forEach(function(li){ var p = $('p', li); p.textContent = ''; });
  function typeRow(i){
    if(i >= items.length){ tr.classList.add('done'); return; }
    var li = items[i], p = $('p', li), full = p.getAttribute('data-t'), n = 0;
    li.classList.add('on'); p.classList.add('typing');
    var iv = setInterval(function(){ n += 2; p.textContent = full.slice(0, n); if(n >= full.length){ clearInterval(iv); p.classList.remove('typing'); setTimeout(function(){ typeRow(i+1); }, 260); } }, 28);
  }
  onView(tr, function(v){ if(v && !started){ started = true; setTimeout(function(){ typeRow(0); }, 250); } }, 0.45);
})();

/* ---------- how it works: a pulse that runs Brief to Deliver and around the loop ---------- */
(function(){
  var wrap = $('#stepsWrap'); if(!wrap) return;
  var svg = $('#loopSvg'), steps = $$('.step', wrap), NS = 'http://www.w3.org/2000/svg';
  while(svg.firstChild) svg.removeChild(svg.firstChild);
  function mk(cls){ var e = document.createElementNS(NS, cls === 'dot' ? 'circle' : 'path'); e.setAttribute('class', cls); svg.appendChild(e); return e; }
  var track = mk('track'), ring = mk('ring'), trail = mk('trail'), dot = mk('dot');
  dot.setAttribute('r', 5);
  var len = 0, anchors = [], running = false, t0 = 0, PERIOD = 7000, TRAIL = 90;
  function build(){
    var wr = wrap.getBoundingClientRect(), a = steps[0].getBoundingClientRect(), b = steps[steps.length-1].getBoundingClientRect();
    var vertical = Math.abs(a.top - b.top) > 20, d, dr, r;
    if(!vertical){
      var xL = a.left - wr.left - 18, xR = b.right - wr.left + 18, yT = a.top - wr.top + 1, yB = wr.height - 70; r = 28;
      d = 'M'+(xL+r)+' '+yT+' L'+(xR-r)+' '+yT+' Q'+xR+' '+yT+' '+xR+' '+(yT+r)+' L'+xR+' '+(yB-r)+' Q'+xR+' '+yB+' '+(xR-r)+' '+yB+' L'+(xL+r)+' '+yB+' Q'+xL+' '+yB+' '+xL+' '+(yB-r)+' L'+xL+' '+(yT+r)+' Q'+xL+' '+yT+' '+(xL+r)+' '+yT;
      dr = 'M'+(xR-r)+' '+yT+' Q'+xR+' '+yT+' '+xR+' '+(yT+r)+' L'+xR+' '+(yB-r)+' Q'+xR+' '+yB+' '+(xR-r)+' '+yB+' L'+(xL+r)+' '+yB+' Q'+xL+' '+yB+' '+xL+' '+(yB-r)+' L'+xL+' '+(yT+r)+' Q'+xL+' '+yT+' '+(xL+r)+' '+yT;
      anchors = steps.map(function(st){ var q = st.getBoundingClientRect(); return (q.left - wr.left + 28) - (xL + r); });
    } else {
      var vxL = 8, vxR = 30, vyT = a.top - wr.top + 4, vyB = b.bottom - wr.top - 4; r = 10;
      d = 'M'+vxR+' '+(vyT+r)+' L'+vxR+' '+(vyB-r)+' Q'+vxR+' '+vyB+' '+(vxR-r)+' '+vyB+' L'+(vxL+r)+' '+vyB+' Q'+vxL+' '+vyB+' '+vxL+' '+(vyB-r)+' L'+vxL+' '+(vyT+r)+' Q'+vxL+' '+vyT+' '+(vxL+r)+' '+vyT+' L'+(vxR-r)+' '+vyT+' Q'+vxR+' '+vyT+' '+vxR+' '+(vyT+r);
      dr = 'M'+vxR+' '+(vyB-r)+' Q'+vxR+' '+vyB+' '+(vxR-r)+' '+vyB+' L'+(vxL+r)+' '+vyB+' Q'+vxL+' '+vyB+' '+vxL+' '+(vyB-r)+' L'+vxL+' '+(vyT+r)+' Q'+vxL+' '+vyT+' '+(vxL+r)+' '+vyT+' L'+(vxR-r)+' '+vyT+' Q'+vxR+' '+vyT+' '+vxR+' '+(vyT+r);
      anchors = steps.map(function(st){ var q = st.getBoundingClientRect(); return (q.top - wr.top + 26) - (vyT + r); });
    }
    track.setAttribute('d', d); ring.setAttribute('d', dr); trail.setAttribute('d', d);
    len = track.getTotalLength();
    trail.style.strokeDasharray = TRAIL + ' ' + len;
    if(RM){ steps.forEach(function(st){ st.classList.add('lit'); }); trail.style.display = dot.style.display = 'none'; }
    else frame(performance.now(), true);
  }
  function frame(now, once){
    if(!len) return;
    var pos = ((now - t0) % PERIOD) / PERIOD * len;
    var pt = track.getPointAtLength(pos);
    dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y);
    trail.style.strokeDashoffset = -(pos - TRAIL);
    anchors.forEach(function(L, i){ var dd = pos - L; steps[i].classList.toggle('lit', dd >= 0 && dd < len*0.2); });
    if(running && !once) requestAnimationFrame(function(n){ frame(n); });
  }
  build();
  var rt; window.addEventListener('resize', function(){ clearTimeout(rt); rt = setTimeout(build, 120); });
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  if(!RM) onView(wrap, function(v){
    if(v && !running){ running = true; if(!t0) t0 = performance.now(); requestAnimationFrame(function(n){ frame(n); }); }
    else if(!v){ running = false; }
  }, 0.15);
})();

/* ---------- console slider + lightbox ---------- */
(function(){
  var sl = $('#slider'); if(!sl) return;
  var track = $('#slTrack'), slides = $$('.slide', sl), dotsBox = $('#slDots'), count = $('#slCount');
  var lb = $('#lightbox'), lbImg = $('#lbImg'), lbCap = $('#lbCap'), i = 0, n = slides.length;
  var dots = slides.map(function(_, k){
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Show slide ' + (k+1));
    b.addEventListener('click', function(){ go(k); }); dotsBox.appendChild(b); return b;
  });
  function go(k){
    i = (k + n) % n;
    track.style.transform = 'translateX(' + (-100*i) + '%)';
    dots.forEach(function(d, j){ d.setAttribute('aria-current', j === i ? 'true' : 'false'); });
    slides.forEach(function(s, j){ s.setAttribute('aria-hidden', j === i ? 'false' : 'true'); $('button', s).tabIndex = j === i ? 0 : -1; });
    count.textContent = (i+1) + ' / ' + n;
    if(lb.open) showLb();
  }
  $('#slPrev').addEventListener('click', function(){ go(i-1); });
  $('#slNext').addEventListener('click', function(){ go(i+1); });
  var sp = $('#slSidePrev'), sn = $('#slSideNext');
  if(sp) sp.addEventListener('click', function(){ go(i-1); });
  if(sn) sn.addEventListener('click', function(){ go(i+1); });
  sl.addEventListener('keydown', function(e){
    if(e.key === 'ArrowLeft'){ e.preventDefault(); go(i-1); } else if(e.key === 'ArrowRight'){ e.preventDefault(); go(i+1); }
  });
  // swipe: a horizontal drag of 40 px or more changes the slide; a tap opens the lightbox
  var sx = null, sy = 0, moved = false;
  var view = $('.sl-view', sl);
  view.addEventListener('pointerdown', function(e){ sx = e.clientX; sy = e.clientY; moved = false; }, {passive:true});
  view.addEventListener('pointermove', function(e){ if(sx !== null && Math.abs(e.clientX - sx) > 8) moved = true; }, {passive:true});
  view.addEventListener('pointerup', function(e){ if(sx === null) return; var dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if(Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? i+1 : i-1); });
  view.addEventListener('pointercancel', function(){ sx = null; });
  function showLb(){ var im = $('img', slides[i]); lbImg.src = im.currentSrc || im.src; lbImg.alt = im.alt; lbCap.innerHTML = $('figcaption', slides[i]).innerHTML; }
  slides.forEach(function(s){ $('button', s).addEventListener('click', function(e){ if(moved){ e.preventDefault(); moved = false; return; } showLb(); if(lb.showModal) lb.showModal(); else lb.setAttribute('open', ''); }); });
  $('#lbClose').addEventListener('click', function(){ lb.close(); });
  lb.addEventListener('click', function(e){ if(e.target === lb) lb.close(); });
  lb.addEventListener('keydown', function(e){ if(e.key === 'ArrowLeft') go(i-1); else if(e.key === 'ArrowRight') go(i+1); });
  go(0);
})();

/* ---------- what's labeled: mini waveforms + decision trace ---------- */
function initLabels(S){
  var list = $('#labList'); if(!list) return;
  var WF = S.waveform, RATE = WF.rate_hz;
  function draw(li){
    var cv = $('canvas.mini', li); if(!cv) return;
    var w = li.getAttribute('data-w').split(',').map(Number), T0 = w[0], T1 = w[1];
    var f = fitCanvas(cv), ctx = f.ctx, W = f.w, H = f.h, x0 = 6, x1 = W - 6, pw = x1 - x0;
    var X = function(t){ return x0 + (t - T0)/(T1 - T0)*pw; };
    ctx.clearRect(0,0,W,H);
    var band = li.getAttribute('data-band');
    if(band){ var b = band.split(',').map(Number); ctx.fillStyle = rgba(C.over, 0.35); ctx.fillRect(X(b[0]), 3, Math.max(2, X(b[1]) - X(b[0])), H - 6); }
    var lanes = [{a:WF.customer, col:C.cust, y:H*0.3}, {a:WF.agent, col:C.agent, y:H*0.72}], hh = H*0.18, step = 2;
    lanes.forEach(function(L){
      ctx.fillStyle = rgba(L.col, 0.3); ctx.fillRect(x0, L.y - 0.5, pw, 1);
      for(var px = x0; px < x1; px += step){
        var s0 = T0 + (px - x0)/pw*(T1 - T0), p = peakMax(L.a, RATE, s0, s0 + step/pw*(T1 - T0));
        if(p < 0.02) continue; var h = Math.max(1, p*hh);
        ctx.fillStyle = L.col; ctx.fillRect(px, L.y - h, 1.2, h*2);
      }
    });
    if(li.getAttribute('data-tools')){
      S.tools.forEach(function(tl){ ctx.beginPath(); ctx.arc(X(tl.start_ms/1000), H*0.72, 3.4, 0, Math.PI*2); ctx.fillStyle = C.tool; ctx.fill(); });
    }
    var chk = li.getAttribute('data-check');
    if(chk){ var cx = X(Number(chk)); ctx.fillStyle = C.mint; ctx.fillRect(cx - 0.75, 3, 1.5, H - 6); ctx.beginPath(); ctx.arc(cx, 6, 3, 0, Math.PI*2); ctx.fill(); }
  }
  var items = $$('li', list);
  function all(){ items.forEach(draw); }
  all();
  var rt; window.addEventListener('resize', function(){ clearTimeout(rt); rt = setTimeout(all, 120); });
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(all);
}
(function(){
  var dt = $('#dtrace'); if(!dt || RM) return;
  var rows = $$('.dt-list li', dt), done = false;
  dt.classList.add('anim');
  onView(dt, function(v){ if(v && !done){ done = true; rows.forEach(function(r, k){ setTimeout(function(){ r.classList.add('on'); }, 250 + k*450); }); } }, 0.3);
})();


/* ---------- industry trace ---------- */
function initIndTrace(S){
  var box = $('#itrace'); if(!box) return;
  var rows = $$('.it-list li', box);
  function rng(seed){ var x = seed % 2147483647; if(x <= 0) x += 2147483646; return function(){ x = x*16807 % 2147483647; return (x - 1)/2147483646; }; }
  // illustrative envelope: N bins per lane, 0..1
  function synth(kind, at, seed){
    var N = 160, r = rng(seed), cu = new Array(N).fill(0), ag = new Array(N).fill(0), b = Math.round(at*N);
    function burst(arr, a, z, amp){ for(var i = Math.max(0,a); i < Math.min(N,z); i++){ var e = Math.sin(Math.PI*(i - a)/(z - a)); arr[i] = Math.max(arr[i], amp*(0.35 + 0.65*r())*(0.4 + 0.6*e)); } }
    // alternating turns
    var t = 2, who = 0;
    while(t < N - 4){ var len = 8 + Math.floor(r()*14); if(t + len > N - 2) len = N - 2 - t; burst(who ? ag : cu, t, t + len, 0.9); t += len + 2 + Math.floor(r()*4); who = 1 - who; }
    var band = null;
    if(kind === 'overlap'){ for(var i=b-14;i<b+10;i++){ if(i>=0&&i<N) cu[i]=0; } burst(ag, b-14, b+6, 0.85); burst(cu, b-2, b+12, 1); for(var j=b+6;j<b+20&&j<N;j++) ag[j]=0; band = [b-2, b+6]; }
    if(kind === 'laugh'){ burst(ag, b-12, b+8, 0.8); for(var k=b-4;k<b+10;k++){ if(k>=0&&k<N) cu[k] = 0.5 + 0.5*r()*((k%3)?1:0.4); } band = [b-4, b+8]; }
    if(kind === 'pause'){ for(var q=b-8;q<b+16&&q<N;q++){ cu[q]=0; ag[q]=0; } burst(cu, b-16, b-8, 0.9); band = [b-8, b+16]; }
    if(kind === 'noise'){ for(var n=0;n<N;n++) cu[n] = Math.max(cu[n], 0.12 + 0.12*r()); burst(cu, b-3, b+2, 1); for(var m=b+2;m<b+5;m++) cu[m]=0.15; burst(cu, b+5, b+11, 1); band = [b-3, b+11]; }
    if(kind === 'slow'){ for(var u=b-20;u<b+20&&u<N;u++){ cu[u]=0; ag[u]=0; } for(var v=b-20; v<b+20; v+=9) burst(cu, v, v+5, 0.7); band = [b-20, b+20]; }
    return {cu:cu, ag:ag, band:band, n:N};
  }
  function real(){
    var WF = S && S.waveform; if(!WF) return null;
    var RATE = WF.rate_hz, T0 = 22, T1 = 36, N = 160, cu = [], ag = [];
    for(var i = 0; i < N; i++){ var a = T0 + i/N*(T1 - T0), z = a + (T1 - T0)/N; cu.push(peakMax(WF.customer, RATE, a, z)); ag.push(peakMax(WF.agent, RATE, a, z)); }
    var f = function(t){ return Math.round((t - T0)/(T1 - T0)*N); };
    return {cu:cu, ag:ag, band:[f(29.1), f(29.5) + 1], n:N};
  }
  var data = rows.map(function(li, idx){
    var k = li.getAttribute('data-k');
    return (k === 'banking' && real()) || synth(li.getAttribute('data-break'), Number(li.getAttribute('data-at')), 4021 + idx*977);
  });
  function draw(li, D, prog){
    var cv = $('canvas', li), f = fitCanvas(cv), ctx = f.ctx, W = f.w, H = f.h, x0 = 8, pw = W - 16;
    ctx.clearRect(0,0,W,H);
    var X = function(i){ return x0 + i/D.n*pw; }, lit = prog >= 1 || (D.band && prog*D.n >= D.band[0]);
    if(D.band){ ctx.fillStyle = rgba(C.over, lit ? 0.32 : 0.10); ctx.fillRect(X(D.band[0]), 3, Math.max(3, X(D.band[1]) - X(D.band[0])), H - 6); }
    var lanes = [{a:D.cu, col:C.cust, y:H*0.3}, {a:D.ag, col:C.agent, y:H*0.72}], hh = H*0.19, bw = Math.max(1.2, pw/D.n*0.62);
    lanes.forEach(function(L){
      ctx.fillStyle = rgba(L.col, 0.25); ctx.fillRect(x0, L.y - 0.5, pw, 1);
      for(var i = 0; i < D.n; i++){
        var p = L.a[i]; if(p < 0.03) continue; var h = Math.max(1, p*hh);
        ctx.fillStyle = (i/D.n <= prog) ? L.col : rgba(L.col, 0.28); ctx.fillRect(X(i), L.y - h, bw, h*2);
      }
    });
    if(prog > 0 && prog < 1){ var px = x0 + prog*pw; ctx.fillStyle = rgba(C.ink, 0.85); ctx.fillRect(px - 0.75, 2, 1.5, H - 4); }
    if(D.band && lit){ var bx = X((D.band[0] + D.band[1])/2); ctx.beginPath(); ctx.arc(bx, 6, 3, 0, Math.PI*2); ctx.fillStyle = C.over; ctx.fill(); }
  }
  var prog = rows.map(function(){ return RM ? 1 : 0; });
  function all(){ rows.forEach(function(li, i){ draw(li, data[i], prog[i]); }); }
  all();
  var rt; window.addEventListener('resize', function(){ clearTimeout(rt); rt = setTimeout(all, 120); });
  if(RM) return;
  box.classList.add('anim');
  var done = false;
  onView(box, function(v){
    if(!v || done) return; done = true;
    rows.forEach(function(li, i){
      setTimeout(function(){
        li.classList.add('on');
        var t0 = performance.now(), dur = 1600;
        (function step(now){ prog[i] = Math.min(1, (now - t0)/dur); draw(li, data[i], prog[i]); if(prog[i] < 1) requestAnimationFrame(step); })(t0);
      }, 200 + i*380);
    });
  }, 0.25);
}

/* ---------- session data ---------- */
fetch('/assets/duplex/data/banking-session.json').then(function(r){ return r.json(); }).then(function(S){
  try{ initHero(S); }catch(e){ console.warn('hero', e); }
  try{ initGap(S); }catch(e){ console.warn('gap', e); }
  try{ initChart(S); }catch(e){ console.warn('chart', e); }
  try{ initLabels(S); }catch(e){ console.warn('labels', e); }
  try{ initIndTrace(S); }catch(e){ console.warn('itrace', e); }
}).catch(function(e){ console.warn('session data', e); });

/* waveform helper: max peak over [t0,t1) seconds */
function peakMax(arr, rate, t0, t1){
  var i0 = Math.max(0, Math.floor(t0*rate)), i1 = Math.min(arr.length, Math.ceil(t1*rate)), m = 0;
  for(var i=i0; i<i1; i++){ if(arr[i] > m) m = arr[i]; }
  return m;
}

/* ---------- 1. HERO SESSION PLAYER ---------- */
function initHero(S){
  var vC = $('#vCust'), vA = $('#vAgent'); if(!vC || !vA) return;
  var cv = $('#waves'), recT = $('#recT'), recMode = $('#recMode'), list = $('#toolList'), toolN = $('#toolN');
  var es = $('#endState'), esV = $('#esV'), esPill = $('#esPill');
  var tiles = { customer: $('.tile[data-sp="customer"]'), agent: $('.tile[data-sp="agent"]') };
  var caps = { customer: $('.cap-c'), agent: $('.cap-a') };
  var capSpan = {}, capIdx = { customer:-1, agent:-1 };
  ['customer','agent'].forEach(function(sp){ var s = document.createElement('span'); caps[sp].appendChild(s); capSpan[sp] = s; });

  var L0 = S.loop.start_ms/1000, L1 = S.loop.end_ms/1000;      // 20.0 to 46.0 call seconds
  var WF = S.waveform, RATE = WF.rate_hz;
  var inter = S.events.filter(function(e){ return e.type === 'interruption'; });
  var ES = S.end_state, CHECK = ES.check_ms/1000, HOLD = 1.5;
  var esText = 'credit $' + Number(ES.provisional_credit).toFixed(2) + ' · ' + ES.confirmation;
  var SPAN = 16;                                               // seconds visible in the lanes
  var mode = 'play', holdStart = 0, frozenT = L1, staticMode = false, visible = true, lastVis = 'customer';
  var rvfcT = null, toolSig = '', esDone = null;

  function argStr(a){ return Object.keys(a).map(function(k){ var v = a[k]; return k + '=' + (typeof v === 'string' ? '"' + v + '"' : v); }).join(', '); }

  function callTime(){
    if(staticMode) return 29.6;
    if(mode === 'hold') return frozenT + (performance.now() - holdStart)/1000;
    var vt = (rvfcT != null && !vC.paused) ? Math.max(rvfcT, vC.currentTime) : vC.currentTime;
    return L0 + vt;
  }

  function renderTools(t, final){
    var ms = t*1000, sig = '', n = 0;
    S.tools.forEach(function(tl, i){
      var st = final ? 'done' : ms < tl.start_ms ? 'hide' : ms < tl.start_ms + tl.latency_ms ? 'run' : 'done';
      sig += st[0];
      if(st === 'hide') return;
      n++;
      // Keep completed rows mounted so their entrance animation doesn't replay.
      if(toolSig[i] === st[0]) return;
      var row = list.children[n-1] || document.createElement('li');
      row.className = 'tc ' + st;
      row.innerHTML = '<div class="tc-call">' + esc(tl.name + '(' + argStr(tl.arguments) + ')') + '</div>' +
        '<div class="tc-row"><span class="tc-res">' + (st === 'run' ? 'running…' : '<b>→</b>' + esc(tl.result)) + '</span>' +
        '<span class="tc-meta">' + fmtCall(tl.start_ms) + '<br>' + (st === 'done' ? tl.latency_ms + ' ms' : '&nbsp;') + '</span></div>';
      if(!row.parentNode) list.appendChild(row);
    });
    if(sig !== toolSig){
      while(list.children.length > n) list.lastElementChild.remove();
      toolSig = sig; toolN.textContent = n + ' / ' + S.tools.length;
      list.scrollTop = list.scrollHeight; list.classList.toggle('ovf', list.scrollHeight > list.clientHeight + 1);
    }
    var done = final || ms >= ES.check_ms;
    if(done !== esDone){
      esDone = done;
      es.classList.toggle('done', done);
      if(done){ esV.innerHTML = esc(esText) + '<span class="mono">' + fmtCall(ES.check_ms) + '</span>'; esPill.textContent = ES.result; }
      else { esV.textContent = 'checked when the call ends'; esPill.textContent = '…'; }
    }
  }

  function renderCaps(t){
    var ms = t*1000, latest = null, latestStart = -1;
    ['customer','agent'].forEach(function(sp){
      var idx = -1;
      for(var i=0; i<S.utterances.length; i++){ var u = S.utterances[i]; if(u.speaker === sp && ms >= u.start_ms && ms < u.end_ms + 250){ idx = i; } }
      if(idx !== capIdx[sp]){
        capIdx[sp] = idx;
        if(idx >= 0){ capSpan[sp].textContent = S.utterances[idx].text; capSpan[sp].classList.add('on'); }
        else capSpan[sp].classList.remove('on');
      }
      tiles[sp].classList.toggle('talk', idx >= 0 && ms < S.utterances[idx].end_ms);
      if(idx >= 0 && S.utterances[idx].start_ms > latestStart){ latestStart = S.utterances[idx].start_ms; latest = sp; }
    });
    if(latest) lastVis = latest;
    tiles.customer.classList.toggle('vis', lastVis === 'customer');
    tiles.agent.classList.toggle('vis', lastVis === 'agent');
  }

  function drawWaves(t){
    var f = fitCanvas(cv), ctx = f.ctx, W = f.w, H = f.h;
    ctx.clearRect(0,0,W,H);
    var k = H/196, x0 = 12, x1 = W - 12, w = x1 - x0;
    var tA = t - SPAN/2;
    var X = function(s){ return x0 + (s - tA)/SPAN*w; };
    var lanes = [
      { sp:'customer', label:'Customer', col:C.cust, y: 74*k, ly: 40*k },
      { sp:'agent',    label:'Agent',    col:C.agent, y: 142*k, ly: 108*k }
    ];
    if(w <= 0) return;
    var hh = 23*k, bw = 2;
    // Group samples on the recording clock. Each bar keeps its height and
    // moves with the same fractional x offset as the markers and tool dots.
    var samples = Math.max(1, Math.round(3*SPAN*RATE/w));
    var first = Math.max(0, Math.floor(tA*RATE/samples)*samples);
    var end = Math.ceil((tA + SPAN)*RATE);
    // overlap band(s)
    inter.forEach(function(ev){
      var a = X(ev.start_ms/1000), b = X(ev.end_ms/1000);
      if(b < x0 || a > x1) return;
      var active = t >= ev.start_ms/1000 && t < ev.start_ms/1000 + 2.6;
      ctx.fillStyle = rgba(C.over, active ? 0.34 : 0.17);
      ctx.fillRect(a, lanes[0].y - hh - 4, Math.max(3, b - a), lanes[1].y - lanes[0].y + 2*hh + 8);
      ctx.font = '500 ' + Math.round(10.5) + 'px ' + MONO;
      var label = 'INTERRUPTION · ' + ev.overlap_ms + ' ms · agent yields';
      var tw = ctx.measureText(label).width, lx = clamp((a+b)/2 - tw/2, x0 + 8, x1 - tw), ly = Math.max(10, 13*k);
      ctx.globalAlpha = active ? 1 : (t >= ev.start_ms/1000 ? 0.75 : 0.5);
      ctx.fillStyle = C.over; ctx.fillRect(lx - 9, ly - 4, 5, 5);
      ctx.fillStyle = C.ink; ctx.textBaseline = 'middle'; ctx.fillText(label, lx, ly);
      ctx.globalAlpha = 1;
    });
    lanes.forEach(function(L){
      // label with swatch (text in ink, identity in the swatch)
      ctx.fillStyle = L.col; ctx.fillRect(x0, L.ly - 1.5, 10, 3);
      ctx.fillStyle = C.muted; ctx.font = '500 11px ' + SANS; ctx.textBaseline = 'middle'; ctx.fillText(L.label, x0 + 16, L.ly);
      // silence line
      ctx.fillStyle = rgba(L.col, 0.35); ctx.fillRect(x0, L.y - 0.5, w, 1);
      var arr = WF[L.sp];
      ctx.fillStyle = L.col;
      for(var i = first; i < end && i < arr.length; i += samples){
        var p = 0, stop = Math.min(i + samples, arr.length);
        for(var j = i; j < stop; j++) p = Math.max(p, arr[j]);
        if(p < 0.015) continue;
        var h = Math.max(1, p*hh), x = X((i + stop)/(2*RATE));
        var left = Math.max(x0, x - bw/2), right = Math.min(x1, x + bw/2);
        if(right <= left) continue;
        ctx.globalAlpha = 0.32 + 0.68*clamp((X(t) - x)/bw + 0.5, 0, 1);
        ctx.fillRect(left, L.y - h, right - left, h*2);
      }
      ctx.globalAlpha = 1;
    });
    // tool dots on the agent lane
    var dy = lanes[1].y + hh + 18*k;
    S.tools.forEach(function(tl){
      var x = X(tl.start_ms/1000); if(x < x0 - 4 || x > x1 + 4) return;
      ctx.beginPath(); ctx.arc(x, dy, 3.6, 0, Math.PI*2);
      if(t*1000 >= tl.start_ms){ ctx.fillStyle = C.tool; ctx.fill(); }
      else { ctx.strokeStyle = C.tool; ctx.lineWidth = 1.3; ctx.stroke(); }
    });
    ctx.fillStyle = C.dim; ctx.font = '400 10.5px ' + SANS; ctx.textBaseline = 'middle';
    var tl0 = 'Tool calls'; ctx.fillText(tl0, x0, dy - 14*k);
    // playhead
    var px0 = X(t);
    var phT = Math.max(24*k, 27);                       // keep the playhead head clear of the interruption label
    ctx.fillStyle = rgba(C.ink, 0.85); ctx.fillRect(Math.round(px0) - 0.5, phT, 1.5, dy - 6*k - phT);
    ctx.beginPath(); ctx.moveTo(px0 - 4, phT - 5); ctx.lineTo(px0 + 4, phT - 5); ctx.lineTo(px0, phT); ctx.closePath(); ctx.fill();
  }

  function render(){
    var t = callTime();
    var tv = mode === 'hold' ? frozenT : t;              // the video excerpt ends before the final account check
    var time = fmtRec(t);
    if(recT.textContent !== time) recT.textContent = time;
    renderTools(t, false);           // the still at 00:29.6 shows only what had happened by then
    renderCaps(tv);
    if(visible) drawWaves(t);
  }

  function enterHold(){
    if(mode === 'hold') return;
    mode = 'hold'; frozenT = L0 + Math.min(vC.duration || 26, vC.currentTime || 26); holdStart = performance.now();
    if(recMode) recMode.textContent = 'Review';
    vC.pause(); vA.pause();
  }
  function restart(){
    mode = 'play'; toolSig = ''; esDone = null; rvfcT = null;
    if(recMode) recMode.textContent = 'Replay';
    try{ vC.currentTime = 0; vA.currentTime = 0; }catch(e){}
    var p1 = vC.play(), p2 = vA.play();
    if(p1 && p1.catch) p1.catch(function(err){ if(err && err.name === 'NotAllowedError') goStatic(); });
    if(p2 && p2.catch) p2.catch(function(){});
  }
  function goStatic(){ staticMode = true; render(); }

  function sync(){
    if(mode !== 'play' || vC.paused || vA.paused || vA.seeking) return;
    var d = vA.currentTime - vC.currentTime;
    if(Math.abs(d) > 0.3){ vA.currentTime = vC.currentTime; vA.playbackRate = 1; }
    else if(Math.abs(d) > 0.06){ vA.playbackRate = d > 0 ? 0.94 : 1.06; }
    else if(vA.playbackRate !== 1){ vA.playbackRate = 1; }
  }

  function loop(){
    if(!staticMode){
      if(mode === 'play'){
        if(vC.ended || (vC.duration && vC.currentTime >= vC.duration - 0.04)) enterHold();
        sync();
      } else if(callTime() >= CHECK + HOLD){ restart(); }
      render();
    }
    requestAnimationFrame(loop);
  }

  if(RM){
    // reduced motion: no playback; a still at 00:29.6 (the poster frame) with the completed tool record
    vC.removeAttribute('autoplay'); vA.removeAttribute('autoplay'); vC.pause(); vA.pause();
    vC.preload = 'none'; vA.preload = 'none';
    goStatic();
    window.addEventListener('resize', render);
    return;
  }

  vC.addEventListener('ended', enterHold);
  vA.addEventListener('ended', function(){ if(mode === 'play' && !vC.ended) { /* agent ended first: wait for master */ } });
  if(vC.requestVideoFrameCallback){
    var onFrame = function(now, meta){ rvfcT = meta.mediaTime; vC.requestVideoFrameCallback(onFrame); };
    vC.requestVideoFrameCallback(onFrame);
  }
  onView($('#player'), function(v){ visible = v; }, 0);
  // autoplay can be refused (power saving); then show the still
  var tryPlay = function(){ var p = vC.play(); if(p && p.catch) p.catch(function(err){ if(err && err.name === 'NotAllowedError') goStatic(); }); var q = vA.play(); if(q && q.catch) q.catch(function(){}); };
  if(vC.readyState >= 2) tryPlay(); else vC.addEventListener('loadeddata', tryPlay, {once:true});
  setTimeout(function(){ if(vC.paused && mode === 'play' && vC.currentTime === 0) goStatic(); }, 4000);
  // leave the still as soon as playback actually runs (e.g. tab opened in background, or a late start)
  vC.addEventListener('playing', function(){ if(staticMode){ staticMode = false; mode = 'play'; toolSig = ''; esDone = null; } });
  document.addEventListener('visibilitychange', function(){ if(!document.hidden && staticMode && !RM){ tryPlay(); } });
  render();
  requestAnimationFrame(loop);

  initMesh(vC, vA);
}

/* ---------- optional: MediaPipe face contours over the hero tiles (desktop only, fails silently) ---------- */
function initMesh(vC, vA){
  if(RM || window.innerWidth < 900 || !window.WebAssembly) return;
  var start = function(){
    var V = '0.10.14', base = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + V;
    var MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
    var mod;
    import(base + '/vision_bundle.mjs').then(function(m){ mod = m; return Promise.all([m.FilesetResolver.forVisionTasks(base + '/wasm'), fetch(MODEL).then(function(r){ if(!r.ok) throw 0; return r.arrayBuffer(); })]); })
    .then(function(res){
      var fs = res[0], buf = new Uint8Array(res[1]);
      var make = function(delegate){ return mod.FaceLandmarker.createFromOptions(fs, {baseOptions:{modelAssetBuffer:buf, delegate:delegate}, runningMode:'VIDEO', numFaces:1}); };
      var both = function(d){ return Promise.all([make(d), make(d)]); };
      return both('GPU').catch(function(){ return both('CPU'); });
    })
    .then(function(lms){
      if(window.innerWidth < 900) return;
      var CONT = mod.FaceLandmarker.FACE_LANDMARKS_CONTOURS;
      var items = [
        {v:vC, lm:lms[0], cv:vC.parentNode.querySelector('.mesh'), col:'rgba(60,200,240,0.85)'},
        {v:vA, lm:lms[1], cv:vA.parentNode.querySelector('.mesh'), col:'rgba(46,254,169,0.85)'}
      ];
      var slow = 0, runs = 0, stopped = false;
      var draw = function(it, res){
        var r = it.cv.getBoundingClientRect(), d = Math.min(devicePixelRatio||1, 2);
        it.cv.width = Math.round(r.width*d); it.cv.height = Math.round(r.height*d);
        var ctx = it.cv.getContext('2d'); ctx.setTransform(d,0,0,d,0,0);
        ctx.clearRect(0,0,r.width,r.height);
        if(!res || !res.faceLandmarks || !res.faceLandmarks[0]) return;
        var p = res.faceLandmarks[0], W = r.width, H = r.height;
        ctx.strokeStyle = it.col; ctx.lineWidth = 1.25; ctx.beginPath();
        CONT.forEach(function(c){ var a = p[c.start], b = p[c.end]; if(!a || !b) return; ctx.moveTo(a.x*W, a.y*H); ctx.lineTo(b.x*W, b.y*H); });
        ctx.stroke();
      };
      var turn = 0, gap = 70;
      var step = function(){
        if(stopped) return;
        if(window.innerWidth < 900){ items.forEach(function(it){ it.cv.getContext('2d').clearRect(0,0,it.cv.width,it.cv.height); }); setTimeout(step, 500); return; }
        if(document.hidden){ setTimeout(step, 500); return; }
        var it = items[turn++ % 2], t0 = performance.now();
        if(it.v.readyState >= 2 && !it.v.paused){
          try{ draw(it, it.lm.detectForVideo(it.v, performance.now())); }catch(e){}
        }
        var dt = performance.now() - t0; runs++;
        if(runs > 12){                                   // ignore model warm-up
          if(dt > 90) slow++; else slow = Math.max(0, slow - 1);
          gap = slow > 8 ? 220 : slow > 3 ? 140 : 70;    // slow down on weak machines instead of stopping
          if(slow > 40){ stopped = true; items.forEach(function(it){ it.cv.getContext('2d').clearRect(0,0,it.cv.width,it.cv.height); }); return; }
        }
        setTimeout(step, Math.max(16, gap - dt));
      };
      step();
    })
    .catch(function(){ /* optional layer: skip silently */ });
  };
  if(document.readyState === 'complete') setTimeout(start, 1500); else window.addEventListener('load', function(){ setTimeout(start, 1500); });
}

/* ---------- 2. THE GAP ---------- */
function initGap(S){
  var sec = $('#gap'), cv = $('#gapCanvas'); if(!sec || !cv) return;
  var qa = $('#gqA'), qc = $('#gqC'), qt = $('#gqT'), viz = $('#gapViz');
  var T0 = 24.5, T1 = 33.5, OV0 = 29.1, OV1 = 29.5, QA = 26.95;
  var WF = S.waveform, RATE = WF.rate_hz;
  var mq = window.matchMedia('(min-width:1000px) and (min-height:760px)');
  var pinned = false, last = -1;
  function setPin(){ pinned = !RM && mq.matches; sec.classList.toggle('pin', pinned); }
  setPin();
  if(mq.addEventListener) mq.addEventListener('change', function(){ setPin(); draw(); });

  function progress(){
    if(!pinned) return 1;
    var r = sec.getBoundingClientRect(), span = r.height - innerHeight;
    return clamp((-r.top) / (span * 0.82), 0, 1);
  }
  function draw(){
    var p = progress(), tp = T0 + p*(T1 - T0), stat = !pinned;
    var f = fitCanvas(cv), ctx = f.ctx, W = f.w, H = f.h;
    ctx.clearRect(0,0,W,H);
    var x0 = 4, x1 = W - 4, w = x1 - x0, X = function(s){ return x0 + (s - T0)/(T1 - T0)*w; };
    var lanes = [{sp:'customer', label:'Customer', col:C.cust, y:H*0.34, ly:H*0.06}, {sp:'agent', label:'Agent', col:C.agent, y:H*0.78, ly:H*0.52}];
    var hh = H*0.16;
    var ovOn = stat || tp >= OV0;
    ctx.fillStyle = rgba(C.over, ovOn ? 0.3 : 0.12);
    ctx.fillRect(X(OV0), lanes[0].y - hh - 6, X(OV1) - X(OV0), lanes[1].y - lanes[0].y + 2*hh + 12);
    lanes.forEach(function(L){
      ctx.fillStyle = L.col; ctx.fillRect(x0, L.ly - 1.5, 12, 3);
      ctx.fillStyle = C.muted; ctx.font = '500 12px ' + SANS; ctx.textBaseline = 'middle'; ctx.fillText(L.label, x0 + 18, L.ly);
      ctx.fillStyle = rgba(L.col, 0.4); ctx.fillRect(x0, L.y - 0.5, w, 1);
      var arr = WF[L.sp], n = Math.round((T1 - T0)*RATE), bw = w/n;
      for(var i=0; i<n; i++){
        var s = T0 + i/RATE, v = arr[Math.floor(s*RATE)] || 0; if(v < 0.012) continue;
        var h = Math.max(1, v*hh);
        ctx.fillStyle = (stat || s <= tp) ? L.col : rgba(L.col, 0.28);
        ctx.fillRect(x0 + i*bw, L.y - h, Math.max(1, bw*0.62), h*2);
      }
    });
    if(!stat){
      var px = X(tp); ctx.fillStyle = rgba(C.ink, 0.9); ctx.fillRect(px - 0.75, 6, 1.5, H - 12);
      ctx.font = '400 11px ' + MONO; ctx.fillStyle = C.ink; ctx.textBaseline = 'top';
      var lab = tp.toFixed(1) + ' s', tw = ctx.measureText(lab).width; ctx.fillText(lab, clamp(px + 6, 0, W - tw), H - 14);
    }
    // overlay labels (desktop positions; on phones CSS lays them out below)
    var vr = viz.getBoundingClientRect(), cr = cv.getBoundingClientRect(), ox = cr.left - vr.left, oy = cr.top - vr.top;
    if(innerWidth > 760){
      qc.style.left = (ox + X(OV0)) + 'px'; qc.style.top = (oy + lanes[0].y - hh - 30) + 'px';
      qa.style.left = (ox + X(QA)) + 'px'; qa.style.top = (oy + lanes[1].y + hh + 12) + 'px';
      qt.style.left = (ox + X(OV1) + 14) + 'px'; qt.style.top = (oy + lanes[1].y - hh - 34) + 'px';
    } else { qc.style.left = qc.style.top = qa.style.left = qa.style.top = qt.style.left = qt.style.top = ''; }
    qa.style.opacity = (stat || tp >= QA) ? 1 : 0;
    qc.style.opacity = (stat || tp >= OV0) ? 1 : 0;
    qt.style.opacity = (stat || tp >= OV1) ? 1 : 0;
  }
  var ticking = false;
  function req(){ if(!ticking){ ticking = true; requestAnimationFrame(function(){ ticking = false; draw(); }); } }
  window.addEventListener('scroll', function(){ if(pinned) req(); }, {passive:true});
  window.addEventListener('resize', req);
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(req);
  draw();
}

/* ---------- 5. VIDEO CURVES (two panels, shared x axis) ---------- */
function initChart(S){
  var chart = $('#chart'); if(!chart) return;
  var cu = S.curves.customer, ag = S.curves.agent, F = S.curves_fields;
  var iT = F.indexOf('t_s'), iB = F.indexOf('browInnerUp'), iP = F.indexOf('head_pitch_deg');
  var X0 = 24, X1 = 36, OV0 = 29.1, OV1 = 29.5, ML = 44, MR = 64, NARROW = false;
  var panels = [
    { el: $('#chBrow'), y0: 0, y1: 1, ticks: [0, 0.5, 1], fmt: function(v){ return v.toFixed(1); },
      series: [ {name:'Customer', col:C.cust, data: cu.map(function(r){ return [r[iT], r[iB]]; })},
                {name:'Jordan', col:C.agent, data: ag.map(function(r){ return [r[iT], r[iB]]; })} ] },
    { el: $('#chPitch'), y0: -5, y1: 25, ticks: [0, 10, 20], fmt: function(v){ return v + '°'; },
      series: [ {name:'Jordan', col:C.agent, data: ag.map(function(r){ return [r[iT], r[iP]]; })} ] }
  ];
  var drawn = false, idx = -1, NS = 'http://www.w3.org/2000/svg';
  function el(n, a, txt){ var e = document.createElementNS(NS, n); for(var k in a) e.setAttribute(k, a[k]); if(txt != null) e.textContent = txt; return e; }

  function build(){
    NARROW = window.innerWidth <= 760; ML = NARROW ? 34 : 44; MR = NARROW ? 12 : 64;
    panels.forEach(function(P, pi){
      var svg = $('svg', P.el), r = svg.getBoundingClientRect(), W = r.width, H = r.height;
      while(svg.firstChild) svg.removeChild(svg.firstChild);
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      var pw = W - ML - MR, X = function(t){ return ML + (t - X0)/(X1 - X0)*pw; }, Y = function(v){ return H - 4 - (v - P.y0)/(P.y1 - P.y0)*(H - 12); };
      P.X = X; P.Y = Y; P.W = W;
      P.ticks.forEach(function(v){ svg.appendChild(el('line', {x1:ML, x2:ML+pw, y1:Y(v), y2:Y(v), 'class': v === 0 ? 'base' : 'grid'})); svg.appendChild(el('text', {x:ML-8, y:Y(v)+3.5, 'text-anchor':'end', 'class':'yt'}, P.fmt(v))); });
      svg.appendChild(el('rect', {x:X(OV0), y:Y(P.y1) - 4, width:X(OV1)-X(OV0), height:Y(P.y0) - Y(P.y1) + 4, 'class':'band'}));
      var ends = [];
      P.series.forEach(function(s){
        var d = s.data.map(function(q, i){ return (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1); }).join(' ');
        var path = el('path', {d:d, 'class':'ln', stroke:s.col}); svg.appendChild(path); s.path = path;
        var last = s.data[s.data.length-1]; ends.push({s:s, y:Y(last[1])});
      });
      // direct labels at line ends, nudged apart
      ends.sort(function(a,b){ return a.y - b.y; });
      for(var i=1; i<ends.length; i++){ if(ends[i].y - ends[i-1].y < 15) ends[i].y = ends[i-1].y + 15; }
      ends.forEach(function(e, k){
        if(NARROW){   // phones: labels sit inside the plot, right-aligned just above the line ends
          var ly = Math.max(12, e.y - 7 - (ends.length - 1 - k) * 15);
          var tx = el('text', {x:ML+pw-2, y:ly, 'text-anchor':'end', 'class':'lab'}, e.s.name); svg.appendChild(tx);
          var tw = tx.getComputedTextLength ? tx.getComputedTextLength() : 50;
          svg.appendChild(el('line', {x1:ML+pw-tw-18, x2:ML+pw-tw-8, y1:ly-4, y2:ly-4, stroke:e.s.col, 'stroke-width':3, 'stroke-linecap':'round'}));
        } else {
          svg.appendChild(el('line', {x1:ML+pw+6, x2:ML+pw+16, y1:e.y, y2:e.y, stroke:e.s.col, 'stroke-width':3, 'stroke-linecap':'round'}));
          svg.appendChild(el('text', {x:ML+pw+20, y:e.y+4, 'class':'lab'}, e.s.name));
        }
      });
      // annotation with a short leader; flips to the left side when it would run past the plot
      var ann = function(t, v, label, flipT){
        var ln = el('line', {x1:X(t)+4, x2:X(t)+18, y1:Y(v), y2:Y(v), 'class':'annl'}); svg.appendChild(ln);
        var tx = el('text', {x:X(t)+22, y:Y(v)+4, 'class':'ann'}, label); svg.appendChild(tx);
        var tw = tx.getComputedTextLength ? tx.getComputedTextLength() : 0;
        if(X(t) + 22 + tw > ML + pw){
          var xl = X(flipT);
          ln.setAttribute('x1', xl - 4); ln.setAttribute('x2', xl - 18);
          tx.setAttribute('x', xl - 22); tx.setAttribute('text-anchor', 'end');
        }
      };
      if(pw < 520){ /* narrow: notes are listed under the chart instead */ }
      else if(pi === 0){
        svg.appendChild(el('text', {x:X(OV0) - 6, y:Y(1) - 2, 'text-anchor':'end', 'class':'ann'}, 'she cuts in · 29.1 s'));
        ann(29.5, 0.92, 'brow raise 0.92', 29.1);
      } else {
        ann(33, 19.81, 'looks down at screen · +20°', 30.9);
      }
    });
    // shared x axis ticks
    var ax = $('#chAxis'); ax.innerHTML = '';
    for(var t = X0; t <= X1; t += 2){ var sp = document.createElement('span'); sp.style.left = ((t - X0)/(X1 - X0)*100) + '%'; sp.textContent = t + ' s'; ax.appendChild(sp); }
    if(RM || drawn){ panels.forEach(function(P){ P.series.forEach(function(s){ s.path.style.strokeDasharray = ''; s.path.style.strokeDashoffset = ''; }); }); }
    else {
      panels.forEach(function(P){ P.series.forEach(function(s){ var L = s.path.getTotalLength(); s.path.style.strokeDasharray = L; s.path.style.strokeDashoffset = L; s.path.style.transition = 'none'; }); });
    }
    chart.classList.toggle('narrow', (panels[0].W - ML - MR) < 520);
    if(idx >= 0) showAt(idx);
  }
  function drawIn(){
    if(drawn) return; drawn = true;
    panels.forEach(function(P, pi){ P.series.forEach(function(s, si){
      var L = s.path.getTotalLength();
      s.path.getBoundingClientRect();
      s.path.style.transition = 'stroke-dashoffset 1.8s cubic-bezier(.4,0,.2,1) ' + (0.15 + si*0.2 + pi*0.35) + 's';
      s.path.style.strokeDashoffset = 0;
      setTimeout(function(){ s.path.style.strokeDasharray = ''; s.path.style.transition = ''; }, 3200);
    }); });
  }
  build();
  var rt; window.addEventListener('resize', function(){ clearTimeout(rt); rt = setTimeout(build, 120); });
  if(!RM) onView(chart, function(v){ if(v) drawIn(); }, 0.35); else drawn = true;

  // hover / keyboard crosshair
  var hov = $('#chHover'), xl = $('.ch-x', hov), tip = $('#chTip'), live = $('#chLive');
  function showAt(i){
    idx = clamp(i, 0, cu.length - 1);
    var t = cu[idx][iT], P = panels[0];
    var cr = chart.getBoundingClientRect(), sr = $('svg', P.el).getBoundingClientRect();
    var x = sr.left - cr.left + P.X(t);
    xl.style.left = x + 'px';
    var vals = [cu[idx][iB], ag[idx][iB], ag[idx][iP]];
    // one-line readout in the band above the plots, so it never covers the curves or their notes
    tip.innerHTML = '<b>' + t.toFixed(1) + ' s</b><span><i class="sw sw-c"></i>Customer brow ' + vals[0].toFixed(2) + '</span><span><i class="sw sw-a"></i>Jordan brow ' + vals[1].toFixed(2) + '</span><span><i class="sw sw-a"></i>Jordan pitch ' + vals[2].toFixed(1) + '°</span>';
    if(!NARROW){ var tw = tip.offsetWidth; tip.style.left = clamp(x - tw/2, 8, cr.width - tw - 8) + 'px'; }
    chart.classList.add('hov');
    live.textContent = t.toFixed(1) + ' seconds: customer brow ' + vals[0].toFixed(2) + ', Jordan brow ' + vals[1].toFixed(2) + ', Jordan head pitch ' + vals[2].toFixed(1) + ' degrees.';
  }
  function fromX(clientX){
    var P = panels[0], sr = $('svg', P.el).getBoundingClientRect();
    var t = X0 + (clientX - sr.left - ML)/(sr.width - ML - MR)*(X1 - X0);
    var best = 0; cu.forEach(function(r, i){ if(Math.abs(r[iT] - t) < Math.abs(cu[best][iT] - t)) best = i; });
    return best;
  }
  chart.addEventListener('pointermove', function(e){ showAt(fromX(e.clientX)); });
  chart.addEventListener('pointerleave', function(){ if(document.activeElement !== chart) chart.classList.remove('hov'); });
  chart.addEventListener('focus', function(){ showAt(idx < 0 ? cu.findIndex(function(r){ return r[iT] >= 29.5; }) : idx); });
  chart.addEventListener('blur', function(){ chart.classList.remove('hov'); });
  chart.addEventListener('keydown', function(e){
    if(e.key === 'ArrowRight'){ e.preventDefault(); showAt(idx + 1); }
    else if(e.key === 'ArrowLeft'){ e.preventDefault(); showAt(idx - 1); }
    else if(e.key === 'Home'){ e.preventDefault(); showAt(0); }
    else if(e.key === 'End'){ e.preventDefault(); showAt(cu.length - 1); }
    else if(e.key === 'Escape'){ chart.classList.remove('hov'); }
  });

  // data table
  var btn = $('#chDataBtn'), box = $('#chData');
  var rows = cu.map(function(r, i){ return '<tr><td>' + r[iT].toFixed(1) + '</td><td>' + r[iB].toFixed(2) + '</td><td>' + ag[i][iB].toFixed(2) + '</td><td>' + ag[i][iP].toFixed(2) + '</td></tr>'; }).join('');
  box.innerHTML = '<table><caption class="sr-only">Measured curves, banking session, 24 to 36 seconds</caption><thead><tr><th scope="col">Time (s)</th><th scope="col">Customer browInnerUp</th><th scope="col">Jordan browInnerUp</th><th scope="col">Jordan head pitch (°)</th></tr></thead><tbody>' + rows + '</tbody></table>';
  btn.addEventListener('click', function(){ var o = box.hasAttribute('hidden'); if(o) box.removeAttribute('hidden'); else box.setAttribute('hidden',''); btn.setAttribute('aria-expanded', o ? 'true' : 'false'); btn.textContent = o ? 'Hide data' : 'View data'; });
}


/* Sample call player: hotel reservation, guest on channel 0, agent on channel 1 */
(function initVoiceDemo(){
  var root = document.getElementById('vdemo'); if(!root) return;
  var audio = $('audio', root), cv = $('canvas', root), seek = $('.vd-seek', root), btn = $('.vd-play', root);
  var who = $('.vd-who', root), txt = $('.vd-txt', root), time = $('.vd-time', root), chBtns = $$('.vd-ch button', root);
  var D = null, ctx = null, gains = null, mode = 'both', raf = null, cur = 0;
  function fmt(ms){ var s = Math.floor(ms/1000); return Math.floor(s/60) + ':' + String(s%60).padStart(2,'0'); }
  function size(){ var r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio||1); cv.width = Math.round(r.width*d); cv.height = Math.round(r.height*d); draw(); }
  function lane(g, pk, y, h, col, solo, playedX, W){
    var n = pk.length, bw = W/n;
    for(var i=0;i<n;i++){
      var x = i*bw, a = Math.max(0.02, pk[i])*h;
      g.fillStyle = col; g.globalAlpha = (x < playedX ? 1 : 0.55) * (solo ? 1 : 0.2);
      g.fillRect(x + bw*0.15, y - a, Math.max(1, bw*0.7), a*2);
    }
    g.globalAlpha = 1;
  }
  function draw(){
    if(!D) return;
    var g = cv.getContext('2d'), W = cv.width, H = cv.height, px = cur/D.dur*W;
    g.clearRect(0,0,W,H);
    D.marks.forEach(function(m){ g.fillStyle = 'rgba(242,201,76,.22)'; var x0 = m.at/D.dur*W, x1 = Math.max(x0+3, (m.to+300)/D.dur*W); g.fillRect(x0, 0, x1-x0, H); });
    lane(g, D.guest, H*0.28, H*0.2, '#3CC8F0', mode !== 'agent', px, W);
    lane(g, D.agent, H*0.72, H*0.2, '#2EFEA9', mode !== 'guest', px, W);
    g.fillStyle = '#E5FFF5'; g.fillRect(Math.round(px), 0, Math.max(1, Math.round(W/600)), H);
  }
  function caption(){
    if(!D) return;
    var line = null; D.lines.forEach(function(l){ if(cur >= l.a && cur <= l.b + 400) line = l; });
    var mark = null; D.marks.forEach(function(m){ if(cur >= m.at - 150 && cur <= m.at + 1500) mark = m; });
    if(mark){ who.className = 'vd-who mono'; who.style.color = 'var(--amber)'; who.textContent = mark.k; txt.textContent = mark.t; }
    else if(line){ who.style.color = ''; who.className = 'vd-who ' + (line.s === 'Guest' ? 'g' : 'a'); who.textContent = line.s; txt.textContent = line.t; }
    time.textContent = fmt(cur) + ' / ' + fmt(D.dur);
  }
  function tick(){ cur = (audio.currentTime||0)*1000; seek.value = cur; draw(); caption(); raf = audio.paused ? null : requestAnimationFrame(tick); }
  function wire(){
    if(ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
    try{
      ctx = new AC(); var src = ctx.createMediaElementSource(audio), sp = ctx.createChannelSplitter(2);
      src.connect(sp);
      gains = [0,1].map(function(i){ var v = ctx.createGain(); sp.connect(v, i); v.connect(ctx.destination); return v; });
      route();
    }catch(e){ ctx = null; }
  }
  function route(){
    if(!gains) return;
    var on = [mode !== 'agent', mode !== 'guest'];
    gains.forEach(function(v,i){ v.gain.setTargetAtTime(on[i] ? 0.9 : 0, ctx.currentTime, 0.01); });
  }
  btn.addEventListener('click', function(){
    wire(); if(ctx && ctx.state === 'suspended') ctx.resume();
    if(audio.paused){ audio.play(); } else { audio.pause(); }
  });
  audio.addEventListener('play', function(){ root.classList.add('playing'); btn.setAttribute('aria-label','Pause the sample call'); if(!raf) tick(); });
  audio.addEventListener('pause', function(){ root.classList.remove('playing'); btn.setAttribute('aria-label','Play the sample call'); });
  audio.addEventListener('ended', function(){ audio.currentTime = 0; cur = 0; seek.value = 0; draw(); caption(); });
  seek.addEventListener('input', function(){ cur = +seek.value; if(audio.readyState > 0 || !audio.paused) audio.currentTime = cur/1000; else { audio.preload = 'auto'; audio.addEventListener('loadedmetadata', function f(){ audio.currentTime = cur/1000; audio.removeEventListener('loadedmetadata', f); }); audio.load(); } draw(); caption(); });
  chBtns.forEach(function(b){ b.addEventListener('click', function(){ mode = b.dataset.ch; chBtns.forEach(function(o){ o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); }); wire(); route(); draw(); }); });
  fetch('/assets/duplex/data/hotel-call.json').then(function(r){ return r.json(); }).then(function(d){ D = d; size(); time.textContent = '0:00 / ' + fmt(D.dur); }).catch(function(){});
  window.addEventListener('resize', function(){ size(); });
})();

})();
