import { fail } from '../../db';
import { activeMenu } from '../../../lib/menu';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    const products = await activeMenu();
    return Response.json(products, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return fail('Não conseguimos carregar o cardápio. Tente novamente em instantes.', 503);
  }
}
