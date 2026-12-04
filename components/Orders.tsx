'use client';
import {orderTotal,type Coupon} from '../lib/coupons';
import { api,errorMessage } from '../lib/api';
import { useEffect,useRef,useState } from 'react';
import { Icon } from './Icon';
import { OrderPayment } from './OrderPayment';
import { money, type Order } from '../lib/types';
import { isUUID } from '../lib/validation';

type OrderCard=Pick<Order,'id'|'status'|'criado_em'|'pagamento'|'modalidade'> & {
  primeiro_item:string|null; linhas:number; quantidade:number; total:number|string;
};
const steps:Record<string,string>={
  recebido:'Pedido recebido','em preparo':'Em preparo','saiu para entrega':'Saiu para entrega',
  'pronto para retirada':'Pronto para retirada','concluído':'Concluído',cancelado:'Cancelado',
  pendente:'Aguardando pagamento',pago:'Pagamento confirmado',simulado:'Pagamento simulado',gratuito:'Pedido gratuito'
};

function OrderTimeline({order}:{order:Order}) {
  const events=order.historico??[];
  return <section className="history-timeline" aria-labelledby="history-timeline-title">
    <h3 id="history-timeline-title">Histórico deste pedido</h3>
    <ol>{events.map((event,index)=><li key={event.tipo+event.valor} className={index===events.length-1?'latest':undefined}>
      <strong>{steps[event.valor]??event.valor}</strong>
      {event.ocorrido_em
        ? <time dateTime={event.ocorrido_em}>{new Date(event.ocorrido_em).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</time>
        : <small>Horário não registrado</small>}
    </li>)}</ol>
  </section>;
}

export function Orders({ coupons,order, code, onCode, onLookup, onCancel, busy, error, onBrowse }: {
  coupons:Coupon[]; order: Order | null; code: string; onCode: (value: string) => void; onLookup: (code: string) => Promise<void>;
  onCancel: () => Promise<void>; busy: boolean; error: string; onBrowse: () => void;
}) {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [recent,setRecent]=useState<OrderCard[]>([]);
  const [visible,setVisible]=useState(6);
  const [loadingList,setLoadingList]=useState(true);
  const [listError,setListError]=useState('');
  const detail=useRef<HTMLDivElement>(null);
  const requested=useRef('');
  useEffect(()=>{
    if(order?.id && requested.current===order.id){
      requested.current='';
      if(matchMedia('(max-width:760px)').matches)detail.current?.scrollIntoView({block:'start'});
    }
  },[order?.id]);
  useEffect(()=>{
    let active=true;
    async function refresh(){try{const result=await api<OrderCard[]>('/api/pedidos');if(active){setRecent(result);setListError('');}}catch(e){if(active)setListError(errorMessage(e));}finally{if(active)setLoadingList(false);}}
    void refresh();const timer=setInterval(refresh,15000);return ()=>{active=false;clearInterval(timer);};
  },[order?.id,order?.status,order?.pagamento]);
  function select(id:string) {
    requested.current=id;
    setConfirmCancel(false);setCopied(false);setCopyError('');
    void onLookup(id);
  }
  return <section className="orders-page" aria-labelledby="orders-title">
    <div className="page-intro"><h1 id="orders-title">Meus pedidos</h1><p>Acompanhe pagamentos, preparo e entrega ou retirada.</p></div>
    <div className="orders-layout">
      <aside className="order-history" aria-label="Lista de pedidos">
        <header><h2>Pedidos recentes</h2>{!loadingList && recent.length>0 && <small>{recent.length} {recent.length===1?'pedido':'pedidos'}</small>}</header>
        {listError && <p role="alert">{listError}</p>}
        {loadingList && <p role="status">Carregando pedidos…</p>}
        {!loadingList && !recent.length && !listError && <p>Seus pedidos aparecerão aqui.</p>}
        <ul className="order-history-list">{recent.slice(0,visible).map(row=><li key={row.id}>
          <button type="button" className="order-history-card" aria-current={order?.id===row.id?'true':undefined} disabled={busy} onClick={()=>select(row.id)}>
            <span className="order-history-meta">
              <time dateTime={row.criado_em}>{new Date(row.criado_em).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</time>
              <span className="order-history-badge" data-status={row.status}>{steps[row.status]}</span>
            </span>
            <strong>{row.primeiro_item??'Pedido'}{row.linhas>1 && ' + '+(row.linhas-1)}</strong>
            <span className="order-history-meta">
              <span>{row.quantidade} {row.quantidade===1?'item':'itens'} · {row.modalidade==='delivery'?'Entrega':'Retirada'}</span>
              <b>{money(Number(row.total))} <Icon name="arrow" size={15}/></b>
            </span>
          </button>
        </li>)}</ul>
        {visible<recent.length && <button type="button" className="button secondary" onClick={()=>setVisible(n=>n+6)}>Ver mais pedidos</button>}
        <details className="lookup-card lookup-by-code">
          <summary><Icon name="search" size={16}/> Consultar pelo código</summary>
          <form onSubmit={event=>{event.preventDefault();select(code.trim());}}>
            <label htmlFor="order-code">Código privado do pedido</label>
            <input id="order-code" value={code} onChange={event=>onCode(event.target.value)} placeholder="Cole o código completo" required maxLength={36} autoComplete="off" spellCheck={false}/>
            <button className="button primary" disabled={busy||!isUUID(code.trim())}>{busy?'Consultando…':'Consultar pedido'}</button>
          </form>
        </details>
      </aside>
      <div className="order-history-detail" ref={detail}>{error && <p role="alert" className="inline-error">{error}</p>}{order ? <article className="order-detail"><div className="order-detail-top"><div className={`order-status-icon ${order.status}`}><Icon name={order.status === 'cancelado' ? 'close' : 'check'} size={28}/></div><div><span className="eyebrow">{order.status.toLocaleUpperCase('pt-BR')}</span><h2>{order.status === 'cancelado' ? 'Pedido cancelado.' : `Seu pedido, ${order.cliente}.`}</h2><p>{new Date(order.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p></div></div><div className="order-code"><div><span>Seu código privado</span><code>{order.id}</code></div><button className="icon-button" aria-label="Copiar código do pedido" onClick={async () => { try { await navigator.clipboard.writeText(order.id); setCopied(true); setCopyError(''); setTimeout(() => setCopied(false), 2500); } catch { setCopyError('Selecione o código acima e copie manualmente.'); } }}><Icon name={copied ? 'check' : 'copy'}/></button></div><span className="sr-only" role="status">{copied ? 'Código copiado.' : ''}</span>{copyError && <p role="status">{copyError}</p>}<div className="order-line-items">{order.itens.map(item => <div key={item.nome}><span><b>{item.quantidade}×</b> {item.nome}</span><strong>{money(item.quantidade * item.preco_centavos)}</strong></div>)}</div><div className="order-total"><span>Total do pedido{order.cupom && " · "+order.cupom}</span><strong>{money(orderTotal(order.itens.reduce((sum, item) => sum + item.quantidade * item.preco_centavos, 0),order.cupom))}</strong></div><p className="checkout-note">{order.pagamento==='gratuito'?'Pedido gratuito':order.pagamento==='pago'?'Pagamento confirmado':order.pagamento==='pendente'?'Pagamento pendente':'Pagamento simulado'}</p>
        {order.observacao && <p>Observação: {order.observacao}</p>}
        <OrderTimeline order={order}/>
        {coupons.length>0 && order.cancelavel && !order.meio_pagamento && order.pagamento==='pendente' && order.status==='recebido' && <form key={'coupon-'+order.id} onSubmit={async e=>{
          e.preventDefault();const cupom=new FormData(e.currentTarget).get('cupom');
          try{await api('/api/pagamento','PATCH',{id:order.id,cupom});await onLookup(order.id);}catch(err){setListError(errorMessage(err));}
        }}><label>Cupom de desconto<input name="cupom" maxLength={32} required/></label><button className="button secondary" disabled={busy}>Aplicar cupom</button></form>}
        {order.pagamento==='pendente' && order.status!=='cancelado' && <OrderPayment key={order.id} order={order} onRefresh={onLookup}/>}
        <div className="order-actions"><button className="button secondary" onClick={onBrowse}>Pedir de novo <Icon name="arrow" size={16}/></button>{order.status === 'recebido' && order.cancelavel && !confirmCancel && <button className="text-button danger" disabled={busy} onClick={() => setConfirmCancel(true)}>Cancelar pedido</button>}</div>{confirmCancel && order.status === 'recebido' && order.cancelavel && <div className="cancel-confirm"><p>Deseja cancelar este pedido? Essa ação não pode ser desfeita.</p><div><button className="button danger-button" disabled={busy} onClick={async () => { await onCancel(); setConfirmCancel(false); }}>Sim, cancelar</button><button className="button secondary" disabled={busy} onClick={() => setConfirmCancel(false)}>Manter pedido</button></div></div>}
      </article> : <div className="order-empty"><Icon name="receipt" size={60}/><h2>{busy?'Carregando pedido…':recent.length?'Escolha um pedido':'Você ainda não fez nenhum pedido'}</h2><p>{recent.length?'Selecione um cartão para ver os itens e o histórico.':'Quando você fizer um pedido, poderá acompanhar cada etapa aqui.'}</p>{!recent.length && !busy && <button className="text-button" onClick={onBrowse}>Explorar cardápio <Icon name="arrow" size={17}/></button>}</div>}</div></div>
  </section>;
}
