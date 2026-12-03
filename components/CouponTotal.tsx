'use client';
import {useState} from 'react';
import {parseCoupon,orderTotal,type Coupon} from '../lib/coupons';
import {money} from '../lib/types';

export function CouponTotal({enabled,subtotal}:{enabled:boolean;subtotal:number}){
  const [value,setValue]=useState('');
  let coupon:Coupon|null=null;
  let invalid=false;
  try{coupon=parseCoupon(value);}catch{invalid=true;}
  const total=orderTotal(subtotal,coupon);
  return <div className="cart-totals">
    {enabled && <label>Cupom de desconto<input name="cupom" value={value} autoComplete="off" maxLength={32} onChange={e=>{
      const next=e.target.value.trim().toLowerCase();
      setValue(next);
      try{parseCoupon(next);e.target.setCustomValidity('');}catch{e.target.setCustomValidity('Confira o código do cupom.');}
    }}/></label>}
    {invalid && <small role="status">Cupom inválido.</small>}
    {coupon && <><div><span>Subtotal</span><span>{money(subtotal)}</span></div><div><span>Desconto · {coupon}</span><span>− {money(subtotal-total)}</span></div></>}
    <div className="cart-total" aria-live="polite"><strong>Total a pagar</strong><strong>{money(total)}</strong></div>
  </div>;
}
