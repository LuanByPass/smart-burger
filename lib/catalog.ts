import type { Product } from './types';

// Somente apresentação. Produtos, descrições e preços vêm de /api/menu.
const photos = {
  classic: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=85',
  bacon: 'https://images.unsplash.com/photo-1553979459-d2229ba7433a?auto=format&fit=crop&w=800&q=85',
  veggie: 'https://images.unsplash.com/photo-1520072959219-c595dc870360?auto=format&fit=crop&w=800&q=85',
  fries: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=85',
  rings: 'https://images.unsplash.com/photo-1639024471283-03518883512d?auto=format&fit=crop&w=800&q=85',
  drink: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=800&q=85',
};

export const heroPhoto = photos.classic;
export function productStyle(product: Product) {
  const style = defaultProductStyle(product);
  return { ...style, image: product.foto || style.image };
}
function defaultProductStyle(product: Product) {
  const name = product.nome.toLowerCase();
  if (name.includes('bacon')) return { image: photos.bacon, label: 'Com um toque de fogo', tag: 'Picante', tone: 'orange' };
  if (name.includes('veggie')) return { image: photos.veggie, label: 'Uma escolha diferente', tag: 'Sem carne', tone: 'green' };
  if (name.includes('onion')) return { image: photos.rings, label: 'Crocância em cada mordida', tag: 'Para compartilhar', tone: 'gold' };
  if (product.categoria === 'Acompanhamento') return { image: photos.fries, label: 'O par perfeito', tag: 'Acompanhamento', tone: 'gold' };
  if (product.categoria === 'Bebida') return { image: photos.drink, label: 'Para acompanhar seu burger', tag: 'Bebida', tone: 'green' };
  return { image: photos.classic, label: 'O clássico que abraça', tag: 'Da casa', tone: 'orange' };
}
