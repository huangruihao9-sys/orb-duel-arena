import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const root = new URL('../', import.meta.url);
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  const route = req.url.split('?')[0];
  const file = route === '/' ? '/index.html' : route;
  if (file !== '/index.html' && !/^\/(src|styles)\/(?:[\w-]+\/)*[\w-]+\.(js|css)$/.test(file)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(new URL(file.slice(1), root));
    res.writeHead(200, {
      'Content-Type': types[extname(file)] + '; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(Number(process.env.PORT || 8080), '127.0.0.1', () => {
  console.log('小球对决 http://127.0.0.1:' + server.address().port);
});
