import next from 'next';
import express from 'express';
import helmet from 'helmet';
import { marketplaceApi } from './src/server/api';

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = Number(process.env.PORT || 3000);
const app = next({ dev, hostname, port });

async function main() {
  await app.prepare();
  const server = express();
  server.disable('x-powered-by');
  server.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
  server.use('/api', marketplaceApi);
  // Express 5 path syntax: * must be named. The root route is handled explicitly too.
  server.all('/{*splat}', (request, response) => app.getRequestHandler()(request, response));
  server.listen(port, hostname, () => console.info(`CBAY listening at http://${hostname}:${port}`));
}

main().catch((error) => {
  console.error('CBAY failed to start', error);
  process.exit(1);
});
