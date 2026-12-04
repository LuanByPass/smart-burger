import { cookies } from 'next/headers';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db } from '../app/db';

const derive = promisify(scrypt);
export const cookieName = 'smart_session';
export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export async function passwordHash(password: string, salt = randomBytes(16).toString('hex')) {
  const key = await derive(password, salt, 64) as Buffer;
  return salt + ':' + key.toString('hex');
}
export async function matches(password: string, stored: string) {
  const candidate = await passwordHash(password, stored.split(':')[0]);
  return candidate.length === stored.length && timingSafeEqual(Buffer.from(candidate), Buffer.from(stored));
}
export async function session() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const [row] = await db()`SELECT u.id,u.nome,u.papel,u.email,u.celular,u.endereco_padrao,s.token_hash FROM sessoes s JOIN usuarios u ON u.id=s.usuario_id WHERE s.token_hash=${digest(token)} AND expira_em>now() AND u.acesso_ativo`;
  return row || null;
}
