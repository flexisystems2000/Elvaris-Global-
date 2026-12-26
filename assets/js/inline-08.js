
(()=>{
 const KEY='eg_deleted_notifications_v1';
 const readDeleted=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch(_){return []}};
 const saveDeleted=a=>{try{localStorage.setItem(KEY,JSON.stringify(a))}catch(_){}};
 const list=document.getElementById('notificationList');
 const badgeTargets=()=>[document.getElementById('notifyBtn')].filter(Boolean);
 function updateBadge(){const items=list?[...list.querySelectorAll('.notification-item')].filter(x=>!x.classList.contains('read')):[];const count=items.length;badgeTargets().forEach(btn=>{btn.style.position='relative';let b=btn.querySelector('.eg-notify-badge');if(count){if(!b){b=document.createElement('span');b.className='eg-notify-badge';btn.appendChild(b)}b.textContent=count>99?'99+':String(count);b.setAttribute('aria-label',count+' unread notifications')}else if(b)b.remove()});}
 function applyDeleted(){if(!list)return;const deleted=new Set(readDeleted());list.querySelectorAll('.notification-item').forEach(item=>{const id=item.dataset.notificationId||item.dataset.id||item.textContent.trim();if(deleted.has(id))item.remove()});if(!list.querySelector('.notification-item')&&!list.querySelector('.notification-empty'))list.innerHTML='<div class="notification-empty"><span class="notification-empty-icon">✓</span><strong>No notification yet</strong><p>New account updates will appear here.</p></div>';updateBadge()}
 if(list){new MutationObserver(()=>{applyDeleted();updateBadge()}).observe(list,{childList:true,subtree:true});applyDeleted()}
 const del=document.getElementById('deleteAllNotifications');if(del)del.addEventListener('click',()=>{if(!list)return;const deleted=readDeleted();list.querySelectorAll('.notification-item').forEach(item=>{const id=item.dataset.notificationId||item.dataset.id||item.textContent.trim();if(id&&!deleted.includes(id))deleted.push(id)});saveDeleted(deleted);list.querySelectorAll('.notification-item').forEach(item=>item.remove());updateBadge();});
 const mark=document.getElementById('markAllRead');if(mark)mark.addEventListener('click',()=>{setTimeout(updateBadge,0)});
 // The notification link is already present in the sidebar markup; do not append a second copy.
 const referral=document.getElementById('referralLink');if(referral){const wrap=referral.closest('.ref-link-wrap');if(wrap){wrap.style.display='block';wrap.style.visibility='visible';wrap.style.width='100%'}const line=referral.closest('.ref-link-line');if(line){line.style.display='flex';line.style.width='100%';line.style.maxWidth='100%'} }
})();
