import {Theme} from '../components/Theme';
import './style.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
export const metadata: Metadata = {
  title: 'Smart Burger — Sabor de verdade. Escolha inteligente.',
  description: 'Descubra seu próximo burger, monte seu pedido e peça uma recomendação ao Chef Smart. Hamburgueria virtual de Kalyson Luan.',
  referrer: 'no-referrer',
};
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="pt-BR"><body><Theme/>{children}</body></html>;
}
