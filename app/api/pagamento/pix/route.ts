import { createHmac } from 'node:crypto';
import { db, fail, readBody } from '../../../db';
import { session } from '../../../../lib/session';
import { checkoutConfigured, mercadoPago } from '../../../../lib/mercado-pago';
import { isUUID } from '../../../../lib/validation';
import { confirmPayment } from '../../../../lib/confirm-payment';
import { orderTotal } from '../../../../lib/coupons';

const noStore = { headers: { 'Cache-Control': 'private, no-store' } };
type Charge = {
  id: number | string; external_reference: string; status: string; payment_method_id: string;
  date_of_expiration?: string;
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string } };
};

async function releaseAttempt(id: string, attempt: string) {
  await db()`UPDATE pedidos SET pix_tentativa=NULL, pix_pagamento=NULL, pix_pagador_hash=NULL
    WHERE id=${id} AND pix_tentativa=${attempt} AND pagamento='pendente'`;
}

async function present(charge: Charge, id: string, attempt: string) {
  if (charge.external_reference !== id || charge.payment_method_id !== 'pix')
    return fail('A cobrança não corresponde ao pedido.',409);
  if (charge.status === 'approved') {
    const result = await confirmPayment(String(charge.id),id);
    const [order] = await db()`SELECT pagamento FROM pedidos WHERE id=${id}`;
    if (!result.ok || order?.pagamento !== 'pago') return fail('Aguardando confirmação do valor do Pix.',503);
    return Response.json({estado:'pago'},noStore);
  }
  if (['cancelled','rejected'].includes(charge.status)) {
    await releaseAttempt(id,attempt);
    return Response.json({estado:'encerrado'},noStore);
  }
  const qr = charge.point_of_interaction?.transaction_data;
  if (charge.status !== 'pending' || !qr?.qr_code ||
      (charge.date_of_expiration && Date.parse(charge.date_of_expiration) <= Date.now()))
    return Response.json({estado:'processando'},noStore);
  return Response.json({estado:'pendente', codigo:qr.qr_code, imagem:qr.qr_code_base64, validade:charge.date_of_expiration},noStore);
}

async function lookup(payment: string, id: string, attempt: string) {
  const result = await mercadoPago('/v1/payments/'+encodeURIComponent(payment));
  if (!result.ok) return fail('Não foi possível consultar o Pix agora. Tente novamente.',503);
  return present(await result.json(),id,attempt);
}

export async function GET(req: Request) {
  const user = await session();
  if (!user) return fail('Entre na loja para consultar seu Pix.',401);
  const id = new URL(req.url).searchParams.get('id');
  if (!isUUID(id)) return fail('Pedido inválido.');
  try {
    const [order] = await db()`SELECT pix_tentativa,pix_pagamento,pagamento FROM pedidos
      WHERE id=${id} AND mesa IS NULL AND usuario_id=${user.id}`;
    if (!order) return fail('Pedido não encontrado.',404);
    if (order.pagamento==='pago') return Response.json({estado:'pago'},noStore);
    if (!order.pix_pagamento) return Response.json({estado:'dados'},noStore);
    return await lookup(order.pix_pagamento,id,order.pix_tentativa);
  } catch { return fail('Consulta do Pix indisponível. Tente novamente.',503); }
}

export async function PATCH(req: Request) {
  const user = await session();
  if (!user) return fail('Entre na loja para alterar o pagamento.',401);
  const body = await readBody(req).catch(()=>null) as {id?:unknown}|null;
  if (!isUUID(body?.id)) return fail('Pedido inválido.');
  const id = body.id;
  try {
    const [order] = await db()`SELECT pix_tentativa,pix_pagamento,pagamento FROM pedidos
      WHERE id=${id} AND mesa IS NULL AND usuario_id=${user.id} AND status<>'cancelado'`;
    if (!order) return fail('Pedido não encontrado.',404);
    if (order.pagamento==='pago') return Response.json({estado:'pago'},noStore);
    if (order.pagamento!=='pendente') return fail('O pedido não está aguardando pagamento.',409);
    if (!order.pix_tentativa) return Response.json({estado:'encerrado'},noStore);
    if (!order.pix_pagamento) return fail('A geração do Pix ainda precisa ser concluída. Tente gerar com os mesmos dados antes de trocar.',409);

    const path = '/v1/payments/'+encodeURIComponent(order.pix_pagamento);
    const current = await mercadoPago(path);
    if (!current.ok) return fail('Não foi possível verificar o Pix. Tente novamente.',503);
    let charge: Charge = await current.json();
    const matches = (payment: Charge) => String(payment.id)===order.pix_pagamento &&
      payment.external_reference===id && payment.payment_method_id==='pix';
    if (!matches(charge)) return fail('A cobrança não corresponde ao pedido.',409);
    if (['pending','in_process'].includes(charge.status)) {
      const cancellation = await mercadoPago(path,{method:'PUT',body:JSON.stringify({status:'cancelled'})});
      const updated = cancellation.ok ? cancellation : await mercadoPago(path);
      if (!updated.ok) return fail('Não foi possível confirmar o cancelamento do Pix. Tente novamente.',503);
      charge = await updated.json();
      if (!matches(charge)) return fail('A cobrança não corresponde ao pedido.',409);
    }
    if (['approved','cancelled','rejected'].includes(charge.status))
      return await present(charge,id,order.pix_tentativa);
    return fail('O Pix ainda está em processamento. Consulte o pedido antes de trocar.',409);
  } catch { return fail('Não foi possível confirmar a situação do Pix. Tente novamente.',503); }
}

