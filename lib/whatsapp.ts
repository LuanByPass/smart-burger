import { db } from '../app/db';
import { orderMessage } from './order-message';
import type { Order } from './types';
type Notice = {id?:string; status?:Order['status']; whatsapp?:string|null};

export async function sendWhatsApp(phone:string, content:string) {
  const base = process.env.OPENWA_URL;
  const key = process.env.OPENWA_API_KEY;
  if (!base || !key) throw new Error('OpenWA pendente de configuração.');
  const lookup = new URL('/api/contacts/checkNumberStatus',base);
  lookup.searchParams.set('contactId',phone+'@c.us');
  const contact = await fetch(lookup,{
    headers:{'X-API-Key':key},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)
  });
  const resolved = contact.ok ? (await contact.json()).data : null;
  const chatId = typeof resolved?.id === 'string' ? resolved.id : resolved?.id?._serialized;
  if (!resolved?.canReceiveMessage || typeof chatId !== 'string' || !/^\d+@(c\.us|lid|s\.whatsapp\.net)$/.test(chatId))
    throw new WhatsAppError('OpenWA não conseguiu confirmar o destinatário para este celular.');
  await sendWhatsAppChat(chatId,content);
}

export async function sendWhatsAppChat(chatId:string,content:string) {
  const base = process.env.OPENWA_URL;
  const key = process.env.OPENWA_API_KEY;
  if (!base || !key || !/^\d{5,25}@(c\.us|lid|s\.whatsapp\.net)$/.test(chatId))
    throw new WhatsAppError('Não foi possível usar a conversa do WhatsApp.');
  const response = await fetch(new URL('/api/messages/sendText',base), {
    method:'POST',
    headers:{'X-API-Key':key,'Content-Type':'application/json'},
    body:JSON.stringify({to:chatId,content}),
    redirect:'error',
    signal:AbortSignal.timeout(10000)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const reason = typeof result?.error === 'string' ? result.error : '';
    let message = 'OpenWA recusou o envio (HTTP '+response.status+').';
    if (response.status === 401) message = 'A chave do OpenWA foi recusada.';
    else if (/licen[cs]|non.contact|new chat/i.test(reason)) message = 'OpenWA não autorizou o envio para a conversa identificada.';
    else if (/not a function|WAPI is not defined/i.test(reason)) message = 'A função de envio do OpenWA está indisponível nesta sessão.';
    console.warn('[OpenWA]',message);
    throw new WhatsAppError(message);
  }
  if (result?.success !== true || typeof result.data !== 'string' || !result.data)
    throw new Error('OpenWA não confirmou o envio.');
}

export class WhatsAppError extends Error {}

export async function notifyStatus(order:Notice, event:'etapa'|'pagamento'='etapa') {
  if (!order.whatsapp) return 'Sem solicitação de WhatsApp.';
  try {
    if (!order.id || !order.status) throw new Error('Pedido incompleto.');
    const [receipt] = await db()`SELECT p.cupom,p.cliente,p.modalidade,p.endereco,p.pagamento,
      json_agg(json_build_object('nome',COALESCE(i.nome_produto,pr.nome),'quantidade',i.quantidade,
        'preco_centavos',i.preco_centavos) ORDER BY i.id) AS itens
      FROM pedidos p JOIN itens_pedido i ON i.pedido_id=p.id
      JOIN produtos pr ON pr.id=i.produto_id WHERE p.id=${order.id} GROUP BY p.id`;
    if (!receipt) throw new Error('Pedido não encontrado.');
    await sendWhatsApp(order.whatsapp, orderMessage({
      cupom:receipt.cupom,cliente:receipt.cliente, modalidade:receipt.modalidade, endereco:receipt.endereco,
      itens:receipt.itens, status:order.status, pagamento:receipt.pagamento
    },event));
    return 'Atualização aceita pelo WhatsApp.';
  } catch {
    console.warn('[OpenWA] Falha ao enviar aviso de',event);
    return 'Não foi possível confirmar o envio pelo OpenWA.';
  }
}
