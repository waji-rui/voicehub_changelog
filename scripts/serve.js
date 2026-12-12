#!/usr/bin/env node
/** 本地预览服务器：零依赖，用 Node 内置 http 模块托管 dist/ */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, '..', 'dist');
const PORT = process.env.PORT || 8080;
const BASE = 'changelog.music.634.creaconception.moe';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
};

const server = http.createServer((req, res) => {
  // 模拟自定义域名环境
  const hostHeader = req.headers.host || '';
  let urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (urlPath === '/') urlPath = '/index.html';

  let filePath = path.join(DIST, urlPath);
  // 防止路径穿越
  if (!filePath.startsWith(DIST)) { res.writeHead(403); res.end('Forbidden'); return; }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<h1>404</h1><p>页面不存在，请先运行 npm run build</p>');
    return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`本地预览已启动：`);
  console.log(`  按域名模拟：http://${BASE}:${PORT}/`);
  console.log(`  直接访问：  http://localhost:${PORT}/`);
  console.log(`  按 Ctrl+C 停止\n`);
});
