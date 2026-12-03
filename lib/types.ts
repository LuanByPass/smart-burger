import type {Coupon} from './coupons';
export type Category = 'Burger' | 'Acompanhamento' | 'Bebida';

export type Product = {
  foto?: string | null;
  id: number;
  nome: string;
  descricao: string;
  categoria: Category;
  preco_centavos: number;
};

export type Order = {
  id: string;
  cliente: string;
  pagamento:'pendente'|'pago'|'simulado'|'gratuito';
  cupom:Coupon|null;
  observacao:string;
  cancelavel:boolean;
  meio_pagamento: 'pix' | 'checkout' | null;
  status: 'recebido' | 'em preparo' | 'saiu para entrega' | 'pronto para retirada' | 'concluído' | 'cancelado';
  criado_em: string;
  modalidade?: 'delivery' | 'retirada';
  historico?: {tipo:'etapa'|'pagamento';valor:string;ocorrido_em:string|null}[];
  itens: { nome: string; quantidade: number; preco_centavos: number }[];
};

export const money = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
