// Small-volume, single store. One worker, one D1 database, one high entropy secret.
const utf=new TextEncoder(), dec=new TextDecoder();
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x)));
const bytes=x=>Uint8Array.from(atob(x),v=>v.charCodeAt(0));
const hex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
const hash=async x=>hex(await crypto.subtle.digest('SHA-256',typeof x==='string'?utf.encode(x):x));
const hkey=s=>crypto.subtle.importKey('raw',utf.encode(s),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
async function mac(k,msg){return crypto.subtle.sign('HMAC',await hkey(k),utf.encode(msg))}
async function seal(e,data,context,open=false){
 const iv=open?bytes(data.split('.')[0]):crypto.getRandomValues(new Uint8Array(12));
 const key=await crypto.subtle.importKey('raw',await mac(e.ADMIN_KEY,'settlement-v1:vault'),'AES-GCM',false,['encrypt','decrypt']);
 const opts={name:'AES-GCM',iv,additionalData:utf.encode(context)};
 if(open)return JSON.parse(dec.decode(await crypto.subtle.decrypt(opts,key,bytes(data.split('.')[1]))));
 return b64(iv)+'.'+b64(await crypto.subtle.encrypt(opts,key,utf.encode(JSON.stringify(data))));
}
function must(value,message='invalid',status=400){
 if(!value)throw Object.assign(new Error(message),{safe:message,status});
}
const networks={56:[6,'BNB Chain'],1:[1,'Ethereum'],8453:[5,'Base'],42161:[7,'Arbitrum'],137:[8,'Polygon'],10:[9,'Optimism']};
function units(v){
 must(typeof v==='string'&&/^(0|[1-9]\d{0,17})(\.\d{1,18})?$/.test(v),'amount');
 const [a,b='']=v.split('.');return BigInt(a+b.padEnd(18,'0'));
}
function show(n){let v=String(n).padStart(19,'0');return v.slice(0,-18)+(v.slice(-18).replace(/0+$/,'')?'.'+v.slice(-18).replace(/0+$/,''):'')}
const day=(c,now)=>new Date(now+c.offset*60000).toISOString().slice(0,10);
const midnight=(c,d)=>Date.parse(d+'T00:00:00Z')-c.offset*60000;
const stmt=(e,sql,...args)=>e.DB.prepare(sql).bind(...args);
const one=(e,...args)=>stmt(e,...args).first();
const run=(e,...args)=>stmt(e,...args).run();
const all=async(e,...args)=>(await stmt(e,...args).all()).results;
const initialized=new WeakSet();
async function init(e){
 must(e.DB,'DB binding missing',503);
 if(initialized.has(e.DB))return;
 await e.DB.batch([
 'CREATE TABLE IF NOT EXISTS consumed(challenge TEXT PRIMARY KEY, expires INTEGER)',
 'CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, vault TEXT, start TEXT, verified INTEGER DEFAULT 0, challenge TEXT, expires INTEGER, tries INTEGER DEFAULT 0, sent INTEGER DEFAULT 0, rev INTEGER DEFAULT 0, tick INTEGER DEFAULT 0)',
 'CREATE TABLE IF NOT EXISTS payout_store(id INTEGER PRIMARY KEY CHECK(id=1), vault TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS events(wid TEXT PRIMARY KEY, nonce TEXT UNIQUE, tx TEXT UNIQUE, day TEXT, amount TEXT, issue TEXT, at INTEGER)',
 'CREATE INDEX IF NOT EXISTS event_day ON events(day)',
 'CREATE TABLE IF NOT EXISTS batches(day TEXT PRIMARY KEY, ref TEXT UNIQUE, amount TEXT, qty INTEGER, status TEXT, detail TEXT, link TEXT, url TEXT, tx TEXT, created INTEGER, notice INTEGER DEFAULT 0, due INTEGER DEFAULT 0, attempts INTEGER DEFAULT 0, reminder INTEGER DEFAULT 0, tries INTEGER DEFAULT 0, lease INTEGER DEFAULT 0)',
 'CREATE INDEX IF NOT EXISTS batch_status ON batches(status,day)',
 'CREATE INDEX IF NOT EXISTS batch_due ON batches(due)',
 'CREATE TABLE IF NOT EXISTS claims(wid TEXT PRIMARY KEY, nonce TEXT UNIQUE, ref TEXT, link TEXT, amount TEXT, status TEXT, tx TEXT, at INTEGER)',
 'CREATE INDEX IF NOT EXISTS claim_ref ON claims(ref)'
 ].map(s=>e.DB.prepare(s)));
 initialized.add(e.DB);
}
const setting=e=>one(e,'SELECT * FROM settings WHERE id=1');
async function config(e,s){must(s,'setup',409);return seal(e,s.vault,'settings',true)}
// Existing ledgers retain the original store ID and reference namespace.
// New ledgers learn it only from the authenticated callback for a known payout.
async function payoutStore(e,c){
 if(c.store)return c.store;
 const row=await one(e,'SELECT vault FROM payout_store WHERE id=1');
 return row?seal(e,row.vault,'payout-store',true):null;
}
async function matchStore(e,c,value){
 if(!c.store){
  // First writer wins even when different callbacks arrive concurrently.
  await run(e,'INSERT OR IGNORE INTO payout_store(id,vault) VALUES(1,?)',await seal(e,value,'payout-store'));
 }
 must(await payoutStore(e,c)===value,'claim',409);
}
const email=x=>typeof x==='string'&&x.length<=254&&/^[A-Za-z0-9_+%-]+(?:\.[A-Za-z0-9_+%-]+)*@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[A-Za-z]{2,63}$/.test(x)&&x.split('@')[0].length<=64;
import {sendGmail} from './gmail.js';
const usesMail=c=>['mail','both'].includes(c.channel);
function sender(e){
 const address=String(e.MAIL_FROM||'').trim();
 return email(address)&&!/@(gmail\.com|googlemail\.com|(?:[\w.-]+\.)?workers\.dev)$/i.test(address)?address:'';
}
const mailSetup=e=>!e.EMAIL?.send?'mail_binding':!sender(e)?'mail_sender':'';
const deliveryOK=(e,c,s)=>!!s.verified&&(c.channel!=='gmail'||(!!e.gmailConnect&&c.mailSender===c.gmail))&&(!usesMail(c)||(!mailSetup(e)&&c.mailSender===sender(e)));
function validate(x,old){
 let c={};
 for(let k of ['name','coin','time','key','secret','payKey','paySecret','to','bot','chat','channel']){
  c[k]=String(x[k]??'').trim();must(c[k].length<=512&&!/[\r\n]/.test(c[k]),k);
  if(old&&['key','secret','payKey','paySecret','bot'].includes(k)&&!c[k])c[k]=old[k];
 }
 c.chain=Number(x.chain);c.offset=Number(x.offset);
 must(!x.store||x.store===old?.store,'ledger_locked',409);
 c.store=old?.store||'';
 c.name=c.name||'Daily Settlement';
 must(c.name.length<=50,'name');
 must(networks[c.chain]&&['USDT','USDC'].includes(c.coin),'network');
 must(/^([01]\d|2[0-3]):[0-5][05]$/.test(c.time)&&Number.isInteger(c.offset)&&c.offset>=-720&&c.offset<=840&&c.offset%15===0,'time');
 c.max=old?.max||''; // Preview never grants a payout limit.
 must(c.key&&c.secret&&!!c.payKey===!!c.paySecret,'keys');
 must(['later','gmail','mail','tg','both'].includes(c.channel),'channel');
 if(c.channel==='gmail'){
  c.gmail=String(x.gmail||'').trim().toLowerCase();
  must(email(c.gmail),'email');
  const pass=String(x.gmailPassword||'').replace(/ /g,'');
  c.gmailPassword=pass||(old?.channel==='gmail'&&old.gmail===c.gmail?old.gmailPassword:'');
  must(/^[a-zA-Z0-9]{16}$/.test(c.gmailPassword),'gmail_password');
  c.to=String(x.gmailTo||'').trim()||c.gmail;
  must(email(c.to),'email');
 }else if(usesMail(c))must(email(c.to),'email');
 else c.to='';
 if(['tg','both'].includes(c.channel))must(/^\d+:[\w-]{15,}$/.test(c.bot)&&/^[1-9]\d{2,18}$/.test(c.chat),'telegram');
 else c.bot=c.chat='';
 // Changing the ledger scope requires another instance. Don't repurpose a ledger.
 if(old)for(let k of ['store','chain','coin','offset','origin'])must(old[k]=== (k==='origin'?x.origin:c[k]),'ledger_locked',409);
 if(old)must(c.key===old.key&&c.payKey===old.payKey,'keys_locked',409);
 c.origin=x.origin;
 return c;
}
async function post(url,body,headers={},timeout=10000){
 const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json',...headers},body,redirect:'manual',signal:AbortSignal.timeout(timeout)});
 if(r.status>=300&&r.status<400)throw Object.assign(new Error('redirect'),{safe:'redirect'});
 const j=await r.json();return {ok:r.ok,j};
}
async function sendMail(e,c,subject,text){
 const issue=mailSetup(e);
 if(issue)return issue;
 if(!email(c.to))return 'email';
 try{
  const result=await e.EMAIL.send({from:sender(e),to:c.to,subject:c.name+' | '+subject,text});
  return result?.messageId?'':'delivery';
 }catch(err){
  switch(err?.code){
   case 'E_SENDER_DOMAIN_NOT_AVAILABLE':case 'E_SENDER_NOT_ALLOWED':return 'mail_sender';
   case 'E_RECIPIENT_NOT_ALLOWED':case 'E_RECIPIENT_NOT_VERIFIED':return 'mail_recipient';
   case 'E_RATE_LIMIT_EXCEEDED':return 'wait';
   default:return 'delivery';
  }
 }
}
async function notify(e,c,subject,main,second=main){
 const tasks=[];
 if(c.channel==='gmail')tasks.push(sendGmail(e.gmailConnect,c,subject,main));
 if(usesMail(c))tasks.push(sendMail(e,c,subject,main));
 if(['tg','both'].includes(c.channel))tasks.push(post('https://api.telegram.org/bot'+c.bot+'/sendMessage',JSON.stringify({
  chat_id:c.chat,text:c.name+' | '+subject+'\n'+second,protect_content:true,link_preview_options:{is_disabled:true}
 })).then(({ok,j})=>ok&&j.ok===true?'':'delivery'));
 const sent=await Promise.allSettled(tasks);
 if(!sent.length)return 'delivery';
 return sent.map(r=>r.status==='fulfilled'?r.value:'delivery').find(Boolean)||'';
}
const payCred=c=>[c.payKey||c.key,c.paySecret||c.secret];
const id=x=>typeof x==='string'&&/^[\w.:-]{1,180}$/.test(x);
async function hook(r,e,c,claim,now){
 const url=new URL(r.url),h=k=>r.headers.get('X-Webhook-'+k);
 const [key,secret]=claim?payCred(c):[c.key,c.secret];
 const wid=h('Id'),ts=h('Timestamp'),nonce=h('Nonce'),signature=h('Signature')||'';
 must(url.origin===c.origin&&!url.search&&r.headers.get('X-API-Key')===key&&id(wid)&&id(nonce)&&/^\d{10}$/.test(ts)&&Math.abs(Number(ts)-Math.floor(now/1000))<=300&&/^v1=[A-Za-z0-9+/]{43}=$/.test(signature),'signature',401);
 const raw=await r.arrayBuffer();must(raw.byteLength<65536,'size',413);
 const canonical=['allscale:webhook:v1','POST',url.pathname,'',wid,ts,nonce,await hash(raw)].join('\n');
 must(await crypto.subtle.verify('HMAC',await hkey(secret),bytes(signature.slice(3)),utf.encode(canonical)),'signature',401);
 const x=JSON.parse(dec.decode(raw));must(x.webhook_id===wid,'webhook_id');
 const table=claim?'claims':'events';
 if(await one(e,'SELECT 1 FROM '+table+' WHERE wid=?',wid))return;
 must(!await one(e,'SELECT 1 FROM '+table+' WHERE nonce=?',nonce),'replay',409);
 if(claim){
  if(!['claimed','cancelled','expired'].includes(x.event)||!x.reference_id?.startsWith('ds1-'))return;
  const tx=x.event==='claimed'?x.claim_tx_hash:x.refund_tx_hash;
  must(id(x.store_id)&&x.batch_id==null&&id(x.claim_link_id)&&x.token_symbol===c.coin&&/^0x[a-f0-9]{64}$/i.test(tx),'claim');
  const amount=show(units(x.amount));
  // Reject early deliveries for retry until the create response confirms the link.
  must(await one(e,"SELECT 1 FROM batches WHERE ref=? AND amount=? AND link=? AND status IN ('ready','claimed','expired','cancelled')",x.reference_id,amount,x.claim_link_id),'batch',409);
  await matchStore(e,c,x.store_id);
  await e.DB.batch([
   stmt(e,'INSERT OR IGNORE INTO claims VALUES(?,?,?,?,?,?,?,?)',wid,nonce,x.reference_id,x.claim_link_id,amount,x.event,tx,now),
   stmt(e,`UPDATE batches SET status=?,tx=?,url=NULL,notice=0,due=?,attempts=0 WHERE ref=? AND link=? AND status='ready' AND EXISTS (SELECT 1 FROM claims WHERE wid=? AND nonce=?)`,x.event,tx,now,x.reference_id,x.claim_link_id,wid,nonce)
  ]);
 }else{
  must(id(x.all_scale_transaction_id),'transaction');
  let issue='',amount='0';
  if(x.status!==20)issue='status';
  else if(x.coin_symbol!==c.coin||x.chain_id!==c.chain)issue='asset';
  else try{const n=units(x.net_income_amount);must(n>0n);amount=show(n)}catch{issue='net'}
  await run(e,'INSERT OR IGNORE INTO events VALUES(?,?,?,?,?,?,?)',wid,nonce,x.all_scale_transaction_id,day(c,now),amount,issue,now);
 }
}
async function claimCode(e,ref){
 const raw=hex(await mac(e.ADMIN_KEY,'code:v1:'+ref)).toUpperCase();
 return raw.slice(0,6)+'K'+raw.slice(6,11);
}
async function create(e,c,b){
 const path='/v1/claim_link_auto_payouts', [key,secret]=payCred(c);
 const body=JSON.stringify({reference_id:b.ref,amount:b.amount,chain:networks[c.chain][0],stable_coin:c.coin==='USDT'?1:2,claim_code:await claimCode(e,b.ref)});
 const ts=String(Math.floor(Date.now()/1000)),nonce=crypto.randomUUID();
 const sig=b64(await mac(secret,['POST',path,'',ts,nonce,await hash(body)].join('\n')));
 const {ok,j}=await post('https://openapi.allscale.io'+path,body,{'X-API-Key':key,'X-Nonce':nonce,'X-Timestamp':ts,'X-Signature':'v1='+sig},110000);
 if(!ok||j.code!==0){
  let num=Number(j.code)||0;
  return {error:'API '+num,retry:[40001,50105].includes(num)};
 }
 const p=j.payload, url=new URL(p.claim_url);
 must(p.reference_id===b.ref&&p.chain_id===c.chain&&p.token_symbol===c.coin&&units(p.amount)===units(b.amount)&&id(p.claim_link_id)&&url.origin==='https://claim.allscale.io'&&!url.username&&!url.password&&url.pathname.length>1,'response');
 return {link:p.claim_link_id,url:await seal(e,url.href,b.ref)};
}
async function aggregate(e,d){
 const rows=await all(e,'SELECT amount,issue FROM events WHERE day=? LIMIT 501',d);
 const total=rows.length>500?'0':show(rows.reduce((sum,r)=>sum+units(r.amount),0n));
 return {qty:rows.length,total,issue:rows.length>500?'volume':rows.find(r=>r.issue)?.issue||''};
}
const CAP_CEILING='10000';
function validCap(v){
 try{return units(v)>0n&&units(v)<=units(CAP_CEILING)}catch{return false}
}
async function closeDay(e,c,s,d,now){
 if(await one(e,'SELECT 1 FROM batches WHERE day=?',d))return;
 const a=await aggregate(e,d);
 const live=s.start&&s.start<=d;
 let issue=a.issue;
 if(!issue&&(live||c.max)&&(!validCap(c.max)||units(a.total)>units(c.max)))issue='limit';
 if(!issue&&c.chain!==56&&units(a.total)%1000000000000n)issue='precision';
 let status=issue?'review':!a.qty?'empty':live?'queued':'preview';
 // AllScale scopes reference IDs to the authenticating store. Never switch
 // namespace after learning the ID or incorporate any API key into the reference.
 const ref='ds1-'+(c.store||'auto')+'-'+c.chain+'-'+c.coin+'-'+d;
 await run(e,`INSERT OR IGNORE INTO batches(day,ref,amount,qty,status,detail,created,due)
 SELECT ?,?,?,?,?,?,?,? FROM settings WHERE id=1 AND rev=? AND
 (?=501 OR (SELECT COUNT(*) FROM events WHERE day=?)=?)`,d,ref,a.total,a.qty,status,issue,now,['empty','queued'].includes(status)?0:now,s.rev,a.qty,d,a.qty);
}
async function fund(e,c,s,now){
 const b=await one(e,"SELECT * FROM batches WHERE status='queued' AND lease<=? ORDER BY day LIMIT 1",now);
 if(!b)return;
 // Never back-pay a paused, incomplete or stale day. Resume on the next full day only.
 if(!c.origin.startsWith('https://')||!s.start||s.start>b.day||b.day!==day(c,now-86400000)||b.tries>=3||!validCap(c.max)||units(b.amount)>units(c.max)){
  await run(e,"UPDATE batches SET status='review',detail='paused/stale',due=? WHERE day=? AND status='queued' AND lease<=?",now,b.day,now);return;
 }
 const lock=await run(e,`UPDATE batches SET lease=?,tries=tries+1 WHERE day=? AND status='queued' AND lease<=?
 AND EXISTS(SELECT 1 FROM settings WHERE id=1 AND rev=? AND start IS NOT NULL AND verified=1)`,now+240000,b.day,now,s.rev);
 if(!lock.meta.changes)return;
 let result;
 try{result=await create(e,c,b)}catch(err){result={error:err.safe||'unknown',retry:!err.safe}}
 if(result.error){
  const retry=result.retry&&b.tries<2;
  await run(e,"UPDATE batches SET status=?,detail=?,due=? WHERE day=? AND status='queued'",retry?'queued':'review',result.error,retry?0:now,b.day);
  return;
 }
 await e.DB.batch([
  stmt(e,"UPDATE batches SET link=?,url=?,status='ready',detail='',due=? WHERE day=? AND status='queued'",result.link,result.url,now,b.day),
  stmt(e,`UPDATE batches SET status=q.status,tx=q.tx,url=NULL FROM claims AS q WHERE batches.ref=q.ref AND batches.link=q.link AND batches.day=? AND batches.status='ready'`,b.day)
 ]);
}
async function deliver(e,c,now){
 const b=await one(e,'SELECT * FROM batches WHERE due>0 AND due<=? ORDER BY due LIMIT 1',now);
 if(!b)return;
 const taken=await run(e,'UPDATE batches SET due=? WHERE day=? AND due=? AND status=?',now+240000,b.day,b.due,b.status);
 if(!taken.meta.changes)return;
 const info=b.day+' · '+b.amount+' '+c.coin+' · '+networks[c.chain][1]+'\n'+b.ref+'\n';
 const title=({ready:b.reminder?'Reminder · pending':'Ready to claim',claimed:'Claim confirmed',expired:'Expired · reconcile refund',cancelled:'Cancelled · reconcile refund',review:'Manual review required',preview:'Preview only · no payout'})[b.status];
 let main=info+(b.tx?'Transaction: '+b.tx+'\n':b.detail?'Check: '+b.detail+'\n':'')+c.origin, second=main;
 if(b.status==='ready'){
  const code=await claimCode(e,b.ref);
  second=info+'Claim code: '+code+'\nOpen your saved Daily Settlement dashboard. Never share this code.';
  main=c.channel==='both'?info+'Open the claim link. Check the full wallet address and network. Code sent separately.\n'+await seal(e,b.url,b.ref,true):second;
 }
 const ok=!(await notify(e,c,title,main,second));
 const remind=ok&&b.status==='ready'&&!b.reminder;
 const next=ok?(remind?now+7200000:0):(b.attempts>=5?0:now+300000*2**b.attempts);
 await run(e,`UPDATE batches SET due=?,notice=?,attempts=?,reminder=? WHERE day=? AND status=? AND due=?`,next,ok?1:-1,ok?0:b.attempts+1,remind?1:b.reminder,b.day,b.status,now+240000);
}
async function tick(e,now){
 await init(e);
 const s=await setting(e);if(!s)return;
 const c=await config(e,s);
 await run(e,'UPDATE settings SET tick=? WHERE id=1',now);
 // A previous provider's verification must never enable a new delivery route.
 if(s.start&&!deliveryOK(e,c,s))return;
 const today=day(c,now),yday=day(c,now-86400000);
 const [h,m]=c.time.split(':').map(Number);
 if(now>=midnight(c,today)+(h*60+m)*60000)await closeDay(e,c,s,yday,now);
 await fund(e,c,s,now);
 if(deliveryOK(e,c,s))await deliver(e,c,now);
}
import {verifyAuthenticationResponse,verifyRegistrationResponse} from '@simplewebauthn/server';
const baseurl=b=>b64(b).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const unurl=s=>bytes(s.replaceAll('-','+').replaceAll('_','/'));
const fresh=()=>baseurl(crypto.getRandomValues(new Uint8Array(32)));
const legacy=s=>typeof s==='string'&&/^[!-~]{24,128}$/.test(s)&&new Set(s).size>=10;
// A public browser may prepare a credential. Only the Cloudflare operator can pin it.
// The deployment secret contains the pinned verifier and an independent random vault root.
function paired(e,origin){
 const raw=e.OWNER_PASSKEY?.trim();
 if(!raw)return null;
 const [v,host,id,pk,seed,extra]=raw.split('.');
 must(v==='v3'&&host&&id&&pk&&seed&&!extra&&/^[\w-]{43}$/.test(seed)&&raw.length<4096,'binding',503);
 const site=dec.decode(unurl(host));
 must(!origin||site===origin,'origin',403);
 return {DB:e.DB,gmailConnect:e.gmailConnect,EMAIL:e.EMAIL,MAIL_FROM:e.MAIL_FROM,ADMIN_KEY:legacy(e.ADMIN_KEY)?e.ADMIN_KEY:seed,owner:{site,id,pk},sessionKey:raw};
}
async function issueSession(e,origin,now){
 const expiry=now+900000;
 return expiry+'.'+b64(await mac(e.sessionKey,'owner:v3:'+origin+':'+expiry));
}
async function requireSession(e,origin,now,token){
 const [expiry,sig]=token.split('.');
 must(/^\d{13}\.[a-zA-Z0-9+/]{43}=$/.test(token)&&Number(expiry)>now&&Number(expiry)<=now+900000&&await crypto.subtle.verify('HMAC',await hkey(e.sessionKey),bytes(sig),utf.encode('owner:v3:'+origin+':'+expiry)),'access',401);
}
async function passkeys(r,env,now){
 const u=new URL(r.url),origin=u.origin,path=u.pathname,ctx=paired(env,origin);
 if(path==='/api/device'){
  return {paired:!!ctx};
 }
 const x=await r.json(),rp=u.hostname;
 if(path==='/api/enroll'){
  // This endpoint writes nothing. It cannot log in, set the owner or access merchant data.
  must(!ctx&&/^[\w-]{43}$/.test(x.challenge),'access',403);
  let info;
  try{
   const v=await verifyRegistrationResponse({response:x.credential,expectedChallenge:x.challenge,expectedOrigin:origin,expectedRPID:rp,requireUserVerification:true,supportedAlgorithmIDs:[-7]});
   if(v.verified)info=v.registrationInfo.credential;
  }catch{}
  must(info&&/^[\w-]+$/.test(info.id)&&info.id.length<1500,'passkey');
  return {pin:['v3',baseurl(utf.encode(origin)),info.id,baseurl(info.publicKey)].join('.')};
 }
 must(ctx,'binding',503);
 if(path==='/api/challenge'){
  const nonce=fresh(),expires=now+120000;
  const challenge=baseurl(await mac(ctx.sessionKey,'passkey:v3:'+origin+':'+nonce+':'+expires));
  return {nonce,expires,challenge,id:ctx.owner.id};
 }
 must(path==='/api/login','route',404);
 const {nonce,expires,credential}=x;
 must(/^[\w-]{43}$/.test(nonce)&&Number.isSafeInteger(expires)&&expires>now&&expires<=now+120000&&credential?.id===ctx.owner.id,'access',401);
 const expectedChallenge=baseurl(await mac(ctx.sessionKey,'passkey:v3:'+origin+':'+nonce+':'+expires));
 let verified=false;
 try{
  const result=await verifyAuthenticationResponse({response:credential,expectedChallenge,expectedOrigin:origin,expectedRPID:rp,credential:{id:ctx.owner.id,publicKey:unurl(ctx.owner.pk),counter:0},requireUserVerification:true});
  verified=result.verified&&result.authenticationInfo.userVerified;
 }catch{}
 must(verified,'access',401);
 await init(ctx);
 const [,used]=await ctx.DB.batch([stmt(ctx,'DELETE FROM consumed WHERE expires<=?',now),stmt(ctx,'INSERT OR IGNORE INTO consumed VALUES(?,?)',expectedChallenge,expires)]);
 must(used.meta.changes===1,'access',401);
 return {token:await issueSession(ctx,origin,now)};
}
async function ping(key,secret){
 const path='/v1/test/ping',ts=String(Math.floor(Date.now()/1000)),nonce=crypto.randomUUID();
 const sig=b64(await mac(secret,['GET',path,'',ts,nonce,await hash('')].join('\n')));
 try{
  const res=await fetch('https://openapi.allscale.io'+path,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(10000),headers:{'X-API-Key':key,'X-Nonce':nonce,'X-Timestamp':ts,'X-Signature':'v1='+sig}});
  if(res.status>=300&&res.status<400)return 'redirect';
  const j=await res.json();
  if(res.ok&&j.code===0&&j.payload?.pong==='ok')return 'ok';
  return [20001,20002,30001,30002,40001].includes(j.code)?String(j.code):'unknown';
 }catch{return 'unreachable'}
}
async function admin(r,e,now){
 const path=new URL(r.url).pathname;
 const origin=new URL(r.url).origin;
 const auth=r.headers.get('Authorization')||'';
 must(auth.startsWith('Bearer '),'access',401);
 await requireSession(e,origin,now,auth.slice(7));
 await init(e);
 const s=await setting(e),c=s?await config(e,s):null;
 if(c)must(origin===c.origin,'origin',403);
 const x=await r.json();
 if(path==='/api/check'){
  const k=String(x.key||c?.key||'').trim(),sk=String(x.secret||c?.secret||'').trim();
  const pk=String(x.payKey||c?.payKey||'').trim(),ps=String(x.paySecret||c?.paySecret||'').trim();
  must(k&&sk&&!!pk===!!ps&&[k,sk,pk,ps].every(a=>a.length<=512&&!/[\r\n]/.test(a)),'keys');
  const [checkout,payout]=await Promise.all([ping(k,sk),pk?ping(pk,ps):null]);
  return {checkout,payout};
 }
 if(path==='/api/detect'){
  const token=String(x.bot||'');
  must(/^\d+:[\w-]{15,}$/.test(token),'chat');
  const {ok,j}=await post('https://api.telegram.org/bot'+token+'/getUpdates','{}');
  const chats=[...new Set((j.result||[]).filter(v=>v.message?.chat?.type==='private'&&v.message.text==='/start'&&v.message.date>now/1000-900).map(v=>v.message.chat.id))];
  must(ok&&chats.length===1,'chat');return {chat:String(chats[0])};
 }
 if(path==='/api/ledger'){
  must(c&&/^\d{4}-\d{2}-\d{2}$/.test(x.day),'day');
  return {items:await all(e,'SELECT tx,amount,issue,at FROM events WHERE day=? ORDER BY at,tx LIMIT 501',x.day)};
 }
 if(path==='/api/state'){
  const mailIssue=mailSetup(e);
  if(!s)return {setup:true,mailIssue};
  const {key,secret,payKey,paySecret,brevo,from,mailSender,gmailPassword,bot,...safe}=c;
  safe.store=await payoutStore(e,c);
  const gmailCheck=c.channel==='gmail'?{pending:!!s.challenge&&s.expires>now&&s.tries<5,retryAt:s.sent+30001}:undefined;
  return {settings:safe,gmailCheck,mailIssue,capCeiling:CAP_CEILING,separate:!!payKey,hasReceipt:!!await one(e,"SELECT 1 FROM events WHERE issue='' LIMIT 1"),start:s.start,verified:deliveryOK(e,c,s)?1:0,tick:s.tick,rev:s.rev,now,
   current:await aggregate(e,day(c,now)),today:day(c,now),
   rows:await all(e,'SELECT day,amount,qty,status,detail,notice,tx FROM batches ORDER BY day DESC LIMIT 31'),
   pending:await all(e,"SELECT day,amount,notice FROM batches WHERE status='ready' ORDER BY day DESC LIMIT 50"),
   events:await all(e,'SELECT day,amount,issue,at FROM events ORDER BY rowid DESC LIMIT 6'),
   gaps:await all(e,'SELECT DISTINCT a.day FROM events a LEFT JOIN batches b ON a.day=b.day WHERE a.day<? AND b.day IS NULL LIMIT 15',day(c,now-86400000))};
 }
 if(path==='/api/save'){
  must(!s?.start,'pause_first',409);
  must(!await one(e,"SELECT 1 FROM batches WHERE status IN ('queued','ready')"),'pending',409);
  const next=validate({...x,origin},c);

  const vault=await seal(e,next,'settings');
  const changed=s?await run(e,'UPDATE settings SET vault=?,verified=0,challenge=NULL,rev=rev+1 WHERE id=1 AND rev=? AND start IS NULL AND NOT EXISTS(SELECT 1 FROM batches WHERE status IN (\'queued\',\'ready\'))',vault,x.rev):await run(e,'INSERT OR IGNORE INTO settings(id,vault) VALUES(1,?)',vault);
  must(changed.meta.changes,'stale',409);
  return {ok:true,rev:s?s.rev+1:0};
 }
 must(s,'setup',409);
 if(path==='/api/test'||path==='/api/verify')must(!s.start||deliveryOK(e,c,s),'pause_first',409);
 if(path==='/api/test'){
  if(x.gmailRev!==undefined||x.recipient!==undefined){
   must(c.channel==='gmail'&&x.gmailRev===s.rev&&x.recipient===c.to&&!s.start,'stale',409);
  }
  must(c.channel!=='later','delivery',409);
  const a=hex(crypto.getRandomValues(new Uint8Array(4))),b=c.channel==='both'?hex(crypto.getRandomValues(new Uint8Array(4))):a;
  if(usesMail(c))must(!mailSetup(e),mailSetup(e),409);
  const answer=await hash((a===b?a:a+b)+e.ADMIN_KEY+(usesMail(c)?'|mail:'+sender(e):''));
  const lock=await run(e,'UPDATE settings SET challenge=NULL,sent=?,tries=0 WHERE id=1 AND rev=? AND sent<?',now,s.rev,now-30000);
  must(lock.meta.changes,'wait',429);
  const issue=await notify(e,c,c.channel==='gmail'?'Gmail verification':'Connection test','Verification code: '+a+' · No funds moved.'+(c.channel==='gmail'?'\n\nEnter this code in Daily Settlement within 10 minutes. Never share it.\n请在 10 分钟内回到每日结算助手填写上方验证码，请勿转发。':''),'Verification code: '+b+' · No funds moved.');
  must(!issue,issue,502);
  const sent=await run(e,'UPDATE settings SET challenge=?,expires=? WHERE id=1 AND rev=? AND sent=?',answer,now+600000,s.rev,now);
  must(sent.meta.changes,'stale',409);
  return {ok:true};
 }
 if(path==='/api/verify'){
  if(x.rev!==undefined)must(x.rev===s.rev,'stale',409);
  if(usesMail(c))must(!mailSetup(e),mailSetup(e),409);
  const digest=await hash(String(x.code).toLowerCase().replace(/\s/g,'')+e.ADMIN_KEY+(usesMail(c)?'|mail:'+sender(e):''));
  const {brevo,from,...verified}=c;
  verified.mailSender=c.channel==='gmail'?c.gmail:usesMail(c)?sender(e):'';
  const vault=await seal(e,verified,'settings');
  const ok=await run(e,'UPDATE settings SET verified=1,vault=?,challenge=NULL,rev=rev+1 WHERE id=1 AND rev=? AND challenge=? AND expires>? AND tries<5',vault,s.rev,digest,now);
  if(!ok.meta.changes){await run(e,'UPDATE settings SET tries=tries+1 WHERE id=1');must(false,'code')}
 }else if(path==='/api/start'){
  must(origin.startsWith('https://'),'https',403);
  must(c.channel!=='later'&&x.confirm==='ENABLE LIVE PAYOUTS'&&deliveryOK(e,c,s)&&!s.start&&s.tick>now-1200000&&s.tick>0&&await one(e,"SELECT 1 FROM events WHERE issue=''"),'preflight',409);
  const max=typeof x.max==='string'?x.max.trim():'';
  must(validCap(max),'limit');
  const vault=await seal(e,{...c,max},'settings');
  const changed=await run(e,'UPDATE settings SET start=?,vault=?,rev=rev+1 WHERE id=1 AND verified=1 AND rev=? AND start IS NULL',day(c,now+86400000),vault,x.rev);
  must(changed.meta.changes,'stale',409);
 }else if(path==='/api/pause'){
  await run(e,'UPDATE settings SET start=NULL,rev=rev+1 WHERE id=1');
 }else if(path==='/api/open'){
  const b=await one(e,"SELECT * FROM batches WHERE day=? AND status='ready'",x.day);
  must(b,'not_pending',409);
  return {url:await seal(e,b.url,b.ref,true)};
 }else if(path==='/api/resend'){
  const result=await run(e,"UPDATE batches SET due=?,attempts=0 WHERE day=? AND (status='ready' OR notice=-1) AND (due=0 OR due>?) AND (? - created)>60000",now,x.day,now+240000,now);
  must(result.meta.changes,'wait',409);
 }else must(false,'route',404);
 return {ok:true};
}
const secure={'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-frame-options':'DENY','content-security-policy':"default-src 'none'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
async function handle(r,e,now=Date.now()){
 try{
  const u=new URL(r.url);
  must(u.protocol==='https:'||['127.0.0.1','localhost','[::1]'].includes(u.hostname),'https',403);
  if(r.method==='GET'&&u.pathname==='/')return new Response(UI,{headers:{...secure,'content-type':'text/html; charset=UTF-8'}});
  must(r.method==='POST'&&Number(r.headers.get('content-length')||0)<65536,'request');
  const owner=paired(e,u.origin);
  if(['/hooks/checkout','/hooks/claim'].includes(u.pathname)){
   const backend=owner||(legacy(e.ADMIN_KEY)?e:null);
   must(backend,'binding',503);
   await init(backend);await hook(r,backend,await config(backend,await setting(backend)),u.pathname==='/hooks/claim',now);
   return Response.json({ok:true},{headers:secure});
  }
  must(r.headers.get('Origin')===u.origin&&r.headers.get('Content-Type')==='application/json','origin',403);
  if(['/api/device','/api/enroll','/api/challenge','/api/login'].includes(u.pathname))
   return Response.json(await passkeys(r,e,now),{headers:secure});
  must(owner,'binding',503);
  return Response.json(await admin(r,owner,now),{headers:secure});
 }catch(err){
  return Response.json({error:err.safe||'service'},{status:err.status||503,headers:secure});
 }
}
export function makeWorker(gmailConnect){
 return {
  fetch(r,e){return handle(r,{...e,gmailConnect})},
  async scheduled(ctrl,e){const owner=paired({...e,gmailConnect});if(owner)await tick(owner,Date.now())}
 };
}

export {handle,tick,day,units,show};
