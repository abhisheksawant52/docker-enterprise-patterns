'use strict';

// Standalone health probe invoked by the Docker HEALTHCHECK instruction.
// Exits 0 when the service reports healthy, 1 otherwise. Uses only the Node
// standard library so it works on a distroless/slim runtime with no shell.
const http = require('http');

const port = parseInt(process.env.APP_PORT || '3000', 10);

const req = http.request(
  { host: '127.0.0.1', port, path: '/health', timeout: 2000 },
  (res) => {
    process.exit(res.statusCode === 200 ? 0 : 1);
  },
);

req.on('error', () => process.exit(1));
req.on('timeout', () => {
  req.destroy();
  process.exit(1);
});
req.end();
