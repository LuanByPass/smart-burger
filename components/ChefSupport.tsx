'use client';

import {useEffect,useState} from 'react';
import {api,errorMessage} from '../lib/api';

type Ticket={id:string;mensagem:string;resposta:string|null};
type QueueEntry={id:string;nome:string;mensagem:string;whatsapp:boolean};

export function ChefSupport({userId,onAsk,busy}:{userId:string|null;onAsk:(text:string)=>Promise<void>;busy:boolean}){
  const [open,setOpen]=useState(false);
  const [issue,setIssue]=useState('');
  const [command,setCommand]=useState('');
  const [notice,setNotice]=useState('');
  const [tickets,setTickets]=useState<Ticket[]>([]);
  const [working,setWorking]=useState(false);
  useEffect(()=>{
    if(!userId)return;
    let active=true;
    const refresh=()=>api<Ticket[]>('/api/ia/atendimento').then(rows=>{if(active)setTickets(rows);}).catch(()=>{});
    void refresh();
    const timer=setInterval(refresh,12000);
    return ()=>{active=false;clearInterval(timer);};
  },[userId]);

  async function link(remove=false){
    setWorking(true);setNotice('');
    try{
      const data=await api<{comando?:string}>('/api/ia/vinculo',remove?'DELETE':'POST');
      setCommand(data.comando??'');
      setNotice(remove?'Vínculo removido.':'Copie o comando e envie no WhatsApp da loja em até 10 minutos.');
    }catch(e){setNotice(errorMessage(e));}finally{setWorking(false);}
  }

  return <section className="chef-support" aria-label="Atendimento e WhatsApp">
    <button type="button" className="text-button" aria-expanded={open} onClick={()=>setOpen(!open)}>Falar com a equipe</button>
    {userId && <button type="button" className="text-button" disabled={working} onClick={()=>void link()}>Vincular WhatsApp</button>}
    {command && <div className="chef-support-code"><code>{command}</code><button type="button" className="button secondary" onClick={async()=>{
      try{await navigator.clipboard.writeText(command);setNotice('Comando copiado.');}catch{setNotice('Selecione e copie o comando.');}
    }}>Copiar</button></div>}
    {notice && <p role="status">{notice}</p>}
    {open && <>
      {userId ? <form onSubmit={async e=>{e.preventDefault();await onAsk('Atendente: '+issue.trim());setIssue('');}}>
        <label>Como a equipe pode ajudar?<textarea required maxLength={480} value={issue} onChange={e=>setIssue(e.target.value)}/></label>
        <button className="button secondary" disabled={busy||!issue.trim()}>Solicitar atendimento</button>
      </form> : <p>Entre na sua conta para solicitar atendimento.</p>}
      {userId && <button type="button" className="text-button" disabled={working} onClick={()=>void link(true)}>Desvincular WhatsApp</button>}
    </>}
    {tickets.slice(0,2).map(ticket=><div key={ticket.id} className="chef-support-ticket">
      <strong>{ticket.resposta?'Resposta da equipe':'Aguardando a equipe'}</strong>
      <p>{ticket.resposta??ticket.mensagem.replace(/^Atendente:\s*/i,'')}</p>
    </div>)}
  </section>;
}

export function ChefSupportQueue(){
  const [rows,setRows]=useState<QueueEntry[]>([]);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  async function refresh(){
    try{setRows(await api<QueueEntry[]>('/api/ia/atendimento'));}catch(e){setNotice(errorMessage(e));}
  }
  useEffect(()=>{
    void refresh();
    const timer=setInterval(refresh,15000);
    return ()=>clearInterval(timer);
  },[]);
  return <section className="account-panel chef-support-queue">
    <header><h2>Atendimentos do Chef Smart</h2><button type="button" className="text-button" onClick={()=>void refresh()}>Atualizar</button></header>
    {notice && <p role="status">{notice}</p>}
    {!rows.length && <p>Nenhum atendimento aguardando resposta.</p>}
    {rows.map(row=><form key={row.id} className="account-form" onSubmit={async event=>{
      event.preventDefault();setBusy(true);setNotice('');
      const resposta=new FormData(event.currentTarget).get('resposta');
      try{const result=await api<{aviso:string}>('/api/ia/atendimento','PATCH',{id:row.id,resposta});setNotice(result.aviso);await refresh();}
      catch(e){setNotice(errorMessage(e));}finally{setBusy(false);}
    }}>
      <strong>{row.nome} · {row.whatsapp?'WhatsApp':'Site'}</strong><p>{row.mensagem}</p>
      <label>Resposta<textarea name="resposta" minLength={2} maxLength={1500} required/></label>
      <button className="button primary" disabled={busy}>Responder e encerrar</button>
    </form>)}
  </section>;
}
