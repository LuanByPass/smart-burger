import {orderTotal,type Coupon} from './coupons';
import { money, type Order } from './types';

type Receipt = Pick<Order,'cliente'|'itens'|'status'|'pagamento'> & {
  cupom?:Coupon|null;modalidade: string;
  endereco: { rua:string; numero:string; bairro:string; cidade:string; uf:string; complemento?:string; cep:string } | null;
};

export function orderMessage(order:Receipt, event:'etapa'|'pagamento'='etapa') {
  const pickup = order.modalidade === 'retirada';
  const updates: Record<Order['status'],string> = {
    recebido:'🍔 Pedido recebido',
    'em preparo':pickup ? '🔥 Seu pedido está na cozinha! Avisaremos quando estiver pronto para retirada.' : '🔥 Seu pedido está na cozinha! Avisaremos quando sair para entrega.',
    'pronto para retirada':'🛍️ Seu pedido está pronto! Já pode retirar no balcão.',
    'saiu para entrega':'🛵 Seu pedido saiu para entrega! Confira abaixo o endereço informado.',
    'concluído':'✅ Pedido concluído. Obrigado por escolher a Smart Burger!',
    cancelado:'Pedido cancelado. Se quiser fazer outro pedido, o cardápio está disponível no app.'
  };
  const paymentLabels: Record<Order['pagamento'],string> = {
    pendente:'⏳ Aguardando pagamento', pago:'✅ Pagamento confirmado',
    gratuito:'🎟️ Pedido gratuito', simulado:'🧪 Pagamento simulado'
  };
  const lines = ['🍔 *Smart Burger*', '', 'Oi, '+order.cliente+'!',
    event==='pagamento' ? '*✅ Pagamento confirmado*' : updates[order.status], '', '*Itens do pedido*'];
  let total = 0;
  for (const item of order.itens) {
    const subtotal = item.quantidade * item.preco_centavos;
    total += subtotal;
    lines.push('• '+item.quantidade+' × '+item.nome+' — '+money(subtotal));
    if (item.quantidade > 1) lines.push('   '+money(item.preco_centavos)+' cada');
  }
  if(order.cupom)lines.push('Cupom '+order.cupom+' · desconto de '+money(total-orderTotal(total,order.cupom)));
  lines.push('', '*Total do pedido: '+money(orderTotal(total,order.cupom))+'*');
  if (event==='etapa' && order.status!=='cancelado') lines.push(paymentLabels[order.pagamento]);
  lines.push('', pickup ? '*🛍️ Retirada no balcão*' : '*🛵 Entrega em domicílio*');
  const a = order.endereco;
  if (!pickup && a) lines.push(a.rua+', '+a.numero+' — '+a.bairro, [a.complemento,a.cidade+' – '+a.uf,'CEP '+a.cep].filter(Boolean).join(' · '));
  if (order.status!=='cancelado' && order.pagamento==='pendente')
    lines.push('', 'Para pagar, abra *Meus pedidos* no Smart Burger e escolha a forma de pagamento.');
  else if (event==='pagamento' && order.status==='recebido')
    lines.push('', 'Vamos avisar por aqui quando a cozinha começar o preparo.');
  else lines.push('', 'Acompanhe os detalhes em *Meus pedidos*.');
  return lines.join('\n');
}
