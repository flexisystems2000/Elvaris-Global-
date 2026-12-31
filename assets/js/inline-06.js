
(()=>{
 const sb=window.supabaseClient;
 if(!sb)return;
 let currentUser=null,channel=null;
 const $=s=>document.querySelector(s),safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const toastMsg=m=>{if(typeof toast==='function')toast(m);else console.info(m)};
 async function renderOnServer(type,data){const response=await fetch('/server-render.php',{method:'POST',headers:{'Content-Type':'application/json','Accept':'text/html'},credentials:'same-origin',body:JSON.stringify({type,data})});if(!response.ok)throw new Error('Server renderer returned '+response.status);return response.text();}
 window.egRenderServerFragment=renderOnServer;
 async function session(){const {data,error}=await sb.auth.getSession();if(error)throw error;currentUser=data.session?.user||null;return currentUser}
 async function loadReferralMembers(){
  const countNode=$('#referralsCount'),listNode=$('#referralsList');
  if(!countNode&&!listNode)return;
  if(listNode)listNode.innerHTML='<div class="referrals-empty">Loading your referrals…</div>';
  const {data,error}=await sb.rpc('eg_get_my_referrals');
  if(error){
   if(listNode)listNode.innerHTML='<div class="referrals-empty">Could not load referrals: '+safe(error.message)+'</div>';
   console.warn('Referral list could not be loaded:',error.message);return;
  }
  const rows=Array.isArray(data)?data:[];
  if(countNode)countNode.textContent=String(rows.length);
  if(!listNode)return;
  if(!rows.length){listNode.innerHTML='<div class="referrals-empty">No one has joined using your referral code yet. Share your link to get started.</div>';return;}
  listNode.innerHTML=rows.map(r=>'<div class="referral-member"><div class="referral-member-avatar">'+safe(String(r.full_name||r.username||"M").trim().charAt(0).toUpperCase())+'</div><div class="referral-member-details"><strong>'+safe(r.full_name||r.username||"Member")+'</strong><span>@'+safe(r.username||"member")+'</span></div><time>'+safe(r.joined_at?new Date(r.joined_at).toLocaleDateString():"—")+'</time></div>').join('');
 }
 async function loadProfile(){if(!currentUser)return;const meta=currentUser.user_metadata||{};const localProfile=(()=>{try{return JSON.parse(localStorage.getItem('eg_profile_v1')||'{}')}catch(_){return {}}})();let code=meta.referral_code||localProfile.referralCode||'';if(!/^([A-Z]{2})\d{5}$/i.test(code)){const bytes=new Uint8Array(5);crypto.getRandomValues(bytes);code=String.fromCharCode(65+bytes[0]%26,65+bytes[1]%26)+String(10000+(((bytes[2]<<16)|(bytes[3]<<8)|bytes[4])%90000));}const up=await sb.from('eg_profiles').upsert({id:currentUser.id,full_name:meta.full_name||meta.username||currentUser.email,username:meta.username||null,country:meta.country||null,email:currentUser.email,referral_code:code.toUpperCase()},{onConflict:'id',ignoreDuplicates:true});if(up.error)throw up.error;const referredCode=String(meta.referred_by||(()=>{try{return sessionStorage.getItem('eg_incoming_ref')||''}catch(_){return ''}})()).trim().toUpperCase();if(referredCode){const {data:referralResult,error:referralError}=await sb.rpc('eg_register_referral',{p_referral_code:referredCode});if(referralError)console.warn('Referral attribution could not be saved:',referralError.message);else if(referralResult?.registered){const {data:mailData,error:mailError}=await sb.functions.invoke('referral-notification');if(mailError)console.warn('Referral email could not be sent:',mailError.message);else if(mailData?.error)console.warn('Referral email was not accepted:',mailData.error);}}const {data,error}=await sb.from('eg_profiles').select('balance,full_name,referral_code,avatar_url').eq('id',currentUser.id).single();if(error)throw error;if(data.avatar_url){const preview=document.querySelector('#settingsAvatarPreview');if(preview)preview.src=data.avatar_url;const avatar=document.querySelector('#avatar');if(avatar)avatar.innerHTML='<img alt="" src="'+data.avatar_url+'" style="width:40px;height:40px;border-radius:50%;object-fit:cover">';const saved=(()=>{try{return JSON.parse(localStorage.getItem('eg_profile_v1')||'{}')}catch(_){return {}}})();saved.avatarUrl=data.avatar_url;delete saved.avatar;localStorage.setItem('eg_profile_v1',JSON.stringify(saved));}if(data.referral_code)code=data.referral_code;else{const upd=await sb.from('eg_profiles').update({referral_code:code.toUpperCase()}).eq('id',currentUser.id);if(upd.error)console.warn('Referral code save:',upd.error.message)}await loadReferralMembers();const b=Number(data.balance||0),formatted=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(b);const [depReq,depLedger]=await Promise.all([sb.from('eg_requests').select('id').eq('user_id',currentUser.id).eq('request_type','deposit'),sb.from('eg_ledger').select('amount,reference_id,entry_type,direction,details').eq('user_id',currentUser.id)]);if(depReq.error||depLedger.error)console.warn('Deposit total unavailable:',depReq.error?.message||depLedger.error?.message);else{const depositIds=new Set((depReq.data||[]).map(x=>String(x.id)));const total=(depLedger.data||[]).filter(x=>depositIds.has(String(x.reference_id||''))).reduce((n,x)=>n+Math.abs(Number(x.amount||0)),0);const totalNode=$('#totalDepositValue');if(totalNode)totalNode.textContent=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(total)}window.ELVARIS_PROFIT_LEDGER=depLedger.error?[]:(depLedger.data||[]);updateInvestmentDashboardStats(window.ELVARIS_PROFIT_LEDGER);const node=$('.balance-stat [data-sensitive]');if(node){node.textContent=formatted;node.dataset.originalText=formatted;}const wd=$('#withdrawAvailable');if(wd)wd.textContent=formatted;const pb=$('#planAvailableBalance');if(pb)pb.textContent=formatted;const cp=(()=>{try{return JSON.parse(localStorage.getItem('eg_profile_v1')||'{}')}catch(_){return {}}})();cp.referralCode=code.toUpperCase();localStorage.setItem('eg_profile_v1',JSON.stringify(cp));const rc=$('#referralCode'),rl=$('#referralLink');if(rc)rc.textContent=code.toUpperCase();if(rl){const invite=new URL(EG_CANONICAL_ORIGIN+'/');invite.searchParams.set('ref',code.toUpperCase());rl.value=invite.href;}window.ELVARIS_BALANCE=b;}
 async function renderUserRequests(){
  if(!currentUser)return;
  const [rq,lr]=await Promise.all([
   sb.from('eg_requests').select('id,request_type,amount,asset,network,status,created_at,decision_note,details').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(100),
   sb.from('eg_ledger').select('id,entry_type,amount,currency,description,created_at,reference_id').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(150)
  ]);
  if(rq.error)throw rq.error;
  if(lr.error)console.warn('Ledger history unavailable; showing request history:',lr.error.message);
  const requests=rq.data||[],ledger=lr.error?[]:(lr.data||[]);window.ELVARIS_REQUESTS=requests;window.ELVARIS_LEDGER_ERROR=lr.error?.message||null;
  const ledgerRefs=new Set(ledger.map(l=>String(l.reference_id||'')));
  const rows=[];
  for(const r of requests){
   const linked=ledger.filter(l=>String(l.reference_id||'')===String(r.id));
   if(linked.length){
    linked.forEach(l=>{const t=String(l.entry_type||'ledger').toLowerCase();const isRefund=t.includes('refund');const isDebit=t.includes('debit')||t==='withdrawal';const status=isRefund?'refunded':(r.status||'posted');rows.push({id:l.id,type:isRefund?'withdrawal refund':(r.request_type||t),amount:Math.abs(Number(l.amount||0)),asset:l.currency||r.asset||'USD',network:l.description||r.network||'—',status,date:l.created_at||r.created_at})});
   }else rows.push({id:r.id,type:r.request_type,amount:r.amount,asset:r.asset||'USD',network:r.network||'—',status:r.status||'pending',date:r.created_at});
  }
  ledger.filter(l=>!l.reference_id||!requests.some(r=>String(r.id)===String(l.reference_id))).forEach(l=>rows.push({id:l.id,type:l.entry_type||'balance update',amount:Math.abs(Number(l.amount||0)),asset:l.currency||'USD',network:l.description||'Ledger entry',status:String(l.entry_type||'').toLowerCase().includes('refund')?'refunded':'posted',date:l.created_at}));
  rows.sort((a,b)=>new Date(b.date)-new Date(a.date));
  const typeFilter=$('#transactionTypeFilter')?.value||'all';
  const statusFilter=$('#transactionStatusFilter')?.value||'all';
  const search=($('#transactionSearch')?.value||'').trim().toLowerCase();
  const visible=rows.filter(r=>{
   const type=String(r.type||'').toLowerCase(),status=String(r.status||'').toLowerCase();
   return (typeFilter==='all'||type===String(typeFilter).toLowerCase()) &&
    (statusFilter==='all'||status===String(statusFilter).toLowerCase()) &&
    (!search||[r.id,r.type,r.asset,r.network,r.status].some(v=>String(v??'').toLowerCase().includes(search)));
  });
  const host=$('#transactionRows');if(host){const serverRows=visible.map(r=>({...r,reference:makeTransactionReference(String(r.type||'').toLowerCase(),r.id)}));host.innerHTML=await renderOnServer('transactions',serverRows);const count=$('#transactionCount');if(count)count.textContent=String(visible.length)}
 }
 async function loadWallets(){const {data,error}=await sb.from('eg_wallets').select('asset,network,address,is_active');if(error){console.warn('Wallets:',error.message);return}/* Deposit addresses are intentionally fixed to the addresses approved for this website. Do not overwrite them from older Supabase rows. */const approvedDepositAddresses={bitcoin:'bc1q5t6aq7s6gssrhnt3a402ufz3vxvz2ppx7wn5hd',ethereum:'0xE1a0e0E9e617819688f2800aF98EF9b5987Dbab1',usdt:'TFBRMmuLwU49fJyRnpJyHHNG6W9NqwHEzW',litecoin:'ltc1q226l0hla3sdr2h3s8yqu4udmhev8532qrd9n7k',tron:'TFBRMmuLwU49fJyRnpJyHHNG6W9NqwHEzW'};Object.entries(approvedDepositAddresses).forEach(([asset,address])=>{if(depositAssets[asset])depositAssets[asset].address=address;});if(typeof renderDepositSelection==='function')renderDepositSelection();const chosen=document.querySelector('.deposit-asset.selected')?.dataset.asset||selectedDepositAsset;selectedDepositAsset=chosen;const current=depositAssets[chosen];if(current&&!current.address){const addr=$('#depositWalletAddress');if(addr)addr.textContent='Deposit address unavailable. Do not send funds. Contact support.';const submit=$('#depositSubmit');if(submit)submit.disabled=true;}else if($('#depositSubmit'))$('#depositSubmit').disabled=false;}  async function loadPlans(){
   const host=$('#plansGrid');
   const {data,error}=await sb.from('eg_plans').select('*');
   if(error){window.ELVARIS_PLANS=[];if(host)host.innerHTML='<div class="plans-empty" role="status">Plans are temporarily unavailable. Please try again later.</div>';console.warn('Investment plans could not be loaded:',error.message);return;}
   const rows=Array.isArray(data)?data:[];window.ELVARIS_PLANS=rows;
   if(host)host.innerHTML=await renderOnServer('plans',rows);
  }

 // Investment plan selection and purchase. Plan terms are loaded from eg_plans;
 // the database RPC is authoritative for amount limits, balance and ledger posting.
 let selectedPurchasePlan=null;
 const planMoney=value=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(value||0));
 function closePlanPurchase(){
  const modal=$('#planPurchaseModal');if(!modal)return;
  modal.classList.remove('show');modal.setAttribute('aria-hidden','true');document.body.style.overflow='';
  selectedPurchasePlan=null;
 }
 function updatePlanPurchaseQuote(){
  if(!selectedPurchasePlan)return;
  const amount=Number($('#planPurchaseAmount')?.value||0),valid=Number.isFinite(amount)&&amount>=selectedPurchasePlan.min&&(selectedPurchasePlan.max===null||amount<=selectedPurchasePlan.max);
  const gain=valid?amount*selectedPurchasePlan.rate/100:0;
  $('#planPurchaseReturn').textContent=planMoney(gain);
  $('#planPurchaseTotal').textContent=planMoney(valid?amount+gain:amount);
  if(amount>0&&!valid)$('#planPurchaseFeedback').textContent='Enter an amount within this plan’s limits.';
  else $('#planPurchaseFeedback').textContent='Returns shown are illustrative. Actual outcomes are not guaranteed.';
 }
 function openPlanPurchase(button){
  if(!currentUser){toastMsg('Please sign in before choosing an investment plan.');return;}
  selectedPurchasePlan={name:button.dataset.planName,min:Number(button.dataset.planMin||0),max:button.dataset.planMax===''?null:Number(button.dataset.planMax),duration:button.dataset.planDuration,rate:Number(button.dataset.planRate||0)};
  $('#planPurchaseTitle').textContent=selectedPurchasePlan.name;
  $('#planPurchaseBalance').textContent=planMoney(window.ELVARIS_BALANCE||0);
  $('#planPurchaseMin').textContent=planMoney(selectedPurchasePlan.min);
  $('#planPurchaseMax').textContent=selectedPurchasePlan.max===null?'No maximum':planMoney(selectedPurchasePlan.max);
  $('#planPurchaseDuration').textContent=selectedPurchasePlan.duration;
  $('#planPurchaseRate').textContent=String(selectedPurchasePlan.rate)+'%';
  $('#planPurchaseAmount').value='';
  $('#planPurchaseReturn').textContent='$0.00';$('#planPurchaseTotal').textContent='$0.00';
  $('#planPurchaseFeedback').textContent='Returns shown are illustrative. Actual outcomes are not guaranteed.';
  const modal=$('#planPurchaseModal');modal.classList.add('show');modal.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';
  setTimeout(()=>$('#planPurchaseAmount')?.focus(),40);
 }
 document.addEventListener('click',event=>{
  const buy=event.target?.closest?.('[data-plan-buy]');
  if(buy){event.preventDefault();openPlanPurchase(buy);return;}
  if(event.target?.closest?.('[data-close-plan-purchase]')){event.preventDefault();closePlanPurchase();}
  if(event.target?.id==='planPurchaseModal')closePlanPurchase();
 });
 $('#planPurchaseAmount')?.addEventListener('input',updatePlanPurchaseQuote);
 $('#planPurchaseConfirm')?.addEventListener('click',async()=>{
  if(!selectedPurchasePlan||!currentUser)return;
  const amount=Number($('#planPurchaseAmount').value),p=selectedPurchasePlan,btn=$('#planPurchaseConfirm');
  if(!Number.isFinite(amount)||amount<p.min||(p.max!==null&&amount>p.max)){ $('#planPurchaseFeedback').textContent='Enter an amount within this plan’s limits.';return; }
  if(amount>Number(window.ELVARIS_BALANCE||0)){ $('#planPurchaseFeedback').textContent='The amount is higher than your available balance.';return; }
  btn.disabled=true;btn.textContent='Processing…';$('#planPurchaseFeedback').textContent='Submitting your investment securely…';
  try{
   const {data,error}=await sb.rpc('eg_purchase_investment',{p_plan_name:p.name,p_amount:amount,p_duration:p.duration});
   if(error)throw error;
   closePlanPurchase();
   toastMsg('Investment purchase completed. Your balance and ledger have been updated.');
   if(typeof showPage==='function')showPage('Active Investment');
   await refreshUserData();
  }catch(error){$('#planPurchaseFeedback').textContent=error?.message||'Investment purchase failed.';toastMsg('Investment purchase failed: '+(error?.message||'Please try again.'));}
  finally{btn.disabled=false;btn.textContent='Confirm investment';}
 });
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&$('#planPurchaseModal')?.classList.contains('show'))closePlanPurchase();});
 async function loadNotices(){
  const {data,error}=await sb.from('eg_notifications').select('*').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(50);
  if(error){console.warn('Notifications:',error.message);return;}
  const host=$('#notificationList');if(!host)return;
  let hidden=[];try{hidden=JSON.parse(localStorage.getItem('eg_deleted_notifications_v1')||'[]')}catch(_){}
  const visible=(data||[]).filter(n=>!hidden.includes(String(n.id)));
  host.innerHTML=await renderOnServer('notifications',visible);
  host.querySelectorAll('.notification-item:not(.read)').forEach(el=>el.addEventListener('click',async()=>{const {error:updateError}=await sb.from('eg_notifications').update({read_at:new Date().toISOString()}).eq('id',el.dataset.id);if(!updateError)el.classList.add('read');}));
  if(!visible.length){document.querySelectorAll('#notifyBtn .eg-notify-badge').forEach(x=>x.remove());document.querySelectorAll('.notify-dot').forEach(x=>x.classList.remove('has-unread'));}
 }
 async function insertRequest(type,amount,asset,network,extra={}){if(!currentUser)throw new Error('Please sign in again.');const {data,error}=await sb.rpc('eg_submit_request',{p_type:type,p_amount:amount,p_asset:asset,p_network:network,p_details:extra});if(error)throw error;return data;}
 // Capture existing demo-timer handlers so no local success is shown in place of a database write.
 $('#withdrawForm')?.addEventListener('submit',async e=>{e.preventDefault();e.stopImmediatePropagation();const amount=Number($('#withdrawAmount').value),wallet=$('#walletAddress').value.trim(),opt=$('.asset-option.selected');if(!Number.isFinite(amount)||amount<10||amount>30000||wallet.length<18){toastMsg('Check the withdrawal amount and wallet address.');return}const btn=$('#withdrawSubmit');btn.disabled=true;try{const result=await insertRequest('withdrawal',amount,opt?.dataset.symbol||'CRYPTO',opt?.dataset.network||opt?.dataset.name||'Unknown',{wallet_address:wallet,asset_label:opt?.dataset.name||'Crypto'});$('#pendingAmount').textContent='$'+amount.toFixed(2);$('#pendingAsset').textContent=(opt?.dataset.name||'Crypto')+' · '+(opt?.dataset.network||'');$('#pendingWallet').textContent=wallet;$('#withdrawModal').classList.add('show');toastMsg('Withdrawal request submitted for review.');await renderUserRequests();}catch(err){toastMsg('Request not submitted: '+err.message)}finally{btn.disabled=false}},true);
 $('#depositForm')?.addEventListener('submit',async e=>{e.preventDefault();e.stopImmediatePropagation();const amount=Number($('#depositAmount').value),chosen=document.querySelector('.deposit-asset.selected')?.dataset.asset||selectedDepositAsset,a=depositAssets[chosen];selectedDepositAsset=chosen;if(!Number.isFinite(amount)||amount<50){toastMsg('Minimum deposit amount is $50.');return}if(!a){toastMsg('Select a supported deposit asset.');return}if(!a.address){toastMsg('The selected deposit wallet address is unavailable. Please contact support.');return}const btn=$('#depositSubmit');btn.disabled=true;try{const cryptoAmount=a.price>0?Number((amount/a.price).toPrecision(12)):null;await insertRequest('deposit',amount,a.symbol,a.network,{deposit_address:a.address,asset_name:a.name,crypto_amount:cryptoAmount,crypto_symbol:a.symbol,usd_amount:amount,tx_hash:$('#depositTxHash')?.value.trim()||null});$('#depositPendingAmount').textContent='$'+amount.toFixed(2);$('#depositPendingAsset').textContent=a.name+' ('+a.symbol+')';$('#depositPendingQuote').textContent='Request submitted; transfer not yet verified';$('#depositModal').classList.add('show');toastMsg('Deposit request submitted. Funds are not credited until independently verified.');await renderUserRequests()}catch(err){toastMsg('Deposit request not submitted: '+err.message)}finally{btn.disabled=false}},true);
 $('#markAllRead')?.addEventListener('click',async e=>{e.preventDefault();e.stopImmediatePropagation();if(!currentUser)return;const {error}=await sb.from('eg_notifications').update({read_at:new Date().toISOString()}).eq('user_id',currentUser.id).is('read_at',null);if(error)toastMsg('Could not mark notifications read: '+error.message);else await loadNotices()},true);
 async function refresh(){try{await session();if(!currentUser){toastMsg('Please sign in to refresh your account.');return}const settlement=await sb.rpc('eg_settle_matured_investments');if(settlement.error)console.warn('Matured investment settlement needs database migration:',settlement.error.message);const jobs=await Promise.allSettled([loadProfile(),renderUserRequests(),loadWallets(),loadPlans(),loadNotices(),renderActiveFromDatabase()]);jobs.filter(x=>x.status==='rejected').forEach(x=>console.error('Account section refresh failed:',x.reason));if(channel)sb.removeChannel(channel);channel=sb.channel('eg-user-'+currentUser.id).on('postgres_changes',{event:'*',schema:'public',table:'eg_requests',filter:'user_id=eq.'+currentUser.id},async()=>{await Promise.allSettled([renderUserRequests(),loadProfile(),renderActiveFromDatabase()])}).on('postgres_changes',{event:'*',schema:'public',table:'eg_ledger',filter:'user_id=eq.'+currentUser.id},async()=>{await Promise.allSettled([renderUserRequests(),loadProfile(),renderActiveFromDatabase()])}).on('postgres_changes',{event:'*',schema:'public',table:'eg_profiles',filter:'id=eq.'+currentUser.id},loadProfile).on('postgres_changes',{event:'*',schema:'public',table:'eg_notifications',filter:'user_id=eq.'+currentUser.id},loadNotices).on('postgres_changes',{event:'*',schema:'public',table:'eg_plans'},loadPlans).on('postgres_changes',{event:'*',schema:'public',table:'eg_wallets'},loadWallets).subscribe();}catch(e){console.error(e);toastMsg('Account data could not be refreshed: '+e.message)}}
 const incomingReferral=new URLSearchParams(location.search).get('ref');if(incomingReferral&&$('#signupReferral')&&!$('#signupReferral').value)$('#signupReferral').value=incomingReferral.toUpperCase();
 sb.auth.onAuthStateChange((_event,s)=>{currentUser=s?.user||null;if(currentUser){setTimeout(refresh,0);}else{if(channel){sb.removeChannel(channel);channel=null;}document.body.classList.remove('dashboard-state');if(!document.body.classList.contains('home-state'))document.body.classList.add('auth-state');}});session().then(u=>{if(u)refresh()}).catch(console.error);

 async function refreshUserData(){
  if(!currentUser)await session();
  if(!currentUser)return;
  const settlement=await sb.rpc('eg_settle_matured_investments');
  if(settlement.error)console.warn('Matured investment settlement needs database migration:',settlement.error.message);
  const jobs=await Promise.allSettled([loadProfile(),renderUserRequests(),loadWallets(),loadPlans(),loadNotices(),renderActiveFromDatabase()]);
  jobs.filter(x=>x.status==='rejected').forEach(x=>console.error('Account section refresh failed:',x.reason));
 }
 async function renderActiveFromDatabase(){
  if(!currentUser)return;
  const host=$('#activeInvestmentList');if(!host)return;
  const {data,error}=await sb.from('eg_requests').select('id,amount,asset,status,created_at,details').eq('user_id',currentUser.id).eq('request_type','investment').in('status',['approved','active','pending','completed']).order('created_at',{ascending:false});
  if(error){host.innerHTML='<div class="active-empty"><h3>Investments could not be loaded</h3><p>'+safe(error.message)+'</p></div>';throw error;}
  const rows=data||[];
  activeInvestmentRecords=rows.map(r=>{
   const d=r.details||{};
   const durationText=String(d.duration||d.duration_label||'24 Hours');
   const match=durationText.match(/([0-9]+(?:\.[0-9]+)?)\s*(hour|hr|day|week|month)/i);
   let hours=24;
   if(match){const n=Number(match[1]),unit=match[2].toLowerCase();hours=n*(unit.startsWith('day')?24:unit.startsWith('week')?168:unit.startsWith('month')?720:1);}
   const roi=Number(d.roi_percent||0);
   const investmentState=String(d.investment_status||'').toLowerCase();
   return {id:r.id,plan_name:d.plan_name||d.plan||'Investment package',amount:Number(r.amount||0),created_at:r.created_at,started_at:d.started_at||r.created_at,duration_hours:hours,duration_label:durationText,status:(investmentState==='completed'||String(r.status||'').toLowerCase()==='completed'||(Date.now()>=Date.parse(d.started_at||r.created_at)+hours*3600000))?'completed':((investmentState==='active'||String(r.status||'').toLowerCase()==='approved')?'active':String(r.status||'active').toLowerCase()),projected_profit:Number(r.amount||0)*roi/100};
  });
  if(typeof renderActiveInvestments==='function')renderActiveInvestments();
  const {data:profitLedger,error:profitErr}=await sb.from('eg_ledger').select('amount,entry_type,direction').eq('user_id',currentUser.id).limit(500);
  if(profitErr)console.warn('Investment profit summary unavailable:',profitErr.message);
  updateInvestmentDashboardStats(profitLedger||[]);
 }
 window.refreshUserData=refreshUserData;

 window.ELVARIS_BACKEND={refresh,submitRequest:insertRequest};
 const referralInput=$('#referralLink');if(referralInput&&currentUser){loadProfile().catch(e=>console.warn('Referral link refresh:',e.message));}
})();
