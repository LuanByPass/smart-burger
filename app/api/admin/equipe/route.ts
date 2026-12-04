import {db,fail,readBody} from '../../../db';
import {session,passwordHash} from '../../../../lib/session';
import {isUUID} from '../../../../lib/validation';

export async function GET(){
  if((await session())?.papel!=='dono')return fail('Acesso exclusivo do dono.',403);
  return Response.json(await db()`SELECT id,nome,email,acesso_ativo FROM usuarios WHERE papel='atendente' ORDER BY nome,email`,
    {headers:{'Cache-Control':'private, no-store'}});
}

export async function POST(req:Request){
  if((await session())?.papel!=='dono')return fail('Acesso exclusivo do dono.',403);
  const b=await readBody(req).catch(()=>null) as Record<string,unknown>|null;
  const nome=typeof b?.nome==='string'?b.nome.trim():'';
  const email=typeof b?.email==='string'?b.email.trim().toLowerCase():'';
  const senha=b?.senha;
  if(nome.length<2||nome.length>80||email.length>254||!/^\S+@[^@\s]+\.[^@\s]+$/.test(email)||
    typeof senha!=='string'||senha.length<8||senha.length>128)return fail('Confira nome, e-mail e senha.');
  const rows=await db()`INSERT INTO usuarios(nome,email,senha_hash,papel) VALUES(${nome},${email},${await passwordHash(senha)},'atendente')
    ON CONFLICT(email) DO NOTHING RETURNING id`;
  return rows.length?Response.json({ok:true},{status:201}):fail('Este e-mail já está em uso.',409);
}

export async function PATCH(req:Request){
  if((await session())?.papel!=='dono')return fail('Acesso exclusivo do dono.',403);
  const b=await readBody(req).catch(()=>null) as Record<string,unknown>|null;
  if(!isUUID(b?.id)||typeof b.acesso_ativo!=='boolean')return fail('Confira os dados do atendente.');
  const rows=await db()`WITH membro AS (UPDATE usuarios SET acesso_ativo=${b.acesso_ativo} WHERE id=${b.id} AND papel='atendente' RETURNING id),
    revogadas AS (DELETE FROM sessoes s USING membro m WHERE s.usuario_id=m.id AND NOT ${b.acesso_ativo}::boolean)
    SELECT id FROM membro`;
  return rows.length?Response.json({ok:true}):fail('Atendente não encontrado.',404);
}
