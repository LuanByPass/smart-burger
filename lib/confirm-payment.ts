import {db,fail} from '../app/db';
import {isUUID} from './validation';
import {mercadoPago} from './mercado-pago';
import {notifyStatus} from './whatsapp';

export async function confirmPayment(id:string, expectedOrder?:string){
  try{
    const response=await mercadoPago('/v1/payments/'+id);
    if(response.status===404)return Response.json({received:true});
    if(!response.ok)return fail('Consulta temporariamente indisponível.',503);
    const payment=await response.json();
    const orderId=payment.external_reference, token=payment.metadata?.smart_order_token;
    if((expectedOrder && orderId!==expectedOrder) || payment.status!=='approved' || String(payment.id)!==id || !isUUID(orderId) || !isUUID(token))return Response.json({received:true});
    const cents=Math.round(payment.transaction_amount*100);
    if(payment.currency_id!=='BRL'||!Number.isSafeInteger(cents)||cents<=0)return fail('Valor inválido.',409);
    const sql=db();
    const [updated]=await sql`UPDATE pedidos p SET pagamento='pago',transacao=${'mp:'+id}
      WHERE p.id=${orderId} AND p.callback_token=${token} AND p.status<>'cancelado'
      AND p.pagamento='pendente'
      AND (CASE WHEN p.cupom IN ('freall','alanna') THEN 0 WHEN p.cupom='1cent' THEN 1 ELSE (SELECT sum(i.preco_centavos::bigint*i.quantidade) FROM itens_pedido i WHERE i.pedido_id=p.id) END)=${cents}
      RETURNING id,status,whatsapp`;
    if(updated){
      await notifyStatus(updated,'pagamento');
      return Response.json({received:true});
    }
    const [confirmed]=await sql`SELECT id FROM pedidos WHERE id=${orderId}
      AND callback_token=${token} AND pagamento='pago' AND transacao=${'mp:'+id}`;
    return confirmed?Response.json({received:true}):fail('Pagamento divergente do pedido.',409);
  }catch{return fail('Falha ao confirmar o pagamento.',503);}
}
