import {device} from './device.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Miniflare} from 'miniflare';
import {readFileSync} from 'node:fs';
import {createHash,createHmac,randomUUID} from 'node:crypto';
test('workerd + real D1 emulation, offline',async()=>{
 const base='https://local.test',key=randomUUID();
 const owner=device(base);
 const mf=new Miniflare({modules:true,script:readFileSync('worker.js','utf8'),compatibilityDate:'2026-05-14',bindings:{OWNER_PASSKEY:owner.pin,ADMIN_KEY:'11111111111111111111111111111111'},d1Databases:['DB'],outboundService:()=>new Response('denied',{status:403})});
 try{
 const opts=await (await mf.dispatchFetch(base+'/api/challenge',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:'{}'})).json();
 const login=await mf.dispatchFetch(base+'/api/login',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(owner.assertion(opts))});
 const {token}=await login.json();
 assert(token);
 const call=async(path,body={},k=token)=>{
 const r=await mf.dispatchFetch(base+'/api/'+path,{method:'POST',headers:{Authorization:'Bearer '+k,Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body)});return r.json()};
 assert.equal((await call('state',{},'c'.repeat(64))).error,'access');
 assert((await call('state')).setup);
 assert((await call('save',{name:'Runtime',chain:56,coin:'USDT',offset:0,time:'00:05',max:'50',key:'key',secret:'secret',channel:'tg',bot:'12345:fake_bot_value_123',chat:'123456'})).ok);
 const wid=randomUUID(),nonce=randomUUID(),ts=String(Math.floor(Date.now()/1000)),body=JSON.stringify({all_scale_transaction_id:'test',webhook_id:wid,status:20,coin_symbol:'USDT',chain_id:56,net_income_amount:'2.11'});
 const signature=createHmac('sha256','secret').update(['allscale:webhook:v1','POST','/hooks/checkout','',wid,ts,nonce,createHash('sha256').update(body).digest('hex')].join('\n')).digest('base64');
 const r=await mf.dispatchFetch(base+'/hooks/checkout',{method:'POST',headers:{'X-API-Key':'key','X-Webhook-Id':wid,'X-Webhook-Nonce':nonce,'X-Webhook-Timestamp':ts,'X-Webhook-Signature':'v1='+signature},body});
 assert.equal(r.status,200);const worker=await mf.getWorker();await worker.scheduled({cron:'*/5 * * * *'});
 const s=await call('state');assert(s.tick);assert.equal(s.current.total,'2.11');
 }finally{await mf.dispose()}
});
test('workerd validates provider signatures and refuses redirects without exposing keys',async()=>{
 const secret=randomUUID(),base='https://preview.test',calls=[];
 const {Response:MockResponse}=await import('miniflare');
 const owner=device(base);
 const mf=new Miniflare({modules:true,script:readFileSync('worker.js','utf8'),compatibilityDate:'2026-05-14',d1Databases:['DB'],bindings:{OWNER_PASSKEY:owner.pin},outboundService:r=>{
  const path=new URL(r.url).pathname;
  calls.push(path);
  if(path==='/v1/test/ping'){
   if(r.headers.get('X-API-Key')==='bounce')return new MockResponse('',{status:302,headers:{Location:'https://example.invalid/trap'}});
   const values=['GET',path,'',r.headers.get('X-Timestamp'),r.headers.get('X-Nonce'),createHash('sha256').update('').digest('hex')];
   const expected=createHmac('sha256','demo').update(values.join('\n')).digest('base64');
   return MockResponse.json(r.headers.get('X-Signature')==='v1='+expected?{code:0,payload:{pong:'ok'}}:{code:20002});
  }
  if(path.endsWith('/sendMessage'))return MockResponse.json({ok:true});
  throw Error('Unexpected request');
 }});
 try{
  let token='';
  async function call(path,x){
   const r=await mf.dispatchFetch(base+'/api/'+path,{method:'POST',headers:{Origin:base,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(x)});
   return r.json();
  }
  assert.equal((await call('login',{password:randomUUID()})).error,'access');
  token=(await call('login',owner.assertion(await call('challenge',{})))).token;
  assert.equal((await call('check',{key:'abc',secret:'demo'})).checkout,'ok');
  assert.equal((await call('check',{key:'abc',secret:'wrong'})).checkout,'20002');
  assert.equal((await call('check',{key:'bounce',secret:'demo'})).checkout,'redirect');
  assert((await call('save',{name:'Demo',chain:56,coin:'USDT',offset:480,time:'00:05',max:'10',key:'abc',secret:'demo',channel:'tg',bot:'1234:bot_example_12345',chat:'123456'})).ok);
  assert((await call('test',{})).ok);
  assert.equal(calls.length,4);
 }finally{await mf.dispose()}
});
test('Cloudflare native email binding accepts one test message in the local simulator only',async()=>{
 const base='https://mail.test',owner=device(base);
 const mf=new Miniflare({modules:true,script:readFileSync('worker.js','utf8'),compatibilityDate:'2026-05-14',bindings:{OWNER_PASSKEY:owner.pin,MAIL_FROM:'settlement@example.com'},d1Databases:['DB'],email:{send_email:[{name:'EMAIL',allowed_destination_addresses:['demo@example.org']}]},outboundService:()=>{throw Error('External fetch forbidden')}});
 try{
  let token='';
  async function call(path,x={}){
   const r=await mf.dispatchFetch(base+'/api/'+path,{method:'POST',headers:{Origin:base,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(x)});
   return r.json();
  }
  token=(await call('login',owner.assertion(await call('challenge')))).token;
  assert.equal((await call('state')).mailIssue,'');
  assert((await call('save',{chain:56,coin:'USDT',offset:0,time:'00:05',key:'abc',secret:'demo',channel:'mail',to:'demo@example.org'})).ok);
  assert.deepEqual(await call('test'),{ok:true});
  assert.equal((await call('state')).verified,0);
 }finally{await mf.dispose()}
});
