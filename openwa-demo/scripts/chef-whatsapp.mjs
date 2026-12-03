import {existsSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';

if (existsSync('.env')) process.loadEnvFile('.env');
const wa=new URL(process.env.CHEF_OPENWA_URL || 'http://127.0.0.1:8080');
const shop=new URL(process.env.CHEF_SHOP_URL || 'http://127.0.0.1:3000');
const apiKey=process.env.WA_API_KEY;
const chefKey=process.env.CHEF_WHATSAPP_SECRET;
if (!apiKey || !chefKey) throw new Error('Configure WA_API_KEY e CHEF_WHATSAPP_SECRET no ambiente do OpenWA.');
if (shop.protocol!=='https:' && !['127.0.0.1','localhost'].includes(shop.hostname))
  throw new Error('Use HTTPS para o site em outro servidor.');

const streamUrl=new URL('/api/events?topics=message.received',wa);
const chefUrl=new URL('/api/ia/whatsapp',shop);
const sendUrl=new URL('/api/messages/sendText',wa);
const inFlight=new Map();
let subscriptions=0;

function enqueue(frame) {
  const lines=frame.split(/\r?\n/).filter(line=>line.startsWith('data:'));
  if (!lines.length) return;
  let event;
  try {event=JSON.parse(lines.map(line=>line.slice(5).trimStart()).join('\n'));} catch {return;}
  const message=event.payload?.message;
  if (event.event!=='message.received' || !message || message.type!=='chat' ||
      message.fromMe || message.isGroupMsg || message.broadcast || message.isNotification ||
      !/^\d{5,25}@(c\.us|lid|s\.whatsapp\.net)$/.test(message.from) ||
      typeof message.body!=='string' || typeof message.id!=='string') return;
  if (subscriptions>=40) {
    console.warn('[Chef] Fila cheia; mensagem não processada.');
    return;
  }
  const chat=message.from;
  subscriptions++;
  const task=(inFlight.get(chat)??Promise.resolve()).then(()=>respond(message)).catch(()=>{
    console.warn('[Chef] Não foi possível concluir a resposta.');
  }).finally(()=>{
    subscriptions--;
    if(inFlight.get(chat)===task)inFlight.delete(chat);
  });
  inFlight.set(chat,task);
}

async function respond(message) {
  const response=await fetch(chefUrl,{
    method:'POST',headers:{'X-Chef-Key':chefKey,'Content-Type':'application/json'},
    body:JSON.stringify({id:message.id,chat:message.from,text:message.body.slice(0,501)}),
    redirect:'error',signal:AbortSignal.timeout(45000)
  });
  if (!response.ok) throw new Error('Chef HTTP '+response.status);
  const {reply}=await response.json();
  if (!reply) return;
  const sent=await fetch(sendUrl,{
    method:'POST',headers:{'X-API-Key':apiKey,'Content-Type':'application/json'},
    body:JSON.stringify({to:message.from,content:reply}),redirect:'error',signal:AbortSignal.timeout(12000)
  });
  if(!sent.ok || !(await sent.json()).success)throw new Error('OpenWA não confirmou o envio.');
}

async function listen() {
  const response=await fetch(streamUrl,{headers:{'X-API-Key':apiKey},redirect:'error',signal:AbortSignal.timeout(3600000)});
  if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/event-stream'))
    throw new Error('Fluxo de eventos indisponível (HTTP '+response.status+').');
  console.log('[Chef] Escutando as conversas privadas do WhatsApp.');
  let buffer='';
  for await (const part of response.body.pipeThrough(new TextDecoderStream())) {
    buffer+=part;
    const frames=buffer.split(/\r?\n\r?\n/);
    buffer=frames.pop()??'';
    for(const frame of frames)enqueue(frame);
    if(buffer.length>1000000)throw new Error('Evento excedeu o limite.');
  }
}

for (;;) {
  try {await listen();}
  catch (err) {console.warn('[Chef] Fluxo interrompido. Reconectando.',err.name);}
  await delay(3000);
}
