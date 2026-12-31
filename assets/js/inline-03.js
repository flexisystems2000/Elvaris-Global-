
const $=s=>document.querySelector(s);
// Canonical public website origin. Never derive account email/referral redirects from a legacy hosting preview.
const EG_CANONICAL_ORIGIN='https://elvarisglobals.com';
// Country options must exist before any settings-page initialisation can run.
const EG_COUNTRIES=[['Nigeria','NGN'],['South Africa','ZAR'],['United States','USD'],['United Kingdom','GBP'],['Canada','CAD'],['Australia','AUD'],['New Zealand','NZD'],['Ghana','GHS'],['Kenya','KES'],['Uganda','UGX'],['Tanzania','TZS'],['Rwanda','RWF'],['Egypt','EGP'],['Morocco','MAD'],['Algeria','DZD'],['Tunisia','TND'],['Botswana','BWP'],['Namibia','NAD'],['Zambia','ZMW'],['Zimbabwe','ZWL'],['Lesotho','LSL'],['Eswatini','SZL'],['Malawi','MWK'],['Mozambique','MZN'],['Angola','AOA'],['Ethiopia','ETB'],['Japan','JPY'],['China','CNY'],['India','INR'],['Pakistan','PKR'],['Bangladesh','BDT'],['Sri Lanka','LKR'],['Singapore','SGD'],['Malaysia','MYR'],['Indonesia','IDR'],['Thailand','THB'],['Philippines','PHP'],['Vietnam','VND'],['South Korea','KRW'],['United Arab Emirates','AED'],['Saudi Arabia','SAR'],['Qatar','QAR'],['Kuwait','KWD'],['Turkey','TRY'],['Switzerland','CHF'],['Euro Area','EUR'],['Sweden','SEK'],['Norway','NOK'],['Denmark','DKK'],['Brazil','BRL'],['Mexico','MXN'],['Argentina','ARS'],['Chile','CLP'],['Colombia','COP'],['Israel','ILS'],['Ukraine','UAH']];
// Supabase connection: persist real auth sessions and retry brief network interruptions.
const supabaseRetryFetch=async(input,init)=>{
  let lastError;
  for(let attempt=0;attempt<3;attempt++){
    try{return await window.fetch(input,init)}
    catch(error){lastError=error;if(attempt===2)break;await new Promise(resolve=>setTimeout(resolve,700*(attempt+1)))}
  }
  throw lastError;
};
const supabaseClient=window.supabase?.createClient(
  'https://zhgelepbrplozpxsiavj.supabase.co',
  'sb_publishable_Kc2UaXzBTt0EPly6WrU1yQ_1tYAk-p3',
  {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'pkce'},global:{fetch:supabaseRetryFetch}}
);
window.supabaseClient=supabaseClient;
let egBridgePromise=null;
window.egBridgeSession=async function egBridgeSession(session,force=false){
  if(!session?.access_token||!session?.refresh_token)throw new Error('Authentication session is incomplete.');
  if(!force&&window.ELVARIS_PHP_SESSION?.authenticated&&window.ELVARIS_PHP_SESSION?.user?.id===session.user?.id&&window.__EG_BRIDGED_ACCESS_TOKEN===session.access_token)return window.ELVARIS_PHP_SESSION;
  if(egBridgePromise)return egBridgePromise;
  egBridgePromise=(async()=>{
    const response=await fetch('/api/bridge',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({access_token:session.access_token,refresh_token:session.refresh_token,expires_in:session.expires_in||3600})});
    const payload=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(payload.error||'Could not establish the secure PHP session.');
    window.ELVARIS_PHP_SESSION=payload;
    window.__EG_BRIDGED_ACCESS_TOKEN=session.access_token;
    return payload;
  })();
  try{return await egBridgePromise;}finally{egBridgePromise=null;}
}

function explainSupabaseConnectionError(error){
  const message=String(error?.message||error||'');
  if(error instanceof TypeError||/failed to fetch|networkerror|load failed/i.test(message)){
    return 'Could not reach your Supabase project after 3 attempts. Check that the project is Active/Healthy and that the Project URL and publishable key in Supabase > Connect match this website. Also test on another network. This is a connection/DNS/CORS issue, not an incorrect password.';
  }
  return message||'The request failed. Please try again.';
}
const layout=$('#layout'),menuBtn=$('#menuBtn'),overlay=$('#overlay');
const balanceEye=$('#balanceEye');
if(balanceEye){
  const balanceValue=document.querySelector('.balance-stat [data-sensitive]');
  const eyeIcon=$('#balanceEyeIcon');
  const eyeOpen='<path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.7"/>';
  const eyeClosed='<path d="m3 3 18 18"/><path d="M10.6 6.2A10.8 10.8 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3 3.5M6.2 6.3C3.8 7.8 2.5 12 2.5 12s3.4 6 9.5 6c1.2 0 2.3-.2 3.3-.6"/>';
  balanceEye.addEventListener('click',()=>{
    const hidden=balanceEye.getAttribute('aria-pressed')!=='true';
    balanceEye.setAttribute('aria-pressed',String(hidden));
    balanceEye.setAttribute('aria-label',hidden?'Show balance':'Hide balance');
    if(balanceValue){
      if(hidden){
        balanceValue.dataset.originalText=balanceValue.textContent;
        balanceValue.textContent='••••••••';
      }else{
        balanceValue.textContent=balanceValue.dataset.originalText||'$0.00';
      }
    }
    eyeIcon.innerHTML=hidden?eyeClosed:eyeOpen;
  });
}

function toggleMenu(){layout.classList.toggle('sidebar-on');menuBtn.classList.toggle('menu-open');overlay.classList.toggle('show',layout.classList.contains('sidebar-on'))}
menuBtn.addEventListener('click',toggleMenu);overlay.addEventListener('click',()=>{layout.classList.remove('sidebar-on');menuBtn.classList.remove('menu-open');overlay.classList.remove('show')});
function toggleDrop(id){const el=$(id);document.querySelectorAll('.dropdown').forEach(d=>{if(d!==el)d.classList.remove('show')});el.classList.toggle('show')}
const notifyButton=$('#notifyBtn');if(notifyButton)notifyButton.addEventListener('click',openNotifications);
document.addEventListener('click',e=>{if(!e.target.closest('.notify-wrap')&&!e.target.closest('.profile-wrap'))document.querySelectorAll('.dropdown').forEach(d=>d.classList.remove('show'))});

