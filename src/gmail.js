// Single-message submission to Google's fixed implicit-TLS endpoint.
// No recipient lists, arbitrary hosts, forwarding credentials or raw SMTP logs.
const encoder=new TextEncoder();
const base64=s=>btoa(String.fromCharCode(...encoder.encode(s)));
function encodedSubject(s){
 const words=[];
 let chunk='';
 for(const ch of s){
  if(encoder.encode(chunk+ch).length>42){words.push(chunk);chunk=''}
  chunk+=ch;
 }
 words.push(chunk);
 return words.map(w=>'=?UTF-8?B?'+base64(w)+'?=').join('\r\n ');
}
function message(c,title,text){
 const body=base64(text.replace(/\r?\n/g,'\r\n')).match(/.{1,76}/g).join('\r\n');
 return [
  'From: Daily Settlement <'+c.gmail+'>','To: <'+c.to+'>',
  'Subject: '+encodedSubject(c.name+' | '+title),
  'Date: '+new Date().toUTCString().replace('GMT','+0000'),
  'Message-ID: <'+crypto.randomUUID()+'@'+c.gmail.split('@')[1]+'>',
  'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8',
  'Content-Transfer-Encoding: base64','',body,'.'
 ].join('\r\n');
}
export async function sendGmail(connect,c,title,text){
 let socket,reader,writer,timer;
 const decoder=new TextDecoder();
 let buffer='';
 async function reply(expected){
  let info='';
  for(let n=0;n<60;n++){
   while(!buffer.includes('\r\n')){
    const {done,value}=await reader.read();
    if(done)throw Error('closed');
    buffer+=decoder.decode(value,{stream:true});
    if(buffer.length>16384)throw Error('overflow');
   }
   const end=buffer.indexOf('\r\n'),line=buffer.slice(0,end);
   buffer=buffer.slice(end+2);
   if(!/^\d{3}[ -]/.test(line))throw Error('invalid');
   const code=Number(line.slice(0,3));
   if(code!==expected)throw Error([534,535].includes(code)?'auth':code>=400&&code<500?'later':'rejected');
   info+=line.slice(4)+'\n';
   if(line[3]===' ')return info;
  }
  throw Error('invalid');
 }
 const write=s=>writer.write(encoder.encode(s+'\r\n'));
 async function submit(){
  await socket.opened;
  reader=socket.readable.getReader();
  writer=socket.writable.getWriter();
  await reply(220);
  await write('EHLO [127.0.0.1]');
  const caps=await reply(250);
  if(!/^AUTH[ =].*\bPLAIN\b/im.test(caps))throw Error('no auth');
  await write('AUTH PLAIN '+base64('\0'+c.gmail+'\0'+c.gmailPassword));
  await reply(235);
  await write('MAIL FROM:<'+c.gmail+'>');await reply(250);
  await write('RCPT TO:<'+c.to+'>');await reply(250);
  await write('DATA');await reply(354);
  await write(message(c,title,text));await reply(250);
  // SMTP already acknowledged receipt. A disconnect after this must not re-send.
  write('QUIT').catch(()=>{});
  return '';
 }
 try{
  socket=connect({hostname:'smtp.gmail.com',port:465},{secureTransport:'on'});
  socket.closed.catch(()=>{});
  return await Promise.race([submit(),new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Error('timeout')),18000);
  })]);
 }catch(err){
  return err?.message==='auth'?'gmail_auth':err?.message==='later'?'gmail_busy':'gmail_failed';
 }finally{
  clearTimeout(timer);
  try{reader?.releaseLock();writer?.releaseLock()}catch{}
  try{socket?.close().catch(()=>{})}catch{}
 }
}
