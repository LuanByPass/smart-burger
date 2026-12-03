import {createHmac,timingSafeEqual} from 'node:crypto';

export function checkoutConfigured(){
  return Boolean(process.env.MP_ACCESS_TOKEN && process.env.MP_WEBHOOK_SECRET && process.env.APP_PUBLIC_URL?.startsWith('https://'));
}

export function validNotification(req:Request,id:string,secret:string){
  const fields=Object.fromEntries((req.headers.get('x-signature')||'').split(',').map(part=>part.trim().split('=')));
  const requestId=req.headers.get('x-request-id');
  if(!requestId || !/^\d+$/.test(fields.ts||'') || !/^[a-f0-9]{64}$/i.test(fields.v1||''))return false;
  const manifest=`id:${id};request-id:${requestId};ts:${fields.ts};`;
  const expected=createHmac('sha256',secret).update(manifest).digest();
  return timingSafeEqual(expected,Buffer.from(fields.v1,'hex'));
}

export function mercadoPago(path:string,options:RequestInit={}){
  const headers=new Headers(options.headers);
  headers.set('Authorization','Bearer '+process.env.MP_ACCESS_TOKEN);
  headers.set('Content-Type','application/json');
  return fetch('https://api.mercadopago.com'+path,{
    ...options,headers,
    cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)
  });
}
