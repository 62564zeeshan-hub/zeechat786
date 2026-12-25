import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');
  app.use(express.json({limit: '1mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, app: 'ZeeChat'});
  });

  if (!isProd) {
    const {createServer} = await import('vite');
    const disableHmr =
      process.env.DISABLE_HMR === 'true' ||
      Boolean(process.env.K_SERVICE) ||
      Boolean(process.env.APP_URL?.includes('.run.app'));

    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : {server: httpServer},
        ws: disableHmr ? false : {server: httpServer},
      },
      appType: 'spa',
    });

    if (disableHmr) {
      // Vite still injects /@vite/client in middlewareMode, which calls transport.connect()
      // unconditionally even when server.hmr/ws are false. Keep all exports (updateStyle,
      // removeStyle, createHotContext, injectQuery) and disable only the dead WebSocket connect.
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed) {
            return next();
          }
          const patched = transformed.code
            .replace(
              /transport\.connect\s*\(\s*createHMRHandler\s*\(\s*handleMessage\s*\)\s*\)\s*;?/,
              '/* HMR WebSocket disabled */',
            )
            .replace(
              /else\s+throw\s+new\s+SendBeforeConnectError\(\s*"send was called before connect"\s*\)\s*;?/,
              'else return;',
            )
            .replace(
              /else\s+throw\s+new\s+SendBeforeConnectError\(\s*"invoke was called before connect"\s*\)\s*;?/,
              'else return;',
            );
          res
            .status(200)
            .set({
              'Content-Type': 'application/javascript',
              'Cache-Control': 'no-cache',
            })
            .end(patched);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);

    // SPA fallback: serve transformed index.html for every non-API GET route
    app.use('*', async (req, res, next) => {
      if (req.method !== 'GET' || req.originalUrl.startsWith('/api/')) {
        return next();
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({'Content-Type': 'text/html'}).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');

    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1d',
      }),
    );

    // SPA fallback for every route so page refreshes never 404
    app.get('*', (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        return next();
      }
      if (!fs.existsSync(indexPath)) {
        res.status(503).send('Application build not found.');
        return;
      }
      res.set({'Cache-Control': 'no-cache'});
      res.sendFile(indexPath);
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ZeeChat server listening on http://localhost:${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ZeeChat server:', err);
  process.exit(1);
});
