import { handleApi } from './api.ts';

export async function netlifyHandler(request: Request): Promise<Response> {
  const headers: Record<string, string | undefined> = {};
  request.headers.forEach((value, key) => { headers[key.toLowerCase()] = value; });
  const url = new URL(request.url);
  headers.host ??= url.host;
  const result = await handleApi({
    method: request.method,
    path: url.pathname + url.search,
    headers,
    body: request.method === 'POST' ? await request.text() : '',
    secure: url.protocol === 'https:',
  }, process.env);
  return new Response(request.method === 'HEAD' ? null : result.body, { status: result.status, headers: result.headers });
}