function openNotifications(){const overlay=$('#notificationOverlay');if(!overlay)return;overlay.hidden=false;overlay.hidden=false;overlay.removeAttribute('hidden');overlay.classList.add('show');overlay.setAttribute('aria-hidden','false');document.body.classList.add('notifications-open')}
function closeNotifications(){const overlay=$('#notificationOverlay');if(!overlay)return;overlay.classList.remove('show');overlay.setAttribute('aria-hidden','true');overlay.hidden=true;overlay.hidden=true;document.body.classList.remove('notifications-open')}
const notificationCancel=$('#notificationCancel'),notificationCancelBottom=$('#notificationCancelBottom'),notificationOverlay=$('#notificationOverlay');if(notificationCancel)notificationCancel.addEventListener('click',closeNotifications);if(notificationCancelBottom)notificationCancelBottom.addEventListener('click',closeNotifications);if(notificationOverlay)notificationOverlay.addEventListener('click',e=>{if(e.target.id==='notificationOverlay')closeNotifications()});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeNotifications()});
// Notification data and actions are handled by assets/js/notifications.js.
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2200)}
$('#refreshBtn').addEventListener('click',async()=>{const b=$('#refreshBtn');b.disabled=true;b.classList.remove('spin');void b.offsetWidth;b.classList.add('spin');try{if(!window.ELVARIS_BACKEND?.refresh)throw new Error('Account connection is still loading. Try again.');await window.ELVARIS_BACKEND.refresh();toast('Account data refreshed.')}catch(e){toast('Refresh failed: '+(e?.message||'Please try again.'))}finally{b.disabled=false;setTimeout(()=>b.classList.remove('spin'),650)}});
const copyReferralButton=$('#copyReferralLink');if(copyReferralButton)copyReferralButton.addEventListener('click',async()=>{const field=$('#referralLink'),value=field?.value?.trim();if(!value){toast('Your referral link is still loading. Refresh your account and try again.');return}try{await navigator.clipboard.writeText(value);toast('Referral link copied.')}catch(_){field.focus();field.select();try{document.execCommand('copy');toast('Referral link copied.')}catch(e){toast('Select and copy your referral link manually.')}}});
if(egProfile().username){syncWelcomeName();const av=$('#avatar');if(av&&egProfile().avatar)av.innerHTML='<img alt="" src="'+egProfile().avatar+'" style="width:40px;height:40px;border-radius:50%;object-fit:cover">';else if(av)av.textContent=egProfile().username.slice(0,1).toUpperCase()}
$('#todayDate').textContent=new Intl.DateTimeFormat(undefined,{weekday:'short',day:'numeric',month:'long',year:'numeric'}).format(new Date());
document.querySelectorAll('.periods button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.periods button').forEach(x=>x.classList.remove('active'));b.classList.add('active')}));
$('#footerYear').textContent=new Date().getFullYear();syncWelcomeName();
const withdrawPage=$('#withdrawPage'),depositPage=$('#depositPage'),transactionsPage=$('#transactionsPage'),activeInvestmentsPage=$('#activeInvestmentsPage');
function showPage(page){
  const normalized=String(page||'').trim().toLowerCase();
  const target=normalized==='investment plans'?'plans':
               normalized==='active investment'?'active':
               normalized==='withdraw'?'withdraw':
               normalized==='deposit'?'deposit':
               normalized==='dashboard'?'dashboard':
               normalized==='transaction history'?'transactions':
               normalized==='referral'?'referral':
               normalized==='settings'?'settings':'other';
  document.querySelectorAll('#dashboard > section').forEach(section=>{
    section.hidden = target==='plans' ? section!==document.querySelector('#plansPage') :
                     target==='active' ? section!==activeInvestmentsPage :
                     target==='withdraw' ? section!==withdrawPage :
                     target==='deposit' ? section!==depositPage :
                     target==='transactions' ? section!==transactionsPage :
                     target==='referral' ? section!==document.querySelector('#referralPage') :
                     target==='settings' ? section!==document.querySelector('#settingsPage') :
                     target==='dashboard' ? (section===withdrawPage||section===depositPage||section===transactionsPage||section===document.querySelector('#plansPage')||section===activeInvestmentsPage||section===document.querySelector('#referralPage')||section===document.querySelector('#settingsPage')) : true;
  });
  const footer=document.querySelector('.footer');
  if(footer) footer.hidden=target!=='dashboard';
  document.querySelectorAll('.nav-link').forEach(item=>{
    item.classList.toggle('active',(item.dataset.page||'').toLowerCase()===normalized);
  });
  if(target==='other'){
    toast((page||'This')+' section will be available in a later update.');
  }else{
    const routeMap={dashboard:'/dashboard',withdraw:'/withdraw',deposit:'/deposit',transactions:'/transactions',plans:'/plans',active:'/active',referral:'/referral',settings:'/settings'};
    const nextPath=routeMap[target]||'/dashboard';
    if(window.location.pathname!==nextPath)history.pushState({page:target},'',nextPath);
  }
  if(target==='referral' && typeof initReferralPage==='function') initReferralPage();
  if(target==='settings' && typeof initSettingsPage==='function') initSettingsPage();
  if(target==='active'){if(typeof window.refreshUserData==='function')window.refreshUserData().catch(e=>toast('Could not load active investments: '+e.message));else if(typeof renderActiveInvestments==='function')renderActiveInvestments();}
  if(target==='deposit' && typeof refreshDepositMarket==='function') refreshDepositMarket();
  if(target==='withdraw' && typeof syncWithdrawBalance==='function') syncWithdrawBalance();
  if(target==='transactions'){if(typeof window.refreshUserData==='function')window.refreshUserData().catch(e=>toast('Could not load transaction history: '+e.message));else if(typeof renderTransactions==='function')renderTransactions();}
  window.scrollTo({top:0,behavior:'smooth'});
}
function pageFromPath(pathname){
 const path=String(pathname||'/').replace(/\/+$/,'')||'/';
 const map={'/dashboard':'dashboard','/withdraw':'withdraw','/deposit':'deposit','/transactions':'transactions','/plans':'plans','/active':'active','/referral':'referral','/settings':'settings'};
 return map[path]||null;
}
window.addEventListener('popstate',()=>{const page=pageFromPath(window.location.pathname);if(page)showPage(page);});
const initialRoute=pageFromPath(window.location.pathname);
if(initialRoute && window.location.pathname!=='/')showPage(initialRoute);
function closeNavigationMenu(){
  layout.classList.remove('sidebar-on');
  menuBtn.classList.remove('menu-open');
  overlay.classList.remove('show');
}
document.addEventListener('click',event=>{
  const link=event.target && event.target.closest ? event.target.closest('a.nav-link[data-page]') : null;
  if(!link)return;
  event.preventDefault();
  event.stopPropagation();
  const page=link.dataset.page || (link.textContent||'').trim();
  document.querySelectorAll('a.nav-link').forEach(item=>item.classList.toggle('active',item===link));
  if(page.toLowerCase()==='logout'){return;} // Confirmation modal owns the logout flow.
  showPage(page);
  closeNavigationMenu();
},true);

// Withdrawal asset selector with network-specific options.
const assetPicker=$('#assetPicker'),assetOptions=$('#assetOptions');
assetPicker.addEventListener('click',()=>{const open=!assetOptions.classList.contains('open');assetOptions.classList.toggle('open',open);assetPicker.setAttribute('aria-expanded',String(open))});
document.querySelectorAll('.asset-option').forEach(opt=>opt.addEventListener('click',()=>{
  document.querySelectorAll('.asset-option').forEach(x=>{x.classList.remove('selected');x.setAttribute('aria-selected','false')});
  opt.classList.add('selected');opt.setAttribute('aria-selected','true');
  $('#selectedAssetLogo').src=opt.dataset.logo;$('#selectedAssetName').textContent=opt.dataset.name;$('#selectedAssetNetwork').textContent=opt.dataset.network;
  assetOptions.classList.remove('open');assetPicker.setAttribute('aria-expanded','false');
}));
document.addEventListener('click',e=>{if(!e.target.closest('.asset-picker-wrap')){assetOptions.classList.remove('open');assetPicker.setAttribute('aria-expanded','false')}});

// Keep the withdrawal balance display aligned with the dashboard balance card.
function syncWithdrawBalance(){const source=document.querySelector('.balance-stat [data-sensitive]');const target=$('#withdrawAvailable');if(source&&target)target.textContent=source.textContent.trim()||'— — —'}
syncWithdrawBalance();
const balanceObserver=new MutationObserver(syncWithdrawBalance);const balanceNode=document.querySelector('.balance-stat [data-sensitive]');if(balanceNode)balanceObserver.observe(balanceNode,{childList:true,characterData:true,subtree:true});

$('#pasteWallet').addEventListener('click',async()=>{const input=$('#walletAddress');try{if(navigator.clipboard&&navigator.clipboard.readText){const value=await navigator.clipboard.readText();if(!value){toast('Clipboard is empty.');return}input.value=value;input.focus();toast('Wallet address pasted.')}else{input.focus();input.select();toast('Clipboard paste is unavailable in this browser. Use Paste from your keyboard.')}}catch(err){input.focus();toast('Allow clipboard access or paste using your keyboard.')}});

