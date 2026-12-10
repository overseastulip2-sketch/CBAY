import express from 'express';
import helmet from 'helmet';
import type { Request, Response, NextFunction } from 'express';
import { marketplaceApi } from '../../src/server/api';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use((request: Request, _response: Response, next: NextFunction) => {
  const url = request.url ?? '/';
  const queryIndex = url.indexOf('?');
  const pathname = queryIndex === -1 ? url : url.slice(0, queryIndex);
  const query = queryIndex === -1 ? '' : url.slice(queryIndex);
  const normalizedPath = pathname.startsWith('/api/v1/')
    ? pathname.slice('/api'.length)
    : pathname === '/api/v1'
      ? '/v1'
      : pathname === '/v1' || pathname.startsWith('/v1/')
        ? pathname
        : `/v1${pathname === '/' ? '' : pathname}`;

  request.url = `${normalizedPath}${query}`;
  next();
});
app.get('/v1/health', (_request, response) => {
  response.json({ status: 'ok', service: 'cbay-api', time: new Date().toISOString() });
});
app.use(marketplaceApi);

export default app;
