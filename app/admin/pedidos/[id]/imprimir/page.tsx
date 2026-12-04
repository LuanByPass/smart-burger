import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {PrintOrderButton} from '../../../../../components/PrintOrderButton';
import {adminOrders} from '../../../../../lib/admin-order-data';
import {meiosSalao} from '../../../../../lib/pagamento-salao';
import {orderDate} from '../../../../../lib/admin-orders';
import {session} from '../../../../../lib/session';
import {money} from '../../../../../lib/types';
import {isUUID} from '../../../../../lib/validation';
import './print.css';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Ficha do pedido | Smart Burger',robots:{index:false,follow:false}};

export default async function PrintOrder({params,searchParams}:{
  params:Promise<{id:string}>;searchParams:Promise<{auto?:string}>;
}){
  const {id}=await params;
  const role=(await session())?.papel;
  if(!isUUID(id)||(role!=='dono'&&role!=='atendente'))notFound();
  const [order]=await adminOrders(id,role==='atendente');
  if(!order)notFound();
  const {auto}=await searchParams;
  const address=order.endereco;
  const subtotal=order.itens.reduce((sum,item)=>sum+item.quantidade*item.preco_centavos,0);
  return <main className="print-order">
    <header><span>SMART BURGER</span><h1>Ficha do pedido</h1>
      <p>#{order.id.slice(0,8).toUpperCase()} · {orderDate(order.criado_em)}</p>
    </header>
    <dl><div><dt>Cliente</dt><dd>{order.cliente}</dd></div>
      <div><dt>Modalidade</dt><dd>{order.mesa?'Salão · Mesa '+order.mesa:order.modalidade==='delivery'?'Entrega':'Retirada no balcão'}</dd></div>
      <div><dt>Etapa</dt><dd>{order.mesa&&order.status==='pronto para retirada'?'Pronto para servir':order.status}</dd></div><div><dt>Pagamento</dt><dd>{order.pagamento}{order.meio_pagamento_salao && ' · '+meiosSalao[order.meio_pagamento_salao]}</dd></div>
    </dl>
    {address && order.modalidade==='delivery' && <section><h2>Endereço de entrega</h2><p>{address.rua}, {address.numero} · {address.bairro}<br/>{address.complemento && <>{address.complemento}<br/></>}CEP {address.cep}</p></section>}
    <table><caption>Itens do pedido</caption><thead><tr><th scope="col">Qtd.</th><th scope="col">Produto</th><th scope="col">Valor</th></tr></thead>
      <tbody>{order.itens.map(item=><tr key={item.id}><td>{item.quantidade}×</td><td>{item.nome}</td><td>{money(item.quantidade*item.preco_centavos)}</td></tr>)}</tbody>
    </table>
    {order.cupom && <p>Cupom {order.cupom} · Desconto de {money(subtotal-Number(order.total))}</p>}
    <p className="print-total"><strong>Total</strong><strong>{money(Number(order.total))}</strong></p>
    {order.observacao && <section><h2>Observações</h2><p>{order.observacao}</p></section>}
    {order.dinheiro_recebido_centavos!=null && <p>Recebido em dinheiro: {money(Number(order.dinheiro_recebido_centavos))} · Troco: {money(Number(order.dinheiro_recebido_centavos)-Number(order.total))}</p>}
    <PrintOrderButton auto={auto==='1'}/>
  </main>;
}
