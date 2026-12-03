import { sendWhatsApp, WhatsAppError } from './whatsapp';
import { randomInt, randomUUID } from 'node:crypto';
import { db, fail } from '../app/db';
import { matches, passwordHash } from './session';

export function mobileNumber(value: unknown) {
  if (typeof value !== 'string' || !/^[+\d\s()-]+$/.test(value)) return null;
  const digits = value.replace(/\D/g, '');
  const normalized = digits.length === 11 ? '55' + digits : digits;
  return /^55[1-9]\d9\d{8}$/.test(normalized) ? normalized : null;
}

export async function requestCode(phone: string, body: Record<string,unknown>, profileId?:string) {
  if (!process.env.OPENWA_URL || !process.env.OPENWA_API_KEY)
    return fail('O envio de códigos por WhatsApp ainda não está configurado.',503);
  const sql = db();
  let accountId: string|null = profileId ?? null;
  let name = String(body.nome || '').trim();
  let registrationEmail:string|null = null;
  if (body.acao==='cadastro' && !profileId) {
    registrationEmail = typeof body.email==='string' ? body.email.trim().toLowerCase() : '';
    if (registrationEmail.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registrationEmail)) return fail('Informe um e-mail válido para acessar sua conta.');
  }
  if (!profileId && body.acao === 'vincular') {
    const email = String(body.email || '').trim().toLowerCase();
    const [account] = await sql`SELECT id,nome,senha_hash FROM usuarios WHERE email=${email} AND celular IS NULL`;
    if (!account || typeof body.senha !== 'string' || body.senha.length>128 || !(await matches(body.senha,account.senha_hash)))
      return fail('Confira os dados da conta anterior.',401);
    accountId = account.id;
    name = account.nome;
  }
  if (name.length<2 || name.length>80) return fail('Informe seu nome.');
  const challenge = randomUUID();
  const code = randomInt(100000,1000000).toString();
  await sql`DELETE FROM confirmacoes_celular WHERE criado_em < now()-interval '10 minutes'`;
  const pending = await sql`INSERT INTO confirmacoes_celular(celular,desafio,nome,usuario_id,codigo_hash,perfil,email)
    SELECT ${phone},${challenge}::uuid,${name},${accountId}::uuid,${await passwordHash(code)},${!!profileId},${registrationEmail}
    WHERE NOT EXISTS (SELECT 1 FROM usuarios WHERE celular=${phone})
    ON CONFLICT(celular) DO UPDATE SET desafio=excluded.desafio,nome=excluded.nome,usuario_id=excluded.usuario_id,
      perfil=excluded.perfil,email=excluded.email,codigo_hash=excluded.codigo_hash,criado_em=now(),tentativas=0
    WHERE confirmacoes_celular.criado_em < now()-interval '60 seconds' RETURNING desafio`;
  if (!pending.length) {
    const existing = await sql`SELECT 1 FROM usuarios WHERE celular=${phone}`;
    if (existing.length) return fail('Este celular já possui cadastro. Use a opção Entrar.',409);
    return fail('Aguarde um minuto desde a última solicitação antes de pedir outro código.',429);
  }
  try {
    await sendWhatsApp(phone,'Smart Burger: seu código de confirmação é '+code+'. Ele vale por cinco minutos.');
  } catch (error) {
    if (error instanceof WhatsAppError) return fail(error.message,503);
    return fail('Não foi possível confirmar o envio. Tente novamente em um minuto.',503);
  }
  return Response.json({desafio:challenge});
}

export async function confirmCode(phone:string, body:Record<string,unknown>, profileId?:string) {
  if (typeof body.desafio!=='string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(body.desafio) ||
      typeof body.codigo!=='string' || !/^\d{6}$/.test(body.codigo)) return null;
  const sql=db();
  const [pending]=await sql`UPDATE confirmacoes_celular SET tentativas=tentativas+1
    WHERE celular=${phone} AND desafio=${body.desafio} AND perfil=${!!profileId} AND (NOT perfil OR usuario_id=${profileId??null}::uuid) AND tentativas<5 AND criado_em>now()-interval '5 minutes'
    RETURNING codigo_hash,usuario_id`;
  if (!pending || !(await matches(body.codigo,pending.codigo_hash))) return null;
  const senha=body.senha;
  if (!pending.usuario_id && (typeof senha!=='string' || senha.length<8 || senha.length>128)) return null;
  const hash=pending.usuario_id ? null : await passwordHash(senha as string);
  const [user]=await sql`WITH confirmado AS (
    DELETE FROM confirmacoes_celular WHERE celular=${phone} AND desafio=${body.desafio} AND criado_em>now()-interval '5 minutes' RETURNING *
  ), novo AS (
    INSERT INTO usuarios(nome,celular,senha_hash,email) SELECT nome,celular,${hash},email FROM confirmado WHERE usuario_id IS NULL
    ON CONFLICT(celular) DO NOTHING RETURNING id,nome,papel
  ), vinculado AS (
    UPDATE usuarios u SET celular=c.celular FROM confirmado c WHERE c.usuario_id=u.id AND (u.celular IS NULL OR (c.perfil AND u.id=${profileId??null}::uuid)) RETURNING u.id,u.nome,u.papel
  ) SELECT * FROM novo UNION ALL SELECT * FROM vinculado`;
  return user;
}
