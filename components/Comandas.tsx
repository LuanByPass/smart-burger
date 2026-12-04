'use client';
import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {api,errorMessage} from '../lib/api';
import {orderDate,type AdminOrder} from '../lib/admin-orders';
import {dinheiroEmCentavos,meiosSalao,type MeioSalao} from '../lib/pagamento-salao';
import {money} from '../lib/types';

type Product={id:number;nome:string;categoria:string;preco_centavos:number};
type ServiceData={comandas:AdminOrder[];produtos:Product[]};
type Staff={id:string;nome:string;email:string;acesso_ativo:boolean};

export function Comandas({owner=false,onChange}:{owner?:boolean;onChange?:()=>Promise<void>}){
  const [data,setData]=useState<ServiceData|null>(null);
  const [editing,setEditing]=useState<AdminOrder|'new'|null>(null);
  const [quantities,setQuantities]=useState<Record<number,number>>({});
  const [search,setSearch]=useState('');
  const [closed,setClosed]=useState(false);
  const paymentDialog=useRef<HTMLDialogElement>(null);
  const [paymentOrder,setPaymentOrder]=useState<AdminOrder|null>(null);
  const [method,setMethod]=useState<MeioSalao|''>('');
  const [cash,setCash]=useState('');
  const [paymentError,setPaymentError]=useState('');
  const [busy,setBusy]=useState(false);
  const [feedback,setFeedback]=useState('');
  const reload=useCallback(async()=>{
    try{setData(await api<ServiceData>('/api/admin/comandas'));}catch(e){setFeedback(errorMessage(e));}
  },[]);
  useEffect(()=>{void reload();},[reload]);
  function select(order:typeof editing){
    setQuantities({});setSearch('');setEditing(order);
  }
  async function act(method:'POST'|'PATCH',body:object,message:string){
    setBusy(true);setFeedback('');
    try{
      await api('/api/admin/comandas',method,body);
      select(null);setFeedback(message);
      await Promise.all([reload(),onChange?.()]);
    }catch(e){setFeedback(errorMessage(e));}finally{setBusy(false);}
  }
  function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    const itens=Object.entries(quantities).filter(([,quantity])=>quantity>0).map(([id,quantidade])=>({id:Number(id),quantidade}));
    if(!itens.length){setFeedback('Selecione pelo menos um produto.');return;}
    void act('POST',editing==='new'?{...fields,itens}:{id:editing?.id,itens},editing==='new'?'Comanda aberta.':'Itens adicionados à comanda.');
  }

  function showPayment(order:AdminOrder){
    setPaymentOrder(order);setMethod('');setCash('');setPaymentError('');
    paymentDialog.current?.showModal();
  }
  const total=Number(paymentOrder?.total??0);
  const received=method==='dinheiro'?dinheiroEmCentavos(cash):null;
  async function settle(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(!paymentOrder||!method||(method==='dinheiro'&&(received===null||received<total)))return;
    setBusy(true);setPaymentError('');
    try{
      await api('/api/admin/comandas','PATCH',{id:paymentOrder.id,acao:'fechar',total,meio:method,recebido:received,revisao:paymentOrder.revisao_comanda});
      paymentDialog.current?.close();
      setFeedback(paymentOrder.status==='pronto para retirada'?'Pagamento registrado e comanda encerrada.':'Pagamento registrado. A comanda continua na fila da cozinha.');
      await Promise.all([reload(),onChange?.()]);
    }catch(e){setPaymentError(errorMessage(e));}finally{setBusy(false);}
  }
  const orders=data?.comandas??[];

  const open=(order:AdminOrder)=>!['cancelado','concluído'].includes(order.status);
  const visible=orders.filter(order=>open(order)!==closed);
  const selected=Object.values(quantities).reduce((a,b)=>a+b,0);

  return <section className="service-orders">
    <div className="admin-section-head">
      <div><h2>Comandas do salão</h2><p>Registre os pedidos na mesa e acompanhe o preparo.</p></div>
      <div className="admin-order-actions"><button className="button secondary" disabled={busy} onClick={()=>void reload()}>Atualizar</button>
      <button className="button primary" disabled={busy||!data} onClick={()=>select('new')}>Abrir comanda</button></div>
    </div>
    {feedback && <p className="admin-feedback" role="status">{feedback}</p>}
    {editing && <form className="account-form admin-chart-card service-form" onSubmit={save} key={editing==='new'?'new':editing.id}>
      <div className="admin-section-head"><h3>{editing==='new'?'Nova comanda':'Adicionar itens · Mesa '+editing.mesa}</h3>
      <button type="button" className="button secondary" disabled={busy} onClick={()=>select(null)}>Voltar à lista</button></div>
      {editing==='new' && <>
        <div className="admin-fields"><label>Mesa<input name="mesa" required maxLength={24} placeholder="Ex. 05"/></label>
        <label>Nome do cliente (opcional)<input name="cliente" maxLength={80}/></label></div>
        <label>Observação para a cozinha<textarea name="observacao" maxLength={300} rows={2}/></label>
      </>}
      <label>Buscar produto<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nome ou categoria"/></label>
      <ul className="service-picker">
        {data?.produtos.filter(p=>(p.nome+' '+p.categoria).toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'))).map(p=>{
          const quantity=quantities[p.id]??0;
          const adjust=(change:number)=>setQuantities(prev=>({...prev,[p.id]:Math.max(0,Math.min(20,(prev[p.id]??0)+change))}));
          return <li key={p.id}><span><b>{p.nome}</b><small>{p.categoria} · {money(p.preco_centavos)}</small></span>
            <div className="service-stepper">
              <button type="button" aria-label={'Remover unidade de '+p.nome} disabled={busy||!quantity} onClick={()=>adjust(-1)}>−</button><span>{quantity}</span>
              <button type="button" aria-label={'Adicionar unidade de '+p.nome} disabled={busy||quantity>=20} onClick={()=>adjust(1)}>+</button>
            </div>
          </li>;
        })}
      </ul>
      <button className="button primary" disabled={busy||!selected}>{editing==='new'?'Enviar comanda à cozinha':'Salvar itens adicionais'} · {selected} {selected===1?'item':'itens'}</button>
    </form>}
    <div className="admin-tabs">
      <button aria-pressed={!closed} type="button" onClick={()=>setClosed(false)}>Abertas</button>
      <button aria-pressed={closed} type="button" onClick={()=>setClosed(true)}>Encerradas</button>
    </div>
    {data && !visible.length && <p>Nenhuma comanda {closed?'encerrada':'aberta'}.</p>}
    {!data && !feedback && <p role="status">Carregando comandas…</p>}
    <div className="service-grid">{visible.map(order=><article className="admin-order" key={order.id}>
      <header><span className="admin-status">{order.status==='pronto para retirada'?'Pronto para servir':order.status}</span><time>{orderDate(order.criado_em)}</time></header>
      <div className="admin-customer"><h3>Mesa {order.mesa}</h3><strong>{money(Number(order.total))}</strong></div>
      {order.cliente!=='Mesa '+order.mesa && <p>{order.cliente}</p>}
      <ul className="admin-order-items">{order.itens.map(item=><li key={item.id}><span>{item.quantidade} × {item.nome}</span><span>{money(item.quantidade*item.preco_centavos)}</span></li>)}</ul>
      {order.observacao && <p>{order.observacao}</p>}
      {order.pagamento==='pago' && <p><strong>Pago no salão</strong>{order.meio_pagamento_salao && ' · '+meiosSalao[order.meio_pagamento_salao]}
        {order.dinheiro_recebido_centavos!=null && ' · Troco '+money(Number(order.dinheiro_recebido_centavos)-Number(order.total))}</p>}
      <div className="admin-order-actions">
        <a className="button secondary" href={'/admin/pedidos/'+order.id+'/imprimir?auto=1'} target="_blank" rel="noopener noreferrer">Imprimir comanda</a>
        {open(order) && order.pagamento==='pendente' && <button className="button secondary" disabled={busy} onClick={()=>{select(order);window.scrollTo(0,0);}}>Adicionar itens</button>}

        {open(order) && order.pagamento==='pendente' && <button className="button primary" disabled={busy} onClick={()=>showPayment(order)}>Receber pagamento</button>}
        {order.pagamento==='pago' && order.status==='pronto para retirada' && <button className="button primary" disabled={busy}
          onClick={()=>void act('PATCH',{id:order.id,acao:'entregue'},'Comanda concluída.')}>Marcar como servido</button>}
      </div>
    </article>)}</div>

    <dialog ref={paymentDialog} className="service-payment" aria-labelledby="service-payment-title" onCancel={e=>{if(busy)e.preventDefault();}}>
      {paymentOrder && <form className="account-form" onSubmit={settle}>
        <h3 id="service-payment-title">Receber pagamento · Mesa {paymentOrder.mesa}</h3>
        <ul className="admin-order-items">{paymentOrder.itens.map(item=><li key={item.id}>
          <span>{item.quantidade} × {item.nome}</span><span>{money(item.quantidade*item.preco_centavos)}</span>
        </li>)}</ul>
        <p className="service-payment-total"><span>Total da mesa</span><strong>{money(total)}</strong></p>
        <label>Forma de pagamento<select required value={method} onChange={e=>{setMethod(e.target.value as MeioSalao|'');setPaymentError('');}}>
          <option value="">Selecione</option>
          {Object.entries(meiosSalao).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select></label>
        {method==='dinheiro' && <>
          <label>Valor recebido (R$)<input inputMode="decimal" value={cash} maxLength={13} placeholder="0,00" required onChange={e=>setCash(e.target.value)}/></label>
          {received!==null && <p role="status">{received<total?'Faltam '+money(total-received):'Troco: '+money(received-total)}</p>}
        </>}
        {method && method!=='dinheiro' && <p>Confirme depois de verificar o recebimento no {method==='pix'?'aplicativo do banco':'terminal de cartão'}.</p>}
        {paymentError && <p role="alert">{paymentError}</p>}
        <div className="admin-order-actions">
          <button className="button secondary" type="button" disabled={busy} onClick={()=>paymentDialog.current?.close()}>Voltar</button>
          <button className="button primary" disabled={busy||!method||(method==='dinheiro'&&(received===null||received<total))}>Confirmar recebimento</button>
        </div>
      </form>}
    </dialog>
    {owner && <StaffAccounts/>}

  </section>;
}

