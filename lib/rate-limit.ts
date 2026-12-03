// Proteção por instância; complementar com os limites da Groq/Vercel.
const calls = new Map<string, number[]>();
export function allowAI(key: string, now = Date.now()) {
  for (const [address, times] of calls) if (!times.some(time => now - time < 60000)) calls.delete(address);
  const recent = (calls.get(key) || []).filter(time => now - time < 60000);
  if (recent.length >= 6 || calls.size >= 10000) return false;
  calls.set(key, [...recent, now]);
  return true;
}