export async function POST(req: Request) {
  const user = await session();
  if (!user) return fail('Entre na loja para pagar seu pedido.',401);
  if (!checkoutConfigured()) return fail('Pagamento ainda não configurado.',503);
  const body = await readBody(req).catch(()=>null) as Record<string, unknown> | null;
  if (!isUUID(body?.id)) return fail('Pedido inválido.');
  const id = body.id;
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const cpf = typeof body.cpf === 'string' ? body.cpf.replace(/[.\s-]/g,'') : '';
  if (email.length>254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !/^\d{11}$/.test(cpf))
    return fail('Informe o e-mail e os 11 dígitos do CPF do pagador.');
  const payerHash = createHmac('sha256',process.env.MP_WEBHOOK_SECRET!).update([id,email,cpf].join('|')).digest('hex');
  try {
    const sql = db();
    // Fix the payment method and price before contacting the provider. Retries reuse the same key and payer.
    const [order] = await sql`UPDATE pedidos SET pix_tentativa=COALESCE(pix_tentativa,gen_random_uuid()),
      pix_pagador_hash=COALESCE(pix_pagador_hash,${payerHash})
      WHERE id=${id} AND mesa IS NULL AND usuario_id=${user.id} AND pagamento='pendente' AND status='recebido'
      AND checkout_url IS NULL AND (pix_pagador_hash IS NULL OR pix_pagador_hash=${payerHash})
      RETURNING pix_tentativa,pix_pagamento,callback_token,cupom`;
    if (!order) return fail('Consulte o pedido. Se já iniciou um Pix, use os mesmos dados do pagador.',409);
    if (order.pix_pagamento) return await lookup(order.pix_pagamento,id,order.pix_tentativa);
    const [total] = await sql`SELECT SUM(preco_centavos::bigint*quantidade) AS subtotal FROM itens_pedido WHERE pedido_id=${id}`;
    const cents = orderTotal(Number(total.subtotal),order.cupom);
    if (!Number.isSafeInteger(cents) || cents<=0) return fail('Pedido sem valor a cobrar.',409);
    const response = await mercadoPago('/v1/payments',{
      method:'POST', headers:{'X-Idempotency-Key':order.pix_tentativa},
      body:JSON.stringify({
        payment_method_id:'pix', transaction_amount:cents/100, description:'Pedido Smart Burger',
        external_reference:id, metadata:{smart_order_token:order.callback_token},
        notification_url:new URL('/api/pagamento/confirmar',process.env.APP_PUBLIC_URL).href,
        payer:{email, identification:{type:'CPF',number:cpf}}
      })
    });
    if (!response.ok) {
      if ([400,401,403,422].includes(response.status)) {
        await releaseAttempt(id,order.pix_tentativa);
        return fail('O Mercado Pago recusou a criação do Pix. Confira os dados do pagador e se a loja pode receber esse valor por Pix.',422);
      }
      return fail('O Mercado Pago ainda não confirmou a cobrança. Tente novamente com os mesmos dados.',503);
    }
    const charge: Charge = await response.json();
    if (!/^\d{1,25}$/.test(String(charge.id)) || charge.external_reference!==id || charge.payment_method_id!=='pix')
      return fail('Resposta de cobrança inválida.',502);
    await sql`UPDATE pedidos SET pix_pagamento=${String(charge.id)} WHERE id=${id} AND pix_tentativa=${order.pix_tentativa}`;
    return await present(charge,id,order.pix_tentativa);
  } catch { return fail('Pix temporariamente indisponível. Tente novamente com os mesmos dados.',503); }
}
