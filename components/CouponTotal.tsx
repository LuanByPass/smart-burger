'use client';
import {useState} from 'react';
import {parseCoupon,orderTotal,type Coupon} from '../lib/coupons';
import {money} from '../lib/types';

export function CouponTotal({enabled,subtotal}:{enabled:Coupon[];subtotal:number}){
  const [value,setValue]=useState('');
  let coupon:Coupon|null=null;
  let message='';
  try{const parsed=parseCoupon(value);if(parsed && !enabled.includes(parsed))message='Cupom indisponível.';else coupon=parsed;}catch{message='Cupom inválido.';}
  const total=orderTotal(subtotal,coupon);
  return <div className="cart-totals">
    {enabled.length>0 && <label>Cupom de desconto<input name="cupom" value={value} autoComplete="off" maxLength={32} onChange={e=>{
      const next=e.target.value.trim().toLowerCase();
      setValue(next);
      try{const parsed=parseCoupon(next);e.target.setCustomValidity(parsed && !enabled.includes(parsed)?'Cupom indisponível.':'');}catch{e.target.setCustomValidity('Confira o código do cupom.');}
    }}/></label>}
    {message && <small role="status">{message}</small>}
    {coupon && <><div><span>Subtotal</span><span>{money(subtotal)}</span></div><div><span>Desconto · {coupon}</span><span>− {money(subtotal-total)}</span></div></>}
    <div className="cart-total" aria-live="polite"><strong>Total a pagar</strong><strong>{money(total)}</strong></div>
  </div>;
}
