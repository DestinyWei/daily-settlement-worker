import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
const read=p=>readFileSync(p,'utf8');
import {device} from './device.js';
import {handle,tick,day,units,show} from '../src/worker.js';
function mockD1(){
 const db=new DatabaseSync(':memory:');
 return {db,prepare(q){let params=[];const p=()=>db.prepare(q);
 return {bind(...args){params=args;return this},first(){return p().get(...params)},all(){return {results:p().all(...params)}},run(){return {meta:p().run(...params)}}}},
 batch(stmts){db.exec('BEGIN');try{const rows=stmts.map(v=>v.run());db.exec('COMMIT');return rows}catch(err){db.exec('ROLLBACK');throw err}}
 };
}
const base='https://example.test', conf={name:'Sample',chain:56,coin:'USDT',time:'00:05',offset:480,max:'100',key:'in',secret:'demo-secret',payKey:'out',paySecret:'payout-secret',bot:'12345:fake_token_for_test',chat:'1234567',channel:'both',to:'recipient@example.com'};
const hash=s=>createHash('sha256').update(s).digest('hex'),sign=(s,v)=>'v1='+createHmac('sha256',s).update(v).digest('base64');
function setup(){
 const owner=device(base);let e={DB:mockD1(),ADMIN_KEY:randomUUID(),OWNER_PASSKEY:owner.pin},now=Date.parse('2026-06-09T01:05:00Z');
 const f={e,owner,calls:[],mail:[],tg:[],get now(){return now},advance(n){now+=n},tick(){return tick(e,now)},
 async api(path,x={},status=200){
  const headers={Origin:base,'Content-Type':'application/json'};
  const opts=await (await handle(new Request(base+'/api/challenge',{method:'POST',headers,body:'{}'}),e,now)).json();
  const login=await handle(new Request(base+'/api/login',{method:'POST',headers,body:JSON.stringify(owner.assertion(opts))}),e,now);
  const token=(await login.json()).token;
  const r=await handle(new Request(base+'/api/'+path,{method:'POST',headers:{Origin:base,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(x)}),e,now);
  const j=await r.json();assert.equal(r.status,status,path+' '+JSON.stringify(j));return j;
 },
 async hook(extra={},claim=false,tamper=false,wid=randomUUID(),nonce=randomUUID(),delay=0){
  const path=claim?'/hooks/claim':'/hooks/checkout',ts=String(Math.floor(now/1000)+delay);
  const payload={webhook_id:wid,status:20,all_scale_transaction_id:randomUUID(),net_income_amount:'1.000001',chain_id:56,coin_symbol:'USDT',...extra},body=JSON.stringify(payload);
  const digest=sign(claim?conf.paySecret:conf.secret,['allscale:webhook:v1','POST',path,'',wid,ts,nonce,hash(body)].join('\n'));
  return (await handle(new Request(base+path,{method:'POST',body:body+(tamper?' ':''),headers:{'X-API-Key':claim?conf.payKey:conf.key,'X-Webhook-Id':wid,'X-Webhook-Timestamp':ts,'X-Webhook-Nonce':nonce,'X-Webhook-Signature':digest}}),e,now)).status;
 },
 async arm(channel='both'){
  await f.api('save',{...conf,channel});await f.api('test');
  let answer=(f.mail[0]?.text?.split(' ')[2]||'')+(f.tg[0]?.text.match(/code: (\w+)/)?.[1]||'');
  await f.api('verify',{code:answer});
  await f.tick();assert.equal(await f.hook(),200);
  const s=await f.api('state');await f.api('start',{max:conf.max,confirm:'ENABLE LIVE PAYOUTS',rev:s.rev});
  f.advance(86400000);await f.tick();assert.equal(f.calls.length,0);
 }
 };
 e.MAIL_FROM='settlement@example.com';
 e.EMAIL={async send(message){f.mail.push(message);return f.drop?{}:{messageId:'msg'}}};
 global.fetch=async(url,opts)=>{
  const p=JSON.parse(opts.body);
  if(url.includes('api.telegram.org')){f.tg.push(p);return Response.json({ok:!f.drop})}
  assert.equal(url,'https://openapi.allscale.io/v1/claim_link_auto_payouts');
  const h=opts.headers;
  const sig=sign(conf.paySecret,['POST','/v1/claim_link_auto_payouts','',h['X-Timestamp'],h['X-Nonce'],hash(opts.body)].join('\n'));
  f.sig=sig===h['X-Signature']&&h['X-API-Key']==='out';
  f.calls.push(p);
  if(f.timeout)throw Error('timeout');
  if(f.denied)return Response.json({code:50104},{status:403});
  return Response.json({code:0,payload:{reference_id:p.reference_id,amount:p.amount,token_symbol:'USDT',chain_id:56,claim_link_id:'link1',claim_url:'https://claim.allscale.io/fake-demo-url'}});
 };
 return f;
}
test('exact decimal arithmetic and date',()=>{
 assert.equal(show(units('0.100000000000000001')+units('0.2')),'0.300000000000000001');
 for(let bad of ['1e-5','+1','-1','1.1234567890123456789',0.2])assert.throws(()=>units(bad));
 assert.equal(day(conf,Date.parse('2026-01-31T16:00Z')),'2026-02-01');
});
test('identity and replay protection',async()=>{
 const f=setup();await f.api('save',conf);
 assert.equal(await f.hook({},false,true),401);
 assert.equal(await f.hook({},false,false,'a','n1',301),401);
 assert.equal(await f.hook({},false,false,'a','n1'),200);
 assert.equal(await f.hook({},false,false,'a','n1'),200);
 assert.equal(await f.hook({},false,false,'b','n1'),409);
 const s=await f.api('state');assert.equal(s.current.qty,1);
 assert(!JSON.stringify(s).includes('demo-secret'));
 assert(!JSON.stringify(f.e.DB.db.prepare('SELECT * FROM settings').get()).includes('demo-secret'));
 await f.api('save',{...conf,store:'store_2',rev:0},409);
 await f.api('save',{...conf,rev:0});await f.api('start',{rev:1,confirm:'ENABLE LIVE PAYOUTS'},409);
});
test('preview never funds',async()=>{
 const f=setup();await f.api('save',conf);await f.hook();f.advance(86400000);await f.tick();
 assert.equal((await f.api('state')).rows[0].status,'preview');assert.equal(f.calls.length,0);
});
test('live → duplicate checkout → concurrent cron → link and code → signed receipt',async()=>{
 const f=setup();await f.arm();let tx={all_scale_transaction_id:'one'};
 await f.hook(tx);await f.hook(tx);await f.hook({net_income_amount:'0.12'});
 f.advance(86400000);await Promise.all([f.tick(),f.tick()]);
 assert(f.sig);assert.equal(f.calls.length,1);
 const p=f.calls[0];assert.equal(p.amount,'1.120001');assert.equal(p.chain,6);assert.equal(p.stable_coin,1);
 assert(f.tg.at(-1).text.includes(p.claim_code));assert(!f.tg.at(-1).text.includes('fake-demo-url'));
 assert(!f.mail.at(-1).text.includes(p.claim_code));assert(f.mail.at(-1).text.includes('fake-demo-url'));
 const state=await f.api('state'),d=state.rows[0].day;
 assert(!JSON.stringify(state).includes('fake-demo-url'));
 assert((await f.api('open',{day:d})).url.endsWith('fake-demo-url'));
 const body={store_id:'store_1',token_symbol:'USDT',claim_link_id:'link1',reference_id:p.reference_id,amount:p.amount,event:'claimed',claim_tx_hash:'0x'+'f'.repeat(64)};
 assert.equal(await f.hook({...body,amount:'1'},true),409);
 assert.equal(await f.hook(body,true),200);await f.tick();assert.equal((await f.api('state')).rows[0].status,'claimed');await f.api('open',{day:d},409);
 assert(f.mail.at(-1).text.includes(body.claim_tx_hash));
});
test('safety holds',async()=>{
 for(let x of [{status:1},{net_income_amount:null},{chain_id:1},{net_income_amount:'101'}]){
 const f=setup();await f.arm();await f.hook(x);f.advance(86400000);await f.tick();
 assert.equal(f.calls.length,0);assert.equal((await f.api('state')).rows[0].status,'review')}
});
test('partial outage retries exact reference and code; pause blocks new batches',async()=>{
 const f=setup();await f.arm('tg');await f.hook();f.advance(86400000);
 f.timeout=true;await f.tick();f.timeout=false;f.advance(300000);await f.tick();
 assert.equal(f.calls.length,2);assert.deepEqual(f.calls[0],f.calls[1]);assert(!f.tg.at(-1).text.includes('fake-demo-url'));
 await f.api('pause');await f.hook();f.advance(86400000);await f.tick();assert.equal(f.calls.length,2);
});
test('failed email delivery retries notification only',async()=>{
 const f=setup();await f.arm('mail');await f.hook();f.advance(86400000);f.drop=true;await f.tick();
 assert.equal((await f.api('state')).rows[0].notice,-1);
 f.advance(300000);f.drop=false;await f.tick();assert.equal(f.calls.length,1);
 assert.equal((await f.api('state')).rows[0].notice,1);
 assert(!f.mail.at(-1).text.includes('fake-demo-url'));
});
test('disabled live API holds for review',async()=>{
 const f=setup();await f.arm();await f.hook();f.advance(86400000);f.denied=true;await f.tick();await f.tick();
 assert.equal(f.calls.length,1);assert.equal((await f.api('state')).rows[0].detail,'API 50104');
});
test('ledger export, notification reminder, confirmed refund never re-issues',async()=>{
 const f=setup();await f.arm('tg');await f.hook({all_scale_transaction_id:'test-1'});f.advance(86400000);await f.tick();
 const d=(await f.api('state')).pending[0].day;
 const ledger=await f.api('ledger',{day:d});assert.equal(ledger.items[0].tx,'test-1');assert.equal(ledger.items[0].amount,'1.000001');
 const old=f.tg.length;f.advance(7200000);await f.tick();assert.equal(f.tg.length,old+1);
 const p=f.calls[0];
 assert.equal(await f.hook({store_id:'store_1',token_symbol:conf.coin,amount:p.amount,claim_link_id:'link1',reference_id:p.reference_id,event:'expired',refund_tx_hash:'0x'+'4'.repeat(64)},true),200);
 await f.tick();assert.equal(f.calls.length,1);assert.equal((await f.api('state')).pending.length,0);assert.equal((await f.api('state')).rows[0].status,'expired');
});
test('late callback arrives after midnight, missed day never back-paid',async()=>{
 const f=setup();await f.arm();await f.hook();f.advance(172800000);await f.tick();
 assert.equal(f.calls.length,0);assert.equal((await f.api('state')).gaps.length,1);
});
test('501 receipts are held, not truncated and funded',async()=>{
 const f=setup();await f.arm();
 const p=f.e.DB.db.prepare("INSERT INTO events VALUES(?,?,?,?,?,?,?)");
 for(let i=0;i<501;i++)p.run('w'+i,'n'+i,'t'+i,day(conf,f.now),'0.0001','',f.now);
 f.advance(86400000);await f.tick();assert.equal(f.calls.length,0);assert.equal((await f.api('state')).rows[0].detail,'volume');
});
test('no unauthenticated setup, sessions expire and are scoped to one origin',async()=>{
 const f=setup();
 const post=(origin,path,x,token='')=>handle(new Request(origin+'/api/'+path,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(x)}),f.e,f.now);
 assert.equal((await post(base,'save',conf)).status,401);
 const opts=await (await post(base,'challenge',{})).json();
 const proof=f.owner.assertion(opts);
 assert.equal((await post(base,'login',f.owner.assertion(opts,1))).status,401);
 assert.equal((await post(base,'login',device(base).assertion(opts))).status,401);
 const {token}=await (await post(base,'login',proof)).json();
 assert(token);
 assert.equal((await post(base,'login',proof)).status,401);
 assert.equal((await post('https://second.test','state',{},token)).status,403);
 f.advance(900000);assert.equal((await post(base,'state',{},token)).status,401);
 delete f.e.OWNER_PASSKEY;assert.equal((await post(base,'login',{password:'weak'})).status,503);
});
test('preview works before choosing a notification service',async()=>{
 const f=setup();await f.api('save',{...conf,channel:'later'});
 await f.hook();f.advance(86400000);await f.tick();
 assert.equal((await f.api('state')).rows[0].status,'preview');
 await f.api('test',{},409);await f.api('start',{confirm:'ENABLE LIVE PAYOUTS',rev:0},409);
 assert.equal(f.calls.length+f.mail.length+f.tg.length,0);
});
test('signed first callback pins only a known link, retains key scope across edits and later dates',async()=>{
 const f=setup();
 await f.api('save',{...conf,store:'untrusted'},409);
 await f.arm();await f.hook();f.advance(86400000);await f.tick();
 const p=f.calls[0];
 assert.match(p.reference_id,/^ds1-auto-56-USDT-/);
 const body={store_id:'merchant-A',token_symbol:'USDT',claim_link_id:'link1',reference_id:p.reference_id,amount:p.amount,event:'claimed',claim_tx_hash:'0x'+'7'.repeat(64)};
 assert.equal(await f.hook(body,true,true),401);
 for(const bad of [{store_id:null},{batch_id:'batch'},{amount:'0.5'},{token_symbol:'USDC'},{claim_link_id:'other'},{reference_id:'ds1-unknown'}]){
  assert.notEqual(await f.hook({...body,...bad},true),200);
 }
 assert.equal((await f.api('state')).settings.store,null);
 const db=f.e.DB.db;
 db.exec("UPDATE batches SET link=NULL,status='queued' WHERE link='link1'");
 assert.equal(await f.hook(body,true),409);
 assert.equal((await f.api('state')).settings.store,null);
 db.exec("UPDATE batches SET link='link1',status='ready' WHERE status='queued'");
 assert.equal(await f.hook(body,true),200);
 assert.equal((await f.api('state')).settings.store,'merchant-A');
 assert(!db.prepare('SELECT vault FROM payout_store').get().vault.includes('merchant-A'));
 await f.hook();f.advance(86400000);await f.tick();
 const p2=f.calls[1];assert.match(p2.reference_id,/^ds1-auto-56-USDT-/);
 assert.equal(await f.hook({...body,reference_id:p2.reference_id,store_id:'merchant-B'},true),409);
 assert.equal((await f.api('state')).rows[0].status,'ready');
 assert.equal(await f.hook({...body,reference_id:p2.reference_id},true),200);
 await f.api('pause');
 const s=await f.api('state');
 await f.api('save',{...conf,rev:s.rev,name:'New name'});
 assert.equal((await f.api('state')).settings.store,'merchant-A');
});
test('concurrent conflicting first callbacks may only bind one store',async()=>{
 const f=setup();await f.arm();await f.hook();f.advance(86400000);await f.tick();
 const p=f.calls[0],body={token_symbol:'USDT',claim_link_id:'link1',reference_id:p.reference_id,amount:p.amount,event:'claimed',claim_tx_hash:'0x'+'6'.repeat(64)};
 const status=await Promise.all(['one','two'].map(store_id=>f.hook({...body,store_id},true)));
 assert.deepEqual(status.slice().sort(),[200,409]);
 assert.equal((await f.api('state')).settings.store,['one','two'][status.indexOf(200)]);
});
test('existing encrypted manual store stays locked and keeps legacy reference format',async()=>{
 const f=setup();await f.api('save',conf);
 const db=f.e.DB.db;
 // Emulate the persisted v3 settings from before automatic binding.
 const key=await crypto.subtle.importKey('raw',createHmac('sha256',f.e.ADMIN_KEY).update('settlement-v1:vault').digest(),'AES-GCM',false,['encrypt']);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const vault=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:Buffer.from('settings')},key,Buffer.from(JSON.stringify({...conf,store:'legacy_123',origin:base})));
 db.prepare('UPDATE settings SET vault=?').run(Buffer.from(iv).toString('base64')+'.'+Buffer.from(vault).toString('base64'));
 await f.api('save',{...conf,rev:0});
 assert.equal((await f.api('state')).settings.store,'legacy_123');
 assert.equal((await f.api('state')).settings.max,'100');
 await f.hook();f.advance(86400000);await f.tick();
 const b=db.prepare("SELECT * FROM batches WHERE status='preview'").get();
 assert.match(b.ref,/^ds1-legacy_123-56-USDT-/);
 db.exec("UPDATE batches SET status='ready',link='link1'");
 const body={store_id:'wrong',token_symbol:'USDT',claim_link_id:'link1',reference_id:b.ref,amount:b.amount,event:'claimed',claim_tx_hash:'0x'+'7'.repeat(64)};
 assert.equal(await f.hook(body,true),409);
 assert.equal(await f.hook({...body,store_id:'legacy_123'},true),200);
 assert.equal(db.prepare('SELECT count(*) AS n FROM payout_store').get().n,0);
});
test('preview omits store and cap; live requires an explicit bounded amount even on resume',async()=>{
 const f=setup(), draft={...conf,name:'',max:undefined};
 await f.api('save',draft);
 const s=await f.api('state');
 assert.equal(s.settings.name,'Daily Settlement');
 assert.equal(s.settings.store,null);assert.equal(s.settings.max,'');assert.equal(s.capCeiling,'10000');
 await f.api('test');await f.api('verify',{code:f.mail[0].text.split(' ')[2]+f.tg[0].text.match(/code: (\w+)/)[1]});
 await f.tick();await f.hook({net_income_amount:'200000'});f.advance(86400000);await f.tick();
 assert.equal((await f.api('state')).rows[0].status,'preview');
 const start={confirm:'ENABLE LIVE PAYOUTS',rev:(await f.api('state')).rev};
 for(const max of [undefined,'','0','-3','0.0000000000000000001','NaN','1e4','10000.000000000000000001','1000000']){
  assert.equal((await f.api('start',{...start,max},400)).error,'limit');
 }
 assert.equal((await f.api('state')).start,null);assert.equal(f.calls.length,0);
 await f.api('start',{...start,max:'10000'});
 assert.equal((await f.api('state')).settings.max,'10000');
 await f.api('pause');
 const paused=await f.api('state');
 await f.api('start',{...start,rev:paused.rev},400);
 await f.api('save',{...draft,rev:paused.rev});
 assert.equal((await f.api('state')).settings.max,'10000');
});
test('Cloudflare email accepts one Gmail recipient and ignores sender credentials in the form',async()=>{
 const f=setup();
 const to='sample.operator+preview@gmail.com';
 for(const to of ['','bad','a@gmail.com,b@gmail.com','a@gmail.com\r\nbcc:a@test.org','a@gmail.com;test@gmail.com']){
  await f.api('save',{...conf,channel:'mail',to},400);
 }
 await f.api('save',{...conf,channel:'mail',to,from:'forged@example.org',brevo:'unused'});
 const state=await f.api('state');
 assert.equal(state.mailIssue,'');assert.equal(state.settings.to,to);
 assert(!('from' in state.settings));assert(!('brevo' in state.settings));
 assert.equal(f.mail.length,0);
 await f.api('test');
 const m=f.mail[0];
 assert.equal(m.from,'settlement@example.com');assert.equal(m.to,to);
 assert(!m.text.includes(conf.secret));assert(!m.text.includes(conf.paySecret));
 assert.equal(f.tg.length+f.calls.length,0);
 await f.api('verify',{code:m.text.split(' ')[2]});
 assert.equal((await f.api('state')).verified,1);
 f.e.MAIL_FROM='other@example.net';
 assert.equal((await f.api('state')).verified,0);
});
test('missing sender, binding, or unverified mailbox permits preview but never verifies',async()=>{
 for(const issue of ['mail_sender','mail_binding','mail_recipient','delivery']){
  const f=setup();
  if(issue==='mail_sender')f.e.MAIL_FROM='cannot-send@gmail.com';
  if(issue==='mail_binding')delete f.e.EMAIL;
  if(issue==='mail_recipient')f.e.EMAIL.send=async()=>{throw Object.assign(Error('private'),{code:'E_RECIPIENT_NOT_ALLOWED'})};
  if(issue==='delivery')f.drop=true;
  await f.api('save',{...conf,channel:'mail'});
  const j=await f.api('test',{},['mail_sender','mail_binding'].includes(issue)?409:502);
  assert.deepEqual(j,{error:issue});
  assert.equal((await f.api('state')).verified,0);
  await f.hook();f.advance(86400000);await f.tick();
  assert.equal((await f.api('state')).rows[0].status,'preview');assert.equal(f.calls.length,0);
 }
});
test('changing sender between test and verification invalidates challenge; live stops without binding',async()=>{
 const f=setup();
 await f.api('save',{...conf,channel:'mail'});await f.api('test');
 f.e.MAIL_FROM='other@example.com';
 await f.api('verify',{code:f.mail[0].text.split(' ')[2]},400);
 const g=setup();await g.arm('mail');await g.hook();g.advance(86400000);
 delete g.e.EMAIL;await g.tick();assert.equal(g.calls.length,0);
 assert.equal((await g.api('state')).verified,0);
});
const gmailConfig={...conf,channel:'gmail',gmail:'operator@example.org',gmailPassword:'abcd efgh ijkl mnop'};
function simulatedGmail(f,fail=''){
 delete f.e.EMAIL;delete f.e.MAIL_FROM;
 const messages=[];
 f.e.gmailConnect=(target,options)=>{
  assert.deepEqual(target,{hostname:'smtp.gmail.com',port:465});
  assert.deepEqual(options,{secureTransport:'on'});
  let ctrl,stage=0;
  const push=line=>ctrl.enqueue(new TextEncoder().encode(line+'\r\n'));
  const readable=new ReadableStream({start(x){ctrl=x;push('220 smtp.gmail.com mock')}});
  const writable=new WritableStream({write(chunk){
   const line=new TextDecoder().decode(chunk);
   if(line.startsWith('QUIT'))return;
   if(stage===0){
    assert.match(line,/^EHLO /);ctrl.enqueue(new TextEncoder().encode('250-mock\r\n250-AU'));push('TH LOGIN PLAIN\r\n250 OK');
   }else if(stage===1){
    assert(line.startsWith('AUTH PLAIN '));
    assert(atob(line.slice(11).trim())==='\0operator@example.org\0abcdefghijklmnop');
    push(fail==='auth'?'535 invalid password':'235 OK');
   }else if(stage===2){
    assert.equal(line,'MAIL FROM:<operator@example.org>\r\n');push('250 OK');
   }else if(stage===3){
    assert.match(line,/^RCPT TO:<[a-z]+@example.org>\r\n$/);push(fail==='busy'?'421 busy':'250 OK');
   }else if(stage===4){
    assert.equal(line,'DATA\r\n');push('354 Ready');
   }else{
    assert(line.endsWith('\r\n.\r\n'));
    const [headers,encoded]=line.split('\r\n\r\n');
    messages.push({headers,body:Buffer.from(encoded.split('\r\n.')[0],'base64').toString('utf8')});push('250 Queued');
   }
   stage++;
  }});
  return {opened:Promise.resolve(),closed:Promise.resolve(),readable,writable,async close(){ctrl.close()}};
 };
 return messages;
}
test('Gmail self-delivery, signed scheduled receipt and encrypted credential storage',async()=>{
 const f=setup(),messages=simulatedGmail(f);
 await f.api('save',gmailConfig);
 assert.equal(messages.length,0);
 let s=await f.api('state');
 assert.equal(s.settings.to,gmailConfig.gmail);
 assert(!('gmailPassword' in s.settings));
 assert(!JSON.stringify(f.e.DB.db.prepare('SELECT * FROM settings').get()).includes('abcdefghijklmnop'));
 await f.api('test');assert.equal(messages.length,1);
 assert(messages[0].headers.includes('To: <operator@example.org>'));
 const code=messages[0].body.split(' ')[2];
 await f.api('verify',{code});
 s=await f.api('state');assert.equal(s.verified,1);
 await f.tick();await f.hook();await f.api('start',{max:'100',confirm:'ENABLE LIVE PAYOUTS',rev:s.rev});
 f.advance(86400000);await f.tick();await f.hook();f.advance(86400000);await f.tick();
 assert.equal(f.calls.length,1);
 assert(messages.at(-1).body.includes(f.calls[0].claim_code));
 assert(!messages.at(-1).body.includes('fake-demo-url'));
 assert(!JSON.stringify(messages).includes('abcdefghijklmnop'));
 assert(!JSON.stringify(await f.api('state')).includes('abcdefghijklmnop'));
});
test('Gmail alternate address, validation, blank edits, switching accounts and dropping credentials',async()=>{
 const f=setup(),messages=simulatedGmail(f);
 for(const bad of [{gmailPassword:'short'},{gmail:'bad'},{gmailTo:'a@example.org\r\nBcc:other@test.org'},{gmailTo:'a@example.org,b@example.org'}]){
  await f.api('save',{...gmailConfig,...bad},400);
 }
 await f.api('save',{...gmailConfig,gmailTo:'other@example.org'});
 await f.api('test');assert(messages[0].headers.includes('To: <other@example.org>'));
 await f.api('verify',{code:messages[0].body.split(' ')[2]});
 const s=await f.api('state'),edit={...gmailConfig,rev:s.rev,gmailPassword:''};
 await f.api('save',{...edit,gmail:'new@example.org'},400);
 await f.api('save',edit);assert.equal((await f.api('state')).verified,0);
 f.advance(32000);await f.api('test');assert.equal(messages.length,2);
 assert(messages[1].headers.includes('To: <operator@example.org>'));
 await f.api('save',{...conf,channel:'later',rev:(await f.api('state')).rev});
 assert.equal((await f.api('state')).settings.gmail,undefined);
 await f.api('save',{...edit,rev:(await f.api('state')).rev},400);
});
test('Gmail failure never verifies or falls back to another channel',async()=>{
 for(const issue of ['auth','busy']){
  const f=setup(),m=simulatedGmail(f,issue);
  await f.api('save',gmailConfig);
  const result=await f.api('test',{},502);
  assert.deepEqual(result,{error:'gmail_'+issue});
  assert.equal(m.length+f.mail.length+f.tg.length+f.calls.length,0);
  assert.equal((await f.api('state')).verified,0);
 }
});
test('Gmail wizard sends only to the saved recipient and revision, then stays in preview',async()=>{
 const f=setup(),messages=simulatedGmail(f);
 const {rev}=await f.api('save',gmailConfig),req={gmailRev:rev,recipient:gmailConfig.gmail};
 const before=await f.api('state');
 assert.equal(before.rev,rev);assert.equal(before.gmailCheck.pending,false);
 await f.api('test',{...req,gmailRev:rev+1},409);
 await f.api('test',{...req,recipient:'other@example.org'},409);
 assert.equal(messages.length,0);
 await f.api('test',req);
 assert.deepEqual((await f.api('state')).gmailCheck,{pending:true,retryAt:f.now+30001});
 await f.api('test',req,429);
 assert.equal(messages.length,1);
 const code=messages[0].body.split(' ')[2];
 assert.match(code,/^[a-f0-9]{8}$/);
 await f.api('verify',{code,rev:rev+1},409);
 await f.api('verify',{code:code.toUpperCase(),rev});
 const s=await f.api('state');
 assert.equal(s.gmailCheck.pending,false);assert.equal(s.verified,1);assert(!s.start);
 assert.equal(f.calls.length,0);
});
test('Gmail wizard handles expired and exhausted codes and allows resend',async()=>{
 const f=setup(),messages=simulatedGmail(f);
 const {rev}=await f.api('save',gmailConfig),req={gmailRev:rev,recipient:gmailConfig.gmail};
 await f.api('test',req);
 f.advance(600001);
 assert.equal((await f.api('state')).gmailCheck.pending,false);
 await f.api('verify',{code:messages[0].body.split(' ')[2],rev},400);
 await f.api('test',req);
 for(let i=0;i<5;i++)await f.api('verify',{code:'invalid',rev},400);
 assert.equal((await f.api('state')).gmailCheck.pending,false);
 await f.api('verify',{code:messages[1].body.split(' ')[2],rev},400);
 f.advance(31000);
 await f.api('test',req);
 await f.api('verify',{code:messages[2].body.split(' ')[2],rev});
 assert.equal((await f.api('state')).verified,1);
 assert.equal(f.calls.length,0);
});
