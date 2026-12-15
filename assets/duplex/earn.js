(function(){
var $ = function(s, r){ return (r||document).querySelector(s); };
var nav = $('#nav');
function onScrollNav(){ nav && nav.classList.toggle('scrolled', window.scrollY > 8); }
window.addEventListener('scroll', onScrollNav, {passive:true}); onScrollNav();
var tg = $('#navToggle'), links = $('#navLinks');
if(tg && links){
  tg.addEventListener('click', function(){ var o = links.classList.toggle('open'); tg.setAttribute('aria-expanded', o ? 'true' : 'false'); });
  links.querySelectorAll('a').forEach(function(a){ a.addEventListener('click', function(){ links.classList.remove('open'); tg.setAttribute('aria-expanded','false'); }); });
}
var f = $('#earnForm'); if(!f) return; var st = $('#cfStatus');
f.addEventListener('submit', function(e){
  e.preventDefault();
  st.className = 'cf-status'; st.textContent = 'Sending…';
  var data = {}; new FormData(f).forEach(function(v,k){ data[k] = (k in data) ? data[k] + ', ' + v : v; });
  fetch('https://api.web3forms.com/submit', {method:'POST', headers:{'Content-Type':'application/json','Accept':'application/json'}, body:JSON.stringify(data)})
    .then(function(r){ return r.json(); })
    .then(function(j){ if(j && j.success){ f.reset(); st.className = 'cf-status ok'; st.textContent = 'Thank you. Your application is in, and we will reach out when a session fits.'; } else { st.className = 'cf-status'; st.textContent = 'Something went wrong. Please try again, or email steve@metari.io.'; } })
    .catch(function(){ st.className = 'cf-status'; st.textContent = 'Network error. Please try again, or email steve@metari.io.'; });
});
})();
