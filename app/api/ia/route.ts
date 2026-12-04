import { session } from '../../../lib/session';
import { createHash } from 'node:crypto';
import { db, fail, readBody } from '../../db';
import { validateQuestion } from '../../../lib/validation';
import {chefAnswer} from '../../../lib/chef';
import { allowAI } from '../../../lib/rate-limit';
import {compareProducts,orderAction,orderIntent,requestHuman,wantsHuman} from '../../../lib/chef-actions';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function GET() {
  const user = await session();
  if (!user) return Response.json([]);
  const turns = await db()`SELECT pergunta,resposta FROM conversas_chef WHERE sessao=${user.token_hash} ORDER BY id`;
  return Response.json(turns.flatMap(row => [{role:'user',text:row.pergunta},{role:'assistant',text:row.resposta}]));
}
export async function POST(request: Request) {
  let question,body;
  try { body = await readBody(request) as Record<string,unknown>; question = validateQuestion(body); }
  catch (error) { return fail(error instanceof Error ? error.message : 'Pergunta inválida.'); }
  const key = createHash('sha256').update(request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local').digest('hex');
  if (!allowAI(key)) return fail('Muitas perguntas em pouco tempo. Aguarde um minuto e tente novamente.', 429);
  try {
    const sql = db();
    const user = await session();
    if(wantsHuman(question)) {
      if(user?.papel!=='comprador')return Response.json({resposta:'Entre na sua conta para pedir atendimento da equipe.'});
      return Response.json(await requestHuman(question,user.id,null));
    }
    if(user && (await sql`SELECT id FROM chef_atendimentos WHERE usuario_id=${user.id} AND chat IS NULL AND resolvido_em IS NULL LIMIT 1`).length)
      return Response.json({resposta:'A equipe já recebeu seu pedido de atendimento. A conversa com o Chef volta após a resposta.',atendimento:true});
    const intent=orderIntent(question);
    if(intent)return Response.json(await orderAction(intent,user?.papel==='comprador'?user.id:null));
    const comparison=await compareProducts(question);
    if(comparison)return Response.json(comparison);
    const history = user ? await sql`SELECT pergunta,resposta FROM conversas_chef WHERE sessao=${user.token_hash} ORDER BY id DESC LIMIT 5` : [];
    const guestHistory=Array.isArray(body.historico)?body.historico.slice(-6).filter(m=>m && ['assistant','user'].includes(m.role) && typeof m.text==='string').map(m=>({role:m.role,content:m.text.slice(0,700)})):[];
    const draft=Array.isArray(body.itens)?body.itens.slice(0,20):[];
    const context=user?history.reverse().flatMap(row=>[{role:'user',content:row.pergunta},{role:'assistant',content:row.resposta}]):guestHistory;
    const result=await chefAnswer(question,draft,context);
    if(!result.ok) return result;
    const {resposta}=await result.clone().json();
    if (user) await sql`INSERT INTO conversas_chef(sessao,pergunta,resposta) VALUES(${user.token_hash},${question},${resposta})`;
    return result;
  } catch {
    return fail('Não conseguimos falar com o Chef agora. Tente novamente em instantes; o cardápio continua disponível.', 503);
  }
}

