
(function(){
  const track=document.getElementById('opportunityTrack');
  if(track){
    const cards=Array.from(track.querySelectorAll('.opportunity-card'));
    const prev=document.querySelector('.opportunity-prev');
    const next=document.querySelector('.opportunity-next');
    const current=document.getElementById('opportunityCurrent');
    const progress=document.querySelector('.opportunity-progress span');
    let autoTimer=null, pauseAuto=false;
    const step=()=>{const card=cards[0];return card?card.getBoundingClientRect().width+parseFloat(getComputedStyle(card).marginRight||0)+parseFloat(getComputedStyle(card).marginLeft||0):250};
    const activeIndex=()=>{let best=0,dist=Infinity;const center=track.getBoundingClientRect().left+track.clientWidth/2;cards.forEach((card,i)=>{const r=card.getBoundingClientRect();const d=Math.abs((r.left+r.width/2)-center);if(d<dist){dist=d;best=i}});return best};
    const update=()=>{const i=activeIndex();cards.forEach((card,n)=>{card.classList.toggle('is-active',n===i)});if(current)current.textContent=String(i+1).padStart(2,'0');if(progress)progress.style.width=((i+1)/cards.length*100)+'%'};
    const move=(dir)=>{const i=activeIndex();let target=i+dir;if(target>=cards.length)target=0;if(target<0)target=cards.length-1;const card=cards[target];const left=card.offsetLeft-(track.clientWidth-card.offsetWidth)/2;track.scrollTo({left:Math.max(0,left),behavior:'smooth'});update()};
    if(prev)prev.addEventListener('click',()=>move(-1));if(next)next.addEventListener('click',()=>move(1));
    let scrollFrame=false;track.addEventListener('scroll',()=>{if(!scrollFrame){scrollFrame=true;requestAnimationFrame(()=>{update();scrollFrame=false})}},{passive:true});
    track.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();move(1)}if(e.key==='ArrowLeft'){e.preventDefault();move(-1)}});
    // Desktop mouse drag; native touch scrolling remains enabled.
    let dragging=false,dragStartX=0,dragScrollLeft=0,dragMoved=false;
    track.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')return;dragging=true;dragMoved=false;dragStartX=e.clientX;dragScrollLeft=track.scrollLeft;track.classList.add('is-dragging');stop();});
    window.addEventListener('pointermove',e=>{if(!dragging)return;const dx=e.clientX-dragStartX;if(Math.abs(dx)>4)dragMoved=true;track.scrollLeft=dragScrollLeft-dx;});
    const finishDrag=()=>{if(!dragging)return;dragging=false;track.classList.remove('is-dragging');setTimeout(resume,2200);};
    window.addEventListener('pointerup',finishDrag);window.addEventListener('pointercancel',finishDrag);
    track.addEventListener('click',e=>{if(dragMoved){e.preventDefault();e.stopPropagation();dragMoved=false;}},true);

    const stop=()=>{pauseAuto=true;if(autoTimer)clearInterval(autoTimer)};
    const resume=()=>{pauseAuto=false;startAuto()};
    function startAuto(){if(autoTimer)clearInterval(autoTimer);if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;autoTimer=setInterval(()=>{if(!pauseAuto && !document.hidden)move(1)},5600)}
    ['touchstart','pointerdown','mouseenter','focusin'].forEach(ev=>track.addEventListener(ev,stop,{passive:true}));
    ['touchend','pointerup','mouseleave','focusout'].forEach(ev=>track.addEventListener(ev,()=>setTimeout(resume,2200),{passive:true}));
    update();startAuto();
  }
  const list=document.getElementById('notificationList');
  const dot=document.querySelector('.notify-dot');
  function syncUnread(){
    if(!list||!dot)return;
    const unread=list.querySelectorAll('.notification-item:not(.read)').length;
    const hasEmpty=!!list.querySelector('.notification-empty');
    dot.classList.toggle('has-unread',unread>0&&!hasEmpty);
    const button=document.getElementById('notifyBtn');
    if(button)button.setAttribute('aria-label',unread>0&&!hasEmpty?'Notifications, '+unread+' unread':'Notifications');
  }
  if(list&&dot){
    syncUnread();
    new MutationObserver(syncUnread).observe(list,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    const mark=document.getElementById('markAllRead');if(mark)mark.addEventListener('click',()=>setTimeout(syncUnread,0));
    const clear=document.getElementById('deleteAllNotifications');if(clear)clear.addEventListener('click',()=>setTimeout(syncUnread,0));
  }
})();
