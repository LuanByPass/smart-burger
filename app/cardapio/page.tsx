import type { Metadata } from 'next';
import Link from 'next/link';
import { FoodImage } from '../../components/FoodImage';
import { Icon } from '../../components/Icon';
import { activeMenu } from '../../lib/menu';
import { productStyle } from '../../lib/catalog';
import { money, type Category } from '../../lib/types';
import './menu.css';

export const dynamic='force-dynamic';
export const metadata:Metadata={
  title:'Cardápio | Smart Burger',
  description:'Veja os hambúrgueres, acompanhamentos e bebidas da Smart Burger, com fotos e preços.',
  openGraph:{title:'Cardápio | Smart Burger',description:'Hambúrgueres, acompanhamentos e bebidas com fotos e preços.'}
};

const sections=[
  {category:'Burger', title:'Hambúrgueres', id:'hamburgueres', icon:'burger'},
  {category:'Acompanhamento',title:'Acompanhamentos', id:'acompanhamentos', icon:'fries'},
  {category:'Bebida',title:'Bebidas', id:'bebidas', icon:'drink'}
] as const satisfies ReadonlyArray<{category:Category;title:string;id:string;icon:'burger'|'fries'|'drink'}>;

export default async function MenuPage() {
  const products=await activeMenu().catch(()=>null);
  const available=sections.filter(section=>products?.some(product=>product.categoria===section.category));
  return <main className="public-menu">
    <header className="public-menu-header">
      <div>
        <span className="menu-brand"><Icon name="burger" size={21}/> Smart Burger</span>
        <h1>Cardápio</h1>
      </div>
      <Link className="button primary" href="/">Montar pedido <Icon name="arrow" size={17}/></Link>
    </header>
    {available.length>0 && <nav className="public-menu-nav" aria-label="Categorias do cardápio">
      {available.map(section=><a key={section.id} href={'#'+section.id}><Icon name={section.icon} size={17}/>{section.title}</a>)}
    </nav>}
    {!available.length && <p role="status">{products?'O cardápio está sendo atualizado.':'O cardápio está indisponível. Tente novamente em instantes.'}</p>}
    {available.map(section=><section key={section.id} id={section.id} className="menu-sheet" aria-labelledby={section.id+'-title'}>
      <h2 id={section.id+'-title'}><Icon name={section.icon} size={23}/>{section.title}</h2>
      <ul className="menu-sheet-grid">
        {products?.filter(product=>product.categoria===section.category).map(product=><li key={product.id} className="menu-sheet-item">
          <FoodImage src={productStyle(product).image} alt=""/>
          <div>
            <h3>{product.nome}</h3>
            <strong>{money(product.preco_centavos)}</strong>
          </div>
        </li>)}
      </ul>
    </section>)}
    {available.length>0 && <footer className="public-menu-footer">Fotos ilustrativas.</footer>}
  </main>;
}
