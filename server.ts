import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { KletakError } from './server/core/exceptions';
import { AppContainer } from './server/core/router';
import { DataRepository } from './server/repository/repository';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const repo = new DataRepository({ filePath: DB_FILE });
const container = new AppContainer(repo);

export function createServerApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'kletak-kletik-snack' });
  });

  app.post('/api/action', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const bearerToken =
        typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
          ? authHeader.slice(7).trim()
          : null;

      const body = (req.body || {}) as {
        action?: string;
        token?: string | null;
        data?: Record<string, unknown>;
      };

      const result = await container.dispatch({
        action: String(body.action || ''),
        token: bearerToken || body.token || null,
        data: body.data || {},
      });

      res.json({ ok: true, data: result });
    } catch (err: unknown) {
      if (err instanceof KletakError) {
        res.status(err.statusCode).json({
          ok: false,
          error: err.name,
          message: err.message,
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan pada server.';
      res.status(500).json({
        ok: false,
        error: 'InternalServerError',
        message,
      });
    }
  });

  return app;
}

async function startServer() {
  const app = createServerApp();
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    // Vite 8 injects /@vite/client and unconditionally calls transport.connect()
    // even when HMR is disabled or a reverse proxy drops WebSocket upgrades.
    app.get('/@vite/client', async (req, res, next) => {
      try {
        const result = await vite.transformRequest(req.originalUrl || '/@vite/client');
        if (!result) {
          return next();
        }
        const isHmrOff =
          hmrDisabled ||
          vite.config.server.hmr === false ||
          vite.config.server.ws === false;
        const patchedCode = isHmrOff
          ? result.code.replace(
              /let wsTransport = createWebSocketModuleRunnerTransport\(\{[\s\S]*?\}\);/,
              'let wsTransport = { async connect() {}, async disconnect() {}, send() {} };'
            )
          : result.code.replace(
              'transport.connect(createHMRHandler(handleMessage));',
              'transport.connect(createHMRHandler(handleMessage)).catch(() => {});'
            );
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patchedCode);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Kletak-Kletik server running on http://localhost:${PORT}`);
  });
}

if (process.env.NODE_ENV !== 'test') {
  startServer();
}
