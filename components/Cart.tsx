'use client';
import {useId} from 'react';
import {CouponTotal} from './CouponTotal';
import { Delivery, addressFromForm } from './Delivery';
import { Icon } from './Icon';
import { Quantity } from './Quantity';
import { FoodImage } from './FoodImage';
import { productStyle } from '../lib/catalog';
import { money, type Product } from '../lib/types';

import type {DeliveryAddress} from '../lib/delivery';

import type {Coupon} from '../lib/coupons';

export type CartProps = {
  savedAddress?:DeliveryAddress|null;
  coupons:Coupon[]; payments:boolean; guided?:boolean;
  products: Product[];
  cart: Record<number, number>;
  onQuantity: (id: number, delta: number) => void;
  onCheckout: (details: Record<string,unknown>, chefItems?:{id:number;quantidade:number}[]) => Promise<void>;
  busy: boolean;
  error: string;
  onBrowse: () => void;
};

export function Cart({ products, cart, onQuantity, onCheckout, busy, error, onBrowse,payments,guided,coupons,savedAddress }: CartProps) {
  const titleId=useId();

  const items = products.filter(product => cart[product.id] > 0);
  const count = items.reduce((sum, product) => sum + cart[product.id], 0);
  const total = items.reduce((sum, product) => sum + product.preco_centavos * cart[product.id], 0);
  return <aside className="cart-card" aria-labelledby={titleId}>
    <div className="cart-title"><div className="cart-heading-icon"><Icon name="bag"/></div><h2 id={titleId}>Seu pedido</h2><span className="count-pill">{count}</span></div>
    <div className="cart-body" tabIndex={0} role="region" aria-label="Itens e finalização do pedido">
      {!items.length ? <div className="empty-cart"><div className="empty-bag"><Icon name="bag" size={38}/><span>+</span></div><h3>Tá faltando sabor aqui.</h3><p>Escolha seu burger favorito.<br/>A gente cuida da combinação.</p><button type="button" className="text-button" onClick={onBrowse}>Explorar cardápio <Icon name="arrow" size={16}/></button></div> : <>
        <div className="cart-items">{items.map(product => <div className="cart-item" key={product.id}>
          <FoodImage src={productStyle(product).image} alt=""/>
          <div className="cart-item-details"><strong>{product.nome}</strong><span>{money(product.preco_centavos)}</span><Quantity value={cart[product.id]} name={product.nome} disabled={busy} onChange={delta => onQuantity(product.id, delta)}/></div>
          <button disabled={busy} type="button" className="icon-button remove-item" aria-label={`Remover ${product.nome}`} onClick={() => onQuantity(product.id, -cart[product.id])}><Icon name="close" size={14}/></button>
        </div>)}</div>
        {products.some(p=>p.categoria!=='Burger' && !cart[p.id]) && <section><h3>Quer acrescentar algo?</h3><div className="extra-list">{products.filter(p=>p.categoria!=='Burger' && !cart[p.id]).slice(0,4).map(p=><button type="button" key={p.id} disabled={busy} onClick={()=>onQuantity(p.id,1)}>+ {p.nome} · {money(p.preco_centavos)}</button>)}</div></section>}
        <form className="checkout-form" onSubmit={event => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget));
          void onCheckout({cupom:data.cupom,modalidade:data.modalidade,whatsapp:data.whatsapp,notificar:data.notificar==='on',enderecoCadastrado:data.enderecoTipo==='cadastrado',endereco:addressFromForm(data)}); }}>
          <CouponTotal enabled={coupons} subtotal={total}/><Delivery guided={guided} savedAddress={savedAddress}/>
          {error && <p className="inline-error" role="alert">{error}</p>}
          <button className="button primary checkout-button" disabled={busy}>{busy ? <><span className="spinner"/> Confirmando...</> : <>Confirmar pedido <Icon name="arrow" size={18}/></>}</button>
          <p className="checkout-note"><Icon name="info" size={13}/> {payments?'Em Meus pedidos, pague por Pix pelo app do seu banco ou escolha o checkout do Mercado Pago.':'Pedido de demonstração. Pagamento simulado.'}</p>
        </form>
      </>}
    </div>
    <div className="cart-bottom"><span className="small-dot"/> Feito com cuidado. Escolhido por você.</div>
  </aside>;
}
