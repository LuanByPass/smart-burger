import {db,fail,readBody} from '../../../db';
import {session} from '../../../../lib/session';
import {sendWhatsAppChat} from '../../../../lib/whatsapp';
import {isUUID} from '../../../../lib/validation';

const noStore={headers:{'Cache-Control':'private, no-store'}};
export async function GET(){
  const user=await session();
  if(!user)return fail('Entre para consultar o atendimento.',401);
  const sql=db();
  if(user.papel==='dono')return Response.json(await sql`SELECT a.id,a.chat IS NOT NULL AS whatsapp,a.mensagem,a.criado_em,
    COALESCE(u.nome,'Cliente WhatsApp') AS nome FROM chef_atendimentos a LEFT JOIN usuarios u ON u.id=a.usuario_id
    WHERE a.resolvido_em IS NULL ORDER BY a.criado_em LIMIT 100`,noStore);
  return Response.json(await sql`SELECT id,mensagem,resposta,criado_em,resolvido_em FROM chef_atendimentos
    WHERE usuario_id=${user.id} AND chat IS NULL ORDER BY criado_em DESC LIMIT 8`,noStore);
}

export async function PATCH(req:Request){
  if((await session())?.papel!=='dono')return fail('Acesso exclusivo do dono.',403);
  const body=await readBody(req).catch(()=>null) as {id?:unknown;resposta?:unknown}|null;
  if(!isUUID(body?.id)||typeof body.resposta!=='string'||body.resposta.trim().length<2||body.resposta.trim().length>1500)
    return fail('Informe uma resposta de 2 a 1.500 caracteres.');
  const reply=body.resposta.trim();
  const sql=db();
  const [entry]=await sql`UPDATE chef_atendimentos SET resposta=${reply},resolvido_em=now()
    WHERE id=${body.id} AND resolvido_em IS NULL RETURNING chat`;
  if(!entry)return fail('O atendimento já foi respondido.',409);
  if(entry.chat){
    try {await sendWhatsAppChat(entry.chat,'*Equipe Smart Burger*\n\n'+reply+'\n\nPara voltar ao Chef, envie *Chef*.');}
    catch {return Response.json({aviso:'Resposta registrada. O OpenWA não confirmou a entrega. Confira a conversa antes de reenviar.'},noStore);}
  }
  return Response.json({aviso:'Resposta registrada.'},noStore);
}
