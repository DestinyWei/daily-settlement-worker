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
const base='https://example.test', conf={name:'Sample',store:'store_1',chain:56,coin:'USDT',time:'00:05',offset:480,max:'100',key:'in',secret:'demo-secret',payKey:'out',paySecret:'payout-secret',bot:'12345:fake_token_for_test',chat:'1234567',channel:'both',brevo:'email-fake',from:'sender@example.com',to:'recipient@example.com'};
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
  let answer=(f.mail[0]?.textContent?.split(' ')[2]||'')+(f.tg[0]?.text.match(/code: (\w+)/)?.[1]||'');
  await f.api('verify',{code:answer});
  await f.tick();assert.equal(await f.hook(),200);
  const s=await f.api('state');await f.api('start',{confirm:'ENABLE LIVE PAYOUTS',rev:s.rev});
  f.advance(86400000);await f.tick();assert.equal(f.calls.length,0);
 }
 };
 global.fetch=async(url,opts)=>{
  const p=JSON.parse(opts.body);
  if(url.includes('brevo.com')){f.mail.push(p);return Response.json(f.drop?{}:{messageId:'msg'})}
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
 assert(!f.mail.at(-1).textContent.includes(p.claim_code));assert(f.mail.at(-1).textContent.includes('fake-demo-url'));
 const state=await f.api('state'),d=state.rows[0].day;
 assert(!JSON.stringify(state).includes('fake-demo-url'));
 assert((await f.api('open',{day:d})).url.endsWith('fake-demo-url'));
 const body={store_id:conf.store,token_symbol:'USDT',claim_link_id:'link1',reference_id:p.reference_id,amount:p.amount,event:'claimed',claim_tx_hash:'0x'+'f'.repeat(64)};
 assert.equal(await f.hook({...body,amount:'1'},true),409);
 assert.equal(await f.hook(body,true),200);await f.tick();assert.equal((await f.api('state')).rows[0].status,'claimed');await f.api('open',{day:d},409);
 assert(f.mail.at(-1).textContent.includes(body.claim_tx_hash));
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
 assert(!f.mail.at(-1).textContent.includes('fake-demo-url'));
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
 assert.equal(await f.hook({store_id:conf.store,token_symbol:conf.coin,amount:p.amount,claim_link_id:'link1',reference_id:p.reference_id,event:'expired',refund_tx_hash:'0x'+'4'.repeat(64)},true),200);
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
