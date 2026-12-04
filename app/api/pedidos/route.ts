import {isFreeCoupon,parseCoupon} from '../../../lib/coupons';
import {enabledCoupons} from '../../../lib/coupon-config';
import {checkoutConfigured} from '../../../lib/mercado-pago';
import { session } from '../../../lib/session';
import { checkDeliveryCEP, deliveryDetails } from '../../../lib/delivery';
import { notifyStatus } from '../../../lib/whatsapp';
import { randomUUID } from 'node:crypto';
import { db, fail, readBody } from '../../db';
import { isUUID, validateOrder } from '../../../lib/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// O UUID aleatório é uma credencial de posse. Não existe listagem pública.
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('id');
  if (id === null) {
    const user = await session();
    if (!user) return fail('Entre para consultar seus pedidos.',401);
    const orders=await db()`SELECT p.id,p.status,p.pagamento,p.criado_em,p.modalidade,
      count(i.id)::int AS linhas,COALESCE(SUM(i.quantidade),0)::int AS quantidade,
      (array_agg(COALESCE(i.nome_produto,pr.nome) ORDER BY i.id))[1] AS primeiro_item,
      CASE WHEN p.cupom IN ('freall','alanna') THEN 0 WHEN p.cupom='1cent' THEN 1
        ELSE COALESCE(SUM(i.preco_centavos::bigint*i.quantidade),0) END AS total
      FROM pedidos p LEFT JOIN itens_pedido i ON i.pedido_id=p.id
      LEFT JOIN produtos pr ON pr.id=i.produto_id
      WHERE p.usuario_id=${user.id} AND p.mesa IS NULL GROUP BY p.id ORDER BY p.criado_em DESC,p.id DESC`;
    return Response.json(orders,{headers:{'Cache-Control':'private, no-store'}});
  }
  if (!isUUID(id)) return fail('Código inválido. Cole o código completo recebido ao finalizar.');
  try {
    const sql = db();
    const user = await session();
    const rows = await sql`
      SELECT p.id, p.cliente, p.status,p.cupom,p.pagamento,p.modalidade,(p.checkout_url IS NULL AND p.pix_tentativa IS NULL AND p.pagamento<>'pago') AS cancelavel, CASE WHEN p.pix_tentativa IS NOT NULL THEN 'pix' WHEN p.checkout_url IS NOT NULL THEN 'checkout' END AS meio_pagamento,p.observacao, p.criado_em,
        (SELECT json_agg(json_build_object('tipo',h.tipo,'valor',h.valor,'ocorrido_em',h.ocorrido_em)
          ORDER BY h.id) FROM historico_pedido h WHERE h.pedido_id=p.id) AS historico,
        json_agg(json_build_object('nome', COALESCE(i.nome_produto,pr.nome), 'quantidade', i.quantidade,
          'preco_centavos', i.preco_centavos) ORDER BY i.id) AS itens
      FROM pedidos p JOIN itens_pedido i ON i.pedido_id = p.id
      JOIN produtos pr ON pr.id = i.produto_id
      WHERE p.id = ${id} AND p.mesa IS NULL AND (p.usuario_id IS NULL OR p.usuario_id=${user?.id ?? null}) GROUP BY p.id`;
    return rows.length ? Response.json(rows[0], { headers: { 'Cache-Control': 'no-store' } }) : fail('Pedido não encontrado. Confira o código e tente novamente.', 404);
  } catch {
    return fail('Não foi possível consultar o pedido. Tente novamente em instantes.', 503);
  }
}

export async function POST(request: Request) {
  let order;
  const user = await session();
  if (user?.papel !== 'comprador') return fail('Entre como comprador para finalizar.',401);
  let details,coupon;
  try {
    const body = await readBody(request) as Record<string,unknown>;
    coupon=parseCoupon(body.cupom);
    if(coupon && !enabledCoupons().includes(coupon))return fail('Cupom indisponível.');
    order = validateOrder({...body,cliente:user.nome});
    const useSaved = body.modalidade==='delivery' && body.enderecoCadastrado===true;
    if (useSaved && !user.endereco_padrao) return fail('Cadastre um endereço no perfil ou escolha um endereço alternativo.');
    details = deliveryDetails(useSaved ? {...body,endereco:user.endereco_padrao} : body,user.celular);
    if(details.endereco && !useSaved) await checkDeliveryCEP(details.endereco.cep);
  }
  catch (error) { return fail(error instanceof Error ? error.message : 'Pedido inválido.'); }
  try {
    const sql = db();
    const id = randomUUID();
    // Instrução atômica: disponibilidade + preços do banco + pedido + itens.
    const rows = await sql`
      WITH entrada AS (
        SELECT * FROM jsonb_to_recordset(${JSON.stringify(order.itens)}::jsonb)
          AS x(id integer, quantidade integer)
      ), validos AS (
        SELECT pr.id,pr.nome, pr.preco_centavos, e.quantidade FROM entrada e
        JOIN produtos pr ON pr.id = e.id WHERE pr.ativo
      ), novo AS (
        INSERT INTO pedidos (id, cliente,usuario_id,modalidade,endereco,whatsapp,cupom,pagamento)
        SELECT ${id}::uuid, ${order.cliente}, ${user.id}, ${details.modalidade}, ${details.endereco ? JSON.stringify(details.endereco) : null}::jsonb, ${details.whatsapp}, ${coupon}, ${isFreeCoupon(coupon)?"gratuito":checkoutConfigured() ? "pendente" : "simulado"}
        WHERE (SELECT COUNT(*) FROM validos) = ${order.itens.length}
        RETURNING id,status,whatsapp
      ), salvos AS (
        INSERT INTO itens_pedido (pedido_id, produto_id, quantidade, preco_centavos,nome_produto)
        SELECT novo.id, v.id, v.quantidade, v.preco_centavos,v.nome FROM novo CROSS JOIN validos v
        RETURNING pedido_id
      ) SELECT id,status,whatsapp FROM novo WHERE EXISTS (SELECT 1 FROM salvos)`;
    if (!rows.length) return fail('Um produto não está mais disponível. Atualize o cardápio.', 409);
    return Response.json({ id: rows[0].id, aviso:await notifyStatus(rows[0]) }, { status: 201 });
  } catch {
    return fail('Não foi possível confirmar o pedido. Tente novamente em instantes.', 503);
  }
}

export async function PATCH(request: Request) {
  let body;
  try { body = await readBody(request) as { id?: unknown; status?: unknown }; }
  catch (error) { return fail(error instanceof Error ? error.message : 'Solicitação inválida.'); }
  if (!body || !isUUID(body.id) || body.status !== 'cancelado') return fail('Solicitação de cancelamento inválida.');
  try {
    const sql = db();
    const user = await session();
    const rows = await sql`UPDATE pedidos SET status = 'cancelado' WHERE id = ${body.id} AND mesa IS NULL AND status='recebido' AND checkout_url IS NULL AND pix_tentativa IS NULL AND pagamento<>'pago' AND (usuario_id IS NULL OR usuario_id=${user?.id ?? null}) RETURNING id,whatsapp,status`;
    return rows.length ? Response.json({ ok: true, aviso:await notifyStatus(rows[0]) }) : fail('Pedido não encontrado.', 404);
  } catch {
    return fail('Não foi possível confirmar o cancelamento. Consulte o pedido novamente.', 503);
  }
}
