import {isUUID} from '../../../../lib/validation';
import {confirmPayment} from '../../../../lib/confirm-payment';

export async function GET(request:Request){
  const query=new URL(request.url).searchParams;
  const id=query.get('payment_id'),order=query.get('pedido');
  const back=new URL('/',process.env.APP_PUBLIC_URL || request.url);
  back.searchParams.set('area','pedidos');
  if(isUUID(order)){
    back.searchParams.set('pedido',order);
    if(id && /^\d{1,25}$/.test(id))await confirmPayment(id,order);
  }
  return Response.redirect(back,303);
}