const withdrawForm=$('#withdrawForm'),withdrawSubmit=$('#withdrawSubmit'),withdrawModal=$('#withdrawModal');
withdrawForm.addEventListener('submit',e=>{
  e.preventDefault();const amount=Number($('#withdrawAmount').value);const wallet=$('#walletAddress').value.trim();const selected=document.querySelector('.asset-option.selected');
  if(!Number.isFinite(amount)||amount<10){toast('Minimum withdrawal amount is $10.');$('#withdrawAmount').focus();return}
  if(amount>30000){toast('The daily withdrawal limit is $30,000.');$('#withdrawAmount').focus();return}
  if(!wallet){toast('Enter your destination wallet address.');$('#walletAddress').focus();return}
  if(wallet.length<18){toast('Please check the wallet address. It looks too short.');$('#walletAddress').focus();return}
  withdrawSubmit.disabled=true;withdrawSubmit.innerHTML='<span>Processing withdrawal request…</span><svg viewBox="0 0 24 24" style="animation:spin .8s linear infinite"><path d="M20 12a8 8 0 1 1-2.3-5.7"/></svg>';
  setTimeout(()=>{
    $('#pendingAmount').textContent=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(amount);
    $('#pendingAsset').textContent=selected?selected.dataset.name:'—';
    $('#pendingWallet').textContent=wallet.length>25?wallet.slice(0,11)+'…'+wallet.slice(-8):wallet;
    withdrawModal.classList.add('show');addTransaction('withdrawal',amount,selected?selected.dataset.name:'Crypto');withdrawSubmit.disabled=false;withdrawSubmit.innerHTML='<span>Submit Withdrawal Request</span><svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
  },3000);
});
function closePending(){withdrawModal.classList.remove('show')}
$('#closePending').addEventListener('click',closePending);withdrawModal.addEventListener('click',e=>{if(e.target===withdrawModal)closePending()});document.addEventListener('keydown',e=>{if(e.key==='Escape'){closePending();assetOptions.classList.remove('open')}});


// Deposit asset selection and live market data (CoinGecko public API).
const depositAssets={
  bitcoin:{symbol:'BTC',name:'Bitcoin',network:'Bitcoin network',logo:'https://assets.coingecko.com/coins/images/1/large/bitcoin.png',address:'bc1q5t6aq7s6gssrhnt3a402ufz3vxvz2ppx7wn5hd',price:0,change:0,key:'btc'},
  litecoin:{symbol:'LTC',name:'Litecoin',network:'Litecoin network',logo:'https://assets.coingecko.com/coins/images/2/large/litecoin.png',address:'ltc1q226l0hla3sdr2h3s8yqu4udmhev8532qrd9n7k',price:0,change:0,key:'ltc'},
  tron:{symbol:'TRX',name:'TRON',network:'TRON network',logo:'https://assets.coingecko.com/coins/images/1094/large/tron-logo.png',address:'TFBRMmuLwU49fJyRnpJyHHNG6W9NqwHEzW',price:0,change:0,key:'trx'},
  ethereum:{symbol:'ETH',name:'Ethereum',network:'Ethereum network',logo:'https://assets.coingecko.com/coins/images/279/large/ethereum.png',address:'0xE1a0e0E9e617819688f2800aF98EF9b5987Dbab1',price:0,change:0,key:'eth'},
  usdt:{symbol:'USDT',name:'Tether',network:'TRC20 · TRON network',logo:'https://assets.coincap.io/assets/icons/usdt@2x.png',address:'TFBRMmuLwU49fJyRnpJyHHNG6W9NqwHEzW',price:0,change:0,key:'usdt'}
};
let selectedDepositAsset='bitcoin';
function moneyUSD(value){return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:value<1?6:2}).format(value)}
function renderDepositSelection(){
  const a=depositAssets[selectedDepositAsset];
  if(!a)return;
  $('#depositSelectedLogo').src=a.logo;
  $('#depositSelectedName').textContent=a.name+' ('+a.symbol+')';
  $('#depositSelectedNetwork').textContent=a.network;
  $('#depositNetworkTag').textContent=a.network.toUpperCase();
  $('#depositWalletAddress').textContent=a.address;
  $('#warningAsset').textContent=a.symbol;
  $('#warningNetwork').textContent=a.network;
  $('#depositQuoteSymbol').textContent=a.symbol;
  $('#depositReviewAsset').textContent=a.name+' ('+a.symbol+')';
  $('#depositReviewPrice').textContent=a.price?moneyUSD(a.price):'Loading…';
  updateDepositQuote();
}
document.querySelectorAll('.deposit-asset').forEach(card=>card.addEventListener('click',()=>{
  selectedDepositAsset=card.dataset.asset;
  document.querySelectorAll('.deposit-asset').forEach(x=>x.classList.toggle('selected',x===card));
  renderDepositSelection();
}));
function updateDepositQuote(){
  const a=depositAssets[selectedDepositAsset],amount=Number($('#depositAmount').value);
  const quote=$('#depositCryptoQuote');
  if(!a||!a.price||!Number.isFinite(amount)||amount<=0){quote.textContent='—';return}
  quote.textContent=(amount/a.price).toLocaleString('en-US',{maximumSignificantDigits:8})+' '+a.symbol;
  $('#depositReviewPrice').textContent=moneyUSD(a.price);
}
$('#depositAmount').addEventListener('input',updateDepositQuote);
async function fetchMarketJson(url,timeoutMs=9000){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const response=await fetch(url,{cache:'no-store',signal:controller.signal});
    if(!response.ok)throw new Error('Market provider returned '+response.status);
    return await response.json();
  }finally{clearTimeout(timer)}
}
function applyDepositMarketPrice(asset,price,change,source){
  if(!asset||!Number.isFinite(price)||price<=0)return false;
  asset.price=price;asset.change=Number.isFinite(change)?change:0;
  const node=$('#price-'+asset.key);
  if(node)node.textContent=moneyUSD(price);
  const trend=$('#trend-'+asset.key);
  if(trend){
    const positive=asset.change>=0;
    trend.textContent=source==='USDT peg reference'?'PEG':(positive?'▲ ':'▼ ')+Math.abs(asset.change).toFixed(2)+'%';
    trend.classList.toggle('up',positive);trend.classList.toggle('down',!positive);
  }
  return true;
}
async function refreshDepositMarket(){
  const stamp=$('#marketUpdated');
  const assetMap={bitcoin:'bitcoin',litecoin:'litecoin',tron:'tron',ethereum:'ethereum',tether:'usdt'};
  let updated=0,provider='';
  // Primary provider: CoinGecko. Map Tether's API id to the actual `usdt` UI asset key.
  try{
    const data=await fetchMarketJson('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,litecoin,tron,ethereum,tether&vs_currencies=usd&include_24hr_change=true');
    for(const [coinId,assetKey] of Object.entries(assetMap)){
      const item=data[coinId];
      if(item&&typeof item.usd==='number'&&applyDepositMarketPrice(depositAssets[assetKey],item.usd,Number(item.usd_24h_change)||0,'CoinGecko'))updated++;
    }
    provider='CoinGecko';
  }catch(primaryError){
    // Secondary provider: CoinCap. It returns prices in USD under data[].priceUsd.
    try{
      const data=await fetchMarketJson('https://api.coincap.io/v2/assets?ids=bitcoin,litecoin,tron,ethereum,tether');
      const rows=Array.isArray(data.data)?data.data:[];
      const byId=Object.fromEntries(rows.map(row=>[row.id,row]));
      for(const [coinId,assetKey] of Object.entries(assetMap)){
        const item=byId[coinId];
        const price=Number(item&&item.priceUsd);
        const change=Number(item&&item.changePercent24Hr);
        if(Number.isFinite(price)&&applyDepositMarketPrice(depositAssets[assetKey],price,change,'CoinCap'))updated++;
      }
      provider='CoinCap fallback';
    }catch(fallbackError){
      provider='cached/peg fallback';
    }
  }
  // Tether targets a 1 USD peg. Only use this clearly labelled reference if both live feeds fail.
  // This prevents USDT from displaying "Price unavailable" or blocking the deposit quote.
  const usdt=depositAssets.usdt;
  if(!usdt.price||!Number.isFinite(usdt.price)){
    applyDepositMarketPrice(usdt,1,0,'USDT peg reference');
    provider=provider==='cached/peg fallback'?'USDT $1 peg reference':provider+' · USDT $1 peg reference';
  }
  stamp.textContent=updated>0
    ?'Prices updated '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+' · '+provider
    :'USDT reference $1.00 · live market feeds will retry automatically';
  renderDepositSelection();
}

