'use client';
import {useCallback,useEffect,useState} from 'react';
import {api,errorMessage} from '../lib/api';
import {Icon} from './Icon';
import {money,type Product} from '../lib/types';
type Row={cupom:string|null;pagamento:string;editavel:boolean;observacao:string;itens:{id:number;nome:string;quantidade:number}[];id:string;cliente:string;status:string;modalidade:string;resumo:string;total:string;criado_em:string;endereco:null|{rua:string;numero:string;bairro:string;cep:string;complemento:string}};
export function Admin(){
  const [orders,setOrders]=useState<Row[]>([]),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const [products,setProducts]=useState<(Product & {ativo:boolean})[]>([]);
  const [productId,setProductId]=useState(0);
  const product=products.find(p=>p.id===productId);
  const loadProducts=useCallback(async()=>{try{setProducts(await api<(Product & {ativo:boolean})[]>('/api/admin?produtos'));}catch(e){setNotice(errorMessage(e));}},[]);
  useEffect(()=>{void loadProducts();},[loadProducts]);
  const reload=useCallback(async()=>{try{setOrders(await api<Row[]>('/api/admin'));}catch(e){setNotice(errorMessage(e));}},[]);
  useEffect(()=>{void reload();const id=setInterval(reload,20000);return ()=>clearInterval(id);},[reload]);
  async function advance(id:string,status:string){setBusy(true);try{const r=await api<{aviso:string}>('/api/admin','PATCH',{id,status});setNotice('Etapa atualizada. '+r.aviso);}catch(e){setNotice(errorMessage(e));}finally{await reload();setBusy(false);}}
  const [photo,setPhoto]=useState<File|null>(null);
  const [preview,setPreview]=useState('');
  const [filter,setFilter]=useState('Todos');
  const active=(o:Row)=>!['cancelado','concluído'].includes(o.status);
  const activeCount=orders.filter(active).length;
  const visible=orders.filter(o=>filter==='Todos'||(filter==='Em andamento'?active(o):!active(o)));
  useEffect(()=>{
    if(!photo){setPreview('');return;}
    const url=URL.createObjectURL(photo);
    setPreview(url);
    return ()=>URL.revokeObjectURL(url);
  },[photo]);
  async function publish(form:HTMLFormElement){
    setBusy(true);setNotice('');
    try {
      const data=new FormData(form);
      if(product)data.set('id',String(product.id));
      data.set('preco_centavos',String(Math.round(Number(data.get('preco'))*100)));
      const response=await fetch('/api/admin',{method:'POST',body:data});
      if(!response.ok) throw new Error((await response.json().catch(()=>null))?.erro || 'Não foi possível publicar o produto.');
      form.reset();setPhoto(null);setProductId(0);await loadProducts();setNotice('Produto salvo.');
    } catch(e){setNotice(errorMessage(e));} finally {setBusy(false);}
  }
  return <main className="admin-page">
    <header className="admin-mast"><div><span className="admin-brand"><Icon name="burger" size={20}/> Smart Burger</span><h1>Painel do dono</h1></div><div className="admin-pending"><strong>{activeCount}</strong><span>pedidos em<br/>andamento</span></div></header>
    {notice && <p className="admin-feedback" role="status">{notice}</p>}
    <div className="admin-grid"><section className="account-panel"><h2>Gerenciar cardápio</h2><label>Produto<select value={productId} onChange={e=>{setPhoto(null);setProductId(Number(e.target.value));}}><option value={0}>Novo produto</option>{products.map(p=><option key={p.id} value={p.id}>{p.nome}{p.ativo?'':' · indisponível'}</option>)}</select></label>
    <form key={productId} className="account-form" onSubmit={e=>{e.preventDefault();void publish(e.currentTarget);}}>
      <label className="admin-photo">{preview && <img src={preview} alt="Prévia da foto do produto"/>}<span><b>{preview?'Trocar foto':'Adicionar foto'}</b><small>JPG, PNG ou WebP · até 4 MB</small></span>
        <input aria-label="Foto do produto" name="foto" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
          const file=e.target.files?.[0];
          if(file && (file.size>4*1024*1024 || !['image/jpeg','image/png','image/webp'].includes(file.type))){
            e.target.value='';setPhoto(null);setNotice('Escolha uma imagem JPG, PNG ou WebP de até 4 MB.');return;
          }
          setPhoto(file??null);
        }}/></label>
      <label>Nome do produto<input name="nome" defaultValue={product?.nome} maxLength={100} required/></label>
      <label>Descrição<textarea name="descricao" defaultValue={product?.descricao} rows={3} maxLength={1000} required/></label>
      <div className="admin-fields"><label>Categoria<select name="categoria" defaultValue={product?.categoria}><option>Burger</option><option>Acompanhamento</option><option>Bebida</option></select></label>
      <label>Preço (R$)<input name="preco" defaultValue={product?product.preco_centavos/100:undefined} type="number" min="0.01" max="10000" step="0.01" required/></label></div>
      <label>Disponibilidade<select name="ativo" defaultValue={String(product?.ativo??true)}><option value="true">Disponível</option><option value="false">Indisponível</option></select></label>
      <button className="button primary" disabled={busy}>{product?'Salvar alterações':'Publicar no cardápio'} <Icon name="arrow" size={16}/></button>
    </form></section>
    <section className="admin-orders"><header><h2>Pedidos recebidos</h2><button className="text-button" onClick={()=>void reload()}><Icon name="refresh" size={15}/> Atualizar</button></header>
      <div className="admin-tabs">{['Todos','Em andamento','Encerrados'].map(tab=><button key={tab} aria-pressed={filter===tab} onClick={()=>setFilter(tab)}>{tab}</button>)}</div>
      {!visible.length && <p>Nenhum pedido nesta lista.</p>}
      {visible.map(o=>{
        const next=o.status==='recebido'?'em preparo':o.status==='em preparo'?(o.modalidade==='delivery'?'saiu para entrega':'pronto para retirada'):['saiu para entrega','pronto para retirada'].includes(o.status)?'concluído':null;
        const a=o.endereco;
        return <article className="admin-order" key={o.id}>
          <header><span className={'admin-status '+(active(o)?'active':o.status==='cancelado'?'cancelled':'')}>{o.status}</span><time>{new Date(o.criado_em).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</time></header>
          <div className="admin-customer"><h3>{o.cliente}</h3><strong>{money(Number(o.total))}</strong></div>
          <p>{o.resumo}</p><div className="admin-destination"><b>{o.modalidade==='delivery'?'Entrega':'Retirada'}</b>{a && <span>{a.rua}, {a.numero} · {a.bairro} · {a.cep} · Teresina, PI {a.complemento}</span>}</div>
          <p>Pagamento: {o.pagamento}{o.cupom && " · Cupom "+o.cupom}</p>{o.observacao && <p>{o.observacao}</p>}
          {o.status==='recebido' && o.editavel && o.pagamento!=='pago' && <details><summary>Editar pedido</summary><form className="account-form" onSubmit={async e=>{
            e.preventDefault();const data=new FormData(e.currentTarget);setBusy(true);
            try{await api('/api/admin','PATCH',{acao:'editar',id:o.id,cliente:data.get('cliente'),observacao:data.get('observacao'),itens:o.itens.map(i=>({id:i.id,quantidade:Number(data.get(String(i.id)))}))});await reload();setNotice('Pedido atualizado.');}catch(err){setNotice(errorMessage(err));}finally{setBusy(false);}
          }}><label>Nome no pedido<input name="cliente" defaultValue={o.cliente} minLength={2} maxLength={80} required/></label>
          {o.itens.map(i=><label key={i.id}>{i.nome}<input type="number" name={String(i.id)} defaultValue={i.quantidade} min={1} max={20} required/></label>)}
          <label>Observações<textarea name="observacao" defaultValue={o.observacao} maxLength={300}/></label><button className="button secondary" disabled={busy}>Salvar pedido</button></form></details>}
          <details><summary>Código do pedido</summary><code>{o.id}</code></details>
          {next && o.pagamento!=='pendente' && <button className="button secondary" disabled={busy} onClick={()=>advance(o.id,next)}>Marcar como {next}</button>}
          {o.status==='recebido' && o.editavel && o.pagamento!=='pago' && <button className="text-button danger" disabled={busy} onClick={()=>{if(window.confirm('Cancelar este pedido?'))void advance(o.id,'cancelado');}}>Cancelar pedido</button>}
        </article>;
      })}
    </section></div></main>;
}
