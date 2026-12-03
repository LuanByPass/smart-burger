'use client';
import {useState,useRef,type FormEvent} from 'react';
import {api,errorMessage} from '../lib/api';
import type {AccountUser} from './Account';
import {AddressFields,addressFromForm} from './Delivery';
import {PhoneInput,formatPhone} from './PhoneInput';

type Details=AccountUser & {celular:string|null;email:string|null};
export function Profile({onSave}:{onSave:(user:AccountUser)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [profile,setProfile]=useState<Details|null>(null),[phone,setPhone]=useState(''),[challenge,setChallenge]=useState('');
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const [tab,setTab]=useState<'dados'|'endereco'|'celular'>('dados');
  async function refresh(){
    const data=await api<Details>('/api/conta');
    if(!data.id)throw Error('Sua sessão expirou. Entre novamente.');
    setProfile(data);setPhone(data.celular||'');onSave(data);
  }
  async function open(){
    setNotice('');setChallenge('');setTab('dados');setProfile(null);setBusy(true);dialog.current?.showModal();
    try{await refresh();}catch(e){setNotice(errorMessage(e));}finally{setBusy(false);}
  }
  async function submit(e:FormEvent<HTMLFormElement>,acao:string){
    e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);setNotice('');
    try{
      const result=await api<{desafio?:string}>('/api/conta','PATCH',acao==='endereco'
        ? {acao,endereco:addressFromForm(data)} : {...data,acao,celular:phone,desafio:challenge});
      if(result.desafio){setChallenge(result.desafio);setNotice('Código enviado ao novo WhatsApp. Ele vale por cinco minutos.');}
      else{await refresh();setChallenge('');setNotice('Alterações salvas.');}
    }catch(err){setNotice(errorMessage(err));}finally{setBusy(false);}
  }
  return <><button type="button" onClick={open}>Editar perfil</button>
    <dialog className="login-dialog profile-dialog" ref={dialog} aria-label="Editar perfil" onCancel={e=>{if(busy)e.preventDefault();}}>
      <section className="account-panel"><button className="login-close" aria-label="Fechar perfil" disabled={busy} onClick={()=>dialog.current?.close()}>×</button>
      <header className="profile-header"><h2>Meu perfil</h2>{profile && <p>{profile.nome}</p>}</header>
      {notice && <p role="status">{notice}</p>}
      {profile && <>
      <nav className="profile-tabs" aria-label="Seções do perfil">
        <button type="button" aria-pressed={tab==='dados'} disabled={busy} onClick={()=>{setTab('dados');setNotice('');}}>Meus dados</button>
        <button type="button" aria-pressed={tab==='endereco'} disabled={busy} onClick={()=>{setTab('endereco');setNotice('');}}>Endereço</button>
        <button type="button" aria-pressed={tab==='celular'} disabled={busy} onClick={()=>{setTab('celular');setNotice('');}}>Celular</button>
      </nav>
      {tab==='dados' && <section className="profile-card"><h3>Dados de acesso</h3><form className="account-form" key={profile.email??'sem-email'} onSubmit={e=>submit(e,'dados')}>
        <label>Nome<input name="nome" defaultValue={profile.nome} required minLength={2} maxLength={80} autoComplete="name"/></label>
        <label>E-mail<input name="email" type="email" defaultValue={profile.email||''} required={!profile.celular} maxLength={254} autoComplete="email"/></label>
        <label>Senha atual <small>(ao alterar o e-mail de acesso)</small><input name="senha" type="password" autoComplete="current-password" maxLength={128}/></label>
        <button className="button primary" disabled={busy}>Salvar dados</button>
      </form></section>}
      {tab==='endereco' && <section className="profile-card"><h3>Endereço principal</h3><p>Use este endereço para entregas em Teresina, PI.</p>
        <form className="account-form" onSubmit={e=>submit(e,'endereco')} key={JSON.stringify(profile.endereco)}>
          <AddressFields initial={profile.endereco}/>
          <button className="button primary" disabled={busy}>Salvar endereço</button>
        </form>
        {profile.endereco && <button type="button" className="button secondary" disabled={busy} onClick={async()=>{
          setBusy(true);setNotice('');
          try{await api('/api/conta','PATCH',{acao:'endereco',endereco:null});await refresh();setNotice('Endereço removido.');}
          catch(e){setNotice(errorMessage(e));}finally{setBusy(false);}
        }}>Remover endereço</button>}
      </section>}
      {tab==='celular' && <section className="profile-card"><h3>Celular e WhatsApp</h3><form className="account-form" key={challenge || profile.celular || 'novo'} onSubmit={e=>submit(e,challenge?'confirmar':'celular')}>
        <label>Celular de acesso<PhoneInput value={phone} onValueChange={setPhone} disabled={!!challenge} required autoComplete="tel"/></label>
        {challenge?<label>Código do WhatsApp<input name="codigo" pattern="[0-9]{6}" required inputMode="numeric" autoComplete="one-time-code"/></label>:
          <label>Senha atual para trocar o celular<input type="password" name="senha" required autoComplete="current-password"/></label>}
        <button className="button secondary" disabled={busy||(!challenge&&formatPhone(phone).replace(/^\+55\s*/, '')===formatPhone(profile.celular||'').replace(/^\+55\s*/, ''))}>{challenge?'Confirmar novo celular':'Verificar novo celular'}</button>
        {challenge && <button type="button" disabled={busy} onClick={()=>{setChallenge('');setNotice('');}}>Solicitar outro código</button>}
      </form></section>}</>}</section>
    </dialog></>;
}