function StaffAccounts(){
  const [team,setTeam]=useState<Staff[]>([]);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const reload=useCallback(async()=>setTeam(await api<Staff[]>('/api/admin/equipe')),[]);
  useEffect(()=>{void reload().catch(e=>setNotice(errorMessage(e)));},[reload]);
  async function update(method:'POST'|'PATCH',body:object,form?:HTMLFormElement){
    setBusy(true);setNotice('');
    try{await api('/api/admin/equipe',method,body);form?.reset();await reload();setNotice('Acesso da equipe atualizado.');}
    catch(e){setNotice(errorMessage(e));}finally{setBusy(false);}
  }
  return <section className="admin-chart-card service-team">
    <h3>Acessos dos atendentes</h3><p>A equipe entra pelo login da loja com o e-mail e a senha definidos aqui.</p>
    {notice && <p role="status">{notice}</p>}
    <form className="account-form" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;void update('POST',Object.fromEntries(new FormData(form)),form);}}>
      <label>Nome<input name="nome" required minLength={2} maxLength={80}/></label>
      <label>E-mail<input name="email" type="email" required maxLength={254}/></label>
      <label>Senha inicial<input name="senha" type="password" autoComplete="new-password" required minLength={8} maxLength={128}/></label>
      <button className="button secondary" disabled={busy}>Cadastrar atendente</button>
    </form>
    <ul className="service-picker">{team.map(person=><li key={person.id}>
      <span><b>{person.nome}</b><small>{person.email} · {person.acesso_ativo?'Ativo':'Bloqueado'}</small></span>
      <button className="button secondary" disabled={busy} onClick={()=>void update('PATCH',{id:person.id,acesso_ativo:!person.acesso_ativo})}>{person.acesso_ativo?'Bloquear acesso':'Reativar acesso'}</button>
    </li>)}</ul>
  </section>;
}
