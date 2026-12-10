import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { handleApi } from './server/api.ts';

function apiPlugin(): Plugin {
  return {
    name: 'yanyana-api',
    configureServer(server) {
      const env = loadEnv('', process.cwd(), '');
      server.middlewares.use((req, res, next) => {
        let pathname: string;
        try { pathname = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname).toLowerCase(); }
        catch { res.writeHead(400); res.end(); return; }
        if (/(^|\/)\.(env|git)[^/]*(\/|$)|^\/(server|netlify)(\/|$)/.test(pathname) || pathname === '/__open-in-editor') {
          res.writeHead(403); res.end('Forbidden'); return;
        }
        next();
      });
      server.middlewares.use('/api', async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk);
        const body = Buffer.concat(chunks).toString('utf8');
        const headers = Object.fromEntries(Object.entries(req.headers).map(([key, value]) => [key, Array.isArray(value) ? value.join(',') : value]));
        const result = await handleApi({ method: req.method || 'GET', path: req.originalUrl || '/', headers, body, secure: false }, env);
        res.writeHead(result.status, result.headers);
        res.end(result.body);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), apiPlugin()],
  server: {
    port: 5173,
    cors: false,
    fs: { deny: ['**/.env*', '**/.git/**', '**/server/**', '**/netlify/**'] },
  },
});
