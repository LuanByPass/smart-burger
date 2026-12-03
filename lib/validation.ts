export function isUUID(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

type OrderInput = { cliente: string; itens: { id: number; quantidade: number }[] };
export function validateOrder(value: unknown): OrderInput {
  if (!value || typeof value !== 'object') throw new Error('Informe um nome fictício e os itens do pedido.');
  const body = value as Record<string, unknown>;
  if (typeof body.cliente !== 'string' || body.cliente.trim().length < 2 || body.cliente.trim().length > 80)
    throw new Error('O nome fictício deve ter de 2 a 80 caracteres.');
  if (!Array.isArray(body.itens) || !body.itens.length || body.itens.length > 20)
    throw new Error('Escolha de 1 a 20 produtos diferentes.');
  const itens = body.itens.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw new Error('Itens inválidos.');
    const { id, quantidade } = item as Record<string, unknown>;
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1 ||
        typeof quantidade !== 'number' || !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 20)
      throw new Error('Cada produto deve ter uma quantidade entre 1 e 20.');
    return { id, quantidade };
  });
  if (new Set(itens.map(item => item.id)).size !== itens.length) throw new Error('Existem produtos repetidos no pedido.');
  return { cliente: body.cliente.trim(), itens };
}

export function validateQuestion(value: unknown): string {
  const question = value && typeof value === 'object' ? (value as Record<string, unknown>).pergunta : undefined;
  if (typeof question !== 'string' || question.trim().length < 1 || question.length > 500)
    throw new Error('Escreva uma pergunta de 1 a 500 caracteres.');
  return question.trim();
}
