import {confirmPayment} from '../../../../lib/confirm-payment';
import {fail} from '../../../db';
import {validNotification} from '../../../../lib/mercado-pago';

export async function POST(req:Request){
  const id=new URL(req.url).searchParams.get('data.id');
  const secret=process.env.MP_WEBHOOK_SECRET;
  if(!secret || !process.env.MP_ACCESS_TOKEN)return fail('Webhook indisponível.',503);
  if(!id || !/^\d{1,25}$/.test(id) || !validNotification(req,id,secret))return fail('Assinatura inválida.',401);
  return confirmPayment(id);
}
