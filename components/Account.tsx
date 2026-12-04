'use client';
import {useRef,useState,type ReactNode} from 'react';
import {api,errorMessage} from '../lib/api';
import {Comandas} from './Comandas';
import {Admin} from './Admin';
import {Profile} from './Profile';
import {PhoneInput} from './PhoneInput';
import type {DeliveryAddress} from '../lib/delivery';
export type AccountUser={id:string;nome:string;papel:'comprador'|'dono'|'atendente';endereco?:DeliveryAddress|null};
export function Account({initialUser,shop}:{initialUser:AccountUser|null;shop:(id:string|null,login:(checkout?:boolean)=>void,address?:DeliveryAddress|null)=>ReactNode}) {
  const [user,setUser]=useState<AccountUser|null>(initialUser),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [ownerShop,setOwnerShop]=useState(false);
  const [mode,setMode]=useState<'login'|'cadastro'|'anterior'|'vincular'>('login');


  const [pending,setPending]=useState<{desafio:string;celular:string}|null>(null);
  function switchMode(next:typeof mode){setMode(next);setPending(null);setError('');}
  const dialog=useRef<HTMLDialogElement>(null);
  const [checkout,setCheckout]=useState(false);
  function login(forCheckout=false){
    setCheckout(forCheckout);switchMode('login');dialog.current?.showModal();
  }
  return <>{user && <div className="account-bar"><span>{user.nome} · {user.papel==='dono'?'Administração':user.papel==='atendente'?'Atendimento presencial':'Minha conta'}</span>{user.papel==='dono' && <button onClick={()=>{setOwnerShop(v=>!v);window.scrollTo(0,0);}}>{ownerShop?'Voltar ao painel':'Acessar loja'}</button>}{user.papel!=='atendente' && <Profile onSave={setUser}/>}<button disabled={busy} onClick={async()=>{
    setBusy(true);try{await api('/api/conta','DELETE');history.replaceState(null,'','/');window.location.replace('/');}catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }}>Sair</button>{error && <span role="alert">{error}</span>}</div>}{user?.papel==='atendente'?<main className="admin-page"><Comandas/></main>:user?.papel==='dono'&&!ownerShop?<Admin/>:shop(user?.id ?? null,login,user?.endereco)}
  <dialog className="login-dialog" ref={dialog} onClose={()=>dialog.current?.querySelector('form')?.reset()} aria-labelledby="login-title" onCancel={e=>{if(busy)e.preventDefault();}}><section className="account-panel"><button className="login-close" disabled={busy} onClick={()=>dialog.current?.close()} aria-label="Fechar login">×</button><span className="eyebrow">Smart Burger</span><h1 id="login-title">{pending?'Confirme seu WhatsApp':mode==='cadastro'?'Criar minha conta':mode==='vincular'?'Vincular celular':'Entrar na sua conta'}</h1>
    {pending?<p>Digite o código de seis dígitos enviado para {pending.celular}. Ele vale por cinco minutos.</p>:checkout && <p>Seu pedido fica no carrinho enquanto você entra.</p>}
    <form className="account-form" key={pending?.desafio || mode} onSubmit={async e=>{
      e.preventDefault();
      const data=Object.fromEntries(new FormData(e.currentTarget));
      setBusy(true);setError('');
      try {
        if(!pending && (mode==='cadastro'||mode==='vincular')){
          const result=await api<{desafio:string}>('/api/conta','POST',{...data,acao:mode});
          setPending({...result,celular:String(data.celular)});
        } else {
          setUser(await api<AccountUser>('/api/conta','POST',{...data,...pending,acao:pending?'confirmar':mode}));
          dialog.current?.close();
        }
      } catch(err){setError(errorMessage(err));} finally {setBusy(false);}
    }}>
      {!pending && mode==='cadastro' && <label>Nome<input name="nome" minLength={2} maxLength={80} required autoComplete="name"/></label>}
      {!pending && mode!=='anterior' && <label>Celular com DDD<PhoneInput name="celular" autoComplete="tel" required/></label>}
      {!pending && (mode==='anterior'||mode==='vincular'||mode==='cadastro') && <label>{mode==='cadastro'?'E-mail de acesso':'E-mail'}<input name="email" type="email" required autoComplete="username"/></label>}
      {pending && <label>Código do WhatsApp<input name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label>}
      {(pending ? mode==='cadastro' : mode!=='cadastro') && <label>{pending?'Crie sua senha':'Senha'}<input name="senha" type="password" minLength={8} maxLength={128} autoComplete={pending?'new-password':'current-password'} required/></label>}
      {error && <p role="alert">{error}</p>}
      <button className="button primary" disabled={busy}>{busy?'Aguarde…':pending?'Confirmar e entrar':mode==='cadastro'||mode==='vincular'?'Receber código pelo WhatsApp':'Entrar'}</button>
    </form>
    <div className="account-switch">{pending?<button disabled={busy} onClick={()=>switchMode(mode)}>Voltar e solicitar outro código</button>:<>
      {mode==='login'?<>Ainda não tem conta? <button disabled={busy} onClick={()=>switchMode('cadastro')}>Criar conta</button><br/><button disabled={busy} onClick={()=>switchMode('anterior')}>Entrar com e-mail</button></>:<button disabled={busy} onClick={()=>switchMode('login')}>Entrar com celular</button>}
      {mode==='anterior' && <button disabled={busy} onClick={()=>switchMode('vincular')}>Vincular meu celular à conta</button>}
    </>}</div></section></dialog></>;
}
