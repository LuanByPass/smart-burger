'use client';

import {useState,type ComponentPropsWithoutRef} from 'react';

export function formatPhone(value:string) {
  const partial=value.trim();
  if (partial==='+' || partial==='+5') return partial;
  const digits=value.replace(/\D/g,'');
  const international=value.trimStart().startsWith('+55') || (digits.length>11 && digits.startsWith('55'));
  const local=(international?digits.slice(2):digits).slice(0,11);
  const prefix=international?'+55':'';
  if (!local) return prefix;
  const area=local.slice(0,2);
  if (local.length<=2) return (prefix?prefix+' ':'')+'('+area;
  const subscriber=local.slice(2);
  const split=subscriber.startsWith('9') || subscriber.length>8 ? 5 : 4;
  const suffix=subscriber.slice(split);
  return (prefix?prefix+' ':'')+'('+area+') '+subscriber.slice(0,split)+(suffix?'-'+suffix:'');
}

type Props = Omit<ComponentPropsWithoutRef<'input'>,'type'|'value'|'defaultValue'|'onChange'> & {
  value?:string;
  onValueChange?:(value:string)=>void;
};

export function PhoneInput({value,onValueChange,placeholder='(86) 99999-9999',...props}:Props) {
  const [draft,setDraft]=useState('');
  return <input {...props} type="tel" inputMode="tel" placeholder={placeholder} value={value===undefined?draft:formatPhone(value)} onChange={event=>{
    const input=event.currentTarget;
    const position=input.selectionStart??input.value.length;
    const digitsBefore=input.value.slice(0,position).replace(/\D/g,'').length;
    const formatted=formatPhone(input.value);
    setDraft(formatted);
    onValueChange?.(formatted);
    const digitPositions=[...formatted.matchAll(/\d/g)];
    const caret=position===input.value.length?formatted.length:
      digitsBefore?((digitPositions[digitsBefore-1]?.index??formatted.length-1)+1):0;
    requestAnimationFrame(()=>{
      if(document.activeElement===input && input.value===formatted)input.setSelectionRange(caret,caret);
    });
  }}/>;
}
