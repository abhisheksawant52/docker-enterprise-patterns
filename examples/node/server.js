'use strict';

// Minimal dependency-free HTTP server used to demonstrate a hardened,
// multi-stage Node.js container image. It exposes:
//   GET /        -> JSON greeting
//   GET /health  -> health probe for the Docker HEALTHCHECK / orchestrators
const http = require('http');

const HOST = process.env.APP_HOST || '0.0.0.0';
const PORT = parseInt(process.env.APP_PORT || '3000', 10);

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        service: 'node-example',
        message: 'Hello from a non-root Node.js image',
      }),
    );
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'not found' }));
});

server.listen(PORT, HOST, () => {
  // eslint-disable-next-line no-console
  console.log(`node-example listening on http://${HOST}:${PORT}`);
});
