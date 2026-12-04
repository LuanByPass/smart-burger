import { mobileNumber, requestCode, confirmCode } from '../../../lib/phone-account';
import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { db, fail, readBody } from '../../db';
import { cookieName, digest, matches, session } from '../../../lib/session';
import { allowAI } from '../../../lib/rate-limit';
import { checkDeliveryCEP, deliveryAddress } from '../../../lib/delivery';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    const user = await session();
    return Response.json(user ? { id:user.id, nome:user.nome, papel:user.papel, email:user.email, celular:user.celular, endereco:user.endereco_padrao } : { papel:null },
      {headers:{'Cache-Control':'private, no-store'}});
  } catch { return fail('Não foi possível consultar sua sessão.',503); }
}
export async function POST(req: Request) {
  if (!allowAI('login:' + (req.headers.get('x-forwarded-for')?.split(',')[0] || 'local'))) return fail('Aguarde um minuto para tentar novamente.',429);
  const body = await readBody(req).catch(() => null) as Record<string,unknown> | null;
  if (!body) return fail('Solicitação inválida.');
  const phone = mobileNumber(body.celular);
  const legacy = body.acao === 'anterior';
  const email = typeof body.email==='string' ? body.email.trim().toLowerCase() : '';
  const emailLogin = legacy || (body.acao==='login' && !phone && email.length>0);
  if (!emailLogin && !phone) return fail('Informe um celular brasileiro com DDD ou um e-mail de acesso.');
  try {
    const sql = db();
    let user;
    if (phone && (body.acao === 'cadastro' || body.acao === 'vincular')) return await requestCode(phone,body);
    if (phone && body.acao === 'confirmar') {
      user = await confirmCode(phone,body);
      if (!user) return fail('Código inválido ou expirado. Confira os dados ou solicite outro código.',401);
    } else if (legacy || body.acao === 'login') {
      const senha = body.senha;
      if (typeof senha !== 'string' || senha.length<8 || senha.length>128) return fail('Confira os dados de acesso.',401);
      const rows = emailLogin
        ? await sql`SELECT id,nome,papel,senha_hash FROM usuarios WHERE email=${email} AND acesso_ativo`
        : await sql`SELECT id,nome,papel,senha_hash FROM usuarios WHERE celular=${phone} AND acesso_ativo`;
      user = rows[0];
      if (!user || !(await matches(senha,user.senha_hash))) return fail('Confira os dados de acesso.',401);
    } else return fail('Solicitação inválida.');
    const token = randomBytes(32).toString('hex');
    await sql`DELETE FROM sessoes WHERE expira_em <= now()`;
    await sql`INSERT INTO sessoes(token_hash,usuario_id,expira_em) VALUES(${digest(token)},${user.id},now()+interval '7 days')`;
    const [profile] = await sql`SELECT endereco_padrao FROM usuarios WHERE id=${user.id}`;
    const response = NextResponse.json({id:user.id,nome:user.nome,papel:user.papel,endereco:profile.endereco_padrao});
    response.cookies.set(cookieName,token,{httpOnly:true,secure:new URL(req.url).protocol === 'https:' || process.env.VERCEL === '1',sameSite:'lax',path:'/',maxAge:604800});
    return response;
  } catch (e) {
    if ((e as {code?:string})?.code==='23505') return fail('Este contato já está em uso. Entre ou tente outro e-mail.',409);
    return fail('Não foi possível acessar sua conta agora.',503);
  }
}
export async function DELETE() {
  try {
    const user = await session();
    if (user) await db()`DELETE FROM sessoes WHERE token_hash=${user.token_hash}`;
    const response = NextResponse.json({ok:true});
    response.cookies.delete(cookieName);
    return response;
  } catch {return fail('Não foi possível encerrar sua sessão.',503);}
}

export async function PATCH(req:Request) {
  try {
    const user = await session();
    if (!user) return fail('Entre para editar sua conta.',401);
    const b = await readBody(req).catch(()=>null) as Record<string,unknown>|null;
    if (!b) return fail('Dados inválidos.');
    if (b.acao==='endereco') {
      let address;
      try {
        address = b.endereco===null ? null : deliveryAddress(b.endereco);
        if (address) await checkDeliveryCEP(address.cep);
      } catch(e) { return fail(e instanceof Error ? e.message : 'Confira o endereço.'); }
      await db()`UPDATE usuarios SET endereco_padrao=${address ? JSON.stringify(address):null}::jsonb WHERE id=${user.id}`;
      return Response.json({ok:true});
    }
    if (b.acao==='celular' || b.acao==='confirmar') {
      const phone=mobileNumber(b.celular);
      if (!phone) return fail('Informe um celular com DDD.');
      if (!allowAI('perfil:'+user.id)) return fail('Aguarde um minuto para tentar novamente.',429);
      if (b.acao==='confirmar') {
        const updated=await confirmCode(phone,b,user.id);
        return updated ? Response.json({ok:true}) : fail('Código inválido ou expirado.',400);
      }
      const [account]=await db()`SELECT senha_hash FROM usuarios WHERE id=${user.id}`;
      if(typeof b.senha!=='string'||b.senha.length>128||!(await matches(b.senha,account.senha_hash)))return fail('Confira a senha atual.',403);
      return await requestCode(phone,{nome:user.nome},user.id);
    }
    if (b.acao!=='dados') return fail('Alteração inválida.');
    const nome=String(b.nome||'').trim(), email=String(b.email||'').trim().toLowerCase();
    if(nome.length<2||nome.length>80||email.length>254||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))||(!email&&!user.celular))
      return fail('Confira o nome e o e-mail de acesso.');
    if ((email||null)!==user.email) {
      const [account]=await db()`SELECT senha_hash FROM usuarios WHERE id=${user.id}`;
      if(typeof b.senha!=='string'||b.senha.length>128||!(await matches(b.senha,account.senha_hash)))return fail('Confirme a senha atual para alterar o e-mail de acesso.',403);
    }
    await db()`UPDATE usuarios SET nome=${nome},email=${email||null} WHERE id=${user.id}`;
    return Response.json({ok:true});
  } catch(e) {
    if((e as {code?:string})?.code==='23505')return fail('Este contato já está em uso.',409);
    return fail('Não foi possível atualizar o perfil.',503);
  }
}
