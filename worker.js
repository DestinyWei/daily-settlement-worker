// Generated with node build.mjs. Single ES module, no runtime packages.
const UI="<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Daily Settlement</title>\n<style>\n*{box-sizing:border-box}body{margin:0;background:#f4f6f3;color:#153931;font:15px/1.56 system-ui,-apple-system,sans-serif}header,main,footer{width:min(970px,92%);margin:auto}header,.line,.brand,nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}header{padding:20px 0;margin-bottom:28px;border-bottom:1px solid #d6ded8}.brand{font-weight:730;letter-spacing:-.6px;font-size:19px}.logo{display:grid;place-items:center;background:#075848;color:white;width:36px;height:36px;border-radius:11px;font-size:24px}\nsection{border-radius:18px;border:1px solid #dce4de;padding:24px;background:white;margin-bottom:18px}h1,h2,p{margin:0 0 12px}h1{font-size:30px;letter-spacing:-1px;line-height:1.25}h2{font-size:19px;letter-spacing:-.35px}p,small,footer{color:#566e64}footer{font-size:13px;padding:8px 0 36px}.tag{font-weight:700;font-size:12px;letter-spacing:.7px;color:#00654c;background:#daf3e8;border-radius:7px;padding:5px 9px;display:inline-block;margin-bottom:13px}\nbutton,input,select{font:inherit;border-radius:9px;padding:11px 13px;border:1px solid #cdd9d2;min-width:0;max-width:100%;background:white;color:inherit}input,select{display:block;margin-top:6px;width:100%;font-weight:400}button{cursor:pointer;background:#006950;color:white;border-color:#006950;font-weight:620}button.alt{background:#fff;color:#105b4a;border-color:#cdd9d2;font-size:14px;padding:8px 13px}button:disabled{opacity:.5;cursor:wait}button:hover{filter:brightness(.95)}\nlabel{display:block;font-weight:590;font-size:14px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:17px 22px;margin:12px 0 22px}.grid>*{min-width:0}.login{max-width:475px;margin:9vh auto;padding:34px;box-shadow:0 18px 55px #2239290a}.login button{width:100%;margin-top:22px}.warn{background:#fff3da;color:#72490d;border-radius:11px;padding:14px;font-size:14px;margin:12px 0}.hero{background:#0c493d;color:white}.hero p,.hero small{color:#d4e6de}.hero h1{font-size:36px}.muted{font-size:13px;color:#597066}.box{background:#f1f6f3;border-radius:10px;padding:12px 15px;margin:10px 0;overflow-wrap:anywhere}code{font-size:13px;word-break:break-all}.item{padding:13px 0;border-top:1px solid #e1e7e2;overflow-wrap:anywhere}.item>*{max-width:100%}.item:first-of-type{border:0}.wide{grid-column:1/-1}summary{cursor:pointer;font-weight:640}details[open] summary{margin-bottom:14px}#toast:empty{display:none}#toast{position:fixed;z-index:2;bottom:20px;left:50%;transform:translateX(-50%);background:#102f29;color:white;padding:13px 20px;border-radius:10px;width:max-content;max-width:90%}a{color:#006950}#ack{width:auto;display:inline;margin-right:5px}\n@media(max-width:650px){.grid{grid-template-columns:1fr;gap:14px}section,.login{padding:18px}h1{font-size:25px}.hero h1{font-size:28px}header{margin-bottom:15px}.login{margin-top:6vh}.brand{font-size:17px}.logo{width:30px;height:30px}button{font-size:14px}}\n\n#config{max-width:730px;margin:24px auto}#bar{display:flex;gap:14px;margin:0 0 24px}#bar>div{flex:1;color:#657a71;border-top:3px solid #d3ded7;padding-top:11px;font-size:14px;font-weight:600}#bar .active{color:#00664f;border-color:#008569}#bar b{font-size:13px;display:inline-grid;place-items:center;min-width:24px;height:24px;border-radius:50%;background:#e4ebe7;margin-right:4px}#bar .active b{color:white;background:#00664f}#config section{padding:30px}#config h1{font-size:26px}#config .grid{margin-top:22px}.end{margin-top:24px;border-top:1px solid #e2e9e6;padding-top:20px}#checkResult:empty{display:none}#config summary{font-size:14px;color:#126650}#config .warn{margin-top:24px}section[hidden]{display:none}\n@media(max-width:590px){#bar{gap:5px}#bar>div{font-size:12px}#bar b{display:none}#config section{padding:19px}#config .end button{flex:1}}\n</style>\n<header><div class=\"brand\"><div class=\"logo\">↻</div>Daily Settlement</div><nav id=\"nav\"></nav></header><main></main><footer></footer><div id=\"toast\" role=\"status\"></div>\n<script>\nlet step=0;let key='',data=null,edit=false,zh=navigator.language.startsWith('zh'),timer;\nconst $=s=>document.querySelector(s),t=(a,b)=>zh?a:b,esc=s=>String(s??'').replace(/[&<>\"']/g,c=>'&#'+c.charCodeAt(0)+';');\nconst btn=(a,label,primary=false)=>'<button type=\"button\" '+(primary?'':'class=\"alt\"')+' data-action=\"'+a+'\">'+label+'</button>';\nfunction toast(v){$('#toast').textContent=v;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',6200)}\nasync function api(name,body={}){\n const r=await fetch('/api/'+name,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)});\n const j=await r.json();if(r.status===401&&name!=='login'){key='';data=null;edit=false;render();throw Error(t('登录已过期，请重新登录','Session expired. Please sign in again.'))}if(!r.ok)throw Error(j.error||r.status);return j;\n}\nasync function load(){data=await api('state');edit=false;render()}\nfunction field(id,title,value='',type='text',hint='',optional=false){\n return '<label>'+title+'<input autocomplete=\"off\" name=\"'+id+'\" type=\"'+type+'\" value=\"'+esc(value)+'\" placeholder=\"'+esc(hint)+'\" '+(optional?'':'required')+'></label>';\n}\nfunction select(id,title,opts,v){\n return '<label>'+title+'<select name=\"'+id+'\">'+opts.map(([x,y])=>'<option value=\"'+x+'\" '+(String(x)===String(v)?'selected':'')+'>'+y+'</option>').join('')+'</select></label>';\n}\nconst channels=()=>[['later',t('稍后设置 · 仅试算','Decide later · preview only')],['tg',t('仅 Telegram · 最省事','Telegram only · easiest')],['mail',t('仅邮件 · Brevo','Email only · Brevo')],['both',t('邮件链接 + Telegram 领取码','Email link + Telegram code')]];\nconst stamp=ms=>ms?new Date(ms).toLocaleString():t('等待首次触发','Awaiting first run');\nfunction form(){\n const c=data.settings||{chain:56,coin:'USDT',offset:-new Date().getTimezoneOffset(),time:'00:05',channel:'later'};\n const sec=(id,title)=>field(id,title,'','password',data.settings?t('留空沿用原值','Blank keeps current value'):'',!!data.settings||!['key','secret'].includes(id));\n const off=Array.from({length:105},(_,i)=>i*15-720).map(x=>[x,'UTC'+(x>=0?'+':'−')+String(Math.floor(Math.abs(x)/60)).padStart(2,'0')+':'+String(Math.abs(x)%60).padStart(2,'0')]);\n return '<form id=\"config\"><section><h1>'+t('连接一家店铺','Connect one store')+'</h1><p>'+t('按收到确认回调的日期汇总。首次保存后，店铺 ID、币种、网络和固定时差将锁定。','Totals use the date each confirmed callback arrives. Store ID, token, chain and fixed UTC offset lock on first save.')+'</p><div class=\"grid\">'+\n field('name',t('显示名称（选填）','Display name (optional)'),c.name,'text',t('默认使用店铺 ID','Defaults to store ID'),true)+field('store',t('出款店铺 ID','Payout store ID'),c.store)+\n select('coin',t('币种','Token'),[['USDT','USDT'],['USDC','USDC']],c.coin)+select('chain',t('网络','Network'),[[56,'BNB Chain'],[1,'Ethereum'],[8453,'Base'],[42161,'Arbitrum'],[137,'Polygon'],[10,'Optimism']],c.chain)+\n select('offset',t('固定时差，不切换夏令时','Fixed offset · no DST'),off,c.offset)+select('time',t('结算时间','Daily cutoff run'),Array.from({length:288},(_,i)=>{let z=String(Math.floor(i/12)).padStart(2,'0')+':'+String(i%12*5).padStart(2,'0');return [z,z]}),c.time)+\n field('max',t('每日本金上限 · 超限暂停该批','Daily cap · hold excess batch'),c.max,'text','100')+'</div></section><section><h1>AllScale API</h1><p>'+t('请填写这家店的收款密钥。下一步会用 AllScale 的只读测试接口验证签名，不会创建链接或出款。','Enter your checkout credentials. The next step checks the signature with a read-only AllScale request. No funds move.')+'</p><div class=\"grid\">'+sec('key','Checkout API Key')+sec('secret','Checkout API Secret')+'</div><details id=\"separate\" '+(data.separate?'open':'')+'><summary>'+t('出款另有一组 API 密钥？','Separate payout credentials?')+'</summary><div class=\"grid\">'+sec('payKey','Payout API Key · '+t('选填','optional'))+sec('paySecret','Payout API Secret · '+t('选填','optional'))+'</div></details><div id=\"checkResult\" role=\"status\"></div></section><section><h2>'+t('通知渠道','Notifications')+'</h2>'+select('channel',t('发送方式','Delivery'),channels(),c.channel)+\n '<div id=\"tg\"><p class=\"box\">'+t('通过 @BotFather 创建专用机器人，先给它私发 /start。输入机器人令牌，点击下方按钮匹配私聊，核对收到测试码的账号。','Create a dedicated bot with @BotFather. Send it /start privately, enter its token, then detect your chat and confirm delivery.')+'</p><div class=\"grid\">'+sec('bot','Telegram Bot Token')+field('chat','Private Chat ID',c.chat,'text','',true)+'</div>'+btn('detect',t('识别私聊 ID','Detect private chat'))+'</div>'+\n '<div id=\"mail\"><p class=\"box\">'+t('需要 Brevo 交易邮件权限和已验证发件人。','Requires an approved Brevo transactional sender.')+'</p><div class=\"grid\">'+sec('brevo','Brevo API Key')+field('from',t('已验证发件邮箱','Verified sender'),c.from,'email','',true)+field('to',t('收件邮箱','Recipient'),c.to,'email','',true)+'</div></div><p class=\"warn\">'+t('单渠道只发送领取码。请收藏此管理页，用管理密钥登录打开链接。双渠道会将链接和领取码分开发送。','With one channel, only the code is sent. Bookmark this page and sign in for the link. With two channels the link and code are sent separately.')+'</p><div class=\"line\"><button>'+t('保存并试算','Save in preview mode')+'</button>'+(edit?btn('refresh',t('取消','Cancel')):'')+'</div></section></form>';\n}\nfunction channel(){const v=$('[name=channel]').value;$('#tg').hidden=!['both','tg'].includes(v);$('#mail').hidden=!['both','mail'].includes(v);for(const n of ['tg','mail'])$('#'+n).querySelectorAll('input').forEach(i=>i.disabled=$('#'+n).hidden)}\nfunction wizard(){\n const form=$('#config'),[store,apiPanel,notice]=form.querySelectorAll('section');\n form.prepend(apiPanel);\n const pages=[apiPanel,store,notice];\n const info=$('#config .warn');\n const draw=()=>{\n   const labels=[t('连接店铺','Connect'),t('日结规则','Schedule'),t('接收通知','Delivery')];\n   const bar=$('#bar');\n   bar.innerHTML=labels.map((v,i)=>'<div class=\"'+(i<=step?'active':'')+'\"><b>'+ (i<step?'✓':i+1)+'</b> '+v+'</div>').join('');\n   pages.forEach((page,i)=>page.hidden=i!==step);\n   if(step===2&&$('[name=channel]').value==='later'){\n    info.textContent=t('先在网页核对日结金额。启用真实出款前需要添加并验证一个通知渠道。','Review daily totals in the dashboard. Add and verify delivery before live payouts.');\n   }else info.textContent=t('单渠道仅发送领取码，请登录本页打开链接。若启用双渠道，邮件发链接，Telegram 发领取码。','One channel sends the code only. Sign in here to open the link. With two, the email carries the link and Telegram carries the code.');\n };\n form.insertAdjacentHTML('afterbegin','<div id=\"bar\"></div>');\n apiPanel.insertAdjacentHTML('beforeend','<div class=\"line end\">'+(edit?btn('refresh',t('取消','Cancel')):'<small>'+t('只在你自己的 Worker 中填写密钥','Only enter keys on your own Worker')+'</small>')+btn('next',t('验证并继续 →','Verify & continue →'),true)+'</div>');\n store.insertAdjacentHTML('beforeend','<div class=\"line end\">'+btn('back',t('上一步','Back'))+btn('next',t('下一步 →','Continue →'),true)+'</div>');\n notice.querySelector('.line').insertAdjacentHTML('afterbegin',btn('back',t('上一步','Back')));\n form.querySelector('[name=channel]').addEventListener('change',draw);\n form.noValidate=true;\n form.onsubmit=ev=>{if(step!==2){ev.preventDefault();ev.stopPropagation();pages[step].querySelector('[data-action=next]').click()}};\n draw();\n return draw;\n}\nlet drawStep;\nfunction checks(d){\n const ok=d.tick&&d.now-d.tick<1200000;\n const status=(yes,txt)=>'<div class=\"item\">'+(yes?'✓ ':'○ ')+txt+'</div>';\n return '<section><h2>'+t('上线前检查','Before going live')+'</h2>'+\n status(true,t('D1 数据库已连接','D1 connected'))+\n status(ok,ok?t('定时任务正在运行','Scheduler active'):t('等待定时任务首次执行，约 5–15 分钟后刷新','Waiting for the scheduler. Refresh in 5–15 minutes.'))+\n status(d.hasReceipt,d.hasReceipt?t('已收到有效入账','Verified checkout received'):t('请登记下方回调地址，等待首笔有效入账','Register the two URLs below and wait for a valid receipt.'))+\n status(d.verified,d.verified?t('已验证通知渠道','Delivery verified'):t('通知渠道待验证','Verify a delivery channel'))+'</section>';\n}\nfunction dashboard(){\n const d=data,c=d.settings,live=!!d.start;\n const cb=type=>'<div class=\"box line\"><code>'+esc(location.origin)+'/hooks/'+type+'</code>'+btn('copy:'+type,t('复制','Copy'))+'</div>';\n const issue=k=>({volume:t('超过 500 笔，金额未计算','Over 500 records · total withheld'),asset:t('网络或币种不匹配','Network or token mismatch'),limit:t('高于日限额','Over daily cap'),precision:t('精度异常','Invalid precision'),net:t('净额缺失或异常','Missing or invalid net credit'),status:t('未确认状态','Unconfirmed payment')})[k]||k;\n const state={claimed:t('已领取','Claimed'),cancelled:t('已取消，核账','Cancelled · review'),expired:t('已过期，核账','Expired · review'),empty:t('无入账','Empty'),review:t('需人工核账','Review required'),queued:t('提交中','Queued'),ready:t('待领取','Ready'),preview:t('仅试算','Preview')};\n return '<section class=\"hero\"><div class=\"line\"><span class=\"tag\">'+(live?t('正式 · 起始日 ','LIVE FROM ')+d.start:t('试算中 · 不出款','PREVIEW · NO PAYOUT'))+'</span>'+btn('refresh',t('刷新','Refresh'))+'</div><p>'+esc(c.name)+' · '+d.today+' · '+t('今日已记录净额','Net receipts so far')+'</p><h1>'+(d.current.issue==='volume'?'—':d.current.total)+' '+c.coin+'</h1><small>'+d.current.qty+' '+t('笔回调','callbacks')+' · Chain '+c.chain+' · '+c.time+' · UTC'+(c.offset>=0?'+':'')+c.offset/60+' · '+t('上限 ','Cap ')+esc(c.max)+'</small>'+(d.current.issue?'<div class=\"warn\">'+t('今日批次将暂停，请检查 ','Batch will be held · ')+esc(issue(d.current.issue))+'</div>':'')+'</section>'+\n (!live?checks(d):'')+\n (d.gaps.length?'<p class=\"warn\">'+t('未自动处理，请人工对账 ','Missed days, reconcile manually ')+d.gaps.join(', ')+'</p>':'')+\n (d.pending.length?'<section><h2>'+t('待领取','Ready to claim')+'</h2>'+d.pending.map(b=>'<div class=\"line item\"><b>'+b.day+' · '+b.amount+' '+c.coin+'</b><nav>'+btn('resend:'+b.day,t('重发提醒','Resend'))+btn('open:'+b.day,t('打开领取页','Open claim'),true)+'</nav></div>').join('')+'</section>':'')+\n '<section><div class=\"line\"><h2>'+t('连接检查','Connection checks')+'</h2>'+(live?btn('pause',t('暂停自动出款','Pause payouts')):btn('edit',t('修改配置','Edit setup')))+'</div><div class=\"item\"><b>'+t('定时任务','Scheduler')+'</b> · '+stamp(d.tick)+'</div><div class=\"item\"><div class=\"line\"><b>'+channels().find(q=>q[0]===c.channel)[1]+(d.verified?' ✓':'')+'</b>'+(c.channel==='later'?btn('delivery',t('设置通知','Add delivery')):btn('test',t('发送测试码','Send test code')))+'</div>'+\n (!d.verified&&c.channel!=='later'?'<form id=\"verify\"><div class=\"grid\">'+field('code',c.channel==='both'?t('依次拼接邮件和 Telegram 测试码','Email code followed by Telegram code'):t('10 分钟内输入测试码','Test code · valid 10 min'))+'<div style=\"align-self:end\"><button>'+t('验证通知','Verify delivery')+'</button></div></div></form>':'')+'</div><details '+(d.events.length?'':'open')+'><summary>'+t('回调地址 · 最近入账','Webhook addresses · recent receipts')+'</summary><p>'+t('在 AllScale 配置以下两个不同的回调。商户已有收款回调时请先确认可以并行接收，切勿覆盖。','Register both URLs in AllScale. Do not overwrite an existing checkout integration.')+'</p>Checkout webhook'+cb('checkout')+'Claim Link webhook'+cb('claim')+btn('handoff',t('复制给 AllScale 的配置说明','Copy setup request for AllScale'))+d.events.map(a=>'<div class=\"item line\"><small>'+stamp(a.at)+'</small><b>'+esc(a.issue||a.amount+' '+c.coin)+'</b></div>').join('')+'</details></section>'+\n '<section><h2>'+t('近 31 个批次','Last 31 batches')+'</h2>'+(d.rows.map(b=>'<div class=\"item\"><div class=\"line\"><small>'+b.day+'</small><b>'+(b.detail==='volume'?'—':b.amount)+' '+c.coin+' · '+(b.qty>500?'500+':b.qty)+'</b><span>'+state[b.status]+'</span>'+btn('ledger:'+b.day,t('对账 CSV','CSV'))+'</div><small>'+esc(issue(b.detail)||b.tx)+'</small>'+(b.notice<0?'<p class=\"warn\">'+t('通知失败 ','Notification failed ')+btn('resend:'+b.day,t('重发','Retry'))+'</p>':'')+'</div>').join('')||'<p>'+t('首次日结后将在这里显示试算结果。','The first daily run will appear here.')+'</p>')+'</section>'+\n (!live?'<section><details><summary>'+t('启用正式出款','Enable live payouts')+'</summary><p class=\"warn\">'+t('仅在通知验证成功、定时任务正常且收到真实有效入账回调后启用。请先核对试算金额、生产权限、手续费、授权及收款地址规则。创建链接即划出资金，收款地址不锁定。','Requires verified notifications, a recent scheduler run and a valid receipt. Check totals, production access, fees and authorization. Creating a link moves funds. The recipient wallet is not locked.')+'</p><form id=\"arm\"><label><input id=\"ack\" type=\"checkbox\" required>'+t('商户已同意人工填址，已核实生产权限和费率。','The merchant accepts manual wallet entry. Permissions and rates are verified.')+'</label><br>'+field('confirm',t('从明天的入账开始。键入','Start with tomorrow’s receipts. Type')+' ENABLE LIVE PAYOUTS')+'<br><button>'+t('启用真实资金操作','Enable live funds movement')+'</button></form></details></section>':'');\n}\nfunction render(){\n document.documentElement.lang=zh?'zh-CN':'en';\n $('#nav').innerHTML=btn('lang',t('English','中文'))+(data?btn('logout',t('退出','Sign out')):'');\n $('footer').textContent=t('仅限授权操作人使用。暂停只阻止后续创建，无法撤回在途资金。','For authorized operators only. Pausing stops future creation. It cannot recall funds already in flight.');\n $('main').innerHTML=!data?'<section class=\"login\"><span class=\"tag\">'+t('运营入口','OPERATOR ACCESS')+'</span><h1>'+t('每日结算助手','Daily settlement')+'</h1><p>'+t('请使用部署时在 Cloudflare 填写的 ADMIN_KEY 登录。','Use the ADMIN_KEY you saved on the Cloudflare deployment screen.')+'</p><form id=\"login\">'+field('pass',t('管理密码','Admin password'),'','password')+'<button>'+t('继续','Continue')+' →</button></form></section>':edit||data.setup?form():dashboard();\n if($('#config')){$('[name=channel]').onchange=channel;channel();drawStep=wizard()}\n}\nconst errors={admin_setup:['请在 Cloudflare 部署页填写 ADMIN_KEY，使用 32 位随机密码。','Set ADMIN_KEY to a random 32-character password in Cloudflare.'],keys:['请检查 API Key 与 Secret 是否成对填写','Enter both the API Key and Secret.'],limit:['请输入大于 0、不超过 10000 的本金上限','Enter a cap above 0 and up to 10000.'],amount:['请输入普通十进制金额','Use decimal amounts.'],keys_locked:['请保留原店铺密钥标识，更换前须迁移账本','API key IDs locked. Migrate the ledger to change stores.'],access:['密钥不正确','Incorrect key'],service:['服务异常，请检查 D1 和管理密钥','Check D1 and the admin key'],preflight:['需要验证通知、定时心跳、有效入账及启用确认词','Check verification, scheduler, receipt and confirmation phrase'],pending:['有在途或待领批次，请先核账','Resolve pending batches first'],ledger_locked:['店铺、链、币种、时差已锁定','Ledger identity is locked'],delivery:['发送失败，请检查渠道权限和地址','Delivery failed. Check provider and recipient.'],code:['测试码无效或过期','Invalid or expired test code'],wait:['请稍后重试','Please retry later'],chat:['请重新私发 /start 并检查机器人令牌','Send /start privately again and check the bot token.']};\nasync function task(fn){\n const b=[...document.querySelectorAll('button')];b.forEach(i=>i.disabled=true);\n try{await fn()}catch(e){toast(errors[e.message]?t(...errors[e.message]):t('请检查 ','Check ')+e.message)}finally{b.forEach(i=>i.disabled=false)}\n}\nlet expire;\nfunction touch(){clearTimeout(expire);expire=setTimeout(()=>{if(key){key='';data=null;edit=false;render();toast(t('已自动退出','Session closed'))}},900000)}\nfor(const event of ['click','input','keydown'])document.addEventListener(event,touch);\nwindow.addEventListener('pagehide',()=>{key='';data=null;edit=false;render()});\ndocument.addEventListener('submit',ev=>{\n ev.preventDefault();const f=ev.target,x=Object.fromEntries(new FormData(f));\n task(async()=>{\n  if(f.id==='login'){\n   const j=await api('login',{password:x.pass.trim()});key=j.token;step=0;f.reset();touch();await load();return\n  }\n  if(f.id==='config'){if(step!==2)return;if(!x.name?.trim())x.name=x.store}\n  x.rev=data.rev;\n  await api(({arm:'start',config:'save',verify:'verify'})[f.id],x);await load();window.scrollTo(0,0);toast(t('已更新','Updated'));\n });\n});\ndocument.addEventListener('click',ev=>{\n const b=ev.target.closest('[data-action]');if(!b)return;\n const [a,v]=b.dataset.action.split(':');\n task(async()=>{\n if(a==='lang'){zh=!zh;let vals=$('#config')?new FormData($('#config')):null;render();if(vals){for(let [k,z] of vals)$('#config').elements[k].value=z;channel();drawStep()}return}\n if(a==='logout'){key='';data=null;edit=false;render();return}\n if(a==='edit'||a==='delivery'){edit=true;step=a==='delivery'?2:0;render();if(step===2){$('[name=channel]').value='tg';channel();drawStep()}window.scrollTo(0,0);return}\n if(a==='handoff'){\n   const body='Please configure these two signed webhook destinations for payout store '+data.settings.store+'. Please confirm that existing merchant callbacks will remain intact before making any changes.\\nCheckout webhook: '+location.origin+'/hooks/checkout\\nClaim Link webhook: '+location.origin+'/hooks/claim\\nPlease confirm live auto-payout access, egress restrictions and payout fees.';\n   await navigator.clipboard.writeText(body);toast(t('已复制英文说明，不含密钥','Copied. No credentials included.'));return\n }\n if(a==='back'){step=Math.max(0,step-1);drawStep();return}\n if(a==='next'){\n   const f=$('#config'),panel=b.closest('section');\n   for(const el of panel.querySelectorAll('input,select'))if(!el.reportValidity())return;\n   const vals=Object.fromEntries(new FormData(f));\n   if(step===0){\n    const status=$('#checkResult');status.className='box';status.textContent=t('正在验证签名…','Checking signatures…');\n    const params=Object.fromEntries(['key','secret','payKey','paySecret'].map(k=>[k,vals[k]]));\n    let result;\n    try{result=await api('check',params)}catch(err){status.textContent='';throw err}\n    const failed=Object.entries(result).filter(([k,v])=>v&&v!=='ok');\n    if(failed.length){status.className='warn';status.textContent=failed.map(([k,v])=>k+' · '+v+' '+(['20001','20002'].includes(v)?t('请核对 Key 与 Secret','Check your key and secret'):v==='30001'?t('请向平台核实出口 IP 限制','Check IP permissions with AllScale'):t('未通过验证，请检查权限和网络','Could not verify. Check scope and network.'))).join(' / ');return}\n    status.textContent=t('签名已验证','Signature verified');\n   }\n   if(step===1&&(!/^(0|[1-9]\\d*)(\\.\\d{1,18})?$/.test(vals.max)||Number(vals.max)<=0||Number(vals.max)>10000))throw Error('limit');\n   step=Math.min(2,step+1);drawStep();window.scrollTo(0,0);return\n }\n if(a==='detect'){$('[name=chat]').value=(await api('detect',{bot:$('[name=bot]').value.trim()})).chat;return}\n if(a==='ledger'){\n  const {items}=await api('ledger',{day:v});\n  if(items.length>500){toast(t('超过 500 条，请通过 D1 导出核账','Use D1 export for more than 500 receipts'));return}\n  const csv=['receipt_day,received_utc,transaction_id,net_income,token,chain_id,exception',...items.map(r=>[v,new Date(r.at).toISOString(),/^[=+@-]/.test(r.tx)?\"'\"+r.tx:r.tx,r.issue?'':r.amount,r.issue?'':data.settings.coin,r.issue?'':data.settings.chain,r.issue].join(','))].join('\\r\\n');\n  const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));link.download='settlement-'+v+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);return\n }\n if(a==='copy'){await navigator.clipboard.writeText(location.origin+'/hooks/'+v);toast(t('已复制','Copied'));return}\n if(a==='test'){await api('test');toast(t('已发送测试码','Code sent'));return}\n if(a==='open'){if(confirm(t('请核对完整地址、网络与金额。继续前往 AllScale？','Verify the full wallet, network and amount. Continue to AllScale?')))location.assign((await api('open',{day:v})).url);return}\n if(a==='pause'||a==='resend'){await api(a,{day:v});toast(t('已更新','Updated'))}\n await load();\n });\n});\nrender();\n</script></html>\n";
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
 'CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, vault TEXT, start TEXT, verified INTEGER DEFAULT 0, challenge TEXT, expires INTEGER, tries INTEGER DEFAULT 0, sent INTEGER DEFAULT 0, rev INTEGER DEFAULT 0, tick INTEGER DEFAULT 0)',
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
const email=x=>/^[^\s@<>]+@[^\s@<>]+\.[a-z0-9]+$/i.test(x);
function validate(x,old){
 let c={};
 for(let k of ['name','store','coin','time','max','key','secret','payKey','paySecret','to','from','brevo','bot','chat','channel']){
  c[k]=String(x[k]??'').trim();must(c[k].length<=512&&!/[\r\n]/.test(c[k]),k);
  if(old&&['key','secret','payKey','paySecret','brevo','bot'].includes(k)&&!c[k])c[k]=old[k];
 }
 c.chain=Number(x.chain);c.offset=Number(x.offset);
 must(c.name&&c.name.length<=50&&/^[\w.-]{1,80}$/.test(c.store),'store');
 must(networks[c.chain]&&['USDT','USDC'].includes(c.coin),'network');
 must(/^([01]\d|2[0-3]):[0-5][05]$/.test(c.time)&&Number.isInteger(c.offset)&&c.offset>=-720&&c.offset<=840&&c.offset%15===0,'time');
 must(units(c.max)>0n&&units(c.max)<=units('10000'),'limit');
 must(c.key&&c.secret&&!!c.payKey===!!c.paySecret,'keys');
 must(['later','mail','tg','both'].includes(c.channel),'channel');
 if(['mail','both'].includes(c.channel))must(c.brevo&&email(c.from)&&email(c.to),'email');
 else c.brevo=c.from=c.to='';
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
async function notify(c,subject,main,second=main){
 const tasks=[];
 if(['mail','both'].includes(c.channel))tasks.push(post('https://api.brevo.com/v3/smtp/email',JSON.stringify({
  sender:{email:c.from,name:'Daily Settlement'},to:[{email:c.to}],subject:c.name+' | '+subject,textContent:main
 }),{'api-key':c.brevo}).then(({ok,j})=>ok&&!!j.messageId));
 if(['tg','both'].includes(c.channel))tasks.push(post('https://api.telegram.org/bot'+c.bot+'/sendMessage',JSON.stringify({
  chat_id:c.chat,text:c.name+' | '+subject+'\n'+second,protect_content:true,link_preview_options:{is_disabled:true}
 })).then(({ok,j})=>ok&&j.ok===true));
 const sent=await Promise.allSettled(tasks);
 return sent.length>0&&sent.every(r=>r.status==='fulfilled'&&r.value);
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
  must(x.store_id===c.store&&id(x.claim_link_id)&&x.token_symbol===c.coin&&/^0x[a-f0-9]{64}$/i.test(tx),'claim');
  const amount=show(units(x.amount));
  must(await one(e,'SELECT 1 FROM batches WHERE ref=? AND amount=? AND (link IS NULL OR link=?)',x.reference_id,amount,x.claim_link_id),'batch',409);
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
async function closeDay(e,c,s,d,now){
 if(await one(e,'SELECT 1 FROM batches WHERE day=?',d))return;
 const a=await aggregate(e,d);
 const live=s.start&&s.start<=d;
 let issue=a.issue;
 if(!issue&&units(a.total)>units(c.max))issue='limit';
 if(!issue&&c.chain!==56&&units(a.total)%1000000000000n)issue='precision';
 let status=issue?'review':!a.qty?'empty':live?'queued':'preview';
 const ref='ds1-'+c.store+'-'+c.chain+'-'+c.coin+'-'+d;
 await run(e,`INSERT OR IGNORE INTO batches(day,ref,amount,qty,status,detail,created,due)
 SELECT ?,?,?,?,?,?,?,? FROM settings WHERE id=1 AND rev=? AND
 (?=501 OR (SELECT COUNT(*) FROM events WHERE day=?)=?)`,d,ref,a.total,a.qty,status,issue,now,['empty','queued'].includes(status)?0:now,s.rev,a.qty,d,a.qty);
}
async function fund(e,c,s,now){
 const b=await one(e,"SELECT * FROM batches WHERE status='queued' AND lease<=? ORDER BY day LIMIT 1",now);
 if(!b)return;
 // Never back-pay a paused, incomplete or stale day. Resume on the next full day only.
 if(!c.origin.startsWith('https://')||!s.start||s.start>b.day||b.day!==day(c,now-86400000)||b.tries>=3||units(b.amount)>units(c.max)){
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
 const ok=await notify(c,title,main,second);
 const remind=ok&&b.status==='ready'&&!b.reminder;
 const next=ok?(remind?now+7200000:0):(b.attempts>=5?0:now+300000*2**b.attempts);
 await run(e,`UPDATE batches SET due=?,notice=?,attempts=?,reminder=? WHERE day=? AND status=? AND due=?`,next,ok?1:-1,ok?0:b.attempts+1,remind?1:b.reminder,b.day,b.status,now+240000);
}
async function tick(e,now){
 await init(e);
 const s=await setting(e);if(!s)return;
 const c=await config(e,s);
 await run(e,'UPDATE settings SET tick=? WHERE id=1',now);
 const today=day(c,now),yday=day(c,now-86400000);
 const [h,m]=c.time.split(':').map(Number);
 if(now>=midnight(c,today)+(h*60+m)*60000)await closeDay(e,c,s,yday,now);
 await fund(e,c,s,now);
 if(s.verified)await deliver(e,c,now);
}
// The setup password exists only in the Cloudflare secret binding. No anonymous enrollment.
function validAdmin(s){
 return typeof s==='string' && /^[!-~]{24,128}$/.test(s) && new Set(s).size>=10;
}
async function session(e,origin,now,signIn,token){
 const text=expires=>utf.encode('ds2:access:'+origin+':'+expires);
 const k=await hkey(e.ADMIN_KEY);
 if(signIn){
  must(validAdmin(token)&&await crypto.subtle.verify('HMAC',k,await mac(token,'login-v2'),utf.encode('login-v2')),'access',401);
  const expires=now+900000;
  return expires+'.'+b64(await crypto.subtle.sign('HMAC',k,text(expires)));
 }
 const [expiry,sig]=token.split('.');
 must(/^\d{13}\.[a-zA-Z0-9+/]{43}=$/.test(token)&&Number(expiry)>now&&Number(expiry)<=now+900000&&await crypto.subtle.verify('HMAC',k,bytes(sig),text(expiry)),'access',401);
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
 if(path==='/api/login'){
  const {password}=await r.json();
  return {token:await session(e,origin,now,true,password)};
 }
 const auth=r.headers.get('Authorization')||'';
 must(auth.startsWith('Bearer '),'access',401);
 await session(e,origin,now,false,auth.slice(7));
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
  if(!s)return {setup:true};
  const {key,secret,payKey,paySecret,brevo,bot,...safe}=c;
  return {settings:safe,separate:!!payKey,hasReceipt:!!await one(e,"SELECT 1 FROM events WHERE issue='' LIMIT 1"),start:s.start,verified:s.verified,tick:s.tick,rev:s.rev,now,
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
  return {ok:true};
 }
 must(s,'setup',409);
 if(path==='/api/test'){
  must(c.channel!=='later','delivery',409);
  const a=hex(crypto.getRandomValues(new Uint8Array(4))),b=c.channel==='both'?hex(crypto.getRandomValues(new Uint8Array(4))):a;
  const answer=await hash((a===b?a:a+b)+e.ADMIN_KEY);
  const lock=await run(e,'UPDATE settings SET challenge=NULL,sent=?,tries=0 WHERE id=1 AND rev=? AND sent<?',now,s.rev,now-30000);
  must(lock.meta.changes,'wait',429);
  must(await notify(c,'Connection test','Verification code: '+a+' · No funds moved.','Verification code: '+b+' · No funds moved.'),'delivery',502);
  await run(e,'UPDATE settings SET challenge=?,expires=? WHERE id=1 AND rev=? AND sent=?',answer,now+600000,s.rev,now);
  return {ok:true};
 }
 if(path==='/api/verify'){
  const digest=await hash(String(x.code).toLowerCase().replace(/\s/g,'')+e.ADMIN_KEY);
  const ok=await run(e,'UPDATE settings SET verified=1,challenge=NULL,rev=rev+1 WHERE id=1 AND challenge=? AND expires>? AND tries<5',digest,now);
  if(!ok.meta.changes){await run(e,'UPDATE settings SET tries=tries+1 WHERE id=1');must(false,'code')}
 }else if(path==='/api/start'){
  must(origin.startsWith('https://'),'https',403);
  must(c.channel!=='later'&&x.confirm==='ENABLE LIVE PAYOUTS'&&s.verified&&!s.start&&s.tick>now-1200000&&s.tick>0&&await one(e,"SELECT 1 FROM events WHERE issue=''"),'preflight',409);
  const changed=await run(e,'UPDATE settings SET start=?,rev=rev+1 WHERE id=1 AND verified=1 AND rev=? AND start IS NULL',day(c,now+86400000),x.rev);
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
  must(validAdmin(e.ADMIN_KEY),'admin_setup',503);
  if(['/hooks/checkout','/hooks/claim'].includes(u.pathname)){
   await init(e);await hook(r,e,await config(e,await setting(e)),u.pathname==='/hooks/claim',now);
   return Response.json({ok:true},{headers:secure});
  }
  must(r.headers.get('Origin')===u.origin&&r.headers.get('Content-Type')==='application/json','origin',403);
  return Response.json(await admin(r,e,now),{headers:secure});
 }catch(err){
  return Response.json({error:err.safe||'service'},{status:err.status||503,headers:secure});
 }
}
export default {
 fetch(r,e){return handle(r,e)},
 async scheduled(ctrl,e){if(validAdmin(e.ADMIN_KEY))await tick(e,Date.now())}
};
