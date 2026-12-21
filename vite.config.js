import { defineConfig, loadEnv } from 'vite';
import { neon } from '@neondatabase/serverless';
import { operationsApi } from './server/api.js';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => ({
  base: command === 'serve' && mode === 'development' ? '/' : '/BIKE-RENT-PRO-SYSTEMS/',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-runtime';
        },
      },
    },
  },
  plugins: [
    react(),
    {
      name: 'neon-health',
      configureServer(server) {
        const { DATABASE_URL } = loadEnv(mode, server.config.envDir, 'DATABASE_URL');
        server.middlewares.use('/api/operations', operationsApi(neon(DATABASE_URL)));
        server.middlewares.use('/api/health/neon', async (req, res) => {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          if (req.method !== 'GET') {
            res.statusCode = 405;
            return res.end();
          }
          try {
            const sql = neon(DATABASE_URL, { fetchOptions: { signal: AbortSignal.timeout(10000) } });
            await sql`SELECT 1`;
            res.end(JSON.stringify({ connected: true }));
          } catch {
            res.statusCode = 503;
            res.end(JSON.stringify({ connected: false }));
          }
        });
      },
    },
  ],
}));
