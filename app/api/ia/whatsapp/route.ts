import {createDigest, equalSecret, formatChefReply} from '../../../../lib/chef-whatsapp';
import {chefAnswer} from '../../../../lib/chef';
import {money} from '../../../../lib/types';
import {isUUID} from '../../../../lib/validation';
import {allowAI} from '../../../../lib/rate-limit';
import {db,fail,readBody} from '../../../db';
import {compareProducts,orderAction,orderIntent,requestHuman,wantsHuman,type ChefResult} from '../../../../lib/chef-actions';
import {digest} from '../../../../lib/session';

export const runtime='nodejs';
export const maxDuration=45;
const noStore={headers:{'Cache-Control':'private, no-store'}};
const stop=/^(?:sair|parar|encerrar|pare|cancelar)[.!]?$/i;
const greet=/^(?:oi|olá|ola|bom dia|boa tarde|boa noite|menu|cardápio)[!. ]*$/i;
const start=/^chef(?: smart)?(?:$|[\s,:.!])/i;
const menuRequest=/^(?:chef(?: smart)?[\s,:]+)?(?:(?:quero (?:ver|receber)|(?:pode|poderia) (?:me )?(?:enviar|mandar|mostrar)|(?:me )?(?:manda|mande|envia|envie|mostra|mostre)|qual (?:é|e))\s+)?(?:o\s+)?(?:card[aá]pio|menu)(?:\s+(?:completo|digital))?(?:[\s,]+por favor)?[.!? ]*$/i;

export async function GET(req:Request) {
  const token=new URL(req.url).searchParams.get('rascunho');
  if(!isUUID(token))return fail('Link inválido.');
  const [draft]=await db()`SELECT itens,modalidade FROM chef_whatsapp WHERE rascunho=${token} AND expira_em>now()`;
  return draft?.itens?.length ? Response.json(draft,noStore) : fail('Seu rascunho expirou. Envie uma mensagem ao Chef no WhatsApp para continuar.',404);
}

