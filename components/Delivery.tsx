import {useState,useRef,useEffect} from 'react';
import {PhoneInput} from './PhoneInput';
import type {DeliveryAddress} from '../lib/delivery';

export function addressFromForm(data:Record<string,FormDataEntryValue>) {
  return {cep:data.cep,rua:data.rua,bairro:data.bairro,numero:data.numero,
    complemento:data.complemento,cidade:'Teresina',uf:'PI'};
}

export function AddressFields({initial}:{initial?:DeliveryAddress|null}) {
  const [cep,setCep]=useState(initial?.cep??'');
  const [rua,setRua]=useState(initial?.rua??'');
  const [bairro,setBairro]=useState(initial?.bairro??'');
  const [message,setMessage]=useState('');
  const sequence=useRef(0);
  const editedCep=useRef(false);
  useEffect(()=>()=>{sequence.current++;},[]);

  async function lookup() {
    if (!editedCep.current)return;
    editedCep.current=false;
    const digits=cep.replace(/\D/g,'');
    if(digits.length!==8) return;
    const current=++sequence.current;
    try {
      const res=await fetch('https://viacep.com.br/ws/'+digits+'/json/',{signal:AbortSignal.timeout(5000)});
      const data=await res.json();
      if(current!==sequence.current) return;
      if(data.erro || data.localidade!=='Teresina' || data.uf!=='PI') {setMessage('Confira o CEP. A entrega atende Teresina, PI.');return;}
      setRua(data.logradouro || '');setBairro(data.bairro || '');setMessage('Confira o endereço e informe o número.');
    } catch {if(current===sequence.current)setMessage('Consulta indisponível. Preencha o endereço manualmente.');}
  }
  return <div className="address-fields">
    <label>CEP<input name="cep" autoComplete="postal-code" value={cep} onChange={e=>{sequence.current++;editedCep.current=true;setCep(e.target.value);setRua('');setBairro('');setMessage('');}} onBlur={lookup} pattern="64[0-9]{3}-?[0-9]{3}" placeholder="64000-000" required/></label>
    {message && <small role="status">{message}</small>}
    <label>Rua<input name="rua" value={rua} onChange={e=>{sequence.current++;setRua(e.target.value);}} required maxLength={160} autoComplete="address-line1"/></label>
    <label>Número<input name="numero" defaultValue={initial?.numero} required maxLength={16}/></label>
    <label>Bairro<input name="bairro" value={bairro} onChange={e=>{sequence.current++;setBairro(e.target.value);}} required maxLength={100}/></label>
    <label>Complemento <small>(opcional)</small><input name="complemento" defaultValue={initial?.complemento} maxLength={100} autoComplete="address-line2"/></label>
  </div>;
}

export function Delivery({guided=false,initialMethod,savedAddress}:{guided?:boolean;initialMethod?:'retirada'|'delivery';savedAddress?:DeliveryAddress|null}) {
  const [method,setMethod]=useState(initialMethod || (guided?'':'retirada'));
  const [notify,setNotify]=useState(true);
  const [useAlternative,setUseAlternative]=useState(false);
  const useSaved=!!savedAddress && !useAlternative;
  return <>
    <label>{guided?'Como você quer receber seu pedido?':'Receber por'}
      <select required name="modalidade" value={method} onChange={e=>setMethod(e.target.value as typeof method)}>
        {guided && <option disabled value="">Escolha entrega ou retirada</option>}
        <option value="retirada">Retirada no balcão</option>
        <option value="delivery">Entrega em Teresina, PI</option>
      </select>
    </label>
    {guided && method==='retirada' && <p>A retirada será no balcão, em nome da sua conta.</p>}
    {method==='delivery' && <>
      {savedAddress && <label>Endereço de entrega<select name="enderecoTipo" value={useSaved?'cadastrado':'alternativo'} onChange={e=>setUseAlternative(e.target.value==='alternativo')}>
        <option value="cadastrado">Usar endereço cadastrado</option>
        <option value="alternativo">Usar endereço alternativo</option>
      </select></label>}
      {useSaved && savedAddress ? <p className="saved-address">
        <strong>{savedAddress.rua}, {savedAddress.numero}</strong><br/>
        {savedAddress.bairro} · Teresina, PI {savedAddress.complemento && <>· {savedAddress.complemento}</>}
      </p> : <AddressFields/>}
    </>}
    <label><input type="checkbox" checked={notify} onChange={e=>setNotify(e.target.checked)} name="notificar"/> Receber confirmação e cada etapa do pedido por WhatsApp</label>
    {notify && <label>WhatsApp para avisos<PhoneInput name="whatsapp" autoComplete="tel" placeholder="Usar celular do cadastro"/></label>}
  </>;
}