refreshDepositMarket();
setInterval(refreshDepositMarket,60000);
$('#copyDepositAddress').addEventListener('click',async()=>{const address=depositAssets[selectedDepositAsset]?.address||$('#depositWalletAddress')?.textContent?.trim();if(!address){toast('No deposit address is available.');return}const btn=$('#copyDepositAddress');let copied=false;try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(address);copied=true;}}catch(error){console.warn('Clipboard API unavailable; trying fallback.',error)}if(!copied){const helper=document.createElement('textarea');helper.value=address;helper.setAttribute('readonly','');helper.style.position='fixed';helper.style.opacity='0';helper.style.pointerEvents='none';document.body.appendChild(helper);helper.focus();helper.select();try{copied=document.execCommand('copy');}catch(error){copied=false}helper.remove();}if(copied){btn.classList.add('copied');btn.querySelector('span').textContent='Copied';toast('Deposit address copied.');setTimeout(()=>{btn.classList.remove('copied');btn.querySelector('span').textContent='Copy'},1600);}else{toast('Copy was blocked by your browser. Press and hold the address to copy it.');const range=document.createRange();range.selectNodeContents($('#depositWalletAddress'));const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);}}); const depositModal=$('#depositModal'),depositForm=$('#depositForm'),depositSubmit=$('#depositSubmit');
depositForm.addEventListener('submit',event=>{
  event.preventDefault();
  const amount=Number($('#depositAmount').value);
  if(!Number.isFinite(amount)||amount<50){toast('Minimum deposit amount is $50.');$('#depositAmount').focus();return}
  if(!depositAssets[selectedDepositAsset].price){toast('Live market price is not available yet. Please try again.');return}
  depositSubmit.disabled=true;
  depositSubmit.innerHTML='<span>Preparing deposit request…</span><svg viewBox="0 0 24 24" style="animation:spin .8s linear infinite"><path d="M20 12a8 8 0 1 1-2.3-5.7"/></svg>';
  setTimeout(()=>{
    const a=depositAssets[selectedDepositAsset];
    $('#depositPendingAmount').textContent=moneyUSD(amount);
    $('#depositPendingAsset').textContent=a.name+' ('+a.symbol+')';
    $('#depositPendingQuote').textContent=(amount/a.price).toLocaleString('en-US',{maximumSignificantDigits:8})+' '+a.symbol;
    depositModal.classList.add('show');
    addTransaction('deposit',amount,a.name+' ('+a.symbol+')');
    depositSubmit.disabled=false;
    depositSubmit.innerHTML='<span>Continue Deposit</span><svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
  },4000);
});
function closeDepositPending(){depositModal.classList.remove('show')}
$('#closeDepositPending').addEventListener('click',closeDepositPending);
depositModal.addEventListener('click',event=>{if(event.target===depositModal)closeDepositPending()});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeDepositPending()});


/* Transaction history: records are local UI entries until a secure backend is connected. */
const transactionRecords=[];
function makeTransactionReference(kind,recordId=''){
  const value=String(kind||'').toLowerCase().replace(/[_-]+/g,' ');
  // REF is reserved exclusively for referral commission entries. All other
  // unclassified balance/ledger movements use LEDG.
  const prefix=value.includes('withdraw')?'WITH':value.includes('deposit')?'DEPO':value.includes('invest')?'INVE':(value.includes('referral commission')||value.includes('commission')||value.includes('referral reward'))?'REF':'LEDG';
  if(recordId){let hash=0;for(const ch of String(recordId))hash=(hash*31+ch.charCodeAt(0))>>>0;return prefix+String(1000+(hash%9000))+'EG';}
  return prefix+String(Math.floor(1000+Math.random()*9000))+'EG';
}
function addTransaction(kind,amount,asset){
  transactionRecords.unshift({
    reference:makeTransactionReference(kind),
    date:new Date(),
    kind,
    amount:Number(amount)||0,
    asset:asset||'USD',
    status:'pending'
  });
  renderTransactions();
}
function renderTransactions(){
  if(typeof window.refreshUserData==='function'){window.refreshUserData().catch(e=>toast('Could not refresh transaction history: '+e.message));return;}
  const typeFilter=$('#transactionTypeFilter')?.value||'all';
  const statusFilter=$('#transactionStatusFilter')?.value||'all';
  const query=($('#transactionSearch')?.value||'').trim().toLowerCase();
  const counts={all:transactionRecords.length,pending:0,approved:0,rejected:0};
  transactionRecords.forEach(record=>{if(counts[record.status]!==undefined)counts[record.status]++});
  $('#transactionCount').textContent=counts.all;
  const rows=transactionRecords.filter(record=>
    (typeFilter==='all'||record.kind===typeFilter)&&
    (statusFilter==='all'||record.status===statusFilter)&&
    (!query||record.reference.toLowerCase().includes(query)||record.asset.toLowerCase().includes(query))
  );
  const tbody=$('#transactionRows');
  if(!rows.length){
    tbody.innerHTML='<tr class="transaction-empty"><td colspan="6"><div class="empty-history-icon"></div><b>No matching transactions</b><span>Try changing your filters or submit a request first.</span></td></tr>';
    return;
  }
  tbody.innerHTML=rows.map(record=>{
    const date=record.date.toLocaleDateString(undefined,{day:'2-digit',month:'short',year:'numeric'});
    const time=record.date.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'});
    const label=record.kind.charAt(0).toUpperCase()+record.kind.slice(1);
    return `<tr>
      <td><span class="transaction-ref">${record.reference}</span></td>
      <td><span class="transaction-date">${date}</span><small class="transaction-time">${time}</small></td>
      <td><span class="transaction-type">${label}</span></td>
      <td class="transaction-amount">$${record.amount.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
      <td>${record.asset}</td>
      <td><span class="status-pill status-${record.status}">${record.status}</span></td>
    </tr>`;
  }).join('');
}
['transactionTypeFilter','transactionStatusFilter','transactionSearch'].forEach(id=>{
  const control=$('#'+id);
  if(control)control.addEventListener(id==='transactionSearch'?'input':'change',renderTransactions);
});



// Active investment timeline: render only real account records supplied by the backend layer.
// Expected record fields: id, plan_name, amount, created_at, duration_hours, status, projected_profit.
let activeInvestmentRecords=[];
let activeRenderVersion=0;
async function renderActiveInvestments(){
 const version=++activeRenderVersion,now=Date.now();
 const visible=activeInvestmentRecords.filter(item=>{
  const start=Date.parse(item.started_at||item.created_at||'');if(!Number.isFinite(start))return false;
  const duration=Math.max(1,Number(item.duration_hours||24))*3600000;
  const finished=String(item.status||'').toLowerCase()==='completed'||now>=start+duration;
  return ['active','pending','approved','completed','finished'].includes(String(item.status||'active').toLowerCase())&&(!finished||item.keep_finished!==false);
 });
 const active=visible.filter(item=>{const st=Date.parse(item.started_at||item.created_at);return ['active','approved'].includes(String(item.status||'').toLowerCase())&&now<st+Math.max(1,Number(item.duration_hours||24))*3600000});
 const activeCount=$('#activeInvestmentCount'),completedCount=$('#recentlyCompletedCount');
 if(activeCount)activeCount.textContent=String(active.length);
 if(completedCount)completedCount.textContent=String(visible.length-active.length);
 const host=$('#activeInvestmentList');if(!host)return;
 if(typeof window.egRenderServerFragment!=='function'){host.textContent='Investment records are loading. Please refresh shortly.';return;}
 try{const html=await window.egRenderServerFragment('investments',visible);if(version===activeRenderVersion)host.innerHTML=html;}catch(error){console.error('Server investment rendering failed:',error);host.textContent='Investment records could not be displayed. Please refresh.';}
}
function updateInvestmentCountdowns(){
 const now=Date.now();
 document.querySelectorAll('#activeInvestmentList .active-investment-card[data-start-ms][data-duration-ms]').forEach(card=>{
  const start=Number(card.dataset.startMs),duration=Number(card.dataset.durationMs),end=start+duration,remaining=Math.max(0,end-now),done=now>=end;
  const progress=done?100:Math.max(0,Math.min(100,((now-start)/duration)*100));
  const hours=Math.floor(remaining/3600000),minutes=Math.floor((remaining%3600000)/60000),seconds=Math.floor((remaining%60000)/1000);
  const countdown=done?'Finished':hours+'h '+minutes+'m '+seconds+'s';
  const bar=card.querySelector('[data-progress]'),progressLabel=card.querySelector('[data-progress-label]'),countdownLabel=card.querySelector('[data-countdown-label]'),timeStatus=card.querySelector('[data-time-status]');
  if(bar)bar.style.width=progress.toFixed(2)+'%';
  if(progressLabel)progressLabel.textContent=done?'100% completed':progress.toFixed(1)+'% elapsed';
  if(countdownLabel&& !countdownLabel.textContent.includes('Awaiting approval'))countdownLabel.textContent=done?'Plan period finished':countdown+' remaining';
  if(timeStatus)timeStatus.textContent=countdown;
 });
}
function escapeActiveText(value){return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
// Shared USD formatter used by investment dashboard statistics.
window.formatPlanMoney=window.formatPlanMoney||function(value){return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(value)||0);};
const formatPlanMoney=window.formatPlanMoney;
function updateInvestmentDashboardStats(ledgerRows=[]){
 const now=Date.now();
 const activeTotal=(activeInvestmentRecords||[]).reduce((sum,item)=>{
  const status=String(item.status||'active').toLowerCase();
  const start=Date.parse(item.created_at||'');
  const duration=Math.max(1,Number(item.duration_hours||24))*3600000;
  return ['active','approved'].includes(status)&&Number.isFinite(start)&&now<start+duration?sum+Number(item.amount||0):sum;
 },0);
 const activeNode=document.querySelector('#activeInvestmentValue');
 if(activeNode)activeNode.textContent=formatPlanMoney(activeTotal);
 const profitTotal=(ledgerRows||[]).reduce((sum,row)=>{
  const type=String(row.entry_type||'').toLowerCase();
  if(!type.includes('investment_profit')&&!type.includes('investment-profit'))return sum;
  if(String(row.direction||'credit').toLowerCase()==='debit')return sum;
  return sum+Math.abs(Number(row.amount||0));
 },0);
 const profitNode=document.querySelector('#totalProfitValue');
 if(profitNode)profitNode.textContent=formatPlanMoney(profitTotal);
}
window.addEventListener('elvaris:investments-updated',event=>{activeInvestmentRecords=Array.isArray(event.detail)?event.detail:[];renderActiveInvestments();});
setInterval(()=>{if(!activeInvestmentsPage.hidden)updateInvestmentCountdowns();updateInvestmentDashboardStats(window.ELVARIS_PROFIT_LEDGER||[]);},1000);

