import express from 'express';
import crypto from 'crypto';
import http from 'http';

const app = express();

app.use(express.json({ 
  limit: '100kb', 
  verify: (req, res, buf) => { 
    console.log('[verify callback] buf length:', buf ? buf.length : 'undefined');
    req.rawBody = buf; 
  } 
}));

app.post('/webhook', (req, res) => {
  console.log('[handler] req.rawBody:', req.rawBody ? `Buffer(${req.rawBody.length})` : 'undefined');
  res.json({ rawBodyDefined: req.rawBody !== undefined });
});

const server = app.listen(9998, () => {
  setTimeout(async () => {
    // Test: Empty body with no Content-Type
    console.log('=== Empty body, NO Content-Type ===');
    await new Promise((resolve) => {
      const r = http.request({
        hostname: 'localhost',
        port: 9998,
        path: '/webhook',
        method: 'POST',
        headers: {
          'Content-Length': '0',
        }
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          console.log('Response:', JSON.parse(data), '\n');
          resolve();
        });
      });
      r.end();
    });
    
    // Test: Empty body WITH Content-Type
    console.log('=== Empty body, WITH Content-Type ===');
    await new Promise((resolve) => {
      const r = http.request({
        hostname: 'localhost',
        port: 9998,
        path: '/webhook',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': '0',
        }
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          console.log('Response:', JSON.parse(data), '\n');
          resolve();
        });
      });
      r.end();
    });
    
    server.close();
    process.exit(0);
  }, 100);
});
