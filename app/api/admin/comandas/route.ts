import {randomUUID} from 'node:crypto';
import {db,fail,readBody} from '../../../db';
import {session} from '../../../../lib/session';
import {isMeioSalao} from '../../../../lib/pagamento-salao';
import {isUUID} from '../../../../lib/validation';
import {adminOrders} from '../../../../lib/admin-order-data';

export async function GET(){
  const user=await session();
  if(user?.papel!=='dono'&&user?.papel!=='atendente')return fail('Acesso exclusivo da equipe.',403);
  const [comandas,produtos]=await Promise.all([adminOrders(null,true),
    db()`SELECT id,nome,categoria,preco_centavos FROM produtos WHERE ativo ORDER BY categoria,nome`]);
  return Response.json({comandas,produtos},{headers:{'Cache-Control':'private, no-store'}});
}

export async function POST(req:Request){
  const user=await session();
  if(user?.papel!=='dono'&&user?.papel!=='atendente')return fail('Acesso exclusivo da equipe.',403);
  const b=await readBody(req).catch(()=>null) as Record<string,unknown>|null;
  const mesa=typeof b?.mesa==='string'?b.mesa.trim().replace(/\s+/g,' '):'';
  const id=b?.id;
  const itens=b?.itens as {id:number;quantidade:number}[]|undefined;
  const cliente=typeof b?.cliente==='string'?b.cliente.trim():'';
  const observacao=typeof b?.observacao==='string'?b.observacao.trim():'';
  if((id?!isUUID(id):(!mesa||mesa.length>24))||cliente.length>80||observacao.length>300||
    !Array.isArray(itens)||!itens.length||itens.length>20||
    itens.some(i=>!i||!Number.isSafeInteger(i.id)||i.id<1||i.id>2147483647||!Number.isInteger(i.quantidade)||i.quantidade<1||i.quantidade>20)||
    new Set(itens.map(i=>i.id)).size!==itens.length)return fail('Confira a mesa e as quantidades.');
  const pedidoId=id??randomUUID();
  const sql=db();
  try{
    const rows=await sql`WITH itens AS (
      SELECT p.id,p.nome,p.preco_centavos,e.quantidade FROM jsonb_to_recordset(${JSON.stringify(itens)}::jsonb) AS e(id integer,quantidade integer)
      JOIN produtos p USING(id) WHERE p.ativo
    ), nova AS (
      INSERT INTO pedidos(id,cliente,observacao,mesa,pagamento,usuario_id)
      SELECT ${pedidoId}::uuid,${cliente||'Mesa '+mesa},${observacao},${mesa},'pendente',${user.id}
      WHERE ${Boolean(id)}=false AND (SELECT count(*) FROM itens)=${itens.length}
      RETURNING id
    ), aberta AS (
      UPDATE pedidos SET status='recebido',revisao_comanda=revisao_comanda+1 WHERE ${Boolean(id)}=true AND id=${pedidoId} AND mesa IS NOT NULL
        AND pagamento='pendente' AND status NOT IN ('cancelado','concluído')
        AND (SELECT count(*) FROM itens)=${itens.length} RETURNING id
    ), alvo AS (SELECT id FROM nova UNION ALL SELECT id FROM aberta)
    INSERT INTO itens_pedido(pedido_id,produto_id,quantidade,preco_centavos,nome_produto)
    SELECT a.id,i.id,i.quantidade,i.preco_centavos,i.nome FROM alvo a CROSS JOIN itens i
    ON CONFLICT(pedido_id,produto_id) DO UPDATE SET quantidade=itens_pedido.quantidade+EXCLUDED.quantidade RETURNING pedido_id`;
    return rows.length?Response.json({id:pedidoId},{status:id?200:201}):fail('Confira a disponibilidade dos produtos e atualize a comanda.',409);
  }catch(error){
    const code=(error as {code?:string}).code;
    if(code==='23505')return fail('Já existe uma comanda aberta para esta mesa. Atualize a lista para adicionar itens.',409);
    if(code==='23514')return fail('Cada produto pode ter até 20 unidades por comanda.',409);
    throw error;
  }
}

export async function PATCH(req:Request){
  const user=await session();
  if(user?.papel!=='dono'&&user?.papel!=='atendente')return fail('Acesso exclusivo da equipe.',403);
  const b=await readBody(req).catch(()=>null) as Record<string,unknown>|null;

  if(!isUUID(b?.id))return fail('Comanda inválida.');
  if(b.acao==='entregue'){
    const rows=await db()`UPDATE pedidos SET status='concluído' WHERE id=${b.id} AND mesa IS NOT NULL
      AND status='pronto para retirada' AND pagamento='pago' RETURNING id`;
    return rows.length?Response.json({ok:true}):fail('Atualize a comanda antes de concluir.',409);
  }
  const {total,revisao,meio}=b;
  const recebido=meio==='dinheiro'?b.recebido:null;
  if(b.acao!=='fechar'||typeof total!=='number'||!Number.isSafeInteger(total)||total<=0||
    typeof revisao!=='number'||!Number.isSafeInteger(revisao)||revisao<0||!isMeioSalao(meio)||
    (meio==='dinheiro'&&(typeof recebido!=='number'||!Number.isSafeInteger(recebido)||recebido<total)))
    return fail('Confira a forma de pagamento e o valor recebido.');
  const rows=await db()`UPDATE pedidos SET status=CASE WHEN status='pronto para retirada' THEN 'concluído' ELSE status END,
      pagamento='pago',meio_pagamento_salao=${meio},dinheiro_recebido_centavos=${recebido}
    WHERE id=${b.id} AND mesa IS NOT NULL AND status IN ('recebido','em preparo','pronto para retirada')
      AND pagamento='pendente' AND revisao_comanda=${revisao}
      AND (SELECT sum(i.quantidade::bigint*i.preco_centavos) FROM itens_pedido i WHERE i.pedido_id=pedidos.id)=${total} RETURNING id`;
  return rows.length?Response.json({ok:true}):fail('A comanda mudou. Feche a tela de pagamento, atualize a lista e confira a conta.',409);
}
