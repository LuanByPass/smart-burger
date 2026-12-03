import { db, fail } from '../../../db';

export async function GET(request:Request) {
  const id = Number(new URL(request.url).searchParams.get('id'));
  if (!Number.isSafeInteger(id) || id < 1) return fail('Produto inválido.');
  const [product] = await db()`SELECT foto_webp FROM produtos WHERE id=${id} AND ativo AND foto_webp IS NOT NULL`;
  if (!product) return fail('Foto não encontrada.',404);
  return new Response(new Uint8Array(Buffer.from(product.foto_webp,'base64')),{
    headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=3600'}
  });
}
