'use client';

import { useState, useEffect, type FormEvent } from 'react';
import { api, errorMessage } from '../lib/api';
import type { Order } from '../lib/types';

type Pix = {estado:'pendente'; codigo:string; imagem?:string; validade?:string} |
  {estado:'dados'|'processando'|'pago'|'encerrado'};

export function OrderPayment({order,onRefresh}:{order:Order;onRefresh:(id:string)=>Promise<void>}) {
  const [showForm,setShowForm] = useState(false);
  const [pix,setPix] = useState<Pix|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [copied,setCopied] = useState(false);
  const [confirmSwitch,setConfirmSwitch] = useState(false);
  const existingPix = order.meio_pagamento === 'pix';
  const endpoint = '/api/pagamento/pix';

  useEffect(()=>{
    if (!existingPix) return;
    let active=true;
    async function check() {
      try {
        const result = await api<Pix>(endpoint+'?id='+order.id);
        if (!active) return;
        setPix(result); setError('');
        if (result.estado==='pago' || result.estado==='encerrado') await onRefresh(order.id);
      } catch (e) { if (active) setError(errorMessage(e)); }
    }
    void check();
    const timer=setInterval(check,15000);
    return ()=>{active=false;clearInterval(timer);};
  },[order.id,existingPix,onRefresh]);

  async function generate(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    setBusy(true); setError('');
    try {
      const result=await api<Pix>(endpoint,'POST',{id:order.id,email:fields.get('email'),cpf:fields.get('cpf')});
      setPix(result);
      if(result.estado==='pago') await onRefresh(order.id);
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }

  async function openCheckout() {
    setBusy(true); setError('');
    try {
      const result=await api<{url:string}>('/api/pagamento','POST',{id:order.id});
      window.location.assign(result.url);
    } catch (e) { setError(errorMessage(e)); setBusy(false); }
  }

  async function switchPayment() {
    setBusy(true); setError('');
    try {
      const result=await api<Pix>(endpoint,'PATCH',{id:order.id});
      setConfirmSwitch(false);
      setPix(result);
      await onRefresh(order.id);
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }

  const hasCode = pix?.estado==='pendente';
  return <section className="payment-options" aria-label="Pagamento do pedido">
    {error && <p role="alert" className="inline-error">{error}</p>}
    {hasCode ? <>
      <h3>Pague pelo app do seu banco</h3>
      <p>Escaneie o QR Code ou use o Pix Copia e Cola.</p>
      {pix.imagem && <img src={'data:image/png;base64,'+pix.imagem} alt="QR Code Pix deste pedido" width="192" height="192"/>}
      <label>Pix Copia e Cola<input readOnly value={pix.codigo} onFocus={e=>e.target.select()}/></label>
      <button className="button primary" onClick={async()=>{
        try {await navigator.clipboard.writeText(pix.codigo);setCopied(true);}
        catch {setError('Selecione o código no campo acima e copie manualmente.');}
      }}>{copied?'Código copiado':'Copiar código Pix'}</button>
      {pix.validade && <small>Válido até {new Date(pix.validade).toLocaleString('pt-BR')}.</small>}
      <p role="status">Aguardando a confirmação do pagamento.</p>
    </> : pix?.estado==='processando' || pix?.estado==='pago' ? <p role="status">{pix.estado==='pago'?'Pagamento confirmado.':'Aguardando o Mercado Pago atualizar a cobrança.'}</p>
    : <>
      {pix?.estado==='encerrado' && <p role="status">A cobrança anterior foi encerrada. Você pode gerar outro Pix.</p>}
      {order.meio_pagamento!=='checkout' && <>
        <h3>Pix sem conta no Mercado Pago</h3>
        {(showForm || pix?.estado==='dados') ? <form onSubmit={generate}>
          <label>E-mail do pagador<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
          <label>CPF do pagador<input name="cpf" inputMode="numeric" placeholder="000.000.000-00" required maxLength={14} pattern={'[0-9]{3}\\.?[0-9]{3}\\.?[0-9]{3}\\x2d?[0-9]{2}'}/></label>
          <button className="button primary" disabled={busy}>{busy?'Aguarde…':'Gerar Pix'}</button>
        </form> : existingPix ? <p role="status">Consultando seu Pix…</p> :
          <button className="button primary" disabled={busy} onClick={()=>setShowForm(true)}>Pagar com Pix</button>}
      </>}
      {!existingPix && <button className="button secondary" disabled={busy} onClick={openCheckout}>
        {order.meio_pagamento==='checkout'?'Continuar no Mercado Pago':'Outras formas no Mercado Pago'}
      </button>}
    </>}
    {(hasCode || existingPix) && pix?.estado!=='pago' && (confirmSwitch ? <>
      <p>O código Pix será cancelado e você poderá escolher outra forma de pagamento.</p>
      <button className="button primary" disabled={busy} onClick={switchPayment}>
        {busy?'Verificando Pix…':'Cancelar Pix e trocar'}
      </button>
      <button className="button secondary" disabled={busy} onClick={()=>setConfirmSwitch(false)}>Manter Pix</button>
    </> : <button className="button secondary" disabled={busy} onClick={()=>setConfirmSwitch(true)}>Trocar forma de pagamento</button>)}
  </section>;
}
