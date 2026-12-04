import {db} from '../app/db';
import {money,type Order} from './types';
import {orderTotal,type Coupon} from './coupons';
import {activeMenu} from './menu';

export type ChefResult={resposta:string;itens?:{id:number;quantidade:number}[];modalidade?:'delivery'|'retirada'|null;pedidoId?:string;atendimento?:boolean};
const normalize=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const statuses:Record<Order['status'],string>={
  recebido:'Recebido pela loja','em preparo':'Em preparo','saiu para entrega':'Saiu para entrega',
  'pronto para retirada':'Pronto para retirada','concluído':'Concluído',cancelado:'Cancelado'
};
const payments:Record<Order['pagamento'],string>={
  pendente:'Aguardando pagamento',pago:'Pagamento confirmado',simulado:'Pagamento simulado',gratuito:'Pedido gratuito'
};

export function orderIntent(text:string) {
  const q=normalize(text);
  if(/\b(repetir|repete|repeticao|mesmo (pedido|de ontem|da ultima vez)|igual (ao ultimo|ao de ontem))\b/.test(q))return 'repeat';
  if(/\b(pagamento|pagar|pix|cartao|boleto)\b/.test(q) && /\b(como|pendente|confirmado|paguei|trocar|mudar|forma|link|codigo|qual|status|ja|quero pagar)\b/.test(q))return 'payment';
  if(/\b(status|andamento|acompanhar|rastrear|onde esta|ja saiu|ja esta pronto|esta pronto|que pe meu|cad[eê])\b/.test(q))return 'status';
  return null;
}
export function wantsHuman(text:string) {
  return /^(?:(?:eu )?quero (?:falar com )?|(?:posso|preciso) falar com |(?:chame|chama|me passa para) )?(?:(?:um|uma|o|a) )?(?:atendente(?: humano)?|humano|alguem(?: da equipe)?|equipe|pessoa real)(?:\s*:\s*.+|[?!. ]*)$/i.test(normalize(text.trim()));
}

export async function orderAction(intent:NonNullable<ReturnType<typeof orderIntent>>,userId:string|null) : Promise<ChefResult> {
  if(!userId)return {resposta:'Entre na sua conta para consultar ou repetir seus pedidos.'};
  const sql=db();
  const [order]=await sql`SELECT p.id,p.status,p.pagamento,p.cupom,p.modalidade,p.criado_em,
    (SELECT SUM(preco_centavos::bigint*quantidade) FROM itens_pedido WHERE pedido_id=p.id) AS subtotal
    FROM pedidos p WHERE p.usuario_id=${userId} AND
      (${intent}<>'repeat' OR p.status<>'cancelado') AND (${intent}<>'payment' OR p.status<>'cancelado')
    ORDER BY CASE WHEN ${intent}='payment' AND p.pagamento='pendente' THEN 0 ELSE 1 END,p.criado_em DESC,p.id DESC LIMIT 1`;
  if(!order)return {resposta:'Ainda não encontrei um pedido seu para esta consulta.'};
  if(intent==='repeat'){
    const lines=await sql`SELECT i.produto_id AS id,i.quantidade,p.ativo,p.preco_centavos FROM itens_pedido i
      JOIN produtos p ON p.id=i.produto_id WHERE i.pedido_id=${order.id} ORDER BY i.id`;
    const available=lines.filter(i=>i.ativo);
    if(!available.length)return {resposta:'Os itens do último pedido ficaram indisponíveis. Posso sugerir uma combinação do cardápio atual.'};
    const total=available.reduce((sum,i)=>sum+i.quantidade*i.preco_centavos,0);
    const unavailable=available.length!==lines.length?' Alguns itens indisponíveis ficaram de fora.':'';
    return {resposta:'Montei seu último pedido com os itens disponíveis. Subtotal aos preços de hoje: '+money(total)+'.'+unavailable,
      itens:available.map(({id,quantidade})=>({id,quantidade}))};
  }
  const payment=payments[order.pagamento as Order['pagamento']]??'Consulte em Meus pedidos';
  const total=money(orderTotal(Number(order.subtotal??0),order.cupom as Coupon|null));
  const action=intent==='payment' && order.pagamento==='pendente'
    ? '\n\nAbra Meus pedidos para pagar com Pix ou conferir as outras formas disponíveis.' : '';
  return {pedidoId:order.id,resposta:[
    intent==='payment'?'Pagamento do pedido':'Seu pedido mais recente',
    'Etapa: '+(statuses[order.status as Order['status']]??order.status),
    'Pagamento: '+payment,'Total: '+total,
    order.modalidade==='delivery'?'Recebimento: entrega':'Recebimento: retirada'
  ].join('\n')+action};
}

export async function compareProducts(text:string):Promise<ChefResult|null> {
  const q=normalize(text);
  if(!/\b(compar|diferenca|versus|qual .*melhor|vs\b)/.test(q))return null;
  const products=(await activeMenu()).filter(p=>q.includes(normalize(p.nome))).slice(0,4);
  if(products.length<2)return null;
  return {resposta:'Aqui estão as diferenças no cardápio atual:\n\n'+products.map(p=>
    '• '+p.nome+' — '+money(p.preco_centavos)+'\n'+p.descricao
  ).join('\n\n')};
}

export async function requestHuman(text:string,userId:string|null,chat:string|null) {
  const sql=db();
  const [request]=await sql`INSERT INTO chef_atendimentos(usuario_id,chat,mensagem)
    VALUES(${userId},${chat},${text}) ON CONFLICT DO NOTHING RETURNING id`;
  return {atendimento:true,resposta:request
    ? 'Encaminhei seu pedido de atendimento para a equipe da loja. Ela responderá assim que possível.'
    : 'Seu atendimento já está na fila da equipe.'};
}
