'use client';

import {useEffect} from 'react';

export function PrintOrderButton({auto}:{auto:boolean}){
  useEffect(()=>{
    if(!auto)return;
    let active=true;
    void document.fonts.ready.then(()=>{if(active)window.print();});
    return ()=>{active=false;};
  },[auto]);
  return <button type="button" className="button primary print-actions" onClick={()=>window.print()}>Imprimir ficha</button>;
}
