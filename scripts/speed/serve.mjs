// Serves one build the way a game site does: text compressed, everything cacheable, and a stand-in for the portal script.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import http2 from 'node:http2';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const SDK = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
const TYPES = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  woff2: 'font/woff2',
  woff: 'font/woff',
};

/** The real portal script is never fetched. This one has a likely size (a guess: 60 KB packed) and starts in `ms`. */
function sdkStub(ms) {
  let x = 7;
  const noise = Array.from({ length: 80_000 }, () => {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    return String.fromCharCode(48 + ((x >>> 16) % 64));
  }).join('');
  return `window.CrazyGames={SDK:{init:()=>new Promise(r=>setTimeout(r,${ms})),game:{},data:{getItem:()=>null,setItem(){}}}};/*${noise.replaceAll('*', '+')}*/`;
}

function loadFiles(dir, portalMs) {
  const files = new Map([['/sdk-stub.js', { type: TYPES.js, body: gzipSync(sdkStub(portalMs)), gz: true }]]);
  for (const entry of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const full = path.join(entry.parentPath, entry.name);
    const ext = path.extname(entry.name).slice(1);
    const gz = ['html', 'js', 'css', 'svg'].includes(ext);
    let body = fs.readFileSync(full);
    if (ext === 'html') body = Buffer.from(body.toString('utf8').replace(SDK, './sdk-stub.js'));
    files.set(`/${path.relative(dir, full).replaceAll('\\', '/')}`, {
      type: TYPES[ext] ?? 'application/octet-stream',
      body: gz ? gzipSync(body) : body,
      gz,
    });
  }
  return files;
}

function answer(files, req, res) {
  const name = (req.url ?? '/').split('?')[0];
  const hit = files.get(name === '/' ? '/index.html' : name);
  if (!hit) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    'content-type': hit.type,
    'content-length': hit.body.length,
    'cache-control': 'max-age=3600',
    ...(hit.gz ? { 'content-encoding': 'gzip' } : {}),
  });
  res.end(hit.body);
}

/** HTTP/2 needs a certificate. One is made for this run only and thrown away again. */
function tempCert() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glam-speed-cert-'));
  const [key, cert] = [path.join(dir, 'k.pem'), path.join(dir, 'c.pem')];
  const args = ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '//CN=localhost'];
  execFileSync('openssl', [...args, '-keyout', key, '-out', cert], { stdio: 'ignore' });
  const made = { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
  fs.rmSync(dir, { recursive: true });
  return made;
}

export async function serveBuild(dir, h2, portalMs = 300) {
  const files = loadFiles(path.resolve(dir), portalMs);
  const on = (req, res) => answer(files, req, res);
  const server = h2 ? http2.createSecureServer({ ...tempCert(), allowHTTP1: true }, on) : http.createServer(on);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { url: `${h2 ? 'https' : 'http'}://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}
