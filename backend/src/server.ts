import './env.js'; // FIRST: must run before app imports construct env-based singletons
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const here = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 8080);
// backend/src or backend/dist → ../../frontend/dist
const staticDir = process.env.STATIC_DIR ?? resolve(here, '../../frontend/dist');

createApp({ staticDir }).listen(port, () => {
  console.log(`SoilSync API listening on :${port} (static: ${staticDir})`);
});