// Investment plan cards and live calculator display.
// Investment catalogue is loaded only from Supabase eg_plans by inline-06.js.
// No hardcoded plans, return projections, or purchase controls are defined here.

// Referral and profile preferences (local interface state; server account sync is not configured in this HTML file).

function egProfile(){try{return JSON.parse(localStorage.getItem('eg_profile_v1')||'{}')}catch(e){return {}}}
function egSaveProfile(v){try{localStorage.setItem('eg_profile_v1',JSON.stringify(v))}catch(e){toast('Could not save profile on this device.')}}
function egUserName(){const p=egProfile();return p.username||'Daniel'}
function syncWelcomeName(){const name=egUserName();const node=$('#welcomeName');if(node)node.textContent=', '+name;document.querySelectorAll('[data-welcome-name],.welcome-name').forEach(n=>n.textContent=name)}
function createReferralCode(){const bytes=new Uint8Array(7);if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(bytes);else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256);const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ';return letters[bytes[0]%26]+letters[bytes[1]%26]+String(10000+(((bytes[2]<<16)|(bytes[3]<<8)|bytes[4])%90000));}

function applyReferralInvite(){
  try{
    const inviteCode=new URLSearchParams(window.location.search).get('ref');
    const field=document.getElementById('signupReferral');
    if(inviteCode && field){field.value=inviteCode.trim().toUpperCase();}
  }catch(e){}
}
applyReferralInvite();
function initReferralPage(){const p=egProfile();let code=p.referralCode;if(!code||!/^([A-Z]{2})\d{5}$/.test(code)){code=createReferralCode();egSaveProfile({...p,referralCode:code})}$('#referralCode').textContent=code;const invite=new URL(EG_CANONICAL_ORIGIN+'/');invite.searchParams.set('ref',code);const link=invite.href;$('#referralLink').value=link;}
// Populate the invitation field immediately so it is never left blank when the referral panel is shown.
initReferralPage();
function initSettingsPage(){const p=egProfile();const uname=$('#settingsUsername');if(!uname.dataset.loaded){uname.value=p.username||'Daniel';uname.dataset.loaded='1'}$('#settingsDisplayName').textContent=uname.value||'Investor';const country=$('#settingsCountry');if(!country.options.length){EG_COUNTRIES.forEach(([n,c])=>country.add(new Option(n,n)))}country.value=p.country||'Nigeria';$('#settingsEmail').value=p.email||'';const img=$('#settingsAvatarPreview');img.src=p.avatarUrl||p.avatar||('data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="50" fill="#183b60"/><circle cx="50" cy="37" r="18" fill="#9bc8ed"/><path d="M17 94c3-22 15-33 33-33s30 11 33 33" fill="#9bc8ed"/></svg>'));}
let egPendingProfilePhoto=null;
function egLoadPhoto(file){
 if(!file)return;
 if(!/^image\/(jpeg|png|webp|gif)$/i.test(file.type)){toast('Choose a JPG, PNG, WEBP or GIF image.');return}
 if(file.size>5*1024*1024){toast('Profile photos must be 5 MB or smaller.');return}
 egPendingProfilePhoto=file;
 const preview=URL.createObjectURL(file);
 $('#settingsAvatarPreview').src=preview;
 toast('Photo selected. Tap Save profile changes to upload it to your account.');
}
['galleryPhoto','cameraPhoto'].forEach(id=>$('#'+id).addEventListener('change',e=>egLoadPhoto(e.target.files[0])));
$('#saveProfile').addEventListener('click',async()=>{
 const btn=$('#saveProfile');if(btn.dataset.saving==='1')return;
 const old=egProfile(),username=$('#settingsUsername').value.trim();
 if(!username){toast('Enter a username first.');$('#settingsUsername').focus();return}
 if(!window.supabaseClient?.auth){toast('Account service is unavailable. Refresh and try again.');return}
 const original=btn.textContent;let stage='checking authentication';let uploadedPath=null;
 btn.dataset.saving='1';btn.classList.add('is-saving');btn.disabled=true;btn.textContent='Saving…';
 try{
  const {data:{session},error:sessionError}=await window.supabaseClient.auth.getSession();
  if(sessionError)throw sessionError;if(!session?.user)throw new Error('Please sign in again.');
  stage='restoring secure account session';
  if(typeof window.egBridgeSession==='function')await window.egBridgeSession(session);
  let avatarUrl=old.avatarUrl||null;
  if(egPendingProfilePhoto){
   stage='uploading profile photo';
   const file=egPendingProfilePhoto,ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
   uploadedPath=session.user.id+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+ext;
   const {error:uploadError}=await window.supabaseClient.storage.from('profile-photos').upload(uploadedPath,file,{upsert:false,contentType:file.type,cacheControl:'3600'});
   if(uploadError)throw uploadError;
   const {data:publicData}=window.supabaseClient.storage.from('profile-photos').getPublicUrl(uploadedPath);
   avatarUrl=publicData?.publicUrl||null;if(!avatarUrl)throw new Error('Photo uploaded, but Supabase did not return its public URL.');
  }
  stage='updating account profile record';
  const profilePatch={username,country:$('#settingsCountry').value,email:session.user.email||$('#settingsEmail').value.trim(),avatar_url:avatarUrl};
  const {data:updated,error:updateError}=await window.supabaseClient.from('eg_profiles').update(profilePatch).eq('id',session.user.id).select('id').maybeSingle();
  if(updateError)throw updateError;
  if(!updated){
   stage='creating missing account profile record';
   const {error:insertError}=await window.supabaseClient.from('eg_profiles').insert({id:session.user.id,...profilePatch});
   if(insertError)throw insertError;
  }
  stage='updating local display cache';
  const next={...old,username,country:profilePatch.country,email:profilePatch.email,avatarUrl};
  delete next.avatar;egSaveProfile(next);egPendingProfilePhoto=null;
  $('#settingsDisplayName').textContent=username;syncWelcomeName();
  if(avatarUrl){$('#settingsAvatarPreview').src=avatarUrl;const av=$('#avatar');if(av)av.innerHTML='<img alt="" src="'+avatarUrl+'" style="width:40px;height:40px;border-radius:50%;object-fit:cover">'}
  btn.textContent='Saved ✓';toast('Profile changes saved to your account.');
  setTimeout(()=>{btn.textContent=original;btn.disabled=false;btn.classList.remove('is-saving');delete btn.dataset.saving},1400);
 }catch(err){
  if(uploadedPath){try{await window.supabaseClient.storage.from('profile-photos').remove([uploadedPath])}catch(cleanupError){console.warn('Could not clean up failed profile photo upload:',cleanupError)}}
  const detail=[err?.message,err?.code?'Code: '+err.code:'',err?.details,err?.hint].filter(Boolean).join(' | ');
  console.error('Profile save failed at '+stage+':',err);
  btn.textContent='Save failed';toast('Profile save failed while '+stage+': '+(detail||'Unknown error. Check the console for details.'));
  btn.disabled=false;btn.classList.remove('is-saving');delete btn.dataset.saving;setTimeout(()=>btn.textContent=original,2500);
 }
});
$('#saveLogin').addEventListener('click',async()=>{
 const btn=$('#saveLogin');
 if(btn.dataset.saving==='1')return;
 const requestedEmail=$('#settingsEmail').value.trim().toLowerCase();
 const currentPassword=$('#settingsCurrentPassword').value;
 const newPassword=$('#settingsNewPassword').value;
 const confirmPassword=$('#settingsConfirmPassword').value;
 const original=btn.textContent;
 const cachedEmail=String(egProfile().email||'').trim().toLowerCase();
 if(!requestedEmail&&!newPassword){toast('Enter an email address or a new password.');return}
 if(requestedEmail&&!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(requestedEmail)){toast('Enter a valid email address.');$('#settingsEmail').focus();return}
 if(requestedEmail&&requestedEmail!==cachedEmail&&!currentPassword){toast('Enter your current password to change your email.');$('#settingsCurrentPassword').focus();return}
 if(newPassword&&!currentPassword){toast('Enter your current password to change your password.');$('#settingsCurrentPassword').focus();return}
 if(newPassword.length>0&&newPassword.length<8){toast('Your new password must contain at least 8 characters.');$('#settingsNewPassword').focus();return}
 if(newPassword!==confirmPassword){toast('New password and confirmation do not match.');$('#settingsConfirmPassword').focus();return}
 if(!window.supabaseClient?.auth){toast('Secure account service is unavailable. Refresh and try again.');return}
 btn.dataset.saving='1';btn.disabled=true;btn.textContent='Updating…';
 let stage='checking your secure account session';
 try{
  const {data:sessionData,error:sessionError}=await window.supabaseClient.auth.getSession();
  if(sessionError)throw sessionError;
  let session=sessionData?.session;
  if(!session?.user)throw new Error('Your session has expired. Sign in again before changing login details.');
  const userId=session.user.id;
  const authEmail=String(session.user.email||'').trim().toLowerCase();
  if(!authEmail)throw new Error('Your authenticated email address could not be verified. Sign in again.');
  if((requestedEmail&&requestedEmail!==authEmail)||newPassword){
   stage='verifying your current password';
   if(!currentPassword)throw new Error('Enter your current password to authorise this change.');
   const {data:verified,error:verifyError}=await window.supabaseClient.auth.signInWithPassword({email:authEmail,password:currentPassword});
   if(verifyError)throw new Error('Current password verification failed: '+verifyError.message);
   if(!verified?.user||verified.user.id!==userId)throw new Error('The account identity changed during verification. Sign in again and retry.');
   session=verified.session||session;
  }
  const attributes={};
  if(requestedEmail&&requestedEmail!==authEmail)attributes.email=requestedEmail;
  if(newPassword)attributes.password=newPassword;
  if(!Object.keys(attributes).length){toast('There are no login changes to save.');return}
  stage='updating your authentication account';
  const {data:updateData,error:updateError}=await window.supabaseClient.auth.updateUser(attributes);
  if(updateError)throw updateError;
  if(updateData?.user?.id&&updateData.user.id!==userId)throw new Error('The authentication service returned a different account. Please sign in again.');
  stage='synchronising your secure website session';
  const {data:latestData,error:latestError}=await window.supabaseClient.auth.getSession();
  if(latestError)throw latestError;
  if(latestData?.session&&typeof window.egBridgeSession==='function')await window.egBridgeSession(latestData.session,true);
  const confirmedEmail=String(updateData?.user?.email||authEmail).trim().toLowerCase();
  const emailPending=!!attributes.email&&confirmedEmail!==requestedEmail;
  if(!emailPending&&attributes.email){
   const old=egProfile();egSaveProfile({...old,email:confirmedEmail});
   $('#settingsEmail').value=confirmedEmail;
  }
  $('#settingsCurrentPassword').value='';
  $('#settingsNewPassword').value='';
  $('#settingsConfirmPassword').value='';
  btn.textContent='Updated ✓';
  toast(emailPending?'Password updated if requested. Check your new email address for the confirmation link. Your login email changes after confirmation.':'Your login details were updated securely.');
 }catch(err){
  const detail=[err?.message,err?.code?'Code: '+err.code:''].filter(Boolean).join(' | ');
  console.error('Login settings update failed at '+stage+':',err);
  toast('Could not update login details while '+stage+': '+(detail||'Please try again.'));
 }finally{
  btn.disabled=false;delete btn.dataset.saving;
  setTimeout(()=>{btn.textContent=original},1800);
 }
});
$('#withdrawReferralFunds')?.addEventListener('click',()=>{const balance=document.querySelector('.balance-stat');if(balance){balance.scrollIntoView({behavior:'smooth',block:'center'});toast('Referral balance withdrawal requires a verified account connection.')}else{showPage('dashboard');toast('Open your dashboard balance to continue.')}});
$('#copyReferralLink').addEventListener('click',async()=>{const field=$('#referralLink');const value=field.value;if(!value){toast('Your referral link is not ready yet.');return}try{await navigator.clipboard.writeText(value);toast('Referral link copied.')}catch(e){field.focus();field.select();let copied=false;try{copied=document.execCommand('copy')}catch(_){}toast(copied?'Referral link copied.':'Select and copy your referral link.')}});
document.querySelectorAll('[data-share]').forEach(btn=>btn.addEventListener('click',async()=>{const url=$('#referralLink').value,text='Join me on ELVARIS GLOBAL: '+url;const type=btn.dataset.share;const encoded=encodeURIComponent(text),u=encodeURIComponent(url);const links={whatsapp:'https://wa.me/?text='+encoded,'whatsapp-business':'https://wa.me/?text='+encoded,facebook:'https://www.facebook.com/sharer/sharer.php?u='+u,x:'https://twitter.com/intent/tweet?text='+encoded,snapchat:'https://www.snapchat.com/scan?attachmentUrl='+u,instagram:'https://www.instagram.com/'};if(type==='native'&&navigator.share){try{await navigator.share({title:'ELVARIS GLOBAL invitation',text,url})}catch(e){}return}if(type==='sms'){location.href='sms:?body='+encoded;return}if(type==='native'){try{await navigator.clipboard.writeText(text);toast('Invitation copied. Share it in your preferred app.')}catch(e){toast('Copy your referral link to share.')}return}window.open(links[type],'_blank','noopener,noreferrer')}));