export async function POST(req:Request) {
  const secret=process.env.CHEF_WHATSAPP_SECRET;
  if(!secret || !equalSecret(req.headers.get('x-chef-key')??'',secret))return fail('Acesso restrito.',401);
  const body=await readBody(req).catch(()=>null) as {chat?:unknown;id?:unknown;text?:unknown}|null;
  if(typeof body?.chat!=='string'||!/^\d{5,25}@(c\.us|lid|s\.whatsapp\.net)$/.test(body.chat) ||
    typeof body.id!=='string'||!body.id||body.id.length>300||typeof body.text!=='string')return fail('Mensagem inválida.');
  const question=body.text.trim();
  if(!question)return Response.json({},noStore);
  const wantsMenu=menuRequest.test(question);
  const request=question.replace(start,'').replace(/^[\s,:.!]+/,'').trim();
  const linkCode=request.match(/^vincular\s+([a-f0-9]{24})$/i)?.[1]?.toLowerCase();
  const intent=orderIntent(request);
  const human=wantsHuman(request);
  const chat=createDigest(secret,body.chat);
  const msg=createDigest(secret,body.id);
  try {
    const sql=db();
    await sql`DELETE FROM chef_whatsapp WHERE expira_em<=now()`;
    await sql`DELETE FROM chef_whatsapp_mensagens WHERE criado_em<now()-interval '1 day'`;
    const [saved]=await sql`SELECT rascunho,historico,itens,modalidade FROM chef_whatsapp WHERE conversa=${chat}`;
    if(!saved && !wantsMenu && !greet.test(question) && !start.test(question) && !linkCode && !intent && !human)return Response.json({},noStore);
    const [claim]=await sql`INSERT INTO chef_whatsapp_mensagens (id) VALUES (${msg}) ON CONFLICT DO NOTHING RETURNING id`;
    if(!claim)return Response.json({},noStore);
    const reviewBase=process.env.CHEF_PUBLIC_URL || process.env.APP_PUBLIC_URL;
    const [linked]=await sql`SELECT u.id FROM chef_vinculos v JOIN usuarios u ON u.id=v.usuario_id
      WHERE v.conversa=${chat} AND u.celular=v.celular AND u.papel='comprador'`;
    if(linkCode){
      if(!allowAI('vinculo-wa:'+chat))return Response.json({reply:'Aguarde antes de tentar vincular novamente.'},noStore);
      const [confirmed]=await sql`WITH valid AS (
        DELETE FROM chef_codigos_vinculo c USING usuarios u,sessoes s
        WHERE c.codigo_hash=${digest(linkCode)} AND c.expira_em>now()
          AND s.token_hash=c.sessao AND s.usuario_id=c.usuario_id AND s.expira_em>now()
          AND u.id=c.usuario_id AND u.celular IS NOT NULL AND u.papel='comprador'
          AND NOT EXISTS (SELECT 1 FROM chef_vinculos v WHERE v.usuario_id=u.id AND v.conversa<>${chat})
          AND NOT EXISTS (SELECT 1 FROM chef_vinculos v WHERE v.conversa=${chat} AND v.usuario_id<>u.id)
        RETURNING u.id,u.celular
      )
      INSERT INTO chef_vinculos(conversa,usuario_id,celular) SELECT ${chat},id,celular FROM valid
      ON CONFLICT(conversa) DO UPDATE SET celular=EXCLUDED.celular WHERE chef_vinculos.usuario_id=EXCLUDED.usuario_id
      RETURNING usuario_id`;
      return Response.json({reply:confirmed?'✅ WhatsApp vinculado. Agora posso consultar ou repetir seus pedidos.':'Código inválido ou expirado, ou já existe outro vínculo. Gere um novo código no site.'},noStore);
    }
    if(human) {
      const result=await requestHuman(request,linked?.id??null,body.chat);
      return Response.json({reply:result.resposta},noStore);
    }
    if((await sql`SELECT id FROM chef_atendimentos WHERE chat=${body.chat} AND resolvido_em IS NULL LIMIT 1`).length)
      return Response.json({},noStore);
    if(wantsMenu && (process.env.CHEF_MENU_URL || process.env.APP_PUBLIC_URL)) {
      const menu=process.env.CHEF_MENU_URL ? new URL(process.env.CHEF_MENU_URL) : new URL('/cardapio',process.env.APP_PUBLIC_URL);
      return Response.json({reply:'🍔 *Cardápio da Smart Burger*\n\nVeja os hambúrgueres, acompanhamentos e bebidas com fotos e preços.\n'+menu.href+'\n\nQuer ajuda para escolher? Mande *Chef*.'},noStore);
    }

    if(stop.test(question)) {
      await sql`DELETE FROM chef_whatsapp WHERE conversa=${chat}`;
      return Response.json({reply:'Atendimento automático encerrado. Para voltar, mande *Chef*.'},noStore);
    }
    if(question.length>500)return Response.json({reply:'Envie uma mensagem de até 500 caracteres para o Chef.'},noStore);
    const [draft]=saved?[saved]:await sql`INSERT INTO chef_whatsapp (conversa) VALUES (${chat})
      ON CONFLICT (conversa) DO UPDATE SET expira_em=now()+interval '30 minutes' RETURNING rascunho,historico,itens,modalidade`;
    if(!request || greet.test(question)){
      await sql`UPDATE chef_whatsapp SET expira_em=now()+interval '30 minutes' WHERE conversa=${chat}`;
      return Response.json({reply:'🍔 *Chef Smart | Smart Burger*\n\nPosso montar combos, comparar lanches e ajudar com seus pedidos.\n\nExperimente: _Somos quatro e temos R$ 120._\n\nPara falar com a equipe, escreva *Atendente*. Para encerrar, envie *PARAR*.'},noStore);
    }

    if(!allowAI('whatsapp:'+chat))return Response.json({reply:'Aguarde um minuto antes de enviar outra pergunta ao Chef.'},noStore);
    let result:ChefResult|null;
    if(intent) {
      if(!linked) {
        const url=reviewBase?new URL('/?area=assistente',reviewBase).href:null;
        return Response.json({reply:'Para acessar seus pedidos, entre no site, abra o Chef Smart e escolha *Vincular WhatsApp*. Depois, envie aqui o código gerado.'+(url?'\n\n'+url:'')},noStore);
      }
      result=await orderAction(intent,linked.id);
    } else result=await compareProducts(request);
    if(!result) {
      const answer=await chefAnswer(request,draft.itens,draft.historico,'whatsapp');
      const output=await answer.json();
      if(!answer.ok)return Response.json({reply:output.erro},noStore);
      result=output;
    }
    if(!result)throw Error('Resposta vazia.');
    if(result.pedidoId) {
      const url=reviewBase?new URL('/?area=pedidos#pedido='+result.pedidoId,reviewBase).href:null;
      return Response.json({reply:'🍔 *Chef Smart*\n\n'+result.resposta+(url?'\n\n*Meus pedidos*\n'+url:'')},noStore);
    }
    const reply=formatChefReply(result.resposta);
    const items=result.itens??draft.itens;
    const method=result.modalidade??draft.modalidade;
    const history=[...draft.historico,{role:'user',content:request},{role:'assistant',content:reply}].slice(-10);
    await sql`UPDATE chef_whatsapp SET itens=${JSON.stringify(items)}::jsonb,historico=${JSON.stringify(history)}::jsonb,
      modalidade=${method},expira_em=now()+interval '30 minutes' WHERE conversa=${chat}`;
    const lines=['🍔 *Chef Smart*','',intent==='repeat'?reply:result.itens?.length?'Atualizei seu rascunho.':reply];
    if(items.length && reviewBase) {
      const products=await sql`SELECT id,nome,preco_centavos FROM produtos WHERE ativo AND id=ANY(${items.map((i:{id:number})=>i.id)}::int[])`;
      const link=new URL('/',reviewBase);
      link.searchParams.set('area','assistente');
      link.hash='rascunho='+draft.rascunho;
      lines.push('','*Seu rascunho*');
      let total=0;
      for(const item of items) {
        const product=products.find(p=>p.id===item.id);
        if(product){
          const subtotal=item.quantidade*product.preco_centavos;
          total+=subtotal;
          lines.push('• '+item.quantidade+' × '+product.nome+' — '+money(subtotal));
        }
      }
      if(products.length!==items.length)lines.push('Alguns itens ficaram indisponíveis. Revise no site.');
      lines.push('','*Subtotal: '+money(total)+'*');
      if(method)lines.push(method==='retirada'?'🛍️ Retirada no balcão':'🛵 Entrega');
      lines.push('','Revise e finalize no site:',link.href);
    }
    return Response.json({reply:lines.join('\n')},noStore);
  } catch {
    console.warn('[Chef WhatsApp] Falha ao processar mensagem.');
    return Response.json({reply:'O Chef está indisponível no momento. Tente novamente em instantes.'},noStore);
  }
}
