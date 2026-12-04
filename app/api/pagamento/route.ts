import {isFreeCoupon,parseCoupon} from '../../../lib/coupons';
import {enabledCoupons} from '../../../lib/coupon-config';
import {db,fail,readBody} from '../../db';
import {session} from '../../../lib/session';
import {isUUID} from '../../../lib/validation';
import {checkoutConfigured,mercadoPago} from '../../../lib/mercado-pago';

export async function POST(req:Request){
  const user=await session();
  if(!user)return fail('Entre para pagar seu pedido.',401);
  const body=await readBody(req).catch(()=>null) as {id?:unknown}|null;
  if(!isUUID(body?.id))return fail('Pedido inválido.');
  if(!checkoutConfigured())return fail('Checkout ainda não configurado.',503);
  const id=body.id;
  try{
    const sql=db();
    const [order]=await sql`SELECT p.checkout_url,p.pix_tentativa,p.cupom,p.callback_token,
      jsonb_agg(jsonb_build_object('id',i.produto_id::text,'title',i.nome_produto,'quantity',i.quantidade,
        'currency_id','BRL','unit_price',i.preco_centavos/100.0) ORDER BY i.id) AS items
      FROM pedidos p JOIN itens_pedido i ON i.pedido_id=p.id
      WHERE p.id=${id} AND p.mesa IS NULL AND p.usuario_id=${user.id} AND p.pagamento='pendente' AND p.status<>'cancelado' GROUP BY p.id`;
    if(!order)return fail('Pedido indisponível para pagamento.',409);
    if(isFreeCoupon(order.cupom))return fail('Este pedido é gratuito.',409);
    if(order.pix_tentativa)return fail('Já existe um Pix para este pedido. Consulte-o em Meus pedidos.',409);
    if(order.checkout_url)return Response.json({url:order.checkout_url});
    const back=new URL('/api/pagamento/retorno?pedido='+id,process.env.APP_PUBLIC_URL).href;
    const response=await mercadoPago('/checkout/preferences',{method:'POST',body:JSON.stringify({
      items:order.cupom==='1cent'?[{id:order.callback_token,title:'Pedido Smart Burger com cupom 1cent',quantity:1,currency_id:'BRL',unit_price:0.01}]:order.items,external_reference:id,metadata:{smart_order_token:order.callback_token},
      back_urls:{success:back,pending:back,failure:back},auto_return:'approved'
    })});
    if(!response.ok)return fail('O Mercado Pago não criou o checkout. Confira as credenciais do vendedor.',502);
    const preference=await response.json();
    if(typeof preference.init_point!=='string'||!preference.init_point.startsWith('https://'))return fail('Link de pagamento indisponível.',502);
    // Only publish a preference if its items still match the editable order.
    const [saved]=await sql`UPDATE pedidos p SET checkout_url=COALESCE(NULLIF(p.checkout_url,''),${preference.init_point})
      WHERE p.id=${id} AND p.pix_tentativa IS NULL AND p.pagamento='pendente' AND p.status<>'cancelado'
      AND p.cupom IS NOT DISTINCT FROM ${order.cupom}::text
      AND (SELECT jsonb_agg(jsonb_build_object('id',i.produto_id::text,'title',i.nome_produto,'quantity',i.quantidade,
        'currency_id','BRL','unit_price',i.preco_centavos/100.0) ORDER BY i.id) FROM itens_pedido i WHERE i.pedido_id=p.id)=${JSON.stringify(order.items)}::jsonb
      RETURNING checkout_url`;
    return saved?Response.json({url:saved.checkout_url}):fail('O pedido mudou. Consulte-o novamente antes de pagar.',409);
  }catch{return fail('Checkout indisponível. Seu pedido foi preservado.',503);}
}

export async function PATCH(req:Request){
  const user=await session();
  if(!user)return fail('Entre para aplicar um cupom.',401);
  const b=await readBody(req).catch(()=>null) as Record<string,unknown>|null;
  if(!isUUID(b?.id))return fail('Pedido inválido.');
  let coupon;
  try{coupon=parseCoupon(b.cupom);}catch{return fail('Cupom inválido.');}
  if(!coupon)return fail('Informe o cupom.');
  if(!enabledCoupons().includes(coupon))return fail('Cupom indisponível.',403);
  const rows=await db()`UPDATE pedidos SET cupom=${coupon},pagamento=CASE WHEN ${isFreeCoupon(coupon)} THEN 'gratuito' ELSE pagamento END
    WHERE id=${b.id} AND mesa IS NULL AND usuario_id=${user.id} AND pagamento='pendente' AND checkout_url IS NULL AND pix_tentativa IS NULL AND status='recebido' RETURNING id`;
  return rows.length?Response.json({ok:true}):fail('Só é possível aplicar o cupom antes de abrir o pagamento.',409);
}
