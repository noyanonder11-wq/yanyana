export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch('/api/' + path, body === undefined
      ? { signal: AbortSignal.timeout(60000) }
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  } catch { throw new ApiError(0, 'Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.'); }
  if (response.status === 429) throw new ApiError(429, 'Çok fazla deneme yapıldı. Bir dakika bekleyip tekrar dene.');
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new ApiError(response.status, result?.error || 'İşlem tamamlanamadı. Lütfen tekrar dene.');
  return result;
}