// Supabase Auth sign-in and account creation.
function switchAuthTab(tab){const signup=tab==='signup';$('#signInForm').hidden=signup;$('#signUpForm').hidden=!signup;$('#showSignIn').classList.toggle('active',!signup);$('#showSignUp').classList.toggle('active',signup);$('#loginError').textContent='';$('#signupError').textContent=''}
$('#showSignIn').addEventListener('click',()=>switchAuthTab('signin'));$('#showSignUp').addEventListener('click',()=>switchAuthTab('signup'));
document.querySelectorAll('[data-eye]').forEach(btn=>btn.addEventListener('click',()=>{const field=$('#'+btn.dataset.eye);if(!field||!['loginPassword','signupPassword'].includes(field.id))return;const show=field.type==='password';field.type=show?'text':'password';btn.setAttribute('aria-label',show?'Hide password':'Show password');btn.setAttribute('aria-pressed',String(show));btn.innerHTML=show?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 6.2A10.8 10.8 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3 3.5M6.2 6.3C3.8 7.8 2.5 12 2.5 12s3.4 6 9.5 6c1.2 0 2.3-.2 3.3-.6"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';}));
function setDemoSession(user){localStorage.setItem('eg_demo_session_v1',JSON.stringify({email:user.email,createdAt:Date.now()}));const old=egProfile();egSaveProfile({...old,fullName:user.fullName||old.fullName||'',username:user.username||old.username||'Investor',country:user.country||old.country||'',email:user.email,referralCode:user.referralCode||old.referralCode||createReferralCode()});syncWelcomeName();const av=$('#avatar');if(av){if(egProfile().avatar)av.innerHTML='<img alt="" src="'+egProfile().avatar+'" style="width:40px;height:40px;border-radius:50%;object-fit:cover">';else av.textContent=(user.username||'U').slice(0,1).toUpperCase()}document.body.classList.remove('auth-state','home-state');document.body.classList.add('dashboard-state');showPage('Dashboard')}
$('#signUpForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const fullName=$('#signupName').value.trim(),username=$('#signupUsername').value.trim(),country=$('#signupCountry').value,email=$('#signupEmail').value.trim().toLowerCase(),confirmEmail=$('#signupConfirmEmail').value.trim().toLowerCase(),password=$('#signupPassword').value,confirmPassword=$('#signupConfirmPassword').value,err=$('#signupError'),btn=$('#signUpForm button[type="submit"]');
 err.style.color='';err.textContent='';
 if(!supabaseClient){err.textContent='Supabase could not load. Check your connection and refresh.';return}
 if(email!==confirmEmail){err.textContent='Email addresses do not match.';return}
 if(password!==confirmPassword){err.textContent='Passwords do not match.';return}
 if(password.length<8){err.textContent='Use at least 8 characters for your password.';return}
 const originalLabel=btn.textContent;btn.disabled=true;btn.textContent='CREATING ACCOUNT…';btn.setAttribute('aria-busy','true');
 try{
  const referralCode=createReferralCode(),referredBy=$('#signupReferral').value.trim().toUpperCase();
  const {data,error}=await supabaseClient.auth.signUp({email,password,options:{emailRedirectTo:EG_CANONICAL_ORIGIN+'/',data:{full_name:fullName,username,country,referral_code:referralCode,referred_by:referredBy}}});
  if(error) throw error;
  if(data.session){await egBridgeSession(data.session);setDemoSession({fullName,username,country,email,referralCode});toast('Account created successfully.');}
  else{err.style.color='#9fe3c9';err.textContent='Account created successfully. Check your Gmail app for the confirmation email, confirm your email address, then return here and log in.';}
 }catch(error){err.style.color='#ffb6c0';err.textContent=explainSupabaseConnectionError(error);}
 finally{btn.disabled=false;btn.textContent=originalLabel;btn.removeAttribute('aria-busy');}
});
$('#signInForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const email=$('#loginEmail').value.trim().toLowerCase(),password=$('#loginPassword').value,err=$('#loginError'),btn=$('#signInForm').querySelector('button[type=submit]');
 const original=btn?.textContent||'Sign In';err.textContent='';
 if(!supabaseClient){err.textContent='Could not load secure sign-in. Check your internet connection and refresh.';return}
 if(btn){btn.disabled=true;btn.setAttribute('aria-busy','true');btn.textContent='Signing in…'}
 try{
  const {data,error}=await supabaseClient.auth.signInWithPassword({email,password});
  if(error)throw error;
  if(data.session)await egBridgeSession(data.session);
  const meta=data.user?.user_metadata||{};
  setDemoSession({email,fullName:meta.full_name||'',username:meta.username||'Investor',country:meta.country||'',referralCode:meta.referral_code||createReferralCode()});
  // Authentication succeeded; a later profile/data refresh must not misreport it as a failed login.
  try{if(window.ELVARIS_BACKEND?.refresh)await window.ELVARIS_BACKEND.refresh();toast('Signed in successfully.');}
  catch(refreshError){console.warn('Signed in, but account data refresh failed:',refreshError);toast('Signed in. Some account data could not load; check your connection and refresh.');}
 }catch(error){err.textContent=explainSupabaseConnectionError(error)}
 finally{if(btn){btn.disabled=false;btn.removeAttribute('aria-busy');btn.textContent=original}}
});

// Authentication header navigation.
document.getElementById('authBackHome')?.addEventListener('click',()=>{
  document.body.classList.remove('auth-state','dashboard-state');
  document.body.classList.add('home-state');
  window.scrollTo({top:0,behavior:'smooth'});
});
// Public homepage and authentication entry points.
const originalLogo=document.querySelector('.brand img');if(originalLogo&&originalLogo.src){['homeLogo','footerLogo'].forEach(id=>{const im=document.getElementById(id);if(im){im.src=originalLogo.src;const fallback=im.nextElementSibling;if(fallback)fallback.style.display='none'}});const mark=document.querySelector('.auth-brand-mark');if(mark){mark.innerHTML='<img alt="" src="'+originalLogo.src+'" style="width:100%;height:100%;object-fit:contain">';mark.style.background='transparent';mark.style.border='0'}}
function openAuth(tab){document.body.classList.remove('home-state','dashboard-state');document.body.classList.add('auth-state');switchAuthTab(tab==='signup'?'signup':'signin');window.scrollTo({top:0,behavior:'smooth'});}
document.querySelectorAll('[data-open-auth]').forEach(el=>el.addEventListener('click',e=>{e.preventDefault();openAuth(el.dataset.openAuth)}));
$('#homeMenu')?.addEventListener('click',()=>$('#homeLinks').classList.toggle('open'));
document.querySelectorAll('#homeLinks a').forEach(a=>a.addEventListener('click',()=>$('#homeLinks').classList.remove('open')));
document.querySelectorAll('[data-market-info]').forEach(b=>b.addEventListener('click',()=>{document.getElementById('markets').scrollIntoView({behavior:'smooth'});}));

const countryField=$('#signupCountry');
const forgot=document.createElement('button');
forgot.type='button';forgot.className='auth-forgot';forgot.textContent='Forgot password?';
forgot.addEventListener('click',()=>{
  let modal=document.getElementById('passwordRecoveryModal');
  if(modal)return;
  modal=document.createElement('div');modal.id='passwordRecoveryModal';
  modal.style.cssText='position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:18px;background:#020a18e8;backdrop-filter:blur(10px)';
  modal.innerHTML=`<div id="recoveryCard" style="width:min(430px,100%);padding:24px;border:1px solid #63baff55;border-radius:20px;background:linear-gradient(145deg,#102b49,#071321);box-shadow:0 25px 80px #0009;color:#eaf3ff">
    <div style="font:900 19px Manrope,Arial;letter-spacing:2px;color:#e5f2ff">ELVARIS <span style="color:#65baff">GLOBAL</span></div>
    <div style="font:800 21px Manrope,Arial;margin:20px 0 7px">Reset your password</div>
    <p style="font-size:12px;color:#a9bfd5;line-height:1.6;margin:0 0 16px">Enter your account email. We will send you a six-digit security code.</p>
    <input id="recoveryEmail" type="email" autocomplete="email" placeholder="Email address" style="box-sizing:border-box;width:100%;padding:13px;border-radius:10px;border:1px solid #8ebde555;background:#031426;color:#fff">
    <div id="recoveryMessage" role="status" style="min-height:18px;color:#ffb6c0;font-size:11px;margin-top:9px"></div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" id="recoveryCancel" class="home-btn">CANCEL</button><button type="button" id="recoverySend" class="home-btn primary">SEND CODE</button></div>
  </div>`;
  document.body.appendChild(modal);
  const card=()=>document.getElementById('recoveryCard');
  const close=()=>modal.remove();
  const showMessage=(msg)=>{const el=document.getElementById('recoveryMessage');if(el)el.textContent=msg;};
  document.getElementById('recoveryEmail').value=document.getElementById('loginEmail')?.value.trim()||'';
  document.getElementById('recoveryCancel').onclick=close;
  document.getElementById('recoverySend').onclick=async()=>{
    const email=document.getElementById('recoveryEmail').value.trim();
    if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){showMessage('Enter a valid email address.');return;}
    if(!supabaseClient){showMessage('Secure sign-in could not load. Refresh and try again.');return;}
    const btn=document.getElementById('recoverySend');btn.disabled=true;btn.textContent='SENDING…';
    const {error}=await supabaseClient.auth.resetPasswordForEmail(email,{redirectTo:EG_CANONICAL_ORIGIN+'/reset-password'});
    if(error){showMessage(error.message);btn.disabled=false;btn.textContent='SEND CODE';return;}
    card().innerHTML=`<div style="font:900 19px Manrope,Arial;letter-spacing:2px;color:#e5f2ff">ELVARIS <span style="color:#65baff">GLOBAL</span></div>
      <div style="font:800 21px Manrope,Arial;margin:20px 0 7px">Verify your code</div>
      <p style="font-size:12px;color:#a9bfd5;line-height:1.6">Enter the six-digit code sent to <b style="color:#fff"></b>.</p>
      <input id="recoveryToken" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" style="box-sizing:border-box;width:100%;padding:15px;border-radius:10px;border:1px solid #56a9e8;background:#031426;color:#fff;text-align:center;font-size:24px;letter-spacing:9px">
      <div id="recoveryMessage" role="status" style="min-height:18px;color:#ffb6c0;font-size:11px;margin-top:9px"></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" id="recoveryCancel" class="home-btn">CANCEL</button><button type="button" id="recoveryVerify" class="home-btn primary">VERIFY CODE</button></div>`;
    card().querySelector('p b').textContent=email;
    document.getElementById('recoveryCancel').onclick=close;
    document.getElementById('recoveryVerify').onclick=async()=>{
      const token=document.getElementById('recoveryToken').value.trim();
      if(!/^\d{6}$/.test(token)){showMessage('Enter the six-digit code from your email.');return;}
      const verifyBtn=document.getElementById('recoveryVerify');verifyBtn.disabled=true;verifyBtn.textContent='VERIFYING…';
      const {error:verifyError}=await supabaseClient.auth.verifyOtp({email,token,type:'recovery'});
      if(verifyError){showMessage(verifyError.message);verifyBtn.disabled=false;verifyBtn.textContent='VERIFY CODE';return;}
      card().innerHTML=`<div style="font:900 19px Manrope,Arial;letter-spacing:2px;color:#e5f2ff">ELVARIS <span style="color:#65baff">GLOBAL</span></div>
        <div style="font:800 21px Manrope,Arial;margin:20px 0 7px">Create a new password</div>
        <p style="font-size:12px;color:#a9bfd5;line-height:1.6">Your code is verified. Choose a strong new password.</p>
        <input id="recoveryNewPassword" type="password" autocomplete="new-password" placeholder="New password" style="box-sizing:border-box;width:100%;padding:13px;margin-bottom:10px;border-radius:10px;border:1px solid #8ebde555;background:#031426;color:#fff">
        <input id="recoveryConfirmPassword" type="password" autocomplete="new-password" placeholder="Confirm new password" style="box-sizing:border-box;width:100%;padding:13px;border-radius:10px;border:1px solid #8ebde555;background:#031426;color:#fff">
        <div id="recoveryMessage" role="status" style="min-height:18px;color:#ffb6c0;font-size:11px;margin-top:9px"></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" id="recoveryCancel" class="home-btn">CANCEL</button><button type="button" id="recoveryUpdate" class="home-btn primary">UPDATE PASSWORD</button></div>`;
      document.getElementById('recoveryCancel').onclick=close;
      document.getElementById('recoveryUpdate').onclick=async()=>{
        const password=document.getElementById('recoveryNewPassword').value;
        const confirm=document.getElementById('recoveryConfirmPassword').value;
        if(password.length<8){showMessage('Use at least 8 characters for your new password.');return;}
        if(password!==confirm){showMessage('The passwords do not match.');return;}
        const updateBtn=document.getElementById('recoveryUpdate');updateBtn.disabled=true;updateBtn.textContent='UPDATING…';
        const {error:updateError}=await supabaseClient.auth.updateUser({password});
        if(updateError){showMessage(updateError.message);updateBtn.disabled=false;updateBtn.textContent='UPDATE PASSWORD';return;}
        card().innerHTML=`<div style="text-align:center;padding:12px 0"><div style="font:900 19px Manrope,Arial;letter-spacing:2px;color:#e5f2ff">ELVARIS <span style="color:#65baff">GLOBAL</span></div><div style="font-size:34px;color:#53d69a;margin:24px 0">✓</div><div style="font:800 20px Manrope,Arial">Password updated</div><p style="font-size:12px;color:#a9bfd5;line-height:1.6">Your password has been changed successfully. You can now sign in with your new password.</p><button type="button" id="recoveryDone" class="home-btn primary">DONE</button></div>`;
        document.getElementById('recoveryDone').onclick=close;
      };
    };
  };
});
const loginPass=$('#loginPassword')?.closest('.auth-field');if(loginPass)loginPass.appendChild(forgot);
const remember=document.createElement('div');remember.className='auth-options';remember.innerHTML='<label><input type="checkbox" id="rememberDemo"> Remember me</label><span style="font-size:10px;color:#718ba6">Private account access</span>';if(loginPass)loginPass.after(remember);

