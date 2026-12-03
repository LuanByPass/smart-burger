export async function api<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(35000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.erro || 'Não foi possível concluir. Tente novamente.');
  if (data === null) throw new Error('Resposta inesperada. Tente novamente.');
  return data as T;
}

export function errorMessage(error: unknown) {
  if (error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name))
    return 'A resposta demorou mais que o esperado. Tente novamente em instantes.';
  if (error instanceof TypeError) return 'Não foi possível conectar. Confira sua conexão e tente novamente.';
  return error instanceof Error ? error.message : 'Algo deu errado. Tente novamente.';
}
