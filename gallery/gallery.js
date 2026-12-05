(()=>{'use strict';
const section=document.querySelector('[data-gallery]');if(!section)return;
const panels=[...section.querySelectorAll('[data-gallery-panel]')],frames=panels.map(p=>p.querySelector('iframe')),buttons=[...section.querySelectorAll('[data-gallery-go]')],hint=section.querySelector('.gallery-scroll-label'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let current=0,target=0,raf=0,active=0,scrollDriven=false;const clamp=n=>Math.max(0,Math.min(1,n));const bounds=()=>({top:section.getBoundingClientRect().top+scrollY,distance:section.offsetHeight-innerHeight});
function pauseFrame(frame){try{frame.contentDocument.querySelectorAll('video').forEach(v=>v.pause());frame.contentDocument.querySelectorAll('dialog[open]').forEach(d=>d.close())}catch{}}
function draw(){const d=current;let first=clamp((d-.45)/.95),second=clamp((d-2.1)/.95);if(reduced.matches){first=first>=.5?1:0;second=second>=.5?1:0}
panels[0].style.transform=`translateY(${-first*100}%)`;panels[0].style.opacity=String(1-first*.35);
panels[1].style.transform=`translateY(${(1-first)*100-second*100}%)`;panels[1].style.opacity=String((.7+first*.3)*(1-second*.35));
panels[2].style.transform=`translateY(${(1-second)*100}%)`;panels[2].style.opacity=String(.7+second*.3);
const next=second>.5?2:first>.5?1:0;section.dataset.view=['scrapbook','book','moments'][next];section.style.setProperty('--gallery-p',String(clamp(d/6.8)));
panels.forEach((p,i)=>{const available=i===0?first<.02:i===1?first>.98&&second<.02:second>.98;p.inert=!available;p.style.pointerEvents=available?'auto':'none';p.setAttribute('aria-hidden',String(i!==next))});buttons.forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.galleryGo===next)));
if(active!==next){pauseFrame(frames[active]);active=next}
try{frames[2].contentWindow.galleryMoments?.setProgress(clamp((d-3.05)/3.5))}catch{}
hint.textContent=next===0?'向下滚动，展开影像书':next===1?'继续向下滚动，展开 Monment Collection':'滚动浏览收藏 · 向上滚动依次收起';
section.querySelector('[data-gallery-reset]').hidden=next!==0;
}
function animate(){current+=(target-current)*(reduced.matches?1:.2);if(Math.abs(current-target)<.0003)current=target;draw();if(current!==target)raf=requestAnimationFrame(animate);else raf=0}
function update(){const r=section.getBoundingClientRect();target=Math.max(0,Math.min(6.8,-r.top/innerHeight));if(!scrollDriven&&!raf)raf=requestAnimationFrame(animate);if(r.bottom<0||r.top>innerHeight)frames.forEach(pauseFrame)}
function seek(d,smooth=true){window.scrollTo({top:bounds().top+innerHeight*d,behavior:smooth&&!reduced.matches?'smooth':'instant'})}
function go(index){seek([0,1.65,3.1][Math.max(0,Math.min(2,index))])}
section.galleryController={go,step(direction){go(active+direction)},momentIndex(index){const count=frames[2].contentWindow.galleryMoments?.count||18;seek(3.05+clamp(index/(count-1))*3.5,false)}};
buttons.forEach(b=>b.onclick=()=>go(+b.dataset.galleryGo));section.querySelector('[data-gallery-reset]').onclick=()=>{try{frames[0].contentDocument.querySelector('#reset').click()}catch{}};
// Native document flow carries the collage into view immediately. ScrollTrigger
// adds a small, reversible settling motion without a visibility gate or spacer.
if(window.gsap&&window.ScrollTrigger){
  gsap.registerPlugin(ScrollTrigger);
  scrollDriven=true;
  const motion=gsap.matchMedia();
  motion.add({reduce:'(prefers-reduced-motion: reduce)',full:'(prefers-reduced-motion: no-preference)'},context=>{
    const reduce=context.conditions.reduce;
    if(!reduce){
      const entrance=gsap.timeline({scrollTrigger:{id:'work-gallery-handoff',trigger:section,start:'top bottom',end:'top top',scrub:.35,invalidateOnRefresh:true}});
      entrance.fromTo(frames[0],{y:()=>-Math.max(0,(innerHeight-Math.min(innerWidth/1366,(innerHeight-58)/768)*768)/2-24)},{y:0,ease:'none',duration:1},0);
      const toolbar=document.querySelector('#work .work-toolbar');
      if(toolbar)entrance.fromTo(toolbar,{y:0},{y:-28,ease:'none',duration:1},0);
    }
    const playhead={d:0};
    gsap.fromTo(playhead,{d:0},{d:6.8,ease:'none',onUpdate(){current=playhead.d;draw()},scrollTrigger:{id:'gallery-chapters',trigger:section,start:'top top',end:()=>'+='+(innerHeight*6.8),scrub:reduce?true:.35,invalidateOnRefresh:true}});
  });
  let refreshTimer;
  const refresh=()=>{clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>ScrollTrigger.refresh(),150)};
  const workStage=document.querySelector('#work [data-work-stage]');
  if(workStage)new ResizeObserver(refresh).observe(workStage);
  frames.forEach(frame=>frame.addEventListener('load',refresh));
  document.fonts?.ready.then(refresh);
  addEventListener('load',refresh,{once:true});
}
addEventListener('scroll',update,{passive:true});addEventListener('resize',update,{passive:true});frames.forEach(f=>f.addEventListener('load',update));addEventListener('load',()=>{update();if(location.hash==='#book')go(1);if(location.hash==='#moments')go(2)});update();draw();
})();
