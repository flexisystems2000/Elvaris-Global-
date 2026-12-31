
(()=>{
 const modal=document.getElementById('logoutConfirm'),cancel=document.getElementById('cancelLogout'),confirm=document.getElementById('confirmLogout');
 if(!modal||!cancel||!confirm)return;
 let returnFocus=null;
 const close=()=>{modal.hidden=true;modal.setAttribute('aria-hidden','true');document.body.style.overflow='';if(returnFocus)returnFocus.focus();};
 const performLogout=async()=>{const label=confirm.textContent;confirm.disabled=true;confirm.textContent='Signing out…';try{const csrf=window.ELVARIS_PHP_SESSION?.csrf||'';if(!csrf)throw new Error('Secure PHP session is unavailable. Please refresh and try again.');const response=await fetch('/api/logout',{method:'POST',credentials:'same-origin',headers:{'X-EG-CSRF':csrf,'Accept':'application/json'}});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'Secure sign-out failed.');await window.supabaseClient?.auth?.signOut({scope:'local'});window.ELVARIS_PHP_SESSION=null;localStorage.removeItem('eg_demo_session_v1');if(typeof closeNavigationMenu==='function')closeNavigationMenu();close();if(typeof openAuth==='function')openAuth('signin');else{document.body.classList.remove('dashboard-state','home-state');document.body.classList.add('auth-state');if(typeof switchAuthTab==='function')switchAuthTab('signin');window.scrollTo({top:0,behavior:'smooth'});}if(typeof toast==='function')toast('You have signed out.');}catch(error){if(typeof toast==='function')toast('Could not sign out: '+(error?.message||'Please try again.'));else console.error('Sign-out failed:',error);}finally{confirm.disabled=false;confirm.textContent=label;}};
 document.addEventListener('click',event=>{
   const link=event.target&&event.target.closest?event.target.closest('a.nav-link[data-page="Logout"], [data-eg-logout]'):null;
   if(!link)return;
   event.preventDefault();event.stopImmediatePropagation();returnFocus=link;
   modal.hidden=false;modal.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';cancel.focus();
 },true);
 cancel.addEventListener('click',close);confirm.addEventListener('click',performLogout);
 modal.addEventListener('click',e=>{if(e.target===modal)close()});
 document.addEventListener('keydown',e=>{if(!modal.hidden&&e.key==='Escape'){e.preventDefault();close()}});
})();
