import {randomBytes} from 'node:crypto';
import {db,fail} from '../../../db';
import {digest,session} from '../../../../lib/session';
import {allowAI} from '../../../../lib/rate-limit';

export async function POST() {
  const user=await session();
  if(user?.papel!=='comprador'||!user.celular)return fail('Entre como comprador com celular confirmado para vincular o WhatsApp.',401);
  if(!allowAI('vinculo:'+user.id))return fail('Aguarde para gerar outro código.',429);
  const code=randomBytes(12).toString('hex');
  const sql=db();
  await sql.transaction([
    sql`DELETE FROM chef_codigos_vinculo WHERE expira_em<=now() OR usuario_id=${user.id}`,
    sql`INSERT INTO chef_codigos_vinculo(codigo_hash,usuario_id,sessao) VALUES(${digest(code)},${user.id},${user.token_hash})`
  ]);
  return Response.json({comando:'VINCULAR '+code},{headers:{'Cache-Control':'private, no-store'}});
}

export async function DELETE() {
  const user=await session();
  if(user?.papel!=='comprador')return fail('Entre como comprador para remover o vínculo.',401);
  const sql=db();
  await sql.transaction([
    sql`DELETE FROM chef_vinculos WHERE usuario_id=${user.id}`,
    sql`DELETE FROM chef_codigos_vinculo WHERE usuario_id=${user.id}`
  ]);
  return Response.json({ok:true});
}
