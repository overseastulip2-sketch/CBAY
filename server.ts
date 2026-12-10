import next from 'next';
import express from 'express';
import helmet from 'helmet';
import { marketplaceApi } from './src/server/api';

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = Number(process.env.PORT || 3000);
const app = next({ dev, hostname, port });

await app.prepare();
const server = express();
server.disable('x-powered-by');
server.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
server.use('/api', marketplaceApi);
server.all('*', (request, response) => app.getRequestHandler()(request, response));
server.listen(port, hostname, () => console.info(`CBAY listening at http://${hostname}:${port}`));
