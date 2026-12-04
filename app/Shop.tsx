'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Account, type AccountUser } from '../components/Account';
import { Cart } from '../components/Cart';
import { Assistant } from '../components/Assistant';
import { Orders } from '../components/Orders';
import { FoodImage } from '../components/FoodImage';
import { Icon, type IconName } from '../components/Icon';
import { Quantity } from '../components/Quantity';
import { api, errorMessage } from '../lib/api';
import { heroPhoto, productStyle } from '../lib/catalog';
import { isUUID } from '../lib/validation';
import { money, type Order, type Product } from '../lib/types';

import type {DeliveryAddress} from '../lib/delivery';

import type {Coupon} from '../lib/coupons';

type Area = 'cardapio' | 'assistente' | 'pedidos';
const categories: { name: string; value: string; icon: IconName }[] = [
  { name: 'Todos', value: 'Todos', icon: 'burger' },
  { name: 'Burgers', value: 'Burger', icon: 'burger' },
  { name: 'Acompanhamentos', value: 'Acompanhamento', icon: 'fries' },
  { name: 'Bebidas', value: 'Bebida', icon: 'drink' },
];


export default function Home({initialUser,payments,coupons}:{coupons:Coupon[];payments:boolean;initialUser:AccountUser|null}) {
  return <Account initialUser={initialUser} shop={(id,login,address)=><Shop coupons={coupons} payments={payments} userId={id} login={login} savedAddress={address}/>}/>;
}
function Shop({userId,login,payments,coupons,savedAddress}:{savedAddress?:DeliveryAddress|null;coupons:Coupon[];payments:boolean;userId:string|null;login:(checkout?:boolean)=>void}) {
  const draftKey='smart-burger-cart-'+userId;
  const orderKey='smart-burger-last-order-'+userId;
  const [area, setArea] = useState<Area>('cardapio');
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [loadedKey,setLoadedKey]=useState('');
  const previousUser=useRef(userId);
  const [category, setCategory] = useState('Todos');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('default');
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [orderError, setOrderError] = useState('');
  const [orderBusy, setOrderBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [code, setCode] = useState('');
  const [toast, setToast] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuRef = useRef<HTMLElement>(null);
  const count = products.reduce((sum, product) => sum + (cart[product.id] || 0), 0);
  const total = products.reduce((sum, product) => sum + product.preco_centavos * (cart[product.id] || 0), 0);

  const notify = useCallback((message: string) => {
    if (timer.current) clearTimeout(timer.current);
    setToast(message);
    timer.current = setTimeout(() => setToast(''), 3500);
  }, []);

  const loadMenu = useCallback(async () => {
    setMenuLoading(true); setMenuError('');
    try { setProducts(await api<Product[]>('/api/menu')); }
    catch (error) { setMenuError(errorMessage(error)); }
    finally { setMenuLoading(false); }
  }, []);

  const lookup = useCallback(async (id: string) => {
    setOrderBusy(true); setOrderError(''); setOrder(null);
    try {
      const result = await api<Order>('/api/pedidos?id=' + encodeURIComponent(id));
      setOrder(result); setCode(result.id);
      // O código fica no fragmento, não é enviado ao servidor ao abrir a página.
      history.replaceState(null, '', '?area=pedidos#pedido=' + encodeURIComponent(result.id));
      try { sessionStorage.setItem(orderKey, result.id); } catch {}
    } catch (error) { setOrderError(errorMessage(error)); }
    finally { setOrderBusy(false); }
  }, [orderKey]);

  useEffect(() => {
    const fromGuest=previousUser.current===null && userId!==null;
    previousUser.current=userId;
    try {
      const guestDraft = fromGuest ? localStorage.getItem('smart-burger-cart-null') : null;
      const source = guestDraft && guestDraft !== '{}' ? guestDraft : localStorage.getItem(draftKey);
      const draft: unknown = JSON.parse(source || '{}');
      if (draft && typeof draft === 'object' && !Array.isArray(draft)) {
        const safe = Object.fromEntries(Object.entries(draft).filter(([id, qty]) => /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) && typeof qty === 'number' && Number.isInteger(qty) && qty >= 1 && qty <= 20).slice(0, 20));
        setCart(safe);
      }
      if(fromGuest)localStorage.removeItem('smart-burger-cart-null');
    } catch { setCart({}); }
    setLoadedKey(draftKey);
  },[draftKey,userId]);
  useEffect(()=>{ void loadMenu(); },[loadMenu]);
  useEffect(()=>{
    setOrder(null);setCode('');
    const locationState = () => {
      const params = new URLSearchParams(location.search);
      const selected = params.get('area');
      setArea(selected === 'assistente' || selected === 'pedidos' ? selected : 'cardapio');
      const id = new URLSearchParams(location.hash.slice(1)).get('pedido') || params.get('pedido');
      if (id && isUUID(id)) { setArea('pedidos'); setCode(id); void lookup(id); }
    };
    locationState();
    try { const last = sessionStorage.getItem(orderKey); if (last && isUUID(last)) setCode(last); } catch {}

    window.addEventListener('popstate', locationState);
    return () => { window.removeEventListener('popstate', locationState); if (timer.current) clearTimeout(timer.current); };
  }, [orderKey, lookup]);

  useEffect(() => { if (loadedKey===draftKey) { try { localStorage.setItem(draftKey, JSON.stringify(cart)); } catch {} } }, [cart,loadedKey,draftKey]);
  useEffect(() => {
    if (cartOpen && dialog.current && !dialog.current.open) dialog.current.showModal();
    if (!cartOpen && dialog.current?.open) dialog.current.close();
    if (cartOpen) document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [cartOpen]);

  const currentOrderId = order?.id;
  useEffect(() => {
    if(area!=='pedidos' || !currentOrderId) return;
    let active=true;
    const timer=setInterval(async()=>{
      try{const updated=await api<Order>('/api/pedidos?id='+currentOrderId);
        if(active)setOrder(prev=>prev?.id===updated.id?updated:prev);
      }catch{}
    },10000);
    return ()=>{active=false;clearInterval(timer);};
  },[area,currentOrderId]);
  function navigate(next: Area, scrollToMenu = false) {
    setArea(next); setCartOpen(false);
    history.pushState(null, '', next === 'cardapio' ? '/' : '?area=' + next);
    if (scrollToMenu) setTimeout(() => menuRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function quantity(id: number, delta: number) {
    if (checkoutBusy) return;
    setCart(previous => {
      const next = { ...previous, [id]: Math.min(20, Math.max(0, (previous[id] || 0) + delta)) };
      if (!next[id]) delete next[id];
      return next;
    });
    setCheckoutError('');
  }

  async function checkout(details: Record<string,unknown>,chefItems?:{id:number;quantidade:number}[]) {
    if (checkoutBusy) return;
    if (!userId) { login(true);return; }
    setCheckoutBusy(true); setCheckoutError('');
    try {
      const result = await api<{ id: string; aviso:string }>('/api/pedidos', 'POST', {
        ...details, itens: chefItems ?? products.filter(product => cart[product.id] > 0).map(product => ({ id: product.id, quantidade: cart[product.id] })),
      });
      if(!chefItems)setCart({});
      setCode(result.id); setCartOpen(false); setArea('pedidos');
      history.pushState(null, '', '?area=pedidos#pedido=' + result.id);
      try { sessionStorage.setItem(orderKey, result.id); } catch {}
      notify('Pedido confirmado. '+result.aviso);
      await lookup(result.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) { setCheckoutError(errorMessage(error)); }
    finally { setCheckoutBusy(false); }
  }

  async function cancelOrder() {
    if (!order || orderBusy) return;
    setOrderBusy(true); setOrderError('');
    try {
      const result = await api<{aviso:string}>('/api/pedidos', 'PATCH', { id: order.id, status: 'cancelado' });
      setOrder(previous => previous ? { ...previous, status: 'cancelado' } : null);
      notify('Pedido cancelado. '+result.aviso);
    } catch (error) { setOrderError(errorMessage(error)); }
    finally { setOrderBusy(false); }
  }

  const filtered = products.filter(product => (category === 'Todos' || product.categoria === category) &&
    (product.nome + ' ' + product.descricao).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(search.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()))
    .sort((a, b) => sort === 'price-low' ? a.preco_centavos - b.preco_centavos : sort === 'price-high' ? b.preco_centavos - a.preco_centavos : a.id - b.id);
  const cartProps = { savedAddress,coupons,payments,products, cart, onQuantity: quantity, onCheckout: checkout, busy: checkoutBusy, error: checkoutError, onBrowse: () => navigate('cardapio', true) };

  return <>
    <a className="skip-link" href="#main-content">Pular para o conteúdo</a>
    <div className="announcement"><span>Feito para dar fome. Pensado para facilitar.</span><span className="announcement-detail">Uma nova forma de escolher seu burger <Icon name="spark" size={13}/></span></div>
    <header className="site-header"><div className="header-inner">
      <button className="brand" aria-label="Smart Burger, início" onClick={() => navigate('cardapio')}><span className="brand-icon"><Icon name="burger" size={29}/></span><span>smart<span className="brand-burger">burger<span className="brand-period">.</span></span></span></button>
      <nav aria-label="Navegação principal">{([{ id: 'cardapio', label: 'Cardápio', icon: 'burger' }, { id: 'assistente', label: 'Chef Smart', icon: 'spark' }, { id: 'pedidos', label: 'Meus pedidos', icon: 'receipt' }] as const).map(link => <button key={link.id} onClick={() => navigate(link.id)} aria-current={area === link.id ? 'page' : undefined} className={area === link.id ? 'active' : ''}><Icon name={link.icon} size={17}/>{link.label}{link.id === 'assistente' && <span className="nav-ai">IA</span>}</button>)}</nav>
      {!userId && <button className="text-button login-link" onClick={()=>login()}>Entrar</button>}
      <button className="header-cart" onClick={() => setCartOpen(true)} aria-label={`Abrir carrinho com ${count} itens`}><Icon name="bag" size={19}/><span>Meu pedido</span><b>{count}</b></button>
    </div></header>
    <main id="main-content" tabIndex={-1}>
      {area === 'cardapio' && <>
        <section className="hero" aria-labelledby="hero-heading"><div className="hero-copy"><span className="eyebrow"><span className="eyebrow-line"/> SABOR DE VERDADE. ESCOLHA INTELIGENTE.</span><h1 id="hero-heading">Deu fome?<br/>Dê um <em>match</em><br/>no seu burger.</h1><p>Seu próximo favorito está aqui. Escolha do seu jeito ou deixe o Chef Smart te surpreender.</p><div className="hero-actions"><button className="button primary" onClick={() => menuRef.current?.scrollIntoView({ behavior: 'smooth' })}>Explorar cardápio <Icon name="arrow" size={18}/></button><button className="hero-ai-button" onClick={() => navigate('assistente')}><Icon name="spark" size={19}/> Me ajuda a escolher</button></div><div className="hero-bottom-note"><span className="handdrawn-star" aria-hidden="true">&#x2733;</span> Seu gosto. Seu momento. Seu burger.</div></div>
          <div className="hero-visual"><div className="hero-orbit"/><div className="hero-spark hero-spark-one" aria-hidden="true">&#x2733;</div><div className="hero-spark hero-spark-two" aria-hidden="true">&#x2727;</div><FoodImage className="hero-photo" src={heroPhoto} alt="Hambúrguer em pão dourado com carne, queijo, alface e tomate" priority/><div className="hero-sticker">BOM<br/>DEMAIS<span>pra ficar na dúvida</span></div><div className="hero-floating"><div><Icon name="spark" size={24}/></div><span><strong>Indeciso? Chama o Chef.</strong>Uma combinação com a sua cara.</span><button aria-label="Conversar com o Chef Smart" onClick={() => navigate('assistente')}><Icon name="arrow" size={20}/></button></div><span className="photo-caption">Imagens ilustrativas. Consulte os ingredientes.</span></div>
        </section>
        <div className="benefits"><div><Icon name="burger" size={23}/><span><strong>Encontre seu favorito</strong>Do clássico ao sem carne</span></div><div><Icon name="bag" size={23}/><span><strong>Monte do seu jeito</strong>Seu pedido em poucos cliques</span></div><div><Icon name="spark" size={23}/><span><strong>Uma escolha mais smart</strong>Recomendações com IA</span></div></div>
        <section className="menu-section" ref={menuRef} aria-labelledby="menu-heading"><div className="menu-heading-row"><div><span className="eyebrow">ESCOLHA SEU PRÓXIMO FAVORITO</span><h2 id="menu-heading">Bateu a fome. Deu match.</h2><p>Burgers, acompanhamentos e aquele gole que completa.</p></div><button className="refresh-button" disabled={menuLoading} onClick={() => void loadMenu()}><Icon name="refresh" size={15}/> Atualizar cardápio</button></div>
          <div className="menu-layout"><div className="catalog"><div className="catalog-toolbar"><div className="category-tabs" role="group" aria-label="Filtrar por categoria">{categories.map(item => <button key={item.value} className={category === item.value ? 'selected' : ''} aria-pressed={category === item.value} onClick={() => setCategory(item.value)}><Icon name={item.icon} size={17}/>{item.name}</button>)}</div><div className="search-sort"><label className="search-box"><Icon name="search" size={17}/><span className="sr-only">Buscar no cardápio</span><input value={search} onChange={event => setSearch(event.target.value)} type="search" placeholder="O que você está procurando?"/></label><label className="sort-box"><span className="sr-only">Ordenar produtos</span><select value={sort} onChange={event => setSort(event.target.value)}><option value="default">Ordem do cardápio</option><option value="price-low">Menor preço</option><option value="price-high">Maior preço</option></select></label></div></div>
              {menuLoading && <div className="product-grid" aria-label="Carregando cardápio" aria-busy="true">{[1, 2, 3, 4, 5, 6].map(item => <div className="product-card skeleton" key={item}><div/><span/><span/><span/></div>)}</div>}
              {!menuLoading && menuError && <div className="menu-error" role="alert"><Icon name="info" size={36}/><h3>O cardápio já volta.</h3><p>{menuError}</p><button className="button secondary" onClick={() => void loadMenu()}><Icon name="refresh" size={17}/> Tentar novamente</button></div>}
              {!menuLoading && !menuError && <><div className="results-meta"><span>{filtered.length} {filtered.length === 1 ? 'opção esperando' : 'opções esperando'} por você</span><span>Escolha, combine, aproveite.</span></div><div className="product-grid">{filtered.map(product => { const style = productStyle(product); return <article className="product-card" key={product.id}><div className="product-photo-wrap"><FoodImage src={style.image} alt={product.nome}/><span className={`product-tag ${style.tone}`}>{style.tag === 'Picante' ? <Icon name="flame" size={12}/> : style.tag === 'Sem carne' ? <Icon name="leaf" size={12}/> : null}{style.tag}</span></div><div className="product-content"><span className="product-kicker">{style.label}</span><h3>{product.nome}</h3><p>{product.descricao}</p><div className="product-bottom"><strong>{money(product.preco_centavos)}</strong>{cart[product.id] ? <Quantity name={product.nome} value={cart[product.id]} onChange={delta => quantity(product.id, delta)} disabled={checkoutBusy}/> : <button className="add-button" disabled={checkoutBusy} aria-label={`Adicionar ${product.nome} ao pedido`} onClick={() => { quantity(product.id, 1); notify(product.nome + ' adicionado ao pedido.'); }}><Icon name="plus" size={19}/></button>}</div></div></article>; })}</div>{filtered.length === 0 && <div className="menu-error"><Icon name="search" size={38}/><h3>Nenhum sabor por aqui.</h3><p>{products.length ? 'Experimente outro termo ou categoria.' : 'Estamos preparando novas opções. Volte em instantes.'}</p>{products.length > 0 && <button className="button secondary" onClick={() => { setSearch(''); setCategory('Todos'); }}>Limpar filtros</button>}</div>}</>}
              <div className="chef-banner"><div className="chef-banner-icon"><Icon name="spark" size={30}/></div><div><span>DEIXA QUE O CHEF TE AJUDA</span><h3>Muita vontade. Muitas opções.</h3><p>Conte seu gosto e seu orçamento. A combinação fica por nossa conta.</p></div><button onClick={() => navigate('assistente')}>Encontrar meu match <Icon name="arrow" size={18}/></button></div>
          </div><div className="desktop-cart"><Cart {...cartProps}/></div></div>
        </section>
      </>}
      {area === 'assistente' && <Assistant cartProps={cartProps} userId={userId} onBrowse={() => navigate('cardapio', true)}/>}
      {area === 'pedidos' && !userId && <section className="account-panel"><h2>Meus pedidos</h2><button className="text-button" onClick={()=>login()}>Entrar para consultar meus pedidos</button></section>}
      {area === 'pedidos' && userId && <Orders coupons={coupons} order={order} code={code} onCode={setCode} onLookup={lookup} onCancel={cancelOrder} busy={orderBusy} error={orderError} onBrowse={() => navigate('cardapio', true)}/>}
    </main>
    <footer className="site-footer"><div><button className="brand footer-brand" onClick={() => navigate('cardapio')}><span className="brand-icon"><Icon name="burger" size={25}/></span><span>smart<span className="brand-burger">burger<span className="brand-period">.</span></span></span></button><p>Um bom burger. Uma boa escolha.</p></div><div className="footer-links"><button onClick={() => navigate('cardapio', true)}>Cardápio</button><button onClick={() => navigate('assistente')}>Chef Smart</button><button onClick={() => navigate('pedidos')}>Meus pedidos</button></div><div className="footer-project"><span>Feito por Kalyson Luan · 2026</span><p>Projeto acadêmico · Smart Burger</p></div></footer>
    <div className={`toast ${toast ? 'visible' : ''}`} role="status" aria-live="polite">{toast && <><span><Icon name="check" size={16}/></span>{toast}</>}</div>
    {count > 0 && area === 'cardapio' && <button className="mobile-cart-bar" onClick={() => setCartOpen(true)}><span><Icon name="bag" size={18}/><b>{count}</b> Ver meu pedido</span><strong>{money(total)} <Icon name="arrow" size={16}/></strong></button>}
    <dialog ref={dialog} className="cart-dialog" aria-label="Seu pedido" onCancel={() => setCartOpen(false)} onClose={() => setCartOpen(false)} onClick={event => { if (event.target === dialog.current) setCartOpen(false); }}><div className="cart-dialog-inner"><button className="icon-button close-dialog" onClick={() => setCartOpen(false)} aria-label="Fechar carrinho"><Icon name="close"/></button>{cartOpen && <Cart {...cartProps}/>}</div></dialog>
  </>;
}
