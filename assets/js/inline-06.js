
(()=>{
 const sb=window.supabaseClient;
 if(!sb)return;
 let currentUser=null,channel=null;
 const $=s=>document.querySelector(s),safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const toastMsg=m=>{if(typeof toast==='function')toast(m);else console.info(m)};
 async function session(){const {data,error}=await sb.auth.getSession();if(error)throw error;currentUser=data.session?.user||null;return currentUser}
 async function loadProfile(){if(!currentUser)return;const meta=currentUser.user_metadata||{};const localProfile=(()=>{try{return JSON.parse(localStorage.getItem('eg_profile_v1')||'{}')}catch(_){return {}}})();let code=meta.referral_code||localProfile.referralCode||'';if(!/^([A-Z]{2})\d{5}$/i.test(code)){const bytes=new Uint8Array(5);crypto.getRandomValues(bytes);code=String.fromCharCode(65+bytes[0]%26,65+bytes[1]%26)+String(10000+(((bytes[2]<<16)|(bytes[3]<<8)|bytes[4])%90000));}const up=await sb.from('eg_profiles').upsert({id:currentUser.id,full_name:meta.full_name||meta.username||currentUser.email,username:meta.username||null,country:meta.country||null,email:currentUser.email,referral_code:code.toUpperCase()},{onConflict:'id',ignoreDuplicates:true});if(up.error)throw up.error;const {data,error}=await sb.from('eg_profiles').select('balance,full_name,referral_code').eq('id',currentUser.id).single();if(error)throw error;if(data.referral_code)code=data.referral_code;else{const upd=await sb.from('eg_profiles').update({referral_code:code.toUpperCase()}).eq('id',currentUser.id);if(upd.error)console.warn('Referral code save:',upd.error.message)}const b=Number(data.balance||0),formatted=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(b);const [depReq,depLedger]=await Promise.all([sb.from('eg_requests').select('id').eq('user_id',currentUser.id).eq('request_type','deposit'),sb.from('eg_ledger').select('amount,reference_id,entry_type,direction,details').eq('user_id',currentUser.id)]);if(depReq.error||depLedger.error)console.warn('Deposit total unavailable:',depReq.error?.message||depLedger.error?.message);else{const depositIds=new Set((depReq.data||[]).map(x=>String(x.id)));const total=(depLedger.data||[]).filter(x=>depositIds.has(String(x.reference_id||''))).reduce((n,x)=>n+Math.abs(Number(x.amount||0)),0);const totalNode=$('#totalDepositValue');if(totalNode)totalNode.textContent=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(total)}window.ELVARIS_PROFIT_LEDGER=depLedger.error?[]:(depLedger.data||[]);updateInvestmentDashboardStats(window.ELVARIS_PROFIT_LEDGER);const node=$('.balance-stat [data-sensitive]');if(node){node.textContent=formatted;node.dataset.originalText=formatted;}const wd=$('#withdrawAvailable');if(wd)wd.textContent=formatted;const pb=$('#planAvailableBalance');if(pb)pb.textContent=formatted;const cp=(()=>{try{return JSON.parse(localStorage.getItem('eg_profile_v1')||'{}')}catch(_){return {}}})();cp.referralCode=code.toUpperCase();localStorage.setItem('eg_profile_v1',JSON.stringify(cp));const rc=$('#referralCode'),rl=$('#referralLink');if(rc)rc.textContent=code.toUpperCase();if(rl){const invite=new URL('https://elvarglobal.netlify.app/');invite.searchParams.set('ref',code.toUpperCase());rl.value=invite.href;}window.ELVARIS_BALANCE=b;}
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
  const html=visible.map(r=>{const kind=String(r.type||'').toLowerCase(),status=String(r.status||'pending').toLowerCase().replace(/\s+/g,'_'),label=status==='on_hold'?'On Hold':status.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());return `<tr><td><span class="transaction-ref">${safe(makeTransactionReference(kind,r.id))}</span></td><td><span class="transaction-date">${r.date?new Date(r.date).toLocaleDateString(undefined,{day:'2-digit',month:'short',year:'numeric'}):'—'}</span><small class="transaction-time">${r.date?new Date(r.date).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}):''}</small></td><td><span class="transaction-type">${safe(r.type)}</span></td><td class="transaction-amount">${Number(r.amount||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}</td><td>${safe(r.asset||'USD')}</td><td><span class="status-pill status-${safe(status)}">${safe(label)}</span></td></tr>`}).join('');
  const host=$('#transactionRows');if(host){host.innerHTML=html||'<tr class="transaction-empty"><td colspan="6"><div class="empty-history-icon"></div><b>No transactions yet</b><span>Your account activity will appear here.</span></td></tr>';const count=$('#transactionCount');if(count)count.textContent=String(visible.length)}
 }
 async function loadWallets(){const {data,error}=await sb.from('eg_wallets').select('asset,network,address,is_active');if(error){console.warn('Wallets:',error.message);return}/* Deposit addresses are intentionally fixed to the addresses approved for this website. Do not overwrite them from older Supabase rows. */const approvedDepositAddresses={bitcoin:'bc1q5t6aq7s6gssrhnt3a402ufz3vxvz2ppx7wn5hd',ethereum:'0xE1a0e0E9e617819688f2800aF98EF9b5987Dbab1',usdt:'TFBRMmuLwU49fJyRnpJyHHNG6W9NqwHEzW',litecoin:'ltc1q226l0hla3sdr2h3s8yqu4udmhev8532qrd9n7k',tron:'TFBRMmuLwU49fJyRnpJyHHNG6W9NqwHEzW'};Object.entries(approvedDepositAddresses).forEach(([asset,address])=>{if(depositAssets[asset])depositAssets[asset].address=address;});if(typeof renderDepositSelection==='function')renderDepositSelection();const chosen=document.querySelector('.deposit-asset.selected')?.dataset.asset||selectedDepositAsset;selectedDepositAsset=chosen;const current=depositAssets[chosen];if(current&&!current.address){const addr=$('#depositWalletAddress');if(addr)addr.textContent='Deposit address unavailable. Do not send funds. Contact support.';const submit=$('#depositSubmit');if(submit)submit.disabled=true;}else if($('#depositSubmit'))$('#depositSubmit').disabled=false;}  async function loadPlans(){
   const host=$('#plansGrid');
   if(host)host.innerHTML='<div class="plans-empty" role="status">Loading available plans…</div>';
   const {data,error}=await sb.from('eg_plans').select('*');
   if(error){
    window.ELVARIS_PLANS=[];
    if(host)host.innerHTML='<div class="plans-empty" role="status">Plans are temporarily unavailable. Please try again later.</div>';
    console.warn('Investment plans could not be loaded:',error.message);
    return;
   }
   const rows=Array.isArray(data)?data:[];
   window.ELVARIS_PLANS=rows;
   if(!host)return;
   if(!rows.length){
    host.innerHTML='<div class="plans-empty" role="status"><strong>No investment plans are currently available.</strong><p>Please check back later.</p></div>';
    return;
   }
   const money=v=>Number.isFinite(Number(v))?'$'+Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):null;
   const pick=(row,keys)=>{for(const key of keys){if(row[key]!==null&&row[key]!==undefined&&row[key]!=='')return row[key]}return null};
   const esc=safe;
   const visible=rows.filter(row=>row.is_active!==false&&String(row.status||'').toLowerCase()!=='inactive'&&String(row.status||'').toLowerCase()!=='disabled');
   if(!visible.length){
    host.innerHTML='<div class="plans-empty" role="status"><strong>No investment plans are currently available.</strong><p>Please check back later.</p></div>';
    return;
   }
   host.innerHTML=visible.map(row=>{
    const name=pick(row,['name','plan_name','title']);
    const min=pick(row,['min_amount','minimum_amount','min_investment','min_amount_usd']);
    const max=pick(row,['max_amount','maximum_amount','max_investment','max_amount_usd']);
    const duration=pick(row,['duration','duration_label','duration_hours']);
    const rate=pick(row,['roi_percent','roi','rate']);
    const details=[];
    if(min!==null)details.push('<div><span>Minimum</span><b>'+money(min)+'</b></div>');
    if(max!==null)details.push('<div><span>Maximum</span><b>'+money(max)+'</b></div>');
    if(duration!==null)details.push('<div><span>Duration</span><b>'+esc(duration)+'</b></div>');
    if(rate!==null)details.push('<div><span>Rate</span><b>'+esc(rate)+'%</b></div>');
    return '<article class="plan-card"><div class="plan-top"><span class="plan-index">AVAILABLE PLAN</span><span class="plan-index">DISPLAY ONLY</span></div><h2>'+esc(name||'Investment plan')+'</h2><div class="plan-details">'+details.join('')+'</div><p class="plan-caption">Purchases are currently unavailable.</p></article>';
   }).join('');
  }
 async function loadNotices(){const {data,error}=await sb.from('eg_notifications').select('*').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(50);if(error){console.warn('Notifications:',error.message);return}const host=$('#notificationList');if(!host)return;let hidden=[];try{hidden=JSON.parse(localStorage.getItem('eg_deleted_notifications_v1')||'[]')}catch(_){}const visible=(data||[]).filter(n=>!hidden.includes(String(n.id)));if(!visible.length){host.innerHTML='<div class="notification-empty"><span class="notification-empty-icon">✓</span><strong>No notification yet</strong><p>New account updates will appear here.</p></div>';document.querySelectorAll('#notifyBtn .eg-notify-badge').forEach(x=>x.remove());document.querySelectorAll('.notify-dot').forEach(x=>x.classList.remove('has-unread'));return}host.innerHTML=visible.map(n=>`<article class="notification-item ${n.read_at?'read':''}" data-id="${n.id}" data-notification-id="${n.id}" style="padding:12px;border-bottom:1px solid #ffffff18"><b>${safe(n.title)}</b><p>${safe(n.message)}</p><small>${new Date(n.created_at).toLocaleString()}</small>${n.action_url?`<a href="${safe(n.action_url)}">View request</a>`:''}</article>`).join('');host.querySelectorAll('.notification-item:not(.read)').forEach(el=>el.addEventListener('click',async()=>{await sb.from('eg_notifications').update({read_at:new Date().toISOString()}).eq('id',el.dataset.id);el.classList.add('read')}));}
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