const signupReferral=$('#signupReferral');if(signupReferral&&!signupReferral.value){try{signupReferral.value=sessionStorage.getItem('eg_incoming_ref')||''}catch(e){}}

$('#authYear').textContent=new Date().getFullYear();
document.body.classList.remove('dashboard-state','auth-state');
document.body.classList.add('home-state');

// Apply referral invitations after the initial page state is set. Otherwise the
// home-state initialiser below would overwrite the Signup screen opened earlier.
const incomingRef=new URLSearchParams(window.location.search).get('ref');
if(incomingRef && /^([A-Z]{2})\d{5}$/i.test(incomingRef.trim())){
  const normalizedIncomingRef=incomingRef.trim().toUpperCase();
  const referralField=$('#signupReferral');
  if(referralField) referralField.value=normalizedIncomingRef;
  try{sessionStorage.setItem('eg_incoming_ref',normalizedIncomingRef)}catch(e){}
  openAuth('signup');
}

// Restore the dashboard only after Supabase confirms a valid session.
// Switching apps, refreshing, or returning through browser history must not
// silently sign the customer out or leave an authenticated customer on Home.
async function restoreSupabaseSessionUi(){
  // Always initialise the same-origin PHP session first so CSRF is available
  // even when the Supabase session is restored from browser storage.
  try{
    const response=await fetch('/api/session',{method:'GET',credentials:'same-origin',headers:{'Accept':'application/json'},cache:'no-store'});
    const payload=await response.json().catch(()=>({}));
    if(response.ok)window.ELVARIS_PHP_SESSION=payload;
    else console.warn('PHP session bootstrap failed:',payload.error||response.status);
  }catch(bootstrapError){console.warn('PHP session bootstrap failed:',bootstrapError)}
  const client=window.supabaseClient;
  if(!client?.auth?.getSession)return;
  try{
    const {data,error}=await client.auth.getSession();
    if(error)throw error;
    const user=data?.session?.user;
    if(data?.session?.access_token&&data?.session?.refresh_token){
      try{await egBridgeSession(data.session)}catch(bridgeError){console.warn('Could not restore secure server session:',bridgeError)}
    }
    if(!user){
      try{localStorage.removeItem('eg_demo_session_v1')}catch(_){}
      return;
    }
    const meta=user.user_metadata||{};
    setDemoSession({
      email:user.email||'',
      fullName:meta.full_name||'',
      username:meta.username||'Investor',
      country:meta.country||'',
      referralCode:meta.referral_code||''
    });
  }catch(error){
    console.warn('Could not restore the authenticated session:',error);
  }
}
window.addEventListener('pageshow',restoreSupabaseSessionUi);
restoreSupabaseSessionUi();


