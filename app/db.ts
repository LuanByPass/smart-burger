import { neon } from '@neondatabase/serverless';

export function db() {
  if (!process.env.DATABASE_URL) throw new Error('Banco não configurado');
  return neon(process.env.DATABASE_URL, { fetchOptions: { signal: AbortSignal.timeout(12000) } });
}
export const fail = (erro: string, status = 400) => Response.json({ erro }, { status });
export async function readBody(request: Request): Promise<unknown> {
  if (Number(request.headers.get('content-length')) > 16000) throw new Error('Solicitação muito grande.');
  const text = await request.text();
  if (text.length > 16000) throw new Error('Solicitação muito grande.');
  try { return JSON.parse(text); } catch { throw new Error('Envie uma solicitação JSON válida.'); }
}
