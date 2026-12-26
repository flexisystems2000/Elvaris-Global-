
(function(){
  const nav=document.getElementById('egNotificationsNav');
  const overlay=document.getElementById('notificationOverlay');
  const dot=document.querySelector('.notify-dot');
  const navBadge=document.getElementById('egNavUnread');
  function unreadCount(){
    const list=document.getElementById('notificationList');
    if(!list)return 0;
    return list.querySelectorAll('.notification-item:not(.read), [data-read="false"]').length;
  }
  function updateNavBadge(){
    const n=unreadCount();
    if(navBadge){navBadge.textContent=n>99?'99+':String(n);navBadge.hidden=n<1;}
    if(dot){dot.classList.toggle('has-unread',n>0);dot.setAttribute('aria-label',n+' unread notifications');}
  }
  function openNotifications(){
    if(!overlay)return;
    overlay.hidden=false;overlay.removeAttribute('hidden');overlay.classList.add('show');overlay.setAttribute('aria-hidden','false');
    document.body.style.overflow='hidden';
    updateNavBadge();
  }
  function closeNotifications(){
    if(!overlay)return;
    overlay.classList.remove('show');overlay.setAttribute('aria-hidden','true');overlay.hidden=true;
    document.body.style.overflow='';
  }
  if(nav){nav.addEventListener('click',function(e){e.preventDefault();e.stopImmediatePropagation();openNotifications();document.body.classList.add('notifications-open');},true);}
  const cancel=document.getElementById('notificationCancel');
  const cancelBottom=document.getElementById('notificationCancelBottom');
  if(cancel)cancel.addEventListener('click',closeNotifications);
  if(cancelBottom)cancelBottom.addEventListener('click',closeNotifications);
  if(overlay)overlay.addEventListener('click',function(e){if(e.target===overlay)closeNotifications();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')closeNotifications();});
  if(overlay&&window.MutationObserver){new MutationObserver(updateNavBadge).observe(overlay,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-read']});}
  const originalOpen=document.getElementById('notifyBtn');
  if(originalOpen)originalOpen.addEventListener('click',function(){setTimeout(updateNavBadge,80);});
  updateNavBadge();
})();
