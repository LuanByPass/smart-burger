import { db, fail, readBody } from '../../db';
import { session } from '../../../lib/session';
import { notifyStatus } from '../../../lib/whatsapp';
import { isUUID } from '../../../lib/validation';
import sharp from 'sharp';
export const dynamic = 'force-dynamic';
export async function GET(req:Request) {
  if ((await session())?.papel !== 'dono') return fail('Acesso exclusivo do dono.',403);
  if(new URL(req.url).searchParams.has('produtos'))
    return Response.json(await db()`SELECT id,nome,descricao,categoria,preco_centavos,ativo FROM produtos ORDER BY nome`);
  const orders = await db()`SELECT p.id,p.cliente,p.status,p.modalidade,p.endereco,p.criado_em,p.cupom,p.pagamento,p.observacao,(p.checkout_url IS NULL AND p.pix_tentativa IS NULL) as editavel,
    json_agg(json_build_object('id',i.id,'nome',COALESCE(i.nome_produto,pr.nome),'quantidade',i.quantidade) ORDER BY i.id) AS itens,
    string_agg(i.quantidade || ' × ' || COALESCE(i.nome_produto,pr.nome), ', ' ORDER BY i.id) AS resumo,
    CASE WHEN p.cupom IN ('freall','alanna') THEN 0 WHEN p.cupom='1cent' THEN 1 ELSE sum(i.quantidade::bigint*i.preco_centavos) END AS total
    FROM pedidos p JOIN itens_pedido i ON p.id=i.pedido_id JOIN produtos pr ON pr.id=i.produto_id
    GROUP BY p.id ORDER BY p.criado_em DESC`;
  return Response.json(orders);
}
export async function POST(req:Request) {
  if ((await session())?.papel !== 'dono') return fail('Acesso exclusivo do dono.',403);
  let b: Record<string,unknown>|null;
  let photo:string|null = null;
  if (req.headers.get('content-type')?.startsWith('multipart/form-data')) {
    if (Number(req.headers.get('content-length')) > 4*1024*1024 + 16000) return fail('A foto deve ter até 4 MB.',413);
    try {
      b = Object.fromEntries(await req.formData());
      const file = b.foto;
      if (file instanceof File && file.size) {
        if (file.size > 4*1024*1024) return fail('A foto deve ter até 4 MB.',413);
        const image = sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:40000000});
        const metadata = await image.metadata();
        if (!['jpeg','png','webp'].includes(metadata.format || '')) return fail('Escolha uma foto JPG, PNG ou WebP.');
        photo = (await image.rotate().resize({width:1000,height:1000,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer()).toString('base64');
      }
    } catch { return fail('Não foi possível ler a foto. Escolha outra imagem JPG, PNG ou WebP.'); }
  } else b = await readBody(req).catch(()=>null) as Record<string,unknown>|null;
  const nome = String(b?.nome || '').trim(), descricao = String(b?.descricao || '').trim(), categoria = String(b?.categoria || ''), preco = Number(b?.preco_centavos);
  if (!nome || nome.length>100 || !descricao || descricao.length>1000 || !['Burger','Bebida','Acompanhamento'].includes(categoria) || !Number.isSafeInteger(preco) || preco<=0 || preco>1000000) return fail('Confira nome, descrição, categoria e preço.');
  if(b?.id){
    const id=Number(b.id);
    if(!Number.isSafeInteger(id)||id<1)return fail('Produto inválido.');
    try{
      const rows=await db()`UPDATE produtos SET nome=${nome},descricao=${descricao},categoria=${categoria},preco_centavos=${preco},foto_webp=COALESCE(${photo},foto_webp),ativo=${b.ativo==='true'} WHERE id=${id} RETURNING id`;
      return rows.length?Response.json({ok:true}):fail('Produto não encontrado.',404);
    }catch{return fail('Não foi possível salvar. Confira se o nome já existe.',409);}
  }
  const rows = await db()`INSERT INTO produtos(nome,descricao,categoria,preco_centavos,foto_webp,ativo) VALUES(${nome},${descricao},${categoria},${preco},${photo},${b?.ativo!=='false'}) ON CONFLICT(nome) DO NOTHING RETURNING id`;
  return rows.length ? Response.json({ok:true},{status:201}) : fail('Já existe um item com esse nome.',409);
}
export async function PATCH(req:Request) {
  if ((await session())?.papel !== 'dono') return fail('Acesso exclusivo do dono.',403);
  const b = await readBody(req).catch(()=>null) as Record<string,unknown>|null;
  if (isUUID(b?.id) && b.acao==='editar') {
    const cliente=String(b.cliente||'').trim(), observacao=String(b.observacao||'').trim();
    const itens=b.itens as {id:number;quantidade:number}[];
    if(cliente.length<2||cliente.length>80||observacao.length>300||!Array.isArray(itens)||!itens.length||itens.length>20||
      itens.some(i=>!i||!Number.isSafeInteger(i.id)||!Number.isInteger(i.quantidade)||i.quantidade<1||i.quantidade>20)||new Set(itens.map(i=>i.id)).size!==itens.length)return fail('Confira os dados do pedido.');
    const rows=await db()`WITH entrada AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(itens)}::jsonb) AS e(id integer,quantidade integer)),
      pedido AS (UPDATE pedidos p SET cliente=${cliente},observacao=${observacao} WHERE p.id=${b.id} AND p.status='recebido' AND p.checkout_url IS NULL AND p.pix_tentativa IS NULL AND p.pagamento<>'pago'
        AND (SELECT count(*) FROM entrada JOIN itens_pedido i ON i.id=entrada.id WHERE i.pedido_id=p.id)=${itens.length}
        AND (SELECT count(*) FROM itens_pedido i WHERE i.pedido_id=p.id)=${itens.length} RETURNING id)
      UPDATE itens_pedido i SET quantidade=e.quantidade FROM entrada e,pedido WHERE i.id=e.id AND i.pedido_id=pedido.id RETURNING i.id`;
    return rows.length?Response.json({ok:true}):fail('Pedido indisponível para edição.',409);
  }
  if (!isUUID(b?.id) || typeof b?.status !== 'string') return fail('Pedido inválido.');
  const rows = await db()`UPDATE pedidos SET status=${b.status} WHERE id=${b.id} AND (pagamento<>'pendente' OR (${b.status}='cancelado' AND checkout_url IS NULL AND pix_tentativa IS NULL)) AND (pagamento<>'pago' OR ${b.status}<>'cancelado') AND (
    (status='recebido' AND ${b.status} IN ('em preparo','cancelado')) OR
    (status='em preparo' AND ${b.status}=CASE WHEN modalidade='delivery' THEN 'saiu para entrega' ELSE 'pronto para retirada' END) OR
    (status IN ('saiu para entrega','pronto para retirada') AND ${b.status}='concluído')
  ) RETURNING id,status,whatsapp`;
  return rows.length ? Response.json({aviso:await notifyStatus(rows[0])}) : fail('A etapa do pedido mudou. Atualize a lista.',409);
}
