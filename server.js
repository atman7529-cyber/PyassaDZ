import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const BLOCKED_PATHS = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/bun.lock',
  '/.env',
  '/.env.example',
]);

app.use((req, res, next) => {
  const reqPath = req.path.toLowerCase();
  if (reqPath.startsWith('/.') || BLOCKED_PATHS.has(reqPath)) {
    return res.status(404).send('Not found');
  }
  next();
});

app.get('/config.js', (req, res) => {
  const publicConfig = {
    supabaseUrl: process.env.SUPABASE_URL || 'https://uhbgdjnzdgaqevqfoadd.supabase.co',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  };
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.send(`window.__PYASSADZ_CONFIG__ = ${JSON.stringify(publicConfig)};`);
});

app.use(express.static(__dirname, {
  dotfiles: 'deny',
  setHeaders: (res, filePath) => {
    if (path.basename(filePath) === 'sw.js') {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`PyassaDZ listening on http://0.0.0.0:${PORT}`);
});

