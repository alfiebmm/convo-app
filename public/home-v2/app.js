/* Convo marketing v2: behaviour */
(function(){
  const d=document, $=(s,c=d)=>c.querySelector(s), $$=(s,c=d)=>[...c.querySelectorAll(s)];
  d.documentElement.classList.remove('no-js');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const qa=location.search.includes('static');
  if(qa) d.documentElement.classList.add('qa');

  // Nav
  const nav=$('#nav'), burger=$('[data-burger]'), menu=$('[data-menu]');
  const onScroll=()=>nav.classList.toggle('is-scrolled',scrollY>40); onScroll(); addEventListener('scroll',onScroll,{passive:true});
  burger.addEventListener('click',()=>{const o=menu.classList.toggle('is-open');burger.setAttribute('aria-expanded',o);d.body.style.overflow=o?'hidden':''});

  // Hero ready → highlighter sweep
  requestAnimationFrame(()=>setTimeout(()=>d.body.classList.add('is-ready'),150));

  // Reveal
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -10% 0px',threshold:.08});
  $$('.rv').forEach(el=>io.observe(el));
  setTimeout(()=>$$('.rv:not(.in)').forEach(el=>{if(el.getBoundingClientRect().top<innerHeight*1.2)el.classList.add('in')}),2500);
  if(qa) $$('.rv').forEach(el=>el.classList.add('in'));

  // Lazy videos: play only when visible
  $$('[data-lazy-video]').forEach(v=>new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){if(v.preload==='none'){v.preload='auto';v.load()}v.play().catch(()=>{})}else v.pause()}),{threshold:.05}).observe(v));

  // Pricing: monthly / annual toggle
  const bill=$('.bill'),tiers=$('.tiers');
  if(bill&&tiers){bill.addEventListener('click',e=>{const btn=e.target.closest('[data-bill]');if(!btn||btn.classList.contains('on'))return;
    const mode=btn.dataset.bill;$$('[data-bill]',bill).forEach(b=>{const on=b===btn;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
    tiers.classList.add('swap');setTimeout(()=>{$$('[data-annual]',tiers).forEach(el=>{el.textContent=el.dataset[mode]});tiers.classList.remove('swap')},180)})}
  // Live chat loop: three conversations play on the left, each one lands a queue item on the right, then reset
  const chat=$('[data-chatloop]');
  if(chat&&!qa&&!reduce){
    const convos=[
      {title:'After-hours visitor',msgs:['Our lights keep flickering and the switchboard still has the old ceramic fuses. Do you do upgrades? We\'re in Parramatta.','Yes. Licensed switchboard upgrades across Parramatta, and old ceramic fuses are a good reason to replace it. We can be there Thursday at 8am to quote on site. Want me to lock that in?','Thursday 8am works.'],lead:['switchboard upgrade · Parramatta','Booked for Thursday 8am. Conversation context attached.'],q:['create','Create','How much does a switchboard upgrade cost in 2026?','Drawn from 14 conversations asking about old fuse boxes, upgrade costs and how long the job takes.']},
      {title:'Sunday 9.40pm',msgs:['Power\'s gone out in half the house and the switchboard is buzzing. Do you do emergency call-outs tonight? What does it cost?','Yes. We have an electrician on call tonight. After-hours call-out is a flat fee that covers the first 30 minutes, then standard rates. If the board is buzzing, switch off the main and don\'t touch it. Can I send someone now?','Yes please. 14 Harris St, Harris Park.'],lead:['emergency call-out · Harris Park','Dispatched tonight. Conversation context attached.'],q:['update','Update','Emergency electrician call-out fees explained','Existing page ranks page 2. Nine chats this week asked about after-hours pricing. Convo suggests three additions to lift it.']},
      {title:'Weekday lunchtime',msgs:['The safety switch trips every time we run the dryer and the kettle together. Is that dangerous?','It\'s doing its job, but tripping that often can mean an overloaded circuit or a faulty appliance. Worth a check. We can do a safety switch test and circuit check, Friday morning is open.','Friday morning, thanks.'],lead:['safety switch check · Parramatta','Booked for Friday morning. Conversation context attached.'],q:['measure','Measure','Safety switch enquiries','Track clicks, chat starts and booked jobs from the safety switch page. Compare to last quarter.']}
    ];
    const title=$('[data-chat-title]',chat),bubbles=$('[data-bubbles]',chat),lead=$('[data-lead]',chat),queue=$('[data-queue]',chat);
    const esc=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;');
    const slots=convos.map(c=>{const li=d.createElement('li');li.innerHTML=`<em class="chip chip--${c.q[0]}">${c.q[1]}</em><div><b>${esc(c.q[2])}</b><p>${esc(c.q[3])}</p></div><div class="q-load"><em></em><div><i></i><i></i><i></i><small>Listening to this chat</small></div></div>`;return li});
    queue.replaceChildren(...slots);
    chat.classList.add('is-live');
    let visible=false,wake=null;
    new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible&&wake){wake();wake=null}},{threshold:.2}).observe(chat);
    const wait=ms=>new Promise(r=>setTimeout(r,ms)).then(()=>visible?null:new Promise(r=>{wake=r}));
    const bub=(cls,html)=>{const p=d.createElement('p');p.className='bub '+cls;p.innerHTML=html;bubbles.appendChild(p);requestAnimationFrame(()=>requestAnimationFrame(()=>p.classList.add('on')));return p};
    async function playConvo(c,i){
      bubbles.classList.remove('out');lead.classList.remove('out','on');bubbles.replaceChildren();title.textContent=c.title;
      bub('bub--v',esc(c.msgs[0]));await wait(500);
      slots[i].classList.add('loading');await wait(700);
      const typing=bub('bub--c is-typing','<i>c</i><span></span><span></span><span></span>');await wait(1500);
      typing.classList.remove('is-typing');typing.innerHTML='<i>c</i>'+esc(c.msgs[1]);await wait(1600);
      bub('bub--v',esc(c.msgs[2]));await wait(900);
      lead.innerHTML=`<b>Lead captured</b><span>${esc(c.lead[0])}</span><small>${esc(c.lead[1])}</small>`;lead.classList.add('on');await wait(1100);
      slots[i].classList.remove('loading');slots[i].classList.add('on');await wait(2000);
    }
    (async()=>{
      if(!visible) await new Promise(r=>{wake=r});
      for(;;){
        for(let i=0;i<convos.length;i++){
          await playConvo(convos[i],i);
          if(i<convos.length-1){bubbles.classList.add('out');lead.classList.add('out');await wait(450)}
        }
        await wait(3500);
        bubbles.classList.add('out');lead.classList.add('out');queue.classList.add('out');await wait(500);
        slots.forEach(s=>s.classList.remove('on','loading'));queue.classList.remove('out');await wait(400);
      }
    })();
  }

  const dash=$('[data-dash]');
  if(dash){new IntersectionObserver((es,o)=>{if(!es[0].isIntersecting)return;o.disconnect();
    $$('[data-count]',dash).forEach(el=>{const end=+el.dataset.count,sep=el.dataset.sep;const t0=performance.now(),D=1400;
      const fmt=v=>sep?Math.round(v).toLocaleString('en-AU'):Math.round(v);
      if(qa||reduce){el.textContent=fmt(end);return}
      (function f(t){const p=Math.min(1,(t-t0)/D),e=1-Math.pow(1-p,3);el.textContent=fmt(end*e);if(p<1)requestAnimationFrame(f)})(t0)})},{threshold:.3}).observe(dash)}

  // Hero: on scroll the cover lifts, wordmark scales up and the video fills the viewport
  function initGsap(){
    if(reduce||qa||!window.gsap||!window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    const cover=$('[data-hero-cover]'), copy=$('[data-hero-copy]'), shadeD=$('.hero__shade--d'), shadeM=$('.hero__shade--m');
    const shade=getComputedStyle(shadeM).display==='none'?shadeD:shadeM;
    const text=shade.querySelectorAll('.knock-text');
    const vb=shade.viewBox.baseVal;
    // zoom from the n's left stem so the end state is solid video, not a counter
    gsap.set(text,{svgOrigin:(vb.width*0.37)+' '+(vb.height*0.95)});
    gsap.timeline({scrollTrigger:{trigger:'.hero',start:'top top',end:'+=70%',scrub:.5}})
      .to(copy,{y:-40,opacity:0,ease:'none',duration:.5},0)
      .to(cover,{opacity:0,ease:'power1.in',duration:.6},.1)
      .to(text,{scale:9,ease:'power2.in',duration:1},0);
  }
  if(window.gsap) initGsap(); else addEventListener('load',initGsap);

  // QA hooks
  const sc=new URLSearchParams(location.search).get('scroll'); if(sc) addEventListener('load',()=>setTimeout(()=>scrollTo(0,+sc),300));
  if(qa) setTimeout(()=>{d.documentElement.dataset.qa=JSON.stringify({sw:d.documentElement.scrollWidth,iw:innerWidth,sh:d.documentElement.scrollHeight,vid:$('[data-hero-video]').readyState})},1500);
})();
