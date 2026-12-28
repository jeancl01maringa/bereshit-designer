import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', platform: 'vercel', uptime: process.uptime() });
});

app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok', platform: 'vercel', uptime: process.uptime() });
});

let routesReady: Promise<void> | null = null;

function ensureRoutes(): Promise<void> {
  if (!routesReady) {
    routesReady = (async () => {
      await registerRoutes(app);

      app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
        const status = err.status || err.statusCode || 500;
        const message = "Erro ao processar solicitação";
        console.error(`Express error handler: [${status}] ${message}`);
        if (!res.headersSent) {
          res.status(status).json({ message });
        }
      });
    })();
  }
  return routesReady;
}

export default async function handler(req: Request, res: Response) {
  await ensureRoutes();
  return app(req, res);
}
