'use client';
import { useEffect, useRef, useState } from 'react';
import type {CartProps} from './Cart';
import {CouponTotal} from './CouponTotal';
import {Delivery,addressFromForm} from './Delivery';
import {money} from '../lib/types';
import { Icon } from './Icon';
import { api, errorMessage } from '../lib/api';
import {isUUID} from '../lib/validation';
import {ChefSupport} from './ChefSupport';

type Message = { role: 'user' | 'assistant'; text: string; pedidoId?:string };
const prompts = ['Um combo de até R$ 45', 'Quero uma opção sem carne', 'Gosto de um toque picante'];

function ChatMessage({role,text,pedidoId}:Message) {
  const chef = role === 'assistant';
  const displayText = chef
    ? text.replace(/[ \t]*\(\s*id\s*[:#]?\s*\d+\s*\)/gi,'')
    : text;
  return <div className={`chat-message ${role}`}>
    <small className="message-author">{chef && <Icon name="spark" size={15}/>}
      {chef ? 'Chef Smart' : 'Você'}
    </small>
    <div className="bubble">{displayText}{pedidoId && <p><a href={'/?area=pedidos#pedido='+encodeURIComponent(pedidoId)}>Abrir em Meus pedidos</a></p>}</div>
  </div>;
}

export function Assistant({ onBrowse,cartProps,userId }: { userId:string|null; onBrowse: () => void; cartProps:CartProps }) {
  const [items,setItems]=useState<{id:number;quantidade:number}[]>([]);
  const [method,setMethod]=useState<'delivery'|'retirada'>();
  const total=items.reduce((sum,i)=>sum+i.quantidade*(cartProps.products.find(p=>p.id===i.id)?.preco_centavos||0),0);
  const unavailable=items.some(i=>!cartProps.products.some(p=>p.id===i.id));
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const answerEnd = useRef<HTMLDivElement>(null);
  useEffect(() => { if (messages.length) answerEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [messages, busy]);
  useEffect(() => {
    let active = true;
    api<Message[]>('/api/ia').then(rows => { if (active) setMessages(rows); })
      .catch(e => { if (active) setError(errorMessage(e)); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [userId]);
  useEffect(()=>{
    const token=new URLSearchParams(location.hash.slice(1)).get('rascunho');
    if (!isUUID(token)) return;
    let active=true;
    api<{itens:typeof items;modalidade:typeof method}>('/api/ia/whatsapp?rascunho='+encodeURIComponent(token))
      .then(draft=>{if(active){setItems(draft.itens);setMethod(draft.modalidade??undefined);}})
      .catch(e=>{if(active)setError(errorMessage(e));});
    return ()=>{active=false;};
  },[]);
  async function ask(text: string) {
    if (busy || text.trim().length < 1) return;
    setBusy(true); setError('');
    try {
      const data = await api<{ resposta: string; itens?:typeof items; modalidade?:typeof method; pedidoId?:string }>('/api/ia', 'POST', { pergunta: text.trim(),itens:items,historico:messages.slice(-6).map(m=>({role:m.role,text:m.text.slice(0,700)})) });
      if(data.itens)setItems(data.itens);
      if(data.modalidade)setMethod(data.modalidade);
      setMessages(previous => [...previous, { role: 'user', text: text.trim() }, { role: 'assistant', text: data.resposta,pedidoId:data.pedidoId }]);
      setQuestion('');
    } catch (cause) { setError(errorMessage(cause)); setQuestion(text); }
    finally { setBusy(false); }
  }
  return <section className="assistant-page" aria-labelledby="assistant-title">
    <div className="page-intro"><span className="eyebrow"><Icon name="spark" size={15}/> UMA AJUDINHA NA ESCOLHA</span><h1 id="assistant-title">Sua fome tem um match.</h1><p>Conte o que você gosta. O Chef Smart encontra uma combinação no nosso cardápio.</p></div>
    <div className="prompt-list chef-actions">
      {['Onde está meu pedido?','Como faço para pagar?','Quero repetir meu último pedido','Somos quatro e temos R$ 120'].map(prompt=><button key={prompt} type="button" disabled={busy} onClick={()=>void ask(prompt)}>{prompt}</button>)}
    </div>
    <div className="assistant-layout">
      <div className="chat-panel"><div className="chat-header"><div className="chef-avatar"><Icon name="spark" size={24}/></div><div><h2>Chef Smart</h2><span>Seu assistente de sabores</span></div><span className="ai-label">IA</span></div>
        <div className="chat-messages" role="log" aria-live="polite" aria-label="Conversa com o Chef Smart">
          <ChatMessage role="assistant" text={'Oi! O que vai pedir hoje?\nPosso sugerir um combo ou montar seu pedido com os itens e as quantidades que você escolher.'}/>
          {messages.map((message, index) => <ChatMessage key={index} {...message}/>)}
          {busy && <div className="chat-message assistant"><div className="bubble typing"><span/><span/><span/><span className="sr-only">O Chef está preparando uma sugestão...</span></div></div>}
          <div ref={answerEnd}/>
        </div>
        {items.length>0 && <section className="chef-review" aria-labelledby="chef-review-title">
          <h2 id="chef-review-title">Seu pedido para a loja</h2>
          <ul>{items.map(i=>{const p=cartProps.products.find(p=>p.id===i.id);return <li key={i.id}><span>{i.quantidade} × {p?.nome||'Item indisponível'}</span><strong>{p?money(i.quantidade*p.preco_centavos):'—'}</strong></li>;})}</ul>

          <form className="checkout-form" onSubmit={e=>{
            e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));
            void cartProps.onCheckout({cupom:data.cupom,modalidade:data.modalidade,notificar:data.notificar==='on',whatsapp:data.whatsapp,
              enderecoCadastrado:data.enderecoTipo==='cadastrado',endereco:addressFromForm(data)},items);
          }}>
            <CouponTotal enabled={cartProps.coupons} subtotal={total}/><Delivery key={method||'escolher'} guided initialMethod={method} savedAddress={cartProps.savedAddress}/>
            {unavailable && <p role="alert">Peça ao Chef para substituir o item indisponível.</p>}
            {cartProps.error && <p role="alert">{cartProps.error}</p>}
            <button className="button primary" disabled={busy||cartProps.busy||unavailable}>{cartProps.busy?'Enviando…':userId?'Confirmar e enviar à loja':'Entrar para enviar à loja'}</button>
            <small>{cartProps.payments?'Se houver saldo a pagar, acesse Meus pedidos.':'Pedido de demonstração, com pagamento simulado.'}</small>
          </form>
        </section>}
        {messages.length === 0 && <div className="prompt-list">{prompts.map(prompt => <button disabled={busy} type="button" key={prompt} onClick={() => { setQuestion(prompt); void ask(prompt); }}>{prompt}<Icon name="arrow" size={14}/></button>)}</div>}
        <ChefSupport key={userId} userId={userId} onAsk={ask} busy={busy}/>
        <form className="chat-form" onSubmit={event => { event.preventDefault(); void ask(question); }}>
          {error && <p role="alert" className="inline-error">{error}</p>}
          <label className="sr-only" htmlFor="chef-question">Pergunte ao Chef Smart</label><div className="chat-input"><textarea id="chef-question" value={question} onChange={event => setQuestion(event.target.value)} required minLength={1} maxLength={500} placeholder="Ex.: quero dois Classic Smash e uma batata para retirada" disabled={busy} rows={2}/><button className="send-button" disabled={busy || question.trim().length < 1} aria-label="Enviar pergunta"><Icon name="send" size={20}/></button></div><div className="chat-form-meta"><span>Não envie dados pessoais.</span><span>{question.length}/500</span></div>
        </form>
      </div>
      <aside className="chef-sidebar"><div className="chef-note"><span className="eyebrow">BOM SABER</span><h2>Mais sabor.<br/>Menos indecisão.</h2><ul><li><Icon name="bag"/><span><strong>Cabe no seu bolso</strong>Combinações dentro do orçamento que você informar.</span></li><li><Icon name="burger"/><span><strong>Tem a sua cara</strong>Sugestões de acordo com seu gosto e o cardápio atual.</span></li><li><Icon name="check"/><span><strong>A escolha é sua</strong>Peça alterações por aqui e confirme o resumo para enviar à loja.</span></li></ul><button className="button secondary" onClick={onBrowse}>Voltar ao cardápio <Icon name="arrow" size={16}/></button></div><p className="ai-disclaimer"><Icon name="info" size={18}/><span>A IA pode errar. Confira valores e ingredientes no cardápio. Para alergias e restrições alimentares, confirme com a equipe.</span></p></aside>
    </div>
  </section>;
}
