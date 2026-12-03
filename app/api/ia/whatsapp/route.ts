import {createDigest, equalSecret, formatChefReply} from '../../../../lib/chef-whatsapp';
import {chefAnswer} from '../../../../lib/chef';
import {money} from '../../../../lib/types';
import {isUUID} from '../../../../lib/validation';
import {allowAI} from '../../../../lib/rate-limit';
import {db,fail,readBody} from '../../../db';

export const runtime='nodejs';
export const maxDuration=45;
const noStore={headers:{'Cache-Control':'private, no-store'}};
const stop=/^(?:sair|parar|encerrar|atendente|humano|pare|cancelar)[.!]?$/i;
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
  const chat=createDigest(secret,body.chat);
  const msg=createDigest(secret,body.id);
  try {
    const sql=db();
    await sql`DELETE FROM chef_whatsapp WHERE expira_em<=now()`;
    await sql`DELETE FROM chef_whatsapp_mensagens WHERE criado_em<now()-interval '1 day'`;
    const [saved]=await sql`SELECT rascunho,historico,itens,modalidade FROM chef_whatsapp WHERE conversa=${chat}`;
    if(!saved && !wantsMenu && !greet.test(question) && !start.test(question))return Response.json({},noStore);
    const [claim]=await sql`INSERT INTO chef_whatsapp_mensagens (id) VALUES (${msg}) ON CONFLICT DO NOTHING RETURNING id`;
    if(!claim)return Response.json({},noStore);
    if(wantsMenu && process.env.APP_PUBLIC_URL) {
      const menu=new URL('/cardapio',process.env.APP_PUBLIC_URL);
      return Response.json({reply:'🍔 *Cardápio da Smart Burger*\n\nVeja os hambúrgueres, acompanhamentos e bebidas com fotos e preços.\n'+menu.href+'\n\nQuer ajuda para escolher? Mande *Chef*.'},noStore);
    }

    if(stop.test(question)) {
      await sql`DELETE FROM chef_whatsapp WHERE conversa=${chat}`;
      return Response.json({reply:'Atendimento automático encerrado. Para voltar, mande *Chef*.'},noStore);
    }
    if(question.length>500)return Response.json({reply:'Envie uma mensagem de até 500 caracteres para o Chef.'},noStore);
    const [draft]=saved?[saved]:await sql`INSERT INTO chef_whatsapp (conversa) VALUES (${chat})
      ON CONFLICT (conversa) DO UPDATE SET expira_em=now()+interval '30 minutes' RETURNING rascunho,historico,itens,modalidade`;
    const request=question.replace(start,'').replace(/^[\s,:.!]+/,'').trim();
    if(!request || greet.test(question)){
      await sql`UPDATE chef_whatsapp SET expira_em=now()+interval '30 minutes' WHERE conversa=${chat}`;
      return Response.json({reply:'🍔 *Chef Smart | Smart Burger*\n\nOi! Posso sugerir um combo ou montar seu pedido.\n\nExperimente: _Quero dois burgers e uma batata para retirada._\n\nPara encerrar, envie *PARAR*.'},noStore);
    }

    if(!allowAI('whatsapp:'+chat))return Response.json({reply:'Aguarde um minuto antes de enviar outra pergunta ao Chef.'},noStore);
    const answer=await chefAnswer(request,draft.itens,draft.historico,'whatsapp');
    const result=await answer.json();
    if(!answer.ok)return Response.json({reply:result.erro},noStore);
    const reply=formatChefReply(result.resposta);
    const items=result.itens??draft.itens;
    const method=result.modalidade??draft.modalidade;
    const history=[...draft.historico,{role:'user',content:request},{role:'assistant',content:reply}].slice(-10);
    await sql`UPDATE chef_whatsapp SET itens=${JSON.stringify(items)}::jsonb,historico=${JSON.stringify(history)}::jsonb,
      modalidade=${method},expira_em=now()+interval '30 minutes' WHERE conversa=${chat}`;
    const lines=['🍔 *Chef Smart*','',result.itens?.length?'Atualizei seu rascunho.':reply];
    if(items.length && process.env.APP_PUBLIC_URL) {
      const products=await sql`SELECT id,nome,preco_centavos FROM produtos WHERE ativo AND id=ANY(${items.map((i:{id:number})=>i.id)}::int[])`;
      const link=new URL('/',process.env.APP_PUBLIC_URL);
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
