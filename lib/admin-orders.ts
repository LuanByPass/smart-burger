import type {MeioSalao} from './pagamento-salao';
import type {Order} from './types';

export type AdminOrder={
  mesa:string|null;meio_pagamento_salao:MeioSalao|null;dinheiro_recebido_centavos:string|number|null;revisao_comanda:number;id:string;cliente:string;status:Order['status'];pagamento:Order['pagamento'];
  modalidade:'delivery'|'retirada';cupom:string|null;editavel:boolean;observacao:string;
  itens:{id:number;nome:string;quantidade:number;preco_centavos:number}[];
  total:string|number;criado_em:string;
  endereco:null|{rua:string;numero:string;bairro:string;cep:string;complemento:string};
};

const businessDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',dateStyle:'short'});
const displayDate=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
export const orderDate=(value:string)=>displayDate.format(new Date(value));
export const isActiveOrder=(order:AdminOrder)=>order.status!=='cancelado' && order.status!=='concluído';

export function adminMetrics(orders:AdminOrder[],days:number,now=new Date()){
  const today=businessDay.format(now);
  const end=new Date(today+'T00:00:00Z');
  const daily=Array.from({length:days},(_,index)=>{
    const date=new Date(end.getTime()-(days-index-1)*86400000).toISOString().slice(0,10);
    return {date,orders:0,paid:0};
  });
  const byDay=new Map(daily.map(row=>[row.date,row]));
  const stages=new Map<string,number>();
  const products=new Map<string,number>();
  let total=0,paid=0,paidCount=0,pending=0;
  for(const order of orders){
    const day=byDay.get(businessDay.format(new Date(order.criado_em)));
    if(!day)continue;
    day.orders++;total++;
    stages.set(order.status,(stages.get(order.status)??0)+1);
    if(order.status==='cancelado')continue;
    if(order.pagamento==='pendente')pending++;
    if(order.pagamento==='pago'){
      const value=Number(order.total);
      day.paid+=value;paid+=value;paidCount++;
    }
    for(const item of order.itens)products.set(item.nome,(products.get(item.nome)??0)+item.quantidade);
  }
  const ranking=(values:Map<string,number>)=>[...values].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR'));
  return {daily,total,paid,paidCount,pending,stages:ranking(stages),products:ranking(products).slice(0,5)};
}
