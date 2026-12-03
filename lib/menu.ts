import { db } from '../app/db';
import type { Product } from './types';

export async function activeMenu() {
  return await db()`SELECT id, nome, descricao, categoria, preco_centavos,
    CASE WHEN foto_webp IS NOT NULL THEN '/api/menu/foto?id=' || id END AS foto
    FROM produtos WHERE ativo ORDER BY id` as Product[];
}
