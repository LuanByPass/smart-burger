import {db} from '../app/db';
import type {AdminOrder} from './admin-orders';

export async function adminOrders(id:string|null=null,salaoOnly=false){
  return await db()`SELECT p.id,p.mesa,p.meio_pagamento_salao,p.dinheiro_recebido_centavos,p.revisao_comanda,p.cliente,p.status,p.modalidade,p.endereco,p.criado_em,p.cupom,p.pagamento,p.observacao,
    (p.checkout_url IS NULL AND p.pix_tentativa IS NULL) AS editavel,
    json_agg(json_build_object('id',i.id,'nome',COALESCE(i.nome_produto,pr.nome),
      'quantidade',i.quantidade,'preco_centavos',i.preco_centavos) ORDER BY i.id) AS itens,
    CASE WHEN p.cupom IN ('freall','alanna') THEN 0 WHEN p.cupom='1cent' THEN 1
      ELSE sum(i.quantidade::bigint*i.preco_centavos) END AS total
    FROM pedidos p JOIN itens_pedido i ON p.id=i.pedido_id JOIN produtos pr ON pr.id=i.produto_id
    WHERE (${id}::uuid IS NULL OR p.id=${id}::uuid) AND (NOT ${salaoOnly}::boolean OR p.mesa IS NOT NULL)
    GROUP BY p.id ORDER BY p.criado_em DESC,p.id DESC` as AdminOrder[];
}
